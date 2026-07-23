const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const Product = require('../models/Product');
const adminAuth = require('../middleware/auth');

const router = express.Router();

// ─── Multer Storage Configuration ────────────────────────────────────────────
const uploadsDir = path.join(__dirname, '..', 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (_req, file, cb) => {
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    const ext = path.extname(file.originalname);
    cb(null, `product-${uniqueSuffix}${ext}`);
  },
});

const fileFilter = (_req, file, cb) => {
  const allowed = /jpeg|jpg|png|gif|webp/;
  const isValid =
    allowed.test(path.extname(file.originalname).toLowerCase()) &&
    allowed.test(file.mimetype);

  if (isValid) {
    cb(null, true);
  } else {
    cb(new Error('Only image files (jpeg, jpg, png, gif, webp) are allowed.'));
  }
};

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB limit
});

// ─── PUBLIC ROUTES ────────────────────────────────────────────────────────────

/**
 * GET /api/products
 * Returns all products sorted by newest first (public).
 */
router.get('/', async (req, res) => {
  try {
    const products = await Product.find().sort({ createdAt: -1 });
    res.status(200).json({ success: true, count: products.length, data: products });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error fetching products.' });
  }
});

/**
 * GET /api/products/:id
 * Returns a single product by ID (public).
 */
router.get('/:id', async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) {
      return res.status(404).json({ success: false, message: 'Product not found.' });
    }
    res.status(200).json({ success: true, data: product });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error fetching product.' });
  }
});

// ─── ADMIN ROUTES (protected) ─────────────────────────────────────────────────

/**
 * POST /api/products
 * Creates a new product with an uploaded image. (Admin only)
 */
router.post('/', adminAuth, upload.single('image'), async (req, res) => {
  try {
    const { title, affiliateLink } = req.body;

    if (!req.file) {
      return res.status(400).json({ success: false, message: 'Product image is required.' });
    }
    if (!title || !affiliateLink) {
      return res
        .status(400)
        .json({ success: false, message: 'Title and affiliate link are required.' });
    }

    // Build the public URL for the uploaded image
    const imageUrl = `/uploads/${req.file.filename}`;

    const product = await Product.create({ title, imageUrl, affiliateLink });

    res.status(201).json({ success: true, data: product });
  } catch (error) {
    if (error.name === 'ValidationError') {
      const messages = Object.values(error.errors).map((e) => e.message);
      return res.status(400).json({ success: false, message: messages.join(', ') });
    }
    res.status(500).json({ success: false, message: 'Server error creating product.' });
  }
});

/**
 * DELETE /api/products/:id
 * Deletes a product and its associated image file. (Admin only)
 */
router.delete('/:id', adminAuth, async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);

    if (!product) {
      return res.status(404).json({ success: false, message: 'Product not found.' });
    }

    // Remove the image file from disk
    const imagePath = path.join(__dirname, '..', product.imageUrl);
    if (fs.existsSync(imagePath)) {
      fs.unlinkSync(imagePath);
    }

    await product.deleteOne();

    res.status(200).json({ success: true, message: 'Product deleted successfully.' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error deleting product.' });
  }
});

/**
 * PUT /api/products/:id
 * Updates a product's title and/or affiliateLink (and optionally the image). (Admin only)
 */
router.put('/:id', adminAuth, upload.single('image'), async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) {
      return res.status(404).json({ success: false, message: 'Product not found.' });
    }

    const { title, affiliateLink } = req.body;
    if (title) product.title = title;
    if (affiliateLink) product.affiliateLink = affiliateLink;

    if (req.file) {
      // Delete old image
      const oldPath = path.join(__dirname, '..', product.imageUrl);
      if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
      product.imageUrl = `/uploads/${req.file.filename}`;
    }

    await product.save();
    res.status(200).json({ success: true, data: product });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error updating product.' });
  }
});

module.exports = router;
