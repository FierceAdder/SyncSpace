const { isValidObjectId } = require('mongoose');
const User = require('../models/User');
const Resource = require('../models/Resources');

const isMember = async (userId, groupId) =>
    isValidObjectId(groupId) && !!(await User.exists({ _id: userId, Groups_Part_Of: groupId }));

// For routes with :resourceId. Leaves the resource on req.resource.
async function requireResourceMember(req, res, next) {
    const id = req.params.resourceId;
    const resource = isValidObjectId(id) ? await Resource.findById(id) : null;
    if (!resource) return res.status(404).json({ message: "Resource Not Found." });
    if (!(await isMember(req.user.id, resource.Group_Posted_In))) {
        return res.status(403).json({ message: "You are not a member of this group." });
    }
    req.resource = resource;
    next();
}

module.exports = { isMember, requireResourceMember };
