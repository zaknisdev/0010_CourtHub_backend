# Perubahan Fitur dan Teknologi

Acuan: SRS CourtHub AI v0.6. Path file relatif terhadap repo backend.

## Autentikasi dan Anggota

### F1. Registrasi juga meminta angkatan

- **SRS:** REQ-AUTH-2 menyebut nama, NIM, email, password, konfirmasi password, dan no. HP.
- **Dibuat:** `angkatan` (4 digit) juga wajib diisi.
- **Alasan:** Kamus Data mewajibkan kolom `users.angkatan`, jadi akun tidak bisa disimpan tanpa nilai ini. Kedua bagian SRS tidak konsisten.
- **File:** `src/validators/auth.validators.js`

### F2. NIM wajib 11 digit angka

- **SRS:** hanya menyebut `VARCHAR(20)`, wajib, dan unik.
- **Dibuat:** tepat 11 digit angka. Kolom database tetap `VARCHAR(20)`.
- **Alasan:** aturan pertama (1-20 huruf/angka) menerima NIM `"123"` saat pengujian 15 Desember.
- **File:** `src/validators/auth.validators.js`, `src/validators/member.validators.js`

### F3. Password sementara untuk anggota yang ditambah Pengurus

- **SRS:** REQ-MBR-1 meminta Pengurus dapat menambah anggota, tanpa menjelaskan password awalnya.
- **Dibuat:** akun langsung AKTIF dengan password acak 10 karakter yang ditampilkan sekali. Anggota wajib menggantinya, sama seperti alur reset password (REQ-AUTH-5). Sebelum diganti, fitur lain menjawab 403.
- **File:** `src/services/member.service.js`, `src/utils/user.js`, `src/middlewares/auth.js`

### F4. Aktifkan kembali, turunkan peran, dan perlindungan Pengurus

- **SRS:** hanya menyebut menonaktifkan anggota dan menetapkan peran Pengurus.
- **Dibuat:**
  - akun NONAKTIF bisa diaktifkan kembali;
  - Pengurus bisa diturunkan menjadi Anggota;
  - Pengurus tidak bisa menonaktifkan, menurunkan, atau me-reset password dirinya sendiri lewat `/members`;
  - Pengurus aktif terakhir tidak bisa dinonaktifkan atau diturunkan.
- **Alasan:** kesalahan bisa dibatalkan, dan UKM tidak bisa kehilangan semua Pengurus.
- **File:** `src/services/member.service.js`

### F5. Pendaftar yang ditolak tidak bisa membaca notifikasinya

- **SRS:** Activity Diagram Registrasi Akun menggambarkan calon anggota menerima notifikasi hasil pendaftaran, baik disetujui maupun ditolak.
- **Dibuat:** notifikasi penolakan dan alasannya tersimpan, tetapi akun yang ditolak berstatus NONAKTIF sehingga tidak bisa login untuk membacanya. Calon anggota hanya melihat "Akun tidak aktif" saat login.
- **Akar masalah:** diagram Login di SRS sendiri menolak akun yang tidak aktif, jadi kedua diagram bertentangan.
- **Sementara:** Pengurus menyampaikan alasan di luar aplikasi. Solusi yang bisa dipilih: tampilkan alasan penolakan pada response login.

### F6. Filter peran dan pagination

- **SRS:** REQ-MBR-6 meminta pencarian nama/NIM dan filter posisi, angkatan, status.
- **Dibuat:** semua itu, ditambah filter `role` dan pagination (20 data per halaman, maksimal 100).
- **File:** `src/services/member.service.js`, `src/validators/member.validators.js`

### F10. Rotasi dan pencabutan refresh token

- **SRS:** refresh token disimpan sebagai hash, dicabut saat logout, dan ditolak bila akun dinonaktifkan.
- **Dibuat:** semua itu, ditambah:
  - setiap refresh menghasilkan refresh token baru dan yang lama tidak berlaku;
  - token juga dicabut saat ganti password, reset password, dan ubah peran.
- **Akibat rancangan SRS:** hanya ada satu kolom `refresh_token_hash` per user, jadi login di perangkat kedua mengakhiri sesi perangkat pertama saat access token-nya habis (maksimal 15 menit).
- **File:** `src/services/auth.service.js`, `src/utils/token.js`

## Profil dan Foto

### F7. Aturan PATCH /profile

SRS (REQ-MBR-7) hanya menyebut field yang boleh diubah; Kamus Data hanya menyebut tinggi > 0.

