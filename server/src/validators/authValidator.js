const Joi = require('joi');

const email = Joi.string().trim().lowercase().email({ tlds: { allow: false } }).max(254);

const registerSchema = Joi.object({
  name: Joi.string().trim().min(1).max(60).required(),
  email: email.required(),
  password: Joi.string()
    .min(8)
    .max(72) // bcrypt only uses the first 72 bytes
    .pattern(/(?=.*[A-Za-z])(?=.*\d)/)
    .required()
    .messages({ 'string.pattern.base': '"password" must contain at least one letter and one number' }),
});

const loginSchema = Joi.object({
  email: email.required(),
  password: Joi.string().max(72).required(),
});

const updateMeSchema = Joi.object({
  name: Joi.string().trim().min(1).max(60),
  emailReminders: Joi.boolean(),
}).min(1);

module.exports = { registerSchema, loginSchema, updateMeSchema };
