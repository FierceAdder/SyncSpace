const express = require("express");
const crypto = require("crypto");
const User = require("../models/User");
const Resource = require("../models/Resources");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const multer = require("multer");
const router = express.Router();
const jwtSecret = process.env.JWT_SECRET;
const verifyToken = require('../middleware/auth');
const rateLimit = require('../middleware/rateLimit');
const mailer = require('../utils/mailer');
const { requireResourceMember } = require('../middleware/membership');
const { isValidObjectId } = require('mongoose');
const { generatePresignedUploadUrl } = require('../utils/s3');

// Multer for avatar upload (memory storage, then push to S3)
const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
    fileFilter: (req, file, cb) => {
        if (file.mimetype.startsWith('image/')) {
            cb(null, true);
        } else {
            cb(new Error('Only image files are allowed'), false);
        }
    }
});

const registerLimit = rateLimit({ name: 'register', max: 10, minutes: 60, key: req => req.ip });

router.post('/register', registerLimit, async (req, res) => {
    const details = req.body;
    try {
        if (![details.Email, details.Password, details.UserName].every(v => typeof v === 'string' && v.trim())) {
            return res.status(400).json({ "message": "Username, email and password are required." });
        }
        if (await User.exists({ Email: details.Email })) {
            return res.status(400).json({
                "message": "An account with this email already exists."
            });
        }
        const salt = await bcrypt.genSalt(11);
        details.Password = await bcrypt.hash(details.Password, salt);
        const newUser = new User({
            Email: details.Email,
            Password: details.Password,
            UserName: details.UserName
        })
        await newUser.save()

        res.status(201).json({
            message: 'User registered successfully',
            data: {
                "Email": details.Email,
                "UserName": details.UserName
            }
        });

    } catch (error) {

        res.status(400).json({
            message: 'Invalid Request! Try again later'
        });

    }
});

const loginLimit = rateLimit({ name: 'login', max: 10, minutes: 15, key: req => `${req.ip}:${String(req.body?.Email).toLowerCase()}` });

router.post('/login', loginLimit, async (req, res) => {
    try {
        const details = req.body;
        const recievedEmail = details.Email;
        const recievedPassword = details.Password;
        if (typeof recievedEmail !== 'string' || typeof recievedPassword !== 'string') {
            return res.status(400).json({ "message": "Invalid E-mail/Password, Try Again" });
        }
        const user = await User.findOne({ Email: recievedEmail });
        if (!user) {
            res.status(400).json({
                "message": "Invalid E-mail/Password, Try Again"
            });
        } else {
            const hashedPassword = user.Password;
            const valid = await bcrypt.compare(recievedPassword, hashedPassword);
            if (!valid) {
                res.status(400).json({
                    "message": "Invalid E-mail/Password, Try Again"
                });
            } else {
                const token = await jwt.sign({ id: user._id }, jwtSecret, { expiresIn: '2h' });
                res.status(200).json({
                    "message": "Login Successful!!!",
                    "token": token
                });
            }
        }
    } catch (err) {
        console.log("Login Failed, \nError : ", err);
        res.status(500).json({
            "message": "Something's wrong on our end, please try again later."
        })
    }

});

router.get('/profile', verifyToken, async (req, res) => {
    try {
        const userId = req.user.id;
        const user = await User.findById(userId);
        if (!user) {
            return res.status(404).json({
                "message": "User Not Found."
            });
        }

        // Count resources contributed by this user
        const resourceCount = await Resource.countDocuments({ Posted_By: userId });

        // Count total upvotes received on user's resources
        const userResources = await Resource.find({ Posted_By: userId }, 'Upvotes');
        const totalUpvotes = userResources.reduce((sum, r) => sum + (r.Upvotes?.length || 0), 0);

        const profile = {
            "_id": user._id.toString(),
            "Username": user.UserName,
            "Groups_Owned": user.Groups_Created.length,
            "Groups_Part_Of": user.Groups_Part_Of.length,
            "Email": user.Email,
            "Avatar_Url": user.Avatar_Url || '',
            "About": user.About || '',
            "Joined_At": user.Joined_At || user._id.getTimestamp(),
            "Resources_Count": resourceCount,
            "Total_Upvotes": totalUpvotes
        };
        return res.status(200).json({
            "message": "Profile found.",
            "Profile": profile
        });

    } catch (err) {
        console.log("Profile fetch failed, \nError : ", err);
        res.status(500).json({
            "message": "Something's wrong on our end, please try again later."
        })
    }
});

