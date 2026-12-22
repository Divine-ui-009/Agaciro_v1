const express = require('express');
const router = express.Router();

const { 
    registerUser, loginUser, updateProfileImage, updateProfile, removeProfileImage,
    listUsers, updateUserRole, inviteStockManager, acceptStaffInvite, requestPasswordReset, resetPassword
} = require('../controllers/userController');

const uploadUserImage = require('../middleware/uploadUserImage');
const { protect, requireSuperAdmin } = require('../middleware/authMiddleware');
const { authRateLimit, registrationRateLimit, passwordResetRateLimit } = require('../middleware/rateLimit');
const processImage = require('../middleware/imageProcessor');

router.post('/register', registrationRateLimit, registerUser);
router.post('/login', authRateLimit, loginUser);
router.post('/password-reset/request', passwordResetRateLimit, requestPasswordReset);
router.post('/password-reset/confirm', passwordResetRateLimit, resetPassword);
router.post('/logout', (req, res) => {
    res.clearCookie('agaciro_session', { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax', path: '/' });
    res.json({ message: 'Signed out' });
});
router.post('/accept-staff-invite', acceptStaffInvite);
router.get('/session', protect, (req, res) => {
    res.set('Cache-Control', 'no-store');
    res.json({ user: {
        id: req.user._id, name: req.user.userName, email: req.user.email,
        phone: req.user.phone, role: req.user.role, isSuperAdmin: req.user.isSuperAdmin,
        staffStatus: req.user.staffStatus, profileImage: req.user.profileImage
    }, expiresAt: req.authExpiresAt });
});
router.get('/users', protect, requireSuperAdmin, listUsers);
router.post('/users/invite-stock-manager', protect, requireSuperAdmin, inviteStockManager);
router.put('/users/:id/role', protect, requireSuperAdmin, updateUserRole);

router.put('/profile', protect, updateProfile);
router.put('/profile-image', protect, uploadUserImage.single('profileImage'), processImage, updateProfileImage);
router.delete('/profile-image', protect, removeProfileImage);

module.exports = router;
