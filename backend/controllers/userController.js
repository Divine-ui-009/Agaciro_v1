const User = require('../models/User');
const jwt = require('jsonwebtoken');
const fs = require('fs');
const path = require('path');  
const crypto = require('crypto');
const mongoose = require('mongoose');
const mailer = require('../utils/mailer');

const { DEFAULT_USER_IMAGE } = require('../config/constants');

// helper to generate JWT tokens
const generateToken = (user) => {
    return jwt.sign({ id: user._id, role: user.role, sessionVersion: user.sessionVersion || 0 }, process.env.JWT_SECRET, { expiresIn: '6h' });
}
const sessionCookieOptions = () => ({
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
    maxAge: 6 * 60 * 60 * 1000,
    path: '/',
});
const publicUser = (user) => ({
    id: user._id,
    name: user.userName,
    email: user.email,
    phone: user.phone,
    role: user.role,
    isSuperAdmin: user.isSuperAdmin,
    staffStatus: user.staffStatus,
    profileImage: user.profileImage,
});
const startSession = (res, user) => {
    res.cookie('agaciro_session', generateToken(user), sessionCookieOptions());
    return Date.now() + 6 * 60 * 60 * 1000;
};


exports.registerUser = async (req, res) => {
    const { userName, email, phone, password } = req.body;
    const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    const normalizedPhone = typeof phone === 'string' ? phone.replace(/[\s()-]/g, '') : '';

    if (typeof userName !== 'string' || userName.trim().length < 2 || userName.trim().length > 100 || !/^\S+@\S+\.\S+$/.test(normalizedEmail) || typeof password !== 'string' || password.length < 10 || !/^\+?\d{10,15}$/.test(normalizedPhone)) {
        return res.status(400).json({ message: 'Enter a name, valid email, phone number with 10 to 15 digits, and a password of at least 10 characters.' });
    }

    try {
        const emailExists = await User.findOne({ email: normalizedEmail });
        if(emailExists) { return res.status(400).json({ message: 'User with this email already exists' }); }

        if (normalizedPhone) {
            const phoneExists = await User.findOne({ phone: normalizedPhone });
            if(phoneExists) return res.status(400).json({ message: 'User with this phone number already exists'});
        }

        const newUser = await User.create({ userName: userName.trim(), email: normalizedEmail, phone: normalizedPhone, password });
        res.status(201).json({
            _id: newUser._id,
            name: newUser.userName,
            email: newUser.email,
            phone: newUser.phone,
            role: newUser.role,
            staffStatus: newUser.staffStatus,
            profileImage: newUser.profileImage,
        });
    }catch (error) {
        res.status(500).json({ message: 'Server error: ' + error.message});
    }
};

exports.loginUser = async (req, res) => {

    try {
            const password = req.body.password;
            const identifier = req.body.identifier || req.body.email || req.body.phone;

        // basic validation
            if (!identifier || !password) {
                return res.status(400).json({ message: 'Email/Phone and password are required' });
            }

        const lookup = typeof identifier === 'string' ? identifier.trim() : identifier;
        const emailLookup = typeof lookup === 'string' && lookup.includes('@') ? lookup.toLowerCase() : lookup;
        const user = await User.findOne({ $or: [{ email: emailLookup }, { phone: lookup }] });

        if(!user) return res.status(401).json({message: 'Invalid email/phone or password' });
        
        const isMatch = await user.matchPassword(password);
        if(!isMatch) return res.status(401).json({ message: 'Invalid email/phone or password' });

        if (user.staffStatus === 'active' && user.role !== 'admin') {
            return res.status(403).json({ message: 'Staff access is not active. Contact the super admin.' });
        }
        const expiresAt = startSession(res, user);
        res.set('Cache-Control', 'no-store');
        res.json({
            message: "login successful",
            user: publicUser(user),
            expiresAt,
        });
    } catch (error) {
        res.status(500).json({ message: 'server error: ' + error.message });
    }
};

