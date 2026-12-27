const buatUploadGambar = require('./uploadGambar');
const { BUKTI_DIR } = require('../utils/fileStorage');

module.exports = buatUploadGambar({
  dir: BUKTI_DIR,
  field: 'bukti',
  nama: 'bukti pembayaran',
  format: {
    'image/jpeg': ['.jpg', '.jpeg'],
    'image/png': ['.png'],
  },
  teksFormat: 'JPG atau PNG',
});
