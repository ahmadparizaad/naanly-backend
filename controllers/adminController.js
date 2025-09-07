// Get recent reviews (limit 10)
exports.getRecentReviews = async (req, res) => {
  try {
    const reviews = await require('../models/reviewModel')
      .find({ status: 'Approved' })
      .sort({ createdAt: -1 })
      .limit(10)
      .populate('reviewer', 'name email')
      .populate({
        path: 'target',
        select: 'name kitchenName',
        model: function(doc) { return doc.targetType; }
      });
    res.status(200).json({
      message: 'Recent reviews fetched successfully',
      success: true,
      reviews
    });
  } catch (err) {
    console.error('Get recent reviews error:', err);
    res.status(500).json({ message: 'Failed to fetch recent reviews', success: false });
  }
};
const ReviewModel = require('../models/reviewModel');
// Admin: List all reviews with filter/search/pagination
exports.getReviews = async (req, res) => {
  try {
    const { search = '', status, targetType, page = 1, limit = 10 } = req.query;
    const query = {};
    if (search) {
      query.$or = [
        { comment: { $regex: search, $options: 'i' } },
        { rating: Number(search) || undefined }
      ];
    }
    if (status) query.status = status;
    if (targetType) query.targetType = targetType;
    const skip = (parseInt(page) - 1) * parseInt(limit);
    const reviews = await ReviewModel.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit))
      .populate('reviewer', 'name email');
    const total = await ReviewModel.countDocuments(query);
    res.status(200).json({ reviews, total });
  } catch (err) {
    console.error('Admin get reviews error:', err);
    res.status(500).json({ message: 'Failed to fetch reviews' });
  }
};
// Admin: Approve a review
exports.approveReview = async (req, res) => {
  try {
    const review = await ReviewModel.findByIdAndUpdate(req.params.reviewId, { status: 'Approved' }, { new: true });
    if (!review) {
      return res.status(404).json({ message: 'Review not found' });
    }
    res.status(200).json({ message: 'Review approved', review });
  } catch (err) {
    console.error('Approve review error:', err);
    res.status(500).json({ message: 'Failed to approve review' });
  }
};
// Admin: Reject a review
exports.rejectReview = async (req, res) => {
  try {
    const review = await ReviewModel.findByIdAndUpdate(req.params.reviewId, { status: 'Rejected' }, { new: true });
    if (!review) {
      return res.status(404).json({ message: 'Review not found' });
    }
    res.status(200).json({ message: 'Review rejected', review });
  } catch (err) {
    console.error('Reject review error:', err);
    res.status(500).json({ message: 'Failed to reject review' });
  }
};
// Export analytics data (CSV)
exports.exportAnalytics = async (req, res) => {
  try {
    // --- 1. User/Order/Revenue Trends (monthly, last 12 months) ---
    const now = new Date();
    const months = [];
    for (let i = 11; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      months.push({ year: d.getFullYear(), month: d.getMonth() });
    }
    const getMonthRange = (year, month) => {
      const start = new Date(year, month, 1);
      const end = new Date(year, month + 1, 1);
      return { start, end };
    };
    const userTrends = [];
    const orderTrends = [];
    const revenueTrends = [];
    for (const m of months) {
      const { start, end } = getMonthRange(m.year, m.month);
      userTrends.push(await User.countDocuments({ createdAt: { $gte: start, $lt: end } }));
      orderTrends.push(await Order.countDocuments({ createdAt: { $gte: start, $lt: end } }));
      const revenue = await Order.aggregate([
        { $match: { createdAt: { $gte: start, $lt: end }, paymentStatus: 'paid' } },
        { $group: { _id: null, total: { $sum: '$billing.totalAmount' } } }
      ]);
      revenueTrends.push(revenue[0]?.total || 0);
    }

    // --- 2. Orders by Category (bar chart) ---
    const ordersByCategoryAgg = await Order.aggregate([
      { $unwind: '$items' },
      { $lookup: {
          from: 'menuitems',
          localField: 'items.itemId',
          foreignField: '_id',
          as: 'menuItem'
        }
      },
      { $unwind: '$menuItem' },
      { $group: { _id: '$menuItem.category', count: { $sum: '$items.quantity' } } },
      { $sort: { count: -1 } }
    ]);
    const ordersByCategory = ordersByCategoryAgg.map(c => ({ category: c._id, count: c.count }));

    // Prepare CSV
    let csv = 'Month,User Signups,Orders,Revenue\n';
    for (let i = 0; i < months.length; i++) {
      const m = months[i];
      csv += `${m.year}-${String(m.month + 1).padStart(2, '0')},${userTrends[i]},${orderTrends[i]},${revenueTrends[i]}\n`;
    }

    csv += '\nOrders by Category\nCategory,Order Count\n';
    for (const c of ordersByCategory) {
      csv += `${c.category},${c.count}\n`;
    }

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename=analytics.csv');
    res.status(200).send(csv);
  } catch (err) {
    console.error('Export analytics error:', err);
    res.status(500).json({ message: 'Failed to export analytics' });
  }
};
// Admin Dashboard Analytics (single API for all analytics data)
exports.getDashboardAnalytics = async (req, res) => {
  try {
    // --- 1. User/Order/Revenue Trends (monthly, last 12 months) ---
    const now = new Date();
    const months = [];
    for (let i = 11; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      months.push({ year: d.getFullYear(), month: d.getMonth() });
    }
    const getMonthRange = (year, month) => {
      const start = new Date(year, month, 1);
      const end = new Date(year, month + 1, 1);
      return { start, end };
    };
    const userTrends = [];
    const orderTrends = [];
    const revenueTrends = [];
    for (const m of months) {
      const { start, end } = getMonthRange(m.year, m.month);
      userTrends.push(await User.countDocuments({ createdAt: { $gte: start, $lt: end } }));
      orderTrends.push(await Order.countDocuments({ createdAt: { $gte: start, $lt: end } }));
      const revenue = await Order.aggregate([
        { $match: { createdAt: { $gte: start, $lt: end }, paymentStatus: 'paid' } },
        { $group: { _id: null, total: { $sum: '$billing.totalAmount' } } }
      ]);
      revenueTrends.push(revenue[0]?.total || 0);
    }

    // --- 2. Orders by Category (bar chart) ---
    const ordersByCategoryAgg = await Order.aggregate([
      { $unwind: '$items' },
      { $lookup: {
          from: 'menuitems',
          localField: 'items.itemId',
          foreignField: '_id',
          as: 'menuItem'
        }
      },
      { $unwind: '$menuItem' },
      { $group: { _id: '$menuItem.category', count: { $sum: '$items.quantity' } } },
      { $sort: { count: -1 } }
    ]);
    const ordersByCategory = ordersByCategoryAgg.map(c => ({ category: c._id, count: c.count }));

    // --- 3. Order Status Distribution (pie chart) ---
    const statusList = ['placed', 'preparing', 'out-for-delivery', 'delivered', 'cancelled'];
    const orderStatusCounts = {};
    for (const status of statusList) {
      orderStatusCounts[status] = await Order.countDocuments({ status });
    }

    // --- 4. Average Order Value ---
    const avgOrderValueAgg = await Order.aggregate([
      { $match: { paymentStatus: 'paid' } },
      { $group: { _id: null, avg: { $avg: '$billing.totalAmount' } } }
    ]);
    const averageOrderValue = avgOrderValueAgg[0]?.avg || 0;

    // --- 5. Repeat Customer Rate ---
    const repeatUsersAgg = await Order.aggregate([
      { $group: { _id: '$userId', orderCount: { $sum: 1 } } },
      { $match: { orderCount: { $gt: 1 } } },
      { $count: 'repeatUsers' }
    ]);
    const totalUsers = await User.countDocuments();
    const repeatCustomerRate = totalUsers > 0 ? ((repeatUsersAgg[0]?.repeatUsers || 0) / totalUsers) * 100 : 0;

    // --- 6. Most Popular Menu Items (top 3 by order count) ---
    const popularItemsAgg = await Order.aggregate([
      { $unwind: '$items' },
      { $group: { _id: '$items.itemId', count: { $sum: '$items.quantity' } } },
      { $sort: { count: -1 } },
      { $limit: 3 },
      { $lookup: {
          from: 'menuitems',
          localField: '_id',
          foreignField: '_id',
          as: 'item'
        }
      },
      { $unwind: '$item' },
      { $project: { name: '$item.name', count: 1 } }
    ]);
    const mostPopularMenuItems = popularItemsAgg.map(i => ({ name: i.name, count: i.count }));

    // --- 7. Top Active Users (by order count) ---
    const topUsersAgg = await Order.aggregate([
      { $group: { _id: '$userId', orderCount: { $sum: 1 } } },
      { $sort: { orderCount: -1 } },
      { $limit: 3 },
      { $lookup: {
          from: 'users',
          localField: '_id',
          foreignField: '_id',
          as: 'user'
        }
      },
      { $unwind: '$user' },
      { $project: { name: '$user.name', orderCount: 1 } }
    ]);
    const topActiveUsers = topUsersAgg.map(u => ({ name: u.name, orderCount: u.orderCount }));

    // --- 8. Top Performing Chefs (by order count and avg rating) ---
    const topChefsAgg = await Order.aggregate([
      { $group: { _id: '$chefId', orderCount: { $sum: 1 } } },
      { $sort: { orderCount: -1 } },
      { $limit: 3 },
      { $lookup: {
          from: 'chefs',
          localField: '_id',
          foreignField: '_id',
          as: 'chef'
        }
      },
      { $unwind: '$chef' },
      { $project: { name: '$chef.name', orderCount: 1, rating: '$chef.rating' } }
    ]);
    const topPerformingChefs = topChefsAgg.map(c => ({ name: c.name, orderCount: c.orderCount, rating: c.rating }));

    // --- 9. Orders Today/Yesterday (for trend cards) ---
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(today.getDate() + 1);
    const yesterday = new Date(today);
    yesterday.setDate(today.getDate() - 1);
    const ordersToday = await Order.countDocuments({ createdAt: { $gte: today, $lt: tomorrow } });
    const ordersYesterday = await Order.countDocuments({ createdAt: { $gte: yesterday, $lt: today } });

    // --- 10. Open Issues (complaints) ---
    const openIssues = await Complaint.countDocuments({ status: { $in: ['Open', 'Pending', 'In Progress'] } });
    const openIssuesYesterday = await Complaint.countDocuments({
      status: { $in: ['Open', 'Pending', 'In Progress'] },
      createdAt: { $gte: yesterday, $lt: today }
    });

    res.status(200).json({
      trends: {
        months: months.map(m => `${m.year}-${String(m.month + 1).padStart(2, '0')}`),
        userSignups: userTrends,
        orders: orderTrends,
        revenue: revenueTrends
      },
      ordersByCategory,
      orderStatusDistribution: orderStatusCounts,
      averageOrderValue,
      repeatCustomerRate,
      mostPopularMenuItems,
      topActiveUsers,
      topPerformingChefs,
      ordersToday,
      ordersYesterday,
      openIssues,
      openIssuesYesterday
    });
  } catch (err) {
    console.error('Get dashboard analytics error:', err);
    res.status(500).json({ message: 'Failed to fetch dashboard analytics' });
  }
};
// Delete complaint (admin action)
exports.deleteComplaint = async (req, res) => {
  try {
    const id = req.params.complaintId;
    let complaint = null;
    // Try to delete by MongoDB _id if valid, else fallback to complaintId
    if (/^[a-fA-F0-9]{24}$/.test(id)) {
      complaint = await Complaint.findByIdAndDelete(id);
    }
    if (!complaint) {
      complaint = await Complaint.findOneAndDelete({ complaintId: id });
    }
    if (!complaint) {
      return res.status(404).json({ message: 'Complaint not found' });
    }
    res.status(200).json({ message: 'Complaint deleted', complaint });
  } catch (err) {
    console.error('Delete complaint error:', err);
    res.status(500).json({ message: 'Failed to delete complaint' });
  }
};
// List all orders sorted from newest to oldest
exports.getAllOrders = async (req, res) => {
  try {
    const orders = await Order.find().sort({ createdAt: -1 });
    res.status(200).json({
      message: 'All orders fetched successfully',
      success: true,
      orders
    });
  } catch (err) {
    console.error('Get all orders error:', err);
    res.status(500).json({ message: 'Failed to fetch all orders', success: false });
  }
};
// Admin Dashboard Stats (for chart and summary data)
exports.getStats = async (req, res) => {
  try {
    // Get total counts
    const [userCount, chefCount, orderCount, complaintCount] = await Promise.all([
      User.countDocuments(),
      Chef.countDocuments(),
      Order.countDocuments(),
      Complaint.countDocuments()
    ]);

    // Monthly stats for the last 12 months
    const now = new Date();
    const months = [];
    for (let i = 11; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      months.push({
        year: d.getFullYear(),
        month: d.getMonth()
      });
    }

    // Helper to get start/end of month
    const getMonthRange = (year, month) => {
      const start = new Date(year, month, 1);
      const end = new Date(year, month + 1, 1);
      return { start, end };
    };

    // Aggregate monthly data
    const userMonthly = [];
    const chefMonthly = [];
    const orderMonthly = [];
    const complaintMonthly = [];
    for (const m of months) {
      const { start, end } = getMonthRange(m.year, m.month);
      userMonthly.push(await User.countDocuments({ createdAt: { $gte: start, $lt: end } }));
      chefMonthly.push(await Chef.countDocuments({ createdAt: { $gte: start, $lt: end } }));
      orderMonthly.push(await Order.countDocuments({ createdAt: { $gte: start, $lt: end } }));
      complaintMonthly.push(await Complaint.countDocuments({ createdAt: { $gte: start, $lt: end } }));
    }

    res.status(200).json({
      totals: {
        users: userCount,
        chefs: chefCount,
        orders: orderCount,
        issues: complaintCount
      },
      trends: {
        months: months.map(m => `${m.year}-${String(m.month + 1).padStart(2, '0')}`),
        users: userMonthly,
        chefs: chefMonthly,
        orders: orderMonthly,
        issues: complaintMonthly
      }
    });
  } catch (err) {
    console.error('Get dashboard stats error:', err);
    res.status(500).json({ message: 'Failed to fetch dashboard stats' });
  }
};
// Admin Logout (JWT-based, stateless)
exports.logout = async (req, res) => {
  // For JWT, logout is handled on the client by deleting the token.
  // Optionally, you can implement token blacklisting here.
  res.status(200).json({ message: 'Logout successful' });
};
const Chef = require('../models/chefModel');
const Complaint = require('../models/complaintModel');
const MenuItem = require('../models/menuItemModel'); // Ensure this exports mongoose.model('MenuItem', ...)
const Order = require('../models/orderModel');
const User = require('../models/userModel');
const Category = require('../models/categoryModel');
// List all categories (admin action)
exports.getCategories = async (req, res) => {
  try {
    const categories = await Category.find().sort({ name: 1 });
    res.status(200).json({ categories });
  } catch (err) {
    console.error('Get categories error:', err);
    res.status(500).json({ message: 'Failed to fetch categories' });
  }
};
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const Review = require('../models/ratingModel');
// Admin Signup
exports.signup = async (req, res) => {
  try {
    const { name, email, phone, password } = req.body;
    if (!name || !email || !phone || !password) {
      return res.status(400).json({ message: 'Name, email, phone, and password are required' });
    }
    // Check if admin already exists
    const existing = await User.findOne({ email, role: 'admin' });
    if (existing) {
      return res.status(400).json({ message: 'Admin with this email already exists' });
    }
    const hash = await bcrypt.hash(password, 10);
    const admin = await User.create({
      name,
      email,
      phone,
      password: hash,
      role: 'admin',
      status: 'Active'
    });
    res.status(201).json({ message: 'Admin account created', user: { id: admin._id, name: admin.name, email: admin.email, phone: admin.phone, role: admin.role } });
  } catch (err) {
    console.error('Admin signup error:', err);
    res.status(500).json({ message: 'Failed to create admin', error: err.message });
  }
};

