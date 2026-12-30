const mongoose = require('mongoose');

const requestSchema = new mongoose.Schema({
    Group_Id: { type: mongoose.Schema.Types.ObjectId, ref: 'Group' },
    Asked_By: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    Text: { type: String, maxlength: 120 },
    Filled_By_Resource: { type: mongoose.Schema.Types.ObjectId, ref: 'Resources', default: null, index: true }
}, { timestamps: true });

requestSchema.index({ Group_Id: 1, Filled_By_Resource: 1, createdAt: -1 });

module.exports = mongoose.model('Request', requestSchema);
