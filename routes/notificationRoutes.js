const express = require("express");
const { isValidObjectId } = require("mongoose");
const verifyToken = require("../middleware/auth");
const Notification = require("../models/Notification");
const User = require("../models/User");

const router = express.Router();

router.get('/', verifyToken, async (req, res) => {
    const Group = { $in: await User.distinct('Groups_Part_Of', { _id: req.user.id }) };
    const mine = { User: req.user.id, Group };
    const [notifications, unread] = await Promise.all([
        Notification.find(mine).sort({ updatedAt: -1 }).limit(50)
            .populate('Actor', 'UserName Avatar_Url')
            .populate('Group', 'Group_Name')
            .populate('Resource', 'Name')
            .populate('Exam', 'Title')
            .populate('Request', 'Text')
            .lean(),
        Notification.find({ ...mine, Read: false }).select('Group Resource Type').limit(500).lean()
    ]);
    res.json({
        notifications,
        unread: unread.map(n => ({ group: n.Group, resource: n.Resource, type: n.Type }))
    });
});

router.put('/read', verifyToken, async (req, res) => {
    const { resource, group, all } = req.body || {};
    const isId = id => typeof id === 'string' && isValidObjectId(id);
    let which;
    if (all === true) which = {};
    else if (isId(resource)) which = { Resource: resource };
    else if (isId(group)) which = { Group: group, Type: { $ne: 'comment' } }; // its chats stay unread until opened
    else return res.status(400).json({ message: "Invalid request." });

    const { modifiedCount } = await Notification.updateMany({ ...which, User: req.user.id, Read: false }, { Read: true }, { timestamps: false });
    if (modifiedCount) req.app.get('io').to(`user:${req.user.id}`).emit('notification'); // keeps other tabs in step
    res.json({ message: "Marked as read." });
});

module.exports = router;
