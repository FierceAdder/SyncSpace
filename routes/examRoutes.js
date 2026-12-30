const express = require("express");
const { isValidObjectId } = require("mongoose");
const verifyToken = require("../middleware/auth");
const { isMember } = require("../middleware/membership");
const Exam = require("../models/Exam");
const Group = require("../models/Group");
const Notification = require("../models/Notification");
const Resource = require("../models/Resources");
const User = require("../models/User");
const notify = require("../utils/notify");

const router = express.Router();
const MAX_ITEMS = 50;

const isDay = value => {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const day = new Date(`${value}T00:00:00Z`);
    return !isNaN(day) && day.toISOString().startsWith(value);
};

// For routes with :groupId or :examId. Leaves req.group, and req.exam when there is one.
const inGroup = ({ ownerOnly = false } = {}) => async (req, res, next) => {
    const { examId } = req.params;
    let { groupId } = req.params;
    if (examId) {
        req.exam = isValidObjectId(examId) ? await Exam.findById(examId) : null;
        if (!req.exam) return res.status(404).json({ message: "Exam not found." });
        groupId = req.exam.Group_Id;
    }
    req.group = isValidObjectId(groupId) ? await Group.findById(groupId).lean() : null;
    if (!req.group) return res.status(404).json({ message: "Group not found." });
    if (!(await isMember(req.user.id, groupId))) return res.status(403).json({ message: "You are not a member of this group." });
    if (ownerOnly && String(req.group.Group_Owner_Id) !== req.user.id) {
        return res.status(403).json({ message: "Only the group owner can do that." });
    }
    next();
};

// Members see how many are done with an item, never who
const present = (exam, group, userId) => {
    const members = new Set(group.Members.map(String));
    return {
        _id: exam._id,
        Title: exam.Title,
        Date: exam.Date,
        memberCount: members.size,
        items: exam.Items.filter(i => i.Resource).map(i => {
            const done = i.Done_By.map(String).filter(id => members.has(id));
            return { resource: i.Resource, doneCount: done.length, doneByMe: done.includes(userId) };
        })
    };
};

// Returns { Title, Date, ids }, or null when something is not right
async function readExam(body, groupId) {
    const { Title, Date, items } = body || {};
    if (typeof Title !== 'string' || !Title.trim() || Title.trim().length > 80 || !isDay(Date)) return null;
    if (!Array.isArray(items) || items.length > MAX_ITEMS || !items.every(id => typeof id === 'string' && isValidObjectId(id))) return null;
    const wanted = [...new Set(items)];
    const found = new Map((await Resource.distinct('_id', { _id: { $in: wanted }, Group_Posted_In: groupId })).map(id => [String(id), id]));
    if (found.size !== wanted.length) return null;
    return { Title: Title.trim(), Date, ids: wanted.map(id => found.get(id)) };
}

const INVALID = "Give the exam a name, a date, and up to 50 resources from this group.";

// The nearest exam in any of your groups. `from` is today where you are.
router.get('/next', verifyToken, async (req, res) => {
    if (!isDay(req.query.from)) return res.status(400).json({ message: "Invalid request." });
    const groups = await User.distinct('Groups_Part_Of', { _id: req.user.id });
    const exam = await Exam.findOne({ Group_Id: { $in: groups }, Date: { $gte: req.query.from } })
        .sort({ Date: 1 }).populate('Items.Resource', 'Name Resource_Type').lean();
    const group = exam && await Group.findById(exam.Group_Id).lean();
    res.json({ exam: group ? { ...present(exam, group, req.user.id), group: { id: group._id, name: group.Group_Name } } : null });
});

router.get('/group/:groupId', verifyToken, inGroup(), async (req, res) => {
    const exams = await Exam.find({ Group_Id: req.group._id }).sort({ Date: -1 }).limit(50)
        .populate('Items.Resource', 'Name Resource_Type').lean();
    res.json({ exams: exams.map(e => present(e, req.group, req.user.id)) });
});

router.post('/group/:groupId', verifyToken, inGroup({ ownerOnly: true }), async (req, res) => {
    const details = await readExam(req.body, req.group._id);
    if (!details) return res.status(400).json({ message: INVALID });
    const exam = await Exam.create({
        Group_Id: req.group._id,
        Title: details.Title,
        Date: details.Date,
        Items: details.ids.map(Resource => ({ Resource, Done_By: [] }))
    });
    await notify(req.app.get('io'), { type: 'exam', actor: req.user.id, group: req.group._id, exam: exam._id });
    res.status(201).json({ message: "Exam scheduled." });
});

router.put('/:examId', verifyToken, inGroup({ ownerOnly: true }), async (req, res) => {
    const details = await readExam(req.body, req.group._id);
    if (!details) return res.status(400).json({ message: INVALID });
    // Rebuilt inside the database, so a tick made at the same moment is not lost
    const ticks = { $first: { $filter: { input: '$Items', as: 'old', cond: { $eq: ['$$old.Resource', '$$id'] } } } };
    await Exam.updateOne({ _id: req.exam._id }, [{
        $set: {
            Title: { $literal: details.Title },
            Date: details.Date,
            Items: { $map: { input: details.ids, as: 'id', in: { $ifNull: [ticks, { Resource: '$$id', Done_By: [] }] } } }
        }
    }], { updatePipeline: true });
    res.json({ message: "Exam updated." });
});

router.delete('/:examId', verifyToken, inGroup({ ownerOnly: true }), async (req, res) => {
    await Notification.deleteMany({ Group: req.group._id, Exam: req.exam._id });
    await req.exam.deleteOne();
    res.json({ message: "Exam deleted." });
});

router.put('/:examId/items/:resourceId', verifyToken, inGroup(), async (req, res) => {
    const Resource = req.params.resourceId;
    const { matchedCount } = isValidObjectId(Resource)
        ? await Exam.updateOne({ _id: req.exam._id, 'Items.Resource': Resource }, { [req.body?.done ? '$addToSet' : '$pull']: { 'Items.$.Done_By': req.user.id } })
        : { matchedCount: 0 };
    if (!matchedCount) return res.status(404).json({ message: "That is no longer on the list." });
    res.json({ message: "Saved." });
});

module.exports = router;