// Add chef (admin action)
exports.addChef = async (req, res) => {
  try {
    const { name, email, kitchenName, status } = req.body;
    if (!name || !email || !kitchenName) {
      return res.status(400).json({ message: 'Name, email, and kitchen name are required' });
    }
    const existing = await Chef.findOne({ email });
    if (existing) {
      return res.status(400).json({ message: 'Chef with this email already exists' });
    }
    const chef = await Chef.create({
      name,
      email,
      kitchenName,
      status: status || 'Pending',
    });
    res.status(201).json({ message: 'Chef created', chef });
  } catch (err) {
    console.error('Add chef error:', err);
    res.status(500).json({ message: 'Failed to add chef' });
  }
};

// --- Admin Complaint Management APIs ---

// List complaints with optional search, filter, pagination
exports.getComplaints = async (req, res) => {
  try {
    const { search = '', status, priority, category, page = 1, limit = 10 } = req.query;
    const query = {};
    if (search) {
      query.$or = [
        { subject: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
        { complaintId: { $regex: search, $options: 'i' } }
      ];
    }
    if (status) query.status = status;
    if (priority) query.priority = priority;
    if (category) query.category = category;
    const skip = (parseInt(page) - 1) * parseInt(limit);
    const complaints = await Complaint.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit))
      .populate('user', 'name email');
    const total = await Complaint.countDocuments(query);
    res.status(200).json({ complaints, total });
  } catch (err) {
    console.error('Get complaints error:', err);
    res.status(500).json({ message: 'Failed to fetch complaints' });
  }
};

