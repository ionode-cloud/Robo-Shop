const mongoose = require('mongoose');
const Category = require('../models/Category');
const { emitUpdate } = require('../config/socket');
const { escapeRegex, isValidObjectId, asCleanString, sendServerError } = require('../utils/securityHelpers');

// ── Get all categories ──────────────────────────
exports.getCategories = async (req, res) => {
  try {
    const categories = await Category.find().sort({ sortOrder: 1, name: 1 });
    res.json({ success: true, categories });
  } catch (err) {
    return sendServerError(res, err, 'Category operation failed');
  }
};

// ── Create category ─────────────────────────────
exports.createCategory = async (req, res) => {
  try {
    const name = asCleanString(req.body.name, 80);
    if (!name) return res.status(400).json({ success: false, message: 'Category name is required' });
    const exists = await Category.findOne({ name: mongoose.trusted({ $regex: new RegExp(`^${escapeRegex(name)}$`, 'i') }) });
    if (exists) return res.status(400).json({ success: false, message: 'Category already exists' });
    const category = await Category.create({ name });
    emitUpdate('categories_update', { action: 'create', categoryId: category._id });
    res.status(201).json({ success: true, category });
  } catch (err) {
    return sendServerError(res, err, 'Category operation failed');
  }
};

// ── Update category name ────────────────────────
exports.updateCategory = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) return res.status(400).json({ success: false, message: 'Invalid category ID' });
    const name = asCleanString(req.body.name, 80);
    if (!name) return res.status(400).json({ success: false, message: 'Category name is required' });
    const category = await Category.findByIdAndUpdate(
      req.params.id,
      { name },
      { new: true, runValidators: true }
    );
    if (!category) return res.status(404).json({ success: false, message: 'Category not found' });
    emitUpdate('categories_update', { action: 'update', categoryId: category._id });
    res.json({ success: true, category });
  } catch (err) {
    return sendServerError(res, err, 'Category operation failed');
  }
};

// ── Delete category ─────────────────────────────
exports.deleteCategory = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) return res.status(400).json({ success: false, message: 'Invalid category ID' });
    const category = await Category.findByIdAndDelete(req.params.id);
    if (!category) return res.status(404).json({ success: false, message: 'Category not found' });
    emitUpdate('categories_update', { action: 'delete', categoryId: req.params.id });
    res.json({ success: true, message: 'Category deleted' });
  } catch (err) {
    return sendServerError(res, err, 'Category operation failed');
  }
};

// ── Add subcategory ─────────────────────────────
exports.addSubcategory = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) return res.status(400).json({ success: false, message: 'Invalid category ID' });
    const name = asCleanString(req.body.name, 80);
    if (!name) return res.status(400).json({ success: false, message: 'Subcategory name is required' });
    const category = await Category.findById(req.params.id);
    if (!category) return res.status(404).json({ success: false, message: 'Category not found' });
    const exists = category.subcategories.some(s => s.name.toLowerCase() === name.toLowerCase());
    if (exists) return res.status(400).json({ success: false, message: 'Subcategory already exists' });
    category.subcategories.push({ name });
    await category.save();
    emitUpdate('categories_update', { action: 'sub_add', categoryId: category._id });
    res.json({ success: true, category });
  } catch (err) {
    return sendServerError(res, err, 'Category operation failed');
  }
};

// ── Update subcategory name ─────────────────────
exports.updateSubcategory = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id) || !isValidObjectId(req.params.subId)) {
      return res.status(400).json({ success: false, message: 'Invalid category or subcategory ID' });
    }
    const name = asCleanString(req.body.name, 80);
    if (!name) return res.status(400).json({ success: false, message: 'Subcategory name is required' });
    const category = await Category.findById(req.params.id);
    if (!category) return res.status(404).json({ success: false, message: 'Category not found' });
    const sub = category.subcategories.id(req.params.subId);
    if (!sub) return res.status(404).json({ success: false, message: 'Subcategory not found' });
    sub.name = name;
    await category.save();
    emitUpdate('categories_update', { action: 'sub_update', categoryId: category._id });
    res.json({ success: true, category });
  } catch (err) {
    return sendServerError(res, err, 'Category operation failed');
  }
};

// ── Delete subcategory ──────────────────────────
exports.deleteSubcategory = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id) || !isValidObjectId(req.params.subId)) {
      return res.status(400).json({ success: false, message: 'Invalid category or subcategory ID' });
    }
    const category = await Category.findById(req.params.id);
    if (!category) return res.status(404).json({ success: false, message: 'Category not found' });
    category.subcategories = category.subcategories.filter(
      s => s._id.toString() !== req.params.subId
    );
    await category.save();
    emitUpdate('categories_update', { action: 'sub_delete', categoryId: category._id });
    res.json({ success: true, category });
  } catch (err) {
    return sendServerError(res, err, 'Category operation failed');
  }
};

// ── Reorder categories ───────────────────────────
exports.reorderCategories = async (req, res) => {
  try {
    const { categoryIds } = req.body;
    if (!categoryIds || !Array.isArray(categoryIds) || categoryIds.some((id) => !isValidObjectId(String(id)))) {
      return res.status(400).json({ success: false, message: 'Invalid categoryIds list' });
    }
    const bulkOps = categoryIds.map((id, index) => ({
      updateOne: {
        filter: { _id: id },
        update: { $set: { sortOrder: index } }
      }
    }));
    await Category.bulkWrite(bulkOps);
    emitUpdate('categories_update', { action: 'reorder' });
    res.json({ success: true, message: 'Categories reordered successfully' });
  } catch (err) {
    return sendServerError(res, err, 'Category operation failed');
  }
};

// ── Reorder subcategories ────────────────────────
exports.reorderSubcategories = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) return res.status(400).json({ success: false, message: 'Invalid category ID' });
    const { subcategoryIds } = req.body;
    if (!subcategoryIds || !Array.isArray(subcategoryIds) || subcategoryIds.some((id) => !isValidObjectId(String(id)))) {
      return res.status(400).json({ success: false, message: 'Invalid subcategoryIds list' });
    }
    const category = await Category.findById(req.params.id);
    if (!category) return res.status(404).json({ success: false, message: 'Category not found' });
    
    const map = {};
    category.subcategories.forEach(sub => {
      map[sub._id.toString()] = sub;
    });
    
    const sorted = subcategoryIds.map(id => map[id]).filter(Boolean);
    category.subcategories.forEach(sub => {
      if (!subcategoryIds.includes(sub._id.toString())) {
        sorted.push(sub);
      }
    });
    
    category.subcategories = sorted;
    await category.save();
    emitUpdate('categories_update', { action: 'sub_reorder', categoryId: category._id });
    res.json({ success: true, category });
  } catch (err) {
    return sendServerError(res, err, 'Category operation failed');
  }
};
