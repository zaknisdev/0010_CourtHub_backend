# Kesesuaian Backend dengan SRS v0.6

Keadaan 28 Desember 2026. Yang dinilai hanya bagian backend; tampilan dan perilaku aplikasi Android belum diperiksa.

## Autentikasi (3.1)

| Kebutuhan | Status backend | Catatan |
| --- | --- | --- |
| REQ-AUTH-1 Login | Sesuai | Ditambah rate limiting (K1) |
| REQ-AUTH-2 Registrasi | Berbeda | `angkatan` ikut wajib (F1) |
| REQ-AUTH-3 Menunggu persetujuan | Sesuai | |
| REQ-AUTH-4 401/403 sesuai peran | Sesuai | |
| REQ-AUTH-5 Reset password | Sesuai | |
| REQ-AUTH-6 Token 15 menit / 7 hari | Sesuai | |
| REQ-AUTH-7 Pesan login gagal | Sesuai | Setelah 5 kali gagal, pesannya menjadi 429 (K1) |
| REQ-AUTH-8 Validasi password | Sesuai | Ditambah batas atas 72 byte (K4) |
| REQ-AUTH-9 Alamat server | Bagian Android | |
| REQ-AUTH-10 Refresh | Sesuai | 429 tidak boleh dianggap sesi berakhir (K1) |
| REQ-AUTH-11 Langsung ke Beranda | Bagian Android | |
| REQ-AUTH-12 Logout | Sesuai | |

## Data Anggota (3.2)

| Kebutuhan | Status backend | Catatan |
| --- | --- | --- |
| REQ-MBR-1 Tambah, lihat, ubah, nonaktifkan | Sesuai | F3, F4 |
| REQ-MBR-2 Isi data anggota | Sesuai | F2, F8 |
| REQ-MBR-3 NIM dan nomor punggung unik | Sesuai | Nomor punggung unik di antara anggota AKTIF |
| REQ-MBR-4 Setujui/tolak pendaftar | Sesuai | Notifikasi penolakan tidak terbaca (F5) |
| REQ-MBR-5 Tetapkan peran Pengurus | Sesuai | F4 |
| REQ-MBR-6 Cari dan filter | Sesuai | F6 |
| REQ-MBR-7 Ubah profil sendiri | Sesuai | F7, F8, F9 |
| REQ-MBR-8 Soft delete | Sesuai | Tidak ada endpoint hapus permanen |

## Jadwal Latihan (3.3)

| Kebutuhan | Status backend | Catatan |
| --- | --- | --- |
| REQ-SCH-1 Tambah, ubah, batalkan, hapus | Sesuai | F14 |
| REQ-SCH-2 Isi jadwal | Sesuai | |
| REQ-SCH-3 Berulang mingguan | Sesuai | F12 |
| REQ-SCH-4 Jam selesai setelah jam mulai | Sesuai | |
| REQ-SCH-5 Daftar dan kalender | Sesuai | Data kalender lewat `?bulan=`; tampilannya bagian Android |
| REQ-SCH-6 Notifikasi dan pengingat | **Sebagian** | Pengingat 2 jam belum ada (F11) |
| REQ-SCH-7 Cari dan filter | Sesuai | |

## Presensi (3.4)

| Kebutuhan | Status backend | Catatan |
| --- | --- | --- |
| REQ-ATT-1 Buka dan tutup sesi | Sesuai | Hanya pada hari jadwal, satu sesi per jadwal (F17) |
| REQ-ATT-2 Kode unik dan QR | Sesuai | Backend mengirim isi QR; gambarnya dibuat aplikasi Android (F17) |
| REQ-ATT-3 Presensi lewat QR atau kode | Sesuai | |
| REQ-ATT-4 Tolak presensi ganda dan kode salah | Sesuai | |
| REQ-ATT-5 Lima status | Sesuai | F16; alur persetujuan izin berbeda (F15) |
| REQ-ATT-6 Koreksi manual | Sesuai | F18 |
| REQ-ATT-7 Rekap per anggota dan periode | Sesuai | F19 |
| REQ-ATT-8 Riwayat sendiri | Sesuai | F19 |

## Pertandingan (3.5)

| Kebutuhan | Status backend | Catatan |
| --- | --- | --- |
| REQ-MTC-1 Tambah, ubah, hapus | Sesuai | Tidak bisa dihapus jika sudah punya statistik (F21) |
| REQ-MTC-2 Isi data pertandingan | Sesuai | |
| REQ-MTC-3 Roster maksimal 12 pemain aktif | Sesuai | F21 |
| REQ-MTC-4 Skor per kuarter dan hasil | Sesuai | F20 |
| REQ-MTC-5 Daftar dan rekor menang-kalah | Sesuai | |
| REQ-MTC-6 Cari dan filter | Sesuai | |

