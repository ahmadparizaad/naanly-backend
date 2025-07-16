const express = require('express');
const router = express.Router();
const adminController = require('../controllers/adminController');
const { protectAdmin } = require('../middlewares/authMiddleware');

// Public routes
router.post('/login', adminController.login);

// Protected routes (admin only)
router.get('/profile', protectAdmin, adminController.getProfile);
router.post('/change-password', protectAdmin, adminController.changePassword);

module.exports = router;