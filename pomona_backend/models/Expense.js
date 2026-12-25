const mongoose = require('mongoose');

const expenseSchema = new mongoose.Schema({
  expenseDate: {
    type: String,
    required: true
  },
  category: {
    type: String,
    required: true,
    enum: [
      'Transport',
      'Utilities',
      'Marketing',
      'Rent',
      'Equipment & maintenance',
      'Fees & charges',
      'Other'
    ]
  },
  description: {
    type: String,
    required: true,
    trim: true,
    maxlength: 200
  },
  amount: {
    type: Number,
    required: true,
    min: 0
  }
}, { timestamps: true });

expenseSchema.index({ expenseDate: -1 });

module.exports = mongoose.model('Expense', expenseSchema);
