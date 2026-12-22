const mongoose = require('mongoose');
const Order = require('../models/Order');
const Product = require('../models/Product');
const StockHistory = require('../models/StockHistory');
const User = require('../models/User');
const mailer = require('../utils/mailer');

const validPaymentMethods = ['Mobile money', 'Cash on delivery', 'Bank payment'];
const sendError = (res, status, message) => res.status(status).json({ message });

exports.createOrder = async (req, res) => {
    const { orderItems, address, paymentMethod, contactPhone } = req.body;
    if (req.user.role !== 'customer') return sendError(res, 403, 'Only customer accounts can place orders.');
    if (!Array.isArray(orderItems) || orderItems.length < 1 || orderItems.length > 50) return sendError(res, 400, 'Add between 1 and 50 products to your order.');
    if (typeof address !== 'string' || address.trim().length < 5 || address.trim().length > 500) return sendError(res, 400, 'Enter a delivery address between 5 and 500 characters.');
    if (typeof contactPhone !== 'string' || !/^\+?[0-9\s()-]{9,20}$/.test(contactPhone.trim())) return sendError(res, 400, 'Enter a valid phone number for delivery updates.');
    if (!validPaymentMethods.includes(paymentMethod)) return sendError(res, 400, 'Choose a supported payment method.');

    const quantities = new Map();
    for (const item of orderItems) {
        if (!item || !mongoose.isValidObjectId(item.productId) || !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 10000) {
            return sendError(res, 400, 'Each product must have a valid ID and quantity.');
        }
        quantities.set(item.productId, (quantities.get(item.productId) || 0) + item.quantity);
    }

    try {
        const products = await Product.find({ _id: { $in: [...quantities.keys()] } });
        if (products.length !== quantities.size) return sendError(res, 400, 'One or more products are no longer available. Refresh the shop and try again.');
        const byId = new Map(products.map(product => [String(product._id), product]));
        const items = [...quantities].map(([id, quantity]) => {
            const product = byId.get(id);
            return { product: product._id, name: product.proName, price: product.price, quantity };
        });
        const totalPrice = items.reduce((total, item) => total + item.price * item.quantity, 0);
        if (!Number.isFinite(totalPrice) || totalPrice < 0) return sendError(res, 400, 'This order total is invalid. Please contact the shop.');

        const order = await Order.create({
            user: req.user._id,
            orderItems: items,
            address: address.trim(),
            contactPhone: contactPhone.trim(),
            paymentMethod,
            paymentStatus: 'Unpaid',
            totalPrice,
            status: 'Pending',
        });
        void mailer.sendOrderSubmitted({ to: req.user.email, name: req.user.userName, order })
            .catch(emailError => console.error('Order submission email failed:', emailError.message));
        return res.status(201).json({ message: 'Order submitted for shop approval. Stock will be checked when the shop accepts it.', order });
    } catch (error) {
        console.error('Order creation failed:', error);
        return sendError(res, 500, 'Could not place this order. Please try again.');
    }
};

exports.getUserOrders = async (req, res) => {
    if (req.user.role !== 'customer') return sendError(res, 403, 'Customer access only.');
    const orders = await Order.find({ user: req.user._id }).sort({ createdAt: -1 }).lean();
    res.json(orders);
};

exports.getAllOrders = async (req, res) => {
    if (req.user.role !== 'admin') return sendError(res, 403, 'Only stock managers can view all orders.');
    const orders = await Order.find().populate('user', 'userName email phone').sort({ createdAt: -1 }).lean();
    res.json(orders);
};

