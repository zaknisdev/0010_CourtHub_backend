// Helper format response seragam: { success, message, data }

const success = (res, message = 'OK', data = null, status = 200) =>
  res.status(status).json({ success: true, message, data });

const error = (res, message = 'Internal Server Error', status = 500, data = null) =>
  res.status(status).json({ success: false, message, data });

module.exports = { success, error };
