import { useState, useEffect, useMemo, useCallback, Fragment } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FiSearch, FiBox, FiAlertTriangle, FiCheck, FiRefreshCw,
  FiSliders, FiPlus, FiDollarSign, FiTag, FiLayers,
  FiSave, FiCheckCircle, FiArrowUpRight, FiEdit2
} from 'react-icons/fi';
import api, { getMediaUrl } from '../../lib/api';
import { getSocket } from '../../lib/socket';
import AdminHeader from '../../components/admin/AdminHeader';
import AdminPagination from '../../components/admin/AdminPagination';
import AdminExcelExport from '../../components/admin/AdminExcelExport';
import { downloadExcelWorkbook, formatExcelDateTime } from '../../utils/excelExport';
import RoboLoader from '../../components/ui/RoboLoader';
import { matchesFlexibleSearch } from '../../utils/searchMatch';

export default function AdminRestock() {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filters & Tabs
  const [activeTab, setActiveTab] = useState('all'); // 'all' | 'low_stock' | 'out_of_stock'
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [sortBy, setSortBy] = useState('stock_asc'); // 'stock_asc' | 'stock_desc' | 'price_asc' | 'price_desc' | 'name_asc'
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(25);

  // Draft edits tracking: { [productId]: { stockQty, price, oldPrice, discount, isDirty, saving, success } }
  const [edits, setEdits] = useState({});

  // Selection for bulk actions
  const [selectedIds, setSelectedIds] = useState([]);
  const [bulkSaving, setBulkSaving] = useState(false);

  // Toast alert state
  const [toast, setToast] = useState({ show: false, message: '', type: 'success' });

  const showToast = useCallback((message, type = 'success') => {
    setToast({ show: true, message, type });
    setTimeout(() => {
      setToast(prev => ({ ...prev, show: false }));
    }, 3500);
  }, []);

  const fetchInitialData = useCallback(async () => {
    try {
      setLoading(true);
      const [prodRes, catRes] = await Promise.all([
        api.get('/products?limit=1000'),
        api.get('/categories')
      ]);

      const prods = prodRes.data.products || [];
      setProducts(prods);
      setCategories(catRes.data.categories || []);

      // Initialize edits state map
      const initialEdits = {};
      prods.forEach(p => {
        initialEdits[p._id] = {
          stockQty: p.stockQty !== undefined ? p.stockQty : 0,
          price: p.price || 0,
          oldPrice: p.oldPrice || p.price || 0,
          discount: p.discount || 0,
          sides: (p.sides || []).map(s => ({
            name: s.name,
            price: s.price,
            oldPrice: s.oldPrice || 0,
            stockQty: s.stockQty !== undefined ? s.stockQty : 50
          })),
          isDirty: false,
          saving: false,
          success: false
        };
      });
      setEdits(initialEdits);
    } catch (err) {
      console.error('Error fetching restock data:', err);
      showToast('Failed to fetch inventory data', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchInitialData();

    // Socket real-time updates
    const socket = getSocket();
    const handleUpdate = () => {
      fetchInitialData();
    };
    socket.on('products_update', handleUpdate);
    return () => {
      socket.off('products_update', handleUpdate);
    };
  }, [fetchInitialData]);

  // Handlers for individual draft editing
  const handleEditChange = (id, field, value) => {
    setEdits(prev => {
      const current = prev[id] || { stockQty: 0, price: 0, oldPrice: 0, discount: 0 };
      let updated = { ...current, [field]: value, isDirty: true, success: false };

      // Auto compute price & discount relationship
      if (field === 'oldPrice') {
        const mrp = Number(value) || 0;
        const pr = Number(current.price) || 0;
        if (mrp > pr && mrp > 0) {
          updated.discount = Math.round(((mrp - pr) / mrp) * 100);
        } else {
          updated.discount = 0;
        }
      } else if (field === 'price') {
        const pr = Number(value) || 0;
        const mrp = Number(current.oldPrice) || pr;
        if (mrp > pr && mrp > 0) {
          updated.discount = Math.round(((mrp - pr) / mrp) * 100);
        } else {
          updated.discount = 0;
        }
      } else if (field === 'discount') {
        const disc = Number(value) || 0;
        const mrp = Number(current.oldPrice) || Number(current.price) || 0;
        if (mrp > 0) {
          updated.price = Math.round(mrp - (mrp * disc) / 100);
        }
      } else if (field === 'stockQty') {
        updated.stockQty = Math.max(0, Number(value) || 0);
      }

      return { ...prev, [id]: updated };
    });
  };

  const handleAddStockQuick = (id, amount) => {
    setEdits(prev => {
      const current = prev[id] || { stockQty: 0, price: 0, oldPrice: 0, discount: 0 };
      const newQty = Math.max(0, (Number(current.stockQty) || 0) + amount);
      return {
        ...prev,
        [id]: {
          ...current,
          stockQty: newQty,
          isDirty: true,
          success: false
        }
      };
    });
  };

  const handleSideEditChange = (id, sideIdx, field, value) => {
    setEdits(prev => {
      const current = prev[id];
      if (!current) return prev;
      const updatedSides = (current.sides || []).map((s, i) =>
        i === sideIdx ? { ...s, [field]: field === 'name' ? value : Math.max(0, Number(value) || 0) } : s
      );
      return {
        ...prev,
        [id]: {
          ...current,
          sides: updatedSides,
          isDirty: true,
          success: false
        }
      };
    });
  };

  // Save single product changes
  const saveProduct = async (product) => {
    const edit = edits[product._id];
    if (!edit) return;

    try {
      setEdits(prev => ({
        ...prev,
        [product._id]: { ...prev[product._id], saving: true }
      }));

      const payload = {
        stockQty: Number(edit.stockQty),
        price: Number(edit.price),
        oldPrice: Number(edit.oldPrice),
        discount: Number(edit.discount),
        sides: (edit.sides || []).map(s => ({
          name: s.name,
          price: Number(s.price),
          oldPrice: Number(s.oldPrice) || null,
          stockQty: s.stockQty !== undefined ? Number(s.stockQty) : 50
        }))
      };

      const res = await api.put(`/products/${product._id}`, payload);

      if (res.data?.pendingApproval) {
        setEdits(prev => ({
          ...prev,
          [product._id]: { ...prev[product._id], saving: false }
        }));
        showToast(res.data.message || 'Update submitted for Admin approval.');
        return;
      }

      if (res.data.success && res.data.product) {
        const updatedProduct = res.data.product;

        // Update main product list
        setProducts(prev => prev.map(p => p._id === updatedProduct._id ? updatedProduct : p));

        // Update edits state
        setEdits(prev => ({
          ...prev,
          [product._id]: {
            stockQty: updatedProduct.stockQty,
            price: updatedProduct.price,
            oldPrice: updatedProduct.oldPrice || updatedProduct.price,
            discount: updatedProduct.discount || 0,
            isDirty: false,
            saving: false,
            success: true
          }
        }));

        showToast(`Updated "${updatedProduct.name}" (Stock: ${updatedProduct.stockQty}, Price: ₹${updatedProduct.price})`);

        setTimeout(() => {
          setEdits(prev => ({
            ...prev,
            [product._id]: { ...prev[product._id], success: false }
          }));
        }, 3000);
      }
    } catch (err) {
      console.error('Failed to save product restock:', err);
      showToast(err.response?.data?.message || 'Error updating product', 'error');
      setEdits(prev => ({
        ...prev,
        [product._id]: { ...prev[product._id], saving: false }
      }));
    }
  };

  // Save all dirty items
  const saveAllDirty = async () => {
    const dirtyIds = Object.keys(edits).filter(id => edits[id]?.isDirty);
    if (dirtyIds.length === 0) {
      showToast('No changed items to save', 'info');
      return;
    }

    setBulkSaving(true);
    let successCount = 0;

    for (const id of dirtyIds) {
      const prod = products.find(p => p._id === id);
      if (prod) {
        await saveProduct(prod);
        successCount++;
      }
    }

    setBulkSaving(false);
    showToast(`Successfully saved ${successCount} products!`);
  };

  // Product Counts & Badges
  const stats = useMemo(() => {
    const total = products.length;
    const lowStock = products.filter(p => (p.stockQty !== undefined ? p.stockQty : 0) < 10);
    const outOfStock = products.filter(p => (p.stockQty !== undefined ? p.stockQty : 0) === 0);
    const inStock = products.filter(p => (p.stockQty !== undefined ? p.stockQty : 0) >= 10);
    const totalValue = products.reduce((acc, p) => acc + ((p.price || 0) * (p.stockQty || 0)), 0);

    return {
      total,
      lowStockCount: lowStock.length,
      outOfStockCount: outOfStock.length,
      inStockCount: inStock.length,
      totalValue
    };
  }, [products]);

  // Filtered & Sorted list
  const filteredProducts = useMemo(() => {
    return products.filter(p => {
      const stock = p.stockQty !== undefined ? p.stockQty : 0;

      // Tab filter
      if (activeTab === 'low_stock' && stock >= 10) return false;
      if (activeTab === 'out_of_stock' && stock !== 0) return false;

      // Category filter
      if (categoryFilter !== 'All' && p.category !== categoryFilter) return false;

      // Search filter
      if (search.trim()) {
        const matchName = matchesFlexibleSearch(p.name, search);
        const matchCat = matchesFlexibleSearch(p.category, search);
        const matchSub = matchesFlexibleSearch(p.subcategory, search);
        const matchSide = (p.sides || []).some(s => matchesFlexibleSearch(s.name, search));
        if (!matchName && !matchCat && !matchSub && !matchSide) return false;
      }

      return true;
    }).sort((a, b) => {
      const stockA = edits[a._id]?.stockQty ?? a.stockQty ?? 0;
      const stockB = edits[b._id]?.stockQty ?? b.stockQty ?? 0;
      const priceA = edits[a._id]?.price ?? a.price ?? 0;
      const priceB = edits[b._id]?.price ?? b.price ?? 0;

      if (sortBy === 'stock_asc') return stockA - stockB;
      if (sortBy === 'stock_desc') return stockB - stockA;
      if (sortBy === 'price_asc') return priceA - priceB;
      if (sortBy === 'price_desc') return priceB - priceA;
      if (sortBy === 'name_asc') return a.name.localeCompare(b.name);
      return 0;
    });
  }, [products, edits, activeTab, categoryFilter, search, sortBy]);

  // Select all visible logic
  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / itemsPerPage));
  const safePage = Math.min(currentPage, totalPages);
  const pagedProducts = filteredProducts.slice((safePage - 1) * itemsPerPage, safePage * itemsPerPage);

  useEffect(() => {
    setCurrentPage(1);
  }, [activeTab, categoryFilter, search, sortBy]);

  const isAllSelected = pagedProducts.length > 0 && pagedProducts.every(p => selectedIds.includes(p._id));
  const toggleSelectAll = () => {
    if (isAllSelected) {
      const pageIds = new Set(pagedProducts.map(p => p._id));
      setSelectedIds(prev => prev.filter(id => !pageIds.has(id)));
    } else {
      setSelectedIds(prev => Array.from(new Set([...prev, ...pagedProducts.map(p => p._id)])));
    }
  };

  const toggleSelectOne = (id) => {
    setSelectedIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  };

  const hasDirtyItems = Object.values(edits).some(e => e?.isDirty);

  const handleExportRestockExcel = ({ filteredRecords, dateTag }) => {
    const rows = filteredRecords.map((p, idx) => {
      const edit = edits[p._id] || {};
      const qty = Number(edit.stockQty ?? p.stockQty ?? 0);
      const price = Number(edit.price ?? p.price ?? 0);
      const mrp = Number(edit.oldPrice ?? p.oldPrice ?? price);
      const discount = Number(edit.discount ?? p.discount ?? 0);
      const status = qty === 0 ? 'Out of Stock' : qty < 10 ? 'Low Stock' : 'In Stock';
      const variantSummary = (edit.sides || p.sides || [])
        .map(s => `${s.name}: ₹${s.price} (${s.stockQty ?? 0} qty)`)
        .join(' | ');

      return [
        idx + 1,
        p.name || '',
        p.category || '',
        p.subcategory || '',
        status,
        qty,
        price,
        mrp,
        discount,
        Math.round(qty * price * 100) / 100,
        variantSummary,
        formatExcelDateTime(p.createdAt),
        formatExcelDateTime(p.updatedAt),
      ];
    });

    downloadExcelWorkbook({
      filename: `restock_${activeTab}_${dateTag}.xlsx`,
      sheets: [
        {
          name: 'Restock Inventory',
          columns: [
            { label: '#' },
            { label: 'Product Name' },
            { label: 'Category' },
            { label: 'Subcategory' },
            { label: 'Stock Status' },
            { label: 'Stock Qty' },
            { label: 'Selling Price (INR)' },
            { label: 'MRP (INR)' },
            { label: 'Discount (%)' },
            { label: 'Stock Valuation (INR)' },
            { label: 'Variants Stock Summary' },
            { label: 'Created Date' },
            { label: 'Updated Date' },
          ],
          rows,
        },
      ],
    });
    showToast(`Exported ${filteredRecords.length} restock items to Excel`);
  };

  return (
    <div className="min-h-screen bg-gray-50/60 flex flex-col w-full">
      <AdminHeader title="Restock & Inventory Management" />

      {/* Toast Alert */}
      <AnimatePresence>
        {toast.show && (
          <motion.div
            initial={{ opacity: 0, y: -20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.95 }}
            className={`fixed top-5 right-5 z-50 px-5 py-3 rounded-2xl shadow-xl border flex items-center gap-3 backdrop-blur-md ${
              toast.type === 'error'
                ? 'bg-red-500/90 text-white border-red-400'
                : toast.type === 'info'
                ? 'bg-blue-600/90 text-white border-blue-500'
                : 'bg-emerald-600/90 text-white border-emerald-500'
            }`}
          >
            {toast.type === 'error' ? <FiAlertTriangle className="text-xl shrink-0" /> : <FiCheckCircle className="text-xl shrink-0" />}
            <span className="text-xs font-bold tracking-wide">{toast.message}</span>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="w-full flex-1 flex flex-col px-4 sm:px-6 py-6 space-y-6">

        {/* ── Page Header Title & Subtitle ── */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-black text-gray-900 tracking-tight flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-amber-500 to-orange-600 text-white flex items-center justify-center shadow-lg shadow-orange-500/20">
                <FiRefreshCw className="text-lg animate-spin-slow" />
              </div>
              Restock &amp; Pricing Hub
            </h1>
            <p className="text-xs font-medium text-gray-500 mt-1">
              Monitor low stock products (below 10 items), replenish inventory levels, and set new selling prices.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <AdminExcelExport
              records={filteredProducts}
              dateFieldOptions={[
                { key: 'updated', label: 'Updated Date', getDate: p => p.updatedAt || p.createdAt },
                { key: 'created', label: 'Created Date', getDate: p => p.createdAt },
              ]}
              onExport={handleExportRestockExcel}
              itemLabel="products"
            />
            <button
              onClick={fetchInitialData}
              className="flex items-center gap-2 px-4 py-2.5 bg-white border border-gray-200 text-gray-700 hover:text-primary-600 hover:border-primary-200 text-xs font-bold rounded-xl shadow-sm transition-all"
            >
              <FiRefreshCw className={`text-sm ${loading ? 'animate-spin' : ''}`} />
              Refresh Data
            </button>

            {hasDirtyItems && (
              <button
                onClick={saveAllDirty}
                disabled={bulkSaving}
                className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 text-white text-xs font-bold rounded-xl shadow-md shadow-emerald-500/20 hover:shadow-lg transition-all"
              >
                {bulkSaving ? (
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                ) : (
                  <FiSave className="text-sm" />
                )}
                Save All Changes
              </button>
            )}
          </div>
        </div>

        {/* ── Metric Cards Overview ── */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">

          {/* Card 1: Low Stock Alert */}
          <div
            onClick={() => setActiveTab('low_stock')}
            className={`p-5 rounded-2xl border transition-all cursor-pointer ${
              activeTab === 'low_stock'
                ? 'bg-amber-500/10 border-amber-400 shadow-md shadow-amber-500/10'
                : 'bg-white border-gray-200/80 hover:border-amber-300 hover:bg-amber-50/30'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-amber-700">Low Stock Alert (&lt; 10)</span>
              <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-600 flex items-center justify-center font-bold">
                <FiAlertTriangle className="text-base" />
              </div>
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-2xl font-black text-gray-900">{stats.lowStockCount}</span>
              <span className="text-xs font-semibold text-amber-600">products need restock</span>
            </div>
            <p className="text-[10px] text-gray-400 font-medium mt-1">Requires immediate attention</p>
          </div>

          {/* Card 2: Out of Stock */}
          <div
            onClick={() => setActiveTab('out_of_stock')}
            className={`p-5 rounded-2xl border transition-all cursor-pointer ${
              activeTab === 'out_of_stock'
                ? 'bg-rose-500/10 border-rose-400 shadow-md shadow-rose-500/10'
                : 'bg-white border-gray-200/80 hover:border-rose-300 hover:bg-rose-50/30'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-rose-700">Out of Stock (0)</span>
              <div className="w-9 h-9 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center font-bold">
                <FiBox className="text-base" />
              </div>
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-2xl font-black text-gray-900">{stats.outOfStockCount}</span>
              <span className="text-xs font-semibold text-rose-600">items depleted</span>
            </div>
            <p className="text-[10px] text-gray-400 font-medium mt-1">Unavailable for customers</p>
          </div>

          {/* Card 3: Total Products */}
          <div
            onClick={() => setActiveTab('all')}
            className={`p-5 rounded-2xl border transition-all cursor-pointer ${
              activeTab === 'all'
                ? 'bg-blue-500/10 border-blue-400 shadow-md shadow-blue-500/10'
                : 'bg-white border-gray-200/80 hover:border-blue-300 hover:bg-blue-50/30'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-blue-700">Total Products</span>
              <div className="w-9 h-9 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center font-bold">
                <FiLayers className="text-base" />
              </div>
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-2xl font-black text-gray-900">{stats.total}</span>
              <span className="text-xs font-semibold text-blue-600">items in catalog</span>
            </div>
            <p className="text-[10px] text-gray-400 font-medium mt-1">{stats.inStockCount} sufficiently stocked (10+)</p>
          </div>

          {/* Card 4: Inventory Valuation */}
          <div className="p-5 rounded-2xl bg-white border border-gray-200/80">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">Stock Valuation</span>
              <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center font-bold">
                <FiDollarSign className="text-base" />
              </div>
            </div>
            <div className="mt-3 flex items-baseline gap-1">
              <span className="text-2xl font-black text-gray-900">₹{stats.totalValue.toLocaleString('en-IN')}</span>
            </div>
            <p className="text-[10px] text-gray-400 font-medium mt-1">Based on current selling price</p>
          </div>

        </div>

        {/* ── Main Tab Navigation Bar ── */}
        <div className="bg-white rounded-2xl p-2 border border-gray-200/80 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-1.5 w-full sm:w-auto overflow-x-auto">
            {/* 1st: All Products */}
            <button
              onClick={() => setActiveTab('all')}
              className={`flex items-center gap-2.5 px-5 py-2.5 rounded-xl text-xs font-bold transition-all shrink-0 ${
                activeTab === 'all'
                  ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-md shadow-blue-500/20'
                  : 'text-gray-600 hover:bg-gray-100'
              }`}
            >
              <FiBox className="text-sm" />
              <span>All Products</span>
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                activeTab === 'all' ? 'bg-white/20 text-white' : 'bg-gray-100 text-gray-700'
              }`}>
                {stats.total}
              </span>
            </button>

            {/* 2nd: Low Stock (< 10) */}
            <button
              onClick={() => setActiveTab('low_stock')}
              className={`flex items-center gap-2.5 px-5 py-2.5 rounded-xl text-xs font-bold transition-all shrink-0 ${
                activeTab === 'low_stock'
                  ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-md shadow-orange-500/20'
                  : 'text-gray-600 hover:bg-gray-100'
              }`}
            >
              <FiAlertTriangle className="text-sm" />
              <span>Low Stock (&lt; 10)</span>
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                activeTab === 'low_stock' ? 'bg-white/20 text-white' : 'bg-amber-100 text-amber-800'
              }`}>
                {stats.lowStockCount}
              </span>
            </button>

            {/* 3rd: Out of Stock */}
            <button
              onClick={() => setActiveTab('out_of_stock')}
              className={`flex items-center gap-2.5 px-5 py-2.5 rounded-xl text-xs font-bold transition-all shrink-0 ${
                activeTab === 'out_of_stock'
                  ? 'bg-gradient-to-r from-rose-600 to-red-600 text-white shadow-md shadow-red-500/20'
                  : 'text-gray-600 hover:bg-gray-100'
              }`}
            >
              <FiBox className="text-sm" />
              <span>Out of Stock</span>
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                activeTab === 'out_of_stock' ? 'bg-white/20 text-white' : 'bg-rose-100 text-rose-800'
              }`}>
                {stats.outOfStockCount}
              </span>
            </button>
          </div>

          {/* Quick Info Chip */}
          <div className="text-[11px] font-semibold text-gray-500 px-3 py-1 bg-gray-50 rounded-lg border border-gray-100 shrink-0">
            Showing <span className="font-bold text-gray-900">{filteredProducts.length}</span> items
          </div>
        </div>

        {/* ── Controls, Search & Filter Bar ── */}
        <div className="bg-white rounded-2xl p-4 border border-gray-200/80 shadow-sm space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">

            {/* Search Input */}
            <div className="md:col-span-5 relative">
              <FiSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-sm" />
              <input
                type="text"
                placeholder="Search product name, category..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all"
              />
              {search && (
                <button
                  onClick={() => setSearch('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-gray-400 hover:text-gray-600"
                >
                  Clear
                </button>
              )}
            </div>

            {/* Category Filter */}
            <div className="md:col-span-4 flex items-center gap-2">
              <span className="text-xs font-bold text-gray-500 shrink-0">Category:</span>
              <select
                value={categoryFilter}
                onChange={e => setCategoryFilter(e.target.value)}
                className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-primary-500/20"
              >
                <option value="All">All Categories</option>
                {categories.map(c => (
                  <option key={c._id || c.name} value={c.name}>{c.name}</option>
                ))}
              </select>
            </div>

            {/* Sort Dropdown */}
            <div className="md:col-span-3 flex items-center gap-2">
              <span className="text-xs font-bold text-gray-500 shrink-0">Sort:</span>
              <select
                value={sortBy}
                onChange={e => setSortBy(e.target.value)}
                className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-primary-500/20"
              >
                <option value="stock_asc">Lowest Stock First</option>
                <option value="stock_desc">Highest Stock First</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
                <option value="name_asc">Name: A-Z</option>
              </select>
            </div>

          </div>

          {/* Bulk Selection Operations Bar */}
          {selectedIds.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="p-3 bg-blue-50/80 border border-blue-200/80 rounded-xl flex flex-wrap items-center justify-between gap-3"
            >
              <div className="flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-blue-600 text-white text-[10px] font-black flex items-center justify-center">
                  {selectedIds.length}
                </span>
                <span className="text-xs font-bold text-blue-900">Selected Products</span>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-gray-600">Quick Add Stock:</span>
                <div className="flex items-center gap-1">
                  {[5, 10, 25, 50].map(amt => (
                    <button
                      key={amt}
                      onClick={() => {
                        selectedIds.forEach(id => handleAddStockQuick(id, amt));
                        showToast(`Added +${amt} stock to ${selectedIds.length} items`);
                      }}
                      className="px-2.5 py-1 bg-white border border-blue-200 hover:bg-blue-600 hover:text-white text-blue-700 text-xs font-bold rounded-lg transition-all shadow-sm"
                    >
                      +{amt}
                    </button>
                  ))}
                </div>
              </div>
            </motion.div>
          )}

        </div>

        {/* ── Products Restock & Pricing Table ── */}
        <div className="bg-white rounded-2xl border border-gray-200/80 shadow-sm overflow-hidden flex-1 flex flex-col w-full">

          {loading ? (
            <div className="p-12 flex-1 flex items-center justify-center">
              <RoboLoader size="lg" label="Loading catalog inventory..." />
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="p-16 flex-1 flex flex-col items-center justify-center text-center space-y-3">
              <div className="w-14 h-14 bg-gray-100 rounded-2xl flex items-center justify-center text-gray-400 mx-auto">
                <FiBox className="text-2xl" />
              </div>
              <p className="text-sm font-bold text-gray-800">No products match your filter criteria</p>
              <p className="text-xs text-gray-400">Try switching tabs or clearing your search filter.</p>
            </div>
          ) : (
            <>
            <div className="overflow-x-auto flex-1">
              <table className="w-full text-left border-collapse min-w-[900px]">
                <thead>
                  <tr className="bg-gray-50/80 border-b border-gray-200/80 text-[11px] font-black uppercase tracking-wider text-gray-500">
                    <th className="py-4 px-4 w-12 text-center">
                      <input
                        type="checkbox"
                        checked={isAllSelected}
                        onChange={toggleSelectAll}
                        className="rounded border-gray-300 text-primary-600 focus:ring-primary-500/20 cursor-pointer"
                      />
                    </th>
                    <th className="py-4 px-4">Product Details</th>
                    <th className="py-4 px-4 w-32">Status</th>
                    <th className="py-4 px-4 w-60">Stock Quantity</th>
                    <th className="py-4 px-4 w-64">Price &amp; MRP (₹)</th>
                    <th className="py-4 px-4 w-36 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 text-xs font-semibold">
                  {pagedProducts.map(product => {
                    const edit = edits[product._id] || {
                      stockQty: product.stockQty || 0,
                      price: product.price || 0,
                      oldPrice: product.oldPrice || product.price || 0,
                      discount: product.discount || 0,
                      isDirty: false,
                      saving: false,
                      success: false
                    };

                    const isSelected = selectedIds.includes(product._id);
                    const stockVal = edit.stockQty;

                    // Dynamic stock badge status preview
                    let statusLabel = 'In Stock';
                    let statusBg = 'bg-emerald-50 text-emerald-600 border-emerald-200';

                    if (stockVal === 0) {
                      statusLabel = 'Out of Stock';
                      statusBg = 'bg-rose-50 text-rose-600 border-rose-200';
                    } else if (stockVal <= 5) {
                      statusLabel = 'Critical (< 5)';
                      statusBg = 'bg-red-50 text-red-600 border-red-200';
                    } else if (stockVal < 10) {
                      statusLabel = 'Low (< 10)';
                      statusBg = 'bg-amber-50 text-amber-700 border-amber-200';
                    }

                    return (
                      <Fragment key={product._id}>
                        <tr
                          className={`transition-colors hover:bg-gray-50/70 ${
                            edit.isDirty ? 'bg-amber-50/30' : isSelected ? 'bg-blue-50/30' : ''
                          }`}
                        >
                        {/* Checkbox */}
                        <td className="py-4 px-4 text-center">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleSelectOne(product._id)}
                            className="rounded border-gray-300 text-primary-600 focus:ring-primary-500/20 cursor-pointer"
                          />
                        </td>

                        {/* Product Image & Info */}
                        <td className="py-4 px-4">
                          <div className="flex items-center gap-3.5">
                            <div className="w-12 h-12 rounded-xl bg-gray-100 border border-gray-200 overflow-hidden shrink-0 flex items-center justify-center">
                              {product.image ? (
                                <img src={getMediaUrl(product.image)} alt={product.name} className="w-full h-full object-cover" />
                              ) : (
                                <FiBox className="text-gray-400 text-base" />
                              )}
                            </div>
                            <div className="min-w-0">
                              <p className="font-bold text-gray-900 text-xs line-clamp-1 leading-snug">{product.name}</p>
                              <div className="flex items-center gap-2 mt-1">
                                <span className="text-[10px] font-semibold text-gray-400 bg-gray-100 px-2 py-0.5 rounded-md">
                                  {product.category || 'Unassigned'}
                                </span>
                                {product.subcategory && (
                                  <span className="text-[10px] font-semibold text-gray-400">
                                    • {product.subcategory}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        </td>

                        {/* Status Badge */}
                        <td className="py-4 px-4">
                          <span className={`inline-flex items-center px-2.5 py-1 rounded-lg text-[10px] font-extrabold border ${statusBg}`}>
                            {statusLabel}
                          </span>
                        </td>

                        {/* Stock Qty Input & Quick Increments */}
                        <td className="py-4 px-4">
                          <div className="space-y-1.5">
                            <div className="flex items-center gap-2">
                              <input
                                type="number"
                                min="0"
                                value={edit.stockQty}
                                onChange={e => handleEditChange(product._id, 'stockQty', e.target.value)}
                                className={`w-24 px-3 py-1.5 bg-white border rounded-xl text-xs font-black text-gray-900 focus:outline-none focus:ring-2 ${
                                  stockVal < 10 ? 'border-amber-300 focus:ring-amber-500/20' : 'border-gray-200 focus:ring-primary-500/20'
                                }`}
                              />
                              <span className="text-[10px] font-bold text-gray-400">units</span>
                            </div>

                            {/* Quick Add Buttons */}
                            <div className="flex items-center gap-1">
                              {[+5, +10, +50].map(amt => (
                                <button
                                  key={amt}
                                  type="button"
                                  onClick={() => handleAddStockQuick(product._id, amt)}
                                  className="px-2 py-0.5 bg-gray-100 hover:bg-primary-50 hover:text-primary-600 text-gray-600 text-[10px] font-bold rounded-md transition-colors"
                                >
                                  +{amt}
                                </button>
                              ))}
                            </div>
                          </div>
                        </td>

                        {/* Price & Old Price Input */}
                        <td className="py-4 px-4">
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <label className="text-[9px] font-bold text-gray-400 uppercase tracking-wider block mb-0.5">Selling Price</label>
                              <div className="relative">
                                <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400 text-xs">₹</span>
                                <input
                                  type="number"
                                  min="0"
                                  value={edit.price}
                                  onChange={e => handleEditChange(product._id, 'price', e.target.value)}
                                  className="w-full pl-6 pr-2 py-1.5 bg-white border border-gray-200 rounded-xl text-xs font-extrabold text-gray-900 focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                                />
                              </div>
                            </div>

                            <div>
                              <label className="text-[9px] font-bold text-gray-400 uppercase tracking-wider block mb-0.5">MRP (Old Price)</label>
                              <div className="relative">
                                <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400 text-xs">₹</span>
                                <input
                                  type="number"
                                  min="0"
                                  value={edit.oldPrice}
                                  onChange={e => handleEditChange(product._id, 'oldPrice', e.target.value)}
                                  className="w-full pl-6 pr-2 py-1.5 bg-white border border-gray-200 rounded-xl text-xs font-semibold text-gray-500 focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                                />
                              </div>
                            </div>
                          </div>

                          {/* Discount % indicator */}
                          {edit.discount > 0 && (
                            <div className="mt-1 flex items-center gap-1.5">
                              <span className="text-[10px] font-extrabold text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded">
                                {edit.discount}% OFF
                              </span>
                            </div>
                          )}
                        </td>

                        {/* Save Action */}
                        <td className="py-4 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => saveProduct(product)}
                            disabled={edit.saving}
                            className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all shadow-sm ${
                              edit.success
                                ? 'bg-emerald-600 text-white'
                                : edit.isDirty
                                ? 'bg-primary-600 hover:bg-primary-700 text-white animate-pulse'
                                : 'bg-gray-100 hover:bg-gray-200 text-gray-700'
                            }`}
                          >
                            {edit.saving ? (
                              <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                            ) : edit.success ? (
                              <>Saved ✓</>
                            ) : (
                              <>
                                <FiSave className="text-sm" />
                                {edit.isDirty ? 'Update' : 'Save'}
                              </>
                            )}
                          </button>
                        </td>
                      </tr>
                      {/* Side / Size Variant Stock Editor Row */}
                      {edit.sides && edit.sides.length > 0 && (
                        <tr key={`${product._id}-sides`} className="bg-slate-50/70 border-b border-gray-200/60">
                          <td colSpan={5} className="py-2.5 px-6">
                            <div className="flex items-center gap-2 mb-1.5">
                              <FiSliders className="text-blue-600 text-xs" />
                              <span className="text-[11px] font-bold text-gray-700 uppercase tracking-wider">Side / Size Variant Stock Manager:</span>
                            </div>
                            <div className="flex flex-wrap gap-3">
                              {edit.sides.map((side, sIdx) => (
                                <div key={sIdx} className="flex items-center gap-2 bg-white px-3 py-1.5 rounded-xl border border-gray-200 text-xs shadow-2xs">
                                  <span className="font-bold text-gray-800 shrink-0">{side.name}:</span>
                                  <div className="flex items-center gap-1.5">
                                    <span className="text-[10px] text-gray-400 font-semibold">₹</span>
                                    <input
                                      type="number"
                                      min="0"
                                      value={side.price}
                                      onChange={e => handleSideEditChange(product._id, sIdx, 'price', e.target.value)}
                                      className="w-16 px-1.5 py-0.5 border border-gray-200 rounded font-bold text-gray-900 focus:outline-none focus:ring-1 focus:ring-primary-500"
                                      title="Variant Price"
                                    />
                                    <span className="text-[10px] text-gray-400 font-semibold ml-1">Stock:</span>
                                    <input
                                      type="number"
                                      min="0"
                                      value={side.stockQty !== undefined ? side.stockQty : 50}
                                      onChange={e => handleSideEditChange(product._id, sIdx, 'stockQty', e.target.value)}
                                      className={`w-16 px-1.5 py-0.5 border rounded font-black focus:outline-none focus:ring-1 ${
                                        Number(side.stockQty) === 0 ? 'border-rose-300 text-rose-600 bg-rose-50/50' : 'border-emerald-200 text-emerald-700 bg-emerald-50/30'
                                      }`}
                                      title="Variant Stock Quantity"
                                    />
                                    <span className="text-[10px] font-bold text-gray-400">units</span>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </td>
                        </tr>
                      )}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <AdminPagination
              currentPage={safePage}
              totalItems={filteredProducts.length}
              itemsPerPage={itemsPerPage}
              onPageChange={setCurrentPage}
              onItemsPerPageChange={setItemsPerPage}
              itemLabel="products"
            />
            </>
          )}

        </div>

      </div>
    </div>
  );
}
