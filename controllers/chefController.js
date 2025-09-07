const { uploadChefProfilePicture } = require('../config/cloudinary');
const Chef = require('../models/chefModel');
const MenuItem = require('../models/menuItemModel');
const MealBox = require('../models/mealBoxModel');
const mongoose = require('mongoose');
const Order = require('../models/orderModel');
const Rating = require('../models/ratingModel');
const { admin } = require('../config/firebase');
const jwt = require('jsonwebtoken');

// Chef Onboarding API
exports.onboardChef = async (req, res) => {
  try {
    console.log('--- Chef Onboarding Request ---');
    console.log('Request body:', req.body);
    if (req.files) {
      console.log('Request files:', Object.keys(req.files));
      for (const key in req.files) {
        console.log(`File field: ${key}, Path:`, req.files[key][0]?.path);
      }
    } else {
      console.log('No files uploaded');
    }

    // Required fields for onboarding
    const requiredFields = [
      'businessName', 'ownerName', 'mobileNumber', 'email', 'businessType',
      'gstNumber', 'panNumber', 'accountName', 'accountNumber', 'ifscCode',
      'description', 'pricing', 'agreementAccepted'
    ];
    for (const field of requiredFields) {
      if (!req.body[field]) {
        console.log(`Missing required field: ${field}`);
        return res.status(400).json({ error: `Missing required field: ${field}` });
      }
    }

    // File fields to handle via Cloudinary
    const fileFields = [
      'photoIdentity', 'statementOrPassbook', 'menuFile',
      'fssaiLicense', 'panDetails', 'identityProof', 'addressProof', 'dishInfo', 'eSignature'
    ];
    // Extract file URLs from req.files or fallback to req.body
    const fileUrls = {};
    for (const field of fileFields) {
      fileUrls[field] = req.files?.[field]?.[0]?.path || req.body[field] || '';
      if (fileUrls[field]) {
        console.log(`File URL for ${field}:`, fileUrls[field]);
      }
    }

    // Build chef onboarding data
    const chefData = {
      businessName: req.body.businessName,
      ownerName: req.body.ownerName,
      contactInfo: {
        phone: req.body.mobileNumber,
        email: req.body.email
      },
      businessType: req.body.businessType,
      documents: {
        fssaiLicense: fileUrls.fssaiLicense,
        gstNumber: req.body.gstNumber,
        panDetails: fileUrls.panDetails,
        panNumber: req.body.panNumber,
        photoIdentity: fileUrls.photoIdentity,
        statementOrPassbook: fileUrls.statementOrPassbook,
        identityProof: fileUrls.identityProof,
        addressProof: fileUrls.addressProof
      },
      accountDetails: {
        accountName: req.body.accountName,
        accountNumber: req.body.accountNumber,
        ifscCode: req.body.ifscCode
      },
      menuFile: fileUrls.menuFile,
      description: req.body.description,
      pricing: req.body.pricing,
      dishInfo: fileUrls.dishInfo,
      eSignature: fileUrls.eSignature,
      onboardingStatus: 'Submitted',
      agreementAccepted: req.body.agreementAccepted === true || req.body.agreementAccepted === 'true'
    };
    console.log('Chef onboarding data to update:', chefData);

    // Format phone number to E.164 (+91...) for DB lookup
    let phone = req.body.mobileNumber;
    if (phone && phone.length === 10 && !phone.startsWith('+')) {
      phone = '+91' + phone;
    }
    console.log('Formatted phone for lookup:', phone);

    // Try to find and update chef by phone
    let chef = await Chef.findOneAndUpdate(
      { 'contactInfo.phone': phone },
      { $set: chefData },
      { new: true }
    );
    // If not found by phone, try by email
    if (!chef && req.body.email) {
      chef = await Chef.findOneAndUpdate(
        { 'contactInfo.email': req.body.email },
        { $set: chefData },
        { new: true }
      );
    }
    if (!chef) {
      console.log('Chef not found for phone or email:', phone, req.body.email);
      return res.status(404).json({ error: 'Chef not found. Please verify OTP first.' });
    }
    console.log('Chef updated and saved:', chef._id);
    res.status(200).json({ chefId: chef._id, onboardingStatus: chef.onboardingStatus });
  } catch (err) {
    console.error('Error in chef onboarding:', err);
    res.status(500).json({ error: err.message });
  }
};

// Verify Firebase token and authenticate chef
exports.verifyFirebaseToken = async (req, res) => {
  try {
    const { idToken } = req.body;
    if (!idToken) {
      return res.status(400).json({ message: "Firebase ID token is required" });
    }
    // Verify the ID token
    let decodedToken;
    try {
      console.log("Started token verification");
      console.log(`ID Token: ${idToken}`);
      decodedToken = await admin.auth().verifyIdToken(idToken);
      console.log("Token verification completed.");
    } catch (verifyErr) {
      console.log(`verify error: ${verifyErr}`);
      return res.status(401).json({ message: "Invalid or expired token." });
    }
    const phoneNumber = decodedToken.phone_number;
    if (!phoneNumber) {
      return res.status(400).json({ message: "Phone number not found in token" });
    }
    // Find or create chef
    let chef = await Chef.findOne({ 'contactInfo.phone': phoneNumber });
    if (!chef) {
      chef = await Chef.create({
        contactInfo: { phone: phoneNumber },
        name: "",
        kitchenName: "",
        isActive: true,
        location: { type: 'Point', coordinates: [0, 0] }
      });
    }
    // Generate JWT for our app authentication
    const token = jwt.sign(
      { id: chef._id, role: 'chef' },
      process.env.JWT_SECRET,
      { expiresIn: "30d" }
    );
    return res.status(200).json({
      message: "Login successful",
      token,
      chef,
      isProfileComplete: !!(chef.name && chef.kitchenName && chef.contactInfo && chef.contactInfo.phone)
    });
  } catch (error) {
    res.status(401).json({ message: `Invalid or expired token ${error}` });
  }
};

