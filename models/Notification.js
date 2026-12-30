const mongoose = require('mongoose');

const ref = name => ({ type: mongoose.Schema.Types.ObjectId, ref: name, default: null });

const notificationSchema = new mongoose.Schema({
    User: ref('User'),
    Actor: ref('User'),
    Type: { type: String, enum: ['comment', 'resource', 'request', 'filled', 'exam'] },
    Group: ref('Group'),
    Resource: ref('Resources'),
    Request: ref('Request'),
    Exam: ref('Exam'),
    Count: { type: Number, default: 0 },
    Read: { type: Boolean, default: false }
}, { timestamps: true });

notificationSchema.index({ User: 1, updatedAt: -1 });
// One unread notification per subject; more of the same add to its Count
notificationSchema.index(
    { User: 1, Type: 1, Group: 1, Resource: 1, Request: 1, Exam: 1 },
    { unique: true, partialFilterExpression: { Read: false } }
);
notificationSchema.index({ Resource: 1 });
notificationSchema.index({ Group: 1 });
notificationSchema.index({ updatedAt: 1 }, { expireAfterSeconds: 60 * 24 * 60 * 60 });

module.exports = mongoose.model('Notification', notificationSchema);