| Kondisi | Hasil |
| --- | --- |
| `tinggi_cm` di luar 1-250, pecahan, `null`, atau kosong | 400 |
| `no_hp` bukan 10-15 digit | 400 |
| Ada field selain `no_hp` dan `tinggi_cm` | 400 "Field berikut tidak boleh diubah: ..." |
| Body kosong | 400 "Isi minimal salah satu field: no_hp, tinggi_cm" |

Batas tinggi di `PUT /members/:id` (Pengurus) masih 1-999 dan boleh dikosongkan. Keduanya sebaiknya disamakan.

**File:** `src/validators/profile.validators.js`, `src/middlewares/validate.js` (`onlyFields`)

### F8. Format dan lokasi foto

| Hal | SRS | Dibuat |
| --- | --- | --- |
| Format | JPG/PNG (4.3) | JPG, PNG, dan WEBP |
| Isi `foto_path` | Nama file di folder `uploads/` | `profiles/<uuid>.<ext>`, relatif terhadap `uploads/` |
| Alamat foto | Tidak disebut | Field `foto_url` di semua response data user, `null` jika belum ada foto |
| Ukuran | Maksimal 2 MB (4.4) | Sama |

Aturan lain yang ditambahkan:

- file lama dihapus saat foto diganti, dan file baru dihapus kalau penyimpanan ke database gagal;
- upload bersamaan diproses bergantian supaya tidak ada file yatim;
- menghapus foto yang memang belum ada tetap 200;
- nama field salah atau form rusak menghasilkan 400 berbahasa Indonesia.

**File:** `src/middlewares/uploadFoto.js`, `src/utils/fileStorage.js`, `src/services/profile.service.js`, `src/middlewares/errorHandler.js`

### F9. Pengurus mengelola foto anggota

- **SRS:** REQ-MBR-7 hanya mengatur anggota mengubah fotonya sendiri.
- **Dibuat:** `POST` dan `DELETE /members/:id/photo` khusus Pengurus, dengan aturan file yang sama.
- **File:** `src/routes/member.routes.js`

## Jadwal Latihan

### F11. Pengingat 2 jam sebelum latihan belum dibuat

- **SRS:** REQ-SCH-6 meminta notifikasi saat jadwal dibuat, diubah, atau dibatalkan, **serta pengingat 2 jam sebelum latihan**.
- **Dibuat:** tiga notifikasi pertama. Pengingat belum ada karena tidak termasuk rincian tugas modul ini.
- **Pilihan:** backend membuat notifikasi secara berkala, atau aplikasi Android menjadwalkannya sendiri lewat WorkManager dari data jadwal. Pilihan kedua tetap jalan walau laptop server mati.

### F12. Jadwal berulang

- **SRS:** REQ-SCH-3 hanya meminta dukungan jadwal berulang mingguan; Kamus Data menyediakan kolom `berulang`.
- **Dibuat:** `ulang_mingguan` 1-12 membuat satu baris per minggu dengan `berulang = true`. Tidak ada penanda seri di database, jadi ubah, batalkan, dan hapus berlaku untuk satu jadwal saja.
- **Alasan:** setiap latihan bisa punya sesi presensi, perubahan, dan pembatalan sendiri tanpa mengubah skema.

### F13. Notifikasi jadwal

- **SRS:** notifikasi saat jadwal dibuat, diubah, atau dibatalkan.
- **Dibuat:**
  - ditambah notifikasi saat jadwal mendatang yang masih AKTIF dihapus;
  - penerimanya semua user AKTIF, termasuk Pengurus yang membuat perubahan;
  - jadwal berulang cukup satu notifikasi per user;
  - menyimpan tanpa ada data yang berubah tidak mengirim notifikasi;
  - notifikasi disimpan dalam transaksi yang sama, jadi keduanya berhasil atau keduanya batal.
- **File:** `src/services/notification.service.js`, `src/services/schedule.service.js`

### F14. Aturan jadwal

| Aturan | Hasil |
| --- | --- |
| Tanggal sebelum hari ini (WIB) saat tambah atau pindah tanggal | 400 |
| Jam selesai sama dengan jam mulai (SRS hanya menyebut lebih awal; Kamus Data meminta lebih besar) | 400 |
| Ubah jadwal yang sudah dibatalkan | 409 |
| Ubah tanggal/jam jadwal yang sudah punya sesi presensi | 409; lokasi, materi, dan catatan tetap boleh |
| Daftar tanpa filter tanggal | Mulai hari ini |
| `bulan` digabung dengan `dari`/`sampai`, atau `dari` setelah `sampai` | 400 |

Jadwal yang dibatalkan tidak bisa diaktifkan lagi; buat jadwal baru sebagai gantinya.

