// Menyusun isi data demo. Fungsi murni: tanpa database, dan hasilnya sama untuk `sekarang` yang sama.
// Semua orang, NIM, nomor HP, dan tim lawan di sini fiktif.

const { hitungPoin } = require('../../../services/statCalc');
const { KODE_CHARS, KODE_LENGTH, BATAS_TERLAMBAT_MENIT } = require('../../../constants/attendance');
const { sekarangWib, waktuWib, tambahHari, namaHari, formatTanggal } = require('../../../utils/tanggal');

// Penanda yang dipakai undo. Lihat 20261229000100-data-demo.js.
const DOMAIN_EMAIL = '@demo.courthub.id';
const TANDA = '[DEMO] ';

const MENIT_MS = 60 * 1000;
const HARI_LATIHAN = ['Selasa', 'Jumat'];
const LATIHAN = { jam_mulai: '19:00', jam_selesai: '21:00', lokasi: `${TANDA}GOR Kampus Terpadu` };

// [nama, angkatan, posisi, nomor punggung, tinggi, tingkat kehadiran, kemampuan mencetak angka]
const ANGGOTA = [
  ['Raka Pradipta', 2023, 'PG', 1, 172, 0.95, 1.3],
  ['Bagas Wicaksono', 2023, 'SG', 7, 178, 0.92, 1.5],
  ['Dimas Ardiansyah', 2023, 'SF', 11, 184, 0.88, 1.2],
  ['Fajar Nugroho', 2023, 'PF', 21, 189, 0.9, 1.1],
  ['Yoga Saputra', 2023, 'C', 33, 195, 0.85, 1.2],
  ['Arif Rahman Hakim', 2024, 'PG', 3, 168, 0.8, 0.8],
  ['Reza Mahendra', 2024, 'SG', 9, 175, 0.75, 1],
  ['Galih Prakoso', 2024, 'SF', 14, 182, 0.9, 0.9],
  ['Ilham Kurniawan', 2024, 'PF', 23, 187, 0.7, 0.8],
  ['Bima Satria Wibowo', 2024, 'C', 44, 192, 0.82, 0.9],
  ['Naufal Hidayat', 2025, 'PG', 5, 165, 0.65, 0.6],
  ['Kevin Hartanto', 2025, 'SG', 12, 174, 0.78, 0.8],
  ['Andra Setiawan', 2025, 'SF', 17, 180, 0.6, 0.6],
  ['Rizky Firmansyah', 2025, 'PF', 24, 185, 0.72, 0.6],
  ['Hendra Gunawan', 2025, 'C', 50, 190, 0.55, 0.5],
];
const PENDAFTAR = [
  ['Satrio Utomo', 2025, 'SG', 176],
  ['Farhan Maulana', 2025, 'PF', 186],
];
const PENGURUS = ['Laras Kusumawardani', 2023];

const MATERI = [
  'Dribbling dan ball handling',
  'Passing dan pergerakan tanpa bola',
  'Shooting form dan catch and shoot',
  'Pick and roll',
  'Defense man to man',
  'Fast break dan transisi',
  'Rebound dan box out',
  'Zone defense 2-3',
  'Free throw dan situasi akhir laga',
  'Game internal 5 lawan 5',
];
const ALASAN = {
  IZIN: ['Ada kuliah pengganti', 'Mengikuti acara keluarga', 'Praktikum sampai malam', 'Menjadi panitia acara kampus'],
  SAKIT: ['Demam', 'Cedera ringan di pergelangan kaki', 'Flu dan batuk'],
};

// Selesai: [hari dari sekarang, lawan, jenis, selisih skor, jumlah roster]
const SELESAI = [
  [-52, 'Garuda Muda Basketball', 'SPARRING', 8, 10],
  [-43, 'Elang Biru Club', 'LIGA', -6, 12],
  [-33, 'Rajawali Hoops', 'LIGA', 11, 12],
  [-24, 'Satria Muda Kampus', 'TURNAMEN', -13, 11],
  [-15, 'Banteng Selatan', 'LIGA', 4, 12],
  [-5, 'Harimau Putih BC', 'SPARRING', 15, 10],
];
const TERJADWAL = [
  [6, 'Elang Biru Club', 'LIGA', 12],
  [18, 'Macan Timur Basketball', 'TURNAMEN', 10],
];

// [periode, jatuh tempo, peluang lunas]. Yang belum lunas dan lewat jatuh tempo = menunggak.
const TAGIHAN = [
  ['Oktober 2026', '2026-10-31', 0.88],
  ['November 2026', '2026-11-30', 0.75],
  ['Desember 2026', '2026-12-31', 0.45],
];
const NOMINAL = 50000;

