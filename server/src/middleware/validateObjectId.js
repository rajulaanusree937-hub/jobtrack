const mongoose = require('mongoose');
const ApiError = require('../utils/ApiError');

module.exports = (req, _res, next) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return next(ApiError.badRequest(`Invalid id: ${req.params.id}`));
  }
  return next();
};
