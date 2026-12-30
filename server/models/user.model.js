const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
    username: {
        type: String,
        required: true
    },
    email: {
        type: String,
        unique: true,
        required: true
    },
    GoogleUniqueId: {
        type: String,
        unique: true,
        sparse: true,
        default: null
    },
    password: {
        type: String,
    },

    shareid: { type: String, unique: true },
    shareidexpiryDate: { type: Date, default: null },
    messages: [
        {
            message: String,
            sentAt: Date,
            sticker: { type: String, default: "💌" },
            seen: { type: Boolean, default: false },
            openedAt: { type: Date, default: null }
        }
    ]

});

module.exports = mongoose.model('User', userSchema);
