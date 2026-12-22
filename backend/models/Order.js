const mongoose = require('mongoose');

const orderItemSchema = new mongoose.Schema({
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Products', required: true },
    name: { type: String, required: true },
    price: { type: Number, required: true, min: 0 },
    quantity: { type: Number, required: true, min: 1 },
});

const orderSchema = new mongoose.Schema({
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'Users', required: true, index: true },
    orderItems: { type: [orderItemSchema], required: true, validate: value => value.length > 0 },
    address: { type: String, required: true, trim: true, maxlength: 500 },
    contactPhone: { type: String, required: true, trim: true },
    paymentMethod: { type: String, enum: ['Mobile money', 'Cash on delivery', 'Bank payment'], required: true },
    paymentStatus: { type: String, enum: ['Unpaid', 'Paid'], default: 'Unpaid' },
    totalPrice: { type: Number, required: true, min: 0 },
    status: { type: String, enum: ['Pending', 'Processing', 'Completed', 'Cancelled'], default: 'Pending' },
}, { timestamps: true });

module.exports = mongoose.model('Orders', orderSchema);
