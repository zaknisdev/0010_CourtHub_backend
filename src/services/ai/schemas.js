const { z } = require('zod');
const { POSISI } = require('../../constants/enums');
const { JUMLAH_STARTER } = require('../../constants/ai');

const teks = z.string().trim().min(1);
const daftarTeks = (min, max) => z.array(teks).min(min).max(max);

const evaluasi = z.object({
  ringkasan: teks,
  kekuatan: daftarTeks(2, 5),
  kelemahan: daftarTeks(2, 5),
  tren: z.object({ arah: z.enum(['naik', 'turun', 'stabil']), penjelasan: teks }),
  perbandingan_tim: teks,
});

const latihan = z.object({
  fokus: daftarTeks(1, 4),
  frekuensi_per_minggu: z.number().int().min(1).max(7),
  program: z
    .array(
      z.object({
        hari: teks,
        fokus: teks,
        latihan: z
          .array(
            z.object({
              nama: teks,
              durasi_menit: z.number().int().min(5).max(120),
              set_repetisi: teks,
              deskripsi: teks,
            })
          )
          .min(1)
          .max(6),
      })
    )
    .min(1)
    .max(7),
  catatan: teks,
});

const starting5 = (kodeKandidat) =>
  z.object({
    lineup: z
      .array(
        z.object({
          pemain: teks.refine((kode) => kodeKandidat.includes(kode), {
            error: `harus salah satu dari: ${kodeKandidat.join(', ')}`,
          }),
          posisi: z.enum(POSISI),
          alasan: teks,
        })
      )
      .length(JUMLAH_STARTER)
      .refine((lineup) => new Set(lineup.map((item) => item.pemain)).size === lineup.length, {
        error: 'pemain tidak boleh berulang',
      }),
    catatan: teks,
  });

const SKEMA = {
  EVALUASI: () => evaluasi,
  LATIHAN: () => latihan,
  STARTING5: starting5,
};

// { hasil } jika valid (field di luar skema dibuang), atau { kesalahan } berupa teks
const validasiHasil = (tipe, json, kodeKandidat = []) => {
  const { success, data, error } = SKEMA[tipe](kodeKandidat).safeParse(json);
  if (success) return { hasil: data };
  return {
    kesalahan: error.issues
      .map((issue) => `- ${issue.path.join('.') || '(akar)'}: ${issue.message}`)
      .join('\n'),
  };
};

module.exports = { validasiHasil };
