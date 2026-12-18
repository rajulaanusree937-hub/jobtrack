const ApiError = require('../utils/ApiError');

/**
 * Validates req[source] against a Joi schema and replaces it with the
 * sanitised value. Unknown keys are stripped, all errors are reported at once.
 */
const validate = (schema, source = 'body') => (req, _res, next) => {
  const { value, error } = schema.validate(req[source], {
    abortEarly: false,
    stripUnknown: true,
    convert: true,
  });

  if (error) {
    const details = error.details.map((d) => ({
      field: d.path.join('.') || d.context?.label,
      message: d.message.replace(/"/g, ''),
    }));
    return next(ApiError.badRequest('Validation failed', details));
  }

  // req.query is a getter in Express 5, so store validated query separately.
  if (source === 'query') req.validatedQuery = value;
  else req[source] = value;
  return next();
};

module.exports = validate;
