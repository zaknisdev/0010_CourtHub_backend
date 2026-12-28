// Pemetaan pemain <-> kode "P1", "P2", ... supaya identitas tidak pernah dikirim ke layanan AI.
// Fungsi murni: tanpa database.

// Kode diberikan urut user id. Hasil: { P1: 12, P2: 15, ... }
const buatPemetaan = (userIds) =>
  Object.fromEntries(
    [...new Set(userIds)].sort((a, b) => a - b).map((id, i) => [`P${i + 1}`, id])
  );

const kodeUntuk = (pemetaan, userId) =>
  Object.keys(pemetaan).find((kode) => pemetaan[kode] === userId);

// Daftar izin, bukan daftar larangan: kolom baru di tabel users tidak otomatis ikut terkirim
const profilAnonim = (user, kode) => ({
  kode,
  posisi: user.posisi ?? null,
  tinggi_cm: user.tinggi_cm ?? null,
  angkatan: user.angkatan ?? null,
});

// Mengganti kode di dalam teks bebas dengan nama. Kode yang tidak dikenal dibiarkan.
const kodeKeNama = (teks, namaPerKode) =>
  teks.replace(/\bP\d+\b/g, (kode) => namaPerKode[kode] ?? kode);

module.exports = { buatPemetaan, kodeUntuk, profilAnonim, kodeKeNama };