// Get single complaint details
exports.getComplaintById = async (req, res) => {
  try {
    let complaint = null;
    const id = req.params.complaintId;
    // Try to find by MongoDB _id if valid, else fallback to complaintId
    if (/^[a-fA-F0-9]{24}$/.test(id)) {
      complaint = await Complaint.findById(id).populate('user', 'name email');
    }
    if (!complaint) {
      // Try to find by complaintId (CMP123456)
      complaint = await Complaint.findOne({ complaintId: id }).populate('user', 'name email');
    }
    if (!complaint) {
      return res.status(404).json({ message: 'Complaint not found' });
    }
    res.status(200).json(complaint);
  } catch (err) {
    console.error('Get complaint by id error:', err);
    res.status(500).json({ message: 'Failed to fetch complaint' });
  }
};

// Update complaint (admin action)
exports.updateComplaint = async (req, res) => {
  try {
    const update = req.body;
    const id = req.params.complaintId;
    let complaint = null;
    // Try to update by MongoDB _id if valid, else fallback to complaintId
    if (/^[a-fA-F0-9]{24}$/.test(id)) {
      complaint = await Complaint.findByIdAndUpdate(id, update, { new: true });
    }
    if (!complaint) {
      complaint = await Complaint.findOneAndUpdate({ complaintId: id }, update, { new: true });
    }
    if (!complaint) {
      return res.status(404).json({ message: 'Complaint not found' });
    }
    res.status(200).json({ message: 'Complaint updated', complaint });
  } catch (err) {
    console.error('Update complaint error:', err);
    res.status(500).json({ message: 'Failed to update complaint' });
  }
};