exports.requestPasswordReset = async (req, res) => {
    if (!mailer.isConfigured()) return res.status(503).json({ message: 'Email delivery is not configured. Set SMTP_HOST, SMTP_USER, SMTP_PASS, and SMTP_FROM on the server.' });
    const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    if (!/^\S+@\S+\.\S+$/.test(email)) return res.status(400).json({ message: 'Enter a valid email address.' });
    const user = await User.findOne({ email }).select('+passwordResetTokenHash');
    if (user) {
        const token = crypto.randomBytes(32).toString('hex');
        user.passwordResetTokenHash = crypto.createHash('sha256').update(token).digest('hex');
        user.passwordResetExpiresAt = new Date(Date.now() + 30 * 60 * 1000);
        await user.save();
        const configuredFrontend = process.env.FRONTEND_URL || process.env.FRONTEND_ORIGINS?.split(',')[0]?.trim();
        const frontendUrl = (configuredFrontend || req.get('origin') || 'https://agaciro.vercel.app').replace(/\/+$/, '');
        try {
            await mailer.sendPasswordReset({ to: user.email, name: user.userName, resetUrl: `${frontendUrl}/reset-password?token=${token}` });
        } catch (error) {
            user.passwordResetTokenHash = undefined;
            user.passwordResetExpiresAt = undefined;
            await user.save();
            console.error('Password reset email failed:', error.message);
            return res.status(502).json({ message: 'The reset email could not be sent. Check email settings and try again.' });
        }
    }
    res.json({ message: 'If an account exists for that email, a password reset link has been sent. The link expires in 30 minutes.' });
};

exports.resetPassword = async (req, res) => {
    const { token, newPassword } = req.body;
    const strongPassword = typeof newPassword === 'string'
        && newPassword.length >= 12
        && /[a-z]/.test(newPassword)
        && /[A-Z]/.test(newPassword)
        && /\d/.test(newPassword)
        && /[^A-Za-z0-9]/.test(newPassword);
    if (typeof token !== 'string' || !/^[a-f0-9]{64}$/i.test(token) || !strongPassword) {
        return res.status(400).json({ message: 'Use a valid reset link and a password of at least 12 characters with uppercase, lowercase, a number, and a symbol.' });
    }
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const user = await User.findOne({ passwordResetTokenHash: tokenHash, passwordResetExpiresAt: { $gt: new Date() } }).select('+passwordResetTokenHash');
    if (!user) return res.status(400).json({ message: 'This password reset link is invalid or expired. Request a new one.' });
    if (await user.matchPassword(newPassword)) return res.status(400).json({ message: 'Choose a password different from your current password.' });
    user.password = newPassword;
    user.passwordResetTokenHash = undefined;
    user.passwordResetExpiresAt = undefined;
    user.sessionVersion = (user.sessionVersion || 0) + 1;
    await user.save();
    res.json({ message: 'Password changed. Sign in with your new password.' });
};

exports.listUsers = async (_req, res) => {
    const users = await User.find({}, 'userName email phone role isSuperAdmin staffStatus staffInviteExpiresAt createdAt')
        .sort({ createdAt: -1 }).lean();
    res.json(users.map(user => ({ ...user, id: user._id, staffStatus: user.staffStatus || 'none' })));
};

