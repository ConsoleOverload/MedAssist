import { AppError } from '../utils/AppError.js';

/**
 * Validates and replaces req.params, req.query and req.body using Zod schemas.
 * Unknown fields are dropped, so controllers can only ever write fields listed in a schema.
 */
export const validate = (schemas) => (req, res, next) => {
  const details = [];
  let status = 422;

  for (const part of ['params', 'query', 'body']) {
    if (!schemas[part]) continue;
    const result = schemas[part].safeParse(req[part] ?? {});
    if (result.success) {
      req[part] = result.data;
    } else {
      if (part === 'params') status = 400; // the address itself is malformed
      for (const issue of result.error.issues) {
        details.push({ field: issue.path.join('.'), message: issue.message });
      }
    }
  }

  if (details.length > 0) {
    return next(new AppError(details[0].message, status, details));
  }
  return next();
};
