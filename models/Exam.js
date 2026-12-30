const mongoose = require('mongoose');

const examSchema = new mongoose.Schema({
    Group_Id: { type: mongoose.Schema.Types.ObjectId, ref: 'Group' },
    Title: { type: String, maxlength: 80 },
    // A calendar day, not a moment: it is the same day wherever you are
    Date: String,
    Items: [{
        _id: false,
        Resource: { type: mongoose.Schema.Types.ObjectId, ref: 'Resources', index: true },
        Done_By: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }]
    }]
}, { timestamps: true });

examSchema.index({ Group_Id: 1, Date: 1 });

module.exports = mongoose.model('Exam', examSchema);
