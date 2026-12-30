const mongoose = require('mongoose');

const rateLimitSchema = new mongoose.Schema({
    _id: String,
    Count: Number,
    Expires: { type: Date, expires: 0 } // MongoDB removes it at this time
});

module.exports = mongoose.model('RateLimit', rateLimitSchema);