exports.inviteStockManager = async (req, res) => {
    const { email } = req.body;
    if (typeof email !== 'string' || !email.trim()) {
        return res.status(400).json({ message: 'The staff member’s registered email is required' });
    }
    const normalizedEmail = email.trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(normalizedEmail)) return res.status(400).json({ message: 'Enter a valid email address' });
    if (!mailer.isConfigured()) return res.status(503).json({ message: 'Staff invitation email is not configured. Add the SMTP settings before sending invitations.' });

    const target = await User.findOne({ email: normalizedEmail }).select('+staffInviteTokenHash');
    if (!target) return res.status(404).json({ message: 'This person needs to create a customer account before you can invite them.' });
    if (target?.isSuperAdmin || target?.role === 'admin') {
        return res.status(409).json({ message: 'This account already has administrator access' });
    }

    const rawInviteToken = crypto.randomBytes(32).toString('hex');
    const previousInvite = {
        staffStatus: target.staffStatus,
        staffInviteTokenHash: target.staffInviteTokenHash,
        staffInviteExpiresAt: target.staffInviteExpiresAt,
        staffInviteAttempts: target.staffInviteAttempts,
    };
    target.staffStatus = 'invited';
    target.staffInviteTokenHash = crypto.createHash('sha256').update(rawInviteToken).digest('hex');
    target.staffInviteExpiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    target.staffInviteAttempts = 0;
    await target.save();

    const configuredFrontend = process.env.FRONTEND_URL || process.env.FRONTEND_ORIGINS?.split(',')[0]?.trim();
    const frontendUrl = (configuredFrontend || req.get('origin') || 'https://agaciro.vercel.app').replace(/\/+$/, '');
    const inviteUrl = `${frontendUrl}/accept-invite?token=${rawInviteToken}`;
    try {
        await mailer.sendStaffInvite({ to: target.email, name: target.userName, inviteUrl });
    } catch (error) {
        target.staffStatus = previousInvite.staffStatus || 'none';
        target.staffInviteTokenHash = previousInvite.staffInviteTokenHash;
        target.staffInviteExpiresAt = previousInvite.staffInviteExpiresAt;
        target.staffInviteAttempts = previousInvite.staffInviteAttempts || 0;
        await target.save();
        console.error('Staff invite email failed:', error.message);
        return res.status(502).json({ message: 'The invitation email could not be sent. Check SMTP settings and try again.' });
    }
    res.status(202).json({ message: `Invitation email sent to ${target.email}`, expiresAt: target.staffInviteExpiresAt });
};

exports.acceptStaffInvite = async (req, res) => {
    const { token, currentPassword, newPassword } = req.body;
    const strongPassword = typeof newPassword === 'string'
        && newPassword.length >= 12
        && /[a-z]/.test(newPassword)
        && /[A-Z]/.test(newPassword)
        && /\d/.test(newPassword)
        && /[^A-Za-z0-9]/.test(newPassword);
    if (typeof token !== 'string' || typeof currentPassword !== 'string' || !strongPassword) {
        return res.status(400).json({ message: 'Enter your current password and choose a new password with at least 12 characters, including uppercase, lowercase, a number, and a symbol.' });
    }
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const target = await User.findOne({
        staffInviteTokenHash: tokenHash,
        staffStatus: 'invited',
        staffInviteExpiresAt: { $gt: new Date() },
    }).select('+staffInviteTokenHash');
    if (!target) return res.status(400).json({ message: 'This invitation is invalid or has expired. Ask the super admin to send a new one.' });
    if (target.staffInviteAttempts >= 5) return res.status(429).json({ message: 'Too many password attempts. Ask the super admin to resend the invitation.' });
    if (!(await target.matchPassword(currentPassword))) {
        target.staffInviteAttempts += 1;
        await target.save();
        return res.status(401).json({ message: 'Your current account password did not match.' });
    }
    if (currentPassword === newPassword) {
        return res.status(400).json({ message: 'Choose a new password that is different from your current password.' });
    }

    target.password = newPassword;
    target.role = 'admin';
    target.staffStatus = 'active';
    target.isVerified = true;
    target.staffInviteTokenHash = undefined;
    target.staffInviteExpiresAt = undefined;
    target.staffInviteAttempts = 0;
    target.sessionVersion = (target.sessionVersion || 0) + 1;
    await target.save();
    const expiresAt = startSession(res, target);
    res.set('Cache-Control', 'no-store');
    res.json({ message: 'Staff account activated', user: publicUser(target), expiresAt });
};

