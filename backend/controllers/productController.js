const Product = require('../models/Product');
const StockHistory = require('../models/StockHistory');
const Order = require('../models/Order');

exports.addProduct = async (req, res) => {
    try {
        if(req.user.role !== 'admin') {
            return res.status(403).json({ message: 'Access denied. Only admins allowed.'});
        }

        const { name, description, category, price, quantity = 0, reorderLevel = 5, supplierName } = req.body;
        if (typeof name !== 'string' || !name.trim() || name.trim().length > 160) return res.status(400).json({ message: 'Enter a product name between 1 and 160 characters.' });
        if (description !== undefined && (typeof description !== 'string' || description.length > 2000)) return res.status(400).json({ message: 'Product description must be 2,000 characters or fewer.' });
        if (typeof price !== 'number' || !Number.isFinite(price) || price < 0) return res.status(400).json({ message: 'Price must be a valid non-negative amount.' });
        if (!Number.isSafeInteger(quantity) || quantity < 0) return res.status(400).json({ message: 'Initial stock must be a non-negative whole number' });
        if (!Number.isInteger(reorderLevel) || reorderLevel < 0) return res.status(400).json({ message: 'Replenishment alert level must be a non-negative whole number' });
        if (quantity > 0 && (typeof supplierName !== 'string' || !supplierName.trim())) {
            return res.status(400).json({ message: 'Seller name is required when adding initial stock' });
        }
        const newProduct = await Product.create({
            proName: name,
            description,
            category,
            price,
            quantity,
            reorderLevel,
            createdBy: req.user._id
        });
        try {
            await StockHistory.create({
                product: newProduct._id,
                productName: newProduct.proName,
                action: 'product_added',
                quantityChanged: quantity,
                previousQuantity: 0,
                newQuantity: quantity,
                reason: 'New product added to the catalog',
                supplierName: quantity > 0 ? supplierName.trim() : undefined,
                changedBy: req.user._id,
            });
        } catch (historyError) {
            await Product.findByIdAndDelete(newProduct._id);
            throw historyError;
        }
        res.status(201).json({ message: 'Product added successfully', product: newProduct });

    } catch (error) {
        res.status(500).json({ message: 'Server error: ' + error.message });
    }
};

exports.updateProduct = async (req, res) => {
    try {
        if (req.user.role !== 'admin') {
            return res.status(403).json({ message: 'Access denied.'});
        }

        const { id } = req.params;
        const product = await Product.findById(id);
        if(!product) return res.status(404).json({ message: 'Product not found.'});

        // Map form field names to schema field names
        const { name, description, category, price, quantity, reorderLevel } = req.body;
        if (quantity !== undefined) {
            return res.status(400).json({ message: 'Change quantities through the stock movement page so the seller and reason are recorded.' });
        }
        if (reorderLevel !== undefined && (!Number.isInteger(reorderLevel) || reorderLevel < 0)) {
            return res.status(400).json({ message: 'Replenishment alert level must be a non-negative whole number' });
        }
        if (name !== undefined && (typeof name !== 'string' || !name.trim() || name.trim().length > 160)) return res.status(400).json({ message: 'Enter a product name between 1 and 160 characters.' });
        if (description !== undefined && (typeof description !== 'string' || description.length > 2000)) return res.status(400).json({ message: 'Product description must be 2,000 characters or fewer.' });
        if (price !== undefined && (typeof price !== 'number' || !Number.isFinite(price) || price < 0)) return res.status(400).json({ message: 'Price must be a valid non-negative amount.' });
        const previous = {
            proName: product.proName,
            description: product.description,
            category: product.category,
            price: product.price,
            reorderLevel: product.reorderLevel,
        };
        const changedFields = [];
        
        if (name !== undefined && name !== product.proName) { product.proName = name; changedFields.push('name'); }
        if (description !== undefined && description !== product.description) { product.description = description; changedFields.push('description'); }
        if (category !== undefined && category !== product.category) { product.category = category; changedFields.push('category'); }
        if (price !== undefined && price !== product.price) { product.price = price; changedFields.push('price'); }
        if (reorderLevel !== undefined && reorderLevel !== product.reorderLevel) { product.reorderLevel = reorderLevel; changedFields.push('replenishment alert level'); }

        await product.save();
        if (changedFields.length) {
            try {
                await StockHistory.create({
                    product: product._id,
                    productName: product.proName,
                    action: 'product_updated',
                    quantityChanged: 0,
                    previousQuantity: product.quantity,
                    newQuantity: product.quantity,
                    reason: `Product details updated: ${changedFields.join(', ')}`,
                    changedBy: req.user._id,
                });
            } catch (historyError) {
                Object.assign(product, previous);
                await product.save();
                throw historyError;
            }
        }

        res.json({ message: 'Product updated', product });

    } catch (error) {
        res.status(500).json({ message: 'Server error: ' + error.message });
    }
};

exports.deleteProduct = async (req, res) => {
    try {
        if(req.user.role !== 'admin') {
            return res.status(403).json({ message: 'Access denied.'});
        }

        const product = await Product.findById(req.params.id);
        if (!product) return res.status(404).json({ message: 'Product not found.'});

        const activeOrder = await Order.exists({
            'orderItems.product': product._id,
            status: { $in: ['Pending', 'Processing'] },
        });
        if (activeOrder) return res.status(409).json({ message: 'This product is part of an active customer order. Complete or cancel those orders before removing it.' });

        const history = await StockHistory.create({
            product: product._id,
            productName: product.proName,
            action: 'product_deleted',
            quantityChanged: -product.quantity,
            previousQuantity: product.quantity,
            newQuantity: 0,
            reason: 'Product removed from the catalog',
            changedBy: req.user._id,
        });
        try {
            const removed = await Product.findByIdAndDelete(req.params.id);
            if (!removed) {
                await StockHistory.findByIdAndDelete(history._id);
                return res.status(404).json({ message: 'Product not found.' });
            }
        } catch (deleteError) {
            await StockHistory.findByIdAndDelete(history._id);
            throw deleteError;
        }

        res.json({ message: 'Product deleted', product });

    } catch (error) {
        res.status(500).json({ message: 'Server error: ' + error.message });
    }
};

exports.getAllProducts = async (req, res) => {
    try {
        if (req.user.role !== 'admin') return res.status(403).json({ message: 'Inventory access is restricted to stock managers.' });
        const products = await Product.find(); //.pupulate('createdBy','userName email');
        res.json(products);
    } catch (error) {
        res.status(500).json({ message: 'Server error: ' + error.message});
    }
};

exports.getPublicCatalog = async (_req, res) => {
    try {
        const products = await Product.find({}, 'proName description category price quantity createdAt')
            .sort({ proName: 1 }).lean();
        res.json(products.map(product => ({
            _id: product._id,
            name: product.proName,
            description: product.description || '',
            category: product.category || '',
            price: product.price,
            available: product.quantity > 0,
            createdAt: product.createdAt,
        })));
    } catch (error) {
        res.status(500).json({ message: 'Server error: ' + error.message });
    }
};

exports.getProductById = async (req, res) => {
    try {
        if (req.user.role !== 'admin') return res.status(403).json({ message: 'Inventory access is restricted to stock managers.' });
        const product = await Product.findById(req.params.id);
        if(!product) return res.status(404).json({ message: 'Product not found' });
        res.json(product);
    } catch (error) {
        res.status(500).json({ message: 'Server error: ' + error.message });
    }
}
