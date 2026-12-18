const Joi = require('joi');
const { STATUSES } = require('../models/Application');

const ONE_DAY_MS = 86_400_000;
const optionalText = (max) => Joi.string().trim().max(max).allow('');
// Empty form inputs arrive as '' — treat them as null ("no date").
const optionalDate = () => Joi.date().iso().allow(null).empty('');

const fields = {
  company: Joi.string().trim().min(1).max(100),
  role: Joi.string().trim().min(1).max(100),
  status: Joi.string().valid(...STATUSES),
  location: optionalText(100),
  jobUrl: Joi.string().trim().uri({ scheme: ['http', 'https'] }).allow(''),
  salary: Joi.number().min(0).max(10_000_000).allow(null).empty(''),
  // Dates are calendar days (a form sends 'YYYY-MM-DD', parsed as UTC midnight).
  // Allow one day of slack so "today" is accepted in every timezone.
  appliedDate: optionalDate().custom((value, helpers) =>
    value && value.getTime() > Date.now() + ONE_DAY_MS
      ? helpers.message('"appliedDate" cannot be in the future')
      : value
  ),
  followUpDate: optionalDate(),
  notes: optionalText(2000),
};

const createSchema = Joi.object({
  ...fields,
  company: fields.company.required(),
  role: fields.role.required(),
});

// Partial update: any subset of fields, but at least one.
const updateSchema = Joi.object(fields).min(1);

const listQuerySchema = Joi.object({
  status: Joi.string().valid(...STATUSES),
  search: Joi.string().trim().max(100).allow(''),
  sort: Joi.string()
    .valid('createdAt', '-createdAt', 'appliedDate', '-appliedDate', 'company', '-company')
    .default('-createdAt'),
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(20),
});

// GET /applications/upcoming?from=YYYY-MM-DD&to=YYYY-MM-DD
// The client sends its own "today" so the range matches the user's calendar.
const upcomingQuerySchema = Joi.object({
  from: Joi.date().iso().required(),
  to: Joi.date().iso().min(Joi.ref('from')).required(),
}).custom((value, helpers) =>
  value.to - value.from > 31 * ONE_DAY_MS ? helpers.message('"to" must be within 31 days of "from"') : value
);

/**
 * Cross-field business rules. These run against the *final* state of a
 * document (for updates: stored values merged with the patch), so a PATCH
 * that only changes `status` is still checked against the stored dates.
 * Returns a list of { field, message } errors (empty when valid).
 */
function checkBusinessRules(app) {
  const errors = [];
  const status = app.status || 'wishlist';

  if (status !== 'wishlist' && !app.appliedDate) {
    errors.push({
      field: 'appliedDate',
      message: `appliedDate is required when status is "${status}"`,
    });
  }
  if (app.appliedDate && app.followUpDate && new Date(app.followUpDate) < new Date(app.appliedDate)) {
    errors.push({ field: 'followUpDate', message: 'followUpDate must be on or after appliedDate' });
  }
  return errors;
}

module.exports = { createSchema, updateSchema, listQuerySchema, upcomingQuerySchema, checkBusinessRules };
