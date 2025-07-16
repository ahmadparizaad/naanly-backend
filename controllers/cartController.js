const Cart = require('../models/cartModel');
const User = require('../models/userModel');
const { MenuItem } = require('../models/menuItemModel');
const Restaurant = require('../models/restaurantModel');
const Chef = require('../models/chefModel');
const Coupon = require('../models/couponModel'); // Import Coupon model

// Add item to cart
exports.addToCart = async (req, res) => {
  const userId = req.user.id;
  const { restaurantId, chefId, menuItemId, quantity, customizations = {} } = req.body;

  if ((!restaurantId && !chefId) || (restaurantId && chefId)) {
    return res.status(400).json({ 
      message: "Either restaurant ID or chef ID must be provided, but not both" 
    });
  }

  if (!menuItemId || !quantity) {
    return res.status(400).json({ 
      message: "Menu item ID and quantity are required" 
    });
  }

  try {
    // Check if menu item exists
    const menuItem = await MenuItem.findById(menuItemId);
    if (!menuItem) {
      return res.status(404).json({ message: "Menu item not found" });
    }

    // Calculate total price including base price and customizations
    let totalItemPrice = menuItem.price;
    
    // Add price for add-ons if any
    if (customizations.selectedAddOns && customizations.selectedAddOns.length > 0) {
      // Validate add-ons against menu item's available add-ons
      const validAddOns = [];
      
      for (const selectedAddOn of customizations.selectedAddOns) {
        const menuAddOn = menuItem.customizationOptions.addOns.find(
          addOn => addOn.name === selectedAddOn.name
        );
        
        if (menuAddOn) {
          // Use the price from the menu item's definition, not from the request
          validAddOns.push({
            name: menuAddOn.name,
            price: menuAddOn.price,
            isVeg: menuAddOn.isVeg
          });
          
          // Add the add-on price to the total
          totalItemPrice += menuAddOn.price;
        }
      }
      
      // Replace selected add-ons with validated ones
      customizations.selectedAddOns = validAddOns;
    }
    
    // Handle spice level price if applicable (future enhancement)
    // This would be implemented if spice levels had different prices

    // Check if source (restaurant or chef) exists and matches menu item
    let sourceExists = false;
    if (restaurantId) {
      const restaurant = await Restaurant.findById(restaurantId);
      if (!restaurant) {
        return res.status(404).json({ message: "Restaurant not found" });
      }
      if (menuItem.restaurantId?.toString() !== restaurantId) {
        return res.status(400).json({ message: "Menu item does not belong to this restaurant" });
      }
      sourceExists = true;
    } else {
      const chef = await Chef.findById(chefId);
      if (!chef) {
        return res.status(404).json({ message: "Chef not found" });
      }
      if (menuItem.chefId?.toString() !== chefId) {
        return res.status(400).json({ message: "Menu item does not belong to this chef" });
      }
      sourceExists = true;
    }

    if (!sourceExists) {
      return res.status(400).json({ message: "Invalid source for menu item" });
    }

    // Find existing cart for this restaurant/chef
    let cart = null;
    if (restaurantId) {
      cart = await Cart.findOne({ user: userId, restaurant: restaurantId });
    } else {
      cart = await Cart.findOne({ user: userId, chef: chefId });
    }
    
    // If no cart exists, create one
    if (!cart) {
      cart = new Cart({
        user: userId,
        restaurant: restaurantId || null,
        chef: chefId || null,
        items: []
      });

      // Add this cart to user's active carts
      await User.findByIdAndUpdate(userId, {
        $push: { activeCarts: cart._id }
      });
    }

    // Check if item with exact same customizations already exists in cart
    const existingItemIndex = cart.items.findIndex(item => {
      // Check if same menu item
      if (item.menuItem.toString() !== menuItemId) return false;
      
      // Check if customizations match
      const existingCustom = JSON.stringify(item.customizations || {});
      const newCustom = JSON.stringify(customizations);
      return existingCustom === newCustom;
    });

    if (existingItemIndex > -1) {
      // Update quantity if item with same customizations exists
      cart.items[existingItemIndex].quantity += parseInt(quantity);
    } else {
      // Add new item to cart
      cart.items.push({
        menuItem: menuItemId,
        quantity: parseInt(quantity),
        price: totalItemPrice, // Use calculated total item price
        customizations
      });
    }

    cart.updatedAt = Date.now();
    await cart.save();
    
    // Populate cart items with menu item details
    await cart.populate('items.menuItem');
    if (restaurantId) {
      await cart.populate('restaurant', 'name');
    } else {
      await cart.populate('chef', 'name');
    }

    res.status(200).json({ 
      message: "Item added to cart",
      cart
    });
  } catch (err) {
    console.error("Add to cart error:", err);
    res.status(500).json({ message: "Failed to add item to cart", error: err.message });
  }
};