**File:** `src/validators/schedule.validators.js`, `src/services/schedule.service.js`, `src/utils/tanggal.js`

## Presensi

### F15. Izin dan sakit langsung tercatat

- **SRS:** 3.4.2 menyebut sistem "mencatat pengajuan untuk disetujui Pengurus".
- **Dibuat:** pengajuan langsung tersimpan sebagai IZIN atau SAKIT dan Pengurus AKTIF mendapat notifikasi. Tidak ada status "menunggu persetujuan". Kalau tidak setuju, Pengurus mengoreksi statusnya dan anggota mendapat notifikasi.
- **Alasan:** Kamus Data hanya mengenal lima status presensi, tanpa penanda persetujuan. Alur ini mengikuti rincian tugas modul presensi.
- **Aturan tambahan:** alasan 5-500 karakter, dan hanya bisa diajukan saat sesi terbuka.

### F16. Batas terlambat

- **SRS:** ada status Terlambat, tetapi batasnya tidak disebut; alur 3.4.2 hanya menyebut "Hadir".
- **Dibuat:** TERLAMBAT jika scan lebih dari 15 menit setelah jam mulai (WIB). Tepat 15 menit masih HADIR. Nilainya ada di `src/constants/attendance.js`.

### F17. Kode presensi

- **SRS:** kode unik per sesi, hanya berlaku selama sesi terbuka.
- **Dibuat:** 6 karakter acak dari huruf besar dan angka tanpa 0, O, 1, I, L. Isi QR: `COURTHUB:<kode>`. Satu jadwal hanya punya satu sesi, dan sesi yang sudah ditutup tidak bisa dibuka lagi.
- **Kode hanya dikirim ke Pengurus.** `GET /attendance/sessions/active` untuk Anggota tidak memuat kode, supaya anggota tidak bisa presensi tanpa melihat QR di tempat latihan.
- **Batasan:** anggota di lokasi tetap bisa meneruskan kodenya ke teman. Sesi yang lupa ditutup juga tetap menerima scan di hari berikutnya sampai Pengurus menutupnya.

### F18. Catat manual dan koreksi

- **SRS:** REQ-ATT-6 hanya menyebut koreksi status.
- **Dibuat:**
  - Pengurus bisa mencatat presensi anggota AKTIF yang belum punya catatan, misalnya karena tidak membawa HP;
  - pencatatan dan koreksi boleh dilakukan setelah sesi ditutup;
  - koreksi mengganti `alasan` dengan yang dikirim (kosong kalau tidak dikirim), sedangkan `waktu` tidak berubah;
  - menyimpan data yang sama tidak mengirim notifikasi.

### F19. Rekap dan riwayat

- **SRS:** rekap kehadiran per anggota dan per periode beserta persentasenya, tanpa rumus.
- **Dibuat:** (hadir + terlambat) / total sesi yang sudah ditutup × 100, satu desimal. Izin dan sakit tidak dihitung hadir. Tanpa filter: 30 hari terakhir, untuk rekap maupun riwayat.
- **Akibat:** total sesi sama untuk semua anggota, jadi anggota yang baru bergabung ikut dibagi dengan sesi sebelum mereka masuk. Sesi dari jadwal yang kemudian dibatalkan juga tetap dihitung kalau sesinya ditutup.

**File:** `src/services/attendance.service.js`, `src/validators/attendance.validators.js`, `src/routes/attendance.routes.js`, `src/constants/attendance.js`

## Pertandingan

### F20. Skor

- **SRS:** skor per kuarter dan skor akhir dicatat, sistem menentukan Menang/Kalah. Babak tambahan dan skor seri tidak disebut.
- **Dibuat:**
  - Q1-Q4 wajib berurutan, tiap nilai 0-200;
  - OT1, OT2, dst. (maksimal 10) hanya boleh ada jika skor sebelumnya seri, dan skor akhir tidak boleh seri;
  - skor akhir selalu dihitung server, bukan diisi sendiri;
  - roster harus minimal 5 pemain sebelum skor diisi;
  - skor boleh dikirim ulang untuk koreksi; skor yang sama tidak mengirim notifikasi lagi.

### F21. Roster, batal, dan hapus

- **SRS:** roster maksimal 12 pemain aktif; Pengurus dapat menghapus pertandingan.
- **Dibuat:**
  - pemain yang sudah punya statistik tidak bisa dikeluarkan dari roster, dan tetap boleh ada walau akunnya kemudian nonaktif;
  - pertandingan yang sudah punya statistik tidak bisa dihapus;
  - hanya pertandingan TERJADWAL yang bisa dibatalkan, dan pembatalan tidak bisa diurungkan;
  - alasan batal hanya ada di notifikasi karena tabel `matches` tidak punya kolom catatan.
