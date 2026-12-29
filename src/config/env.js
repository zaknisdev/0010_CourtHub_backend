// Memeriksa .env sebelum modul lain dimuat. Dipanggil sekali di awal app.js.

const WAJIB = ['DATABASE_URL', 'JWT_SECRET', 'JWT_REFRESH_SECRET'];

const kosong = (key) => !(process.env[key] || '').trim();

const periksaEnv = () => {
  const kurang = WAJIB.filter(kosong);
  if (kurang.length > 0) {
    console.error(`Server tidak dijalankan: ${kurang.join(', ')} belum diisi di .env.`);
    console.error('Salin .env.example menjadi .env, lalu isi nilainya (lihat README).');
    process.exit(1);
  }
  if (kosong('GROQ_API_KEY') && process.env.AI_MOCK !== 'true') {
    console.warn('Peringatan: GROQ_API_KEY kosong, jadi fitur analisis AI tidak akan berfungsi.');
  }
};

module.exports = periksaEnv;
