const Coupon = require('../models/couponModel');

exports.createCoupon = async (req, res) => {
  try {
    const { code, discount, type, validFrom, validUntil, isActive } = req.body;

    const newCoupon = new Coupon({
      code,
      discount,
      type,
      validFrom,
      validUntil,
      isActive,
      createdBy: req.user.id,
      createdByType: req.user.role // Dynamically set type (Chef or Restaurant)
    });

    await newCoupon.save();
    res.status(201).json({ message: 'Coupon created successfully', coupon: newCoupon });
  } catch (err) {
    console.error('Error creating coupon:', err);
    res.status(500).json({ message: 'Failed to create coupon', error: err.message });
  }
};

exports.getCoupons = async (req, res) => {
  try {
    const coupons = await Coupon.find({ createdBy: req.user.id, createdByType: req.user.role }).sort({ validUntil: -1 });
    res.status(200).json(coupons);
  } catch (err) {
    console.error('Error fetching coupons:', err);
    res.status(500).json({ message: 'Failed to fetch coupons', error: err.message });
  }
};

exports.updateCoupon = async (req, res) => {
  try {
    const { id } = req.params;
    const { code, discount, type, validFrom, validUntil, isActive } = req.body;

    const updatedCoupon = await Coupon.findOneAndUpdate(
      { _id: id, createdBy: req.user.id, createdByType: req.user.role }, // Ensure ownership
      { code, discount, type, validFrom, validUntil, isActive },
      { new: true, runValidators: true }
    );

    if (!updatedCoupon) {
      return res.status(404).json({ message: 'Coupon not found or unauthorized' });
    }

    res.status(200).json({ message: 'Coupon updated successfully', coupon: updatedCoupon });
  } catch (err) {
    console.error('Error updating coupon:', err);
    res.status(500).json({ message: 'Failed to update coupon', error: err.message });
  }
};

exports.deleteCoupon = async (req, res) => {
  try {
    const { id } = req.params;

    const deletedCoupon = await Coupon.findOneAndDelete({ _id: id, createdBy: req.user.id, createdByType: req.user.role });

    if (!deletedCoupon) {
      return res.status(404).json({ message: 'Coupon not found or unauthorized' });
    }

    res.status(200).json({ message: 'Coupon deleted successfully' });
  } catch (err) {
    console.error('Error deleting coupon:', err);
    res.status(500).json({ message: 'Failed to delete coupon', error: err.message });
  }
};