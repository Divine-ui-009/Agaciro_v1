const Product = require('../models/Product');
const StockHistory = require('../models/StockHistory');
const mongoose = require('mongoose');

const reductionReasons = {
    sale: 'Sale',
    damage: 'Damaged goods',
    expiry: 'Expired goods',
    internal_use: 'Internal use',
    correction: 'Stock correction',
    other: 'Other removal',
};

async function applyStockChange({ productId, operation, quantity, reason, supplierName, reasonType, buyerName, changedBy }) {
    if (!mongoose.isValidObjectId(productId)) throw Object.assign(new Error('Invalid product ID.'), { status: 400 });
    if (!['add', 'reduce'].includes(operation)) throw Object.assign(new Error('Operation must be either "add" or "reduce".'), { status: 400 });
    if (!Number.isSafeInteger(quantity) || quantity <= 0) throw Object.assign(new Error('Quantity must be a positive whole number.'), { status: 400 });
    if (operation === 'add' && (typeof supplierName !== 'string' || !supplierName.trim())) throw Object.assign(new Error('Supplier name is required when adding stock.'), { status: 400 });
    if (operation === 'reduce' && !Object.prototype.hasOwnProperty.call(reductionReasons, reasonType)) throw Object.assign(new Error('Choose a reason for removing stock.'), { status: 400 });
    if (operation === 'reduce' && reasonType === 'sale' && (typeof buyerName !== 'string' || !buyerName.trim())) throw Object.assign(new Error('Buyer name is required for a sale.'), { status: 400 });

    if (mongoose.connection.client.topology.description.type === 'Single') {
        const existing = await Product.findById(productId);
        if (!existing) throw Object.assign(new Error('Product not found.'), { status: 404 });
        const delta = operation === 'add' ? quantity : -quantity;
        if (!Number.isSafeInteger(existing.quantity + delta)) throw Object.assign(new Error('This stock change would exceed the supported quantity range.'), { status: 400 });
        const filter = { _id: productId, ...(delta < 0 ? { quantity: { $gte: quantity } } : {}) };
        const product = await Product.findOneAndUpdate(filter, { $inc: { quantity: delta } }, { new: true });
        if (!product) {
            const latest = await Product.findById(productId);
            if (!latest) throw Object.assign(new Error('Product not found.'), { status: 404 });
            throw Object.assign(new Error(`Cannot reduce by ${quantity}. Current stock is only ${latest.quantity} units.`), { status: 409 });
        }
        const previousQuantity = product.quantity - delta;
        const reasonText = operation === 'add'
            ? (typeof reason === 'string' && reason.trim() ? reason.trim() : `Stock received from ${supplierName.trim()}`)
            : [reductionReasons[reasonType], reasonType === 'sale' ? `Buyer: ${buyerName.trim()}` : '', typeof reason === 'string' ? reason.trim() : ''].filter(Boolean).join(' - ');
        try {
            await StockHistory.create({
                product: product._id,
                productName: product.proName,
                action: operation === 'add' ? 'restock' : reasonType === 'sale' ? 'sale' : 'adjustment',
                quantityChanged: delta,
                previousQuantity,
                newQuantity: product.quantity,
                reason: reasonText || 'Manual stock adjustment',
                supplierName: operation === 'add' ? supplierName.trim() : undefined,
                buyerName: operation === 'reduce' && reasonType === 'sale' ? buyerName.trim() : undefined,
                changedBy,
            });
        } catch (historyError) {
            await Product.updateOne({ _id: product._id }, { $inc: { quantity: -delta } });
            throw historyError;
        }
        return { product, quantityChanged: delta };
    }

    const session = await mongoose.startSession();
    let result;
    try {
        await session.withTransaction(async () => {
            const existing = await Product.findById(productId).session(session);
            if (!existing) throw Object.assign(new Error('Product not found.'), { status: 404 });
            const delta = operation === 'add' ? quantity : -quantity;
            const filter = { _id: productId, ...(delta < 0 ? { quantity: { $gte: quantity } } : {}) };
            const product = await Product.findOneAndUpdate(filter, { $inc: { quantity: delta } }, { new: true, session });
            if (!product) throw Object.assign(new Error(`Cannot reduce by ${quantity}. Current stock is only ${existing.quantity} units.`), { status: 409 });
            const previousQuantity = product.quantity - delta;
            const reasonText = operation === 'add'
                ? (typeof reason === 'string' && reason.trim() ? reason.trim() : `Stock received from ${supplierName.trim()}`)
                : [reductionReasons[reasonType], reasonType === 'sale' ? `Buyer: ${buyerName.trim()}` : '', typeof reason === 'string' ? reason.trim() : ''].filter(Boolean).join(' - ');
            await StockHistory.create([{
                product: product._id,
                productName: product.proName,
                action: operation === 'add' ? 'restock' : reasonType === 'sale' ? 'sale' : 'adjustment',
                quantityChanged: delta,
                previousQuantity,
                newQuantity: product.quantity,
                reason: reasonText || 'Manual stock adjustment',
                supplierName: operation === 'add' ? supplierName.trim() : undefined,
                buyerName: operation === 'reduce' && reasonType === 'sale' ? buyerName.trim() : undefined,
                changedBy,
            }], { session });
            result = { product, quantityChanged: delta };
        });
        return result;
    } finally {
        await session.endSession();
    }
}

