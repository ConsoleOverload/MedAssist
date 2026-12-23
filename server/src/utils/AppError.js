// An expected failure whose message is safe to show to the user.
export class AppError extends Error {
  constructor(message, statusCode = 400, details = undefined) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.details = details;
  }
}

export const notFound = (what) => new AppError(`${what} not found`, 404);
