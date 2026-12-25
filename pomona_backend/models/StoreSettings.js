const mongoose = require('mongoose');

const storeSettingsSchema = new mongoose.Schema({
  key: {
    type: String,
    default: 'store',
    unique: true
  },
  maxOrdersPerRound: {
    type: Number,
    default: 50,
    min: 1
  },
  products: [{
    id: { type: String, required: true },
    available: { type: Boolean, default: true }
  }]
});

module.exports = mongoose.model('StoreSettings', storeSettingsSchema);
