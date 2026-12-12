import { ApiError } from '../utils/apiResponse.js';

export const validate = (schema, source = 'body') => {
  return (req, _res, next) => {
    const result = schema.safeParse(req[source]);
    if (!result.success) {
      const details = result.error.errors.map((issue) => ({
        field: issue.path.join('.'),
        message: issue.message,
      }));
      return next(new ApiError(400, details[0]?.message || 'Validation failed', details));
    }
    if (source === 'body') {
      req.body = result.data;
    } else if (source === 'query') {
      req.validatedQuery = result.data;
    } else if (source === 'params') {
      req.params = result.data;
    }
    return next();
  };
};
