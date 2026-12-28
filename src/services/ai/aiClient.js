const OpenAI = require('openai');
const { jawabanMock } = require('./aiMock');

const TIMEOUT_MS = 30 * 1000;

// jenis: SIBUK (coba lagi nanti), KONFIGURASI (.env salah), TIDAK_VALID (jawaban bukan JSON)
class AiError extends Error {
  constructor(jenis, message) {
    super(message);
    this.name = 'AiError';
    this.jenis = jenis;
  }
}

const isMock = () => process.env.AI_MOCK === 'true';

// Dibuat ulang hanya jika konfigurasinya berubah
let tersimpan = {};
const getClient = () => {
  const { AI_BASE_URL: baseURL, GROQ_API_KEY: apiKey, AI_MODEL: model } = process.env;
  // Tanpa baseURL, SDK mengirim ke api.openai.com
  if (!baseURL || !apiKey || !model) {
    throw new AiError('KONFIGURASI', 'AI_BASE_URL, GROQ_API_KEY, atau AI_MODEL belum diisi');
  }
  if (tersimpan.baseURL !== baseURL || tersimpan.apiKey !== apiKey) {
    const client = new OpenAI({ baseURL, apiKey, timeout: TIMEOUT_MS, maxRetries: 0 });
    tersimpan = { baseURL, apiKey, client };
  }
  return { client: tersimpan.client, model };
};

const terjemahkan = (err) => {
  if (err instanceof AiError) return err;
  const { status } = err;
  const pesan = `${status || err.name}: ${err.message}`;
  // Groq menolak sendiri jika model gagal menghasilkan JSON
  if (err.code === 'json_validate_failed') return new AiError('TIDAK_VALID', pesan);
  // Tanpa status = timeout atau koneksi gagal
  if (!status || status === 408 || status === 429 || status >= 500) {
    return new AiError('SIBUK', pesan);
  }
  // 401/403 key salah, 404 model tidak ada, 400 konfigurasi lain (Gemini: key salah = 400)
  return new AiError('KONFIGURASI', pesan);
};

const parseJson = (teks) => {
  try {
    if (typeof teks === 'string') return JSON.parse(teks); // content bisa null
  } catch {
    // jatuh ke error di bawah
  }
  throw new AiError('TIDAK_VALID', 'Jawaban bukan JSON yang valid');
};

const panggil = async ({ system, user, tambahan }) => {
  const { client, model } = getClient();
  const messages = [
    { role: 'system', content: system },
    { role: 'user', content: user },
  ];
  if (tambahan) messages.push({ role: 'user', content: tambahan });

  const respons = await client.chat.completions.create(
    { model, messages, response_format: { type: 'json_object' }, temperature: 0.4 },
    // `timeout` SDK berhenti dihitung begitu header diterima; signal membatasi sampai body selesai
    { signal: AbortSignal.timeout(TIMEOUT_MS) }
  );
  return { isi: respons.choices?.[0]?.message?.content, usage: respons.usage };
};

// Satu panggilan ke layanan AI, mengembalikan JSON hasil parse (belum divalidasi skemanya).
// `tambahan`: pesan koreksi untuk percobaan kedua. `kodeKandidat` dan `mock` hanya untuk AI_MOCK.
// Log tidak pernah memuat isi prompt maupun jawaban.
const chatJson = async ({ tipe, system, user, tambahan, kodeKandidat, mock }) => {
  const mulai = Date.now();
  let usage;
  const log = (hasil) => {
    const token = usage ? `${usage.prompt_tokens}+${usage.completion_tokens}` : '-';
    const sumber = isMock() ? ' (mock)' : '';
    console.log(`[AI]${sumber} ${tipe} ${Date.now() - mulai} ms, token ${token}, ${hasil}`);
  };

  try {
    let json;
    if (isMock()) {
      json = jawabanMock({ tipe, kodeKandidat, mock, tambahan });
    } else {
      const respons = await panggil({ system, user, tambahan });
      usage = respons.usage;
      json = parseJson(respons.isi);
    }
    log('sukses');
    return json;
  } catch (err) {
    const galat = terjemahkan(err);
    log(`gagal (${galat.jenis}) ${galat.message}`);
    throw galat;
  }
};

module.exports = { AiError, chatJson };