// Export complaints (CSV/Excel)
exports.exportComplaints = async (req, res) => {
  try {
    const complaints = await Complaint.find().populate('user', 'name email');
    const header = 'ComplaintID,User,Subject,Category,Status,Priority,Submitted\n';
    const rows = complaints.map(c => [
      c.complaintId,
      c.user?.name || '',
      c.subject,
      c.category || '',
      c.status || '',
      c.priority || '',
      c.createdAt ? c.createdAt.toISOString().split('T')[0] : ''
    ].join(','));
    const csv = header + rows.join('\n');
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename=complaints.csv');
    res.status(200).send(csv);
  } catch (err) {
    console.error('Export complaints error:', err);
    res.status(500).json({ message: 'Failed to export complaints' });
  }
};

// Add complaint (admin action)
exports.addComplaint = async (req, res) => {
  try {
    console.log('addComplaint called. Request body:', req.body);
    const { user, subject, category, status, priority, description } = req.body;
    if (!user || !subject || !category) {
      console.warn('Validation failed. Missing required fields:', { user, subject, category });
      return res.status(400).json({ message: 'User, subject, and category are required' });
    }
    const complaintData = {
      user,
      subject,
      category,
      status: status || 'Open',
      priority: priority || 'Medium',
      description
    };
    console.log('Creating Complaint with data:', complaintData);
    const complaint = await Complaint.create(complaintData);
    console.log('Complaint created successfully:', complaint);
    res.status(201).json({ message: 'Complaint created', complaint });
  } catch (err) {
    console.error('Add complaint error:', err);
    res.status(500).json({ message: 'Failed to add complaint', error: err.message });
  }
};

// --- Admin Menu Item Management APIs ---

// List menu items with optional search, filter, pagination
exports.getMenuItems = async (req, res) => {
  try {
    const { search = '', status, category, page = 1, limit = 10 } = req.query;
    const query = {};
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
        { itemId: { $regex: search, $options: 'i' } }
      ];
    }
    if (status) query.status = status;
    if (category) query.category = category;
    const skip = (parseInt(page) - 1) * parseInt(limit);
    const items = await MenuItem.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));
    const total = await MenuItem.countDocuments(query);
    res.status(200).json({ items, total });
  } catch (err) {
    console.error('Get menu items error:', err);
    res.status(500).json({ message: 'Failed to fetch menu items' });
  }
};

