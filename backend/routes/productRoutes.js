const express = require('express');
const router = express.Router();

const {
    addProduct, updateProduct, deleteProduct, getAllProducts, getProductById, getPublicCatalog
} = require('../controllers/productController');

const { protect } = require('../middleware/authMiddleware');

router.get('/catalog', getPublicCatalog);
router.get('/', protect, getAllProducts);
router.get('/:id', protect, getProductById);

router.post('/', protect, addProduct );
router.put('/:id',protect, updateProduct);
router.delete('/:id', protect, deleteProduct);

module.exports = router;