// Kecenderungan per posisi, dalam peluang per menit bermain
const GAYA = {
  PG: { tiga: 0.35, oreb: 0.02, dreb: 0.07, ast: 0.16, stl: 0.05, blk: 0.004, tov: 0.08 },
  SG: { tiga: 0.45, oreb: 0.02, dreb: 0.08, ast: 0.08, stl: 0.04, blk: 0.007, tov: 0.06 },
  SF: { tiga: 0.3, oreb: 0.04, dreb: 0.12, ast: 0.06, stl: 0.04, blk: 0.015, tov: 0.05 },
  PF: { tiga: 0.12, oreb: 0.08, dreb: 0.17, ast: 0.04, stl: 0.02, blk: 0.03, tov: 0.05 },
  C: { tiga: 0.02, oreb: 0.1, dreb: 0.21, ast: 0.03, stl: 0.015, blk: 0.05, tov: 0.05 },
};

// Pembangkit angka acak berbenih (mulberry32), supaya hasilnya bisa diulang
const buatAcak = (benih) => {
  let a = benih;
  const acak = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const bulat = (min, maks) => min + Math.floor(acak() * (maks - min + 1));
  return {
    acak,
    bulat,
    pilih: (daftar) => daftar[bulat(0, daftar.length - 1)],
    // Berapa kali berhasil dari n percobaan
    berhasil: (n, peluang) => Array.from({ length: n }, acak).filter((x) => x < peluang).length,
  };
};

const toEmail = (nama) => `${nama.toLowerCase().replace(/[^a-z]+/g, '.')}${DOMAIN_EMAIL}`;

// ---------- anggota ----------

const buatUsers = (sekarang) => {
  const dibuat = (hariLalu) => new Date(sekarang.getTime() - hariLalu * 24 * 60 * MENIT_MS);
  // NIM fiktif: <angkatan>99900<urut>
  const dasar = (nama, angkatan, urut) => ({
    nama,
    nim: `${angkatan}99900${String(urut).padStart(2, '0')}`,
    email: toEmail(nama),
    no_hp: `0800000000${String(urut).padStart(2, '0')}`,
    angkatan,
    role: 'ANGGOTA',
    status: 'AKTIF',
    posisi: null,
    nomor_punggung: null,
    tinggi_cm: null,
    created_at: dibuat(75),
  });

  return [
    ...ANGGOTA.map(([nama, angkatan, posisi, nomor_punggung, tinggi_cm], i) => ({
      ...dasar(nama, angkatan, i + 1),
      posisi,
      nomor_punggung,
      tinggi_cm,
    })),
    ...PENDAFTAR.map(([nama, angkatan, posisi, tinggi_cm], i) => ({
      ...dasar(nama, angkatan, ANGGOTA.length + i + 1),
      posisi,
      tinggi_cm,
      status: 'MENUNGGU',
      created_at: dibuat(i + 1),
    })),
    { ...dasar(...PENGURUS, ANGGOTA.length + PENDAFTAR.length + 1), role: 'PENGURUS' },
  ];
};

// ---------- latihan & presensi ----------

const pilihStatus = (acak, rajin) => {
  const x = acak();
  if (x < rajin * 0.85) return 'HADIR';
  if (x < rajin) return 'TERLAMBAT';
  const sisa = (x - rajin) / (1 - rajin);
  if (sisa < 0.4) return 'IZIN';
  return sisa < 0.65 ? 'SAKIT' : 'ALPA';
};

const buatPresensi = ({ acak, bulat, pilih }, email, rajin, mulai, selesai) => {
  const status = pilihStatus(acak, rajin);
  const menit = {
    HADIR: () => bulat(-10, BATAS_TERLAMBAT_MENIT - 1),
    TERLAMBAT: () => bulat(BATAS_TERLAMBAT_MENIT + 1, 40),
  }[status];
  return {
    email,
    status,
    alasan: ALASAN[status] ? pilih(ALASAN[status]) : null,
    // ALPA dicatat saat sesi ditutup; izin dan sakit diajukan begitu sesi dibuka
    waktu:
      status === 'ALPA'
        ? selesai
        : new Date(mulai.getTime() + (menit ? menit() : bulat(-10, 0)) * MENIT_MS),
  };
};

