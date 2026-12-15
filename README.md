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
    ├── config/
    │   └── config.js     # Konfigurasi database (development & production)
    ├── controllers/
    ├── middlewares/
    │   ├── errorHandler.js
    │   └── notFound.js
    ├── migrations/
    ├── models/
    │   └── index.js      # Loader model Sequelize
    ├── routes/
    │   └── index.js      # Router utama (/api)
    ├── seeders/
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

## Progres Mingguan

| Minggu | Progres |
| --- | --- |
| Minggu 1 | Setup project & koneksi Supabase |
