const cron = require('node-cron');
const { Op } = require('sequelize');
const { sequelize, Fee, FeePayment, Notification } = require('../models');
const { kirimKeUser } = require('../services/notification.service');
const { catatError } = require('../utils/log');
const { formatRupiah } = require('../utils/rupiah');
const { ZONA, sekarangWib, waktuWib, tambahHari, formatTanggal } = require('../utils/tanggal');

const HARI_SEBELUM = 3;
const TIPE_NOTIFIKASI = 'IURAN';

// Mengingatkan pembayaran BELUM_BAYAR yang jatuh tempo 3 hari setelah tanggalAcuan (YYYY-MM-DD).
// Aman dipanggil berkali-kali: user yang hari ini (WIB, waktu sebenarnya) sudah mendapat
// notifikasi dengan judul yang sama dilewati.
const jalankanPengingat = (tanggalAcuan = sekarangWib().tanggal) =>
  sequelize.transaction(async (transaction) => {
    // Cron dan POST /fees/reminders/run yang berjalan bersamaan harus bergantian
    await sequelize.query("SELECT pg_advisory_xact_lock(hashtext('fees.reminder'))", {
      transaction,
    });

    const jatuhTempo = tambahHari(tanggalAcuan, HARI_SEBELUM);
    const awalHari = waktuWib(sekarangWib().tanggal, '00:00');
    const fees = await Fee.findAll({
      where: { jatuh_tempo: jatuhTempo },
      include: [{ model: FeePayment, where: { status: 'BELUM_BAYAR' }, attributes: ['user_id'] }],
      order: [['id', 'ASC']],
      transaction,
    });

    let dibuat = 0;
    let dilewati = 0;
    for (const fee of fees) {
      const judul = `Iuran ${fee.periode} jatuh tempo ${HARI_SEBELUM} hari lagi`;
      const userIds = fee.FeePayments.map((payment) => payment.user_id);
      const terkirim = await Notification.findAll({
        where: { judul, user_id: userIds, created_at: { [Op.gte]: awalHari } },
        attributes: ['user_id'],
        transaction,
      });
      const sudah = new Set(terkirim.map((row) => row.user_id));
      const penerima = userIds.filter((userId) => !sudah.has(userId));

      dibuat += await kirimKeUser(
        penerima,
        judul,
        `${judul}: ${formatRupiah(fee.nominal)}, jatuh tempo ${formatTanggal(fee.jatuh_tempo)}`,
        TIPE_NOTIFIKASI,
        transaction
      );
      dilewati += userIds.length - penerima.length;
    }
    return { tanggal_acuan: tanggalAcuan, jatuh_tempo: jatuhTempo, dibuat, dilewati };
  });

// Setiap hari 08:00 WIB. Jika server mati pada jam itu, pengingat hari itu tidak dikirim ulang
// otomatis; Pengurus bisa menjalankannya lewat POST /fees/reminders/run.
const jadwalkanPengingat = () =>
  cron.schedule(
    '0 8 * * *',
    async () => {
      try {
        const { dibuat, dilewati } = await jalankanPengingat();
        console.log(`Pengingat iuran: ${dibuat} notifikasi dibuat, ${dilewati} dilewati`);
      } catch (err) {
        catatError('Pengingat iuran', err);
      }
    },
    { timezone: ZONA }
  );

module.exports = { jalankanPengingat, jadwalkanPengingat };
