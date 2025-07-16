const mongoose = require('mongoose');

const cartItemSchema = new mongoose.Schema({
  menuItem: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'MenuItem',
    required: true
  },
  quantity: {
    type: Number,
    required: true,
    min: 1
  },
  price: {
    type: Number,
    required: true
  },
  customizations: {
    spiceLevel: {
      type: String,
      enum: ["Classic", "Spicy"],
      default: "Classic"
    },
    addOns: [{
      name: String,
      price: Number,
      isVeg: Boolean,
      quantity: {
        type: Number,
        default: 1
      }
    }],
    needsCutlery: {
      type: Boolean,
      default: false
    },
    specialInstructions: String
  }
});

// Add method to calculate item total with add-ons
cartItemSchema.methods.calculateItemTotal = function() {
  let total = this.price * this.quantity;
  
  if (this.customizations && this.customizations.addOns && this.customizations.addOns.length > 0) {
    const addonTotal = this.customizations.addOns.reduce((sum, addon) => 
      sum + (addon.price * (addon.quantity || 1)), 0);
    total += addonTotal * this.quantity;
  }
  
  return total;
};

const cartSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  restaurant: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Restaurant'
  },
  chef: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Chef'
  },
  items: [cartItemSchema],
  deliveryAddress: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Address'
  },
  deliveryTime: {
    type: String,
    enum: ['Standard', 'Schedule'],
    default: 'Standard'
  },
  scheduledTime: Date,
  deliveryInstructions: String,
  appliedCoupon: {
    code: String,
    discount: Number,
    type: {
      type: String,
      enum: ['PERCENTAGE', 'FIXED']
    }
  },
  tip: {
    type: Number,
    default: 0
  },
  deliveryFee: {
    type: Number,
    default: 0
  },
  taxes: {
    type: Number,
    default: 0
  },
  packagingFee: {
    type: Number,
    default: 0
  },
  redeemPoints: {
    used: {
      type: Boolean,
      default: false
    },
    points: {
      type: Number,
      default: 0
    },
    value: {
      type: Number,
      default: 0
    }
  },
  createdAt: {
    type: Date,
    default: Date.now,
    expires: '7d' // Cart expires after 7 days of inactivity
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
});

// Validator to ensure either restaurant or chef is provided, but not both
cartSchema.pre('validate', function(next) {
  if ((this.restaurant && this.chef) || (!this.restaurant && !this.chef)) {
    next(new Error('Cart must have either a restaurant or chef, but not both'));
  } else {
    next();
  }
});

// Virtual for calculating the subtotal (just items)
cartSchema.virtual('subtotal').get(function() {
  return this.items.reduce((total, item) => {
    return total + item.calculateItemTotal();
  }, 0);
});

// Virtual for calculating the total price with all components
cartSchema.virtual('totalPrice').get(function() {
  let total = this.subtotal;
  
  // Add delivery fee, taxes, and packaging
  total += this.deliveryFee + this.taxes + this.packagingFee;
  
  // Apply coupon discount if present
  if (this.appliedCoupon) {
    if (this.appliedCoupon.type === 'PERCENTAGE') {
      const discount = total * (this.appliedCoupon.discount / 100);
      total -= discount;
    } else if (this.appliedCoupon.type === 'FIXED') {
      total -= this.appliedCoupon.discount;
    }
  }
  
  // Apply points redemption discount
  if (this.redeemPoints && this.redeemPoints.used) {
    total -= this.redeemPoints.value;
  }
  
  // Add tip
  total += this.tip || 0;
  
  return Math.max(total, 0); // Ensure total is not negative
});

// Virtual for discount amount
cartSchema.virtual('discountAmount').get(function() {
  let discount = 0;
  
  if (this.appliedCoupon) {
    if (this.appliedCoupon.type === 'PERCENTAGE') {
      discount += this.subtotal * (this.appliedCoupon.discount / 100);
    } else if (this.appliedCoupon.type === 'FIXED') {
      discount += this.appliedCoupon.discount;
    }
  }
  
  if (this.redeemPoints && this.redeemPoints.used) {
    discount += this.redeemPoints.value;
  }
  
  return discount;
});

// Set to use virtuals when converting to JSON
cartSchema.set('toJSON', { virtuals: true });
cartSchema.set('toObject', { virtuals: true });

const Cart = mongoose.model('Cart', cartSchema);
module.exports = Cart;