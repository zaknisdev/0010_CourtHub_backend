const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { chatJson } = require('./aiClient');

// Layanan AI palsu: `balas` menentukan jawaban, `diterima` mencatat request
let server;
let balas;
let diterima;
const PERMINTAAN = { tipe: 'EVALUASI', system: 'sistem JSON', user: 'data-uji-prompt' };
const isi = (content) => ({
  choices: [{ message: { content } }],
  usage: { prompt_tokens: 11, completion_tokens: 7 },
});

let logAsli;
let log;
before(async () => {
  server = http.createServer((req, res) => {
    let body = '';
    req.on('data', (potongan) => { body += potongan; });
    req.on('end', () => {
      diterima.push({ url: req.url, auth: req.headers.authorization, body: JSON.parse(body) });
      const { status = 200, json } = balas();
      res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(json));
    });
  });
  await new Promise((selesai) => { server.listen(0, '127.0.0.1', selesai); });
  logAsli = console.log;
  console.log = (...args) => log.push(args.join(' '));
});
after(() => {
  console.log = logAsli;
  server.close();
  server.closeAllConnections();
});
beforeEach(() => {
  diterima = [];
  log = [];
  process.env.AI_MOCK = 'false';
  process.env.AI_BASE_URL = `http://127.0.0.1:${server.address().port}/v1`;
  process.env.GROQ_API_KEY = 'kunci-uji';
  process.env.AI_MODEL = 'model-uji';
});

test('request memakai konfigurasi .env dan mengembalikan JSON', async () => {
  balas = () => ({ json: isi('{"ok":true}') });
  assert.deepEqual(await chatJson(PERMINTAAN), { ok: true });
  const [{ url, auth, body }] = diterima;
  assert.equal(url, '/v1/chat/completions');
  assert.equal(auth, 'Bearer kunci-uji');
  assert.equal(body.model, 'model-uji');
  assert.equal(body.temperature, 0.4);
  assert.deepEqual(body.response_format, { type: 'json_object' });
  assert.deepEqual(body.messages.map((m) => m.role), ['system', 'user']);
});

test('pesan koreksi dikirim sebagai pesan tambahan', async () => {
  balas = () => ({ json: isi('{}') });
  await chatJson({ ...PERMINTAAN, tambahan: 'perbaiki' });
  assert.equal(diterima[0].body.messages[2].content, 'perbaiki');
});

test('log memuat token dan status, tanpa isi prompt', async () => {
  balas = () => ({ json: isi('{"rahasia":"jawaban"}') });
  await chatJson(PERMINTAAN);
  assert.match(log[0], /^\[AI\] EVALUASI \d+ ms, token 11\+7, sukses$/);
});

const KASUS = [
  ['429', 429, {}, 'SIBUK'],
  ['503', 503, {}, 'SIBUK'],
  ['401', 401, {}, 'KONFIGURASI'],
  ['404 model tidak ada', 404, {}, 'KONFIGURASI'],
  ['Groq gagal membuat JSON', 400, { code: 'json_validate_failed' }, 'TIDAK_VALID'],
];
for (const [nama, status, error, jenis] of KASUS) {
  test(`${nama} menjadi ${jenis}, tanpa percobaan ulang otomatis`, async () => {
    balas = () => ({ status, json: { error: { message: 'x', ...error } } });
    await assert.rejects(chatJson(PERMINTAAN), { name: 'AiError', jenis });
    assert.equal(diterima.length, 1);
    assert.ok(!log.join().includes('data-uji-prompt'));
  });
}

test('jawaban bukan JSON atau kosong menjadi TIDAK_VALID', async () => {
  for (const json of [isi('bukan json'), isi(null), { choices: [] }]) {
    balas = () => ({ json });
    await assert.rejects(chatJson(PERMINTAAN), { jenis: 'TIDAK_VALID' });
  }
});

test('koneksi gagal menjadi SIBUK', async () => {
  process.env.AI_BASE_URL = 'http://127.0.0.1:1/v1';
  await assert.rejects(chatJson(PERMINTAAN), { jenis: 'SIBUK' });
});

test('konfigurasi kosong ditolak tanpa mengirim apa pun', async () => {
  for (const key of ['AI_BASE_URL', 'GROQ_API_KEY', 'AI_MODEL']) {
    const lama = process.env[key];
    delete process.env[key];
    await assert.rejects(chatJson(PERMINTAAN), { jenis: 'KONFIGURASI' });
    process.env[key] = lama;
  }
  assert.equal(diterima.length, 0);
});

test('AI_MOCK=true tidak memanggil layanan', async () => {
  process.env.AI_MOCK = 'true';
  assert.ok((await chatJson(PERMINTAAN)).ringkasan);
  assert.deepEqual(await chatJson({ ...PERMINTAAN, mock: 'sekali_tidak_valid' }), { salah: true });
  assert.equal(diterima.length, 0);
});