exports.updateStock = async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ message: 'Only stock managers can update stock.' });
    try {
        const result = await applyStockChange({ ...req.body, changedBy: req.user._id });
        res.json({ message: 'Stock updated successfully.', ...result, operation: req.body.operation });
    } catch (error) {
        console.error('Stock update failed:', error);
        const message = error.status ? error.message : process.env.NODE_ENV === 'production' ? 'Could not update stock. Please try again.' : error.message;
        res.status(error.status || 500).json({ message });
    }
};
exports.getStockHistory = async (req, res) => {
    try {
        if (req.user.role !== 'admin') {
            return res.status(403).json({ message: 'Only admins can view stock history' });
        }

        const { startDate, endDate, productId, action, userId } = req.query;

        let filter = {};

        // Date filtering
        if (startDate || endDate) {
            filter.createdAt = {};
            if (startDate) {
                filter.createdAt.$gte = new Date(startDate);
            }
            if (endDate) {
                // Set end date to end of day
                const end = new Date(endDate);
                end.setHours(23, 59, 59, 999);
                filter.createdAt.$lte = end;
            }
        }

        // Product filtering
        if (productId) {
            filter.product = productId;
        }

        // Action filtering
        if (action) {
            filter.action = action;
        }

        if (userId) {
            if (!req.user.isSuperAdmin) return res.status(403).json({ message: 'Only the super admin can view another user’s activity' });
            if (!mongoose.isValidObjectId(userId)) return res.status(400).json({ message: 'Invalid user ID' });
            filter.changedBy = userId;
        }

        const history = await StockHistory.find(filter)
            .populate('product', 'proName')
            .populate('changedBy', 'userName email')
            .sort({ createdAt: -1 });

        res.json(history);

    } catch (error) {
        res.status(500).json({ message: 'Server error: ' + error.message });
    }
};

exports.recordStockChange = async (productId, productName, action, quantityChanged, previousQuantity, newQuantity, userId, reference, reason) => {
    try {
        await StockHistory.create({
            product: productId,
            productName,
            action,
            quantityChanged,
            previousQuantity,
            newQuantity,
            reference,
            reason: reason || `Stock ${action}`,
            changedBy: userId
        });
    } catch (error) {
        console.error('Error recording stock change:', error.message);
    }
};

exports.bulkRemoveStock = async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ message: 'Only stock managers can remove bulk stock.' });
    const { items } = req.body;
    if (!Array.isArray(items) || items.length === 0 || items.length > 100) return res.status(400).json({ message: 'Provide between 1 and 100 stock removal items.' });
    const results = [];
    const errors = [];
    for (const item of items) {
        try {
            const result = await applyStockChange({ ...item, operation: 'reduce', changedBy: req.user._id });
            results.push({ productId: result.product._id, productName: result.product.proName, quantityRemoved: item.quantity, newQuantity: result.product.quantity, status: 'success' });
        } catch (error) {
            errors.push({ productId: item?.productId, error: error.status ? error.message : 'Could not update this item.' });
        }
    }
    res.json({ message: 'Bulk stock removal completed.', results, errors, successCount: results.length, errorCount: errors.length });
};
