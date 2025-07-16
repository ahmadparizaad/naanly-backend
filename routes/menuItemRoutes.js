const express = require('express');
const router = express.Router();
const { protect, authorizeVendor } = require('../middlewares/authMiddleware');
const menuItemController = require('../controllers/menuItemController');
const uploadMenuItemPhoto = require('../middlewares/uploadMenuItemPhoto');

// Public routes
router.get('/restaurant/:sourceId', menuItemController.getMenuItemsBySource);
router.get('/chef/:sourceId', menuItemController.getMenuItemsBySource);
router.get('/:id', menuItemController.getMenuItemById);
router.get('/:id/similar', menuItemController.getSimilarMenuItems);

// Protected routes for users
router.post('/rate', protect, menuItemController.rateMenuItem);

// Protected routes for vendors
router.post('/', protect, authorizeVendor, menuItemController.createMenuItem);
router.put('/:id', protect, authorizeVendor, menuItemController.updateMenuItem);
router.delete('/:id', protect, authorizeVendor, menuItemController.deleteMenuItem);
router.post('/:id/photos', protect, authorizeVendor, uploadMenuItemPhoto.array('photos', 5), menuItemController.uploadMenuItemPhotos);
router.put('/:id/description', protect, authorizeVendor, menuItemController.updateDescription);
router.get('/:id/description/preview', protect, authorizeVendor, menuItemController.previewDescription);

module.exports = router;