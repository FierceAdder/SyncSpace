const Notification = require('../models/Notification');
const User = require('../models/User');

// Tells `users` (or the whole group when left out) that `actor` did something, `except` one person.
// Never throws: a missed notification must not undo the thing it is about.
async function notify(io, { type, actor, users, except, group, resource = null, request = null, exam = null }) {
    try {
        const members = await User.distinct('_id', { ...(users && { _id: { $in: users } }), Groups_Part_Of: group });
        const to = members.filter(id => ![actor, except].map(String).includes(String(id)));
        if (!to.length) return;
        const writes = to.map(id => ({
            updateOne: {
                filter: { User: id, Type: type, Group: group, Resource: resource, Request: request, Exam: exam, Read: false },
                update: { $inc: { Count: 1 }, $set: { Actor: actor } },
                upsert: true
            }
        }));
        try {
            await Notification.bulkWrite(writes, { ordered: false });
        } catch (err) {
            if (err.code !== 11000) throw err;
            // Two people acted at once and the other created it first: add to theirs
            await Notification.bulkWrite(err.writeErrors.map(e => writes[e.index]), { ordered: false });
        }
        to.forEach(id => io.to(`user:${id}`).emit('notification'));
    } catch (err) {
        console.log("Notification error : ", err.message);
    }
}

module.exports = notify;
