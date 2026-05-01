/**
 * Wraps an async route handler so any thrown / rejected error is forwarded
 * to the centralized Express error middleware via next(err).
 */
export const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};
