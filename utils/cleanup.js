const Comment = require('../models/Comment');
const Exam = require('../models/Exam');
const Group = require('../models/Group');
const Notification = require('../models/Notification');
const Request = require('../models/Request');
const Resource = require('../models/Resources');
const User = require('../models/User');

// Whatever hangs off a resource or a group is deleted here, dependants first,
// so a failure part-way can be retried.
async function deleteResourceData(resourceIds) {
    await Comment.deleteMany({ Resource_Id: { $in: resourceIds } });
    await Notification.deleteMany({ Resource: { $in: resourceIds } });
    await Exam.updateMany({ 'Items.Resource': { $in: resourceIds } }, { $pull: { Items: { Resource: { $in: resourceIds } } } });
    await Request.updateMany({ Filled_By_Resource: { $in: resourceIds } }, { Filled_By_Resource: null }); // open again
    await User.updateMany({ Bookmarks: { $in: resourceIds } }, { $pull: { Bookmarks: { $in: resourceIds } } });
    await Resource.deleteMany({ _id: { $in: resourceIds } });
}

async function deleteGroupData(groupId) {
    await deleteResourceData(await Resource.distinct('_id', { Group_Posted_In: groupId }));
    await Exam.deleteMany({ Group_Id: groupId });
    await Request.deleteMany({ Group_Id: groupId });
    await Notification.deleteMany({ Group: groupId });
    await User.updateMany(
        { $or: [{ Groups_Part_Of: groupId }, { Groups_Created: groupId }] },
        { $pull: { Groups_Part_Of: groupId, Groups_Created: groupId } }
    );
    await Group.deleteOne({ _id: groupId });
}

module.exports = { deleteResourceData, deleteGroupData };
