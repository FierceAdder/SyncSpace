const express = require("express");
const { isValidObjectId } = require("mongoose");
const verifyToken = require("../middleware/auth");
const { isMember } = require("../middleware/membership");
const Group = require("../models/Group");
const Notification = require("../models/Notification");
const Request = require("../models/Request");
const notify = require("../utils/notify");

const router = express.Router();
const MAX_OPEN = 5;

const membersOnly = async (req, res, next) => {
    if (await isMember(req.user.id, req.params.groupId)) return next();
    res.status(403).json({ message: "You are not a member of this group." });
};

router.get('/group/:groupId', verifyToken, membersOnly, async (req, res) => {
    const requests = await Request.find({ Group_Id: req.params.groupId, Filled_By_Resource: null })
        .sort({ createdAt: -1 }).limit(50).populate('Asked_By', 'UserName Avatar_Url').lean();
    res.json({ requests });
});

router.post('/group/:groupId', verifyToken, membersOnly, async (req, res) => {
    const Group_Id = req.params.groupId;
    const Text = req.body?.Text;
    if (typeof Text !== 'string' || !Text.trim() || Text.trim().length > 120) {
        return res.status(400).json({ message: "Say what you are looking for, in up to 120 characters." });
    }
    if (await Request.countDocuments({ Group_Id, Asked_By: req.user.id, Filled_By_Resource: null }) >= MAX_OPEN) {
        return res.status(400).json({ message: `You already have ${MAX_OPEN} open requests here. Remove one first.` });
    }
    const request = await Request.create({ Group_Id, Asked_By: req.user.id, Text: Text.trim() });
    await notify(req.app.get('io'), { type: 'request', actor: req.user.id, group: Group_Id, request: request._id });
    res.status(201).json({ message: "Request posted." });
});

router.delete('/:requestId', verifyToken, async (req, res) => {
    const { requestId } = req.params;
    const request = isValidObjectId(requestId) ? await Request.findById(requestId) : null;
    if (!request) return res.status(404).json({ message: "Request not found." });
    const allowed = String(request.Asked_By) === req.user.id
        || await Group.exists({ _id: request.Group_Id, Group_Owner_Id: req.user.id });
    if (!allowed) return res.status(403).json({ message: "Only the person who asked or the group owner can remove this." });
    await Notification.deleteMany({ Group: request.Group_Id, Request: request._id });
    await request.deleteOne();
    res.json({ message: "Request removed." });
});

module.exports = router;