// Get detailed group info (for interactive dashboard stats)
router.get('/groups-detail', verifyToken, async (req, res) => {
    try {
        const userId = req.user.id;
        const user = await User.findById(userId)
            .populate('Groups_Part_Of', 'Group_Name')
            .populate('Groups_Created', 'Group_Name');

        if (!user) {
            return res.status(404).json({ message: "User Not Found." });
        }

        res.status(200).json({
            groups_joined: user.Groups_Part_Of.map(g => ({ _id: g._id, name: g.Group_Name })),
            groups_owned: user.Groups_Created.map(g => ({ _id: g._id, name: g.Group_Name }))
        });
    } catch (err) {
        console.log("Error : ", err);
        res.status(500).json({ message: "Error Occured" });
    }
});

router.put('/update-username', verifyToken, async (req, res) => {
    try {
        const userId = req.user.id;
        const newUsername = req.body.newUsername;
        const newUser = await User.findByIdAndUpdate(userId, { "$set": { "UserName": newUsername } }, { new: true })
        if (newUser) {
            return res.status(200).json({
                "message": "Username changed successully.",
                "newUsername": newUsername
            });
        } else {
            return res.status(404).json({
                "message": "User Not Found."
            });
        }
    } catch (err) {
        console.log("Error : ", err);
        res.status(500).json({
            "message": "Something's wrong on our end, please try again later."
        })
    }

});

router.put('/update-password', verifyToken, async (req, res) => {
    try {
        const userId = req.user.id;
        const oldPassword = req.body.oldPassword;
        const newPassword = req.body.newPassword;
        const user = await User.findById(userId);
        const validOldPassword = await bcrypt.compare(oldPassword, user.Password);
        if (validOldPassword) {
            const salt = await bcrypt.genSalt(11);
            user.Password = await bcrypt.hash(newPassword, salt);
            await user.save();
            return res.status(200).json({
                "message": "Password Changed successfully."
            });
        } else {
            return res.status(403).json({
                "message": "Incorrect current password change denied."
            });
        }

    } catch (err) {
        console.log("Error : ", err);
        res.status(500).json({
            "message": "Something's wrong on our end, please try again later."
        })
    }

});

// Update profile bio (About)
router.put('/update-profile', verifyToken, async (req, res) => {
    try {
        const userId = req.user.id;
        const { About } = req.body;

        const user = await User.findByIdAndUpdate(
            userId,
            { About: (About || '').slice(0, 250) },
            { new: true }
        );

        if (!user) {
            return res.status(404).json({ message: "User Not Found." });
        }

        res.status(200).json({
            message: "Profile updated.",
            About: user.About
        });
    } catch (err) {
        console.log("Error : ", err);
        res.status(500).json({ message: "Error Occured" });
    }
});

// Get presigned URL for avatar upload, then update user record
router.put('/update-avatar', verifyToken, async (req, res) => {
    try {
        const userId = req.user.id;
        const { fileName, contentType } = req.body;

        if (!fileName || !contentType) {
            return res.status(400).json({ message: "fileName and contentType are required." });
        }

        const key = `avatars/${userId}/${Date.now()}-${fileName}`;
        const uploadUrl = await generatePresignedUploadUrl(key, contentType);

        // We'll save the key now; the frontend will upload directly to S3
        // then the avatar URL will be the S3 object URL
        const avatarUrl = `https://${process.env.AWS_S3_BUCKET}.s3.${process.env.AWS_REGION || 'us-east-1'}.amazonaws.com/${key}`;

        await User.findByIdAndUpdate(userId, { Avatar_Url: avatarUrl });

        res.status(200).json({
            message: "Upload URL generated.",
            uploadUrl,
            avatarUrl,
            key
        });
    } catch (err) {
        console.log("Error : ", err);
        res.status(500).json({ message: "Error Occured" });
    }
});


