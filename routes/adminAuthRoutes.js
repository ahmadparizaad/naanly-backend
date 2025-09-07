const express = require('express');
const router = express.Router();
const adminController = require('../controllers/adminController');
const { protectAdmin } = require('../middlewares/authMiddleware');

// Admin Signup (no auth required)
router.post('/signup', adminController.signup);

// Public routes
router.post('/login', adminController.login);


// Admin Logout (protected, but just a dummy for JWT)
router.post('/logout', protectAdmin, adminController.logout);

// Protected routes (admin only)
router.get('/profile', protectAdmin, adminController.getProfile);
router.post('/change-password', protectAdmin, adminController.changePassword);

module.exports = router;