const { postReview, getReviews } = require('../controllers/userController');
const express = require('express');
const { protect } = require('../middlewares/authMiddleware');
const { 
  sendOtp,
  verifyOtp,
  verifyFirebaseToken,
  updateProfile,
  editProfile,
  getProfile,
  getUserPreferences,
  addAddress, 
  getAddresses,
  getDefaultAddress,
  setDefaultAddress,
  editAddress,
  deleteAddress,
  getNanoPoints,
  addBonusNanoPoints,
  updateNotificationPreferences,
  getNotificationPreferences
} = require('../controllers/userController');

const router = express.Router();

// Auth routes - Updated for Firebase
router.post('/send-otp', sendOtp);
router.post('/verify-otp', verifyOtp);
router.post('/verify-firebase-token', verifyFirebaseToken);

// Review routes
router.post('/reviews', protect, postReview);
router.get('/reviews', getReviews);

// Profile routes
router.get('/profile', protect, getProfile);
router.put('/update-profile', protect, updateProfile);
router.post('/edit-profile', protect, editProfile);
router.get('/preferences', protect, getUserPreferences);

// Address routes
router.post('/add-address', protect, addAddress);
router.get('/addresses', protect, getAddresses);
router.get('/default-address', protect, getDefaultAddress); // New route
router.put('/set-default-address/:addressId', protect, setDefaultAddress); // New route
router.put('/edit-address/:addressId', protect, editAddress);
router.delete('/delete-address/:addressId', protect, deleteAddress);

// Nano points routes
router.get('/nano-points', protect, getNanoPoints);

// Admin routes
router.post('/add-bonus-points', protect, addBonusNanoPoints);

// New routes for notification preferences
router.put('/notification-preferences', protect, updateNotificationPreferences);
router.get('/notification-preferences', protect, getNotificationPreferences);

module.exports = router;