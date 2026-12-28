// Respons tiruan untuk AI_MOCK=true, supaya tes tidak memakai kuota layanan AI.
// Mode (body `mock`, hanya berlaku saat AI_MOCK=true):
//   "tidak_valid"        : semua jawaban melanggar skema
//   "sekali_tidak_valid" : jawaban pertama melanggar skema, perbaikannya valid

const HASIL = {
  EVALUASI: () => ({
    ringkasan: 'P1 tampil konsisten (respons tiruan).',
    kekuatan: ['Penyelesaian akhir baik', 'Aktif membantu rebound'],
    kelemahan: ['Turnover perlu dikurangi', 'Akurasi 3 angka belum stabil'],
    tren: { arah: 'stabil', penjelasan: 'Kontribusi P1 relatif sama di setiap pertandingan.' },
    perbandingan_tim: 'P1 berada di sekitar rata-rata tim.',
  }),
  LATIHAN: () => ({
    fokus: ['Ball handling', 'Shooting'],
    frekuensi_per_minggu: 3,
    program: [
      {
        hari: 'Senin',
        fokus: 'Ball handling',
        latihan: [
          {
            nama: 'Dribble zig-zag',
            durasi_menit: 20,
            set_repetisi: '4 x 5 kali',
            deskripsi: 'Dribble melewati cone dengan dua tangan bergantian.',
          },
        ],
      },
    ],
    catatan: 'Program tiruan untuk pengujian.',
  }),
  STARTING5: (kodeKandidat) => ({
    lineup: ['PG', 'SG', 'SF', 'PF', 'C'].map((posisi, i) => ({
      pemain: kodeKandidat[i],
      posisi,
      alasan: `${kodeKandidat[i]} cocok sebagai ${posisi} (respons tiruan).`,
    })),
    catatan: 'Susunan tiruan untuk pengujian.',
  }),
};

const jawabanMock = ({ tipe, kodeKandidat, mock, tambahan }) => {
  const tidakValid = mock === 'tidak_valid' || (mock === 'sekali_tidak_valid' && !tambahan);
  return tidakValid ? { salah: true } : HASIL[tipe](kodeKandidat);
};

module.exports = { jawabanMock };
