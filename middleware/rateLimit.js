const RateLimit = require('../models/RateLimit');

// Counted in MongoDB, so limits survive restarts and hold across servers.
// shortcut: fixed windows allow up to 2x max across a boundary; use a sliding window if that matters
const rateLimit = ({ name, max, minutes, key }) => async (req, res, next) => {
    const length = minutes * 60 * 1000;
    const window = Math.floor(Date.now() / length);
    const { Count } = await RateLimit.findOneAndUpdate(
        { _id: `${name}:${window}:${String(key(req)).slice(0, 300)}` },
        { $inc: { Count: 1 }, $setOnInsert: { Expires: new Date((window + 1) * length) } },
        { upsert: true, returnDocument: 'after' }
    );
    if (Count > max) return res.status(429).json({ message: "Too many attempts. Try again in a few minutes." });
    next();
};

module.exports = rateLimit;