// Hanya latihan yang sudah selesai yang punya sesi. Latihan hari ini yang belum selesai dibiarkan
// tanpa sesi, supaya presensi bisa didemokan langsung.
const buatLatihan = (acakan, sekarang) => {
  const hariIni = sekarangWib(sekarang).tanggal;
  const peserta = [
    ...ANGGOTA.map(([nama, , , , , rajin]) => [toEmail(nama), rajin]),
    [toEmail(PENGURUS[0]), 0.9],
  ];
  const hasil = [];
  for (let i = -42; i <= 14; i += 1) {
    const tanggal = tambahHari(hariIni, i);
    if (HARI_LATIHAN.includes(namaHari(tanggal))) {
      const mulai = waktuWib(tanggal, LATIHAN.jam_mulai);
      const selesai = waktuWib(tanggal, LATIHAN.jam_selesai);
      hasil.push({
        jadwal: { ...LATIHAN, tanggal, materi: MATERI[hasil.length % MATERI.length], berulang: true },
        sesi:
          selesai <= sekarang
            ? {
                kode: Array.from({ length: KODE_LENGTH }, () => acakan.pilih([...KODE_CHARS])).join(''),
                dibuka_pada: new Date(mulai.getTime() - 10 * MENIT_MS),
                ditutup_pada: selesai,
                presensi: peserta.map(([email, rajin]) =>
                  buatPresensi(acakan, email, rajin, mulai, selesai)
                ),
              }
            : null,
      });
    }
  }
  return hasil;
};

// ---------- pertandingan & statistik ----------

const buatStat = ({ acak, bulat, berhasil }, [, , posisi, , , , skor], menit) => {
  const gaya = GAYA[posisi];
  const fga = Math.round(menit * 0.28 * skor * (0.8 + acak() * 0.4));
  const tpa = berhasil(fga, gaya.tiga);
  const tpm = berhasil(tpa, 0.33);
  const fta = 2 * berhasil(Math.round(menit / 6), 0.3 * skor);
  const kolom = {
    menit,
    fgm: tpm + berhasil(fga - tpa, 0.5),
    fga,
    tpm,
    tpa,
    ftm: berhasil(fta, 0.7),
    fta,
    pf: bulat(0, 4),
    ...Object.fromEntries(
      ['oreb', 'dreb', 'ast', 'stl', 'blk', 'tov'].map((f) => [f, berhasil(menit, gaya[f])])
    ),
  };
  return { ...kolom, poin: hitungPoin(kolom) };
};

// Total 200 menit (4 x 10 menit x 5 pemain): lima pemain pertama bermain paling lama
const bagiMenit = (jumlah) => {
  const starter = 26;
  const sisa = 200 - 5 * starter;
  const cadangan = jumlah - 5;
  return Array.from({ length: jumlah }, (_, i) =>
    i < 5 ? starter : Math.floor(sisa / cadangan) + (i - 5 < sisa % cadangan ? 1 : 0)
  );
};

// Membagi skor ke empat kuarter dengan jumlah yang tetap
const bagiKuarter = ({ bulat }, total) => {
  const q = [0, 1, 2].map(() => Math.max(0, Math.floor(total / 4) + bulat(-4, 4)));
  return [...q, total - q[0] - q[1] - q[2]];
};

// Lima pemain terbaik tiap posisi selalu ikut; sisanya bergiliran
const pilihRoster = (jumlah, geser) => {
  const cadangan = ANGGOTA.slice(5);
  return [
    ...ANGGOTA.slice(0, 5),
    ...Array.from({ length: jumlah - 5 }, (_, i) => cadangan[(i + geser * 3) % cadangan.length]),
  ];
};

const buatPertandingan = (acakan, sekarang) => {
  const hariIni = sekarangWib(sekarang).tanggal;
  const dasar = (hari, lawan, jenis) => ({
    lawan,
    tanggal: tambahHari(hariIni, hari),
    jam: '16:00',
    lokasi: `${TANDA}${jenis === 'SPARRING' ? 'GOR Kampus Terpadu' : 'GOR Kota'}`,
    jenis,
  });

  const selesai = SELESAI.map(([hari, lawan, jenis, selisih, jumlah], i) => {
    const roster = pilihRoster(jumlah, i);
    const menit = bagiMenit(jumlah);
    const statistik = roster.map((pemain, k) => ({
      email: toEmail(pemain[0]),
      ...buatStat(acakan, pemain, menit[k]),
    }));
    const skorTim = statistik.reduce((total, row) => total + row.poin, 0);
    const skorLawan = skorTim - selisih;
    const [tim, musuh] = [bagiKuarter(acakan, skorTim), bagiKuarter(acakan, skorLawan)];
    return {
      match: {
        ...dasar(hari, lawan, jenis),
        status: 'SELESAI',
        skor_tim: skorTim,
        skor_lawan: skorLawan,
        skor_kuarter: tim.map((skor, k) => ({ babak: `Q${k + 1}`, tim: skor, lawan: musuh[k] })),
        hasil: selisih > 0 ? 'MENANG' : 'KALAH',
      },
      roster: roster.map(([nama]) => toEmail(nama)),
      statistik,
    };
  });
  const terjadwal = TERJADWAL.map(([hari, lawan, jenis, jumlah], i) => ({
    match: { ...dasar(hari, lawan, jenis), status: 'TERJADWAL' },
    roster: pilihRoster(jumlah, i).map(([nama]) => toEmail(nama)),
    statistik: [],
  }));
  return [...selesai, ...terjadwal];
};