// Remove item from cart
exports.removeFromCart = async (req, res) => {
  const userId = req.user.id;
  const { cartId, menuItemId } = req.body;

  if (!cartId || !menuItemId) {
    return res.status(400).json({ 
      message: "Cart ID and menu item ID are required" 
    });
  }

  try {
    const cart = await Cart.findOne({ 
      _id: cartId, 
      user: userId 
    });

    if (!cart) {
      return res.status(404).json({ message: "Cart not found" });
    }

    // Remove the item from the cart
    cart.items = cart.items.filter(
      item => item.menuItem.toString() !== menuItemId
    );

    // If cart is empty, delete it
    if (cart.items.length === 0) {
      await Cart.findByIdAndDelete(cartId);
      
      // Remove from user's active carts
      await User.findByIdAndUpdate(userId, {
        $pull: { activeCarts: cartId }
      });

      return res.status(200).json({ message: "Item removed and cart deleted" });
    } else {
      cart.updatedAt = Date.now();
      await cart.save();
      
      await cart.populate('items.menuItem');
      await cart.populate('restaurant', 'name');

      return res.status(200).json({ 
        message: "Item removed from cart",
        cart 
      });
    }
  } catch (err) {
    console.error("Remove from cart error:", err);
    res.status(500).json({ message: "Failed to remove item from cart" });
  }
};

// Get all user's carts
exports.getUserCarts = async (req, res) => {
  const userId = req.user.id;

  try {
    const user = await User.findById(userId).populate({
      path: 'activeCarts',
      populate: [
        { path: 'restaurant', select: 'name isVegOnly' },
        { path: 'items.menuItem', select: 'name price isVeg' }
      ]
    });

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    res.status(200).json({ 
      carts: user.activeCarts 
    });
  } catch (err) {
    console.error("Get carts error:", err);
    res.status(500).json({ message: "Failed to fetch carts" });
  }
};

// Get a single cart by ID
exports.getCartById = async (req, res) => {
  const userId = req.user.id;
  const { cartId } = req.params;

  try {
    // Find cart and populate necessary fields
    const cart = await Cart.findOne({ 
      _id: cartId, 
      user: userId 
    })
    .populate('items.menuItem', 'name price isVeg')
    .populate('restaurant', 'name')
    .populate('chef', 'kitchenName');
    
    if (!cart) {
      return res.status(404).json({ message: "Cart not found" });
    }

    // Format items with only requested fields
    const formattedItems = cart.items.map(item => {
      return {
        itemName: item.menuItem.name,
        // Get kitchen name from either restaurant or chef
        kitchenName: cart.restaurant ? cart.restaurant.name : 
                    (cart.chef ? cart.chef.kitchenName : "Unknown Kitchen"),
        quantity: item.quantity,
        price: item.price,
        customizations: item.customizations || {},
        isVeg: item.menuItem.isVeg
      }
    });

    // Calculate bill details
    const subtotal = cart.items.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    const deliveryFee = cart.deliveryFee || 40; // Default delivery fee
    const promoDiscount = cart.promoDiscount || 0;
    const tax = Math.round(subtotal * 0.05); // 5% tax
    const otherFees = cart.otherFees || 10; // Platform fee or packaging
    const total = subtotal + deliveryFee + tax + otherFees - promoDiscount;

    const response = {
      cartId: cart._id,
      items: formattedItems,
      billDetails: {
        subtotal,
        deliveryFee,
        promoCode: {
          applied: cart.promoCode ? true : false,
          code: cart.promoCode || null,
          discount: promoDiscount
        },
        tax,
        otherFees,
        total
      }
    };

    res.status(200).json(response);
  } catch (err) {
    console.error("Get cart error:", err);
    res.status(500).json({ message: "Failed to fetch cart" });
  }
};