## Statistik Pemain (3.6)

| Kebutuhan | Status backend | Catatan |
| --- | --- | --- |
| REQ-STA-1 Catat box score | Sesuai | Poin dihitung server (F23) |
| REQ-STA-2 Rata-rata, persentase, EFF | Sesuai | |
| REQ-STA-3 Tolak nilai tidak valid | Sesuai | F23 |
| REQ-STA-4 Peringatan total poin | Sesuai | |
| REQ-STA-5 Tren 5-10 pertandingan | Sesuai | Backend mengirim datanya; grafiknya bagian Android |
| REQ-STA-6 Leaderboard | Sesuai | F24 |
| REQ-STA-7 Batas akses Anggota | Sesuai | F25 |
| REQ-STA-8 Ubah dan hapus | Sesuai | Dialog konfirmasi bagian Android |
| REQ-STA-9 Pencarian | Sesuai | |

## Iuran Anggota (3.7)

| Kebutuhan | Status backend | Catatan |
| --- | --- | --- |
| REQ-FEE-1 Buat tagihan | Sesuai | F27, F28 |
| REQ-FEE-2 Unggah bukti | Sesuai | F26 |
| REQ-FEE-3 Verifikasi, tolak, tunai | Sesuai | Ditambah koreksi LUNAS (F28) |
| REQ-FEE-4 Tiga status | Sesuai | |
| REQ-FEE-5 Rekap kas dan penunggak | Sesuai | F29 |
| REQ-FEE-6 Pengingat 3 hari | Sesuai | Terlewat jika server mati pukul 08:00 (F30) |
| REQ-FEE-7 Riwayat sendiri | Sesuai | |
| REQ-FEE-8 Ubah dan hapus | Sesuai | F27; dialog konfirmasi bagian Android |
| REQ-FEE-9 Pencarian | Sesuai | Anggota juga bisa dicari lewat NIM |

## Analisis AI (3.8)

| Kebutuhan | Status backend | Catatan |
| --- | --- | --- |
| REQ-AI-1 Evaluasi minimal 3 pertandingan | Sesuai | |
| REQ-AI-2 Isi evaluasi | Sesuai | |
| REQ-AI-3 Program latihan | Sesuai | F35 |
| REQ-AI-4 Starting five | Sesuai | F35 |
| REQ-AI-5 Anonimisasi | Sesuai | F32 |
| REQ-AI-6 Format JSON | Sesuai | Diminta ulang sekali jika tidak valid (F34) |
| REQ-AI-7 Hasil disimpan | Sesuai | |
| REQ-AI-8 Label rekomendasi | Sesuai | Dikirim di field `label`; tampilannya bagian Android |
| REQ-AI-9 Hak akses | Sesuai | Anggota juga boleh meminta latihan untuk dirinya (F35) |
| REQ-AI-10 Batas 10 per hari | Berbeda | Yang dihitung analisis yang berhasil, bukan panggilan API (F33) |
| REQ-AI-11 Konfigurasi `.env` | Sesuai | F31 |
| REQ-AI-12 Layanan sibuk | Sesuai | Berlaku juga untuk galat 5xx (F34) |
| REQ-AI-13 Cache | Sesuai | F33 |

## Fitur yang API-nya belum dibuat

Tabel databasenya sudah ada, tetapi endpoint-nya belum:

- Dashboard dan endpoint `/api/notifications` (REQ-DSB). Notifikasi pendaftaran, jadwal, presensi, pertandingan, iuran, dan analisis AI sudah disimpan di database, tetapi belum bisa dibaca lewat API.

Ekspor laporan (REQ-EXP) menulis file di Android, tetapi tetap butuh data rekap dari modul di atas.

## Keamanan (5.3)

| Kebutuhan | Status | Catatan |
| --- | --- | --- |
| NFR-SEC-1 bcrypt cost 10 | Sesuai | T3 |
| NFR-SEC-2 Token dan peran di tiap endpoint | Sesuai | Untuk endpoint yang sudah ada |
| NFR-SEC-3 Rahasia di `.env` | Sesuai | `.env` diabaikan git dan tidak pernah di-commit |
| NFR-SEC-4 Anonimisasi data AI | Sesuai | F32 |
| NFR-SEC-5 Kode presensi per sesi | Sesuai | F17 |
| NFR-SEC-6 Refresh token di-hash dan dicabut | Sesuai | F10 |
| NFR-SEC-7 ORM dan validasi input | Sesuai | Untuk endpoint yang sudah ada |
| NFR-SEC-8 Persetujuan data pribadi | Belum di backend | Persetujuan saat registrasi tidak dicatat di database |

Koneksi database memakai SSL sesuai 4.4, tetapi sertifikat server belum diverifikasi (lihat `02-keamanan.md`).

## Usulan revisi SRS

