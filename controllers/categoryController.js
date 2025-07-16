const Category = require('../models/categoryModel');
const mongoose = require('mongoose');

// Get all categories for a restaurant/chef
exports.getCategories = async (req, res) => {
  try {
    const { sourceId } = req.params;
    const sourceType = req.path.includes('/restaurant/') ? 'restaurant' : 'chef';
    
    if (!mongoose.Types.ObjectId.isValid(sourceId)) {
      return res.status(400).json({ message: `Invalid ${sourceType} ID format` });
    }
    
    // Determine which field to filter on based on source type
    const filterField = sourceType === 'restaurant' ? 'restaurantId' : 'chefId';
    
    const categories = await Category.find({ 
      [filterField]: sourceId,
      isActive: true 
    }).sort({ displayOrder: 1, name: 1 });
    
    res.status(200).json({ 
      categories,
      total: categories.length
    });
  } catch (err) {
    console.error('Error fetching categories:', err);
    res.status(500).json({ message: "Failed to fetch categories", error: err.message });
  }
};

// Create a new category
exports.createCategory = async (req, res) => {
  try {
    const { name, description, restaurantId, chefId, displayOrder } = req.body;
    
    if (!name) {
      return res.status(400).json({ message: "Category name is required" });
    }
    
    if ((!restaurantId && !chefId) || (restaurantId && chefId)) {
      return res.status(400).json({ message: "Either restaurantId or chefId must be provided, but not both" });
    }
    
    const newCategory = new Category({
      name,
      description,
      restaurantId: restaurantId || undefined,
      chefId: chefId || undefined,
      displayOrder: displayOrder || 0
    });
    
    await newCategory.save();
    
    res.status(201).json({ 
      message: "Category created successfully", 
      category: newCategory 
    });
  } catch (err) {
    console.error('Error creating category:', err);
    res.status(500).json({ message: "Failed to create category", error: err.message });
  }
};

// Update a category
exports.updateCategory = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, description, displayOrder, isActive } = req.body;
    
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: "Invalid category ID format" });
    }
    
    const updateData = {};
    if (name !== undefined) updateData.name = name;
    if (description !== undefined) updateData.description = description;
    if (displayOrder !== undefined) updateData.displayOrder = displayOrder;
    if (isActive !== undefined) updateData.isActive = isActive;
    
    const updatedCategory = await Category.findByIdAndUpdate(
      id,
      { $set: updateData },
      { new: true, runValidators: true }
    );
    
    if (!updatedCategory) {
      return res.status(404).json({ message: "Category not found" });
    }
    
    res.status(200).json({ 
      message: "Category updated successfully", 
      category: updatedCategory 
    });
  } catch (err) {
    console.error('Error updating category:', err);
    res.status(500).json({ message: "Failed to update category", error: err.message });
  }
};

// Delete a category
exports.deleteCategory = async (req, res) => {
  try {
    const { id } = req.params;
    
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: "Invalid category ID format" });
    }
    
    const deletedCategory = await Category.findByIdAndDelete(id);
    
    if (!deletedCategory) {
      return res.status(404).json({ message: "Category not found" });
    }
    
    res.status(200).json({ 
      message: "Category deleted successfully" 
    });
  } catch (err) {
    console.error('Error deleting category:', err);
    res.status(500).json({ message: "Failed to delete category", error: err.message });
  }
};