// Update item quantity in cart
exports.updateCartItem = async (req, res) => {
  const userId = req.user.id;
  const { cartId, menuItemId, quantity, customizations } = req.body;

  if (!cartId || !menuItemId || (!quantity && !customizations)) {
    return res.status(400).json({ 
      message: "Cart ID, menu item ID, and either of qty and customizations are required" 
    });
  }

  try {
    const cart = await Cart.findOne({ _id: cartId, user: userId });
    
    if (!cart) {
      return res.status(404).json({ message: "Cart not found" });
    }

    // Find the item in the cart
    const itemIndex = cart.items.findIndex(
      item => item.menuItem.toString() === menuItemId
    );

    if (itemIndex === -1) {
      return res.status(404).json({ message: "Item not found in cart" });
    }

    // Get the menu item to calculate customization prices
    const menuItem = await MenuItem.findById(menuItemId);
    if (!menuItem) {
      return res.status(404).json({ message: "Menu item not found" });
    }

    // Calculate total price including base price and customizations
    let totalItemPrice = menuItem.price;
    
    // If customizations are being updated, validate and calculate price
    if (customizations) {
      // Add price for add-ons if any
      if (customizations.selectedAddOns && customizations.selectedAddOns.length > 0) {
        // Validate add-ons against menu item's available add-ons
        const validAddOns = [];
        
        for (const selectedAddOn of customizations.selectedAddOns) {
          const menuAddOn = menuItem.customizationOptions.addOns.find(
            addOn => addOn.name === selectedAddOn.name
          );
          
          if (menuAddOn) {
            // Use the price from the menu item's definition
            validAddOns.push({
              name: menuAddOn.name,
              price: menuAddOn.price,
              isVeg: menuAddOn.isVeg
            });
            
            // Add the add-on price to the total
            totalItemPrice += menuAddOn.price;
          }
        }
        
        // Replace selected add-ons with validated ones
        customizations.selectedAddOns = validAddOns;
      }
      
      // Update the item's customizations
      cart.items[itemIndex].customizations = customizations;
    }

    // Update quantity and price
    cart.items[itemIndex].quantity = parseInt(quantity);
    cart.items[itemIndex].price = totalItemPrice; // Use calculated total price

    cart.updatedAt = Date.now();
    await cart.save();

    await cart.populate('items.menuItem');
    await cart.populate('restaurant', 'name');
    if (cart.chef) {
      await cart.populate('chef', 'name');
    }

    res.status(200).json({ 
      message: "Cart item updated",
      cart 
    });
  } catch (err) {
    console.error("Update cart item error:", err);
    res.status(500).json({ message: "Failed to update cart item", error: err.message });
  }
};

// Clear cart
exports.clearCart = async (req, res) => {
  const userId = req.user.id;
  const { cartId } = req.params;

  try {
    // Delete the cart
    await Cart.findOneAndDelete({ _id: cartId, user: userId });
    
    // Remove from user's active carts
    await User.findByIdAndUpdate(userId, {
      $pull: { activeCarts: cartId }
    });

    res.status(200).json({ message: "Cart cleared successfully" });
  } catch (err) {
    console.error("Clear cart error:", err);
    res.status(500).json({ message: "Failed to clear cart" });
  }
};

