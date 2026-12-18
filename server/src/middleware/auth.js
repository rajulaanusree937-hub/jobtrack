const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const { COOKIE_NAME, verifyToken } = require('../utils/token');

/** Rejects the request with 401 unless it carries a valid session cookie; sets req.user. */
const requireAuth = async (req, _res, next) => {
  const token = req.cookies?.[COOKIE_NAME];
  if (!token) return next(new ApiError(401, 'Please log in to continue'));

  let payload;
  try {
    payload = verifyToken(token);
  } catch {
    return next(new ApiError(401, 'Your session has expired. Please log in again'));
  }

  const user = await User.findById(payload.sub);
  if (!user) return next(new ApiError(401, 'Account no longer exists'));

  req.user = user;
  return next();
};

module.exports = requireAuth;
