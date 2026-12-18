const mongoose = require('mongoose');

const STATUSES = ['wishlist', 'applied', 'interviewing', 'offer', 'rejected'];

const applicationSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    company: { type: String, required: true, trim: true, maxlength: 100 },
    role: { type: String, required: true, trim: true, maxlength: 100 },
    status: { type: String, enum: STATUSES, default: 'wishlist', index: true },
    location: { type: String, trim: true, maxlength: 100, default: '' },
    jobUrl: { type: String, trim: true, default: '' },
    salary: { type: Number, min: 0 },
    appliedDate: { type: Date },
    followUpDate: { type: Date },
    notes: { type: String, maxlength: 2000, default: '' },
    // Which follow-up reminders have been emailed for the current followUpDate
    // ('day-before', 'day-of'). Reset whenever followUpDate changes.
    remindersSent: { type: [String], default: [] },
  },
  { timestamps: true }
);

// Supports the reminder job's lookup of upcoming follow-ups.
applicationSchema.index({ followUpDate: 1, status: 1 });

applicationSchema.pre('save', function resetReminders() {
  if (!this.isNew && this.isModified('followUpDate')) this.remindersSent = [];
});

// Keep the API shape clean: expose `id` instead of `_id`/`__v`.
applicationSchema.set('toJSON', {
  transform: (_doc, ret) => {
    ret.id = ret._id.toString();
    delete ret._id;
    delete ret.__v;
    delete ret.remindersSent;
    if (ret.owner) ret.owner = ret.owner.toString();
    return ret;
  },
});

module.exports = mongoose.model('Application', applicationSchema);
module.exports.STATUSES = STATUSES;
