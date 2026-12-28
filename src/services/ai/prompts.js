const { untukPrompt } = require('./ringkas');

const SYSTEM = `Kamu adalah analis sekaligus pelatih tim basket kampus (UKM Basket) di Indonesia.

Aturan:
- Jawab HANYA dengan satu objek JSON sesuai skema yang diberikan, tanpa teks lain dan tanpa markdown.
- Gunakan bahasa Indonesia yang jelas dan membangun.
- Dasarkan semua kesimpulan pada data yang diberikan. Jangan mengarang angka, pertandingan, atau kejadian.
- Sebut pemain hanya dengan kodenya (mis. P1). Jangan menebak atau membuat nama.
- Nilai null atau "belum ada data" berarti datanya tidak tersedia, bukan nol.

Arti singkatan: pts poin, reb rebound, ast assist, stl steal, blk block, tov turnover; fgm/fga tembakan masuk/percobaan, tpm/tpa tembakan 3 angka, ftm/fta lemparan bebas; eff efisiensi. ppg, rpg, apg, spg, bpg, mpg, tpg adalah rata-rata poin, rebound, assist, steal, block, menit, dan turnover; fg_pct, tp_pct, ft_pct persentase tembakan.`;

const SKEMA = {
  EVALUASI: `{
  "ringkasan": string,
  "kekuatan": string[] (2-5 butir),
  "kelemahan": string[] (2-5 butir),
  "tren": { "arah": "naik" | "turun" | "stabil", "penjelasan": string },
  "perbandingan_tim": string
}`,
  LATIHAN: `{
  "fokus": string[] (1-4 butir),
  "frekuensi_per_minggu": integer 1-7,
  "program": [ (1-7 hari)
    {
      "hari": string,
      "fokus": string,
      "latihan": [ (1-6 latihan)
        { "nama": string, "durasi_menit": integer 5-120, "set_repetisi": string, "deskripsi": string }
      ]
    }
  ],
  "catatan": string
}`,
  STARTING5: `{
  "lineup": [ (tepat 5 pemain berbeda)
    { "pemain": kode kandidat, mis. "P1", "posisi": "PG" | "SG" | "SF" | "PF" | "C", "alasan": string }
  ],
  "catatan": string
}`,
};

const TUGAS = {
  EVALUASI: () =>
    'Evaluasi performa pemain berikut. Pertandingan diurutkan dari yang terlama ke terbaru; pakai urutan itu untuk menilai tren. Pada perbandingan_tim, bandingkan rata_rata_pemain dengan rata_rata_per_pemain_tim (rata-rata per pemain di pertandingan yang sama).',
  LATIHAN: ({ scope }) =>
    scope === 'tim'
      ? 'Susun program latihan mingguan untuk seluruh tim berdasarkan kelemahan yang terlihat di data. Jangan menyebut pemain tertentu.'
      : 'Susun program latihan mingguan untuk pemain berikut berdasarkan posisi, tinggi, dan kelemahan yang terlihat di data. Pertandingan diurutkan dari yang terlama ke terbaru.',
  STARTING5: () =>
    'Pilih 5 pemain inti dari kandidat berikut. Pertimbangkan keseimbangan posisi, statistik, tinggi, dan persentase kehadiran latihan, dan beri alasan untuk setiap pemain. Hanya pilih kode yang ada di daftar kandidat.',
};

// input: input_ringkas lengkap; key berawalan "_" dibuang di sini
const buatPrompt = (tipe, input) => ({
  system: SYSTEM,
  user: [
    TUGAS[tipe](input),
    `Skema JSON jawaban:\n${SKEMA[tipe]}`,
    `Data:\n${JSON.stringify(untukPrompt(input))}`,
  ].join('\n\n'),
});

const buatPesanKoreksi = (kesalahan) =>
  `Jawaban sebelumnya tidak valid:\n${kesalahan}\n\nPerbaiki dan kirim ulang satu objek JSON lengkap yang sesuai skema, tanpa teks lain.`;

module.exports = { buatPrompt, buatPesanKoreksi };
