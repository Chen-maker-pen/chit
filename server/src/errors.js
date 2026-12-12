export class HttpError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const notFound = (what = 'Resource') => new HttpError(404, 'NOT_FOUND', `${what} not found`);

/** Turn a ZodError into a 400 with one message per field. */
export function validationError(zodError) {
  const details = {};
  for (const issue of zodError.issues) {
    const field = issue.path.join('.') || '_';
    details[field] ??= issue.message;
  }
  return new HttpError(400, 'VALIDATION_ERROR', 'Some fields are invalid', details);
}
