# Catatan Perubahan CourtHub AI terhadap SRS v0.6

Folder ini mencatat hal-hal di backend yang dibuat berbeda dari, atau ditambahkan di luar, rancangan awal, beserta alasannya.

- **Acuan:** `SRS_CourtHub_AI_v0.6.pdf` (9 Desember 2026)
- **Cakupan:** backend (`0010_CourtHub_backend`), keadaan 28 Desember 2026. Aplikasi Android belum dibandingkan dengan SRS.
- **Lokasi:** `D:\Projects\perubahan` (bersama SRS) dan salinannya di `docs/perubahan` dalam repo backend. Kalau salah satu diubah, salin juga ke yang lain.

| Dokumen | Isi |
| --- | --- |
| [01-fitur.md](01-fitur.md) | Perubahan modul auth, anggota, profil, jadwal, presensi, pertandingan, statistik, iuran, dan analisis AI, serta teknologi |
| [02-keamanan.md](02-keamanan.md) | Rate limiting, helmet, CORS, batas password, algoritma JWT |
| [03-kesesuaian-srs.md](03-kesesuaian-srs.md) | Status tiap kebutuhan SRS dan usulan teks revisi SRS |

## Ringkasan

Jenis: **Beda** = tidak sama dengan SRS; **Rinci** = SRS tidak menyebut detailnya; **Tambahan** = tidak ada di SRS.