const cancelOrder = async (orderId, expectedStatus, actorId) => {
    // Pending orders have not reserved inventory, so cancellation is a single
    // compare-and-set and does not need a MongoDB transaction.
    if (expectedStatus === 'Pending') {
        const changed = await Order.findOneAndUpdate(
            { _id: orderId, status: 'Pending' },
            { $set: { status: 'Cancelled' } },
            { new: true }
        );
        if (!changed) throw Object.assign(new Error('This order was updated by someone else. Refresh and try again.'), { status: 409 });
        return changed;
    }

    if (mongoose.connection.client.topology.description.type === 'Single') {
        const changed = await Order.findOneAndUpdate(
            { _id: orderId, status: 'Processing' },
            { $set: { status: 'Cancelled' } },
            { new: true }
        );
        if (!changed) throw Object.assign(new Error('This order was updated by someone else. Refresh and try again.'), { status: 409 });
        const restored = [];
        try {
            for (const item of changed.orderItems) {
                const product = await Product.findByIdAndUpdate(item.product, { $inc: { quantity: item.quantity } }, { new: true });
                if (!product) continue;
                restored.push(item);
                await StockHistory.create({
                    product: product._id,
                    productName: item.name,
                    action: 'adjustment',
                    quantityChanged: item.quantity,
                    previousQuantity: product.quantity - item.quantity,
                    newQuantity: product.quantity,
                    reference: `Order #${changed._id}`,
                    reason: `Cancelled order #${changed._id}; stock restored`,
                    changedBy: actorId,
                });
            }
            return changed;
        } catch (error) {
            for (const item of restored) await Product.updateOne({ _id: item.product }, { $inc: { quantity: -item.quantity } });
            await Order.findOneAndUpdate({ _id: changed._id, status: 'Cancelled' }, { $set: { status: 'Processing' } });
            throw error;
        }
    }

    const session = await mongoose.startSession();
    let changed;
    try {
        await session.withTransaction(async () => {
            changed = await Order.findOneAndUpdate(
                { _id: orderId, status: expectedStatus },
                { $set: { status: 'Cancelled' } },
                { new: true, session }
            );
            if (!changed) throw Object.assign(new Error('This order was updated by someone else. Refresh and try again.'), { status: 409 });
            if (expectedStatus === 'Processing') for (const item of changed.orderItems) {
                const product = await Product.findByIdAndUpdate(item.product, { $inc: { quantity: item.quantity } }, { new: true, session });
                if (!product) continue;
                await StockHistory.create([{
                    product: product._id,
                    productName: item.name,
                    action: 'adjustment',
                    quantityChanged: item.quantity,
                    previousQuantity: product.quantity - item.quantity,
                    newQuantity: product.quantity,
                    reference: `Order #${changed._id}`,
                    reason: `Cancelled order #${changed._id}; stock restored`,
                    changedBy: actorId,
                }], { session });
            }
        });
        return changed;
    } finally {
        await session.endSession();
    }
};

exports.cancelMyOrder = async (req, res) => {
    if (req.user.role !== 'customer') return sendError(res, 403, 'Customer access only.');
    if (!mongoose.isValidObjectId(req.params.id)) return sendError(res, 400, 'Invalid order ID.');
    const order = await Order.findOne({ _id: req.params.id, user: req.user._id });
    if (!order) return sendError(res, 404, 'Order not found.');
    if (order.status !== 'Pending') return sendError(res, 409, 'Only pending orders can be cancelled. Contact the shop if you need help.');
    try {
        const changed = await cancelOrder(order._id, 'Pending', req.user._id);
        res.json({ message: 'Order cancelled.', order: changed });
    } catch (error) {
        sendError(res, error.status || 500, error.status ? error.message : 'Could not cancel this order. Please try again.');
    }
};