Teks berikut bisa dipakai kalau SRS diperbarui ke versi berikutnya. PDF SRS v0.6 tidak diubah.

| Bagian | Usulan teks |
| --- | --- |
| 2.4 dan 4.3 | Node.js 22 atau lebih baru; Express.js 5; jsonwebtoken + bcryptjs; helmet dan express-rate-limit sebagai pengaman API |
| 4.3 Multer | File JPG/PNG/WEBP untuk foto profil |
| REQ-AUTH-2 | Sistem harus menyediakan registrasi akun anggota (nama, NIM, email, password, konfirmasi password, no. HP, **angkatan**). |
| REQ-AUTH-8 | ... password minimal 8 karakter **dan maksimal 72 byte** ... |
| REQ-AUTH-10 | ... jika refresh token **ditolak (HTTP 401)**, pengguna diarahkan ke Login; **untuk galat lain, sesi dipertahankan**. |
| REQ-AUTH-13 (baru) | Sistem harus membatasi percobaan login gagal maksimal 5 kali per 15 menit untuk setiap kombinasi akun dan alamat IP, dan mengembalikan HTTP 429 beserta waktu tunggu. |
| REQ-MBR-2 | NIM harus terdiri dari 11 digit angka. |
| REQ-MBR-5 | Pengurus harus dapat menetapkan **dan mencabut** peran Pengurus; **sistem harus menolak jika tidak ada lagi Pengurus aktif**. |
| REQ-MBR-7 | ... tinggi badan **1-250 cm** ...; **Pengurus juga dapat mengganti foto anggota**. |
| REQ-MBR-9 (baru) | Pengurus harus dapat mengaktifkan kembali anggota yang nonaktif. |
| REQ-SCH-3 | Sistem harus mendukung jadwal berulang mingguan **selama 1-12 minggu; setiap jadwal dalam seri dikelola sendiri-sendiri**. |
| REQ-SCH-6 | ... saat jadwal dibuat, diubah, dibatalkan, **atau dihapus** ... |
| 3.4.2 langkah 3 | Anggota mengajukan Izin/Sakit dengan alasan, sistem mencatat **statusnya dan memberi tahu Pengurus; Pengurus dapat mengoreksinya**. |
| REQ-ATT-5 | ... **Status Terlambat diberikan jika presensi dilakukan lebih dari 15 menit setelah jam mulai**. |
| REQ-ATT-6 | Pengurus harus dapat mengoreksi **dan mencatat** status presensi secara manual. |
| REQ-ATT-7 | ... **persentase = (hadir + terlambat) / jumlah sesi yang sudah ditutup** ... |
| REQ-MTC-1 | ... menghapus data pertandingan **yang belum memiliki statistik pemain** ... |
| REQ-MTC-4 | ... skor per kuarter **dan babak tambahan (OT)**; **skor akhir tidak boleh seri** ... |
| REQ-STA-3 | ... **tembakan tiga angka melebihi field goal, dan tembakan dua angka yang masuk melebihi percobaannya**; **poin dihitung sistem dari FG, 3PT, dan FT**. |
| REQ-STA-6 | ... **kategori persentase hanya memuat pemain dengan minimal 5 attempt**. |
| REQ-FEE-1 | ... **periode harus unik; anggota yang baru aktif dapat ditambahkan ke tagihan yang sudah ada**. |
| REQ-FEE-2 | ... **bukti hanya dapat dilihat oleh pemilik pembayaran dan Pengurus**. |
| REQ-FEE-3 | ... **serta mengoreksi pembayaran Lunas yang salah, dengan alasan**. |
| REQ-FEE-5 | ... anggota yang menunggak **(belum Lunas dan sudah melewati jatuh tempo)**. |
| REQ-FEE-8 | ... **nominal tidak dapat diubah jika sudah ada pembayaran Lunas**. |
| 3.8 dan 4.3 | **Layanan AI yang kompatibel OpenAI (mis. Groq, Gemini, atau Ollama)**, bukan hanya Groq |
| REQ-AI-5 | ... (gunakan **kode per analisis, mis. P1**). |
| REQ-AI-9 | Anggota hanya dapat menjalankan Evaluasi AI **dan rekomendasi latihan** untuk dirinya sendiri ... |
| REQ-AI-10 | Sistem harus membatasi **analisis AI baru yang berhasil** maksimal 10 kali per pengguna per hari ... |
| REQ-AI-12 | ... HTTP 429, **galat server (5xx)**, atau tidak merespons dalam 30 detik ... |
| Kamus Data `users.foto_path` | Path file relatif terhadap folder `uploads/`, contoh `profiles/<uuid>.jpg` |
| Activity Diagram Registrasi | Tentukan cara calon anggota yang ditolak mengetahui hasilnya (F5) |
| Revision History | Tambahkan baris versi baru beserta ringkasan perubahan di atas |