// Get single menu item details
exports.getMenuItemById = async (req, res) => {
  try {
    const item = await MenuItem.findById(req.params.menuItemId);
    if (!item) {
      return res.status(404).json({ message: 'Menu item not found' });
    }
    res.status(200).json(item);
  } catch (err) {
    console.error('Get menu item by id error:', err);
    res.status(500).json({ message: 'Failed to fetch menu item' });
  }
};

// Update menu item (admin action)
exports.updateMenuItem = async (req, res) => {
  try {
    const update = req.body;
    const item = await MenuItem.findByIdAndUpdate(req.params.menuItemId, update, { new: true });
    if (!item) {
      return res.status(404).json({ message: 'Menu item not found' });
    }
    res.status(200).json({ message: 'Menu item updated', item });
  } catch (err) {
    console.error('Update menu item error:', err);
    res.status(500).json({ message: 'Failed to update menu item' });
  }
};

// Export menu items (CSV/Excel)
exports.exportMenuItems = async (req, res) => {
  try {
    const items = await MenuItem.find();
    const header = 'ItemID,Name,Category,Price,Status,SpicyLevel,Rating\n';
    const rows = items.map(i => [
      i.itemId,
      i.name,
      i.category,
      i.price,
      i.status || '',
      i.spicyLevel || '',
      i.rating || ''
    ].join(','));
    const csv = header + rows.join('\n');
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename=menu_items.csv');
    res.status(200).send(csv);
  } catch (err) {
    console.error('Export menu items error:', err);
    res.status(500).json({ message: 'Failed to export menu items' });
  }
};

// Delete menu item (admin action)
exports.deleteMenuItem = async (req, res) => {
  try {
    const item = await MenuItem.findByIdAndDelete(req.params.menuItemId);
    if (!item) {
      return res.status(404).json({ message: 'Menu item not found' });
    }
    res.status(200).json({ message: 'Menu item deleted', item });
  } catch (err) {
    console.error('Delete menu item error:', err);
    res.status(500).json({ message: 'Failed to delete menu item' });
  }
};

// Add menu item (admin action)
exports.addMenuItem = async (req, res) => {
  try {
    console.log('addMenuItem called. Request body:', req.body);
    const { itemId, name, category, price, status, spicyLevel, rating, restaurantId, chefId } = req.body;
    if (!itemId || !name || !category || !price) {
      console.warn('Validation failed. Missing required fields:', { itemId, name, category, price });
      return res.status(400).json({ message: 'ItemID, name, category, and price are required' });
    }
    // Must have either restaurantId or chefId, but not both
    if ((restaurantId && chefId) || (!restaurantId && !chefId)) {
      console.warn('Validation failed. Must have either restaurantId or chefId, but not both.', { restaurantId, chefId });
      return res.status(400).json({ message: 'MenuItem must have either a restaurantId or chefId, but not both.' });
    }
    const existing = await MenuItem.findOne({ itemId });
    if (existing) {
      console.warn('Menu item with this ID already exists:', itemId);
      return res.status(400).json({ message: 'Menu item with this ID already exists' });
    }
    const itemData = {
      itemId,
      name,
      category,
      price,
      status: status || 'Available',
      spicyLevel,
      rating
    };
    if (restaurantId) itemData.restaurantId = restaurantId;
    if (chefId) itemData.chefId = chefId;
    console.log('Creating MenuItem with data:', itemData);
    const item = await MenuItem.create(itemData);
    console.log('Menu item created successfully:', item);
    res.status(201).json({ message: 'Menu item created', item });
  } catch (err) {
    console.error('Add menu item error:', err);
    res.status(500).json({ message: 'Failed to add menu item', error: err.message });
  }
};

// --- Admin Order Management APIs ---

// List orders with optional search, filter, pagination
exports.getOrders = async (req, res) => {
  try {
    const { search = '', status, paymentStatus, page = 1, limit = 10 } = req.query;
    const query = {};
    if (search) {
      query.$or = [
        { orderId: { $regex: search, $options: 'i' } },
        { 'user.name': { $regex: search, $options: 'i' } },
        { 'chef.name': { $regex: search, $options: 'i' } }
      ];
    }
    if (status) query.status = status;
    if (paymentStatus) query.paymentStatus = paymentStatus;
    const skip = (parseInt(page) - 1) * parseInt(limit);
    const orders = await Order.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit))
      .populate('user', 'name email')
      .populate('chef', 'name email');
    const total = await Order.countDocuments(query);
    res.status(200).json({ orders, total });
  } catch (err) {
    console.error('Get orders error:', err);
    res.status(500).json({ message: 'Failed to fetch orders' });
  }
};

// Get single order details
exports.getOrderById = async (req, res) => {
  try {
    const order = await Order.findById(req.params.orderId)
      .populate('user', 'name email phone')
      .populate('chef', 'name email kitchenName');
    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }
    res.status(200).json(order);
  } catch (err) {
    console.error('Get order by id error:', err);
    res.status(500).json({ message: 'Failed to fetch order' });
  }
};

// Update order status (admin action)
exports.updateOrderStatus = async (req, res) => {
  try {
    const { status, paymentStatus } = req.body;
    const update = {};
    if (status) update.status = status;
    if (paymentStatus) update.paymentStatus = paymentStatus;
    const order = await Order.findByIdAndUpdate(req.params.orderId, update, { new: true });
    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }
    res.status(200).json({ message: 'Order updated', order });
  } catch (err) {
    console.error('Update order status error:', err);
    res.status(500).json({ message: 'Failed to update order' });
  }
};

