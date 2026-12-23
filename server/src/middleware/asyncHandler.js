// Forwards rejected promises to the central error handler, so controllers need no try/catch.
export const asyncHandler = (handler) => (req, res, next) =>
  Promise.resolve(handler(req, res, next)).catch(next);