| No | Perubahan | Bagian SRS | Jenis | Dampak ke client |
| --- | --- | --- | --- | --- |
| F1 | Registrasi juga meminta `angkatan` | REQ-AUTH-2 | Beda | Form registrasi harus mengirim `angkatan` |
| F2 | NIM wajib tepat 11 digit angka | REQ-MBR-2, Kamus Data `users` | Rinci | Format lain ditolak (400) |
| F3 | Anggota yang ditambah Pengurus mendapat password sementara | REQ-MBR-1, REQ-AUTH-5 | Rinci | Tampilkan `passwordSementara` sekali |
| F4 | Aktifkan kembali, turunkan peran, dan perlindungan Pengurus terakhir | REQ-MBR-1, REQ-MBR-5 | Tambahan | Endpoint dan pesan 400/409 baru |
| F5 | Pendaftar yang ditolak tidak bisa membaca notifikasinya | Activity Diagram Registrasi | Beda | Alasan penolakan disampaikan di luar aplikasi |
| F6 | Filter peran dan pagination di daftar anggota | REQ-MBR-6 | Tambahan | Response berisi `{ items, pagination }` |
| F7 | Batas dan aturan tambahan `PATCH /profile` | REQ-MBR-7 | Rinci | `tinggi_cm` 1-250; field lain ditolak (400) |
| F8 | Foto: WEBP diterima, disimpan di `uploads/profiles/` | 4.3, Kamus Data `foto_path` | Beda | Pakai `foto_url` untuk menampilkan foto |
| F9 | Pengurus bisa mengganti foto anggota | REQ-MBR-7 | Tambahan | Endpoint `/members/:id/photo` |
| F10 | Rotasi dan pencabutan refresh token lebih luas | REQ-AUTH-10, NFR-SEC-6 | Tambahan | Simpan refresh token baru setiap kali refresh |
| F11 | Pengingat 2 jam sebelum latihan belum dibuat | REQ-SCH-6 | Beda | Belum ada notifikasi pengingat |
| F12 | Jadwal berulang disimpan sebagai jadwal terpisah, 1-12 minggu | REQ-SCH-3 | Rinci | Ubah/batal/hapus berlaku per jadwal |
| F13 | Notifikasi juga saat jadwal dihapus, dan Pengurus ikut menerima | REQ-SCH-6 | Tambahan | Notifikasi tambahan |
| F14 | Aturan tambahan tambah/ubah/lihat jadwal | REQ-SCH-1, 4, 7 | Rinci | Pesan 400/409 baru |
| F15 | Izin/sakit langsung tercatat, tanpa langkah persetujuan | 3.4.2, Activity Diagram Izin/Sakit | Beda | Pengurus mengoreksi kalau tidak setuju |
| F16 | Terlambat = lewat 15 menit dari jam mulai | REQ-ATT-5 | Rinci | Status datang dari server |
| F17 | Kode presensi hanya dikirim ke Pengurus | REQ-ATT-2, NFR-SEC-5 | Rinci | Aplikasi Anggota tidak bisa menampilkan kode |
| F18 | Pencatatan manual dan aturan koreksi | REQ-ATT-6 | Tambahan | Endpoint `/attendance/sessions/:id/records` |
| F19 | Rumus rekap dan rentang default 30 hari | REQ-ATT-7, 8 | Rinci | Kirim `dari`/`sampai` untuk rentang lain |
| F20 | Aturan skor per babak, OT, dan syarat 5 pemain | REQ-MTC-4 | Rinci | Pesan 400/409 baru |
| F21 | Aturan roster, batal, dan hapus pertandingan | REQ-MTC-1, 3 | Rinci | Pesan 400/409 baru |
| F22 | Notifikasi pertandingan | - | Tambahan | Notifikasi tipe `PERTANDINGAN` |
| F23 | Aturan input statistik; poin dihitung server | REQ-STA-1, 3 | Rinci | `poin` tidak perlu dikirim |
| F24 | Syarat dan urutan leaderboard | REQ-STA-6 | Rinci | Kategori persentase butuh 5 attempt |
| F25 | Batas data yang dilihat Anggota | REQ-STA-7 | Rinci | Total poin tim `null` untuk Anggota |
| F26 | Bukti pembayaran hanya bisa dibuka pemilik dan Pengurus | REQ-FEE-2 | Rinci | Muat gambar bukti dengan header `Authorization` |
| F27 | Aturan periode dan nominal tagihan | REQ-FEE-1, 8 | Rinci | Pesan 400/409 baru |
| F28 | Sync anggota baru dan koreksi pembayaran LUNAS | REQ-FEE-1, 3 | Tambahan | Endpoint `/sync` dan `/revert` |
| F29 | Definisi menunggak | REQ-FEE-5 | Rinci | `total_tunggakan` hanya yang lewat jatuh tempo |
| F30 | Pengingat lewat cron 08:00 WIB dan notifikasi iuran lain | REQ-FEE-6 | Rinci | Notifikasi tipe `IURAN` |
| F31 | Layanan AI bisa diganti; diuji dengan Gemini | 3.8, REQ-AI-11 | Rinci | Tidak ada |
| F32 | Pemain dikirim ke AI sebagai kode P1, P2, ... | REQ-AI-5 | Rinci | Tidak ada, nama sudah dipetakan kembali |
| F33 | Kuota menghitung analisis baru yang berhasil | REQ-AI-10, 13 | Beda | Timeout minimal 70 detik; `force` untuk analisis baru |
| F34 | Kode status galat AI | REQ-AI-6, 12 | Rinci | Status 422, 429, 500, 502, 503 |
| F35 | Anggota boleh meminta program latihan untuk dirinya | REQ-AI-3, 9 | Tambahan | Tombol latihan boleh tampil untuk Anggota |
| T1 | Express 5, bukan Express 4 | 4.3 | Beda | Tidak ada |
| T2 | Butuh Node.js 22 ke atas, bukan 20 LTS | 2.4, 4.3 | Beda | Tidak ada |
| T3 | `bcryptjs`, bukan `bcrypt` | 4.3 | Beda | Tidak ada |
| T4 | node-cron dan zod | 4.3 | Tambahan | Tidak ada |
| K1 | Rate limiting di endpoint auth | 5.3 | Tambahan | **Status baru 429** |
| K2 | Header keamanan (helmet) | 5.3 | Tambahan | Tidak ada untuk Android |
| K3 | CORS ditutup secara default | 5.3 | Tambahan | Hanya client web |
| K4 | Password baru maksimal 72 byte | REQ-AUTH-8 | Tambahan | Password terlalu panjang ditolak (400) |
| K5 | Algoritma JWT dikunci ke HS256 | NFR-SEC-2 | Rinci | Tidak ada, token lama tetap berlaku |

Skema database (11 tabel) **tidak berubah** dari Kamus Data: kolom, tipe, nilai enum, dan aturan hapus foreign key sama. Tidak ada perubahan migration sejak 15 Desember 2026.

## Menambah catatan

Untuk setiap perubahan tulis: isi SRS, yang dibuat, alasan, dampak ke client, dan file terkait. Lalu perbarui tabel ringkasan di atas dan status di `03-kesesuaian-srs.md`.