// Apply coupon to cart
exports.applyCoupon = async (req, res) => {
  const userId = req.user.id;
  const { cartId, couponCode } = req.body;

  if (!cartId || !couponCode) {
    return res.status(400).json({ 
      message: "Cart ID and coupon code are required" 
    });
  }

  try {
    // Find the user's cart
    const cart = await Cart.findOne({ _id: cartId, user: userId });
    if (!cart) {
      return res.status(404).json({ message: "Cart not found" });
    }

    // Validate coupon code using the Coupon model
    const coupon = await Coupon.findOne({ code: couponCode, isActive: true });
    if (!coupon || new Date() < coupon.validFrom || new Date() > coupon.validUntil) {
      return res.status(400).json({ message: "Invalid or expired coupon code" });
    }

    // Calculate discount based on coupon type
    let discountAmount = 0;
    const subtotal = cart.items.reduce((sum, item) => sum + (item.price * item.quantity), 0);

    if (coupon.type === 'PERCENTAGE') {
      discountAmount = (subtotal * coupon.discount) / 100;
    } else if (coupon.type === 'FIXED') {
      discountAmount = coupon.discount;
    }

    // Apply coupon to cart
    cart.appliedCoupon = {
      code: coupon.code,
      discount: discountAmount,
      type: coupon.type
    };

    cart.promoDiscount = discountAmount; // Update promo discount field
    cart.updatedAt = Date.now();
    await cart.save();

    // Return updated cart with calculated totals
    const deliveryFee = cart.deliveryFee || 40; // Default delivery fee
    const tax = Math.round(subtotal * 0.05); // 5% tax
    const otherFees = cart.otherFees || 10; // Platform fee or packaging
    const total = subtotal + deliveryFee + tax + otherFees - discountAmount;

    res.status(200).json({
      message: "Coupon applied successfully",
      cart: {
        _id: cart._id,
        subtotal,
        discountAmount,
        totalPrice: total,
        appliedCoupon: cart.appliedCoupon
      }
    });
  } catch (err) {
    console.error("Apply coupon error:", err);
    res.status(500).json({ message: "Failed to apply coupon", error: err.message });
  }
};

// Remove coupon from cart
exports.removeCoupon = async (req, res) => {
  const userId = req.user.id;
  const { cartId } = req.body;

  try {
    const cart = await Cart.findOne({ _id: cartId, user: userId });
    if (!cart) {
      return res.status(404).json({ message: "Cart not found" });
    }

    // Remove the coupon
    cart.appliedCoupon = undefined;
    cart.updatedAt = Date.now();
    await cart.save();

    res.status(200).json({
      message: "Coupon removed successfully",
      cart: {
        _id: cart._id,
        subtotal: cart.subtotal,
        totalPrice: cart.totalPrice
      }
    });
  } catch (err) {
    console.error("Remove coupon error:", err);
    res.status(500).json({ message: "Failed to remove coupon", error: err.message });
  }
};

// Update delivery address
exports.updateDeliveryAddress = async (req, res) => {
  const userId = req.user.id;
  const { cartId, addressId } = req.body;

  try {
    const cart = await Cart.findOne({ _id: cartId, user: userId });
    if (!cart) {
      return res.status(404).json({ message: "Cart not found" });
    }

    // Set the delivery address
    cart.deliveryAddress = addressId;
    cart.updatedAt = Date.now();
    await cart.save();
    
    await cart.populate('deliveryAddress');

    res.status(200).json({
      message: "Delivery address updated",
      deliveryAddress: cart.deliveryAddress
    });
  } catch (err) {
    console.error("Update delivery address error:", err);
    res.status(500).json({ message: "Failed to update delivery address", error: err.message });
  }
};

