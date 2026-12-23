// Every API response uses the same envelope: { success, data, message, meta? }.

export const sendSuccess = (res, data = null, message = 'Operation successful', statusCode = 200, meta) =>
  res.status(statusCode).json({ success: true, data, message, meta });

export const sendError = (res, message = 'An error occurred', statusCode = 400, extra = {}) =>
  res.status(statusCode).json({ success: false, data: null, message, ...extra });
