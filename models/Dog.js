const mongoose = require('mongoose');

const schema = new mongoose.Schema({
    name: {
        type: String,
        required: true,
        trim: true,
        maxlength: 100
    },
    description: {
        type: String,
        required: true,
        trim: true,
        maxlength: 1000
    },
    owner: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
        immutable: true
    },
    adoptedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        default: null
    },
    status: {
        type: String,
        enum: ['available', 'adopted'],
        default: 'available'
    },
    thankYouMessage: {
        type: String,
        default: null,
        maxlength: 1000
    },
    adoptedAt: {
        type: Date,
        default: null
    }
}, {
    timestamps: true
});

schema.index({ owner: 1, createdAt: -1, _id: -1 });
schema.index({ adoptedBy: 1, createdAt: -1, _id: -1 });

module.exports = mongoose.model('Dog', schema);