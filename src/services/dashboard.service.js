// Menggabungkan ringkasan dari modul lain. Semua rumus tetap di service masing-masing.

const attendanceService = require('./attendance.service');
const feeService = require('./fee.service');
const matchService = require('./match.service');
const memberService = require('./member.service');
const notificationService = require('./notification.service');
const scheduleService = require('./schedule.service');
const statService = require('./stat.service');
const { sekarangWib, rentangBulan } = require('../utils/tanggal');

const bulanIni = () => {
  const [dari, sampai] = rentangBulan(sekarangWib().tanggal.slice(0, 7));
  return { dari, sampai };
};

// ---------- Pengurus ----------

const pengurus = async (user) => {
  const [anggota, latihan, sesi, kehadiran, pertandingan, rekor, iuran, notifikasi] =
    await Promise.all([
      memberService.hitungPerStatus(),
      scheduleService.berikutnya(),
      attendanceService.getActiveSession(user),
      attendanceService.rekapTim(bulanIni()),
      matchService.berikutnya(),
      matchService.hitungRekor({}),
      feeService.recap({}),
      notificationService.unreadCount(user.id),
    ]);

  return {
    anggota_aktif: anggota.AKTIF,
    pendaftar_menunggu: anggota.MENUNGGU,
    latihan_berikutnya: latihan,
    sesi_presensi_terbuka: sesi && { id: sesi.session.id, jadwal: sesi.session.jadwal },
    rata_kehadiran_bulan_ini: kehadiran.rata_kehadiran,
    pertandingan_berikutnya: pertandingan,
    rekor: { menang: rekor.menang, kalah: rekor.kalah },
    iuran: {
      total_tunggakan: iuran.total_tunggakan,
      jumlah_penunggak: iuran.penunggak.length,
      menunggu_verifikasi: iuran.menunggu_verifikasi,
    },
    notifikasi_belum_dibaca: notifikasi.total,
  };
};

// ---------- semua role, untuk dirinya sendiri ----------

const pertandinganSaya = async (userId) => {
  const match = await matchService.berikutnya();
  return match && { ...match, saya_di_roster: await matchService.adaDiRoster(match.id, userId) };
};

const statistikSaya = async (userId) => {
  const [milikSaya] = await statService.ringkasanPerPemain({ id: userId });
  if (!milikSaya) return null;
  const { games, ppg, rpg, apg, eff } = milikSaya.ringkasan;
  return { games, ppg, rpg, apg, eff };
};

const iuranSaya = async (userId) => {
  const { items, ringkasan } = await feeService.getMine(userId, {});
  const belumLunas = items.filter((item) => item.status !== 'LUNAS');
  // Urutannya jatuh tempo terbaru dulu, jadi yang terakhir paling mendesak
  const terdekat = belumLunas.at(-1);
  return {
    belum_lunas: ringkasan.belum_lunas,
    total_belum_lunas: ringkasan.total_tagihan - ringkasan.total_terbayar,
    menunggu_verifikasi: items.filter((item) => item.status === 'MENUNGGU_VERIFIKASI').length,
    tagihan_terdekat: terdekat
      ? {
          periode: terdekat.periode,
          nominal: terdekat.nominal,
          jatuh_tempo: terdekat.jatuh_tempo,
          status: terdekat.status,
        }
      : null,
  };
};

const anggota = async (user) => {
  const [latihan, sesi, kehadiran, statistik, pertandingan, iuran, notifikasi] = await Promise.all([
    scheduleService.berikutnya(),
    attendanceService.getActiveSession(user),
    attendanceService.ringkasanUser(user.id),
    statistikSaya(user.id),
    pertandinganSaya(user.id),
    iuranSaya(user.id),
    notificationService.unreadCount(user.id),
  ]);

  return {
    latihan_berikutnya: latihan,
    sesi_presensi_terbuka: sesi && {
      id: sesi.session.id,
      jadwal: sesi.session.jadwal,
      status_presensi_saya: sesi.presensi && sesi.presensi.status,
    },
    kehadiran_saya: {
      persentase: kehadiran.persentase_kehadiran,
      hadir: kehadiran.hadir,
      // Ikut dihitung dalam persentase, jadi tanpa ini angkanya tampak tidak cocok
      terlambat: kehadiran.terlambat,
      total_sesi: kehadiran.total_sesi,
    },
    statistik_saya: statistik,
    pertandingan_berikutnya: pertandingan,
    iuran_saya: iuran,
    notifikasi_belum_dibaca: notifikasi.total,
  };
};

module.exports = { pengurus, anggota };
