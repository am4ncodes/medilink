// Central error handler — consistent JSON errors, no stack leaks, everything logged.
export function errorHandler(err, req, res, _next) {
  console.error(`[error] ${req.method} ${req.path}:`, err.message);
  const status = err.status || 500;
  res.status(status).json({
    error: status === 500 && process.env.NODE_ENV === 'production' ? 'Internal server error' : err.message,
  });
}

export const httpError = (status, message) => Object.assign(new Error(message), { status });

// Wrap async route handlers so rejections hit the error handler instead of hanging.
export const asyncH = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