// Get all chefs
exports.getAllChefs = async (req, res) => {
  try {
    const chefs = await Chef.find({ isActive: true });
    res.json({
      message: "Success",
      data: chefs
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Get chef by ID
exports.getChefById = async (req, res) => {
  try {
    const { id } = req.params;
    const chef = await Chef.findById(id).select(
      "chefId name kitchenName bio specialities cuisines isVegOnly eatingPreference experience rating totalRatings sales verification profilePicture coverPhoto kitchenImages location serviceArea availability filters isActive leadTime joinedOn contactInfo socialMedia responseTime requestSettings"
    );

    if (!chef) {
      return res.status(404).json({ message: "Chef not found" });
    }

    res.json(chef);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Get chefs by name or kitchen name (case-insensitive, partial match)
exports.getChefsByName = async (req, res) => {
  try {
    const { name } = req.query;
    if (!name) return res.status(400).json({ error: 'Name query required' });
    
    const chefs = await Chef.find({ 
      $or: [
        { name: { $regex: name, $options: 'i' } },
        { kitchenName: { $regex: name, $options: 'i' } }
      ],
      isActive: true
    });
    
    res.json(chefs);
  } catch (err) {
    console.error('Error searching chefs by name:', err);
    res.status(500).json({ error: err.message });
  }
};

// Get chefs by speciality
exports.getChefsBySpeciality = async (req, res) => {
  try {
    const { speciality } = req.query;
    if (!speciality) return res.status(400).json({ error: 'Speciality query required' });
    
    const chefs = await Chef.find({ 
      specialities: { $regex: speciality, $options: 'i' },
      isActive: true
    });
    
    res.json(chefs);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Get chefs nearby (within X km)
exports.getChefsNearby = async (req, res) => {
  try {
    const { lng, lat, distance = 10 } = req.query;
    if (!lng || !lat) return res.status(400).json({ error: 'lng and lat required' });
    
    // Find all chefs within the user-provided distance
    const nearbyChefs = await Chef.find({
      isActive: true,
      location: {
      $near: {
        $geometry: { type: 'Point', coordinates: [parseFloat(lng), parseFloat(lat)] },
        $maxDistance: parseFloat(distance) * 1000 // meters
      }
      }
    });

    // Filter chefs whose serviceArea.radius covers the distance from user to chef
    const userLocation = [parseFloat(lng), parseFloat(lat)];
    const filteredChefs = nearbyChefs.filter(chef => {
      if (!chef.location || !chef.serviceArea || !chef.serviceArea.radius) return false;
      const [chefLng, chefLat] = chef.location.coordinates;
      // Calculate distance in km using Haversine formula
      const toRad = x => x * Math.PI / 180;
      const R = 6371; // Earth radius in km
      const dLat = toRad(chefLat - userLocation[1]);
      const dLng = toRad(chefLng - userLocation[0]);
      const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
          Math.cos(toRad(userLocation[1])) * Math.cos(toRad(chefLat)) *
          Math.sin(dLng/2) * Math.sin(dLng/2);
      const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
      const distanceToChef = R * c;
      return distanceToChef <= chef.serviceArea.radius;
    });
    
    res.json(filteredChefs);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Get menu for a chef (by chefId)
exports.getChefMenu = async (req, res) => {
  try {
    const { id } = req.params;

    // Use MenuItem model to get all menu items for this chef
    const menu = await MenuItem.find({ chefId: id }).select(
      "name description price isVeg photo tags keyIngredients rating"
    );

    res.json({
      message: "Success",
      data: menu
    });
  } catch (err) {
    console.log(err)
    res.status(500).json({ error: err.message });
  }
};

// Get chef preferences (eatingPreference, isVegOnly, cuisines)
exports.getChefPreferences = async (req, res) => {
  try {
    const { id } = req.params;
    const chef = await Chef.findById(id).select("eatingPreference isVegOnly cuisines specialDiets");

    if (!chef) return res.status(404).json({ error: "Chef not found" });

    res.json(chef);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Get all veg/non-veg items from a chef (filter menu)
exports.getFilteredChefMenu = async (req, res) => {
  try {
    const { id } = req.params;
    const { isVeg } = req.query;
    
    // Check if chef exists
    const chef = await Chef.findById(id);
    if (!chef) return res.status(404).json({ error: 'Chef not found' });
    
    // Build query for menu items
    const query = { chefId: id };
    if (isVeg !== undefined) {
      query.isVeg = isVeg === 'true';
    }
    
    const menu = await MenuItem.find(query);
    res.json(menu);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Get filters for UI (priceRange, tags, specialDiets)
exports.getChefFilters = async (req, res) => {
  try {
    const { id } = req.params;
    const chef = await Chef.findById(id, 'filters');
    
    if (!chef) return res.status(404).json({ error: 'Chef not found' });
    
    res.json(chef.filters);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Check chef availability for a date
exports.checkChefAvailability = async (req, res) => {
  try {
    const { id } = req.params;
    const { date } = req.query;
    
    if (!date) return res.status(400).json({ error: 'Date query required' });
    
    const chef = await Chef.findById(id);
    if (!chef) return res.status(404).json({ error: 'Chef not found' });
    
    const dayOfWeek = new Date(date).toLocaleDateString('en-US', { weekday: 'lowercase' });
    const availability = chef.availability[dayOfWeek];
    
    res.json({
      available: availability.available,
      hours: availability.hours
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Add a new chef (admin only)
exports.addChef = async (req, res) => {
  try {
    const chefData = { ...req.body };
    // If a file is uploaded, set the profilePicture field
    if (req.files && req.files.profilePicture && req.files.profilePicture[0] && req.files.profilePicture[0].path) {
      chefData.profilePicture = req.files.profilePicture[0].path;
    } else if (req.file && req.file.fieldname === 'profilePicture' && req.file.path) {
      chefData.profilePicture = req.file.path;
    }
    // If a file is uploaded, set the coverPhoto field
    if (req.files && req.files.coverPhoto && req.files.coverPhoto[0] && req.files.coverPhoto[0].path) {
      chefData.coverPhoto = req.files.coverPhoto[0].path;
    } else if (req.file && req.file.fieldname === 'coverPhoto' && req.file.path) {
      chefData.coverPhoto = req.file.path;
    }
    // Parse JSON fields if sent as text in form-data
    if (chefData.specialities && typeof chefData.specialities === 'string') {
      try { chefData.specialities = JSON.parse(chefData.specialities); } catch {}
    }
    if (chefData.cuisines && typeof chefData.cuisines === 'string') {
      try { chefData.cuisines = JSON.parse(chefData.cuisines); } catch {}
    }
    if (chefData.filters && typeof chefData.filters === 'string') {
      try { chefData.filters = JSON.parse(chefData.filters); } catch {}
    }
    if (chefData.kitchenImages && typeof chefData.kitchenImages === 'string') {
      try { chefData.kitchenImages = JSON.parse(chefData.kitchenImages); } catch {}
    }
    if (chefData.location && typeof chefData.location === 'string') {
      try { chefData.location = JSON.parse(chefData.location); } catch {}
    }
    if (chefData.availability && typeof chefData.availability === 'string') {
      try { chefData.availability = JSON.parse(chefData.availability); } catch {}
    }
    if (chefData.serviceArea && typeof chefData.serviceArea === 'string') {
      try { chefData.serviceArea = JSON.parse(chefData.serviceArea); } catch {}
    }
    if (chefData.requestSettings && typeof chefData.requestSettings === 'string') {
      try { chefData.requestSettings = JSON.parse(chefData.requestSettings); } catch {}
    }
    if (chefData.contactInfo && typeof chefData.contactInfo === 'string') {
      try { chefData.contactInfo = JSON.parse(chefData.contactInfo); } catch {}
    }
    if (chefData.socialMedia && typeof chefData.socialMedia === 'string') {
      try { chefData.socialMedia = JSON.parse(chefData.socialMedia); } catch {}
    }
    const chef = new Chef(chefData);
    await chef.save();
    res.status(201).json(chef);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
};

// Add a menu item for a chef
exports.addChefMenuItem = async (req, res) => {
  try {
    const { id } = req.params; // chefId from URL

    // Validate required fields
    const requiredFields = ["name", "description", "price", "isVeg", "tags", "keyIngredients"];
    for (const field of requiredFields) {
      if (!req.body[field]) {
        return res.status(400).json({ error: `${field} is required` });
      }
    }

    // Attach chefId to the menu item
    const menuItemData = {
      ...req.body,
      chefId: id,
      restaurantId: null // Ensure this isn't a restaurant item
    };

    // Parse JSON fields if sent as text in form-data
    if (menuItemData.keyIngredients && typeof menuItemData.keyIngredients === 'string') {
      try { menuItemData.keyIngredients = JSON.parse(menuItemData.keyIngredients); } catch {}
    }
    if (menuItemData.allergens && typeof menuItemData.allergens === 'string') {
      try { menuItemData.allergens = JSON.parse(menuItemData.allergens); } catch {}
    }
    if (menuItemData.tags && typeof menuItemData.tags === 'string') {
      try { menuItemData.tags = JSON.parse(menuItemData.tags); } catch {}
    }
    if (menuItemData.customizationOptions && typeof menuItemData.customizationOptions === 'string') {
      try { menuItemData.customizationOptions = JSON.parse(menuItemData.customizationOptions); } catch {}
    }
    if (menuItemData.nutritionInfo && typeof menuItemData.nutritionInfo === 'string') {
      try { menuItemData.nutritionInfo = JSON.parse(menuItemData.nutritionInfo); } catch {}
    }
    if (menuItemData.specialOffer && typeof menuItemData.specialOffer === 'string') {
      try { menuItemData.specialOffer = JSON.parse(menuItemData.specialOffer); } catch {}
    }
    if (menuItemData.popularity && typeof menuItemData.popularity === 'string') {
      try { menuItemData.popularity = JSON.parse(menuItemData.popularity); } catch {}
    }

    // If a file is uploaded, set the photo field
    if (req.file && req.file.path) {
      menuItemData.photo = req.file.path;
    }

    const menuItem = new MenuItem(menuItemData);
    await menuItem.save();
    res.status(201).json(menuItem);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
};

// Create a new meal box
exports.addMealBox = async (req, res) => {
  try {
    const { id: chefId } = req.params; // Chef ID from URL

    // Validate required fields
    const requiredFields = ["name", "description", "price", "dishes", "tags"];
    for (const field of requiredFields) {
      if (!req.body[field]) {
        return res.status(400).json({ error: `${field} is required` });
      }
    }

    // Check if chef exists
    const chef = await Chef.findById(chefId);
    if (!chef) {
      return res.status(404).json({ message: "Chef not found" });
    }

    // Parse the request body
    let mealBoxData = {
      ...req.body,
      chefId
    };

    // Handle nested JSON objects if they're sent as strings
    if (mealBoxData.dishes && typeof mealBoxData.dishes === 'string') {
      try { mealBoxData.dishes = JSON.parse(mealBoxData.dishes); } catch {}
    }

    if (mealBoxData.customizationOptions && typeof mealBoxData.customizationOptions === 'string') {
      try { mealBoxData.customizationOptions = JSON.parse(mealBoxData.customizationOptions); } catch {}
    }

    if (mealBoxData.tags && typeof mealBoxData.tags === 'string') {
      try { mealBoxData.tags = JSON.parse(mealBoxData.tags); } catch {}
    }

    // If a photo was uploaded
    if (req.file && req.file.path) {
      mealBoxData.photo = req.file.path;
    }

    // Validate that all menu items exist and belong to this chef
    if (mealBoxData.dishes && Array.isArray(mealBoxData.dishes)) {
      const menuItemIds = mealBoxData.dishes.map(dish => dish.menuItem);
      const menuItems = await MenuItem.find({
        _id: { $in: menuItemIds },
        chefId
      });

      if (menuItems.length !== menuItemIds.length) {
        return res.status(400).json({ 
          message: "One or more menu items don't exist or don't belong to this chef"
        });
      }

      // Determine if the meal box is vegetarian based on the menu items
      const allVeg = menuItems.every(item => item.isVeg === true);
      mealBoxData.isVeg = allVeg;
    }

    const mealBox = new MealBox(mealBoxData);
    await mealBox.save();

    // Populate the dishes with full menu item details for the response
    const populatedMealBox = await MealBox.findById(mealBox._id)
      .populate('dishes.menuItem', 'name description price isVeg photo');

    res.status(201).json(populatedMealBox);
  } catch (err) {
    console.error("Error creating meal box:", err);
    res.status(400).json({ message: "Failed to create meal box", error: err.message });
  }
};

// Get all meal boxes for a chef
exports.getChefMealBoxes = async (req, res) => {
  try {
    const { id: chefId } = req.params;

    // Validate chef existence
    const chef = await Chef.findById(chefId);
    if (!chef) {
      return res.status(404).json({ message: "Chef not found" });
    }

    const mealBoxes = await MealBox.find({ chefId, isActive: true })
      .populate('dishes.menuItem', 'name description price isVeg photo tags keyIngredients');

    if (!mealBoxes.length) {
      return res.status(404).json({ message: "No meal boxes found for this chef" });
    }

    res.status(200).json({
      message: "Success",
      data: mealBoxes
    });
  } catch (err) {
    console.error("Error fetching chef's meal boxes:", err);
    res.status(500).json({ message: "Failed to fetch meal boxes", error: err.message });
  }
};

// Add a combo to chef's menu
exports.addCombo = async (req, res) => {
  try {
    const { id: chefId } = req.params;

    // Validate required fields
    const requiredFields = ["name", "price", "items"];
    for (const field of requiredFields) {
      if (!req.body[field]) {
        return res.status(400).json({ error: `${field} is required` });
      }
    }

    // Check if chef exists
    const chef = await Chef.findById(chefId);
    if (!chef) {
      return res.status(404).json({ message: "Chef not found" });
    }

    // Parse the request body
    let comboData = { ...req.body };

    // Handle nested JSON objects if they're sent as strings
    if (comboData.items && typeof comboData.items === 'string') {
      try { comboData.items = JSON.parse(comboData.items); } catch {}
    }

    // If a photo was uploaded
    if (req.file && req.file.path) {
      comboData.photo = req.file.path;
    }

    // Validate that all menu items exist and belong to this chef
    if (comboData.items && Array.isArray(comboData.items)) {
      const menuItemIds = comboData.items.map(item => item.menuItemId);
      const menuItems = await MenuItem.find({
        _id: { $in: menuItemIds },
        chefId
      });

      if (menuItems.length !== menuItemIds.length) {
        return res.status(400).json({ 
          message: "One or more menu items don't exist or don't belong to this chef"
        });
      }

      // Determine if the combo is vegetarian based on the menu items
      const allVeg = menuItems.every(item => item.isVeg === true);
      comboData.isVeg = allVeg;
    }

    // Add combo to chef
    chef.combos.push(comboData);
    await chef.save();

    // Get the newly added combo
    const newCombo = chef.combos[chef.combos.length - 1];

    res.status(201).json({
      message: "Combo added successfully",
      combo: {
        id: newCombo._id,
        name: newCombo.name,
        price: newCombo.price,
        isVeg: newCombo.isVeg,
        photo: newCombo.photo || "",
        items: newCombo.items
      }
    });
  } catch (err) {
    console.error("Error adding combo:", err);
    res.status(500).json({ message: "Failed to add combo", error: err.message });
  }
};

// Get all combos for a chef
exports.getCombos = async (req, res) => {
  try {
    const { id: chefId } = req.params;

    // Validate chef existence
    const chef = await Chef.findById(chefId).select('combos').populate('combos.items.menuItemId', 'name photo price isVeg tags keyIngredients');
    if (!chef) {
      return res.status(404).json({ message: "Chef not found" });
    }

    // Filter active combos and format response
    const combos = chef.combos
      .filter(combo => combo.isActive)
      .map(combo => ({
        id: combo._id,
        name: combo.name,
        description: combo.description,
        price: combo.price,
        isVeg: combo.isVeg,
        photo: combo.photo || "",
        items: combo.items.map(item => ({
          menuItemId: item.menuItemId._id,
          name: item.menuItemId.name,
          quantity: item.quantity,
          price: item.menuItemId.price,
          isVeg: item.menuItemId.isVeg,
          photo: item.menuItemId.photo || "",
          tags: item.menuItemId.tags,
          keyIngredients: item.menuItemId.keyIngredients
        }))
      }));

    if (!combos.length) {
      return res.status(404).json({ message: "No combos found for this chef" });
    }

    res.status(200).json({
      message: "Success",
      data: combos
    });
  } catch (err) {
    console.error("Error fetching combos:", err);
    res.status(500).json({ message: "Failed to fetch combos", error: err.message });
  }
};

// Update a combo
exports.updateCombo = async (req, res) => {
  try {
    const { id: chefId, comboId } = req.params;
    const updateData = { ...req.body };

    // Validate required fields
    const requiredFields = ["name", "price", "items"];
    for (const field of requiredFields) {
      if (!updateData[field]) {
        return res.status(400).json({ error: `${field} is required` });
      }
    }

    // If a photo was uploaded
    if (req.file && req.file.path) {
      updateData.photo = req.file.path;
    }

    // Handle nested JSON objects if they're sent as strings
    if (updateData.items && typeof updateData.items === 'string') {
      try { updateData.items = JSON.parse(updateData.items); } catch {}
    }

    // Find the chef
    const chef = await Chef.findById(chefId);
    if (!chef) {
      return res.status(404).json({ message: "Chef not found" });
    }

    // Find combo index
    const comboIndex = chef.combos.findIndex(combo => combo._id.toString() === comboId);
    if (comboIndex === -1) {
      return res.status(404).json({ message: "Combo not found" });
    }

    // Update combo fields
    Object.keys(updateData).forEach(key => {
      if (key !== 'items') { // Handle items separately
        chef.combos[comboIndex][key] = updateData[key];
      }
    });

    // Update items if provided
    if (updateData.items && Array.isArray(updateData.items)) {
      // Validate items
      const menuItemIds = updateData.items.map(item => item.menuItemId);
      const menuItems = await MenuItem.find({
        _id: { $in: menuItemIds },
        chefId
      });
      
      if (menuItems.length !== menuItemIds.length) {
        return res.status(400).json({ 
          message: "One or more menu items don't exist or don't belong to this chef"
        });
      }
      
      // Update items
      chef.combos[comboIndex].items = updateData.items;
      
      // Update vegetarian status based on items
      const allVeg = menuItems.every(item => item.isVeg === true);
      chef.combos[comboIndex].isVeg = allVeg;
    }
    
    await chef.save();
    
    res.status(200).json({
      message: "Combo updated successfully",
      combo: chef.combos[comboIndex]
    });
  } catch (err) {
    console.error("Error updating combo:", err);
    res.status(500).json({ message: "Failed to update combo", error: err.message });
  }
};

// Delete a combo (soft delete by setting isActive to false)
exports.deleteCombo = async (req, res) => {
  try {
    const { id: chefId, comboId } = req.params;

    // Validate chef existence
    const chef = await Chef.findById(chefId);
    if (!chef) {
      return res.status(404).json({ message: "Chef not found" });
    }

    // Validate combo existence
    const comboIndex = chef.combos.findIndex(combo => combo._id.toString() === comboId);
    if (comboIndex === -1) {
      return res.status(404).json({ message: "Combo not found" });
    }

    // Soft delete combo by setting isActive to false
    chef.combos[comboIndex].isActive = false;
    await chef.save();

    res.status(200).json({ message: "Combo deleted successfully" });
  } catch (err) {
    console.error("Error deleting combo:", err);
    res.status(500).json({ message: "Failed to delete combo", error: err.message });
  }
};

// Toggle chef's overall availability status (ON/OFF)
exports.toggleAvailabilityStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { isAvailable } = req.body;
    
    // Validate required data
    if (isAvailable === undefined) {
      return res.status(400).json({ message: "isAvailable status is required" });
    }
    
    // Check if chef exists
    const chef = await Chef.findById(id);
    if (!chef) {
      return res.status(404).json({ message: "Chef not found" });
    }
    
    // Check if the requesting user is authorized to modify this chef
    if (chef.userId && chef.userId.toString() !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ message: "Not authorized to modify this chef's availability" });
    }
    
    // Update the overall availability status
    chef.isAvailable = isAvailable;
    await chef.save();
    
    res.status(200).json({ 
      message: `Chef availability ${isAvailable ? 'enabled' : 'disabled'} successfully`,
      isAvailable: chef.isAvailable
    });
  } catch (err) {
    console.error('Error toggling chef availability:', err);
    res.status(500).json({ message: "Failed to update availability status", error: err.message });
  }
};

// Get chef orders by status (preparing, ready, pickup)
exports.getChefOrdersByStatus = async (req, res) => {
  try {
    console.log("Fetching chef orders by status");
    const { id } = req.params;
    const { status } = req.params; // 'preparing', 'ready', or 'pickup'
    console.log(`Fetching chef orders for status: ${status}`);
    // Validate the status parameter
    if (!['preparing', 'placed', 'out-for-delivery', 'delivered'].includes(status)) {
      return res.status(400).json({ message: "Invalid status. Must be 'preparing', 'placed', 'out-for-delivery', or 'delivered'" });
    }
    
    // Check if chef exists
    const chef = await Chef.findById(id);
    if (!chef) {
      return res.status(404).json({ message: "Chef not found" });
    }
    
    // Check if the requesting user is authorized to view this chef's orders
    if (chef.userId && chef.userId.toString() !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ message: "Not authorized to view this chef's orders" });
    }

    // Map the frontend status to the database status
    const statusMapping = {
      'preparing': 'preparing',
      'ready': 'ready',
      'pickup': ['out_for_delivery', 'picked_up']
    };
    
    const dbStatus = statusMapping[status];
    
    // Build the query
    const query = { 
      chefId: id,
      status: Array.isArray(dbStatus) ? { $in: dbStatus } : dbStatus 
    };
    
    // Get the orders
    const Order = require('../models/orderModel');
    const orders = await Order.find(query)
      .sort({ createdAt: -1 })
      .populate('userId', 'name phone profilePicture')
      .populate('items.menuItem', 'name price isVeg photos')
      .lean();
    
    // Format the orders for the response
    const formattedOrders = orders.map(order => ({
      orderId: order._id,
      customerName: order.userId ? order.userId.name : 'Guest User',
      customerPhone: order.userId ? order.userId.phone : '',
      customerPhoto: order.userId ? order.userId.profilePicture : '',
      orderNumber: order.orderNumber,
      status: order.status,
      estimatedTime: order.estimatedTime,
      createdAt: order.createdAt,
      items: order.items.map(item => ({
        name: item.menuItem.name,
        quantity: item.quantity,
        price: item.menuItem.price,
        isVeg: item.menuItem.isVeg,
        photo: item.menuItem.photos && item.menuItem.photos.main ? item.menuItem.photos.main : ''
      })),
      totalAmount: order.totalAmount
    }));
    
    res.status(200).json({
      count: formattedOrders.length,
      orders: formattedOrders
    });
  } catch (err) {
    console.error(`Error fetching ${req.params.status} orders:`, err);
    res.status(500).json({ message: `Failed to fetch ${req.params.status} orders`, error: err.message });
  }
};

// Update order preparation time
exports.updateOrderPreparationTime = async (req, res) => {
  try {
    const { orderId } = req.params;
    const { preparationTime } = req.body; // in minutes
    
    // Validate required data
    if (preparationTime === undefined) {
      return res.status(400).json({ message: "Preparation time is required" });
    }
    
    // Ensure preparation time is a positive number
    if (isNaN(preparationTime) || preparationTime < 0) {
      return res.status(400).json({ message: "Preparation time must be a positive number" });
    }
    
    // Get the order
    const Order = require('../models/orderModel');
    const order = await Order.findById(orderId);
    if (!order) {
      return res.status(404).json({ message: "Order not found" });
    }
    
    // Check if the requesting user is authorized to update this order
    const chef = await Chef.findById(order.chefId);
    if (!chef) {
      return res.status(404).json({ message: "Chef not found" });
    }
    
    if (chef.userId && chef.userId.toString() !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ message: "Not authorized to update this order" });
    }
    
    // Update the estimated time
    order.estimatedTime = preparationTime;
    await order.save();
    
    res.status(200).json({
      message: "Preparation time updated successfully",
      estimatedTime: order.estimatedTime
    });
  } catch (err) {
    console.error('Error updating order preparation time:', err);
    res.status(500).json({ message: "Failed to update preparation time", error: err.message });
  }
};

// Reject an order with reason
exports.rejectOrder = async (req, res) => {
  try {
    const { orderId } = req.params;
    const { reason } = req.body;
    
    // Validate required data
    if (!reason) {
      return res.status(400).json({ message: "Rejection reason is required" });
    }
    
    // Get the order
    const Order = require('../models/orderModel');
    const order = await Order.findById(orderId);
    if (!order) {
      return res.status(404).json({ message: "Order not found" });
    }
    
    // Check if the requesting user is authorized to reject this order
    const chef = await Chef.findById(order.chefId);
    if (!chef) {
      return res.status(404).json({ message: "Chef not found" });
    }
    
    if (chef.userId && chef.userId.toString() !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ message: "Not authorized to reject this order" });
    }
    
    // Reject the order
    order.status = 'rejected';
    order.rejectionReason = reason;
    await order.save();
    
    // TODO: Notify the customer about the rejection
    
    res.status(200).json({
      message: "Order rejected successfully",
      status: order.status,
      reason: order.rejectionReason
    });
  } catch (err) {
    console.error('Error rejecting order:', err);
    res.status(500).json({ message: "Failed to reject order", error: err.message });
  }
};

// Get chef's performance metrics
exports.getChefPerformanceMetrics = async (req, res) => {
  try {
    const { id } = req.params;
    const { period = 'weekly' } = req.query; // 'daily', 'weekly', 'monthly'
    
    // Check if chef exists
    const chef = await Chef.findById(id);
    if (!chef) {
      return res.status(404).json({ message: "Chef not found" });
    }
    
    // Check if the requesting user is authorized to view this chef's metrics
    if (chef.userId && chef.userId.toString() !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ message: "Not authorized to view this chef's metrics" });
    }
    
    // Get the date range based on the period
    const now = new Date();
    let startDate;
    
    switch (period) {
      case 'daily':
        startDate = new Date(now.setHours(0, 0, 0, 0));
        break;
      case 'weekly':
        startDate = new Date(now.setDate(now.getDate() - now.getDay()));
        startDate.setHours(0, 0, 0, 0);
        break;
      case 'monthly':
        startDate = new Date(now.getFullYear(), now.getMonth(), 1);
        break;
      default:
        startDate = new Date(now.setDate(now.getDate() - 30)); // Default to last 30 days
    }
    
    // Get the orders
    const Order = require('../models/orderModel');
    const orders = await Order.find({
      chefId: id,
      createdAt: { $gte: startDate },
      status: { $nin: ['cancelled', 'rejected'] }
    }).lean();
    
    // Calculate metrics
    const totalOrders = orders.length;
    const totalRevenue = orders.reduce((sum, order) => sum + order.totalAmount, 0);
    const completedOrders = orders.filter(order => ['delivered', 'completed'].includes(order.status)).length;
    const completionRate = totalOrders > 0 ? (completedOrders / totalOrders) * 100 : 0;
    
    // Calculate average preparation time
    const ordersWithPrepTime = orders.filter(order => order.actualPreparationTime);
    const avgPrepTimeMinutes = ordersWithPrepTime.length > 0
      ? ordersWithPrepTime.reduce((sum, order) => sum + order.actualPreparationTime, 0) / ordersWithPrepTime.length
      : 0;
    
    // Get peak hours (hour with most orders)
    const hourCounts = {};
    orders.forEach(order => {
      const hour = new Date(order.createdAt).getHours();
      hourCounts[hour] = (hourCounts[hour] || 0) + 1;
    });
    
    const peakHours = Object.entries(hourCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([hour, count]) => {
        const formattedHour = hour % 12 || 12;
        const amPm = hour < 12 ? 'AM' : 'PM';
        return { 
          hour: `${formattedHour} ${amPm}`,
          count
        };
      });
    
    res.status(200).json({
      metrics: {
        period,
        totalOrders,
        totalRevenue,
        completedOrders,
        completionRate: parseFloat(completionRate.toFixed(2)),
        averagePreparationTime: Math.round(avgPrepTimeMinutes),
        peakHours
      }
    });
  } catch (err) {
    console.error('Error fetching chef performance metrics:', err);
    res.status(500).json({ message: "Failed to fetch performance metrics", error: err.message });
  }
};

// Get chef's customer analytics
exports.getChefCustomerAnalytics = async (req, res) => {
  try {
    const { id } = req.params;
    
    // Check if chef exists
    const chef = await Chef.findById(id);
    if (!chef) {
      return res.status(404).json({ message: "Chef not found" });
    }
    
    // Check if the requesting user is authorized to view this chef's analytics
    if (chef.userId && chef.userId.toString() !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ message: "Not authorized to view this chef's analytics" });
    }
    
    // Get orders from the last 3 months
    const threeMonthsAgo = new Date();
    threeMonthsAgo.setMonth(threeMonthsAgo.getMonth() - 3);
    
    const Order = require('../models/orderModel');
    const orders = await Order.find({
      chefId: id,
      createdAt: { $gte: threeMonthsAgo },
      status: { $nin: ['cancelled', 'rejected'] }
    }).populate('userId', '_id name').lean();
    
    // Calculate repeat customer rate
    const userOrderCounts = {};
    const itemPopularity = {};
    const orderHours = {};
    
    orders.forEach(order => {
      // Track user orders for repeat rate
      if (order.userId && order.userId._id) {
        const userId = order.userId._id.toString();
        userOrderCounts[userId] = (userOrderCounts[userId] || 0) + 1;
      }
      
      // Track item popularity
      order.items.forEach(item => {
        if (item.menuItem) {
          const menuItemId = item.menuItem.toString();
          itemPopularity[menuItemId] = (itemPopularity[menuItemId] || 0) + item.quantity;
        }
      });
      
      // Track order hours for patterns
      const orderHour = new Date(order.createdAt).getHours();
      orderHours[orderHour] = (orderHours[orderHour] || 0) + 1;
    });
    
    // Count repeat customers (more than 1 order)
    const totalCustomers = Object.keys(userOrderCounts).length;
    const repeatCustomers = Object.values(userOrderCounts).filter(count => count > 1).length;
    const repeatCustomerRate = totalCustomers > 0 ? (repeatCustomers / totalCustomers) * 100 : 0;
    
    // Get top 5 popular dishes
    const menuItemIds = Object.keys(itemPopularity);
    
    const menuItems = await MenuItem.find({
      _id: { $in: menuItemIds },
      chefId: id
    }).select('name photos').lean();
    
    const menuItemsMap = {};
    menuItems.forEach(item => {
      menuItemsMap[item._id.toString()] = item;
    });
    
    const popularDishes = Object.entries(itemPopularity)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([menuItemId, count]) => ({
        id: menuItemId,
        name: menuItemsMap[menuItemId]?.name || 'Unknown Item',
        photo: menuItemsMap[menuItemId]?.photos?.main || '',
        orderCount: count
      }));
    
    // Get peak ordering hours (top 3)
    const peakOrderHours = Object.entries(orderHours)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([hour, count]) => {
        const hourNum = parseInt(hour);
        const formattedHour = hourNum % 12 || 12;
        const amPm = hourNum < 12 ? 'AM' : 'PM';
        return {
          hour: `${formattedHour} ${amPm}`,
          count
        };
      });
    
    // Get feedback trends (positive/negative ratio)
    const Rating = require('../models/ratingModel');
    const ratings = await Rating.find({ chefId: id }).lean();
    
    const positiveFeedback = ratings.filter(r => r.rating >= 4).length;
    const negativeFeedback = ratings.filter(r => r.rating < 3).length;
    const neutralFeedback = ratings.length - positiveFeedback - negativeFeedback;
    
    res.status(200).json({
      analytics: {
        customerStats: {
          totalCustomers,
          repeatCustomers,
          repeatCustomerRate: parseFloat(repeatCustomerRate.toFixed(2))
        },
        popularDishes,
        orderPatterns: {
          peakHours: peakOrderHours
        },
        feedbackTrends: {
          positive: positiveFeedback,
          neutral: neutralFeedback,
          negative: negativeFeedback,
          total: ratings.length
        }
      }
    });
  } catch (err) {
    console.error('Error fetching chef customer analytics:', err);
    res.status(500).json({ message: "Failed to fetch customer analytics", error: err.message });
  }
};

// Get chef's inventory
exports.getChefInventory = async (req, res) => {
  try {
    const { id } = req.params;
    
    // Check if chef exists
    const chef = await Chef.findById(id);
    if (!chef) {
      return res.status(404).json({ message: "Chef not found" });
    }
    
    // Check if the requesting user is authorized to view this chef's inventory
    if (chef.userId && chef.userId.toString() !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ message: "Not authorized to view this chef's inventory" });
    }
    
    const ChefInventory = require('../models/inventoryModel');
    let inventory = await ChefInventory.findOne({ chefId: id });
    
    // If no inventory exists yet, create an empty one
    if (!inventory) {
      inventory = {
        chefId: id,
        items: [],
        lastStockCheck: new Date()
      };
    }
    
    // Calculate low stock items
    const lowStockItems = inventory.items.filter(
      item => item.quantity <= item.threshold
    );
    
    // Calculate expiring soon items (within 7 days)
    const today = new Date();
    const sevenDaysLater = new Date();
    sevenDaysLater.setDate(today.getDate() + 7);
    
    const expiringSoonItems = inventory.items.filter(
      item => item.expiryDate && item.expiryDate <= sevenDaysLater && item.expiryDate > today
    );
    
    // Calculate expired items
    const expiredItems = inventory.items.filter(
      item => item.expiryDate && item.expiryDate < today
    );
    
    // Group items by category
    const groupedByCategory = {};
    inventory.items.forEach(item => {
      if (!groupedByCategory[item.category]) {
        groupedByCategory[item.category] = [];
      }
      groupedByCategory[item.category].push(item);
    });
    
    res.status(200).json({
      inventory: {
        items: inventory.items,
        lastStockCheck: inventory.lastStockCheck,
        summary: {
          totalItems: inventory.items.length,
          lowStockItems: {
            count: lowStockItems.length,
            items: lowStockItems
          },
          expiringSoonItems: {
            count: expiringSoonItems.length,
            items: expiringSoonItems
          },
          expiredItems: {
            count: expiredItems.length,
            items: expiredItems
          }
        },
        categorized: groupedByCategory
      }
    });
  } catch (err) {
    console.error('Error fetching chef inventory:', err);
    res.status(500).json({ message: "Failed to fetch inventory", error: err.message });
  }
};

// Add inventory item
exports.addInventoryItem = async (req, res) => {
  try {
    const { id } = req.params;
    const itemData = req.body;
    
    // Check if chef exists
    const chef = await Chef.findById(id);
    if (!chef) {
      return res.status(404).json({ message: "Chef not found" });
    }
    
    // Check if the requesting user is authorized
    if (chef.userId && chef.userId.toString() !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ message: "Not authorized to modify this chef's inventory" });
    }
    
    // Validate required fields
    if (!itemData.name || !itemData.category || !itemData.quantity || !itemData.unit) {
      return res.status(400).json({
        message: "Please provide all required fields: name, category, quantity, unit"
      });
    }
    
    const ChefInventory = require('../models/inventoryModel');
    
    // Find or create inventory for this chef
    let inventory = await ChefInventory.findOne({ chefId: id });
    if (!inventory) {
      inventory = new ChefInventory({
        chefId: id,
        items: [],
        lastStockCheck: new Date()
      });
    }
    
    // Add the new item
    const newItem = {
      ...itemData,
      lastUpdated: new Date()
    };
    
    inventory.items.push(newItem);
    await inventory.save();
    
    res.status(201).json({
      message: "Inventory item added successfully",
      item: newItem
    });
  } catch (err) {
    console.error('Error adding inventory item:', err);
    res.status(500).json({ message: "Failed to add inventory item", error: err.message });
  }
};

// Update inventory item
exports.updateInventoryItem = async (req, res) => {
  try {
    const { id, itemId } = req.params;
    const itemData = req.body;
    
    // Check if chef exists
    const chef = await Chef.findById(id);
    if (!chef) {
      return res.status(404).json({ message: "Chef not found" });
    }
    
    // Check if the requesting user is authorized
    if (chef.userId && chef.userId.toString() !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ message: "Not authorized to modify this chef's inventory" });
    }
    
    const ChefInventory = require('../models/inventoryModel');
    
    // Find the inventory
    const inventory = await ChefInventory.findOne({ chefId: id });
    if (!inventory) {
      return res.status(404).json({ message: "Inventory not found for this chef" });
    }
    
    // Find the item to update
    const itemIndex = inventory.items.findIndex(item => item._id.toString() === itemId);
    if (itemIndex === -1) {
      return res.status(404).json({ message: "Item not found in inventory" });
    }
    
    // Update the item
    Object.assign(inventory.items[itemIndex], {
      ...itemData,
      lastUpdated: new Date()
    });
    
    await inventory.save();
    
    res.status(200).json({
      message: "Inventory item updated successfully",
      item: inventory.items[itemIndex]
    });
  } catch (err) {
    console.error('Error updating inventory item:', err);
    res.status(500).json({ message: "Failed to update inventory item", error: err.message });
  }
};

