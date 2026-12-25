
// models/Order.js

const mongoose = require('mongoose');

const orderSchema = new mongoose.Schema({
  customerName: {
    type: String,
    required: true,
    trim: true
  },

  whatsappNumber: {
    type: String,
    required: true,
    trim: true
  },

  deliveryAddress: {
    type: String,
    required: true
  },

  deliveryDate: {
    type: String,
    required: true
  },

  items: [
    {
      id: String,
      name: String,
      quantity: Number,
      price: String,
      unitPrice: Number,
      description: String,
      category: String,
      size: String
    }
  ],

  subtotal: {
    type: Number,
    required: true
  },

  itemsSubtotal: {
    type: Number,
    default: 0
  },

  discounts: {
    everyday: { type: Number, default: 0 },
    bulk: { type: Number, default: 0 }
  },

  deliveryFee: {
    type: String,
    default: 'TBD'
  },

  totalAmount: {
    type: String,
    default: 'To be confirmed via WhatsApp'
  },

  status: {
    type: String,
    enum: [
      'Pending Delivery Quote',
      'Quote Sent',
      'Paid & Confirmed',
      'Delivered',
      'Cancelled'
    ],
    default: 'Pending Delivery Quote'
  },

  createdAt: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model('Order', orderSchema);
