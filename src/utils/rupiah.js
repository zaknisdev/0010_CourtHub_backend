// 50000 -> "Rp50.000"
const formatRupiah = (nominal) => `Rp${nominal.toLocaleString('id-ID')}`;

module.exports = { formatRupiah };