// Delete inventory item
exports.deleteInventoryItem = async (req, res) => {
  try {
    const { id, itemId } = req.params;
    
    // Check if chef exists
    const chef = await Chef.findById(id);
    if (!chef) {
      return res.status(404).json({ message: "Chef not found" });
    }
    
    // Check if the requesting user is authorized
    if (chef.userId && chef.userId.toString() !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ message: "Not authorized to modify this chef's inventory" });
    }
    
    const ChefInventory = require('../models/inventoryModel');
    
    // Find the inventory
    const inventory = await ChefInventory.findOne({ chefId: id });
    if (!inventory) {
      return res.status(404).json({ message: "Inventory not found for this chef" });
    }
    
    // Find the item to delete
    const itemIndex = inventory.items.findIndex(item => item._id.toString() === itemId);
    if (itemIndex === -1) {
      return res.status(404).json({ message: "Item not found in inventory" });
    }
    
    // Remove the item
    inventory.items.splice(itemIndex, 1);
    await inventory.save();
    
    res.status(200).json({
      message: "Inventory item deleted successfully"
    });
  } catch (err) {
    console.error('Error deleting inventory item:', err);
    res.status(500).json({ message: "Failed to delete inventory item", error: err.message });
  }
};

// Get chef dashboard overview
exports.getChefDashboardOverview = async (req, res) => {
  try {
    const { id } = req.params;
    
    // Check if chef exists
    const chef = await Chef.findById(id);
    if (!chef) {
      return res.status(404).json({ message: "Chef not found" });
    }
    
    // Check authorization
    if (chef.userId && chef.userId.toString() !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ message: "Not authorized to access this chef's dashboard" });
    }
    
    // Get today's date range
    const today = new Date();
    const startOfToday = new Date(today.setHours(0, 0, 0, 0));
    const endOfToday = new Date(today.setHours(23, 59, 59, 999));
    
    // Get yesterday's date range
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const startOfYesterday = new Date(yesterday.setHours(0, 0, 0, 0));
    const endOfYesterday = new Date(yesterday.setHours(23, 59, 59, 999));
    
    // Get current week and month ranges
    const startOfWeek = new Date();
    startOfWeek.setDate(startOfWeek.getDate() - startOfWeek.getDay());
    startOfWeek.setHours(0, 0, 0, 0);
    
    const startOfMonth = new Date();
    startOfMonth.setDate(1);
    startOfMonth.setHours(0, 0, 0, 0);
    
    // Get pending/active orders
    const pendingOrders = await Order.find({
      chefId: id,
      status: { $in: ['pending', 'preparing', 'ready'] }
    }).sort({ createdAt: -1 }).limit(5).populate('userId', 'name profilePicture').lean();
    
    // Get today's orders and revenue
    const todayOrders = await Order.find({
      chefId: id,
      createdAt: { $gte: startOfToday, $lte: endOfToday }
    }).lean();
    
    const todayRevenue = todayOrders.reduce((sum, order) => sum + order.totalAmount, 0);
    
    // Get yesterday's orders and revenue for comparison
    const yesterdayOrders = await Order.find({
      chefId: id,
      createdAt: { $gte: startOfYesterday, $lte: endOfYesterday }
    }).lean();
    
    const yesterdayRevenue = yesterdayOrders.reduce((sum, order) => sum + order.totalAmount, 0);
    
    // Calculate percentage changes
    const orderChangePercent = yesterdayOrders.length > 0 
      ? ((todayOrders.length - yesterdayOrders.length) / yesterdayOrders.length) * 100
      : todayOrders.length > 0 ? 100 : 0;
      
    const revenueChangePercent = yesterdayRevenue > 0
      ? ((todayRevenue - yesterdayRevenue) / yesterdayRevenue) * 100
      : todayRevenue > 0 ? 100 : 0;
    
    // Get week and month stats
    const weekOrders = await Order.find({
      chefId: id,
      createdAt: { $gte: startOfWeek }
    }).lean();
    
    const monthOrders = await Order.find({
      chefId: id,
      createdAt: { $gte: startOfMonth }
    }).lean();
    
    const weekRevenue = weekOrders.reduce((sum, order) => sum + order.totalAmount, 0);
    const monthRevenue = monthOrders.reduce((sum, order) => sum + order.totalAmount, 0);
    
    // Get inventory alerts
    const ChefInventory = require('../models/inventoryModel');
    const inventory = await ChefInventory.findOne({ chefId: id });
    
    let lowStockCount = 0;
    let expiringItemsCount = 0;
    
    if (inventory) {
      // Low stock count
      lowStockCount = inventory.items.filter(
        item => item.quantity <= item.threshold
      ).length;
      
      // Expiring soon (within 3 days)
      const threeDaysLater = new Date();
      threeDaysLater.setDate(threeDaysLater.getDate() + 3);
      
      expiringItemsCount = inventory.items.filter(
        item => item.expiryDate && item.expiryDate <= threeDaysLater && item.expiryDate > today
      ).length;
    }
    
    // Get recent ratings
    const recentRatings = await Rating.find({
      chefId: id
    }).sort({ createdAt: -1 }).limit(5)
      .populate('userId', 'name profilePicture')
      .populate('menuItemId', 'name photos')
      .lean();
    
    // Get popular menu items this week
    const popularItemsThisWeek = await Order.aggregate([
      {
        $match: {
          chefId: mongoose.Types.ObjectId(id),
          createdAt: { $gte: startOfWeek }
        }
      },
      { $unwind: '$items' },
      {
        $group: {
          _id: '$items.menuItem',
          name: { $first: '$items.name' },
          count: { $sum: '$items.quantity' }
        }
      },
      { $sort: { count: -1 } },
      { $limit: 3 }
    ]);
    
    // Get menu item details
    const menuItemIds = popularItemsThisWeek.map(item => item._id).filter(id => id);
    const menuItems = await MenuItem.find({
      _id: { $in: menuItemIds }
    }).select('name photos').lean();
    
    // Create a map for quick lookup
    const menuItemMap = {};
    menuItems.forEach(item => {
      menuItemMap[item._id.toString()] = item;
    });
    
    // Add photos to popular items
    const enhancedPopularItems = popularItemsThisWeek.map(item => {
      const menuItem = item._id ? menuItemMap[item._id.toString()] : null;
      return {
        id: item._id,
        name: item.name,
        count: item.count,
        photo: menuItem?.photos?.main || null
      };
    });
    
    // Format response
    res.status(200).json({
      dashboard: {
        pendingOrders: {
          count: pendingOrders.length,
          orders: pendingOrders
        },
        todayMetrics: {
          orders: {
            count: todayOrders.length,
            change: parseFloat(orderChangePercent.toFixed(2))
          },
          revenue: {
            amount: todayRevenue,
            change: parseFloat(revenueChangePercent.toFixed(2))
          }
        },
        weeklyMetrics: {
          orders: weekOrders.length,
          revenue: weekRevenue
        },
        monthlyMetrics: {
          orders: monthOrders.length,
          revenue: monthRevenue
        },
        inventoryAlerts: {
          lowStock: lowStockCount,
          expiringSoon: expiringItemsCount
        },
        recentActivity: {
          ratings: recentRatings
        },
        popularItems: enhancedPopularItems,
        chefStatus: {
          isAvailable: chef.isAvailable || false
        }
      }
    });
  } catch (err) {
    console.error('Error fetching chef dashboard overview:', err);
    res.status(500).json({ message: "Failed to fetch dashboard overview", error: err.message });
  }
};

