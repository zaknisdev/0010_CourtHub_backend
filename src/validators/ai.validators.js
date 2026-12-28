const { rules } = require('../middlewares/validate');
const { LATIHAN_SCOPE } = require('../constants/ai');
const { AI_TIPE } = require('../constants/enums');
const { MAX_ID } = require('../utils/query');

const { required, matches, oneOf } = rules;

const id = (value) =>
  Number.isInteger(value) && value > 0 && value <= MAX_ID ? null : 'harus angka bulat positif';
const idQuery = (value) =>
  /^[1-9]\d*$/.test(value) && Number(value) <= MAX_ID ? null : 'harus angka bulat positif';
const angka = matches(/^[1-9]\d{0,5}$/, 'harus angka bulat minimal 1');
const force = [(value) => (typeof value === 'boolean' ? null : 'harus true atau false')];

module.exports = {
  evaluation: { user_id: [id], force },
  training: { scope: [required(), oneOf(LATIHAN_SCOPE)], user_id: [id], force },
  startingFive: { match_id: [required(), id], force },
  list: {
    tipe: [oneOf(AI_TIPE)],
    user_id: [idQuery],
    match_id: [idQuery],
    page: [angka],
    limit: [angka],
  },
};