// Export orders (CSV/Excel)
exports.exportOrders = async (req, res) => {
  try {
    const orders = await Order.find()
      .populate('user', 'name email')
      .populate('chef', 'name email');
    const header = 'OrderID,User,Chef,Items,Total,Status,Ordered At,Delivery Address,Payment Method,Payment Status\n';
    const rows = orders.map(o => [
      o.orderId,
      o.user?.name || '',
      o.chef?.name || '',
      o.items ? o.items.map(i => `${i.name} x ${i.quantity}`).join(' | ') : '',
      o.total || 0,
      o.status || '',
      o.createdAt ? o.createdAt.toISOString() : '',
      o.deliveryAddress || '',
      o.paymentMethod || '',
      o.paymentStatus || ''
    ].join(','));
    const csv = header + rows.join('\n');
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename=orders.csv');
    res.status(200).send(csv);
  } catch (err) {
    console.error('Export orders error:', err);
    res.status(500).json({ message: 'Failed to export orders' });
  }
};
// List only verified chefs
exports.getVerifiedChefs = async (req, res) => {
  try {
    const { search = '', page = 1, limit = 10 } = req.query;
    const query = { 'verification.isVerified': true };
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { 'contactInfo.email': { $regex: search, $options: 'i' } },
        { kitchenName: { $regex: search, $options: 'i' } }
      ];
    }
    const skip = (parseInt(page) - 1) * parseInt(limit);
    const chefs = await Chef.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));
    const total = await Chef.countDocuments(query);
    res.status(200).json({ chefs, total });
  } catch (err) {
    console.error('Get verified chefs error:', err);
    res.status(500).json({ message: 'Failed to fetch verified chefs' });
  }
};
exports.getVerifiedChefs = async (req, res) => {
  try {
    const { search = '', page = 1, limit = 10 } = req.query;
    const query = { 'verification.isVerified': true };
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { 'contactInfo.email': { $regex: search, $options: 'i' } },
        { kitchenName: { $regex: search, $options: 'i' } }
      ];
    }
    const skip = (parseInt(page) - 1) * parseInt(limit);
    const chefs = await Chef.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));
    const total = await Chef.countDocuments(query);
    res.status(200).json({ chefs, total });
  } catch (err) {
    console.error('Get verified chefs error:', err);
    res.status(500).json({ message: 'Failed to fetch verified chefs' });
  }
};

// List only pending verification chefs
exports.getPendingVerificationChefs = async (req, res) => {
  try {
    const { search = '', page = 1, limit = 10 } = req.query;
    const query = { status: 'Pending' };
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { kitchenName: { $regex: search, $options: 'i' } }
      ];
    }
    const skip = (parseInt(page) - 1) * parseInt(limit);
    const chefs = await Chef.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));
    const total = await Chef.countDocuments(query);
    res.status(200).json({ chefs, total });
  } catch (err) {
    console.error('Get pending verification chefs error:', err);
    res.status(500).json({ message: 'Failed to fetch pending verification chefs' });
  }
};

// --- Admin Chef Management APIs ---

// List chefs with optional search, filter, pagination
exports.getChefs = async (req, res) => {
  try {
    const { search = '', status, page = 1, limit = 10 } = req.query;
    const query = {};
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { kitchenName: { $regex: search, $options: 'i' } }
      ];
    }
    if (status) query.status = status;
    const skip = (parseInt(page) - 1) * parseInt(limit);
    const chefs = await Chef.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));
    const total = await Chef.countDocuments(query);
    res.status(200).json({ chefs, total });
  } catch (err) {
    console.error('Get chefs error:', err);
    res.status(500).json({ message: 'Failed to fetch chefs' });
  }
};

// Get single chef details
exports.getChefById = async (req, res) => {
  try {
    const chef = await Chef.findById(req.params.chefId);
    if (!chef) {
      return res.status(404).json({ message: 'Chef not found' });
    }
    res.status(200).json(chef);
  } catch (err) {
    console.error('Get chef by id error:', err);
    res.status(500).json({ message: 'Failed to fetch chef' });
  }
};

// Update chef (admin action)
exports.updateChef = async (req, res) => {
  try {
    const update = req.body;
    const chef = await Chef.findByIdAndUpdate(req.params.chefId, update, { new: true });
    if (!chef) {
      return res.status(404).json({ message: 'Chef not found' });
    }
    res.status(200).json({ message: 'Chef updated', chef });
  } catch (err) {
    console.error('Update chef error:', err);
    res.status(500).json({ message: 'Failed to update chef' });
  }
};

// Export chefs (CSV/Excel)
exports.exportChefs = async (req, res) => {
  try {
    const chefs = await Chef.find();
    const header = 'Name,Email,Kitchen,Status,Joined On\n';
    const rows = chefs.map(c => [
      c.name,
      c.email,
      c.kitchenName,
      c.status || '',
      c.createdAt ? c.createdAt.toISOString().split('T')[0] : ''
    ].join(','));
    const csv = header + rows.join('\n');
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename=chefs.csv');
    res.status(200).send(csv);
  } catch (err) {
    console.error('Export chefs error:', err);
    res.status(500).json({ message: 'Failed to export chefs' });
  }
};
// --- Admin User Management APIs ---