// Every saved id, and the newest 100 in full
router.get('/bookmarks', verifyToken, async (req, res) => {
    const user = await User.findById(req.user.id).select('Bookmarks Groups_Part_Of').lean();
    if (!user) return res.status(404).json({ message: "User Not Found." });
    const visible = new Set((await Resource.distinct('_id', {
        _id: { $in: user.Bookmarks || [] },
        Group_Posted_In: { $in: user.Groups_Part_Of }
    })).map(String));
    const ids = (user.Bookmarks || []).map(String).filter(id => visible.has(id)).reverse();
    const found = await Resource.find({ _id: { $in: ids.slice(0, 100) } })
        .populate('Posted_By', 'UserName Avatar_Url')
        .populate('Group_Posted_In', 'Group_Name')
        .lean();
    const resources = found.sort((a, b) => ids.indexOf(String(a._id)) - ids.indexOf(String(b._id)));
    res.json({ ids, resources });
});

// Bookmarks used to live in the browser; this brings them over
router.post('/bookmarks/import', verifyToken, async (req, res) => {
    if (!Array.isArray(req.body?.ids)) return res.status(400).json({ message: "Invalid request." });
    const ids = req.body.ids.filter(id => typeof id === 'string' && isValidObjectId(id)).slice(0, 500);
    const user = await User.findById(req.user.id).select('Groups_Part_Of').lean();
    if (!user) return res.status(404).json({ message: "User Not Found." });
    const own = await Resource.distinct('_id', { _id: { $in: ids }, Group_Posted_In: { $in: user.Groups_Part_Of } });
    await User.updateOne({ _id: req.user.id }, { $addToSet: { Bookmarks: { $each: own } } });
    res.json({ message: "Bookmarks imported." });
});

router.put('/bookmarks/:resourceId', verifyToken, requireResourceMember, async (req, res) => {
    const change = req.body?.saved ? '$addToSet' : '$pull';
    await User.updateOne({ _id: req.user.id }, { [change]: { Bookmarks: req.resource._id } });
    res.json({ message: "Bookmark updated." });
});

const hashToken = token => crypto.createHash('sha256').update(token).digest('hex');

async function mailResetLink(Email) {
    const base = process.env.APP_URL || (process.env.NODE_ENV !== 'production' && 'http://localhost:5173');
    if (!base) throw new Error('Set APP_URL to send password reset links');
    const token = crypto.randomBytes(32).toString('hex');
    const user = await User.findOneAndUpdate({ Email }, {
        Reset_Hash: hashToken(token),
        Reset_Expires: new Date(Date.now() + 30 * 60 * 1000)
    });
    if (!user) return;
    // After a #, the token stays out of server logs
    const link = new URL(`/reset-password#${token}`, base);
    await mailer.sendMail({
        to: user.Email,
        subject: 'Reset your SyncSpace password',
        text: `Hi ${user.UserName},\n\nChoose a new password here:\n${link}\n\nThe link works once, for 30 minutes. If you did not ask for this, ignore this email and your password stays the same.\n`
    });
}

const forgotLimit = rateLimit({ name: 'forgot', max: 3, minutes: 60, key: req => String(req.body?.Email).toLowerCase() });

router.post('/forgot-password', forgotLimit, (req, res) => {
    // Answer first: neither the reply nor its timing tells whether the account exists
    res.json({ message: "If that email has an account, a reset link is on its way." });
    const Email = req.body?.Email;
    if (typeof Email === 'string') mailResetLink(Email).catch(err => console.log("Error : ", err.message));
});

const resetLimit = rateLimit({ name: 'reset', max: 20, minutes: 15, key: req => req.ip });

router.post('/reset-password', resetLimit, async (req, res) => {
    const { token, newPassword } = req.body || {};
    if (typeof newPassword !== 'string' || !newPassword.trim()) {
        return res.status(400).json({ message: "Enter a new password." });
    }
    const user = typeof token === 'string' && await User.findOneAndUpdate(
        { Reset_Hash: hashToken(token), Reset_Expires: { $gt: new Date() } },
        { $set: { Password: await bcrypt.hash(newPassword, 11) }, $unset: { Reset_Hash: 1, Reset_Expires: 1 } }
    );
    if (!user) return res.status(400).json({ message: "This link has expired or was already used. Ask for a new one." });
    res.json({ message: "Password changed. Log in to continue." });
});

module.exports = router;