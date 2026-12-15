# CourtHub AI Backend

REST API untuk **CourtHub AI**, aplikasi manajemen UKM Basket. Client utamanya adalah aplikasi Android (Jetpack Compose). Backend ini mengurus autentikasi, data UKM, upload file, dan fitur AI.

## Tech Stack

- Node.js 20 + Express
- Sequelize ORM + PostgreSQL (Supabase, lewat Session pooler, SSL)
- JWT (access & refresh token), bcryptjs
- Multer (upload file)
- OpenAI SDK ke endpoint Groq (`llama-3.3-70b-versatile`)
- Nodemon & sequelize-cli (development)

## Struktur Folder

```
.
├── .env.example          # Daftar environment variable (tanpa nilai)
├── .sequelizerc          # Path config/models/migrations/seeders untuk sequelize-cli
├── package.json
├── uploads/              # File hasil upload (tidak ikut di-commit)
└── src/
    ├── app.js            # Entry point Express
    ├── constants/
    │   └── enums.js      # Nilai enum (role, status, posisi, dll.)
    ├── config/
    │   └── config.js     # Konfigurasi database (development & production)
    ├── controllers/
    ├── middlewares/
    │   ├── errorHandler.js
    │   └── notFound.js
    ├── migrations/       # 11 migration, satu file per tabel
    ├── models/
    │   ├── index.js      # Loader model Sequelize
    │   └── *.js          # 11 model (User, Schedule, Match, ...)
    ├── routes/
    │   └── index.js      # Router utama (/api)
    ├── seeders/          # Seeder akun Pengurus pertama
    └── utils/
        └── response.js   # Helper format response seragam
```

Semua response API memakai format:

```json
{ "success": true, "message": "string", "data": null }
```

## Menjalankan

1. Install dependency:
   ```bash
   npm install
   ```
2. Salin `.env.example` ke `.env`, lalu isi nilainya (`DATABASE_URL` dari Supabase Session pooler, `JWT_SECRET`, `JWT_REFRESH_SECRET`, `GROQ_API_KEY`):
   ```bash
   cp .env.example .env
   ```
3. Jalankan server mode development:
   ```bash
   npm run dev
   ```
4. Cek koneksi server & database:
   ```
   GET http://localhost:3000/api/health
   ```

Server listen di `0.0.0.0`, jadi HP di jaringan Wi-Fi yang sama bisa mengakses lewat `http://<IP-laptop>:3000/api`, dan emulator Android lewat `http://10.0.2.2:3000/api`.

### Script lain

| Script | Fungsi |
| --- | --- |
| `npm start` | Menjalankan server tanpa nodemon |
| `npm run db:migrate` | Menjalankan semua migration |
| `npm run db:seed` | Menjalankan semua seeder |
| `npm run db:reset` | Undo semua migration, migrate ulang, lalu seed |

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

## Progres Mingguan

| Minggu | Progres |
| --- | --- |
| Minggu 1 | Setup project & koneksi Supabase |
