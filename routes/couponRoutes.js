const express = require('express');
const { protectChefOrRestaurant } = require('../middlewares/authMiddleware');
const couponController = require('../controllers/couponController');

const router = express.Router();

router.post('/', protectChefOrRestaurant, couponController.createCoupon); // Chef or Restaurant can create coupons
router.get('/', protectChefOrRestaurant, couponController.getCoupons); // Chef or Restaurant can view their coupons
router.put('/:id', protectChefOrRestaurant, couponController.updateCoupon); // Chef or Restaurant can update their coupons
router.delete('/:id', protectChefOrRestaurant, couponController.deleteCoupon); // Chef or Restaurant can delete their coupons

module.exports = router;