// ---------- iuran ----------

// Tidak ada yang MENUNGGU_VERIFIKASI: status itu butuh file bukti, dan data demo tidak punya file
const buatTagihan = ({ acak, bulat }, sekarang) => {
  const peserta = [...ANGGOTA.map(([nama]) => nama), PENGURUS[0]].map(toEmail);
  return TAGIHAN.map(([periode, jatuhTempo, peluang]) => ({
    fee: { periode: `${TANDA}${periode}`, nominal: NOMINAL, jatuh_tempo: jatuhTempo },
    pembayaran: peserta.map((email) => {
      const bayar = waktuWib(tambahHari(jatuhTempo, -bulat(5, 28)), '10:00');
      // Selalu dihitung keduanya, supaya urutan angka acak tidak bergantung pada tanggal
      const [lunas, transfer] = [acak() < peluang, acak() < 0.65];
      if (!lunas || bayar > sekarang) return { email, status: 'BELUM_BAYAR' };
      return { email, status: 'LUNAS', metode: transfer ? 'TRANSFER' : 'TUNAI', tanggal: bayar };
    }),
  }));
};

// ---------- notifikasi ----------

const buatNotifikasi = (sekarang, { latihan, pertandingan, tagihan }) => {
  const jamLalu = (jam) => new Date(sekarang.getTime() - jam * 60 * MENIT_MS);
  const anggota = [...ANGGOTA.map(([nama]) => nama), PENGURUS[0]].map(toEmail);
  const ke = (emails, tipe, judul, isi, jam, dibaca) =>
    emails.map((email) => ({ email, tipe, judul, isi, dibaca, created_at: jamLalu(jam) }));

  const terakhir = pertandingan.filter(({ match }) => match.status === 'SELESAI').at(-1).match;
  const berikut = pertandingan.find(({ match }) => match.status === 'TERJADWAL');
  const latihanBerikut = latihan.find(({ sesi }) => !sesi).jadwal;
  const { fee, pembayaran } = tagihan.at(-1);
  const belumBayar = pembayaran.filter((p) => p.status !== 'LUNAS').map((p) => p.email);

  return [
    ...ke(
      anggota,
      'PERTANDINGAN',
      'Hasil pertandingan',
      `Hasil vs ${terakhir.lawan}: ${terakhir.hasil} ${terakhir.skor_tim}–${terakhir.skor_lawan}`,
      110,
      true
    ),
    ...ke(
      berikut.roster,
      'PERTANDINGAN',
      'Roster pertandingan',
      `Kamu masuk roster vs ${berikut.match.lawan}: ${formatTanggal(berikut.match.tanggal)}, pukul 16:00.`,
      30,
      false
    ),
    ...ke(
      anggota,
      'JADWAL',
      'Jadwal latihan baru',
      `Latihan ${formatTanggal(latihanBerikut.tanggal)}, pukul 19:00-21:00. Materi: ${latihanBerikut.materi}.`,
      26,
      false
    ),
    ...ke(
      belumBayar,
      'IURAN',
      'Pengingat iuran',
      `Iuran ${fee.periode} belum dibayar, jatuh tempo ${formatTanggal(fee.jatuh_tempo)}.`,
      8,
      false
    ),
    ...PENDAFTAR.flatMap(([nama], i) =>
      ke(
        [toEmail(PENGURUS[0])],
        'PENGINGAT',
        'Pendaftar baru',
        `${nama} menunggu persetujuan`,
        24 * (i + 1),
        false
      )
    ),
  ];
};

const buatData = (sekarang = new Date()) => {
  const acakan = buatAcak(20261229);
  const latihan = buatLatihan(acakan, sekarang);
  const pertandingan = buatPertandingan(acakan, sekarang);
  const tagihan = buatTagihan(acakan, sekarang);
  return {
    users: buatUsers(sekarang),
    emailPengurus: toEmail(PENGURUS[0]),
    latihan,
    pertandingan,
    tagihan,
    notifikasi: buatNotifikasi(sekarang, { latihan, pertandingan, tagihan }),
  };
};

module.exports = { DOMAIN_EMAIL, TANDA, buatData };
