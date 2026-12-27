// Tanggal latihan disimpan sebagai DATE ("YYYY-MM-DD") dan TIME, tanpa zona waktu, dan selalu
// berarti waktu Jakarta. Hitungan hari memakai UTC supaya tidak bergeser oleh zona waktu server.

const ZONA = 'Asia/Jakarta';
const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

const formatterWib = new Intl.DateTimeFormat('en-CA', {
  timeZone: ZONA,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

// Waktu sekarang di Jakarta: { tanggal: "YYYY-MM-DD", jam: "HH:mm" }
const sekarangWib = (now = new Date()) => {
  const p = Object.fromEntries(formatterWib.formatToParts(now).map((x) => [x.type, x.value]));
  return { tanggal: `${p.year}-${p.month}-${p.day}`, jam: `${p.hour}:${p.minute}` };
};

// Kebalikannya: tanggal + jam WIB menjadi Date. WIB selalu UTC+7, tanpa daylight saving.
const waktuWib = (tanggal, jam) => new Date(`${tanggal}T${jam}+07:00`);

const toUtc = (tanggal) => new Date(`${tanggal}T00:00:00Z`);
const toTanggal = (date) => date.toISOString().slice(0, 10);

// Menolak juga tanggal yang tidak ada di kalender, mis. 2026-02-30
const isTanggalValid = (value) => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = toUtc(value);
  return !Number.isNaN(date.getTime()) && toTanggal(date) === value;
};

const tambahHari = (tanggal, jumlah) => {
  const date = toUtc(tanggal);
  date.setUTCDate(date.getUTCDate() + jumlah);
  return toTanggal(date);
};

// "2026-12" -> ["2026-12-01", "2026-12-31"]
const rentangBulan = (bulan) => {
  const [tahun, bln] = bulan.split('-').map(Number);
  return [`${bulan}-01`, toTanggal(new Date(Date.UTC(tahun, bln, 0)))];
};

const namaHari = (tanggal) => HARI[toUtc(tanggal).getUTCDay()];

// "2026-12-26" -> "Sabtu, 26 Des 2026"
const formatTanggal = (tanggal) => {
  const date = toUtc(tanggal);
  return `${namaHari(tanggal)}, ${date.getUTCDate()} ${BULAN[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
};

// "16:00:00" -> "16:00"
const formatJam = (jam) => String(jam).slice(0, 5);

module.exports = {
  ZONA,
  sekarangWib,
  waktuWib,
  isTanggalValid,
  tambahHari,
  rentangBulan,
  namaHari,
  formatTanggal,
  formatJam,
};
