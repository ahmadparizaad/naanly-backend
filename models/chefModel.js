const mongoose = require('mongoose');
const shortid = require('shortid'); // For generating short IDs

const chefSchema = new mongoose.Schema({
  // MongoDB will automatically generate the _id field as ObjectId
  
  chefId: {
    type: String,
    default: () => `CHEF${shortid.generate().toUpperCase()}`,
    unique: true,
    index: true
  },
  name: { 
    type: String,
    required: false
  },
  kitchenName: {
    type: String,
    required: false
  },
  bio: {
    type: String,
    required: false
  },
  specialities: {
    type: [String],
    required: false
  },
  cuisines: {
    type: [String],
    required: false
  },
  isVegOnly: {
    type: Boolean,
    required: false
  },
  eatingPreference: {
    type: String,
    enum: ['pure-veg-only', 'veg-from-anywhere', 'vegetarian', 'non-vegetarian', 'vegetarian-fried'],
    required: false
  },
  experience: {
    type: Number, // years of experience
    required: false
  },
  rating: {
    type: Number,
    default: 0,
    min: 0,
    max: 5
  },
  totalRatings: {
    type: Number,
    default: 0
  },
  sales: {
    totalOrders: {
      type: Number,
      default: 0
    },
    totalRevenue: {
      type: Number,
      default: 0
    },
    weeklyOrders: {
      type: Number,
      default: 0
    },
    weeklyRevenue: {
      type: Number,
      default: 0
    },
    monthlyOrders: {
      type: Number,
      default: 0
    },
    monthlyRevenue: {
      type: Number,
      default: 0
    }
  },
  verification: {
    isVerified: {
      type: Boolean,
      default: false
    },
    verifiedAt: {
      type: Date,
      default: null
    },
    documents: {
      identityProof: String,
      addressProof: String,
      certifications: [String],
      foodHandlingLicense: String
    }
  },
  profilePicture: {
    type: String,
    default: ""
  },
  coverPhoto: {
    type: String,
    default: ""
  },
  kitchenImages: [String],
  location: {
    type: {
      type: String,
      enum: ['Point'],
      default: 'Point',
      required: false
    },
    coordinates: {
      type: [Number], // [lng, lat]
      required: false,
      validate: {
        validator: function (v) {
          return Array.isArray(v) ? v.length === 2 && v.every(Number.isFinite) : true;
        },
        message: 'Coordinates must be an array of [lng, lat]'
      }
    },
    address: {
      street: String,
      city: String,
      state: String,
      pincode: String,
      landmark: String
    }
  },
  serviceArea: {
    radius: {
      type: Number, // in kilometers
      default: 5
    }
  },
  availability: {
    monday: { available: Boolean, hours: [String] },
    tuesday: { available: Boolean, hours: [String] },
    wednesday: { available: Boolean, hours: [String] },
    thursday: { available: Boolean, hours: [String] },
    friday: { available: Boolean, hours: [String] },
    saturday: { available: Boolean, hours: [String] },
    sunday: { available: Boolean, hours: [String] }
  },
  filters: {
    priceRange: [Number],
    tags: [String],
    specialDiets: [String] // e.g., keto, gluten-free, low-carb
  },
  isActive: {
    type: Boolean,
    default: true
  },
  isAvailable: {
    type: Boolean,
    default: true,
    description: "Controls if chef is currently taking orders (ON/OFF toggle)"
  },
  leadTime: {
    type: Number, // preparation time in minutes
    default: 60
  },
  joinedOn: {
    type: Date,
    default: Date.now
  },
  contactInfo: {
    phone: { type: String, required: false, unique: true, sparse: true },
    email: { type: String, required: false },
    whatsapp: { type: String, required: false }
  },
  documents: {
    fssaiLicense: { type: String, required: false },
    gstNumber: { type: String, required: false },
    panDetails: { type: String, required: false },
    panNumber: { type: String, required: false },
    photoIdentity: { type: String, required: false },
    statementOrPassbook: { type: String, required: false },
    identityProof: { type: String, required: false },
    addressProof: { type: String, required: false },
    certifications: { type: [String], required: false },
    foodHandlingLicense: { type: String, required: false }
  },
  accountDetails: {
    accountName: { type: String, required: false },
    accountNumber: { type: String, required: false },
    ifscCode: { type: String, required: false }
  },
  menuFile: { type: String, required: false, default: "" },
  description: { type: String, required: false },
  pricing: { type: String, required: false },
  dishInfo: { type: String, required: false },
  eSignature: { type: String, required: false },
  onboardingStatus: { type: String, required: false, default: 'Pending' },
  agreementAccepted: { type: Boolean, required: false, default: false }
}, {
  timestamps: true,
  // This ensures that MongoDB's ObjectId is always generated
  _id: true
});

// Indexes for efficient querying
chefSchema.index({ location: '2dsphere' });
chefSchema.index({ name: 1 }); // for name search
chefSchema.index({ kitchenName: 1 }); // for kitchen name search
chefSchema.index({ specialities: 1 }); // for specialities search
chefSchema.index({ 'verification.isVerified': 1 }); // for verified chef filtering
chefSchema.index({ rating: -1 }); // for sorting by rating

// Install shortid as a dependency
// npm install shortid

module.exports = mongoose.model('Chef', chefSchema);