exports.updateOrderStatus = async (req, res) => {
    if (req.user.role !== 'admin') return sendError(res, 403, 'Only stock managers can update order status.');
    if (!mongoose.isValidObjectId(req.params.id)) return sendError(res, 400, 'Invalid order ID.');
    const { status } = req.body;
    if (!['Processing', 'Completed', 'Cancelled'].includes(status)) return sendError(res, 400, 'Choose Processing, Completed, or Cancelled.');
    const order = await Order.findById(req.params.id);
    if (!order) return sendError(res, 404, 'Order not found.');
    if (order.status === status) return res.json({ message: 'Order status is already set.', order });
    const allowed = { Pending: ['Processing', 'Cancelled'], Processing: ['Completed', 'Cancelled'], Completed: [], Cancelled: [] };
    if (!allowed[order.status]?.includes(status)) return sendError(res, 409, `An order marked ${order.status.toLowerCase()} cannot be changed to ${status.toLowerCase()}.`);
    if (status === 'Cancelled') {
        try {
            const changed = await cancelOrder(order._id, order.status, req.user._id);
            return res.json({ message: order.status === 'Pending' ? 'Order cancelled. No stock had been deducted.' : 'Order cancelled and stock restored.', order: changed });
        } catch (error) {
            return sendError(res, error.status || 500, error.status ? error.message : 'Could not cancel this order. Please try again.');
        }
    }
    if (status === 'Processing') {
        const topologyType = mongoose.connection.client.topology.description.type;
        if (topologyType === 'Single') {
            const reservations = [];
            let changed;
            const restoreReservations = async () => {
                for (const { item } of reservations) await Product.updateOne({ _id: item.product }, { $inc: { quantity: item.quantity } });
            };
            try {
                for (const item of order.orderItems) {
                    const product = await Product.findOneAndUpdate(
                        { _id: item.product, quantity: { $gte: item.quantity } },
                        { $inc: { quantity: -item.quantity } },
                        { new: true }
                    );
                    if (!product) {
                        await restoreReservations();
                        return sendError(res, 409, `There is not enough stock for ${item.name}. The order remains pending.`);
                    }
                    reservations.push({ item, previousQuantity: product.quantity + item.quantity, newQuantity: product.quantity });
                }
                changed = await Order.findOneAndUpdate({ _id: order._id, status: 'Pending' }, { $set: { status: 'Processing' } }, { new: true });
                if (!changed) {
                    await restoreReservations();
                    return sendError(res, 409, 'This order was updated by someone else. Refresh and try again.');
                }
                await StockHistory.insertMany(reservations.map(({ item, previousQuantity, newQuantity }) => ({
                    product: item.product,
                    productName: item.name,
                    action: 'order',
                    quantityChanged: -item.quantity,
                    previousQuantity,
                    newQuantity,
                    reference: `Order #${order._id}`,
                    reason: `Order #${order._id} approved by staff`,
                    changedBy: req.user._id,
                })));
                void User.findById(changed.user).select('email userName').then(customer => {
                    if (customer?.email) return mailer.sendOrderApproved({ to: customer.email, name: customer.userName, order: changed });
                }).catch(emailError => console.error(`Order approval email failed for ${changed._id}:`, emailError.message));
                return res.json({ message: 'Order approved and stock reserved.', order: changed });
            } catch (error) {
                if (changed) await Order.findOneAndUpdate({ _id: changed._id, status: 'Processing' }, { $set: { status: 'Pending' } });
                await restoreReservations();
                return sendError(res, error.status || 500, error.status ? error.message : 'Could not approve this order. Please try again.');
            }
        }
        const session = await mongoose.startSession();
        let changed;
        try {
            await session.withTransaction(async () => {
                const pendingOrder = await Order.findOne({ _id: order._id, status: 'Pending' }).session(session);
                if (!pendingOrder) throw Object.assign(new Error('This order was updated by someone else. Refresh and try again.'), { status: 409 });
                const reservations = [];
                for (const item of pendingOrder.orderItems) {
                    const product = await Product.findOneAndUpdate(
                        { _id: item.product, quantity: { $gte: item.quantity } },
                        { $inc: { quantity: -item.quantity } },
                        { new: true, session }
                    );
                    if (!product) throw Object.assign(new Error(`There is not enough stock for ${item.name}. The order remains pending.`), { status: 409 });
                    reservations.push({ item, previousQuantity: product.quantity + item.quantity, newQuantity: product.quantity });
                }
                changed = await Order.findOneAndUpdate({ _id: pendingOrder._id, status: 'Pending' }, { $set: { status: 'Processing' } }, { new: true, session });
                if (!changed) throw Object.assign(new Error('This order was updated by someone else. Refresh and try again.'), { status: 409 });
                await StockHistory.insertMany(reservations.map(({ item, previousQuantity, newQuantity }) => ({
                    product: item.product,
                    productName: item.name,
                    action: 'order',
                    quantityChanged: -item.quantity,
                    previousQuantity,
                    newQuantity,
                    reference: `Order #${pendingOrder._id}`,
                    reason: `Order #${pendingOrder._id} approved by staff`,
                    changedBy: req.user._id,
                })), { session });
            });
        } catch (error) {
            return sendError(res, error.status || 500, error.status ? error.message : 'Could not approve this order. Please try again.');
        } finally {
            await session.endSession();
        }
        void User.findById(changed.user).select('email userName').then(customer => {
            if (customer?.email) return mailer.sendOrderApproved({ to: customer.email, name: customer.userName, order: changed });
        }).catch(emailError => console.error(`Order approval email failed for ${changed._id}:`, emailError.message));
        return res.json({ message: 'Order approved and stock reserved.', order: changed });
    }
    const changed = await Order.findOneAndUpdate({ _id: order._id, status: order.status }, { $set: { status } }, { new: true });
    if (!changed) return sendError(res, 409, 'This order was updated by someone else. Refresh and try again.');
    res.json({ message: 'Order status updated.', order: changed });
};

exports.updatePaymentStatus = async (req, res) => {
    if (req.user.role !== 'admin') return sendError(res, 403, 'Only stock managers can update payment status.');
    if (!mongoose.isValidObjectId(req.params.id)) return sendError(res, 400, 'Invalid order ID.');
    if (req.body.paymentStatus !== 'Paid') return sendError(res, 400, 'Payment can only be marked as paid after the shop confirms receipt.');
    const order = await Order.findOneAndUpdate({ _id: req.params.id, status: { $ne: 'Cancelled' } }, { paymentStatus: 'Paid' }, { new: true, runValidators: true });
    if (!order) return sendError(res, 404, 'Order not found.');
    res.json({ message: 'Payment marked as received.', order });
};