// Update chef preferences and settings
exports.updateChefSettings = async (req, res) => {
  try {
    const { id } = req.params;
    const updates = req.body;
    
    // Check if chef exists
    const chef = await Chef.findById(id);
    if (!chef) {
      return res.status(404).json({ message: "Chef not found" });
    }
    
    // Check authorization
    if (chef.userId && chef.userId.toString() !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ message: "Not authorized to update this chef's settings" });
    }
    
    // Define allowed fields that can be updated
    const allowedFields = [
      'notifications',
      'preparationTimeConfig',
      'operatingHours',
      'accountInfo',
      'businessInfo'
    ];
    
    // Filter updates to only include allowed fields
    const sanitizedUpdates = {};
    for (const field of allowedFields) {
      if (updates.hasOwnProperty(field)) {
        sanitizedUpdates[field] = updates[field];
      }
    }
    
    // Handle specific field validations
    if (updates.notifications) {
      // Validate notification preferences
      const validNotificationKeys = ['email', 'push', 'sms', 'newOrder', 'orderStatus', 'ratings', 'promotions'];
      const invalidKeys = Object.keys(updates.notifications).filter(key => !validNotificationKeys.includes(key));
      
      if (invalidKeys.length > 0) {
        return res.status(400).json({
          message: "Invalid notification preference keys",
          invalidKeys
        });
      }
    }
    
    if (updates.operatingHours) {
      // Validate operating hours format
      const daysOfWeek = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
      
      for (const day of daysOfWeek) {
        if (updates.operatingHours[day]) {
          const dayData = updates.operatingHours[day];
          
          if (dayData.isOpen !== undefined && typeof dayData.isOpen !== 'boolean') {
            return res.status(400).json({
              message: `Invalid isOpen value for ${day}. Must be a boolean.`
            });
          }
          
          if (dayData.shifts && !Array.isArray(dayData.shifts)) {
            return res.status(400).json({
              message: `Shifts for ${day} must be an array`
            });
          }
          
          // Validate each shift
          if (dayData.shifts) {
            for (const [index, shift] of dayData.shifts.entries()) {
              if (!shift.open || !shift.close) {
                return res.status(400).json({
                  message: `Shift ${index} for ${day} must have open and close times`
                });
              }
              
              // Validate time format (HH:MM)
              const timeRegex = /^([01]?[0-9]|2[0-3]):[0-5][0-9]$/;
              if (!timeRegex.test(shift.open) || !timeRegex.test(shift.close)) {
                return res.status(400).json({
                  message: `Invalid time format for shift ${index} on ${day}. Use HH:MM format.`
                });
              }
            }
          }
        }
      }
    }
    
    // Update the chef document
    const updatedChef = await Chef.findByIdAndUpdate(
      id,
      { $set: sanitizedUpdates },
      { new: true, runValidators: true }
    );
    
    res.status(200).json({
      message: "Chef settings updated successfully",
      chef: {
        id: updatedChef._id,
        chefId: updatedChef.chefId,
        notifications: updatedChef.notifications,
        preparationTimeConfig: updatedChef.preparationTimeConfig,
        operatingHours: updatedChef.operatingHours,
        accountInfo: updatedChef.accountInfo,
        businessInfo: updatedChef.businessInfo
      }
    });
  } catch (err) {
    console.error('Error updating chef settings:', err);
    res.status(500).json({ message: "Failed to update chef settings", error: err.message });
  }
};

