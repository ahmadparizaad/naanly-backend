// filepath: d:\varlyq\naanly-backend\naanly-backend\routes\categoryRoutes.js
const express = require('express');
const router = express.Router();
const { protect, authorizeVendor } = require('../middlewares/authMiddleware');
const categoryController = require('../controllers/categoryController');

// Public routes for viewing categories
router.get('/restaurant/:sourceId', categoryController.getCategories);
router.get('/chef/:sourceId', categoryController.getCategories);

// Protected routes for vendor operations
router.post('/', protect, authorizeVendor, categoryController.createCategory);
router.put('/:id', protect, authorizeVendor, categoryController.updateCategory);
router.delete('/:id', protect, authorizeVendor, categoryController.deleteCategory);

module.exports = router;