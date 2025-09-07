const jwt = require('jsonwebtoken');
const User = require('../models/userModel');
const Chef = require('../models/chefModel');
// Chef-specific protect middleware
exports.protectChef = async (req, res, next) => {
  try {
    let token;
    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
      token = req.headers.authorization.split(' ')[1];
    }
    if (!token) {
      return res.status(401).json({ message: "Not authorized, no token" });
    }
    try {
      // Verify token
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      // Get chef from token
      const chef = await Chef.findById(decoded.id);
      if (!chef) {
        return res.status(401).json({ message: "Chef not found" });
      }
      req.user = chef;
      req.user.role = 'chef';
      next();
    } catch (err) {
      console.error("JWT verification error (chef):", err);
      return res.status(401).json({ message: "Not authorized, token failed" });
    }
  } catch (err) {
    console.error("Auth middleware error (chef):", err);
    res.status(500).json({ message: "Server error in chef authentication" });
  }
};

// Update the protect middleware to include role
exports.protect = async (req, res, next) => {
  try {
    let token;

    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
      token = req.headers.authorization.split(' ')[1];
    }

    if (!token) {
      return res.status(401).json({ message: "Not authorized, no token" });
    }

    try {
      // Verify token
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      
      // Get user from token
      const user = await User.findById(decoded.id).select('-password');

      if (!user) {
        return res.status(401).json({ message: "User not found" });
      }

      // Add user and role info to request
      req.user = user;
      req.user.role = user.role;  // Explicitly include role
      next();
    } catch (err) {
      console.error("JWT verification error:", err);
      return res.status(401).json({ message: "Not authorized, token failed" });
    }
  } catch (err) {
    console.error("Auth middleware error:", err);
    res.status(500).json({ message: "Server error in authentication" });
  }
};

// Admin protection middleware
exports.protectAdmin = async (req, res, next) => {
  try {
    // First use the regular protect middleware
    await exports.protect(req, res, async () => {
      // Check if the user is an admin
      if (req.user && req.user.role === 'admin') {
        next();
      } else {
        res.status(403).json({ message: "Access denied. Admin privileges required." });
      }
    });
  } catch (err) {
    console.error("Admin protection error:", err);
    res.status(500).json({ message: "Server error in admin authentication" });
  }
};

// Restaurant owner protection middleware
exports.protectRestaurant = async (req, res, next) => {
  try {
    // First use the regular protect middleware
    await exports.protect(req, res, async () => {
      // Check if the user is a restaurant owner
      if (req.user && req.user.role === 'restaurant') {
        next();
      } else {
        res.status(403).json({ message: "Access denied. Restaurant owner privileges required." });
      }
    });
  } catch (err) {
    console.error("Restaurant protection error:", err);
    res.status(500).json({ message: "Server error in restaurant authentication" });
  }
};

// Chef protection middleware
exports.protectChef = async (req, res, next) => {
  try {
    // First use the regular protect middleware
    await exports.protect(req, res, async () => {
      // Check if the user is a chef
      if (req.user && req.user.role === 'chef') {
        next();
      } else {
        res.status(403).json({ message: "Access denied. Chef privileges required." });
      }
    });
  } catch (err) {
    console.error("Chef protection error:", err);
    res.status(500).json({ message: "Server error in chef authentication" });
  }
};

// Combined middleware for admin and restaurant owners
exports.protectAdminOrRestaurant = async (req, res, next) => {
  try {
    // First use the regular protect middleware
    await exports.protect(req, res, async () => {
      // Check if the user is an admin or restaurant owner
      if (req.user && (req.user.role === 'admin' || req.user.role === 'restaurant')) {
        next();
      } else {
        res.status(403).json({ message: "Access denied. Admin or Restaurant privileges required." });
      }
    });
  } catch (err) {
    console.error("Admin/Restaurant protection error:", err);
    res.status(500).json({ message: "Server error in admin/restaurant authentication" });
  }
};

// Combined middleware for chef and restaurant owners
exports.protectChefOrRestaurant = async (req, res, next) => {
  try {
    await exports.protect(req, res, async () => {
      if (req.user && (req.user.role === 'chef' || req.user.role === 'restaurant')) {
        next();
      } else {
        res.status(403).json({ message: 'Access denied. Chef or Restaurant privileges required.' });
      }
    });
  } catch (err) {
    console.error('Chef or Restaurant protection error:', err);
    res.status(500).json({ message: 'Server error in authentication' });
  }
};

// Vendor authorization middleware (for restaurant and chef users)
exports.authorizeVendor = async (req, res, next) => {
  try {
    if (req.user && (req.user.role === 'chef' || req.user.role === 'restaurant' || req.user.role === 'admin')) {
      next();
    } else {
      res.status(403).json({ message: 'Access denied. Vendor privileges required.' });
    }
  } catch (err) {
    console.error('Vendor authorization error:', err);
    res.status(500).json({ message: 'Server error in authorization' });
  }
};