- **Akibat:** pertandingan SELESAI yang sudah punya statistik tidak bisa dihapus maupun dibatalkan; datanya hanya bisa dikoreksi.

### F22. Notifikasi pertandingan

- **SRS:** 3.5 tidak meminta notifikasi, tetapi Kamus Data menyediakan tipe `PERTANDINGAN`.
- **Dibuat:** pertandingan baru, perubahan data, penghapusan, hasil, dan pembatalan ke semua user AKTIF; masuk roster ke pemain yang bersangkutan. Perubahan dan penghapusan hanya diberitahukan jika pertandingan masih TERJADWAL dan datanya memang berubah.

**File:** `src/services/match.service.js`, `src/validators/match.validators.js`, `src/routes/match.routes.js`, `src/constants/match.js`, `src/utils/query.js`

## Statistik Pemain

### F23. Input statistik

- **SRS:** mencatat box score per pemain; menolak nilai negatif, made melebihi attempt, dan foul lebih dari 5.
- **Dibuat:** semua itu, ditambah:
  - poin dihitung server dari FGM, TPM, dan FTM, jadi tidak bisa bertentangan dengan tembakannya;
  - TPM tidak boleh melebihi FGM dan TPA tidak boleh melebihi FGA, karena tembakan 3 angka termasuk field goal;
  - tembakan 2 angka yang masuk (FGM - TPM) tidak boleh melebihi percobaannya (FGA - TPA);
  - menit 0-60, nilai lain maksimal 200;
  - pertandingan harus SELESAI dan pemain harus ada di roster;
  - input beberapa pemain disimpan sekaligus: satu salah, semua batal. Pemain yang sudah punya data ditimpa.
- **Peringatan total poin (REQ-STA-4)** tidak menggagalkan penyimpanan. Peringatan dihitung setiap kali dibaca, jadi ikut berubah kalau skor atau statistik dikoreksi.

### F24. Leaderboard

- **SRS:** papan peringkat per kategori, tanpa syarat minimal.
- **Dibuat:** hanya pemain AKTIF; nilai sama mendapat rank sama; FG%, 3PT%, dan FT% butuh minimal 5 attempt supaya 1 dari 1 tembakan tidak menjadi 100% di puncak. Bisa disaring menurut jumlah pertandingan minimal dan jenis pertandingan.

### F25. Data yang dilihat Anggota

- **SRS:** Anggota hanya melihat statistik detailnya sendiri dan leaderboard.
- **Dibuat:** pada statistik pertandingan, Anggota hanya menerima barisnya sendiri. Total poin pemain dan peringatannya dikosongkan, karena dari selisihnya poin pemain lain bisa ditebak.

**File:** `src/services/stat.service.js`, `src/services/statCalc.js`, `src/validators/stat.validators.js`, `src/routes/stat.routes.js`, `src/routes/match.routes.js`

## Teknologi

### T1. Express 5

- **SRS:** Express.js 4 (4.3). **Dipakai:** Express 5.3.
- **Pengaruh di kode:** error dari handler `async` otomatis masuk ke `errorHandler`, dan `req.query` hanya bisa dibaca.

### T2. Node.js 22 ke atas

- **SRS:** Node.js 20 LTS (2.4 dan 4.3).
- **Dipakai:** `helmet` 9 dan `openai` 7 mensyaratkan Node.js 22 ke atas. Pengujian dilakukan di Node.js 26.13.1; versi 20 dan 22 belum diuji.
- **Tindakan:** pasang Node.js 22+ di laptop server. Kalau harus tetap Node.js 20, kedua paket itu perlu diturunkan versinya.

### T3. bcryptjs

- **SRS:** `bcrypt`. **Dipakai:** `bcryptjs`, implementasi JavaScript dengan format hash yang sama dan tanpa kompilasi native. Cost tetap 10 sesuai NFR-SEC-1.

## Bukan perubahan rancangan

- Route percobaan `GET /auth/pengurus-only` sudah dihapus karena `/members` memakai pemeriksaan peran yang sama. Script lama `auth-test.js` masih memanggilnya, jadi kasus 10 dan 11 akan gagal kalau dijalankan lagi.

## Keterbatasan yang diketahui

- Foto di `/uploads` bisa dibuka tanpa login oleh siapa pun yang tahu alamatnya.
- Upload hanya memeriksa mimetype dan ekstensi, bukan isi file.