// Update delivery time
exports.updateDeliveryTime = async (req, res) => {
  const userId = req.user.id;
  const { cartId, deliveryTime, scheduledTime } = req.body;

  try {
    const cart = await Cart.findOne({ _id: cartId, user: userId });
    if (!cart) {
      return res.status(404).json({ message: "Cart not found" });
    }

    // Validate delivery time option
    if (deliveryTime !== 'Standard' && deliveryTime !== 'Schedule') {
      return res.status(400).json({ message: "Invalid delivery time option" });
    }

    // If scheduled, validate the scheduled time
    if (deliveryTime === 'Schedule' && !scheduledTime) {
      return res.status(400).json({ message: "Scheduled time is required" });
    }

    // Update cart with delivery time options
    cart.deliveryTime = deliveryTime;
    cart.scheduledTime = deliveryTime === 'Schedule' ? new Date(scheduledTime) : undefined;
    cart.updatedAt = Date.now();
    await cart.save();

    res.status(200).json({
      message: "Delivery time updated",
      deliveryTime: cart.deliveryTime,
      scheduledTime: cart.scheduledTime
    });
  } catch (err) {
    console.error("Update delivery time error:", err);
    res.status(500).json({ message: "Failed to update delivery time", error: err.message });
  }
};

// Update tip amount
exports.updateTip = async (req, res) => {
  const userId = req.user.id;
  const { cartId, tip } = req.body;

  if (isNaN(tip)) {
    return res.status(400).json({ message: "Tip must be a valid number" });
  }

  try {
    const cart = await Cart.findOne({ _id: cartId, user: userId });
    if (!cart) {
      return res.status(404).json({ message: "Cart not found" });
    }

    // Update tip amount
    cart.tip = Math.max(0, parseFloat(tip)); // Ensure tip is not negative
    cart.updatedAt = Date.now();
    await cart.save();

    res.status(200).json({
      message: "Tip updated",
      tip: cart.tip,
      totalPrice: cart.totalPrice
    });
  } catch (err) {
    console.error("Update tip error:", err);
    res.status(500).json({ message: "Failed to update tip", error: err.message });
  }
};

// Apply points redemption
exports.redeemPoints = async (req, res) => {
  const userId = req.user.id;
  const { cartId, usePoints, points } = req.body;

  try {
    const cart = await Cart.findOne({ _id: cartId, user: userId });
    if (!cart) {
      return res.status(404).json({ message: "Cart not found" });
    }
    
    // Get user's available points
    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }
    
    const availablePoints = user.rewardPoints || 0;
    
    if (usePoints) {
      // Validate points to redeem
      const pointsToRedeem = points || availablePoints;
      
      if (pointsToRedeem > availablePoints) {
        return res.status(400).json({ 
          message: "Cannot redeem more points than available",
          availablePoints
        });
      }
      
      // Calculate value of points (1 point = ₹0.10)
      const pointsValue = pointsToRedeem * 0.1;
      
      // Apply points to cart
      cart.redeemPoints = {
        used: true,
        points: pointsToRedeem,
        value: pointsValue
      };
    } else {
      // Remove points redemption
      cart.redeemPoints = {
        used: false,
        points: 0,
        value: 0
      };
    }
    
    cart.updatedAt = Date.now();
    await cart.save();
    
    res.status(200).json({
      message: usePoints ? "Points redeemed successfully" : "Points redemption removed",
      redeemPoints: cart.redeemPoints,
      totalPrice: cart.totalPrice
    });
  } catch (err) {
    console.error("Redeem points error:", err);
    res.status(500).json({ message: "Failed to update points redemption", error: err.message });
  }
};

// Update delivery instructions
exports.updateDeliveryInstructions = async (req, res) => {
  const userId = req.user.id;
  const { cartId, instructions } = req.body;

  try {
    const cart = await Cart.findOne({ _id: cartId, user: userId });
    if (!cart) {
      return res.status(404).json({ message: "Cart not found" });
    }

    // Update delivery instructions
    cart.deliveryInstructions = instructions;
    cart.updatedAt = Date.now();
    await cart.save();

    res.status(200).json({
      message: "Delivery instructions updated",
      deliveryInstructions: cart.deliveryInstructions
    });
  } catch (err) {
    console.error("Update delivery instructions error:", err);
    res.status(500).json({ 
      message: "Failed to update delivery instructions", 
      error: err.message 
    });
  }
};