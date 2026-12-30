# CourtHub AI Backend

REST API untuk **CourtHub AI**, aplikasi manajemen UKM Basket: data anggota, jadwal latihan, presensi QR, pertandingan dan statistik, iuran, notifikasi, laporan, serta analisis pemain dengan AI. Client-nya aplikasi Android (Jetpack Compose).

Ada dua role: **PENGURUS** (mengelola semua data) dan **ANGGOTA** (melihat datanya sendiri, presensi, membayar iuran).

**Isi:** [Arsitektur](#arsitektur) · [Tech Stack](#tech-stack) · [Instalasi dari nol](#instalasi-dari-nol) · [Environment variable](#environment-variable) · [Menghubungkan HP](#menghubungkan-hp) · [Data demo](#data-demo) · [Endpoint](#api-auth) · [Mengganti layanan AI](#mengganti-layanan-ai) · [Database](#database) · [Status fitur](#status-fitur) · [Progres Mingguan](#progres-mingguan)

## Arsitektur

```
Aplikasi Android ──HTTP/JSON + JWT──► REST API (laptop, port 3000) ──SSL──► PostgreSQL (Supabase)
                                         │
                                         ├──► uploads/  (foto profil & bukti bayar, di disk laptop)
                                         └──HTTPS──► Layanan AI (Groq, Gemini, atau Ollama)
```

- API berjalan di laptop dan diakses HP lewat Wi-Fi yang sama; hanya database dan layanan AI yang ada di internet.
- Alur satu request: `routes` → `middlewares` (token, role, validasi, rate limit) → `controllers` → `services` (aturan bisnis) → `models`.
- Nama, NIM, email, dan no. HP tidak pernah dikirim ke layanan AI.

## Tech Stack

| Bagian | Paket (versi terpasang) |
| --- | --- |
| Runtime | Node.js 22 ke atas (diuji di 26.13) |
| Framework | Express 5.3 |
| Database | PostgreSQL di Supabase (Session pooler, SSL), Sequelize 6.37, pg 8.23 |
| Autentikasi | jsonwebtoken 9.0 (access & refresh token), bcryptjs 3.0 |
| Keamanan | helmet 9.0, express-rate-limit 8.7, cors 2.8 |
| Upload | multer 2.5 |
| AI | openai 7.74 (SDK untuk layanan yang kompatibel OpenAI, default Groq), zod 4.6 (validasi jawaban) |
| Terjadwal | node-cron 4.6 (pengingat iuran harian) |
| Development | nodemon 3.1, sequelize-cli 6.6, dotenv 18.0 |

## Struktur Folder

```
.
├── .env.example          # Daftar environment variable (tanpa nilai)
├── .sequelizerc          # Path config/models/migrations/seeders untuk sequelize-cli
├── docs/
│   ├── perubahan/        # Catatan perubahan terhadap SRS v0.6
│   └── postman/          # Postman collection
├── package.json
├── uploads/              # File hasil upload (tidak ikut di-commit)
│   ├── bukti/            # Bukti bayar iuran (dibuat otomatis, tidak bisa diakses lewat /uploads)
│   └── profiles/         # Foto profil
└── src/
    ├── app.js            # Entry point Express
    ├── constants/
    │   ├── ai.js         # Batas kuota dan jumlah pertandingan analisis AI
    │   ├── attendance.js # Batas terlambat, format kode & QR presensi
    │   ├── enums.js      # Nilai enum (role, status, posisi, dll.)
    │   └── match.js      # Batas roster, babak, dan skor pertandingan
    ├── config/
    │   ├── config.js     # Konfigurasi database (development & production)
    │   └── env.js        # Pemeriksaan .env saat server dinyalakan
    ├── controllers/      # Ambil input & kirim response
    ├── jobs/
    │   └── feeReminder.job.js # Pengingat iuran harian (cron)
    ├── middlewares/
    │   ├── auth.js       # authenticate, authorize, requirePasswordChanged
    │   ├── errorHandler.js
    │   ├── notFound.js
    │   ├── rateLimit.js  # Batas request di endpoint auth dan AI
    │   ├── tolakBukti.js # Menutup /uploads/bukti dari akses langsung
    │   ├── uploadBukti.js # Upload bukti bayar iuran
    │   ├── uploadFoto.js # Upload foto profil
    │   ├── uploadGambar.js # Dasar kedua upload di atas (multer)
    │   └── validate.js   # Validasi input sederhana
    ├── migrations/       # 11 migration, satu file per tabel
    ├── models/
    │   ├── index.js      # Loader model Sequelize
    │   └── *.js          # 11 model (User, Schedule, Match, ...)
    ├── routes/
    │   └── index.js      # Router utama (/api)
    ├── services/         # Logika bisnis
    │   └── ai/           # Client AI, anonimisasi, prompt, dan skema hasil
    ├── validators/       # Skema validasi per modul
    ├── seeders/          # Seeder akun Pengurus pertama
    │   └── demo/         # Data demo untuk presentasi (terpisah)
    └── utils/
        ├── AppError.js    # Error dengan status HTTP
        ├── fileStorage.js # Lokasi & penghapusan file foto dan bukti bayar
        ├── log.js        # Mencatat error tanpa membocorkan rahasia
        ├── query.js      # Pagination, filter tanggal & "mulai sekarang", pencarian teks
        ├── rupiah.js     # Format "Rp50.000"
        ├── tanggal.js    # Tanggal & jam WIB, format tanggal Indonesia
        ├── response.js   # Helper format response seragam
        ├── token.js      # JWT access/refresh + hash token
        └── user.js       # Normalisasi email, data user aman, password sementara
```

Semua response API memakai format:

```json
{ "success": true, "message": "string", "data": null }
```

Error memakai format yang sama dengan `success: false`:

| Status | Arti |
| --- | --- |
| 400 | Input tidak valid. `data` berisi daftar `{ field, message }` jika kesalahannya per field |
| 401 / 403 | Belum login atau token habis / tidak berhak |
| 404 / 409 | Data tidak ditemukan / bentrok dengan keadaan data saat ini |
| 413 | Body lebih dari 1 MB (di luar upload file, yang batasnya 2 MB) |
| 422, 502, 503 | Khusus analisis AI, lihat [API Analisis AI](#api-analisis-ai) |
| 429 | Terlalu banyak percobaan. `data.retryAfter` dalam detik, kecuali kuota harian AI |
| 500 | "Terjadi kesalahan pada server"; penyebabnya hanya ada di log server |

## Instalasi dari nol

Yang dibutuhkan: Git, Node.js 22 ke atas, project [Supabase](https://supabase.com) (gratis), dan API key layanan AI, mis. [Groq](https://console.groq.com/keys).

1. Ambil kode dan install dependency:
   ```bash
   git clone https://github.com/zaknisdev/0010_API_CourtHub.git
   cd 0010_API_CourtHub
   npm install
   ```
2. Salin `.env.example` ke `.env`, lalu isi menurut [Environment variable](#environment-variable):
   ```bash
   cp .env.example .env
   ```
3. Buat tabel dan akun Pengurus pertama:
   ```bash
   npm run db:migrate
   npm run db:seed
   ```
4. Opsional, isi [data demo](#data-demo):
   ```bash
   npm run db:seed:demo
   ```
5. Jalankan server:
   ```bash
   npm run dev
   ```
6. Buka `http://localhost:3000/api/health`. Jawaban "Server & database OK" berarti server dan database siap.

Kalau variabel wajib masih kosong atau port sudah dipakai, server berhenti dan menyebutkan penyebabnya. Hentikan server dengan `Ctrl+C`: request yang sedang berjalan diselesaikan dulu, lalu koneksi database ditutup.

## Environment variable

| Variabel | Wajib | Keterangan |
| --- | --- | --- |
| `DATABASE_URL` | Ya | Connection string Supabase: **Connect → Session pooler** (port 5432) |
| `JWT_SECRET` | Ya | Rahasia access token. Buat acak: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` |
| `JWT_REFRESH_SECRET` | Ya | Rahasia refresh token, harus berbeda dari `JWT_SECRET` |
| `JWT_EXPIRES_IN` | | Umur access token, default `15m` |
| `JWT_REFRESH_EXPIRES_IN` | | Umur refresh token, default `7d` |
| `PORT` | | Default `3000` |
| `AI_BASE_URL`, `AI_MODEL` | Untuk AI | Alamat dan model layanan AI, lihat [Mengganti layanan AI](#mengganti-layanan-ai) |
| `GROQ_API_KEY` | Untuk AI | API key layanan AI yang dipakai, walau bukan Groq. Kosong: server tetap jalan dengan peringatan |
| `AI_MOCK` | | `true` = jawaban AI tiruan, tanpa memanggil layanan |
| `CORS_ORIGINS` | | Origin web yang diizinkan, dipisah koma. Kosongkan jika client hanya Android |
| `TRUST_PROXY` | | Jumlah reverse proxy di depan server. Kosongkan jika tidak ada, karena IP bisa dipalsukan |
| `ENABLE_CRON` | | `false` mematikan pengingat iuran otomatis |
| `NODE_ENV` | | `production` menghilangkan stack trace dari log |
| `SEED_PENGURUS_*` | Untuk `db:seed` | Nama, NIM, email, password, no. HP, dan angkatan Pengurus pertama |
| `DEMO_PASSWORD` | Untuk `db:seed:demo` | Password semua akun demo, 8 karakter sampai 72 byte |

`.env` tidak ikut di-commit. Jangan membagikan isinya.

## Menghubungkan HP

1. Sambungkan laptop dan HP ke Wi-Fi yang sama. Wi-Fi kampus sering memblokir koneksi antar perangkat; kalau gagal, pakai hotspot HP.
2. Jalankan `npm run dev`. Alamat laptop tampil di baris `Network`, mis. `http://192.168.1.10:3000/api` (bisa juga dilihat dengan `ipconfig`, bagian IPv4 Address).
3. Izinkan Node.js di firewall Windows. Saat pertama kali dijalankan Windows menanyakannya; pilih **Allow access** untuk jenis jaringan yang dipakai. Kalau dialognya terlewat, buka PowerShell **sebagai Administrator**:
   ```powershell
   New-NetFirewallRule -DisplayName "CourtHub API" -Direction Inbound -Protocol TCP -LocalPort 3000 -Action Allow -Profile Private
   ```
   Aturan ini berlaku untuk jaringan Private. Ubah jenis jaringan di **Settings → Network & internet → Wi-Fi → Properties**.
4. Buka `http://<IP-laptop>:3000/api/health` di browser HP. Kalau terbuka, pakai alamat yang sama di aplikasi.

IP laptop bisa berubah setiap ganti jaringan. Emulator Android memakai `http://10.0.2.2:3000/api` dan tidak butuh langkah di atas.

## Script npm

| Script | Fungsi |
| --- | --- |
| `npm start` | Menjalankan server tanpa nodemon |
| `npm test` | Unit test statistik, anonimisasi & prompt AI, skema hasil, client AI, dan data demo (tanpa database) |
| `npm run db:migrate` | Menjalankan semua migration |
| `npm run db:seed` | Membuat akun Pengurus pertama |
| `npm run db:seed:demo` | Mengisi data demo |
| `npm run db:seed:demo:undo` | Menghapus data demo |
| `npm run db:reset` | Undo semua migration, migrate ulang, lalu seed |

## Data demo

Isi untuk presentasi: 15 anggota aktif, 2 pendaftar, 1 Pengurus, latihan dua kali seminggu (6 minggu ke belakang dengan presensi, 2 minggu ke depan), 6 pertandingan selesai dengan statistik, 2 pertandingan terjadwal, 3 tagihan iuran, dan notifikasi. Semua orang dan tim di dalamnya fiktif.

```bash
npm run db:seed:demo        # aman dijalankan dua kali
npm run db:seed:demo:undo   # menghapus data demo saja
```

| Akun | Role | Password |
| --- | --- | --- |
| `laras.kusumawardani@demo.courthub.id` | PENGURUS | `DEMO_PASSWORD` |
| `raka.pradipta@demo.courthub.id` (dan 14 lainnya) | ANGGOTA | `DEMO_PASSWORD` |

- **Penanda:** email berakhiran `@demo.courthub.id`; lokasi dan periode tagihan berawalan `[DEMO] `. Undo memakai penanda ini, jadi jangan dipakai untuk data asli.
- **Undo** juga menghapus catatan milik akun demo di data asli, mis. presensi mereka di sesi yang dibuka saat presentasi. Data asli lainnya dan akun Pengurus asli tidak dihapus. Pembayaran asli yang diverifikasi Pengurus demo tetap LUNAS, tetapi nama verifikatornya kosong.
- Tanggal latihan dan pertandingan dihitung dari hari seeder dijalankan. Untuk memperbaruinya, jalankan undo lalu seed lagi menjelang presentasi. Jatuh tempo tagihan tetap akhir Oktober–Desember 2026.
- Pengurus asli ikut dihitung sebagai user AKTIF tetapi tidak punya presensi demo, jadi tampil 0% di rekap.
- Pembayaran yang menunggu verifikasi tidak disertakan karena butuh file bukti; unggah bukti dari aplikasi untuk mendemokannya.

## API Auth

Base URL: `http://localhost:3000/api`. Endpoint bertanda **Bearer** butuh header `Authorization: Bearer <accessToken>`.

| Method | Path | Auth | Keterangan |
| --- | --- | --- | --- |
| POST | `/auth/register` | Publik | Daftar anggota baru (role ANGGOTA, status MENUNGGU). Notifikasi dikirim ke semua Pengurus aktif. |
| POST | `/auth/login` | Publik | Login dengan email & password. Mengembalikan `accessToken` (15 menit), `refreshToken` (7 hari), dan data user. |
| POST | `/auth/refresh` | Publik | Tukar `refreshToken` dengan pasangan token baru (rotasi; token lama tidak berlaku lagi). |
| POST | `/auth/logout` | Bearer | Mencabut refresh token. |
| GET | `/auth/me` | Bearer | Data user yang sedang login. |
| PUT | `/auth/password` | Bearer | Ganti password (`password_lama`, `password_baru`, `konfirmasi_password`). Refresh token dicabut. |

Error validasi mengembalikan 400 dengan `data` berisi daftar `{ field, message }`.

Password baru harus 8 karakter sampai 72 byte. Login dan register masing-masing maksimal 10 request per menit per IP, ditambah batas untuk percobaan yang gagal, mis. 5 login gagal per 15 menit untuk satu akun. Kalau terlampaui: 429 dengan `data.retryAfter` (detik). Daftar batas lengkap, `CORS_ORIGINS`, dan `TRUST_PROXY` dijelaskan di [docs/perubahan/02-keamanan.md](docs/perubahan/02-keamanan.md).

Postman collection ada di `docs/postman/CourtHub.postman_collection.json`. Request Login dan Refresh otomatis menyimpan token ke collection variable `accessToken` / `refreshToken`; request Tambah Anggota dan Daftar Pendaftar menyimpan `memberId`.

## API Anggota

Semua endpoint butuh **Bearer** dan password sementara harus sudah diganti (kalau belum: 403 "Ganti password terlebih dahulu").

| Method | Path | Akses | Keterangan |
| --- | --- | --- | --- |
| GET | `/members` | PENGURUS | Daftar anggota, urut nama. Query: `q` (nama/NIM), `posisi`, `angkatan`, `status`, `role`, `page` (default 1), `limit` (default 20, maks 100). Mengembalikan `{ items, pagination }`. |
| GET | `/members/:id` | PENGURUS, atau Anggota untuk id miliknya sendiri | Detail anggota. |
| POST | `/members` | PENGURUS | Tambah anggota (langsung AKTIF). Mengembalikan `{ member, passwordSementara }`; password sementara hanya muncul sekali di sini. |
| PUT | `/members/:id` | PENGURUS | Ubah data. Kirim field yang berubah saja; `posisi`, `nomor_punggung`, `tinggi_cm` bisa dikosongkan dengan `null`. Role, status, dan password diabaikan. |
| PATCH | `/members/:id/approve` | PENGURUS | Setujui pendaftar: MENUNGGU → AKTIF + notifikasi. |
| PATCH | `/members/:id/reject` | PENGURUS | Tolak pendaftar: MENUNGGU → NONAKTIF + notifikasi. Body opsional `{ alasan }`. |
| PATCH | `/members/:id/deactivate` | PENGURUS | AKTIF → NONAKTIF, refresh token dicabut. Tidak bisa untuk diri sendiri atau Pengurus aktif terakhir. |
| PATCH | `/members/:id/activate` | PENGURUS | NONAKTIF → AKTIF. |
| PATCH | `/members/:id/role` | PENGURUS | Ubah role `{ role }` akun AKTIF, refresh token dicabut. Tidak bisa menurunkan diri sendiri atau Pengurus aktif terakhir. |
| POST | `/members/:id/reset-password` | PENGURUS | Buat password sementara baru `{ passwordSementara }`, refresh token dicabut. |
| POST | `/members/:id/photo` | PENGURUS | Upload/ganti foto anggota. Aturan sama dengan `POST /profile/photo`. |
| DELETE | `/members/:id/photo` | PENGURUS | Hapus foto anggota. |

Tidak ada penghapusan permanen; gunakan `deactivate`. NIM dan email harus unik, sedangkan nomor punggung unik di antara anggota AKTIF (bentrok → 409).

## API Profil

Profil milik user yang sedang login. Semua endpoint butuh **Bearer** dan password sementara harus sudah diganti.

| Method | Path | Akses | Keterangan |
| --- | --- | --- | --- |
| GET | `/profile` | Semua role | Data user sendiri. |
| PATCH | `/profile` | Semua role | Ubah `no_hp` (10-15 digit) dan/atau `tinggi_cm` (1-250). Field lain ditolak: 400 "Field berikut tidak boleh diubah: ...". |
| POST | `/profile/photo` | Semua role | Upload/ganti foto: `multipart/form-data`, field `foto`, JPG/PNG/WEBP, maks 2 MB. Mengembalikan `{ foto_path, foto_url }`; file lama dihapus. |
| DELETE | `/profile/photo` | Semua role | Hapus foto. Tetap 200 jika memang belum ada foto. |

`foto_url` adalah path relatif terhadap alamat server **tanpa** `/api`, mis. `/uploads/profiles/<uuid>.jpg` → `http://localhost:3000/uploads/profiles/<uuid>.jpg`, atau `null` jika belum ada foto. Field ini ada di semua response yang memuat data user (auth, anggota, profil).

## API Jadwal

Semua endpoint butuh **Bearer** dan password sementara harus sudah diganti.

| Method | Path | Akses | Keterangan |
| --- | --- | --- | --- |
| GET | `/schedules` | Semua role | Daftar jadwal, urut tanggal lalu jam mulai. Query: `q` (lokasi/materi), `dari` & `sampai` (YYYY-MM-DD, inklusif), `status`, `page` (default 1), `limit` (default 20, maks 100). Tanpa filter tanggal: mulai hari ini. Mengembalikan `{ items, pagination }`. |
| GET | `/schedules?bulan=YYYY-MM` | Semua role | Semua jadwal di bulan itu untuk kalender; `pagination` bernilai `null`. Tidak bisa digabung dengan `dari`/`sampai`. |
| GET | `/schedules/:id` | Semua role | Detail jadwal. |
| POST | `/schedules` | PENGURUS | Tambah jadwal: `tanggal` (minimal hari ini), `jam_mulai`, `jam_selesai` (HH:mm), `lokasi`, opsional `materi`, `catatan`, `ulang_mingguan` (1-12). Mengembalikan `{ items }`. |
| PUT | `/schedules/:id` | PENGURUS | Ubah satu jadwal (bukan seluruh seri). Kirim field yang berubah saja. 409 jika sudah dibatalkan, atau jika tanggal/jam diubah padahal sudah ada sesi presensi. |
| PATCH | `/schedules/:id/cancel` | PENGURUS | AKTIF → DIBATALKAN. Body opsional `{ alasan }`, ditambahkan ke `catatan`. |
| DELETE | `/schedules/:id` | PENGURUS | Hapus permanen. 409 jika sudah punya sesi presensi. |

Setiap jadwal memuat `punyaSesiPresensi` (boolean). Tanggal dan jam selalu waktu Jakarta (WIB). Tambah, ubah, batal, dan hapus mengirim notifikasi tipe `JADWAL` ke semua user AKTIF; jadwal berulang cukup satu notifikasi per user, dan menghapus jadwal yang sudah lewat atau sudah dibatalkan tidak mengirim notifikasi.

## API Presensi

Semua endpoint butuh **Bearer** dan password sementara harus sudah diganti.

| Method | Path | Akses | Keterangan |
| --- | --- | --- | --- |
| GET | `/attendance/sessions/active` | Semua role | Sesi yang sedang terbuka hari ini dan presensi milik user, atau `null`. `kode` dan `qrText` hanya dikirim ke Pengurus. |
| POST | `/attendance/scan` | Semua role | Body `{ kode }`: kode 6 karakter atau isi QR `COURTHUB:<kode>`, huruf besar/kecil bebas. HADIR, atau TERLAMBAT jika lewat 15 menit dari jam mulai. 400 kode salah; 409 sesi ditutup atau sudah presensi. |
| POST | `/attendance/permission` | Semua role | Ajukan izin/sakit: `{ session_id, status: IZIN\|SAKIT, alasan }`, alasan minimal 5 karakter, hanya saat sesi terbuka. |
| GET | `/attendance/me` | Semua role | Riwayat sendiri dan ringkasannya. Query: `dari`, `sampai`, `page`, `limit`. |
| POST | `/attendance/sessions` | PENGURUS | Buka sesi: `{ schedule_id }`. Hanya pada hari jadwal, satu sesi per jadwal. Mengembalikan `{ session, qrText }`. |
| GET | `/attendance/sessions` | PENGURUS | Daftar sesi. Query: `status` (`terbuka`/`ditutup`), `dari`, `sampai`, `page`, `limit`. |
| GET | `/attendance/sessions/:id` | PENGURUS | Sesi, ringkasan, `attendances`, dan `belum_presensi` (kosong jika sesi sudah ditutup). |
| PATCH | `/attendance/sessions/:id/close` | PENGURUS | Tutup sesi. User AKTIF yang belum presensi menjadi ALPA. |
| POST | `/attendance/sessions/:id/records` | PENGURUS | Catat manual: `{ user_id, status, alasan? }`. Boleh juga setelah sesi ditutup. 409 jika sudah punya catatan. |
| PATCH | `/attendance/records/:id` | PENGURUS | Koreksi: `{ status, alasan? }`. `alasan` wajib untuk IZIN/SAKIT dan dikosongkan jika tidak dikirim. |
| GET | `/attendance/recap` | PENGURUS | Rekap per user AKTIF, urut persentase tertinggi. Query: `dari`, `sampai`, `q` (nama/NIM). |

- **Persentase kehadiran** = (hadir + terlambat) / total sesi × 100, satu desimal. Total sesi adalah semua sesi yang **sudah ditutup** dalam rentang itu.
- Tanpa `dari`/`sampai`, rekap dan riwayat memakai 30 hari terakhir. Rentang memakai tanggal jadwal (WIB).
- `waktu`, `dibuka_pada`, dan `ditutup_pada` berformat ISO UTC; tanggal dan jam jadwal adalah WIB.
- Notifikasi (tipe `PENGINGAT`): sesi dibuka ke semua user AKTIF, pengajuan izin/sakit ke Pengurus AKTIF, dan koreksi ke anggota yang bersangkutan.

## API Pertandingan

Semua endpoint butuh **Bearer** dan password sementara harus sudah diganti.

| Method | Path | Akses | Keterangan |
| --- | --- | --- | --- |
| GET | `/matches` | Semua role | Daftar, terbaru dulu. Query: `q` (nama lawan), `jenis`, `status`, `hasil`, `dari`, `sampai`, `page`, `limit`. Mengembalikan `{ items, pagination, rekor }`. |
| GET | `/matches/:id` | Semua role | Detail, roster, dan skor per babak. |
| POST | `/matches` | PENGURUS | Tambah: `lawan`, `tanggal`, `jam` (HH:mm), `lokasi`, `jenis` (SPARRING/LIGA/TURNAMEN). |
| PUT | `/matches/:id` | PENGURUS | Ubah data di atas; kirim field yang berubah saja. 409 jika sudah dibatalkan. |
| PUT | `/matches/:id/roster` | PENGURUS | Ganti seluruh roster: `{ user_ids: [] }`, maksimal 12 user AKTIF. 409 jika mengeluarkan pemain yang sudah punya statistik. |
| PUT | `/matches/:id/score` | PENGURUS | Isi atau koreksi skor: `{ skor_kuarter }`. Status menjadi SELESAI. 409 jika roster kurang dari 5 pemain. |
| PATCH | `/matches/:id/cancel` | PENGURUS | TERJADWAL → DIBATALKAN. Body opsional `{ alasan }`, hanya dikirim di notifikasi. |
| DELETE | `/matches/:id` | PENGURUS | Hapus permanen beserta roster. 409 jika sudah punya statistik pemain. |

- **`skor_kuarter`**: `[{ "babak": "Q1", "tim": 18, "lawan": 15 }, ...]`. Q1-Q4 wajib dan berurutan, nilai 0-200. OT1, OT2, dst. (maksimal 10) hanya boleh ada jika skor sebelumnya seri. Skor akhir tidak boleh seri.
- **`rekor`** (`{ menang, kalah, total_selesai }`) hanya mengikuti filter `jenis`, `dari`, dan `sampai`.
- Notifikasi (tipe `PERTANDINGAN`): tambah, ubah, hapus, hasil, dan batal ke semua user AKTIF; roster hanya ke pemain yang baru masuk. Ubah dan hapus hanya diberitahukan jika pertandingan masih TERJADWAL.

## API Statistik

Semua endpoint butuh **Bearer** dan password sementara harus sudah diganti.

| Method | Path | Akses | Keterangan |
| --- | --- | --- | --- |
| GET | `/matches/:id/stats` | Semua role | Pengurus: seluruh roster. Anggota: hanya barisnya sendiri (403 jika tidak di roster), `total_poin_pemain` dan `peringatan` selalu `null`. |
| PUT | `/matches/:id/stats` | PENGURUS | Input atau timpa banyak pemain sekaligus: `{ stats: [...] }`. 409 jika pertandingan belum SELESAI, 400 jika pemain tidak di roster. |
| PUT | `/stats/:statId` | PENGURUS | Ubah satu baris; kirim field yang berubah saja. |
| DELETE | `/stats/:statId` | PENGURUS | Hapus satu baris. |
| GET | `/stats/players` | PENGURUS | Pemain AKTIF yang punya statistik + ringkasan. Query: `q` (nama/NIM), `posisi`, `page`, `limit`. |
| GET | `/stats/players/:userId` | Semua role | Ringkasan, `tren` (`n` 5-10 pertandingan terakhir), dan `game_log` (filter `lawan`). Anggota hanya untuk dirinya. |
| GET | `/stats/me` | Semua role | Sama seperti di atas untuk user yang login. |
| GET | `/stats/leaderboard` | Semua role | Query: `kategori` (`ppg`, `rpg`, `apg`, `spg`, `bpg`, `fg_pct`, `tp_pct`, `ft_pct`, `eff`; default `ppg`), `min_games`, `limit`, `jenis`. |
| GET | `/stats/search` | Semua role | `q`: nama pemain atau lawan. Anggota: hanya barisnya sendiri, lewat nama lawan. |

**Input per pemain:** `user_id`, `menit` (0-60), `fgm`, `fga`, `tpm`, `tpa`, `ftm`, `fta`, `oreb`, `dreb`, `ast`, `stl`, `blk`, `tov` (0-200), `pf` (0-5). Semua wajib di `PUT /matches/:id/stats`. Tembakan 3 angka (`tpm`/`tpa`) termasuk dalam `fgm`/`fga`, dan sisanya (tembakan 2 angka) juga harus made ≤ attempt: `fgm - tpm` ≤ `fga - tpa`. Error menyebut pemain dan field-nya, mis. `stats[2].fgm`.

**Rumus** (dihitung saat dibaca, tidak disimpan, kecuali poin):

| Nilai | Rumus |
| --- | --- |
| Poin | 2 × (FGM − TPM) + 3 × TPM + FTM. Dihitung server; `poin` dari client diabaikan. |
| EFF | (PTS + REB + AST + STL + BLK) − (FGA − FGM) − (FTA − FTM) − TOV |
| FG%, 3PT%, FT% | total made / total attempt × 100, 1 desimal; `null` jika attempt 0 |
| PPG, RPG, APG, SPG, BPG, MPG, TPG, EFF rata-rata | total / jumlah pertandingan, 2 desimal |

- **`peringatan`** berisi teks jika total poin pemain berbeda dengan skor tim; datanya tetap tersimpan.
- **Leaderboard:** nilai sama mendapat rank sama (1, 2, 2, 4). Kategori persentase hanya memuat pemain dengan minimal 5 attempt.

## API Iuran

Semua endpoint butuh **Bearer** dan password sementara harus sudah diganti.

| Method | Path | Akses | Keterangan |
| --- | --- | --- | --- |
| GET | `/fees/me` | Semua role | Tagihan sendiri dan ringkasannya. Query: `q` (periode), `status`. |
| POST | `/fees/payments/:paymentId/proof` | Pemilik | Upload atau ganti bukti: `multipart/form-data`, field `bukti`, JPG/PNG, maks 2 MB. Status menjadi MENUNGGU_VERIFIKASI. 409 jika sudah LUNAS. |
| GET | `/fees/payments/:paymentId/bukti` | Pemilik atau PENGURUS | File gambar bukti (bukan JSON). 404 jika belum ada. |
| GET | `/fees` | PENGURUS | Daftar tagihan + `ringkasan`, jatuh tempo terbaru dulu. Query: `q` (periode), `page`, `limit`. |
| POST | `/fees` | PENGURUS | Buat tagihan untuk semua user AKTIF: `periode` (maks 20, unik), `nominal` (1 sampai 10.000.000), `jatuh_tempo` (YYYY-MM-DD). Mengembalikan `{ fee, jumlah_tagihan }`. |
| GET | `/fees/:id` | PENGURUS | Tagihan, `ringkasan`, dan `pembayaran`. Query: `q` (nama/NIM anggota), `status`. |
| PUT | `/fees/:id` | PENGURUS | Ubah; kirim field yang berubah saja. 409 jika nominal diubah padahal sudah ada yang LUNAS. |
| DELETE | `/fees/:id` | PENGURUS | Hapus permanen beserta pembayaran dan file bukti. 409 jika sudah ada yang LUNAS. |
| POST | `/fees/:id/sync` | PENGURUS | Tambahkan user AKTIF yang belum punya tagihan ini, mis. anggota baru. Mengembalikan `{ ditambahkan }`. |
| PATCH | `/fees/payments/:paymentId/verify` | PENGURUS | MENUNGGU_VERIFIKASI → LUNAS (TRANSFER). |
| PATCH | `/fees/payments/:paymentId/reject` | PENGURUS | MENUNGGU_VERIFIKASI → BELUM_BAYAR: `{ alasan }`, minimal 5 karakter. File bukti dihapus. |
| PATCH | `/fees/payments/:paymentId/cash` | PENGURUS | BELUM_BAYAR atau MENUNGGU_VERIFIKASI → LUNAS (TUNAI). |
| PATCH | `/fees/payments/:paymentId/revert` | PENGURUS | Koreksi LUNAS → BELUM_BAYAR: `{ alasan }`. |
| GET | `/fees/recap` | PENGURUS | Rekap kas, `per_periode`, dan `penunggak`. Query: `dari`, `sampai` (jatuh tempo; default semua). |
| POST | `/fees/reminders/run` | PENGURUS | Jalankan pengingat hari ini sekarang juga (untuk demo). |

- **Uang** selalu integer Rupiah; `total_*` berupa Rupiah, sedangkan `lunas`, `menunggu`, `belum_bayar`, dan `belum_lunas` berupa jumlah tagihan. `ringkasan` tidak mengikuti filter.
- **`tanggal`** pembayaran adalah tanggal LUNAS (WIB, YYYY-MM-DD).
- **Menunggak** (`terlambat`, `penunggak`, `total_tunggakan`): belum LUNAS, termasuk yang menunggu verifikasi, dan jatuh temponya sebelum hari ini.
- **Bukti bayar** tidak bisa dibuka lewat `/uploads/bukti/...` (404). Aplikasi harus mengirim header `Authorization` saat memuat gambarnya.
- Notifikasi (tipe `IURAN`): tagihan baru, hasil verifikasi, penolakan, dan pembayaran tunai ke anggota; bukti baru ke Pengurus AKTIF.

### Pengingat otomatis

Setiap hari pukul 08:00 WIB, cron (`src/jobs/feeReminder.job.js`) mengingatkan pembayaran BELUM_BAYAR yang jatuh tempo 3 hari lagi. Notifikasi yang sama tidak dikirim dua kali di hari yang sama.

- Cron berjalan di dalam proses server. Kalau server mati pada pukul 08:00, pengingat hari itu terlewat; jalankan `POST /fees/reminders/run` di hari yang sama.
- `ENABLE_CRON=false` di `.env` mematikan cron. Nilai lain, atau tidak diisi, berarti aktif.

## API Analisis AI

Semua endpoint butuh **Bearer** dan password sementara harus sudah diganti.

| Method | Path | Akses | Keterangan |
| --- | --- | --- | --- |
| POST | `/ai/evaluation` | Semua role | Evaluasi pemain: `{ user_id?, force? }`. Tanpa `user_id` = diri sendiri; Anggota hanya dirinya (403). |
| POST | `/ai/training` | Semua role | Program latihan: `{ scope: "pemain"\|"tim", user_id?, force? }`. Scope `tim` khusus Pengurus. |
| POST | `/ai/starting-five` | PENGURUS | Saran 5 pemain inti: `{ match_id, force? }`. 409 jika pertandingan bukan TERJADWAL atau roster kurang dari 5 pemain aktif. |
| GET | `/ai/analyses` | Semua role | Riwayat, terbaru dulu. Query: `tipe`, `user_id`, `match_id`, `page`, `limit`. Anggota hanya melihat analisis tentang dirinya. |
| GET | `/ai/analyses/:id` | Semua role | Detail, aturan akses sama. |
| GET | `/ai/quota` | Semua role | `{ terpakai, batas, sisa, reset_pada }`. |

Response analisis: `{ id, tipe, scope, target, match, hasil, dibuat_pada, label, dariCache, kuota }` (`dariCache` dan `kuota` tidak ada di riwayat). `label` wajib ditampilkan bersama hasilnya.

**Isi `hasil`:**

| Tipe | Bentuk |
| --- | --- |
| EVALUASI | `{ ringkasan, kekuatan[2-5], kelemahan[2-5], tren: { arah: naik\|turun\|stabil, penjelasan }, perbandingan_tim }` |
| LATIHAN | `{ fokus[1-4], frekuensi_per_minggu, program[1-7]: { hari, fokus, latihan[1-6]: { nama, durasi_menit, set_repetisi, deskripsi } }, catatan }` |
| STARTING5 | `{ lineup[5]: { kode, pemain: { id, nama, nomor_punggung, posisi, foto_url }, posisi, alasan }, catatan }`. `posisi` di luar `pemain` adalah posisi yang disarankan. |

- **Data yang dianalisis:** maksimal 10 pertandingan SELESAI terakhir dan persentase kehadiran 30 hari terakhir. Evaluasi dan latihan butuh minimal 3 pertandingan dengan statistik (kurang → 422).
- **Privasi:** nama, NIM, email, dan no. HP tidak pernah dikirim ke layanan AI. Pemain disebut `P1`, `P2`, dst.; yang tersimpan di database juga versi berkode. Kode diganti nama saat hasil dibaca.
- **Cache:** jika datanya belum berubah sejak analisis terakhir, hasil tersimpan dikembalikan dengan `dariCache: true`, tanpa memakai kuota. `force: true` meminta analisis baru.
- **Kuota:** 10 analisis baru per user per hari, reset pukul 00:00 WIB (penuh → 429). Cache dan kegagalan tidak dihitung.
- **Rate limit:** semua `/ai/*` maksimal 20 request per menit per IP (429).
- **Waktu tunggu:** satu panggilan AI maksimal 30 detik, dan diulang sekali jika jawabannya tidak sesuai skema. Beri client timeout minimal 70 detik.
- **Galat:** 502 jawaban AI tetap tidak valid; 503 layanan sibuk, dengan `data.terakhir` berisi analisis terakhir yang tersimpan (atau `null`); 500 "Konfigurasi layanan AI bermasalah", periksa `.env` dan log server.
- Notifikasi (tipe `PENGINGAT`) dikirim ke pemain jika Pengurus membuat evaluasi atau program latihan untuknya.

### Mengganti layanan AI

Cukup ubah `.env` lalu restart server:

| Layanan | `AI_BASE_URL` | `AI_MODEL` | `GROQ_API_KEY` |
| --- | --- | --- | --- |
| Groq | `https://api.groq.com/openai/v1` | `llama-3.3-70b-versatile` | key dari Groq |
| Gemini | `https://generativelanguage.googleapis.com/v1beta/openai/` | mis. `gemini-3.5-flash-lite` | key dari Google AI Studio |
| Ollama (lokal) | `http://localhost:11434/v1` | `<model>` yang sudah di-pull | `ollama` |

`AI_MOCK=true` mengembalikan respons tiruan tanpa memanggil layanan apa pun. Hanya dalam mode ini, body `mock: "tidak_valid"` atau `"sekali_tidak_valid"` mensimulasikan jawaban AI yang rusak.

## API Notifikasi

Semua endpoint butuh **Bearer** dan password sementara harus sudah diganti. Setiap user hanya mengakses notifikasinya sendiri; id milik orang lain → 404.

| Method | Path | Akses | Keterangan |
| --- | --- | --- | --- |
| GET | `/notifications` | Semua role | Riwayat, terbaru dulu. Query: `tipe` (`JADWAL`, `PENGINGAT`, `PERTANDINGAN`, `IURAN`), `belum_dibaca` (`true` = hanya yang belum dibaca, `false` = hanya yang sudah), `page`, `limit`. Mengembalikan `{ items, pagination }`. |
| GET | `/notifications/unread-count` | Semua role | `{ total, per_tipe }`, keempat tipe selalu ada. |
| GET | `/notifications/since` | Semua role | Untuk polling. Query: `after_id`, `limit` (default 50, maks 100). Mengembalikan `{ items, latest_id }`, urut id terlama dulu. |
| PATCH | `/notifications/:id/read` | Semua role | Tandai satu notifikasi dibaca. |
| PATCH | `/notifications/read-all` | Semua role | Tandai semua dibaca, atau per tipe dengan `?tipe=`. Mengembalikan `{ diperbarui }`. |
| DELETE | `/notifications/:id` | Semua role | Hapus permanen. |

**Polling (WorkManager):**

1. Pertama kali, panggil `/notifications/since` tanpa `after_id`. Responsnya hanya `{ latest_id }` (0 jika belum ada notifikasi); simpan nilainya.
2. Berikutnya kirim `after_id=<latest_id tersimpan>`, tampilkan `items`, lalu simpan `latest_id` yang baru.
3. Jika jumlah `items` sama dengan `limit`, langsung panggil lagi karena mungkin masih ada sisanya.

`created_at` berformat ISO UTC. Response hanya memuat `tipe`, tanpa tautan ke data asalnya.

## API Dashboard

Semua endpoint butuh **Bearer** dan password sementara harus sudah diganti.

| Method | Path | Akses | Keterangan |
| --- | --- | --- | --- |
| GET | `/dashboard/pengurus` | PENGURUS | `anggota_aktif`, `pendaftar_menunggu`, `latihan_berikutnya`, `sesi_presensi_terbuka`, `rata_kehadiran_bulan_ini`, `pertandingan_berikutnya`, `rekor`, `iuran`, `notifikasi_belum_dibaca`. |
| GET | `/dashboard/anggota` | Semua role, untuk dirinya sendiri | `latihan_berikutnya`, `sesi_presensi_terbuka` (+ `status_presensi_saya`), `kehadiran_saya`, `statistik_saya`, `pertandingan_berikutnya` (+ `saya_di_roster`), `iuran_saya`, `notifikasi_belum_dibaca`. |

- Latihan, sesi, pertandingan, `statistik_saya`, dan `tagihan_terdekat` bernilai `null` jika tidak ada.
- **Berikutnya** berarti jam mulainya belum lewat (WIB). Latihan yang sedang berjalan terlihat di `sesi_presensi_terbuka`, tanpa kode presensi.
- **`anggota_aktif`** dan rata-rata kehadiran mencakup semua user AKTIF, termasuk Pengurus, sama seperti rekap presensi. Persentase bernilai 0 jika belum ada sesi yang ditutup.
- **`kehadiran_saya`** memakai 30 hari terakhir: `persentase` = (`hadir` + `terlambat`) / `total_sesi`.
- **`iuran`** memakai aturan rekap iuran: tunggakan hanya yang sudah lewat jatuh tempo. Di `iuran_saya`, `belum_lunas` mencakup semua yang belum LUNAS, dan `tagihan_terdekat` adalah yang jatuh temponya paling awal di antaranya.

## API Laporan

Khusus **PENGURUS**. Isinya data untuk ekspor CSV; file CSV-nya ditulis oleh aplikasi.

| Method | Path | Satu baris per | Kolom | `ringkasan` |
| --- | --- | --- | --- | --- |
| GET | `/reports/attendance` | User AKTIF | No, Nama, NIM, Angkatan, Posisi, Total Sesi, Hadir, Terlambat, Izin, Sakit, Alpa, Persentase Kehadiran (%) | `jumlah_sesi`, `rata_kehadiran` |
| GET | `/reports/fees` | Anggota per tagihan | No, Periode, Jatuh Tempo, Nama, NIM, Nominal (Rp), Status, Metode, Tanggal Bayar, Diverifikasi Oleh | `total_tagihan`, `total_terbayar`, `total_tunggakan`, `persentase_terbayar` |
| GET | `/reports/stats` | Pemain yang punya statistik | No, Nama, NIM, Posisi, Games, PPG, RPG, APG, SPG, BPG, FG%, 3PT%, FT%, EFF, Total Poin | `jumlah_pertandingan`, `menang`, `kalah` |

- Query `dari` dan `sampai` (YYYY-MM-DD) wajib, maksimal 366 hari termasuk kedua ujungnya; selain itu 400. `/reports/stats` juga menerima `jenis` (`SPARRING`, `LIGA`, `TURNAMEN`).
- Rentang memakai tanggal jadwal (presensi, hanya sesi yang sudah ditutup), jatuh tempo (iuran), dan tanggal pertandingan (statistik, hanya yang SELESAI).
- Response: `{ jenis, periode: { dari, sampai }, dibuat_pada, kolom, baris, ringkasan }`. `jenis` berisi `PRESENSI`, `IURAN`, atau `STATISTIK`; `dibuat_pada` berformat ISO UTC.
- Angka dikirim sebagai number, NIM sebagai teks. Sel tanpa nilai berisi `""`, mis. tanggal bayar yang belum ada atau FG% tanpa percobaan tembakan.
- Laporan statistik juga memuat pemain yang kini nonaktif; laporan presensi tidak.
- Saat menulis CSV, aplikasi harus memberi tanda kutip pada teks yang memuat koma, kutip, atau baris baru, dan menetralkan teks yang diawali `=`, `+`, `-`, atau `@` supaya tidak dijalankan Excel sebagai rumus (nama diisi sendiri oleh pendaftar).

## Database

PostgreSQL di Supabase, dikelola lewat migration Sequelize (`src/migrations`). Semua nama tabel/kolom snake_case; nilai enum disimpan sebagai `VARCHAR` + `CHECK` constraint.

| # | Tabel | Model | Isi |
| --- | --- | --- | --- |
| 1 | `users` | User | Akun pengurus & anggota (role, status, posisi, nomor punggung) |
| 2 | `schedules` | Schedule | Jadwal latihan |
| 3 | `attendance_sessions` | AttendanceSession | Sesi presensi per jadwal (kode 6 karakter) |
| 4 | `attendances` | Attendance | Presensi anggota per sesi |
| 5 | `matches` | Match | Pertandingan & skor |
| 6 | `match_rosters` | MatchRoster | Pemain yang didaftarkan per pertandingan |
| 7 | `player_stats` | PlayerStat | Statistik pemain per pertandingan |
| 8 | `fees` | Fee | Iuran per periode |
| 9 | `fee_payments` | FeePayment | Pembayaran iuran per anggota + verifikasi |
| 10 | `ai_analyses` | AiAnalysis | Riwayat analisis AI (evaluasi, latihan, starting 5) |
| 11 | `notifications` | Notification | Notifikasi untuk pengguna |

Server memakai maksimal 10 koneksi database (`src/config/config.js`), sedangkan pooler Supabase menerima 15 dari semua proses. Jangan menjalankan dua server ke database yang sama; saat beban tinggi akan muncul error `EMAXCONNSESSION`.

### Migrate & seed

1. Pastikan `DATABASE_URL` di `.env` sudah benar, lalu isi data akun Pengurus pertama:
   ```
   SEED_PENGURUS_NAMA=
   SEED_PENGURUS_NIM=
   SEED_PENGURUS_EMAIL=
   SEED_PENGURUS_PASSWORD=
   SEED_PENGURUS_NO_HP=
   SEED_PENGURUS_ANGKATAN=
   ```
2. Buat semua tabel:
   ```bash
   npm run db:migrate
   ```
3. Buat akun Pengurus pertama (aman dijalankan berulang; dilewati kalau email sudah ada):
   ```bash
   npm run db:seed
   ```
4. Cek di Supabase Dashboard → **Table Editor**: 11 tabel di atas muncul (plus `SequelizeMeta` yang mencatat migration), dan tabel `users` berisi 1 akun dengan role `PENGURUS` dan status `AKTIF`.

> `npm run db:reset` menghapus **semua** tabel beserta datanya lalu membuat ulang. Jangan dipakai di database yang sudah berisi data asli.

## Status Fitur

✅ selesai dan sudah diuji · ⏳ belum

| Fitur | Status |
| --- | --- |
| Auth, profil, dan data anggota | ✅ |
| Jadwal latihan | ✅ |
| Pengingat 2 jam sebelum latihan | ⏳ |
| Presensi kode/QR, izin/sakit, rekap | ✅ |
| Pertandingan dan roster | ✅ |
| Statistik pemain dan leaderboard | ✅ |
| Iuran, bukti bayar, pengingat H-3 | ✅ |
| Analisis AI | ✅ |
| Notifikasi | ✅ |
| Dashboard | ✅ |
| Data laporan untuk ekspor CSV | ✅ |
| Data demo | ✅ |

## Progres Mingguan

### Minggu 1 (15–21 Des)

| Fitur | Cakupan | Status |
| --- | --- | --- |
| Setup | Express, Sequelize, koneksi Supabase, migration 11 tabel, seeder Pengurus | ✅ |
| Auth | Register, login, refresh token, logout, ganti password, middleware role | ✅ |
| Anggota | Daftar/cari/filter, tambah, ubah, setujui/tolak pendaftar, nonaktif/aktifkan, ubah role, reset password | ✅ |
| Keamanan | Rate limiting auth, helmet, CORS, batas panjang password, algoritma JWT dikunci | ✅ |
| Profil | Lihat & ubah profil sendiri, upload/hapus foto (sendiri, dan anggota lain oleh Pengurus) | ✅ |

### Minggu 2 (22–28 Des)

| Fitur | Cakupan | Status |
| --- | --- | --- |
| Jadwal latihan | Daftar/cari/filter, kalender per bulan, tambah (termasuk berulang mingguan), ubah, batalkan, hapus, notifikasi | ✅, ⏳ pengingat 2 jam sebelum latihan |
| Presensi | Buka/tutup sesi dengan kode & QR, scan, izin/sakit, koreksi & catat manual, rekap, riwayat sendiri | ✅ |
| Pertandingan | Daftar/cari/filter + rekor, tambah, ubah, roster, skor per babak + OT, batalkan, hapus, notifikasi | ✅ |
| Statistik pemain | Input box score, ubah/hapus per baris, rata-rata, persentase, EFF, tren, leaderboard, pencarian, unit test | ✅ |
| Iuran | Tagihan per periode, bukti bayar, verifikasi/tolak/tunai/koreksi, sync anggota baru, rekap & penunggak, riwayat sendiri, pengingat H-3 | ✅ |

Minggu 2 ditutup dengan lima modul: jadwal, presensi, pertandingan, statistik, dan iuran. Yang belum dibuat: pengingat 2 jam sebelum latihan.

### Minggu 3 (29 Des – 4 Jan)

| Fitur | Cakupan | Status |
| --- | --- | --- |
| Analisis AI | Evaluasi pemain, program latihan pemain/tim, starting five, anonimisasi, cache, kuota harian, riwayat, unit test | ✅ (lebih awal, 28 Des) |
| Notifikasi | Riwayat + filter, jumlah belum dibaca, polling, tandai dibaca (satu/semua/per tipe), hapus | ✅ (lebih awal, 28 Des) |
| Dashboard | Ringkasan untuk Pengurus dan untuk anggota | ✅ (29 Des) |
| Laporan | Data ekspor CSV presensi, iuran, dan statistik per rentang tanggal | ✅ (29 Des) |
| Finishing | Batas request per menit, pesan error seragam, pemeriksaan `.env`, berhenti dengan rapi, data demo, regresi semua modul, dokumentasi | ✅ (29 Des) |

### Progres commit

Dikelompokkan menurut tanggal commit, sampai 29 Desember 2026. Daftar terbaru ada di [riwayat commit](https://github.com/zaknisdev/0010_API_CourtHub/commits/main).

| Minggu | Jumlah commit | Fokus |
| --- | --- | --- |
| Minggu 1 (15–21 Des) | 4 | Setup, database, dan auth |
| Minggu 2 (22–28 Des) | 11 | Modul fitur, dari anggota sampai notifikasi |
| Minggu 3 (29 Des – 4 Jan) | 14 | Dashboard, laporan, finishing, dan dokumentasi |
| **Total** | **29** | |

**Minggu 1 (15–21 Des)**

| Tanggal | Commit | Pesan |
| --- | --- | --- |
| 15 Des | [`da0f4ec`](https://github.com/zaknisdev/0010_API_CourtHub/commit/da0f4ec) | Initial commit |
| 15 Des | [`cb11d08`](https://github.com/zaknisdev/0010_API_CourtHub/commit/cb11d08) | backend: setup Express, Sequelize, koneksi Supabase |
| 15 Des | [`d4832cf`](https://github.com/zaknisdev/0010_API_CourtHub/commit/d4832cf) | backend: migration 11 tabel, model, dan seeder Pengurus |
| 15 Des | [`9280a83`](https://github.com/zaknisdev/0010_API_CourtHub/commit/9280a83) | backend: auth register, login, refresh token, logout, middleware role |

**Minggu 2 (22–28 Des)**

| Tanggal | Commit | Pesan |
| --- | --- | --- |
| 26 Des | [`21f2582`](https://github.com/zaknisdev/0010_API_CourtHub/commit/21f2582) | backend: modul data anggota (CRUD, approve/reject, aktif/nonaktif, role, reset password) |
| 26 Des | [`3daea06`](https://github.com/zaknisdev/0010_API_CourtHub/commit/3daea06) | backend: modul profil, jadwal latihan, dan penguatan keamanan |
| 26 Des | [`abbfa6b`](https://github.com/zaknisdev/0010_API_CourtHub/commit/abbfa6b) | backend: modul presensi (sesi, scan QR/kode, izin/sakit, koreksi, rekap, riwayat) |
| 26 Des | [`e29fcaf`](https://github.com/zaknisdev/0010_API_CourtHub/commit/e29fcaf) | backend: modul pertandingan (roster, skor per babak, rekor, batal, hapus) |
| 26 Des | [`bd691a0`](https://github.com/zaknisdev/0010_API_CourtHub/commit/bd691a0) | backend: notifikasi saat pertandingan terjadwal diubah atau dihapus |
| 27 Des | [`1e0c6cc`](https://github.com/zaknisdev/0010_API_CourtHub/commit/1e0c6cc) | backend: modul statistik pemain (box score, rata-rata, EFF, tren, leaderboard) |
| 27 Des | [`fb6e136`](https://github.com/zaknisdev/0010_API_CourtHub/commit/fb6e136) | backend: tolak statistik dengan tembakan 2 angka yang mustahil |
| 27 Des | [`086242a`](https://github.com/zaknisdev/0010_API_CourtHub/commit/086242a) | backend: modul iuran (tagihan, bukti bayar, verifikasi, rekap, pengingat) |
| 28 Des | [`fc4d295`](https://github.com/zaknisdev/0010_API_CourtHub/commit/fc4d295) | backend: modul analisis AI (evaluasi, program latihan, starting five) |
| 28 Des | [`f035982`](https://github.com/zaknisdev/0010_API_CourtHub/commit/f035982) | docs: catatan perubahan modul iuran dan analisis AI |
| 28 Des | [`da042e5`](https://github.com/zaknisdev/0010_API_CourtHub/commit/da042e5) | backend: modul notifikasi (riwayat, belum dibaca, polling, tandai dibaca, hapus) |

**Minggu 3 (29 Des – 4 Jan)**

| Tanggal | Commit | Pesan |
| --- | --- | --- |
| 29 Des | [`6993957`](https://github.com/zaknisdev/0010_API_CourtHub/commit/6993957) | backend: ringkasan per modul untuk dashboard dan laporan |
| 29 Des | [`8735b8b`](https://github.com/zaknisdev/0010_API_CourtHub/commit/8735b8b) | backend: modul dashboard (Pengurus dan anggota) |
| 29 Des | [`d6614ef`](https://github.com/zaknisdev/0010_API_CourtHub/commit/d6614ef) | backend: modul laporan (data ekspor CSV presensi, iuran, statistik) |
| 29 Des | [`593dd55`](https://github.com/zaknisdev/0010_API_CourtHub/commit/593dd55) | docs: koleksi Postman untuk dashboard dan laporan |
| 29 Des | [`6ce232a`](https://github.com/zaknisdev/0010_API_CourtHub/commit/6ce232a) | backend: catat error tanpa membocorkan rahasia |
| 29 Des | [`eb0c895`](https://github.com/zaknisdev/0010_API_CourtHub/commit/eb0c895) | backend: seragamkan semua response error |
| 29 Des | [`e826d3e`](https://github.com/zaknisdev/0010_API_CourtHub/commit/e826d3e) | backend: batas request per menit di login, register, dan AI |
| 29 Des | [`2110450`](https://github.com/zaknisdev/0010_API_CourtHub/commit/2110450) | backend: periksa environment variable saat server dinyalakan |
| 29 Des | [`88a5e7a`](https://github.com/zaknisdev/0010_API_CourtHub/commit/88a5e7a) | backend: batas body 1 MB dan gambar /uploads bisa dimuat dari origin lain |
| 29 Des | [`78ee075`](https://github.com/zaknisdev/0010_API_CourtHub/commit/78ee075) | backend: berhenti dengan rapi dan tangani error tingkat proses |
| 29 Des | [`eebbda7`](https://github.com/zaknisdev/0010_API_CourtHub/commit/eebbda7) | chore: npm audit fix tanpa breaking change |
| 29 Des | [`9120643`](https://github.com/zaknisdev/0010_API_CourtHub/commit/9120643) | backend: seeder data demo untuk presentasi |
| 29 Des | [`c7daebe`](https://github.com/zaknisdev/0010_API_CourtHub/commit/c7daebe) | docs: README final (instalasi, environment, koneksi HP, data demo, status fitur) |
| 29 Des | [`de55513`](https://github.com/zaknisdev/0010_API_CourtHub/commit/de55513) | docs: perbarui catatan keamanan dan kesesuaian SRS |
