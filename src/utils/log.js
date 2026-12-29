// Mencatat error tanpa membocorkan rahasia. Jangan memakai console.error(err) langsung: error
// Sequelize membawa `sql` dan `parameters`, yang bisa berisi hash password atau hash token.
const catatError = (label, err) => {
  const isError = err instanceof Error;
  const ringkas = isError ? `${err.name}: ${err.message}` : String(err);
  // Stack hanya di luar production
  const denganStack = isError && err.stack && process.env.NODE_ENV !== 'production';
  console.error(`[ERROR] ${label}: ${denganStack ? err.stack : ringkas}`);
};

module.exports = { catatError };
