const jwt = require('jsonwebtoken');
const User = require('../models/User');

exports.protect = async (req, res, next) => {
    const cookie = req.headers.cookie?.split(';').map(part => part.trim()).find(part => part.startsWith('agaciro_session='));
    const token = cookie ? cookie.slice('agaciro_session='.length) : null;
    if (!token) return res.status(401).json({ message: 'Please sign in to continue.' });
    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET, { maxAge: '6h' });
        req.user = await User.findById(decoded.id).select('-password');
        if (!req.user) return res.status(401).json({ message: 'User not found.' });
        if ((decoded.sessionVersion || 0) !== (req.user.sessionVersion || 0)) {
            return res.status(401).json({ message: 'Session has ended. Please sign in again.' });
        }
        req.authExpiresAt = decoded.exp * 1000;
        next();
    } catch {
        res.clearCookie('agaciro_session', {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
            path: '/',
        });
        res.status(401).json({ message: 'Your session has expired. Please sign in again.' });
    }
}

exports.requireSuperAdmin = (req, res, next) => {
    if (req.user?.role !== 'admin' || !req.user?.isSuperAdmin) {
        return res.status(403).json({ message: 'Only the super admin can manage user roles' });
    }
    next();
};
