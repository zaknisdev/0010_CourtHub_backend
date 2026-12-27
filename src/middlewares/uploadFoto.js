const buatUploadGambar = require('./uploadGambar');
const { PROFILES_DIR } = require('../utils/fileStorage');

module.exports = buatUploadGambar({
  dir: PROFILES_DIR,
  field: 'foto',
  nama: 'foto',
  format: {
    'image/jpeg': ['.jpg', '.jpeg'],
    'image/png': ['.png'],
    'image/webp': ['.webp'],
  },
  teksFormat: 'JPG, PNG, atau WEBP',
});
