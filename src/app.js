require('dotenv').config({ quiet: true });
// Sebelum require lain: models/index.js langsung membutuhkan DATABASE_URL
require('./config/env')();

const os = require('os');
const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');

const routes = require('./routes');
const { sequelize } = require('./models');
const { jadwalkanPengingat } = require('./jobs/feeReminder.job');
const notFound = require('./middlewares/notFound');
const tolakBukti = require('./middlewares/tolakBukti');
const errorHandler = require('./middlewares/errorHandler');
const { catatError } = require('./utils/log');

const BATAS_BODY = '1mb';
const BATAS_MATI_MS = 10 * 1000;

const app = express();

// Di belakang reverse proxy, isi TRUST_PROXY dengan jumlah proxy supaya req.ip berisi IP client
// (dipakai rate limit). Jangan diisi kalau tidak ada proxy: IP jadi bisa dipalsukan client.
const trustProxy = Number(process.env.TRUST_PROXY) || 0;
if (trustProxy > 0) app.set('trust proxy', trustProxy);

// Origin web yang boleh memanggil API, dipisah koma. Kosong = tidak ada.
// Aplikasi Android dan Postman tidak terpengaruh CORS.
const corsOrigins = (process.env.CORS_ORIGINS || '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

// crossOriginResourcePolicy dimatikan supaya gambar di /uploads bisa dimuat dari origin lain
app.use(helmet({ crossOriginResourcePolicy: false }));
app.use(cors({ origin: corsOrigins }));
app.use(express.json({ limit: BATAS_BODY }));
app.use(express.urlencoded({ extended: true, limit: BATAS_BODY }));
app.use('/uploads', tolakBukti);
app.use('/uploads', express.static(path.join(__dirname, '..', 'uploads')));

app.use('/api', routes);

app.use(notFound);
app.use(errorHandler);

const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';

const getLanAddresses = () =>
  Object.values(os.networkInterfaces())
    .flat()
    .filter((iface) => iface && iface.family === 'IPv4' && !iface.internal)
    .map((iface) => iface.address);

const server = app.listen(PORT, HOST, (err) => {
  // Express 5 mengirim kegagalan listen ke callback ini
  if (err) {
    console.error(
      err.code === 'EADDRINUSE'
        ? `Port ${PORT} sudah dipakai program lain. Tutup program itu atau ganti PORT di .env.`
        : `Server gagal dijalankan: ${err.message}`
    );
    process.exit(1);
  }
  console.log('CourtHub AI Backend berjalan:');
  console.log(`  Local   : http://localhost:${PORT}/api`);
  getLanAddresses().forEach((ip) => console.log(`  Network : http://${ip}:${PORT}/api`));
  console.log(`  Emulator: http://10.0.2.2:${PORT}/api`);
});

if (process.env.ENABLE_CRON !== 'false') jadwalkanPengingat();

// ---------- berhenti dengan rapi ----------

let sedangBerhenti = false;

// Request yang sedang berjalan diselesaikan dulu, baru koneksi database ditutup
const berhenti = (alasan, kodeKeluar) => {
  if (sedangBerhenti) return;
  sedangBerhenti = true;
  console.log(`${alasan}: server dihentikan...`);
  setTimeout(() => {
    console.error('Belum selesai setelah 10 detik, dihentikan paksa');
    process.exit(1);
  }, BATAS_MATI_MS).unref();

  server.close(async () => {
    try {
      await sequelize.close();
      console.log('Server dan koneksi database ditutup');
    } catch (err) {
      catatError('Menutup koneksi database', err);
    }
    process.exit(kodeKeluar);
  });
};

process.on('SIGINT', () => berhenti('SIGINT', 0));
process.on('SIGTERM', () => berhenti('SIGTERM', 0));
process.on('unhandledRejection', (alasan) => catatError('unhandledRejection', alasan));
// Keadaan proses tidak bisa dipercaya lagi setelah ini, jadi dicatat lalu berhenti dengan rapi
process.on('uncaughtException', (err) => {
  catatError('uncaughtException', err);
  berhenti('uncaughtException', 1);
});

module.exports = app;
