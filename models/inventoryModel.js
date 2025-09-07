const mongoose = require('mongoose');

const inventoryItemSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true
  },
  category: {
    type: String,
    required: true,
    enum: ['vegetables', 'fruits', 'dairy', 'spices', 'grains', 'meat', 'seafood', 'other'],
    index: true
  },
  quantity: {
    type: Number,
    required: true,
    min: 0
  },
  unit: {
    type: String,
    required: true,
    enum: ['kg', 'g', 'l', 'ml', 'pcs', 'lb', 'oz']
  },
  threshold: {
    type: Number,
    default: 0,
    min: 0
  },
  cost: {
    type: Number,
    default: 0
  },
  supplier: {
    name: String,
    contactInfo: String
  },
  expiryDate: {
    type: Date
  },
  lastUpdated: {
    type: Date,
    default: Date.now
  }
}, {
  timestamps: true
});

const chefInventorySchema = new mongoose.Schema({
  chefId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Chef',
    required: true,
    index: true
  },
  items: [inventoryItemSchema],
  lastStockCheck: {
    type: Date,
    default: Date.now
  }
}, {
  timestamps: true
});

// Create indexes
inventoryItemSchema.index({ name: 1 });
chefInventorySchema.index({ 'items.name': 1 });
chefInventorySchema.index({ 'items.category': 1 });
chefInventorySchema.index({ 'items.expiryDate': 1 });

const ChefInventory = mongoose.model('ChefInventory', chefInventorySchema);

module.exports = ChefInventory;
