const express = require('express');
const router = express.Router();
const { protectAdmin } = require('../middlewares/authMiddleware');
const adminController = require('../controllers/adminController');

// --- Category Management (Admin Categories Tab) ---
// List all categories
router.get('/categories', protectAdmin, adminController.getCategories);

// Export users (CSV/Excel) - must be above /users/:userId
router.get('/users-export', protectAdmin, adminController.exportUsers);

// Review moderation routes
router.get('/reviews', protectAdmin, adminController.getReviews);
router.post('/reviews/:reviewId/approve', protectAdmin, adminController.approveReview);
router.post('/reviews/:reviewId/reject', protectAdmin, adminController.rejectReview);
// Recent Reviews
router.get('/recent-reviews', protectAdmin, adminController.getRecentReviews);

// --- Menu Item Management (Admin Menu Items Tab) ---
// List menu items with optional search, filter, pagination
router.get('/menu-items', protectAdmin, adminController.getMenuItems);

// Get single menu item details
router.get('/menu-items/:menuItemId', protectAdmin, adminController.getMenuItemById);

// Add menu item (admin action)
router.post('/menu-items', protectAdmin, adminController.addMenuItem);

// Update menu item (admin action)
router.put('/menu-items/:menuItemId', protectAdmin, adminController.updateMenuItem);

// Delete menu item (admin action)
router.delete('/menu-items/:menuItemId', protectAdmin, adminController.deleteMenuItem);

// Export menu items (CSV/Excel)
router.get('/menu-items-export', protectAdmin, adminController.exportMenuItems);

// Dashboard Stats (chart and summary data)
router.get('/stats', protectAdmin, adminController.getStats);

// --- Complaint Management (Admin Complaints Tab) ---
// List complaints with optional search, filter, pagination
router.get('/complaints', protectAdmin, adminController.getComplaints);

// Add complaint (admin action)
router.post('/complaints', protectAdmin, adminController.addComplaint);

// Get single complaint details
router.get('/complaints/:complaintId', protectAdmin, adminController.getComplaintById);

// Update complaint (admin action)
router.put('/complaints/:complaintId', protectAdmin, adminController.updateComplaint);

// Delete complaint (admin action)
router.delete('/complaints/:complaintId', protectAdmin, adminController.deleteComplaint);

// Export complaints (CSV/Excel)
router.get('/complaints-export', protectAdmin, adminController.exportComplaints);

// Add chef (admin action)
router.post('/chefs', protectAdmin, adminController.addChef);

// Overview Metrics
router.get('/overview', protectAdmin, adminController.getOverviewMetrics);

// Dashboard Analytics (single API for all analytics data)
router.get('/dashboard-analytics', protectAdmin, adminController.getDashboardAnalytics);

// Export analytics data (CSV)
router.get('/analytics-export', protectAdmin, adminController.exportAnalytics);

// Recent Orders
router.get('/recent-orders', protectAdmin, adminController.getRecentOrders);

// List all orders sorted from newest to oldest
router.get('/all-orders', protectAdmin, adminController.getAllOrders);

// Get single order details
router.get('/orders/:orderId', protectAdmin, adminController.getOrderById);

// Chef Verifications
router.get('/chef-verifications', protectAdmin, adminController.getChefVerifications);
router.put('/chef-verifications/:chefId/approve', protectAdmin, adminController.approveChefVerification);
router.put('/chef-verifications/:chefId/reject', protectAdmin, adminController.rejectChefVerification);

// Reviews Pending Moderation
router.get('/reviews-pending', protectAdmin, adminController.getReviewsPendingModeration);
router.put('/reviews/:reviewId/approve', protectAdmin, adminController.approveReview);
router.put('/reviews/:reviewId/reject', protectAdmin, adminController.rejectReview);

// Update order status (admin action)
router.put('/orders/:orderId', protectAdmin, adminController.updateOrderStatus);

// Export orders (CSV/Excel)
router.get('/orders-export', protectAdmin, adminController.exportOrders);
// List only verified chefs
router.get('/chefs-verified', protectAdmin, adminController.getVerifiedChefs);

// List only pending verification chefs
router.get('/chefs-pending', protectAdmin, adminController.getPendingVerificationChefs);
// --- User Management (Admin Users Tab) ---


// List users with optional search, filter, pagination
router.get('/users', protectAdmin, adminController.getUsers);

// Add user (admin action)
router.post('/users', protectAdmin, adminController.addUser);

// Get single user details
router.get('/users/:userId', protectAdmin, adminController.getUserById);

// Update user (status, preferences, etc.)
router.put('/users/:userId', protectAdmin, adminController.updateUser);

// --- Chef Management (Admin Chefs Tab) ---
// List chefs with optional search, filter, pagination
router.get('/chefs', protectAdmin, adminController.getChefs);

// Get single chef details
router.get('/chefs/:chefId', protectAdmin, adminController.getChefById);

// Update chef (status, kitchen, etc.)
router.put('/chefs/:chefId', protectAdmin, adminController.updateChef);

// Export chefs (CSV/Excel)
router.get('/chefs-export', protectAdmin, adminController.exportChefs);

// Add chef (admin action)
router.post('/chefs', protectAdmin, adminController.addChef);

// Overview Metrics
router.get('/overview', protectAdmin, adminController.getOverviewMetrics);

// Recent Orders
router.get('/recent-orders', protectAdmin, adminController.getRecentOrders);

// Chef Verifications
router.get('/chef-verifications', protectAdmin, adminController.getChefVerifications);
router.put('/chef-verifications/:chefId/approve', protectAdmin, adminController.approveChefVerification);
router.put('/chef-verifications/:chefId/reject', protectAdmin, adminController.rejectChefVerification);

// Reviews Pending Moderation
router.get('/reviews-pending', protectAdmin, adminController.getReviewsPendingModeration);
router.put('/reviews/:reviewId/approve', protectAdmin, adminController.approveReview);
router.put('/reviews/:reviewId/reject', protectAdmin, adminController.rejectReview);
module.exports = router;
