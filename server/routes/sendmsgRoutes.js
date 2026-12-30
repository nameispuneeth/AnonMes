const express = require("express");
const router = express.Router();
const User = require("../models/user.model");

const ALLOWED_STICKERS = new Set(["💌", "🌻", "🔥", "🎉", "⭐"]);
const MAX_MESSAGE_LENGTH = 500;

router.get("/validtoken", async (req, res) => {
    const token = req.headers.authorization;
    try {
        const user = await User.findOne({ shareid: token });
        if (!user) return res.send({ status: 'error', error: "Not A Valid URL" });
        if (user.shareidexpiryDate != null && user.shareidexpiryDate <= new Date()) return res.send({ status: "error", error: "URL Expired" });
        res.send({ status: 'ok', name: user.username });
    } catch (e) {
        res.send({ status: 'error', error: "Network Issue" });
    }
});

router.post("/sendMessage", async (req, res) => {
    const sharedid = req.headers.authorization;
    const rawMessage = typeof req.body.message === "string" ? req.body.message.trim() : "";
    const sticker = ALLOWED_STICKERS.has(req.body.sticker) ? req.body.sticker : "💌";

    if (!rawMessage) {
        return res.send({ status: 'error', error: "Message cannot be empty" });
    }
    if (rawMessage.length > MAX_MESSAGE_LENGTH) {
        return res.send({ status: 'error', error: `Message must be ${MAX_MESSAGE_LENGTH} characters or less` });
    }

    try {
        const user = await User.findOne({ shareid: sharedid });
        if (!user) return res.send({ status: 'error', error: "Not A Valid URL" });
        if (user.shareidexpiryDate != null && user.shareidexpiryDate <= new Date()) {
            return res.send({ status: 'error', error: "URL Expired" });
        }
        user.messages.push({
            message: rawMessage,
            sentAt: Date.now(),
            sticker,
            seen: false,
            openedAt: null
        });
        await user.save();
        const savedMsg = user.messages[user.messages.length - 1];
        const io = req.app.get("io");
        const id = user._id.toString();
        const len = id.length;
        const userId = id.slice(Math.floor((len - 10) / 2), Math.floor((len - 10) / 2) + 10);
        io.to(userId).emit("newmsg", savedMsg);
        res.send({ status: 'ok' });
    } catch (e) {
        res.send({ status: 'error', error: 'Network Issues' });
    }
});

module.exports = router;
