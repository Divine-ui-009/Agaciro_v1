const mongoose = require('mongoose');

const productSchema = new mongoose.Schema({
    proName: { type: String, required: true, trim: true, minlength: 1, maxlength: 160 },
    description: { type: String, trim: true, maxlength: 2000, default: '' },
    category: { type: String, trim: true, default: '' },
    price: { type: Number, required: true, min: 0 },
    quantity: { type: Number, required: true, default: 0, min: 0, validate: Number.isSafeInteger },
    reorderLevel: { type: Number, required: true, default: 5, min: 0 },

    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Users', required: true },
    createdAt: { type: Date, default: Date.now },
}, { timestamps: true});

module.exports = mongoose.model('Products', productSchema);