exports.updateUserRole = async (req, res) => {
    const { role } = req.body;
    if (!['customer'].includes(role)) {
        return res.status(400).json({ message: 'Use a super-admin staff invitation to grant stock manager access' });
    }
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid user ID' });
    const target = await User.findById(req.params.id);
    if (!target) return res.status(404).json({ message: 'User not found' });
    if (target.isSuperAdmin) return res.status(403).json({ message: 'The super admin role cannot be changed here' });
    target.role = role;
    target.staffStatus = 'revoked';
    target.staffInviteTokenHash = undefined;
    target.staffInviteExpiresAt = undefined;
    target.staffInviteAttempts = 0;
    target.sessionVersion = (target.sessionVersion || 0) + 1;
    await target.save();
    res.json({ message: 'User role updated', user: { id: target._id, role: target.role } });
};

exports.updateProfileImage = async (req, res) => {
    try {
        if (!req.file){
            return res.status(400).json({ message: 'No image uploaded' });
        }

        const user = await User.findById(req.user.id);
        if(!user) return res.status(404).json({ message: 'User not found' });

        if(
            user.profileImage && 
            user.profileImage !== DEFAULT_USER_IMAGE
        ) {
            const oldRelative = user.profileImage.replace(/^\/+/, '');
            const oldPath = path.join(__dirname, '..', oldRelative);

            fs.unlink(oldPath, (err) => {
                if(err) {
                    console.warn('Failed to delete old profile image: ', 
                        err.message
                    );
                }
            });
        }

        user.profileImage = req.file.publicPath;
        await user.save();

        res.json({
            message: 'Profile image updated successfully',
            profileImage: user.profileImage
        });

    } catch (error) {
        res.status(500).json({ message: 'Server error: '+ error.message });
    }
};

exports.removeProfileImage = async (req, res) => {
    try {
        const user = await User.findById(req.user.id);
        if(!user) return res.status(404).json({ message: 'User not found' });

        if(
            user.profileImage && 
            user.profileImage !== DEFAULT_USER_IMAGE
        ) {
            const oldRelative = user.profileImage.replace(/^\/+/, '');
            const oldPath = path.join(__dirname, '..', oldRelative);

            fs.unlink(oldPath, (err) => {
                if(err) {
                    console.warn('Failed to delete old profile image: ', 
                        err.message
                    );
                }
            });
        }

        user.profileImage = DEFAULT_USER_IMAGE;
        await user.save();

        res.json({
            message: 'Profile image removed successfully',
            profileImage: user.profileImage
        });

    } catch (error) {
        res.status(500).json({ message: 'Server error: '+ error.message });
    }
};

exports.updateProfile = async (req, res) => {
    try {
        const { name, email, phone } = req.body;
        const user = await User.findById(req.user.id);

        if (!user) return res.status(404).json({ message: 'User not found' });

        const nextName = typeof name === 'string' ? name.trim() : '';
        const nextEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
        const nextPhone = typeof phone === 'string' ? phone.replace(/[\s()-]/g, '') : '';
        if (nextName.length < 2 || nextName.length > 100 || !/^\S+@\S+\.\S+$/.test(nextEmail) || !/^\+?\d{10,15}$/.test(nextPhone)) {
            return res.status(400).json({ message: 'Enter a name, valid email, and phone number with 10 to 15 digits.' });
        }
        const emailExists = await User.findOne({ email: nextEmail, _id: { $ne: user._id } });
        if (emailExists) return res.status(409).json({ message: 'That email address is already used by another account.' });
        const phoneExists = await User.findOne({ phone: nextPhone, _id: { $ne: user._id } });
        if (phoneExists) return res.status(409).json({ message: 'That phone number is already used by another account.' });

        user.userName = nextName;
        user.email = nextEmail;
        user.phone = nextPhone;

        await user.save();

        res.json({
            message: 'Profile updated successfully',
            user: {
                id: user._id,
                name: user.userName,
                email: user.email,
                phone: user.phone,
                role: user.role,
                profileImage: user.profileImage
            }
        });

    } catch (error) {
        res.status(500).json({ message: 'Server error: ' + error.message });
    }
};