// List users with optional search, filter, pagination
exports.getUsers = async (req, res) => {
  try {
    const { search = '', status, dietPreference, eatingPreference, page = 1, limit = 10 } = req.query;
    const query = {};
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { phone: { $regex: search, $options: 'i' } }
      ];
    }
    if (status) {
      query.status = status;
    }
    if (dietPreference) {
      query['dietPreference'] = dietPreference;
    }
    if (eatingPreference) {
      query['eatingPreference'] = eatingPreference;
    }
    const skip = (parseInt(page) - 1) * parseInt(limit);
    const users = await User.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));
    const total = await User.countDocuments(query);
    res.status(200).json({ users, total });
  } catch (err) {
    console.error('Get users error:', err);
    res.status(500).json({ message: 'Failed to fetch users' });
  }
};

// Get single user details
exports.getUserById = async (req, res) => {
  try {
    const user = await User.findById(req.params.userId).select('-password');
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    res.status(200).json(user);
  } catch (err) {
    console.error('Get user by id error:', err);
    res.status(500).json({ message: 'Failed to fetch user' });
  }
};

// Update user (status, preferences, etc.)
exports.updateUser = async (req, res) => {
  try {
    const { status, preferences, ...rest } = req.body;
    const update = { ...rest };
    if (status) update.status = status;
    if (preferences) update.preferences = preferences;
    const user = await User.findByIdAndUpdate(req.params.userId, update, { new: true }).select('-password');
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    res.status(200).json({ message: 'User updated', user });
  } catch (err) {
    console.error('Update user error:', err);
    res.status(500).json({ message: 'Failed to update user' });
  }
};

// Export users (CSV/Excel)
exports.exportUsers = async (req, res) => {
  try {
    const users = await User.find().select('-password');
    // For simplicity, export as CSV string
    const header = 'Name,Email,Phone,Status,Orders,Registered On\n';
    const rows = users.map(u => [
      u.name,
      u.email,
      u.phone,
      u.status || '',
      u.ordersCount || 0,
      u.createdAt ? u.createdAt.toISOString().split('T')[0] : ''
    ].join(','));
    const csv = header + rows.join('\n');
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename=users.csv');
    res.status(200).send(csv);
  } catch (err) {
    console.error('Export users error:', err);
    res.status(500).json({ message: 'Failed to export users' });
  }
};

// Add user (admin action)
exports.addUser = async (req, res) => {
  try {
    const { name, email, phone, password, preferences, status, dietPreference, eatingPreference } = req.body;
    if (!name || !email || !phone || !password) {
      return res.status(400).json({ message: 'Name, email, phone, and password are required' });
    }
    const existing = await User.findOne({ email });
    if (existing) {
      return res.status(400).json({ message: 'User with this email already exists' });
    }
    const hash = await bcrypt.hash(password, 10);
    const userData = {
      name,
      email,
      phone,
      password: hash,
      preferences,
      status: status || 'Active'
    };
    if (dietPreference) userData.dietPreference = dietPreference;
    if (eatingPreference) userData.eatingPreference = eatingPreference;
    const user = await User.create(userData);
    res.status(201).json({ message: 'User created', user: { ...user.toObject(), password: undefined } });
  } catch (err) {
    console.error('Add user error:', err);
    res.status(500).json({ message: 'Failed to add user' });
  }
};


// Admin Login
exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;
    console.log("Admin login attempt:", email);
    
    if (!email || !password) {
      console.log("Email or password is not provided")
      return res.status(400).json({ message: "Email and password are required" });
    }
    
    // Find admin user by email
    const admin = await User.findOne({ email, role: { $in: ['admin'] } });
    
    if (!admin) {
      console.log("Admin not found")
      return res.status(401).json({ message: "Invalid email or password" });
    }
    
    // Check if password is correct
    const isMatch = await bcrypt.compare(password, admin.password);
    
    if (!isMatch) {
      console.log("Password is incorrect")
      return res.status(401).json({ message: "Invalid email or password" });
    }
    
    // Generate JWT token
    const token = jwt.sign(
      { id: admin._id, role: admin.role },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );

    console.log("Token generated")
    
    res.status(200).json({
      message: "Login successful",
      token,
      user: {
        id: admin._id,
        name: admin.name,
        email: admin.email,
        role: admin.role,
        profilePicture: admin.profilePicture
      }
    });
  } catch (err) {
    console.error("Admin login error:", err);
    res.status(500).json({ message: "Login failed", error: err.message });
  }
};

// Get admin profile
exports.getProfile = async (req, res) => {
  try {
    const admin = await User.findById(req.user.id).select('-password');
    
    if (!admin) {
      return res.status(404).json({ message: "Admin not found" });
    }
    
    res.status(200).json({
      user: admin
    });
  } catch (err) {
    console.error("Get admin profile error:", err);
    res.status(500).json({ message: "Failed to fetch profile" });
  }
};

// Change password - Updated to fix the password comparison issue
exports.changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ message: "Current password and new password are required" });
    }
    
    // Explicitly include the password field
    const admin = await User.findById(req.user.id).select('+password');
    
    if (!admin) {
      return res.status(404).json({ message: "Admin not found" });
    }
    
    // Make sure we have a password to compare against
    if (!admin.password) {
      return res.status(401).json({ message: "Password reset required. Contact system administrator." });
    }
    
    // Verify current password
    const isMatch = await bcrypt.compare(currentPassword, admin.password);
    
    if (!isMatch) {
      return res.status(401).json({ message: "Current password is incorrect" });
    }
    
    // Hash new password
    const salt = await bcrypt.genSalt(10);
    admin.password = await bcrypt.hash(newPassword, salt);
    
    await admin.save();
    
    res.status(200).json({ message: "Password changed successfully" });
  } catch (err) {
    console.error("Change password error:", err);
    res.status(500).json({ message: "Failed to change password" });
  }
};

