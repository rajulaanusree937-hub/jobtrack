const Application = require('../models/Application');
const ApiError = require('../utils/ApiError');
const { checkBusinessRules } = require('../validators/applicationValidator');

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const assertBusinessRules = (data) => {
  const errors = checkBusinessRules(data);
  if (errors.length) throw ApiError.badRequest('Validation failed', errors);
};

// GET /api/applications
exports.list = async (req, res) => {
  const { status, search, sort, page, limit } = req.validatedQuery;

  const filter = { owner: req.user._id };
  if (status) filter.status = status;
  if (search) {
    // Case-insensitive partial match (the text index only matches whole words).
    const re = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ company: re }, { role: re }, { location: re }];
  }

  const [items, total] = await Promise.all([
    Application.find(filter)
      .sort(sort)
      .skip((page - 1) * limit)
      .limit(limit),
    Application.countDocuments(filter),
  ]);

  res.json({
    data: items,
    pagination: { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) },
  });
};

// GET /api/applications/stats
exports.stats = async (req, res) => {
  const owner = req.user._id;
  const grouped = await Application.aggregate([
    { $match: { owner } },
    { $group: { _id: '$status', count: { $sum: 1 } } },
  ]);

  const byStatus = Object.fromEntries(Application.STATUSES.map((s) => [s, 0]));
  grouped.forEach(({ _id, count }) => {
    byStatus[_id] = count;
  });

  const total = Object.values(byStatus).reduce((a, b) => a + b, 0);
  const submitted = total - byStatus.wishlist;
  const responded = byStatus.interviewing + byStatus.offer + byStatus.rejected;

  const now = new Date();
  const upcomingFollowUps = await Application.countDocuments({
    owner,
    followUpDate: { $gte: new Date(now.toDateString()) },
    status: { $in: ['applied', 'interviewing'] },
  });

  res.json({
    data: {
      total,
      byStatus,
      responseRate: submitted ? Math.round((responded / submitted) * 100) : 0,
      upcomingFollowUps,
    },
  });
};

// GET /api/applications/upcoming
// Active applications with a follow-up date in [from, to]. Deliberately
// independent of the list's search, status filter and pagination.
exports.upcoming = async (req, res) => {
  const { from, to } = req.validatedQuery;
  const items = await Application.find({
    owner: req.user._id,
    status: { $in: ['applied', 'interviewing'] },
    followUpDate: { $gte: from, $lte: to },
  })
    .sort({ followUpDate: 1 })
    .limit(50);
  res.json({ data: items });
};

// Looks up an application owned by the current user. Another user's
// application is reported as 404 (not 403) so ids can't be probed.
const findOwned = async (req) => {
  const app = await Application.findOne({ _id: req.params.id, owner: req.user._id });
  if (!app) throw ApiError.notFound('Application not found');
  return app;
};

// GET /api/applications/:id
exports.getOne = async (req, res) => {
  const app = await findOwned(req);
  res.json({ data: app });
};

// POST /api/applications
exports.create = async (req, res) => {
  assertBusinessRules(req.body);
  const app = await Application.create({ ...req.body, owner: req.user._id });
  res.status(201).json({ data: app });
};

// PATCH /api/applications/:id
exports.update = async (req, res) => {
  const app = await findOwned(req);

  assertBusinessRules({ ...app.toObject(), ...req.body });

  app.set(req.body);
  await app.save();
  res.json({ data: app });
};

// DELETE /api/applications/:id
exports.remove = async (req, res) => {
  const app = await Application.findOneAndDelete({ _id: req.params.id, owner: req.user._id });
  if (!app) throw ApiError.notFound('Application not found');
  res.status(204).end();
};