// Get chef detailed order analytics
exports.getChefOrderAnalytics = async (req, res) => {
  try {
    const { id } = req.params;
    const { timeRange = 'week' } = req.query; // 'day', 'week', 'month', 'year'
    
    // Check if chef exists
    const chef = await Chef.findById(id);
    if (!chef) {
      return res.status(404).json({ message: "Chef not found" });
    }
    
    // Check authorization
    if (chef.userId && chef.userId.toString() !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ message: "Not authorized to view this chef's analytics" });
    }
    
    // Calculate date range
    const now = new Date();
    let startDate = new Date();
    
    switch (timeRange) {
      case 'day':
        startDate.setHours(0, 0, 0, 0);
        break;
      case 'week':
        startDate.setDate(now.getDate() - 7);
        break;
      case 'month':
        startDate.setMonth(now.getMonth() - 1);
        break;
      case 'year':
        startDate.setFullYear(now.getFullYear() - 1);
        break;
      default:
        startDate.setDate(now.getDate() - 7); // Default to week
    }
    
    // Get orders in the date range
    const orders = await Order.find({
      chefId: id,
      createdAt: { $gte: startDate }
    }).sort({ createdAt: 1 }).lean();
    
    // Prepare data structures
    let dailyOrders = {};
    let hourlyDistribution = Array(24).fill(0);
    let dayOfWeekDistribution = Array(7).fill(0);
    let orderStatusCounts = {
      pending: 0,
      preparing: 0,
      ready: 0,
      pickedup: 0,
      delivered: 0,
      completed: 0,
      cancelled: 0,
      rejected: 0
    };
    let paymentMethodCounts = {};
    let totalRevenue = 0;
    let totalOrders = orders.length;
    let avgOrderValue = 0;
    let topMenuItems = {};
    
    // Process each order
    orders.forEach(order => {
      // Daily orders
      const dateKey = new Date(order.createdAt).toISOString().split('T')[0]; // YYYY-MM-DD
      if (!dailyOrders[dateKey]) {
        dailyOrders[dateKey] = {
          count: 0,
          revenue: 0
        };
      }
      dailyOrders[dateKey].count++;
      dailyOrders[dateKey].revenue += order.totalAmount;
      
      // Hourly distribution
      const hour = new Date(order.createdAt).getHours();
      hourlyDistribution[hour]++;
      
      // Day of week distribution (0 = Sunday, 6 = Saturday)
      const dayOfWeek = new Date(order.createdAt).getDay();
      dayOfWeekDistribution[dayOfWeek]++;
      
      // Order status
      if (orderStatusCounts.hasOwnProperty(order.status)) {
        orderStatusCounts[order.status]++;
      }
      
      // Payment method
      if (order.paymentMethod) {
        const method = order.paymentMethod;
        paymentMethodCounts[method] = (paymentMethodCounts[method] || 0) + 1;
      }
      
      // Revenue
      totalRevenue += order.totalAmount;
      
      // Menu items popularity
      if (order.items && Array.isArray(order.items)) {
        order.items.forEach(item => {
          if (item.menuItem) {
            const menuItemId = item.menuItem.toString();
            if (!topMenuItems[menuItemId]) {
              topMenuItems[menuItemId] = {
                count: 0,
                revenue: 0,
                name: item.name || 'Unknown Item',
                quantity: 0
              };
            }
            topMenuItems[menuItemId].count++;
            topMenuItems[menuItemId].revenue += (item.price * item.quantity);
            topMenuItems[menuItemId].quantity += item.quantity;
          }
        });
      }
    });
    
    // Calculate average order value
    avgOrderValue = totalOrders > 0 ? totalRevenue / totalOrders : 0;
    
    // Format top menu items
    const topMenuItemsList = Object.entries(topMenuItems)
      .map(([id, data]) => ({
        id,
        name: data.name,
        orderCount: data.count,
        totalQuantity: data.quantity,
        revenue: data.revenue
      }))
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5);
    
    // Format daily orders for chart (last 30 points based on time range)
    const dailyOrdersArray = Object.entries(dailyOrders)
      .map(([date, data]) => ({
        date,
        count: data.count,
        revenue: data.revenue
      }))
      .sort((a, b) => a.date.localeCompare(b.date));
    
    // Day names for chart labels
    const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const dayOfWeekData = dayOfWeekDistribution.map((count, index) => ({
      day: dayNames[index],
      count
    }));
    
    // Hour labels for chart
    const hourlyData = hourlyDistribution.map((count, index) => {
      const hour = index % 12 || 12;
      const amPm = index < 12 ? 'AM' : 'PM';
      return {
        hour: `${hour} ${amPm}`,
        count
      };
    });
    
    res.status(200).json({
      analytics: {
        summary: {
          totalOrders,
          totalRevenue,
          avgOrderValue: parseFloat(avgOrderValue.toFixed(2)),
          activeOrders: orderStatusCounts.pending + orderStatusCounts.preparing + orderStatusCounts.ready
        },
        trends: {
          dailyOrders: dailyOrdersArray,
          hourlyDistribution: hourlyData,
          dayOfWeekDistribution: dayOfWeekData
        },
        orderStatus: orderStatusCounts,
        paymentMethods: paymentMethodCounts,
        topMenuItems: topMenuItemsList
      }
    });
  } catch (err) {
    console.error('Error fetching chef order analytics:', err);
    res.status(500).json({ message: "Failed to fetch order analytics", error: err.message });
  }
};