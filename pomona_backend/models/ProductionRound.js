const mongoose = require('mongoose');

const productionRoundSchema = new mongoose.Schema({
  deliveryDate: {
    type: String,
    required: true,
    unique: true
  },
  orderCount: {
    type: Number,
    default: 0,
    min: 0
  },
  productionCost: {
    type: Number,
    default: 0,
    min: 0
  }
});

module.exports = mongoose.model('ProductionRound', productionRoundSchema);
