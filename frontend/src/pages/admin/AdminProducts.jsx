import { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import {
  FiSearch, FiPlus, FiEdit2, FiTrash2, FiCheck, FiX,
  FiImage, FiVideo, FiTrash, FiLink, FiUploadCloud, FiAlertTriangle, FiSliders, FiList
} from 'react-icons/fi';
import api, { getMediaUrl, handleMediaError } from '../../lib/api';
import { getSocket } from '../../lib/socket';
import AdminHeader from '../../components/admin/AdminHeader';
import RoboLoader from '../../components/ui/RoboLoader';
import { matchesFlexibleSearch } from '../../utils/searchMatch';

/* ── Add/Edit Modal ── */
function ProductModal({ product, onClose, onSave, defaultFilter }) {
  const blank = {
    name: '',
    category: '',
    subcategory: '',
    price: '',
    oldPrice: '',
    discount: '',
    stock: 'In Stock',
    stockQty: 100,
    description: '',
    warranty: '1 Year',
    easyReturn: '7 Days',
    badge: '',
    badgeColor: 'blue',
    isFeatured: defaultFilter === 'featured',
    isNew: defaultFilter === 'new-arrivals',
    isBestOffer: defaultFilter === 'best-offers',
    sideLabel: 'Select Side / Size Option',
    image: '',
    gallery: [],
    videos: []
  };

  const [form, setForm] = useState(
    product
      ? {
          warranty: '1 Year',
          easyReturn: '7 Days',
          isBestOffer: false,
          ...product,
          oldPrice: product.oldPrice && Number(product.oldPrice) > 0 ? product.oldPrice : '',
          discount: product.discount && Number(product.discount) > 0 ? product.discount : '',
          price: product.price !== undefined && product.price !== null ? product.price : '',
          stockQty: product.stockQty !== undefined && product.stockQty !== null ? product.stockQty : 100,
        }
      : blank
  );
  const [images, setImages] = useState(product ? [product.image, ...(product.gallery || [])].filter(Boolean) : []);
  const [videos, setVideos] = useState(product?.videos || []);
  const [categories, setCategories] = useState([]);
  const [badges, setBadges] = useState([]);
  const [loadingConfig, setLoadingConfig] = useState(true);
  const [saving, setSaving] = useState(false);

  // Specs array: [{ key, value }]
  const [specsList, setSpecsList] = useState(
    product?.specs
      ? Object.entries(product.specs).map(([key, value]) => ({ key, value }))
      : []
  );

  // Key Features textarea state (each line is a feature point)
  const [featuresText, setFeaturesText] = useState(
    product?.features && Array.isArray(product.features)
      ? product.features.join('\n')
      : (typeof product?.features === 'string' ? product.features : '')
  );

  // Sides / Size variant array: [{ name, price, oldPrice, stockQty, image }]
  const [sidesList, setSidesList] = useState(
    product?.sides && product.sides.length > 0
      ? product.sides.map(s => ({
          name: s.name,
          price: s.price !== undefined && s.price !== null ? s.price : '',
          oldPrice: s.oldPrice && Number(s.oldPrice) > 0 ? s.oldPrice : '',
          stockQty: s.stockQty !== undefined && s.stockQty !== null ? s.stockQty : 50,
          image: s.image || ''
        }))
      : []
  );

  const addSideRow = () => setSidesList(prev => [
    ...prev,
    {
      name: '',
      price: form.price !== '' && form.price !== undefined ? form.price : '',
      oldPrice: form.oldPrice !== '' && form.oldPrice !== undefined ? form.oldPrice : '',
      stockQty: 50,
      image: ''
    }
  ]);
  const updateSideRow = (idx, field, value) => setSidesList(prev => prev.map((item, i) => i === idx ? { ...item, [field]: value } : item));
  const removeSideRow = (idx) => setSidesList(prev => prev.filter((_, i) => i !== idx));
  const [uploadingSideIdx, setUploadingSideIdx] = useState(null);

  // Input states for URL insertion
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [videoUrlInput, setVideoUrlInput] = useState('');

  // Upload progress indicators
  const [uploadingImg, setUploadingImg] = useState(false);
  const [uploadingVid, setUploadingVid] = useState(false);

  // Drag and drop upload active states
  const [dragActiveImg, setDragActiveImg] = useState(false);
  const [dragActiveVid, setDragActiveVid] = useState(false);

  // HTML5 Drag to rearrange item index states
  const [draggedImgIndex, setDraggedImgIndex] = useState(null);
  const [draggedVidIndex, setDraggedVidIndex] = useState(null);

  const fileInputRef = useRef(null);
  const videoInputRef = useRef(null);

  useEffect(() => {
    const loadConfig = async () => {
      try {
        const [catRes, badgeRes] = await Promise.all([
          api.get('/categories'),
          api.get('/badges')
        ]);
        const fetchedCats = catRes.data.categories || [];
        setCategories(fetchedCats);
        setBadges(badgeRes.data.badges || []);

        // Autofill default category/subcategory if new product
        if (!product && fetchedCats.length > 0) {
          const firstCat = fetchedCats[0];
          setForm(prev => ({
            ...prev,
            category: firstCat.name,
            subcategory: firstCat.subcategories?.[0]?.name || ''
          }));
        }
      } catch (err) {
        console.error('Error loading config:', err);
      } finally {
        setLoadingConfig(false);
      }
    };
    loadConfig();
  }, [product]);

  // Price / Discount / OldPrice autofetch logic (preserves raw input string so clearing "0" works cleanly)
  const handleMrpChange = (val) => {
    if (val === '') {
      setForm(prev => ({
        ...prev,
        oldPrice: '',
        price: 0
      }));
      return;
    }
    const mrp = Math.max(0, Number(val) || 0);
    const discount = Math.min(100, Math.max(0, Number(form.discount) || 0));
    const finalPrice = discount > 0
      ? Math.round((mrp - (mrp * discount) / 100) * 100) / 100
      : mrp;

    setForm(prev => ({
      ...prev,
      oldPrice: val,
      price: finalPrice
    }));
  };

  const handleDiscountChange = (val) => {
    if (val === '') {
      const mrp = Math.max(0, Number(form.oldPrice) || 0);
      setForm(prev => ({
        ...prev,
        discount: '',
        price: mrp
      }));
      return;
    }
    const numericDiscount = Number(val);
    const clampedDiscount = Math.min(100, Math.max(0, Number.isFinite(numericDiscount) ? numericDiscount : 0));
    const mrp = Math.max(0, Number(form.oldPrice) || 0);
    const finalPrice = clampedDiscount > 0
      ? Math.round((mrp - (mrp * clampedDiscount) / 100) * 100) / 100
      : mrp;

    setForm(prev => ({
      ...prev,
      discount: numericDiscount > 100 ? 100 : val,
      price: finalPrice
    }));
  };

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      // Convert specsList array back to Object key-value map
      const specsObj = {};
      specsList.forEach(item => {
        if (item.key.trim() && item.value.trim()) {
          specsObj[item.key.trim()] = item.value.trim();
        }
      });

      // Filter and format side variant options
      const validSides = sidesList
        .filter(s => s.name.trim() && s.price !== '' && Number(s.price) >= 0)
        .map(s => ({
          name: s.name.trim(),
          price: Number(s.price),
          oldPrice: s.oldPrice !== '' && Number(s.oldPrice) > 0 ? Number(s.oldPrice) : null,
          stockQty: s.stockQty !== '' && s.stockQty !== undefined ? Math.max(0, Number(s.stockQty) || 0) : 50,
          image: String(s.image || '').trim()
        }));

      if (sidesList.length > 0 && validSides.length === 0) {
        alert('Please enter at least one Side / Size Variant name and Selling Price (₹), or remove empty variant rows.');
        setSaving(false);
        return;
      }

      // Filter and format key features from textarea lines
      const validFeatures = featuresText
        .split('\n')
        .map(f => f.trim().replace(/^[•\-*\s]+/, ''))
        .filter(Boolean);

      // Derive product price & stock from Side Variants when variants exist, else from top-level inputs
      let resolvedStockQty;
      let mrpVal;
      let discountVal;
      let computedPrice;

      if (validSides.length > 0) {
        const primarySide = validSides[0];
        computedPrice = primarySide.price;
        mrpVal = primarySide.oldPrice;
        discountVal =
          mrpVal && mrpVal > computedPrice
            ? Math.min(100, Math.round(((mrpVal - computedPrice) / mrpVal) * 100))
            : 0;
        resolvedStockQty = validSides.reduce((sum, s) => sum + Math.max(0, Number(s.stockQty) || 0), 0);
      } else {
        resolvedStockQty =
          form.stockQty !== undefined && form.stockQty !== '' && form.stockQty !== null
            ? Math.max(0, Number(form.stockQty) || 0)
            : 100;
        mrpVal =
          form.oldPrice !== undefined && form.oldPrice !== '' && form.oldPrice !== null
            ? Math.max(0, Number(form.oldPrice) || 0)
            : null;
        discountVal = Math.min(100, Math.max(0, Number(form.discount) || 0));
        computedPrice =
          form.price !== undefined && form.price !== '' && form.price !== null
            ? Math.max(0, Number(form.price) || 0)
            : (mrpVal !== null ? Math.round((mrpVal - (mrpVal * discountVal) / 100) * 100) / 100 : 0);
      }

      const updatedForm = {
        ...form,
        name: String(form.name || '').trim() || 'Untitled Product',
        category: String(form.category || '').trim() || categories[0]?.name || 'General',
        price: computedPrice,
        oldPrice: mrpVal,
        discount: discountVal,
        stockQty: resolvedStockQty,
        stock: resolvedStockQty === 0 ? 'Out of Stock' : resolvedStockQty <= 5 ? 'Limited' : 'In Stock',
        features: validFeatures,
        sides: validSides,
        image: images[0] || '',
        gallery: images.slice(1),
        videos: videos,
        specs: specsObj
      };

      if (product?._id) {
        await api.put(`/products/${product._id}`, updatedForm);
      } else {
        await api.post(`/products`, updatedForm);
      }
      onSave();
    } catch (err) {
      console.error('Error saving product:', err);
      alert(err.response?.data?.message || 'Error saving product');
    } finally {
      setSaving(false);
    }
  };

  const f = (k, v) => setForm(p => ({ ...p, [k]: v }));

  const handleCategoryChange = (catName) => {
    const cat = categories.find(c => c.name === catName);
    setForm(prev => ({
      ...prev,
      category: catName,
      subcategory: cat?.subcategories?.[0]?.name || ''
    }));
  };

  // Badge configuration match
  const handleBadgeSelect = (badgeName) => {
    if (!badgeName) {
      setForm(prev => ({ ...prev, badge: '', badgeColor: 'blue' }));
      return;
    }
    const b = badges.find(x => x.name === badgeName);
    setForm(prev => ({
      ...prev,
      badge: badgeName,
      badgeColor: b?.color || 'blue'
    }));
  };

  // Quantity Change Handler (preserves empty input while editing, manages stock status)
  const handleQuantityChange = (val) => {
    if (val === '') {
      setForm(prev => ({
        ...prev,
        stockQty: '',
        stock: 'Out of Stock'
      }));
      return;
    }
    const qty = Math.max(0, Number(val) || 0);
    let stockStatus = 'In Stock';
    if (qty === 0) {
      stockStatus = 'Out of Stock';
    } else if (qty <= 5) {
      stockStatus = 'Limited';
    }
    setForm(prev => ({
      ...prev,
      stockQty: val,
      stock: stockStatus
    }));
  };

  // Drag and drop handlers for local file uploads
  const handleDragImg = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActiveImg(true);
    } else if (e.type === "dragleave") {
      setDragActiveImg(false);
    }
  };

  const handleDropImg = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActiveImg(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      if (!file.type.startsWith('image/')) {
        alert('Please drop an image file only!');
        return;
      }
      if (file.size > 2 * 1024 * 1024) {
        alert('Image size exceeds 2MB limit!');
        return;
      }
      if (images.length >= 10) {
        alert('Maximum of 10 images reached!');
        return;
      }
      await uploadFile(file, 'image');
    }
  };

  const handleDragVid = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActiveVid(true);
    } else if (e.type === "dragleave") {
      setDragActiveVid(false);
    }
  };

  const handleDropVid = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActiveVid(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      if (!file.type.startsWith('video/')) {
        alert('Please drop a video file only!');
        return;
      }
      if (file.size > 20 * 1024 * 1024) {
        alert('Video size exceeds 20MB limit!');
        return;
      }
      if (videos.length >= 2) {
        alert('Maximum of 2 videos reached!');
        return;
      }
      await uploadFile(file, 'video');
    }
  };

  const uploadFile = async (file, type) => {
    const formData = new FormData();
    formData.append('file', file);

    try {
      if (type === 'image') setUploadingImg(true);
      else setUploadingVid(true);

      const { data } = await api.post('/upload', formData);
      if (data.success) {
        if (type === 'image') {
          setImages(prev => [...prev, data.url]);
        } else {
          setVideos(prev => [...prev, data.url]);
        }
      }
    } catch (err) {
      alert(err.response?.data?.message || 'File upload failed');
    } finally {
      if (type === 'image') setUploadingImg(false);
      else setUploadingVid(false);
    }
  };

  const uploadSideImage = async (idx, file) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      alert('Please select an image file only!');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      alert('Image size exceeds 2MB limit!');
      return;
    }
    const formData = new FormData();
    formData.append('file', file);
    try {
      setUploadingSideIdx(idx);
      const { data } = await api.post('/upload', formData);
      if (data.success && data.url) {
        updateSideRow(idx, 'image', data.url);
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Variant image upload failed');
    } finally {
      setUploadingSideIdx(null);
    }
  };

  // HTML5 Drag to rearrange existing items
  const handleImgDragStart = (idx) => {
    setDraggedImgIndex(idx);
  };
  const handleImgDragOver = (e) => {
    e.preventDefault();
  };
  const handleImgDropItem = (idx) => {
    if (draggedImgIndex === null || draggedImgIndex === idx) return;
    const reordered = [...images];
    const [removed] = reordered.splice(draggedImgIndex, 1);
    reordered.splice(idx, 0, removed);
    setImages(reordered);
    setDraggedImgIndex(null);
  };

  const handleVidDragStart = (idx) => {
    setDraggedVidIndex(idx);
  };
  const handleVidDragOver = (e) => {
    e.preventDefault();
  };
  const handleVidDropItem = (idx) => {
    if (draggedVidIndex === null || draggedVidIndex === idx) return;
    const reordered = [...videos];
    const [removed] = reordered.splice(draggedVidIndex, 1);
    reordered.splice(idx, 0, removed);
    setVideos(reordered);
    setDraggedVidIndex(null);
  };

  const addImageUrl = () => {
    if (!imageUrlInput.trim()) return;
    if (!imageUrlInput.startsWith('http://') && !imageUrlInput.startsWith('https://')) {
      alert('Please enter a valid HTTP or HTTPS URL');
      return;
    }
    if (images.length >= 10) {
      alert('Maximum of 10 images reached!');
      return;
    }
    setImages(prev => [...prev, imageUrlInput.trim()]);
    setImageUrlInput('');
  };

  const uploadLocalImage = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      alert('Image size exceeds 2MB limit!');
      return;
    }
    if (images.length >= 10) {
      alert('Maximum of 10 images reached!');
      return;
    }
    await uploadFile(file, 'image');
    e.target.value = '';
  };

  const removeImage = (index) => {
    setImages(prev => prev.filter((_, i) => i !== index));
  };

  const addVideoUrl = () => {
    if (!videoUrlInput.trim()) return;
    if (!videoUrlInput.startsWith('http://') && !videoUrlInput.startsWith('https://')) {
      alert('Please enter a valid HTTP or HTTPS URL');
      return;
    }
    if (videos.length >= 2) {
      alert('Maximum of 2 videos reached!');
      return;
    }
    setVideos(prev => [...prev, videoUrlInput.trim()]);
    setVideoUrlInput('');
  };

  const uploadLocalVideo = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (file.size > 20 * 1024 * 1024) {
      alert('Video size exceeds 20MB limit!');
      return;
    }
    if (videos.length >= 2) {
      alert('Maximum of 2 videos reached!');
      return;
    }
    await uploadFile(file, 'video');
    e.target.value = '';
  };

  const removeVideo = (index) => {
    setVideos(prev => prev.filter((_, i) => i !== index));
  };

  // Specs dynamic helpers
  const addSpec = () => {
    setSpecsList(prev => [...prev, { key: '', value: '' }]);
  };

  const updateSpec = (idx, field, value) => {
    setSpecsList(prev => prev.map((s, i) => i === idx ? { ...s, [field]: value } : s));
  };

  const removeSpec = (idx) => {
    setSpecsList(prev => prev.filter((_, i) => i !== idx));
  };

  const currentCategoryObj = categories.find(c => c.name === form.category);
  const currentSubcategories = currentCategoryObj?.subcategories || [];

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
      <motion.div initial={{ opacity: 0, scale: 0.95, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }}
        className="bg-white rounded-2xl shadow-2xl w-full max-w-3xl max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 sticky top-0 bg-white z-10">
          <h2 className="font-display font-bold text-base text-gray-900">{product?._id ? 'Edit Product Details' : 'Add New Product'}</h2>
          <button type="button" onClick={onClose} className="w-8 h-8 rounded-lg bg-gray-100 flex items-center justify-center hover:bg-gray-200 transition-colors"><FiX /></button>
        </div>

        {loadingConfig ? (
          <div className="flex items-center justify-center py-16">
            <RoboLoader size="lg" label="Loading product form..." />
          </div>
        ) : (
          <form onSubmit={save} noValidate className="p-6 space-y-6">
            
            {/* General Info */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-gray-600 mb-1">Product Name *</label>
                <input className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all font-medium" value={form.name} onChange={e=>f('name',e.target.value)} placeholder="e.g. Arduino Uno R3 Compatible Board" />
              </div>
              
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Category</label>
                <select className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all font-medium" value={form.category} onChange={e=>handleCategoryChange(e.target.value)}>
                  <option value="">General / Default</option>
                  {categories.map(c=><option key={c._id} value={c.name}>{c.name}</option>)}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Subcategory</label>
                <select className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all font-medium" value={form.subcategory} onChange={e=>f('subcategory',e.target.value)}>
                  <option value="">No Subcategory</option>
                  {currentSubcategories.map(s=><option key={s._id} value={s.name}>{s.name}</option>)}
                </select>
              </div>

              <div className={sidesList.length > 0 ? 'blur-[2px] opacity-45 pointer-events-none select-none transition-all duration-200' : 'transition-all duration-200'}>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Original Price / MRP (₹)</label>
                <input type="number" step="any" disabled={sidesList.length > 0} className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all font-medium" value={form.oldPrice ?? ''} placeholder="0" onChange={e=>handleMrpChange(e.target.value)} min="0" />
              </div>

              <div className={sidesList.length > 0 ? 'blur-[2px] opacity-45 pointer-events-none select-none transition-all duration-200' : 'transition-all duration-200'}>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Discount %</label>
                <input type="number" step="any" disabled={sidesList.length > 0} className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all font-medium" value={form.discount ?? ''} placeholder="0" onChange={e=>handleDiscountChange(e.target.value)} min="0" max="100" />
              </div>

              <div className={sidesList.length > 0 ? 'blur-[2px] opacity-45 pointer-events-none select-none transition-all duration-200' : 'transition-all duration-200'}>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Calculated Selling Price (₹)</label>
                <div className="w-full px-4 py-2.5 bg-gray-100 border border-gray-200 rounded-lg text-sm font-bold text-primary-600 transition-all select-none">
                  ₹{(Number(form.price) || 0).toLocaleString('en-IN')}.00
                </div>
              </div>

              <div className={sidesList.length > 0 ? 'blur-[2px] opacity-45 pointer-events-none select-none transition-all duration-200' : 'transition-all duration-200'}>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Quantity</label>
                <input type="number" disabled={sidesList.length > 0} className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all font-medium" value={form.stockQty ?? ''} placeholder="0" onChange={e=>handleQuantityChange(e.target.value)} min="0" />
              </div>

              <div className={sidesList.length > 0 ? 'blur-[2px] opacity-45 pointer-events-none select-none transition-all duration-200' : 'transition-all duration-200'}>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Stock Status (Auto-managed)</label>
                <div className="w-full px-4 py-2.5 bg-gray-100 border border-gray-200 rounded-lg text-sm font-bold text-gray-700 transition-all select-none capitalize">
                  {form.stock}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Product Badge (Assigned From Store Settings)</label>
                <select className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all font-medium" value={form.badge} onChange={e=>handleBadgeSelect(e.target.value)}>
                  <option value="">No Badge</option>
                  {badges.map(b=><option key={b._id} value={b.name}>{b.name} ({b.color})</option>)}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Warranty Period</label>
                <input className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all font-medium" value={form.warranty} onChange={e=>f('warranty',e.target.value)} placeholder="e.g. 1 Year" />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Return Window</label>
                <input className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all font-medium" value={form.easyReturn} onChange={e=>f('easyReturn',e.target.value)} placeholder="e.g. 7 Days" />
              </div>
            </div>

            {/* Description */}
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">Description</label>
              <textarea rows={3} className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all resize-none" value={form.description} onChange={e=>f('description',e.target.value)} placeholder="Detailed specifications or features..." />
            </div>

            {/* Checkboxes */}
            <div className="flex gap-6 py-1 flex-wrap">
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input type="checkbox" checked={form.isFeatured} onChange={e=>f('isFeatured',e.target.checked)} className="rounded border-gray-300 text-primary-600 focus:ring-primary-500/20" />
                <span className="text-sm font-semibold text-gray-700">Featured Product</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input type="checkbox" checked={form.isNew} onChange={e=>f('isNew',e.target.checked)} className="rounded border-gray-300 text-primary-600 focus:ring-primary-500/20" />
                <span className="text-sm font-semibold text-gray-700">New Arrival Banner</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input type="checkbox" checked={form.isBestOffer} onChange={e=>f('isBestOffer',e.target.checked)} className="rounded border-gray-300 text-primary-600 focus:ring-primary-500/20" />
                <span className="text-sm font-semibold text-gray-700">The Best Offer</span>
              </label>
            </div>

            {/* Key Features & Highlights Textarea */}
            <div className="border-t border-gray-100 pt-6">
              <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <FiList className="text-primary-600" /> Features
              </label>
              <textarea
                rows={5}
                className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all resize-y leading-relaxed"
                placeholder="Enter key features (one per line):&#10;• High efficiency power regulation&#10;• 5V-12V operating voltage range&#10;• ESD & Surge protected I/O pins"
                value={featuresText}
                onChange={(e) => setFeaturesText(e.target.value)}
              />
              <p className="text-[11px] text-gray-400 mt-1 font-medium">
                Tip: Enter each feature or highlight point on a new line. They will automatically be displayed as bullet points.
              </p>
            </div>

            {/* Dynamic Specifications builder */}
            <div className="border-t border-gray-100 pt-6">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-xs font-bold text-gray-700 uppercase tracking-wider flex items-center gap-1.5">
                  <FiList className="text-emerald-500" /> Technical Specifications
                </h3>
                <button
                  type="button"
                  onClick={addSpec}
                  className="flex items-center gap-1 px-3 py-1 bg-emerald-50 text-emerald-600 hover:bg-emerald-100 text-xs font-bold rounded-lg transition-all shadow-sm"
                >
                  <FiPlus /> Add Spec Row
                </button>
              </div>

              {specsList.length > 0 ? (
                <div className="space-y-2 max-h-56 overflow-y-auto p-2 bg-gray-50 rounded-xl border border-gray-100">
                  {specsList.map((spec, idx) => (
                    <div key={idx} className="flex gap-3 items-center">
                      <input
                        value={spec.key}
                        onChange={e => updateSpec(idx, 'key', e.target.value)}
                        placeholder="Spec Name (e.g. RAM)"
                        className="flex-1 px-3 py-2 bg-white border border-gray-200 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                      />
                      <input
                        value={spec.value}
                        onChange={e => updateSpec(idx, 'value', e.target.value)}
                        placeholder="Spec Value (e.g. 512KB)"
                        className="flex-1 px-3 py-2 bg-white border border-gray-200 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                      />
                      <button
                        type="button"
                        onClick={() => removeSpec(idx)}
                        className="w-8 h-8 rounded-lg bg-red-50 text-red-500 hover:bg-red-100 transition-colors flex items-center justify-center shrink-0"
                        title="Remove Spec"
                      >
                        <FiTrash className="text-xs" />
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-gray-400 italic text-center py-4 bg-gray-50 rounded-xl border border-dashed border-gray-200">No specifications added yet (optional).</p>
              )}
            </div>

            {/* Side / Size Variant Prices builder */}
            <div className="border-t border-gray-100 pt-6">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-xs font-bold text-gray-700 uppercase tracking-wider flex items-center gap-1.5">
                  <FiSliders className="text-blue-500" /> Side / Size Variant Prices
                </h3>
                <button
                  type="button"
                  onClick={addSideRow}
                  className="flex items-center gap-1 px-3 py-1 bg-blue-50 text-blue-600 hover:bg-blue-100 text-xs font-bold rounded-lg transition-all shadow-sm"
                >
                  <FiPlus /> Add Side Variant
                </button>
              </div>

              {/* Variant Section Label (shown to customer) */}
              <div className="mb-3">
                <label className="block text-[11px] font-bold text-gray-700 uppercase tracking-wider mb-1">
                  Variant Option Label (shown on product page)
                </label>
                <input
                  value={form.sideLabel || ''}
                  onChange={e => setForm(prev => ({ ...prev, sideLabel: e.target.value }))}
                  placeholder="e.g. Select Side / Size Option or Select Motor Size:"
                  className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-primary-500/20 font-medium text-gray-800"
                />
              </div>

              {sidesList.length > 0 ? (
                <div className="space-y-2 p-2.5 bg-gray-50 rounded-xl border border-gray-100">
                  {/* Column Header Labels */}
                  <div className="flex gap-3 items-center px-1 text-[10px] font-bold uppercase tracking-wider text-gray-500">
                    <span className="flex-1">Variant / Side Name</span>
                    <span className="w-24">Selling Price (₹)</span>
                    <span className="w-20">MRP (₹)</span>
                    <span className="w-24">Stock Qty</span>
                    <span className="w-8"></span>
                  </div>

                  <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                    {sidesList.map((side, idx) => (
                      <div key={idx} className="bg-white/90 border border-gray-200/80 rounded-xl p-2 space-y-2">
                        <div className="flex gap-3 items-center">
                          <div className="flex-1">
                            <input
                              value={side.name}
                              onChange={e => updateSideRow(idx, 'name', e.target.value)}
                              placeholder="Variant Name (e.g. 40mm Side / Small)"
                              className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                              title="Side / Size Variant Name"
                            />
                          </div>
                          <div className="w-24">
                            <input
                              type="number"
                              step="any"
                              min="0"
                              value={side.price ?? ''}
                              onChange={e => updateSideRow(idx, 'price', e.target.value)}
                              placeholder="Price (₹)"
                              className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-primary-500/20 font-bold text-gray-900"
                              title="Selling Price"
                            />
                          </div>
                          <div className="w-20">
                            <input
                              type="number"
                              step="any"
                              min="0"
                              value={side.oldPrice ?? ''}
                              onChange={e => updateSideRow(idx, 'oldPrice', e.target.value)}
                              placeholder="MRP (₹)"
                              className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-primary-500/20 text-gray-400"
                              title="MRP / Old Price"
                            />
                          </div>
                          <div className="w-24">
                            <input
                              type="number"
                              min="0"
                              value={side.stockQty ?? ''}
                              onChange={e => updateSideRow(idx, 'stockQty', e.target.value)}
                              placeholder="Qty"
                              className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-primary-500/20 font-bold text-emerald-700"
                              title="Variant Stock Quantity"
                            />
                          </div>
                          <button
                            type="button"
                            onClick={() => removeSideRow(idx)}
                            className="w-8 h-8 rounded-lg bg-red-50 text-red-500 hover:bg-red-100 transition-colors flex items-center justify-center shrink-0"
                            title="Remove Side Variant"
                          >
                            <FiTrash className="text-xs" />
                          </button>
                        </div>

                        {/* Variant Image URL or Local Upload */}
                        <div className="flex items-center gap-2 pt-1 border-t border-gray-100">
                          <div className="w-9 h-9 rounded-lg border border-gray-200 bg-gray-50 flex items-center justify-center overflow-hidden shrink-0">
                            {side.image ? (
                              <img
                                src={getMediaUrl(side.image)}
                                alt={side.name || `Variant ${idx + 1}`}
                                className="w-full h-full object-contain p-0.5"
                                onError={(e) => handleMediaError(e, side.image)}
                              />
                            ) : (
                              <FiImage className="text-gray-400 text-sm" />
                            )}
                          </div>
                          <input
                            type="text"
                            value={side.image || ''}
                            onChange={e => updateSideRow(idx, 'image', e.target.value)}
                            placeholder="Variant image URL (https://...) or upload local image"
                            className="flex-1 px-2.5 py-1.5 bg-gray-50 border border-gray-200 rounded-lg text-[11px] focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                          />
                          <label className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-600 rounded-lg text-[11px] font-bold cursor-pointer transition-colors shrink-0">
                            <FiUploadCloud className="text-xs" />
                            <span>{uploadingSideIdx === idx ? 'Uploading...' : 'Upload'}</span>
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              disabled={uploadingSideIdx === idx}
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) uploadSideImage(idx, file);
                                e.target.value = '';
                              }}
                            />
                          </label>
                          {side.image && (
                            <button
                              type="button"
                              onClick={() => updateSideRow(idx, 'image', '')}
                              className="w-7 h-7 rounded-lg bg-gray-100 hover:bg-red-50 text-gray-500 hover:text-red-500 flex items-center justify-center shrink-0 transition-colors"
                              title="Clear Variant Image"
                            >
                              <FiX className="text-xs" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <p className="text-xs text-gray-400 italic text-center py-4 bg-gray-50 rounded-xl border border-dashed border-gray-200">No side variants added yet (optional).</p>
              )}
            </div>

            {/* Image Gallery Manager */}
            <div className="border-t border-gray-100 pt-6">
              <h3 className="text-xs font-bold text-gray-700 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <FiImage className="text-blue-500" /> Image Gallery (Min 1, Max 10. Drag & Drop items to reorder. First image is primary)
              </h3>
              
              {/* Drag and Drop Zone */}
              <div
                onDragEnter={handleDragImg}
                onDragOver={handleDragImg}
                onDragLeave={handleDragImg}
                onDrop={handleDropImg}
                className={`w-full p-6 border-2 border-dashed rounded-xl flex flex-col items-center justify-center gap-2 transition-all cursor-pointer select-none mb-4 ${
                  dragActiveImg
                    ? 'border-primary-500 bg-primary-50/20 scale-[1.01]'
                    : 'border-gray-200 bg-gray-50 hover:bg-gray-100/50'
                }`}
                onClick={() => fileInputRef.current?.click()}
              >
                <input
                  type="file"
                  accept="image/*"
                  ref={fileInputRef}
                  onChange={uploadLocalImage}
                  className="hidden"
                />
                {uploadingImg ? (
                  <div className="flex flex-col items-center py-2">
                    <RoboLoader size="sm" label="Uploading Image..." />
                  </div>
                ) : (
                  <div className="text-center py-2">
                    <FiUploadCloud className={`text-4xl mx-auto mb-2 transition-colors ${dragActiveImg ? 'text-primary-600' : 'text-gray-400'}`} />
                    <p className="text-sm font-bold text-gray-700">Drag & Drop Image Here</p>
                    <p className="text-xs text-gray-400 mt-1">or click to browse local files (Max 2MB)</p>
                  </div>
                )}
              </div>

              {/* URL Input */}
              <div className="flex items-center gap-2 mb-4">
                <div className="relative flex-1">
                  <FiLink className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm" />
                  <input
                    value={imageUrlInput}
                    onChange={e => setImageUrlInput(e.target.value)}
                    placeholder="Alternatively, paste image HTTPS URL..."
                    className="w-full pl-9 pr-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
                  />
                </div>
                <button type="button" onClick={addImageUrl} className="px-3 py-2 bg-blue-50 hover:bg-blue-100 text-blue-600 rounded-lg text-xs font-bold transition-all shrink-0">Add URL</button>
              </div>

              {/* Images Grid */}
              {images.length > 0 ? (
                <div className="grid grid-cols-5 gap-3 p-3 bg-gray-50 rounded-xl border border-gray-100">
                  {images.map((img, idx) => (
                    <div
                      key={idx}
                      draggable
                      onDragStart={() => handleImgDragStart(idx)}
                      onDragOver={handleImgDragOver}
                      onDrop={() => handleImgDropItem(idx)}
                      className="relative aspect-square bg-white rounded-lg border border-gray-200 overflow-hidden group cursor-move hover:scale-[1.02] active:scale-[0.98] transition-all"
                      title="Drag to rearrange"
                    >
                      <img src={getMediaUrl(img)} alt={`Product ${idx}`} onError={(e) => handleMediaError(e, img)} className="w-full h-full object-contain p-1 pointer-events-none" />
                      {idx === 0 ? (
                        <span className="absolute bottom-1 left-1 bg-primary-600 text-white text-[9px] font-bold px-1.5 py-0.5 rounded shadow">Primary</span>
                      ) : (
                        <span className="absolute bottom-1 left-1 bg-gray-600/80 text-white text-[9px] font-medium px-1 py-0.5 rounded">#{idx + 1}</span>
                      )}
                      <button
                        type="button"
                        onClick={() => removeImage(idx)}
                        className="absolute top-1 right-1 w-6 h-6 bg-red-500 text-white rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shadow-md hover:bg-red-600"
                        title="Remove Image"
                      >
                        <FiX className="text-xs" />
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-gray-400 italic text-center py-4 bg-gray-50 rounded-xl border border-dashed border-gray-200">No images added. Please drop or upload at least one image.</p>
              )}
            </div>

            {/* Video Manager */}
            <div className="border-t border-gray-100 pt-6">
              <h3 className="text-xs font-bold text-gray-700 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <FiVideo className="text-purple-500" /> Video Section (Max 2. Drag & Drop items to reorder)
              </h3>

              {/* Drag and Drop Zone */}
              <div
                onDragEnter={handleDragVid}
                onDragOver={handleDragVid}
                onDragLeave={handleDragVid}
                onDrop={handleDropVid}
                className={`w-full p-6 border-2 border-dashed rounded-xl flex flex-col items-center justify-center gap-2 transition-all cursor-pointer select-none mb-4 ${
                  dragActiveVid
                    ? 'border-purple-500 bg-purple-50/20 scale-[1.01]'
                    : 'border-gray-200 bg-gray-50 hover:bg-gray-100/50'
                }`}
                onClick={() => videoInputRef.current?.click()}
              >
                <input
                  type="file"
                  accept="video/*"
                  ref={videoInputRef}
                  onChange={uploadLocalVideo}
                  className="hidden"
                />
                {uploadingVid ? (
                  <div className="flex flex-col items-center py-2">
                    <RoboLoader size="sm" label="Uploading Video..." />
                  </div>
                ) : (
                  <div className="text-center py-2">
                    <FiUploadCloud className={`text-4xl mx-auto mb-2 transition-colors ${dragActiveVid ? 'text-purple-600' : 'text-gray-400'}`} />
                    <p className="text-sm font-bold text-gray-700">Drag & Drop Video Here</p>
                    <p className="text-xs text-gray-400 mt-1">or click to browse local files (Max 20MB)</p>
                  </div>
                )}
              </div>

              {/* URL Input */}
              <div className="flex items-center gap-2 mb-4">
                <div className="relative flex-1">
                  <FiLink className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm" />
                  <input
                    value={videoUrlInput}
                    onChange={e => setVideoUrlInput(e.target.value)}
                    placeholder="Alternatively, paste video HTTPS URL..."
                    className="w-full pl-9 pr-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
                  />
                </div>
                <button type="button" onClick={addVideoUrl} className="px-3 py-2 bg-purple-50 hover:bg-purple-100 text-purple-600 rounded-lg text-xs font-bold transition-all shrink-0">Add URL</button>
              </div>

              {/* Videos Display Grid */}
              {videos.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-3 bg-gray-50 rounded-xl border border-gray-100">
                  {videos.map((vid, idx) => (
                    <div
                      key={idx}
                      draggable
                      onDragStart={() => handleVidDragStart(idx)}
                      onDragOver={handleVidDragOver}
                      onDrop={() => handleVidDropItem(idx)}
                      className="relative rounded-lg border border-gray-200 overflow-hidden bg-white p-2 flex flex-col group cursor-move hover:scale-[1.01] active:scale-[0.99] transition-all"
                      title="Drag to rearrange"
                    >
                      <div className="aspect-video rounded bg-black overflow-hidden flex items-center justify-center pointer-events-none">
                        <video src={getMediaUrl(vid)} className="w-full h-full object-contain" />
                      </div>
                      <span className="text-[10px] text-gray-500 mt-2 font-mono truncate">{vid}</span>
                      <button
                        type="button"
                        onClick={() => removeVideo(idx)}
                        className="absolute top-4 right-4 w-6 h-6 bg-red-500 text-white rounded-full flex items-center justify-center shadow-md hover:bg-red-600 z-10"
                        title="Remove Video"
                      >
                        <FiX className="text-xs" />
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-gray-400 italic text-center py-4 bg-gray-50 rounded-xl border border-dashed border-gray-200">No videos added yet (optional).</p>
              )}
            </div>

            {/* Footer Buttons */}
            <div className="col-span-2 flex justify-end gap-3 pt-4 border-t border-gray-100">
              <button type="button" onClick={onClose} className="px-4 py-2 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 text-sm font-semibold transition-colors">Cancel</button>
              <button type="submit" disabled={saving}
                className="px-4 py-2 rounded-lg text-white text-sm font-bold flex items-center gap-2 transition-all disabled:opacity-60 shadow-md"
                style={{ background: 'linear-gradient(135deg,#2563EB,#06B6D4)' }}>
                {saving ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <FiCheck />}
                {product?._id ? 'Update Product' : 'Add Product'}
              </button>
            </div>
          </form>
        )}
      </motion.div>
    </div>
  );
}

/* ── Main Page ── */
export default function AdminProducts({ filter }) {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [modal, setModal] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 50;

  const fetch = async () => {
    setLoading(true);
    try {
      const { data } = await api.get(`/products?limit=1000`);
      setProducts(data.products || []);
    } catch {
      setProducts([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetch();

    // Connect socket and listen for live updates
    const socket = getSocket();
    socket.on('products_update', () => {
      fetch();
    });

    return () => {
      socket.off('products_update');
    };
  }, [filter]);

  useEffect(() => { setCurrentPage(1); }, [search, filter]);

  const del = async (id) => {
    if (!confirm('Are you sure you want to delete this product?')) return;
    try {
      await api.delete(`/products/${id}`);
      fetch();
    } catch {
      alert('Delete failed');
    }
  };

  // Filter based on routing tab (Prop)
  const matchedProducts = products.filter(p => {
    if (filter === 'best-offers') return p.isBestOffer;
    if (filter === 'new-arrivals') return p.isNew;
    if (filter === 'featured') return p.isFeatured;
    return true;
  });

  // Sort: Out of Stock products at the very top, then standard order
  const sortedAndFiltered = [...matchedProducts]
    .sort((a, b) => {
      const aOut = a.stock === 'Out of Stock' || (a.stockQty !== undefined && a.stockQty <= 0);
      const bOut = b.stock === 'Out of Stock' || (b.stockQty !== undefined && b.stockQty <= 0);
      
      if (aOut && !bOut) return -1;
      if (!aOut && bOut) return 1;
      return 0;
    })
    .filter(p =>
      matchesFlexibleSearch(p.name, search) ||
      matchesFlexibleSearch(p.category, search) ||
      matchesFlexibleSearch(p.subcategory, search) ||
      (p.sides || []).some(s => matchesFlexibleSearch(s.name, search))
    );

  const getPageTitle = () => {
    if (filter === 'best-offers') return 'The Best Offers';
    if (filter === 'new-arrivals') return 'New Arrivals';
    if (filter === 'featured') return 'Featured Products';
    return 'All Products';
  };

  return (
    <div>
      <AdminHeader title={getPageTitle()} />
      <div className="p-6">
        {/* Toolbar */}
        <div className="flex items-center gap-3 mb-5">
          <div className="relative flex-1 max-w-xs">
            <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm" />
            <input className="w-full pl-9 pr-4 py-2.5 bg-white border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all shadow-sm" placeholder="Search products..." value={search} onChange={e=>setSearch(e.target.value)} />
          </div>
          <button onClick={()=>setModal('add')}
            className="ml-auto flex items-center gap-2 px-4 py-2.5 rounded-lg text-white text-sm font-bold transition-all hover:opacity-90 shadow-md"
            style={{ background: 'linear-gradient(135deg,#2563EB,#06B6D4)' }}>
            <FiPlus /> Add Product
          </button>
        </div>

        {/* Descriptive Table Format */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <RoboLoader size="lg" label="Loading products..." />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 border-b border-gray-100">
                  <tr className="text-xs text-gray-400 uppercase tracking-wide">
                    {['Product Information','Category / Path','Pricing Info','Stock Details','Specifications','Flags','Actions'].map(h=>(
                      <th key={h} className="text-left px-4 py-3 font-semibold">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {sortedAndFiltered.length===0 ? (
                    <tr><td colSpan={7} className="text-center py-12 text-gray-400 text-sm">No products found</td></tr>
                  ) : sortedAndFiltered.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage).map(p=>(
                    <motion.tr key={p._id||p.id} initial={{opacity:0}} animate={{opacity:1}} className="hover:bg-gray-50/50 transition-colors">
                      {/* Product Info */}
                      <td className="px-4 py-3 align-top">
                        <div className="flex items-start gap-3">
                          <div className="w-12 h-12 rounded-lg border border-gray-100 overflow-hidden shrink-0 flex items-center justify-center bg-gray-50">
                            {p.image && <img src={getMediaUrl(p.image)} alt={p.name} onError={(e) => handleMediaError(e, p.image)} className="w-full h-full object-contain p-1" />}
                          </div>
                          <div>
                            <span className="font-semibold text-gray-800 line-clamp-2 max-w-[180px] leading-snug">{p.name}</span>
                            {p.badge && (
                              <span className={`inline-block text-[9px] font-bold px-1.5 py-0.2 rounded-full uppercase mt-1 ${
                                p.badgeColor === 'red' ? 'bg-red-100 text-red-700' :
                                p.badgeColor === 'green' ? 'bg-green-100 text-green-700' :
                                'bg-blue-100 text-blue-700'
                              }`}>
                                {p.badge}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Category Path */}
                      <td className="px-4 py-3 align-top">
                        <div className="flex flex-col gap-0.5">
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 w-fit">{p.category}</span>
                          {p.subcategory && (
                            <span className="text-[11px] text-gray-400 font-medium pl-0.5 mt-0.5">
                              ↳ {p.subcategory}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Pricing Info */}
                      <td className="px-4 py-3 align-top">
                        <div className="flex flex-col gap-0.5">
                          <div className="text-gray-800 font-bold">₹{Number(p.price).toLocaleString('en-IN')}</div>
                          {p.oldPrice && p.oldPrice > p.price && (
                            <div className="text-[11px] text-gray-400 line-through">MRP: ₹{Number(p.oldPrice).toLocaleString('en-IN')}</div>
                          )}
                          {p.discount > 0 && (
                            <div className="text-[10px] text-green-600 font-bold bg-green-50 px-1 py-0.2 rounded w-fit mt-0.5">-{p.discount}% OFF</div>
                          )}
                        </div>
                      </td>

                      {/* Stock Details */}
                      <td className="px-4 py-3 align-top">
                        <div className="flex flex-col gap-1">
                          <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider w-fit ${
                            p.stock==='In Stock'?'bg-green-100 text-green-700':p.stock==='Limited'?'bg-amber-100 text-amber-700':'bg-red-100 text-red-700'
                          }`}>{p.stock}</span>
                          <span className="text-[11px] text-gray-500 font-semibold pl-0.5">Available: {p.stockQty ?? 0}</span>
                        </div>
                      </td>

                      {/* Specifications */}
                      <td className="px-4 py-3 align-top max-w-[200px]">
                        {p.specs && Object.keys(p.specs).length > 0 ? (
                          <div className="flex flex-wrap gap-1 max-h-16 overflow-y-auto p-1 bg-gray-50 rounded border border-gray-100">
                            {Object.entries(p.specs).map(([k, v]) => (
                              <span key={k} className="text-[10px] bg-white border border-gray-200 text-gray-600 px-1.5 py-0.5 rounded-md truncate max-w-full">
                                <strong>{k}</strong>: {v}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span className="text-gray-400 text-xs italic">No specs</span>
                        )}
                      </td>

                      {/* Flags */}
                      <td className="px-4 py-3 align-top">
                        <div className="flex flex-col gap-1">
                          <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold w-fit ${p.isFeatured?'bg-purple-100 text-purple-700':'bg-gray-100 text-gray-400'}`}>
                            {p.isFeatured ? '★ Featured' : 'Normal'}
                          </span>
                          <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold w-fit ${p.isNew?'bg-cyan-100 text-cyan-700':'bg-gray-100 text-gray-400'}`}>
                            {p.isNew ? '✦ New Arrival' : 'Standard'}
                          </span>
                          <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold w-fit ${p.isBestOffer?'bg-amber-100 text-amber-700':'bg-gray-100 text-gray-400'}`}>
                            {p.isBestOffer ? '⚡ Best Offer' : 'Regular'}
                          </span>
                        </div>
                      </td>

                      {/* Actions */}
                      <td className="px-4 py-3 align-top">
                        <div className="flex items-center gap-2">
                          <button onClick={()=>setModal(p)} className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center hover:bg-blue-100 transition-colors" title="Edit"><FiEdit2 className="text-sm"/></button>
                          <button onClick={()=>del(p._id||p.id)} className="w-8 h-8 rounded-lg bg-red-50 text-red-500 flex items-center justify-center hover:bg-red-100 transition-colors" title="Delete"><FiTrash2 className="text-sm"/></button>
                        </div>
                      </td>
                    </motion.tr>
                  ))}
                </tbody>
              </table>

              {/* Pagination Controls */}
              {sortedAndFiltered.length > itemsPerPage && (
                <div className="flex items-center justify-between border-t border-gray-100 px-6 py-4 bg-white rounded-b-2xl flex-wrap gap-4">
                  <div className="flex flex-1 justify-between sm:hidden">
                    <button
                      onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                      disabled={currentPage === 1}
                      className="px-4 py-2 border border-gray-200 rounded-xl text-xs font-semibold text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                    >
                      Previous
                    </button>
                    <button
                      onClick={() => setCurrentPage(prev => Math.min(prev + 1, Math.ceil(sortedAndFiltered.length / itemsPerPage)))}
                      disabled={currentPage === Math.ceil(sortedAndFiltered.length / itemsPerPage)}
                      className="px-4 py-2 border border-gray-200 rounded-xl text-xs font-semibold text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                    >
                      Next
                    </button>
                  </div>
                  <div className="hidden sm:flex sm:flex-1 sm:items-center sm:justify-between">
                    <div>
                      <p className="text-xs text-gray-500 font-semibold">
                        Showing <span className="text-gray-800 font-bold">{Math.min((currentPage - 1) * itemsPerPage + 1, sortedAndFiltered.length)}</span> to{' '}
                        <span className="text-gray-800 font-bold">{Math.min(currentPage * itemsPerPage, sortedAndFiltered.length)}</span> of{' '}
                        <span className="text-gray-800 font-bold">{sortedAndFiltered.length}</span> entries
                      </p>
                    </div>
                    <div>
                      <nav className="isolate inline-flex -space-x-px rounded-xl shadow-sm border border-gray-200 overflow-hidden" aria-label="Pagination">
                        <button
                          onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                          disabled={currentPage === 1}
                          className="relative inline-flex items-center px-3 py-2 text-gray-400 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                        >
                          &lt;
                        </button>
                        {Array.from({ length: Math.ceil(sortedAndFiltered.length / itemsPerPage) }, (_, i) => i + 1).map(page => (
                          <button
                            key={page}
                            onClick={() => setCurrentPage(page)}
                            className={`relative inline-flex items-center px-3.5 py-2 text-xs font-bold transition-all border-r border-gray-200 last:border-0 ${
                              currentPage === page
                                ? 'bg-blue-600 text-white'
                                : 'text-gray-700 hover:bg-gray-50 bg-white'
                            }`}
                          >
                            {page}
                          </button>
                        ))}
                        <button
                          onClick={() => setCurrentPage(prev => Math.min(prev + 1, Math.ceil(sortedAndFiltered.length / itemsPerPage)))}
                          disabled={currentPage === Math.ceil(sortedAndFiltered.length / itemsPerPage)}
                          className="relative inline-flex items-center px-3 py-2 text-gray-400 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                        >
                          &gt;
                        </button>
                      </nav>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {modal && (
        <ProductModal
          product={modal==='add'?null:modal}
          onClose={()=>setModal(null)}
          onSave={()=>{setModal(null);fetch();}}
          defaultFilter={filter}
        />
      )}
    </div>
  );
}
