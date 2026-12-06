import { ZodError } from 'zod';
import multer from 'multer';

/**
 * Central error handling middleware.
 * Returns consistent, clean JSON error responses across the entire application.
 */
export const errorHandler = (err, req, res, next) => {
  // Handle Zod schema validation errors
  if (err instanceof ZodError) {
    return res.status(400).json({
      status: 'error',
      message: 'Validation failed',
      errors: err.errors.map((e) => ({
        path: e.path.join('.'),
        message: e.message
      }))
    });
  }

  // Handle Multer upload errors (e.g. oversized > 5MB files) with clear 400 status
  if (err instanceof multer.MulterError || err.name === 'MulterError') {
    const message =
      err.code === 'LIMIT_FILE_SIZE'
        ? 'File exceeds the 5 MB maximum upload limit.'
        : err.message || 'Invalid file upload.';
    return res.status(400).json({
      status: 'error',
      message
    });
  }

  // Handle MongoDB duplicate key errors cleanly
  if (err.code === 11000) {
    return res.status(409).json({
      status: 'error',
      message: 'This certificate was already issued.'
    });
  }

  // Use existing status code if set, otherwise default to 500
  const statusCode = err.statusCode || (res.statusCode >= 400 ? res.statusCode : 500);
  const message = err.message || 'Internal Server Error';

  res.status(statusCode).json({
    status: 'error',
    message,
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
  });
};
