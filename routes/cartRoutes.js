const express = require('express');
const { protect } = require('../middlewares/authMiddleware');
const {
  addToCart,
  removeFromCart,
  getUserCarts,
  getCartById,
  updateCartItem,
  clearCart,
  applyCoupon,
  removeCoupon,
  updateDeliveryAddress,
  updateDeliveryTime,
  updateTip,
  redeemPoints,
  updateDeliveryInstructions
} = require('../controllers/cartController');

const router = express.Router();

// All routes require authentication
router.use(protect);

// Cart routes
router.post('/add', addToCart);
router.delete('/remove', removeFromCart);
router.get('/', getUserCarts);
router.get('/:cartId', getCartById);
router.put('/update', updateCartItem);
router.delete('/clear/:cartId', clearCart);

// New routes based on Figma design
router.post('/coupon/apply', applyCoupon);
router.delete('/coupon/remove', removeCoupon);
router.put('/address', updateDeliveryAddress);
router.put('/delivery-time', updateDeliveryTime);
router.put('/tip', updateTip);
router.put('/redeem-points', redeemPoints);
router.put('/instructions', updateDeliveryInstructions);

module.exports = router;