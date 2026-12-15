require('dotenv').config({ quiet: true });

const os = require('os');
const path = require('path');
const express = require('express');
const cors = require('cors');

const routes = require('./routes');
const notFound = require('./middlewares/notFound');
const errorHandler = require('./middlewares/errorHandler');

const app = express();

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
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

app.listen(PORT, HOST, () => {
  console.log('CourtHub AI Backend berjalan:');
  console.log(`  Local   : http://localhost:${PORT}/api`);
  getLanAddresses().forEach((ip) => console.log(`  Network : http://${ip}:${PORT}/api`));
  console.log(`  Emulator: http://10.0.2.2:${PORT}/api`);
});

module.exports = app;