// --- Admin Dashboard Metrics & Moderation APIs ---

// Get overview metrics for dashboard
exports.getOverviewMetrics = async (req, res) => {
  try {
    const [userCount, chefCount, orderCount, pendingChefCount, pendingReviewCount, complaintCount] = await Promise.all([
      User.countDocuments(),
      Chef.countDocuments(),
      Order.countDocuments(),
      Chef.countDocuments({ status: 'Pending' }),
      Review.countDocuments({ status: 'Pending' }),
      Complaint.countDocuments()
    ]);
    // Calculate change since yesterday for each metric
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const yesterday = new Date(today);
    yesterday.setDate(today.getDate() - 1);

    const [usersYesterday, chefsYesterday, ordersYesterday, issuesYesterday] = await Promise.all([
      User.countDocuments({ createdAt: { $gte: yesterday, $lt: today } }),
      Chef.countDocuments({ createdAt: { $gte: yesterday, $lt: today } }),
      Order.countDocuments({ createdAt: { $gte: yesterday, $lt: today } }),
      Complaint.countDocuments({ createdAt: { $gte: yesterday, $lt: today } })
    ]);

    res.status(200).json({
      users: userCount,
      chefs: chefCount,
      orders: orderCount,
      pendingChefVerifications: pendingChefCount,
      pendingReviews: pendingReviewCount,
           complaints: complaintCount,
      usersChange: usersYesterday,
      chefsChange: chefsYesterday,
      ordersChange: ordersYesterday,
      issuesChange: issuesYesterday
    });
  } catch (err) {
    console.error('Get overview metrics error:', err);
    res.status(500).json({ message: 'Failed to fetch metrics' });
  }
};

// Get recent orders (limit 10)
exports.getRecentOrders = async (req, res) => {
  try {
    const orders = await Order.find()
      .sort({ createdAt: -1 })
      .limit(10)
      .populate('user', 'name');
    res.status(200).json({
      message: 'Recent orders fetched successfully',
      success: true,
      orders
    });
  } catch (err) {
    console.error('Get recent orders error:', err);
    res.status(500).json({ message: 'Failed to fetch recent orders', success: false });
  }
};

// Get chefs pending verification
exports.getChefVerifications = async (req, res) => {
  try {
    const { search = '', page = 1, limit = 10 } = req.query;
    const query = { 'verification.isVerified': false };
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { 'contactInfo.email': { $regex: search, $options: 'i' } },
        { kitchenName: { $regex: search, $options: 'i' } }
      ];
    }
    const skip = (parseInt(page) - 1) * parseInt(limit);
    const chefs = await Chef.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));
    const total = await Chef.countDocuments(query);
    res.status(200).json({ chefs, total });
  } catch (err) {
    console.error('Get chef verifications error:', err);
    res.status(500).json({ message: 'Failed to fetch chef verifications' });
  }
};

// Approve chef verification
exports.approveChefVerification = async (req, res) => {
  try {
    const chef = await Chef.findByIdAndUpdate(
      req.params.chefId,
      {
        'verification.isVerified': true,
        'verification.verifiedAt': new Date()
      },
      { new: true }
    );
    if (!chef) {
      return res.status(404).json({ message: 'Chef not found' });
    }
    res.status(200).json({ message: 'Chef verified', chef });
  } catch (err) {
    console.error('Approve chef verification error:', err);
    res.status(500).json({ message: 'Failed to approve chef' });
  }
};

// Reject chef verification
exports.rejectChefVerification = async (req, res) => {
  try {
    const chef = await Chef.findByIdAndUpdate(
      req.params.chefId,
      {
        'verification.isVerified': false,
        'verification.verifiedAt': null
      },
      { new: true }
    );
    if (!chef) {
      return res.status(404).json({ message: 'Chef not found' });
    }
    res.status(200).json({ message: 'Chef rejected', chef });
  } catch (err) {
    console.error('Reject chef verification error:', err);
    res.status(500).json({ message: 'Failed to reject chef' });
  }
};

// Get reviews pending moderation
exports.getReviewsPendingModeration = async (req, res) => {
  try {
    const { page = 1, limit = 10 } = req.query;
    const skip = (parseInt(page) - 1) * parseInt(limit);
    const reviews = await Review.find({ status: 'Pending' })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit))
      .populate('user', 'name email')
      .populate('chef', 'name email');
    const total = await Review.countDocuments({ status: 'Pending' });
    res.status(200).json({ reviews, total });
  } catch (err) {
    console.error('Get reviews pending moderation error:', err);
    res.status(500).json({ message: 'Failed to fetch reviews' });
  }
};

// Approve review
exports.approveReview = async (req, res) => {
  try {
    const review = await Review.findByIdAndUpdate(req.params.reviewId, { status: 'Approved' }, { new: true });
    if (!review) {
      return res.status(404).json({ message: 'Review not found' });
    }
    res.status(200).json({ message: 'Review approved', review });
  } catch (err) {
    console.error('Approve review error:', err);
    res.status(500).json({ message: 'Failed to approve review' });
  }
};

// Reject review
exports.rejectReview = async (req, res) => {
  try {
    const review = await Review.findByIdAndUpdate(req.params.reviewId, { status: 'Rejected' }, { new: true });
    if (!review) {
      return res.status(404).json({ message: 'Review not found' });
    }
    res.status(200).json({ message: 'Review rejected', review });
  } catch (err) {
    console.error('Reject review error:', err);
    res.status(500).json({ message: 'Failed to reject review' });
  }
};