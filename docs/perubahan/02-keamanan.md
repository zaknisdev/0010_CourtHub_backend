# Perubahan Keamanan

Tanggal: 2026-12-26. Paket baru: `express-rate-limit` dan `helmet`. Tidak ada perubahan database.

Acuan: SRS v0.6 bagian 5.3 (NFR-SEC-1 s.d. NFR-SEC-8). Kelima perubahan ini tidak disebut di sana; "Awal" di bawah berarti keadaan kode sebelum 26 Desember 2026.

## K1. Rate limiting

- **Awal:** endpoint auth bisa dipanggil tanpa batas, sehingga password bisa ditebak secara brute force.
- **Menjadi:**

| Endpoint | Batas | Dihitung per | Yang dihitung |
| --- | --- | --- | --- |
| `POST /auth/login` | 10 per menit | IP | Semua request (sejak 29 Des) |
| `POST /auth/register` | 10 per menit | IP | Semua request (sejak 29 Des) |
| `/ai/*` | 20 per menit | IP | Semua request (sejak 29 Des) |
| `POST /auth/login` | 5 per 15 menit | email + IP | Hanya 401 (email/password salah) |
| `POST /auth/login` | 50 per 15 menit | IP | Hanya 401 |
| `POST /auth/register` | 30 per jam | IP | Semua request yang lolos validasi |
| `POST /auth/refresh` | 100 per 15 menit | IP | Hanya 401 |
| `PUT /auth/password` | 5 per 15 menit | user | Hanya "Password lama salah" |

**Alasan pemilihan kunci:** satu Wi-Fi kampus bisa berbagi satu IP, jadi batas ketat per IP akan memblokir anggota lain. Batas per email saja membuat siapa pun bisa mengunci akun orang lain. Batas 50 per IP menahan percobaan satu password ke banyak akun.

Response saat batas tercapai (disertai header `Retry-After` dan `RateLimit-*`):

```json
{
  "success": false,
  "message": "Terlalu banyak percobaan login gagal, coba lagi dalam 15 menit",
  "data": { "retryAfter": 900 }
}
```

Batas per menit memakai pesan "Terlalu banyak percobaan, coba lagi sebentar lagi". `retryAfter` dalam detik. Selama diblokir, login dengan password yang benar pun ditolak.

**Dampak ke aplikasi Android:** tangani status 429 dengan menampilkan `message`. Pada `/auth/refresh`, 429 bukan berarti sesi berakhir, jadi jangan menghapus token. Saat ini `TokenAuthenticator.kt` masih menghapus sesi untuk semua error HTTP saat refresh, termasuk 429 dan 500, sehingga perlu diperbaiki.

**Keterbatasan:** hitungan disimpan di memori proses. Server restart mengembalikannya ke nol, dan beberapa instance server tidak berbagi hitungan (perlu store seperti Redis).

**File:** `src/middlewares/rateLimit.js`, `src/routes/auth.routes.js`, `src/app.js`

## K2. Header keamanan (helmet)

- **Awal:** tanpa header keamanan, dan `X-Powered-By: Express` terlihat.
- **Menjadi:** header bawaan helmet terpasang (`X-Content-Type-Options`, `Content-Security-Policy`, `X-Frame-Options`, dan lain-lain), `X-Powered-By` dihilangkan.
- **Dampak:** tidak ada untuk Android. Sejak 29 Desember `Cross-Origin-Resource-Policy` dimatikan, jadi gambar di `/uploads` bisa dimuat dari origin lain.
- **File:** `src/app.js`

## K3. CORS ditutup secara default

- **Awal:** `cors()` mengizinkan semua origin.
- **Menjadi:** hanya origin di `CORS_ORIGINS`. Kosong berarti tidak ada.
- **Dampak:** Android dan Postman tidak terpengaruh, karena CORS hanya diterapkan browser.
- **File:** `src/app.js`, `.env.example`

## K4. Password baru maksimal 72 byte

- **Awal:** hanya minimal 8 karakter.
- **Menjadi:** 8 karakter sampai 72 byte, untuk register dan ganti password.
- **Alasan:** bcrypt hanya memakai 72 byte pertama; sisanya diabaikan tanpa peringatan.
- **Catatan:** batasnya byte, bukan karakter. Huruf beraksen dan emoji memakai lebih dari 1 byte. Login dan `password_lama` tidak dibatasi supaya akun lama tetap bisa masuk.
- **File:** `src/middlewares/validate.js` (`maxBytes`), `src/validators/auth.validators.js`

## K5. Algoritma JWT dikunci ke HS256

- **Awal:** memakai default library untuk membuat dan memeriksa token.
- **Menjadi:** HS256 ditulis eksplisit di keduanya; algoritma lain ditolak dengan 401.
- **Dampak:** tidak ada. Token yang sudah terbit memang HS256.
- **File:** `src/utils/token.js`

## Environment variable baru

| Variabel | Default | Keterangan |
| --- | --- | --- |
| `CORS_ORIGINS` | kosong | Origin web yang diizinkan, dipisah koma |
| `TRUST_PROXY` | kosong | Jumlah reverse proxy di depan server. **Wajib diisi saat deploy di belakang proxy**; kalau tidak, semua client terlihat memakai satu IP dan batas per IP berlaku untuk semuanya sekaligus. Jangan diisi kalau tidak ada proxy, karena IP jadi bisa dipalsukan. |

## Pengujian

Dijalankan 2026-12-26 dengan server sementara, semua lulus:

| Script (`CourtHub_docs/scripts`) | Hasil |
| --- | --- |
| `keamanan-test.js` | 15 LULUS, 0 GAGAL |
| `members-test.js` (regresi) | 32 LULUS, 0 GAGAL |
| `profile-test.js` (regresi) | 21 LULUS, 0 GAGAL |

`keamanan-test.js` harus dijalankan ke server yang baru dinyalakan, karena hitungan rate limit harus mulai dari nol; cara menjalankannya ada di awal script. `TRUST_PROXY` belum diuji karena belum ada reverse proxy.

## Belum dikerjakan

- Cek Row Level Security / Data API di dashboard Supabase.
- HTTPS di jaringan lokal, yang juga masih terbuka di SRS (4.4 dan Appendix C no. 2), dan `NODE_ENV=production` saat deploy.
- Verifikasi sertifikat database (`rejectUnauthorized: false` di `src/config/config.js`).
- Mencabut access token saat password diganti atau di-reset.
- Memeriksa isi file foto dan membuang metadata EXIF.
- Audit log untuk aksi Pengurus.
- Celah *moderate* dari `npm audit` di dependency tidak langsung. Jangan pakai `npm audit fix --force`: Sequelize akan turun ke versi 3.
