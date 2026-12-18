const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const { setAuthCookie, clearAuthCookie } = require('../utils/token');

// POST /api/auth/register
exports.register = async (req, res) => {
  const { name, email, password } = req.body;
  if (await User.exists({ email })) {
    throw new ApiError(409, 'An account with this email already exists', [
      { field: 'email', message: 'email is already registered' },
    ]);
  }
  const user = await User.create({ name, email, password });
  setAuthCookie(res, user.id);
  res.status(201).json({ data: user });
};

// POST /api/auth/login
exports.login = async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email }).select('+password');
  // Same message for unknown email and wrong password, so accounts can't be probed.
  if (!user || !(await user.comparePassword(password))) {
    throw new ApiError(401, 'Incorrect email or password');
  }
  setAuthCookie(res, user.id);
  res.json({ data: user });
};

// POST /api/auth/logout
exports.logout = (_req, res) => {
  clearAuthCookie(res);
  res.status(204).end();
};

// GET /api/auth/me
exports.me = (req, res) => {
  res.json({ data: req.user });
};

// PATCH /api/auth/me
exports.updateMe = async (req, res) => {
  req.user.set(req.body);
  await req.user.save();
  res.json({ data: req.user });
};
