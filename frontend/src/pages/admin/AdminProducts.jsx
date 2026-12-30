import { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import {
  FiSearch, FiPlus, FiEdit2, FiTrash2, FiCheck, FiX,
  FiImage, FiVideo, FiTrash, FiLink, FiUploadCloud, FiSliders, FiList,
  FiMaximize2, FiMinimize2, FiPackage, FiTag, FiArrowLeft, FiArrowRight
} from 'react-icons/fi';
import api, { getMediaUrl, handleMediaError } from '../../lib/api';
import { getSocket } from '../../lib/socket';
import AdminHeader from '../../components/admin/AdminHeader';
import AdminPagination from '../../components/admin/AdminPagination';
import AdminExcelExport from '../../components/admin/AdminExcelExport';
import { downloadExcelWorkbook, formatExcelDateTime } from '../../utils/excelExport';
import RoboLoader from '../../components/ui/RoboLoader';
import { matchesFlexibleSearch } from '../../utils/searchMatch';

/* ── Add/Edit Modal ── */
function ProductModal({ product, onClose, onSave, defaultFilter }) {
  const blank = {
    name: '',
    category: '',
    subcategory: '',
    mpn: 'N/A',
    brand: 'ComponentsDukan Pro',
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
    packLabel: 'Pack size',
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
          mpn: product.mpn || 'N/A',
          brand: product.brand || 'ComponentsDukan Pro',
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
  const [isFullScreen, setIsFullScreen] = useState(false);
  const [activeTab, setActiveTab] = useState('basic');
  const [selectedSideIdx, setSelectedSideIdx] = useState(0);
  const [variantSubTab, setVariantSubTab] = useState('details');
  const [selectedSubVariantIdx, setSelectedSubVariantIdx] = useState(0);
  const [subVariantSubTab, setSubVariantSubTab] = useState('details');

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

  // Sides / Size variant array: [{ name, price, oldPrice, stockQty, image, description, featuresText, specsList }]
  const [sidesList, setSidesList] = useState(
    product?.sides && product.sides.length > 0
      ? product.sides.map(s => ({
          name: s.name,
          price: s.price !== undefined && s.price !== null ? s.price : '',
          oldPrice: s.oldPrice && Number(s.oldPrice) > 0 ? s.oldPrice : '',
          stockQty: s.stockQty !== undefined && s.stockQty !== null ? s.stockQty : 50,
          image: s.image || (Array.isArray(s.images) ? s.images[0] : '') || '',
          images: Array.isArray(s.images) && s.images.length > 0
            ? s.images.filter(Boolean).slice(0, 2)
            : (s.image ? [s.image] : []),
          description: s.description || '',
          featuresText: Array.isArray(s.features)
            ? s.features.join('\n')
            : (typeof s.features === 'string' ? s.features : ''),
          specsList: s.specs && typeof s.specs === 'object'
            ? Object.entries(s.specs).map(([key, value]) => ({ key, value }))
            : [],
          packLabel: s.packLabel || 'Pack size',
          packs: Array.isArray(s.packs) && s.packs.length > 0
            ? s.packs.map(p => ({
                label: p.label || `Pack of ${p.packQty || 10}`,
                packQty: p.packQty !== undefined && p.packQty !== null ? p.packQty : 10,
                price: p.price !== undefined && p.price !== null ? p.price : '',
                oldPrice: p.oldPrice && Number(p.oldPrice) > 0 ? p.oldPrice : '',
                stockQty: p.stockQty !== undefined && p.stockQty !== null ? p.stockQty : 50,
              }))
            : [],
          subVariantLabel: s.subVariantLabel || 'Select Option',
          subVariants: Array.isArray(s.subVariants) && s.subVariants.length > 0
            ? s.subVariants.map(sv => ({
                name: sv.name || '',
                price: sv.price !== undefined && sv.price !== null ? sv.price : '',
                oldPrice: sv.oldPrice && Number(sv.oldPrice) > 0 ? sv.oldPrice : '',
                stockQty: sv.stockQty !== undefined && sv.stockQty !== null ? sv.stockQty : 50,
                image: sv.image || (Array.isArray(sv.images) ? sv.images[0] : '') || '',
                images: Array.isArray(sv.images) && sv.images.length > 0
                  ? sv.images.filter(Boolean).slice(0, 2)
                  : (sv.image ? [sv.image] : []),
                description: sv.description || '',
                featuresText: Array.isArray(sv.features)
                  ? sv.features.join('\n')
                  : (typeof sv.features === 'string' ? sv.features : ''),
                specsList: sv.specs && typeof sv.specs === 'object'
                  ? Object.entries(sv.specs).map(([key, value]) => ({ key, value }))
                  : [],
                packLabel: sv.packLabel || 'Pack size',
                packs: Array.isArray(sv.packs) && sv.packs.length > 0
                  ? sv.packs.map(p => ({
                      label: p.label || `Pack of ${p.packQty || 10}`,
                      packQty: p.packQty !== undefined && p.packQty !== null ? p.packQty : 10,
                      price: p.price !== undefined && p.price !== null ? p.price : '',
                      oldPrice: p.oldPrice && Number(p.oldPrice) > 0 ? p.oldPrice : '',
                      stockQty: p.stockQty !== undefined && p.stockQty !== null ? p.stockQty : 50,
                    }))
                  : [],
              }))
            : [],
        }))
      : []
  );

  const addSideRow = () => {
    const nextIdx = sidesList.length;
    setSidesList(prev => [
      ...prev,
      {
        name: '',
        price: form.price !== '' && form.price !== undefined ? form.price : '',
        oldPrice: form.oldPrice !== '' && form.oldPrice !== undefined ? form.oldPrice : '',
        stockQty: 50,
        image: '',
        images: [],
        description: '',
        featuresText: '',
        specsList: [],
        packLabel: 'Pack size',
        packs: [],
        subVariantLabel: 'Select Option',
        subVariants: [],
      }
    ]);
    setSelectedSideIdx(nextIdx);
    setSelectedSubVariantIdx(0);
    setVariantSubTab('details');
    setActiveTab('variants');
  };
  const updateSideRow = (idx, field, value) => setSidesList(prev => prev.map((item, i) => i === idx ? { ...item, [field]: value } : item));
  const removeSideRow = (idx) => {
    setSidesList(prev => {
      const next = prev.filter((_, i) => i !== idx);
      setSelectedSideIdx(curr => {
        if (next.length === 0) return 0;
        if (curr === idx) return Math.min(idx, next.length - 1);
        if (curr > idx) return curr - 1;
        return curr;
      });
      return next;
    });
  };
  const [uploadingSideIdx, setUploadingSideIdx] = useState(null);
  const [sideImageUrlInput, setSideImageUrlInput] = useState('');
  const [uploadingSubIdx, setUploadingSubIdx] = useState(null);
  const [subVariantImageUrlInput, setSubVariantImageUrlInput] = useState('');

  const addSubVariant = (sideIdx) => {
    const currSubs = sidesList[sideIdx]?.subVariants || [];
    const nextSubIdx = currSubs.length;
    setSidesList(prev => prev.map((item, i) => i === sideIdx
      ? {
          ...item,
          subVariants: [
            ...(item.subVariants || []),
            {
              name: '',
              price: item.price !== '' && item.price !== undefined ? item.price : '',
              oldPrice: item.oldPrice !== '' && item.oldPrice !== undefined ? item.oldPrice : '',
              stockQty: 50,
              image: '',
              images: [],
              description: '',
              featuresText: '',
              specsList: [],
              packLabel: 'Pack size',
              packs: [],
            },
          ],
        }
      : item
    ));
    setSelectedSubVariantIdx(nextSubIdx);
    setSubVariantSubTab('details');
    setSubVariantImageUrlInput('');
  };

  const updateSubVariant = (sideIdx, subIdx, field, value) => {
    setSidesList(prev => prev.map((item, i) => i === sideIdx
      ? {
          ...item,
          subVariants: (item.subVariants || []).map((sv, j) => j === subIdx ? { ...sv, [field]: value } : sv),
        }
      : item
    ));
  };

  const removeSubVariant = (sideIdx, subIdx) => {
    const nextLen = Math.max(0, (sidesList[sideIdx]?.subVariants?.length || 1) - 1);
    setSidesList(prev => prev.map((item, i) => i === sideIdx
      ? { ...item, subVariants: (item.subVariants || []).filter((_, j) => j !== subIdx) }
      : item
    ));
    setSelectedSubVariantIdx(curr => {
      if (nextLen === 0) return 0;
      if (curr === subIdx) return Math.min(subIdx, nextLen - 1);
      if (curr > subIdx) return curr - 1;
      return curr;
    });
  };

  const addSubVariantImageUrl = (sideIdx, subIdx) => {
    const url = subVariantImageUrlInput.trim();
    if (!url) return;
    if (!url.startsWith('http://') && !url.startsWith('https://')) {
      alert('Please enter a valid HTTP or HTTPS URL');
      return;
    }
    const currImgs = sidesList[sideIdx]?.subVariants?.[subIdx]?.images || [];
    if (currImgs.length >= 2) {
      alert('Maximum of 2 images per sub-variant reached!');
      return;
    }
    const nextImgs = [...currImgs, url].slice(0, 2);
    setSidesList(prev => prev.map((item, i) => i === sideIdx
      ? {
          ...item,
          subVariants: (item.subVariants || []).map((sv, j) => j === subIdx ? { ...sv, images: nextImgs, image: nextImgs[0] || '' } : sv),
        }
      : item
    ));
    setSubVariantImageUrlInput('');
  };

  const removeSubVariantImage = (sideIdx, subIdx, imgIdx) => {
    setSidesList(prev => prev.map((item, i) => i === sideIdx
      ? {
          ...item,
          subVariants: (item.subVariants || []).map((sv, j) => {
            if (j !== subIdx) return sv;
            const nextImgs = (sv.images || []).filter((_, k) => k !== imgIdx);
            return { ...sv, images: nextImgs, image: nextImgs[0] || '' };
          }),
        }
      : item
    ));
  };

  const uploadSubVariantImage = async (sideIdx, subIdx, file) => {
    if (!file) return;
    if ((sidesList[sideIdx]?.subVariants?.[subIdx]?.images || []).length >= 2) {
      alert('Maximum of 2 images per sub-variant reached!');
      return;
    }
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
      setUploadingSubIdx(subIdx);
      const { data } = await api.post('/upload', formData);
      if (data.success && data.url) {
        setSidesList(prev => prev.map((item, i) => i === sideIdx
          ? {
              ...item,
              subVariants: (item.subVariants || []).map((sv, j) => {
                if (j !== subIdx) return sv;
                const nextImgs = [...(sv.images || []), data.url].slice(0, 2);
                return { ...sv, images: nextImgs, image: nextImgs[0] || '' };
              }),
            }
          : item
        ));
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Sub-variant image upload failed');
    } finally {
      setUploadingSubIdx(null);
    }
  };

  const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

  const resolveUnitPricing = (basePrice, baseOldPrice, existingPacks = []) => {
    const firstValidPack = (existingPacks || []).find(p => Number(p.packQty) >= 1 && Number(p.price) > 0);
    const numPrice = basePrice !== '' && basePrice !== undefined && basePrice !== null ? Number(basePrice) : NaN;
    const derivedFromFirstPack = firstValidPack && Number.isFinite(numPrice) && numPrice === Number(firstValidPack.price);

    if (firstValidPack && (!Number.isFinite(numPrice) || numPrice <= 0 || derivedFromFirstPack)) {
      const qty = Number(firstValidPack.packQty);
      const uPrice = Number(firstValidPack.price) / qty;
      const uOld = firstValidPack.oldPrice && Number(firstValidPack.oldPrice) > 0 ? Number(firstValidPack.oldPrice) / qty : null;
      return { unitPrice: uPrice, unitOldPrice: uOld };
    }

    if (Number.isFinite(numPrice) && numPrice >= 0) {
      const numOld = baseOldPrice !== '' && baseOldPrice !== undefined && baseOldPrice !== null ? Number(baseOldPrice) : NaN;
      return { unitPrice: numPrice, unitOldPrice: Number.isFinite(numOld) && numOld > 0 ? numOld : null };
    }

    return { unitPrice: null, unitOldPrice: null };
  };

  const buildPackEntry = (presetQty, basePrice, baseOldPrice, existingPacks) => {
    const hasPreset = presetQty !== '' && presetQty !== undefined && presetQty !== null;
    const qtyNum = hasPreset ? Math.max(1, Number(presetQty) || 1) : '';
    const { unitPrice, unitOldPrice } = resolveUnitPricing(basePrice, baseOldPrice, existingPacks);
    const mult = qtyNum ? Number(qtyNum) : 1;
    return {
      label: qtyNum ? `Pack of ${qtyNum}` : '',
      packQty: qtyNum,
      price: unitPrice !== null ? round2(unitPrice * mult) : '',
      oldPrice: unitOldPrice !== null ? round2(unitOldPrice * mult) : '',
      stockQty: 50,
    };
  };

  const updatePackEntry = (pk, field, value, basePrice, baseOldPrice, existingPacks) => {
    const next = { ...pk, [field]: value };
    if (field === 'packQty') {
      const autoLabel = !pk.label || /^Pack of \d*$/i.test(String(pk.label).trim());
      if (autoLabel) {
        next.label = value !== '' ? `Pack of ${value}` : '';
      }
      const qtyNum = Number(value);
      if (Number.isFinite(qtyNum) && qtyNum >= 1) {
        const { unitPrice, unitOldPrice } = resolveUnitPricing(basePrice, baseOldPrice, existingPacks);
        if (unitPrice !== null) next.price = round2(unitPrice * qtyNum);
        if (unitOldPrice !== null) next.oldPrice = round2(unitOldPrice * qtyNum);
      }
    }
    return next;
  };

  const addSubVariantPack = (sideIdx, subIdx, presetQty = '') => {
    setSidesList(prev => prev.map((item, i) => i === sideIdx
      ? {
          ...item,
          subVariants: (item.subVariants || []).map((sv, j) => j === subIdx
            ? {
                ...sv,
                packs: [
                  ...(sv.packs || []),
                  buildPackEntry(presetQty, sv.price, sv.oldPrice, sv.packs),
                ],
              }
            : sv
          ),
        }
      : item
    ));
  };

  const updateSubVariantPack = (sideIdx, subIdx, packIdx, field, value) => {
    setSidesList(prev => prev.map((item, i) => i === sideIdx
      ? {
          ...item,
          subVariants: (item.subVariants || []).map((sv, j) => {
            if (j !== subIdx) return sv;
            return {
              ...sv,
              packs: (sv.packs || []).map((pk, k) =>
                k === packIdx ? updatePackEntry(pk, field, value, sv.price, sv.oldPrice, sv.packs) : pk
              ),
            };
          }),
        }
      : item
    ));
  };

  const removeSubVariantPack = (sideIdx, subIdx, packIdx) => {
    setSidesList(prev => prev.map((item, i) => i === sideIdx
      ? {
          ...item,
          subVariants: (item.subVariants || []).map((sv, j) => j === subIdx
            ? { ...sv, packs: (sv.packs || []).filter((_, k) => k !== packIdx) }
            : sv
          ),
        }
      : item
    ));
  };

  const addSubVariantSpec = (sideIdx, subIdx) => {
    setSidesList(prev => prev.map((item, i) => i === sideIdx
      ? {
          ...item,
          subVariants: (item.subVariants || []).map((sv, j) => j === subIdx
            ? { ...sv, specsList: [...(sv.specsList || []), { key: '', value: '' }] }
            : sv
          ),
        }
      : item
    ));
  };

  const updateSubVariantSpec = (sideIdx, subIdx, specIdx, field, value) => {
    setSidesList(prev => prev.map((item, i) => i === sideIdx
      ? {
          ...item,
          subVariants: (item.subVariants || []).map((sv, j) => j === subIdx
            ? {
                ...sv,
                specsList: (sv.specsList || []).map((sp, k) => k === specIdx ? { ...sp, [field]: value } : sp),
              }
            : sv
          ),
        }
      : item
    ));
  };

  const removeSubVariantSpec = (sideIdx, subIdx, specIdx) => {
    setSidesList(prev => prev.map((item, i) => i === sideIdx
      ? {
          ...item,
          subVariants: (item.subVariants || []).map((sv, j) => j === subIdx
            ? { ...sv, specsList: (sv.specsList || []).filter((_, k) => k !== specIdx) }
            : sv
          ),
        }
      : item
    ));
  };

  const addSideImageUrl = (sideIdx) => {
    const url = sideImageUrlInput.trim();
    if (!url) return;
    if (!url.startsWith('http://') && !url.startsWith('https://')) {
      alert('Please enter a valid HTTP or HTTPS URL');
      return;
    }
    const currImgs = sidesList[sideIdx]?.images || [];
    if (currImgs.length >= 2) {
      alert('Maximum of 2 images per variant reached!');
      return;
    }
    const nextImgs = [...currImgs, url].slice(0, 2);
    setSidesList(prev => prev.map((item, i) => i === sideIdx ? { ...item, images: nextImgs, image: nextImgs[0] || '' } : item));
    setSideImageUrlInput('');
  };

  const removeSideImage = (sideIdx, imgIdx) => {
    setSidesList(prev => prev.map((item, i) => {
      if (i !== sideIdx) return item;
      const nextImgs = (item.images || []).filter((_, j) => j !== imgIdx);
      return { ...item, images: nextImgs, image: nextImgs[0] || '' };
    }));
  };

  const addSideSpec = (sideIdx) => {
    setSidesList(prev => prev.map((item, i) => i === sideIdx
      ? { ...item, specsList: [...(item.specsList || []), { key: '', value: '' }] }
      : item
    ));
  };
  const updateSideSpec = (sideIdx, specIdx, field, value) => {
    setSidesList(prev => prev.map((item, i) => i === sideIdx
      ? {
          ...item,
          specsList: (item.specsList || []).map((sp, j) => j === specIdx ? { ...sp, [field]: value } : sp),
        }
      : item
    ));
  };
  const removeSideSpec = (sideIdx, specIdx) => {
    setSidesList(prev => prev.map((item, i) => i === sideIdx
      ? { ...item, specsList: (item.specsList || []).filter((_, j) => j !== specIdx) }
      : item
    ));
  };

  const addSidePack = (sideIdx, presetQty = '') => {
    setSidesList(prev => prev.map((item, i) => i === sideIdx
      ? {
          ...item,
          packs: [
            ...(item.packs || []),
            buildPackEntry(presetQty, item.price, item.oldPrice, item.packs),
          ],
        }
      : item
    ));
  };
  const updateSidePack = (sideIdx, packIdx, field, value) => {
    setSidesList(prev => prev.map((item, i) => {
      if (i !== sideIdx) return item;
      return {
        ...item,
        packs: (item.packs || []).map((pk, j) =>
          j === packIdx ? updatePackEntry(pk, field, value, item.price, item.oldPrice, item.packs) : pk
        ),
      };
    }));
  };
  const removeSidePack = (sideIdx, packIdx) => {
    setSidesList(prev => prev.map((item, i) => i === sideIdx
      ? { ...item, packs: (item.packs || []).filter((_, j) => j !== packIdx) }
      : item
    ));
  };

  // Pack size options array: [{ label, packQty, price, oldPrice, stockQty }]
  const [packsList, setPacksList] = useState(
    product?.packs && product.packs.length > 0
      ? product.packs.map(p => ({
          label: p.label || `Pack of ${p.packQty || 10}`,
          packQty: p.packQty !== undefined && p.packQty !== null ? p.packQty : 10,
          price: p.price !== undefined && p.price !== null ? p.price : '',
          oldPrice: p.oldPrice && Number(p.oldPrice) > 0 ? p.oldPrice : '',
          stockQty: p.stockQty !== undefined && p.stockQty !== null ? p.stockQty : 50,
        }))
      : []
  );

  const addPackRow = (presetQty = '') => {
    setPacksList(prev => [
      ...prev,
      buildPackEntry(presetQty, form.price, form.oldPrice, prev),
    ]);
  };
  const updatePackRow = (idx, field, value) => {
    setPacksList(prev => prev.map((item, i) =>
      i === idx ? updatePackEntry(item, field, value, form.price, form.oldPrice, prev) : item
    ));
  };
  const removePackRow = (idx) => setPacksList(prev => prev.filter((_, i) => i !== idx));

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

  const syncTopLevelPacks = (nextUnitPrice, nextUnitMrp) => {
    setPacksList(prev => prev.map(pk => {
      const qty = Math.max(1, Number(pk.packQty) || 1);
      return {
        ...pk,
        price: round2(nextUnitPrice * qty),
        oldPrice: nextUnitMrp > 0 ? round2(nextUnitMrp * qty) : '',
      };
    }));
  };

  // Price / Discount / OldPrice autofetch logic (preserves raw input string so clearing "0" works cleanly)
  const handleMrpChange = (val) => {
    if (val === '') {
      setForm(prev => ({
        ...prev,
        oldPrice: '',
        price: 0
      }));
      syncTopLevelPacks(0, 0);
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
    syncTopLevelPacks(finalPrice, mrp);
  };

  const handleDiscountChange = (val) => {
    if (val === '') {
      const mrp = Math.max(0, Number(form.oldPrice) || 0);
      setForm(prev => ({
        ...prev,
        discount: '',
        price: mrp
      }));
      syncTopLevelPacks(mrp, mrp);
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
    syncTopLevelPacks(finalPrice, mrp);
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

      // Filter and format side variant options (with per-variant description, features, specs, packs & nested sub-variants)
      const validSides = sidesList
        .map(s => {
          const validSubVariants = (s.subVariants || [])
            .map(sv => {
              const validSubPacks = (sv.packs || [])
                .filter(p => Number(p.packQty) >= 1 && p.price !== '' && Number(p.price) >= 0)
                .map(p => ({
                  label: String(p.label || '').trim() || `Pack of ${Number(p.packQty)}`,
                  packQty: Math.max(1, parseInt(p.packQty, 10) || 1),
                  price: Number(p.price),
                  oldPrice: p.oldPrice !== '' && Number(p.oldPrice) > 0 ? Number(p.oldPrice) : null,
                  stockQty: p.stockQty !== '' && p.stockQty !== undefined ? Math.max(0, Number(p.stockQty) || 0) : 50,
                }));
              const hasSubDirectPrice = sv.price !== '' && sv.price !== undefined && Number(sv.price) >= 0;
              if (!String(sv.name || '').trim() || (!hasSubDirectPrice && validSubPacks.length === 0)) {
                return null;
              }
              const subSpecs = {};
              (sv.specsList || []).forEach(sp => {
                if (String(sp.key || '').trim() && String(sp.value || '').trim()) {
                  subSpecs[String(sp.key).trim()] = String(sp.value).trim();
                }
              });
              const subFeatures = String(sv.featuresText || '')
                .split('\n')
                .map(f => f.trim().replace(/^[•\-*\s]+/, ''))
                .filter(Boolean);
              const subImgs = Array.isArray(sv.images) && sv.images.length > 0
                ? sv.images.map(u => String(u || '').trim()).filter(Boolean).slice(0, 2)
                : (String(sv.image || '').trim() ? [String(sv.image).trim()] : []);

              return {
                name: String(sv.name).trim(),
                price: validSubPacks.length > 0 ? validSubPacks[0].price : Number(sv.price),
                oldPrice: validSubPacks.length > 0
                  ? validSubPacks[0].oldPrice
                  : (sv.oldPrice !== '' && Number(sv.oldPrice) > 0 ? Number(sv.oldPrice) : null),
                stockQty: validSubPacks.length > 0
                  ? validSubPacks.reduce((sum, p) => sum + Math.max(0, Number(p.stockQty) || 0), 0)
                  : (sv.stockQty !== '' && sv.stockQty !== undefined ? Math.max(0, Number(sv.stockQty) || 0) : 50),
                image: subImgs[0] || '',
                images: subImgs,
                description: String(sv.description || '').trim(),
                features: subFeatures,
                specs: subSpecs,
                packLabel: String(sv.packLabel || '').trim() || 'Pack size',
                packs: validSubPacks,
              };
            })
            .filter(Boolean);

          const validSidePacks = validSubVariants.length > 0
            ? []
            : (s.packs || [])
                .filter(p => Number(p.packQty) >= 1 && p.price !== '' && Number(p.price) >= 0)
                .map(p => ({
                  label: String(p.label || '').trim() || `Pack of ${Number(p.packQty)}`,
                  packQty: Math.max(1, parseInt(p.packQty, 10) || 1),
                  price: Number(p.price),
                  oldPrice: p.oldPrice !== '' && Number(p.oldPrice) > 0 ? Number(p.oldPrice) : null,
                  stockQty: p.stockQty !== '' && p.stockQty !== undefined ? Math.max(0, Number(p.stockQty) || 0) : 50,
                }));

          const hasDirectPrice = s.price !== '' && s.price !== undefined && Number(s.price) >= 0;
          if (!s.name.trim() || (!hasDirectPrice && validSidePacks.length === 0 && validSubVariants.length === 0)) {
            return null;
          }

          const variantSpecs = {};
          (s.specsList || []).forEach(sp => {
            if (String(sp.key || '').trim() && String(sp.value || '').trim()) {
              variantSpecs[String(sp.key).trim()] = String(sp.value).trim();
            }
          });
          const variantFeatures = String(s.featuresText || '')
            .split('\n')
            .map(f => f.trim().replace(/^[•\-*\s]+/, ''))
            .filter(Boolean);

          const derivedPrice = validSubVariants.length > 0
            ? validSubVariants[0].price
            : validSidePacks.length > 0
              ? validSidePacks[0].price
              : Number(s.price);
          const derivedOldPrice = validSubVariants.length > 0
            ? validSubVariants[0].oldPrice
            : validSidePacks.length > 0
              ? validSidePacks[0].oldPrice
              : (s.oldPrice !== '' && Number(s.oldPrice) > 0 ? Number(s.oldPrice) : null);
          const derivedStockQty = validSubVariants.length > 0
            ? validSubVariants.reduce((sum, sv) => sum + Math.max(0, Number(sv.stockQty) || 0), 0)
            : validSidePacks.length > 0
              ? validSidePacks.reduce((sum, p) => sum + Math.max(0, Number(p.stockQty) || 0), 0)
              : (s.stockQty !== '' && s.stockQty !== undefined ? Math.max(0, Number(s.stockQty) || 0) : 50);

          const sideImgs = Array.isArray(s.images) && s.images.length > 0
            ? s.images.map(u => String(u || '').trim()).filter(Boolean).slice(0, 2)
            : (String(s.image || '').trim() ? [String(s.image).trim()] : []);

          return {
            name: s.name.trim(),
            price: derivedPrice,
            oldPrice: derivedOldPrice,
            stockQty: derivedStockQty,
            image: sideImgs[0] || '',
            images: sideImgs,
            description: String(s.description || '').trim(),
            features: variantFeatures,
            specs: variantSpecs,
            packLabel: String(s.packLabel || '').trim() || 'Pack size',
            packs: validSidePacks,
            subVariantLabel: String(s.subVariantLabel || '').trim() || 'Select Option',
            subVariants: validSubVariants,
          };
        })
        .filter(Boolean);

      const validPacks = validSides.length > 0
        ? []
        : packsList
            .filter(p => Number(p.packQty) >= 1 && p.price !== '' && Number(p.price) >= 0)
            .map(p => ({
              label: String(p.label || '').trim() || `Pack of ${Number(p.packQty)}`,
              packQty: Math.max(1, parseInt(p.packQty, 10) || 1),
              price: Number(p.price),
              oldPrice: p.oldPrice !== '' && Number(p.oldPrice) > 0 ? Number(p.oldPrice) : null,
              stockQty: p.stockQty !== '' && p.stockQty !== undefined ? Math.max(0, Number(p.stockQty) || 0) : 50,
            }));

      if (sidesList.length > 0 && validSides.length === 0) {
        alert('Please enter at least one Side / Size Variant name with a Selling Price (₹) or Pack Option, or remove empty variant rows.');
        setSaving(false);
        return;
      }

      if (validSides.length === 0 && packsList.length > 0 && validPacks.length === 0) {
        alert('Please enter at least one Pack Qty and Selling Price (₹), or remove empty pack rows.');
        setSaving(false);
        return;
      }

      // Filter and format key features from textarea lines
      const validFeatures = featuresText
        .split('\n')
        .map(f => f.trim().replace(/^[•\-*\s]+/, ''))
        .filter(Boolean);

      // Derive product price & stock from Side Variants or Pack Options when configured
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
      } else if (validPacks.length > 0) {
        const primaryPack = validPacks[0];
        const hasManualPrice =
          form.price !== '' && form.price !== undefined && form.price !== null && Number(form.price) > 0;
        const hasManualMrp =
          form.oldPrice !== '' && form.oldPrice !== undefined && form.oldPrice !== null && Number(form.oldPrice) > 0;
        computedPrice = hasManualPrice ? Number(form.price) : primaryPack.price;
        mrpVal = hasManualMrp ? Number(form.oldPrice) : primaryPack.oldPrice;
        discountVal =
          mrpVal && mrpVal > computedPrice
            ? Math.min(100, Math.round(((mrpVal - computedPrice) / mrpVal) * 100))
            : Math.min(100, Math.max(0, Number(form.discount) || 0));
        resolvedStockQty =
          form.stockQty !== '' && form.stockQty !== undefined && form.stockQty !== null
            ? Math.max(0, Number(form.stockQty) || 0)
            : validPacks.reduce((sum, p) => sum + Math.max(0, Number(p.stockQty) || 0), 0);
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
        mpn: String(form.mpn || '').trim() || 'N/A',
        brand: String(form.brand || '').trim() || 'ComponentsDukan Pro',
        price: computedPrice,
        oldPrice: mrpVal,
        discount: discountVal,
        stockQty: resolvedStockQty,
        stock: resolvedStockQty === 0 ? 'Out of Stock' : resolvedStockQty <= 5 ? 'Limited' : 'In Stock',
        features: validFeatures,
        sides: validSides,
        packs: validPacks,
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
    if ((sidesList[idx]?.images || []).length >= 2) {
      alert('Maximum of 2 images per variant reached!');
      return;
    }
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
        setSidesList(prev => prev.map((item, i) => {
          if (i !== idx) return item;
          const nextImgs = [...(item.images || []), data.url].slice(0, 2);
          return { ...item, images: nextImgs, image: nextImgs[0] || '' };
        }));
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
  const hasSides = sidesList.length > 0;

  const modalTabs = [
    { id: 'basic', label: '1. Basic Info' },
    ...(!hasSides
      ? [{ id: 'pricing', label: '2. Pricing, Packs & Specs' }]
      : []),
    {
      id: 'variants',
      label: hasSides
        ? `2. Variants (${sidesList.length})`
        : '3. Variants',
    },
    { id: 'media', label: `${hasSides ? '3' : '4'}. Media (${images.length})` },
  ];

  const currentTab = modalTabs.some(t => t.id === activeTab) ? activeTab : (hasSides ? 'variants' : 'pricing');
  const currentTabIdx = modalTabs.findIndex(t => t.id === currentTab);
  const safeSideIdx = hasSides ? Math.min(selectedSideIdx, sidesList.length - 1) : 0;
  const activeSide = hasSides ? sidesList[safeSideIdx] : null;
  const activeSidePacks = activeSide?.packs || [];
  const hasActiveSidePacks = activeSidePacks.length > 0;
  const activeSubVariants = activeSide?.subVariants || [];
  const hasActiveSubVariants = activeSubVariants.length > 0;
  const safeSubIdx = hasActiveSubVariants ? Math.min(selectedSubVariantIdx, activeSubVariants.length - 1) : 0;
  const activeSubVariant = hasActiveSubVariants ? activeSubVariants[safeSubIdx] : null;
  const activeSubPacks = activeSubVariant?.packs || [];
  const hasActiveSubPacks = activeSubPacks.length > 0;

  const stockBadgeStyle =
    form.stock === 'Out of Stock'
      ? 'bg-rose-50 text-rose-700 border-rose-200'
      : form.stock === 'Limited'
        ? 'bg-amber-50 text-amber-700 border-amber-200'
        : 'bg-emerald-50 text-emerald-700 border-emerald-200';

  return (
    <div
      className={`fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center backdrop-blur-sm transition-all duration-200 ${
        isFullScreen ? 'p-0' : 'p-2 sm:p-4'
      }`}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.97, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className={`bg-slate-50 shadow-2xl flex flex-col overflow-hidden transition-all duration-200 ${
          isFullScreen
            ? 'w-screen h-screen max-w-none max-h-screen rounded-none'
            : 'w-full max-w-6xl max-h-[92vh] rounded-2xl border border-gray-200/80'
        }`}
      >
        {/* Sticky Top Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 sm:px-6 py-3.5 border-b border-gray-200/80 bg-white shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center text-white shadow-sm shrink-0"
              style={{ background: 'linear-gradient(135deg,#2563EB,#06B6D4)' }}
            >
              <FiPackage className="text-base" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="font-display font-bold text-base sm:text-lg text-gray-900 truncate">
                  {product?._id ? 'Edit Product Details' : 'Add New Product'}
                </h2>
                {product?._id && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                    Editing
                  </span>
                )}
              </div>
              <p className="text-[11px] text-gray-500 truncate">
                {form.name?.trim() ? form.name : 'Step-by-step product setup'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setIsFullScreen(prev => !prev)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors ${
                isFullScreen
                  ? 'bg-[#005274] text-white border-[#005274] hover:bg-[#00415c]'
                  : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-100'
              }`}
              title={isFullScreen ? 'Exit Full Screen' : 'Open Full Screen'}
            >
              {isFullScreen ? <FiMinimize2 className="text-sm" /> : <FiMaximize2 className="text-sm" />}
              <span className="hidden sm:inline">{isFullScreen ? 'Exit Full Screen' : 'Full Screen'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-lg bg-gray-100 text-gray-600 flex items-center justify-center hover:bg-rose-50 hover:text-rose-600 transition-colors"
              title="Close"
            >
              <FiX />
            </button>
          </div>
        </div>

        {/* Clean Step Tabs */}
        {!loadingConfig && (
          <div className="px-4 sm:px-6 bg-white border-b border-gray-200/80 flex items-center gap-1 overflow-x-auto no-scrollbar shrink-0">
            {modalTabs.map(tab => {
              const isActive = currentTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-4 py-3 text-xs font-bold whitespace-nowrap border-b-2 transition-all -mb-px ${
                    isActive
                      ? 'border-[#005274] text-[#005274] bg-sky-50/40'
                      : 'border-transparent text-gray-500 hover:text-gray-800 hover:bg-gray-50/70'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        )}

        {loadingConfig ? (
          <div className="flex-1 flex items-center justify-center py-16 bg-white">
            <RoboLoader size="lg" label="Loading product form..." />
          </div>
        ) : (
          <form onSubmit={save} noValidate className="flex flex-col flex-1 min-h-0">
            {/* Scrollable Body showing ONLY active tab */}
            <div className="flex-1 overflow-y-auto p-3 sm:p-4">

              {/* TAB 1: BASIC INFO */}
              {currentTab === 'basic' && (
                <div className="bg-white rounded-2xl border border-gray-200/80 shadow-xs p-4 sm:p-5 space-y-4 w-full">
                  <div className="flex items-center gap-2 border-b border-gray-100 pb-3">
                    <span className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center text-sm">
                      <FiTag />
                    </span>
                    <div>
                      <h3 className="text-sm font-bold text-gray-900">Basic Information</h3>
                      <p className="text-[11px] text-gray-500">Product title, category, description, warranty &amp; highlights</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="md:col-span-2">
                      <label className="block text-xs font-semibold text-gray-700 mb-1.5">Product Name *</label>
                      <input
                        className="w-full px-3.5 py-2.5 bg-slate-50/70 border border-gray-200 rounded-xl text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all font-medium text-gray-900"
                        value={form.name}
                        onChange={e => f('name', e.target.value)}
                        placeholder="e.g. Arduino Uno R3 Compatible Board"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1.5">Category</label>
                      <select
                        className="w-full px-3.5 py-2.5 bg-slate-50/70 border border-gray-200 rounded-xl text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all font-medium"
                        value={form.category}
                        onChange={e => handleCategoryChange(e.target.value)}
                      >
                        <option value="">General / Default</option>
                        {categories.map(c => <option key={c._id} value={c.name}>{c.name}</option>)}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1.5">Subcategory</label>
                      <select
                        className="w-full px-3.5 py-2.5 bg-slate-50/70 border border-gray-200 rounded-xl text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all font-medium"
                        value={form.subcategory}
                        onChange={e => f('subcategory', e.target.value)}
                      >
                        <option value="">No Subcategory</option>
                        {currentSubcategories.map(s => <option key={s._id} value={s.name}>{s.name}</option>)}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1.5">MPN (Manufacturer Part Number)</label>
                      <input
                        className="w-full px-3.5 py-2.5 bg-slate-50/70 border border-gray-200 rounded-xl text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all font-medium text-gray-900"
                        value={form.mpn ?? ''}
                        onChange={e => f('mpn', e.target.value)}
                        placeholder="e.g. ARD-UNO-R3 or N/A"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1.5">Brand</label>
                      <input
                        className="w-full px-3.5 py-2.5 bg-slate-50/70 border border-gray-200 rounded-xl text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all font-medium text-gray-900"
                        value={form.brand ?? ''}
                        onChange={e => f('brand', e.target.value)}
                        placeholder="e.g. ComponentsDukan Pro"
                      />
                    </div>

                    <div className="md:col-span-2">
                      <label className="block text-xs font-semibold text-gray-700 mb-1.5">Description</label>
                      <textarea
                        rows={3}
                        className="w-full px-3.5 py-2.5 bg-slate-50/70 border border-gray-200 rounded-xl text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all resize-y"
                        value={form.description}
                        onChange={e => f('description', e.target.value)}
                        placeholder="Detailed overview, use cases, or compatibility notes..."
                      />
                    </div>
                  </div>

                  {/* Secondary Details Box */}
                  <div className="p-4 bg-slate-50/70 rounded-xl border border-gray-200/70 space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1">Product Badge</label>
                        <select
                          className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-primary-500/20 font-medium"
                          value={form.badge}
                          onChange={e => handleBadgeSelect(e.target.value)}
                        >
                          <option value="">No Badge</option>
                          {badges.map(b => <option key={b._id} value={b.name}>{b.name} ({b.color})</option>)}
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1">Warranty Period</label>
                        <input
                          className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-primary-500/20 font-medium"
                          value={form.warranty}
                          onChange={e => f('warranty', e.target.value)}
                          placeholder="e.g. 1 Year"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1">Return Window</label>
                        <input
                          className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-primary-500/20 font-medium"
                          value={form.easyReturn}
                          onChange={e => f('easyReturn', e.target.value)}
                          placeholder="e.g. 7 Days"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 pt-1">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500 mr-1">
                        Show in:
                      </span>
                      {[
                        { key: 'isFeatured', label: 'Featured Product' },
                        { key: 'isNew', label: 'New Arrival Banner' },
                        { key: 'isBestOffer', label: 'The Best Offer' },
                      ].map(flag => (
                        <label
                          key={flag.key}
                          className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer select-none transition-all ${
                            form[flag.key]
                              ? 'bg-blue-50 border-blue-300 text-blue-800'
                              : 'bg-white border-gray-200 text-gray-700 hover:bg-gray-50'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={Boolean(form[flag.key])}
                            onChange={e => f(flag.key, e.target.checked)}
                            className="rounded border-gray-300 text-primary-600 focus:ring-primary-500/20"
                          />
                          <span>{flag.label}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: PRICING, PACK OPTIONS & FEATURES/SPECS (Hidden automatically when Variants exist) */}
              {currentTab === 'pricing' && !hasSides && (
                <div className="space-y-4 w-full">

                  {/* Standard Price & Inventory */}
                  <div className="bg-white rounded-2xl border border-gray-200/80 shadow-xs p-4 sm:p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 pb-3">
                      <div className="flex items-center gap-2">
                        <span className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center text-sm font-bold">
                          ₹
                        </span>
                        <div>
                          <h3 className="text-sm font-bold text-gray-900">Standard Price &amp; Inventory</h3>
                          <p className="text-[11px] text-gray-500">Set MRP, discount %, and available quantity</p>
                        </div>
                      </div>
                      <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold border ${stockBadgeStyle}`}>
                        {form.stock}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1.5">Original Price / MRP (₹)</label>
                        <input
                          type="number"
                          step="any"
                          className="w-full px-3.5 py-2.5 bg-slate-50/70 border border-gray-200 rounded-xl text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all font-medium"
                          value={form.oldPrice ?? ''}
                          placeholder="0"
                          onChange={e => handleMrpChange(e.target.value)}
                          min="0"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1.5">Discount %</label>
                        <input
                          type="number"
                          step="any"
                          className="w-full px-3.5 py-2.5 bg-slate-50/70 border border-gray-200 rounded-xl text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all font-medium"
                          value={form.discount ?? ''}
                          placeholder="0"
                          onChange={e => handleDiscountChange(e.target.value)}
                          min="0"
                          max="100"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1.5">Calculated Selling Price (₹)</label>
                        <div className="w-full px-3.5 py-2.5 bg-blue-50/70 border border-blue-200/80 rounded-xl text-sm font-extrabold text-[#005274] select-none">
                          ₹{(Number(form.price) || 0).toLocaleString('en-IN')}.00
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1.5">Quantity</label>
                        <input
                          type="number"
                          className="w-full px-3.5 py-2.5 bg-slate-50/70 border border-gray-200 rounded-xl text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all font-medium"
                          value={form.stockQty ?? ''}
                          placeholder="0"
                          onChange={e => handleQuantityChange(e.target.value)}
                          min="0"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1.5">Stock Status</label>
                        <div className="w-full px-3.5 py-2.5 bg-gray-100 border border-gray-200 rounded-xl text-sm font-bold text-gray-700 select-none capitalize">
                          {form.stock}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Pack of Options right on the same tab */}
                  <div className="bg-white rounded-2xl border border-gray-200/80 shadow-xs p-4 sm:p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 pb-3">
                      <div className="flex items-center gap-2">
                        <span className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center text-sm">
                          <FiPackage />
                        </span>
                        <div>
                          <h3 className="text-sm font-bold text-gray-900">Pack of Options</h3>
                          <p className="text-[11px] text-gray-500">Add pack sizes like Pack of 10, 20, 30 directly here</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <select
                          value=""
                          onChange={(e) => {
                            if (e.target.value) addPackRow(e.target.value);
                          }}
                          className="px-3 py-1.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-lg text-xs font-bold focus:outline-none cursor-pointer"
                        >
                          <option value="">+ Add Pack of (Qty)...</option>
                          {[10, 20, 30, 50, 100, 200, 500].map(q => (
                            <option key={q} value={q}>Pack of {q}</option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => addPackRow('')}
                          className="inline-flex items-center gap-1 px-3 py-1.5 bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200 text-xs font-bold rounded-lg transition-all"
                        >
                          <FiPlus /> Custom Pack
                        </button>
                      </div>
                    </div>

                    {packsList.length > 0 && (
                      <>
                        <div>
                          <label className="block text-xs font-semibold text-gray-700 mb-1">Pack Section Label</label>
                          <input
                            value={form.packLabel || ''}
                            onChange={e => setForm(prev => ({ ...prev, packLabel: e.target.value }))}
                            placeholder="e.g. Pack size"
                            className="w-full sm:w-72 px-3 py-2 bg-slate-50/70 border border-gray-200 rounded-xl text-xs focus:bg-white focus:outline-none font-medium"
                          />
                        </div>

                        <div className="space-y-2.5">
                          {packsList.map((pack, idx) => (
                            <div key={idx} className="flex flex-wrap sm:flex-nowrap items-end gap-2.5 bg-slate-50/70 border border-gray-200 rounded-xl p-3">
                              <div className="w-[calc(35%-0.4rem)] sm:w-24">
                                <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-500 mb-1">Pack Qty</label>
                                <input
                                  type="number"
                                  min="1"
                                  value={pack.packQty ?? ''}
                                  onChange={e => updatePackRow(idx, 'packQty', e.target.value)}
                                  placeholder="10"
                                  className="w-full px-2.5 py-2 bg-white border border-gray-200 rounded-lg text-xs font-bold text-gray-900 focus:outline-none"
                                />
                              </div>
                              <div className="w-[calc(65%-0.4rem)] sm:flex-1">
                                <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-500 mb-1">Display Label</label>
                                <input
                                  value={pack.label ?? ''}
                                  onChange={e => updatePackRow(idx, 'label', e.target.value)}
                                  placeholder="Pack of 10"
                                  className="w-full px-2.5 py-2 bg-white border border-gray-200 rounded-lg text-xs font-semibold text-gray-800 focus:outline-none"
                                />
                              </div>
                              <div className="w-[calc(33%-0.5rem)] sm:w-28">
                                <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-500 mb-1">Selling Price (₹)</label>
                                <input
                                  type="number"
                                  step="any"
                                  min="0"
                                  value={pack.price ?? ''}
                                  onChange={e => updatePackRow(idx, 'price', e.target.value)}
                                  placeholder="0"
                                  className="w-full px-2.5 py-2 bg-white border border-gray-200 rounded-lg text-xs font-bold text-gray-900 focus:outline-none"
                                />
                              </div>
                              <div className="w-[calc(33%-0.5rem)] sm:w-24">
                                <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-500 mb-1">MRP (₹)</label>
                                <input
                                  type="number"
                                  step="any"
                                  min="0"
                                  value={pack.oldPrice ?? ''}
                                  onChange={e => updatePackRow(idx, 'oldPrice', e.target.value)}
                                  placeholder="0"
                                  className="w-full px-2.5 py-2 bg-white border border-gray-200 rounded-lg text-xs text-gray-600 focus:outline-none"
                                />
                              </div>
                              <div className="w-[calc(33%-0.5rem)] sm:w-24">
                                <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-500 mb-1">Stock Qty</label>
                                <input
                                  type="number"
                                  min="0"
                                  value={pack.stockQty ?? ''}
                                  onChange={e => updatePackRow(idx, 'stockQty', e.target.value)}
                                  placeholder="0"
                                  className="w-full px-2.5 py-2 bg-white border border-gray-200 rounded-lg text-xs font-bold text-emerald-700 focus:outline-none"
                                />
                              </div>
                              <button
                                type="button"
                                onClick={() => removePackRow(idx)}
                                className="w-9 h-[34px] rounded-lg bg-red-50 text-red-500 hover:bg-red-100 border border-red-200/70 transition-colors flex items-center justify-center shrink-0"
                                title="Remove Pack Option"
                              >
                                <FiTrash className="text-xs" />
                              </button>
                            </div>
                          ))}
                        </div>
                      </>
                    )}
                  </div>

                  {/* Features & Technical Specifications inside Tab 2 */}
                  <div className="bg-white rounded-2xl border border-gray-200/80 shadow-xs p-4 sm:p-5 space-y-4 w-full">
                    <div className="flex items-center gap-2 border-b border-gray-100 pb-3">
                      <span className="w-7 h-7 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center text-sm">
                        <FiList />
                      </span>
                      <div>
                        <h3 className="text-sm font-bold text-gray-900">Features &amp; Technical Specifications</h3>
                        <p className="text-[11px] text-gray-500">Product highlights and specification rows (optional)</p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                      <div>
                        <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">
                          Key Features (One per line)
                        </label>
                        <textarea
                          rows={6}
                          className="w-full px-3.5 py-3 bg-slate-50/70 border border-gray-200 rounded-xl text-xs font-medium focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all resize-y leading-relaxed"
                          placeholder="Enter key features (one per line):&#10;• High efficiency power regulation&#10;• 5V-12V operating voltage range&#10;• ESD & Surge protected I/O pins"
                          value={featuresText}
                          onChange={(e) => setFeaturesText(e.target.value)}
                        />
                      </div>

                      <div className="flex flex-col">
                        <div className="flex items-center justify-between mb-2">
                          <label className="text-xs font-bold text-gray-700 uppercase tracking-wider">
                            Technical Specifications
                          </label>
                          <button
                            type="button"
                            onClick={addSpec}
                            className="inline-flex items-center gap-1 px-3 py-1.5 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 text-xs font-bold rounded-lg border border-emerald-200 transition-all"
                          >
                            <FiPlus /> Add Spec Row
                          </button>
                        </div>

                        {specsList.length > 0 ? (
                          <div className="space-y-2 max-h-56 overflow-y-auto p-2.5 bg-slate-50 rounded-xl border border-gray-200/70">
                            {specsList.map((spec, idx) => (
                              <div key={idx} className="flex gap-2 items-center">
                                <input
                                  value={spec.key}
                                  onChange={e => updateSpec(idx, 'key', e.target.value)}
                                  placeholder="Spec Name (e.g. RAM)"
                                  className="flex-1 min-w-0 px-3 py-2 bg-white border border-gray-200 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                                />
                                <input
                                  value={spec.value}
                                  onChange={e => updateSpec(idx, 'value', e.target.value)}
                                  placeholder="Spec Value (e.g. 512KB)"
                                  className="flex-1 min-w-0 px-3 py-2 bg-white border border-gray-200 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-primary-500/20"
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
                          <div className="flex-1 flex items-center justify-center text-xs text-gray-400 italic py-8 bg-slate-50/70 rounded-xl border border-dashed border-gray-200">
                            No specifications added yet (optional).
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 3: SIDE / SIZE VARIANT PRICES (Adding any variant automatically hides Tab 2) */}
              {currentTab === 'variants' && (
                <div className="space-y-4 w-full">
                  {hasSides && activeSide ? (
                    <div className="bg-white rounded-2xl border border-gray-200/80 shadow-xs overflow-hidden">
                      {/* Header Bar */}
                      <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-5 py-3.5 border-b border-gray-100 bg-white">
                        <div className="flex items-center gap-2">
                          <span className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center text-sm">
                            <FiSliders />
                          </span>
                          <div>
                            <h3 className="text-sm font-bold text-gray-900">Side / Size Variant Prices</h3>
                            <p className="text-[11px] text-gray-500">Select a variant below to set its price, image, pack options &amp; specs</p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 flex-1 sm:flex-initial sm:min-w-[260px] justify-end">
                          <input
                            value={form.sideLabel || ''}
                            onChange={e => setForm(prev => ({ ...prev, sideLabel: e.target.value }))}
                            placeholder="Option label (e.g. Select Side / Size Option)"
                            className="flex-1 sm:w-56 px-3 py-1.5 bg-slate-50 border border-gray-200 rounded-lg text-xs focus:bg-white focus:outline-none font-medium"
                            title="Label shown above variants on the product page"
                          />
                          <button
                            type="button"
                            onClick={addSideRow}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 text-white hover:bg-blue-700 text-xs font-bold rounded-lg transition-all shrink-0 shadow-xs"
                          >
                            <FiPlus /> Add Variant
                          </button>
                        </div>
                      </div>

                      {/* Master-Detail Body */}
                      <div className="grid grid-cols-1 md:grid-cols-12 min-h-[380px]">
                        {/* Left Sidebar: Variant Selector List */}
                        <div className="md:col-span-4 border-b md:border-b-0 md:border-r border-gray-100 bg-slate-50/70 p-3 space-y-2 max-h-[480px] overflow-y-auto">
                          {sidesList.map((side, idx) => {
                            const isSelected = safeSideIdx === idx;
                            const sPacks = side.packs || [];
                            const sSubs = side.subVariants || [];
                            const displayVariantPrice = sSubs.length > 0
                              ? (sSubs[0]?.packs?.[0]?.price ?? sSubs[0]?.price)
                              : (sPacks.length > 0 ? sPacks[0]?.price : side.price);
                            const thumbImg = (side.images && side.images[0]) || side.image;
                            return (
                              <div
                                key={idx}
                                onClick={() => {
                                  setSelectedSideIdx(idx);
                                  setSelectedSubVariantIdx(0);
                                  setSideImageUrlInput('');
                                  setSubVariantImageUrlInput('');
                                }}
                                className={`flex items-center gap-2.5 p-2.5 rounded-xl border cursor-pointer transition-all ${
                                  isSelected
                                    ? 'bg-white border-[#005274] ring-2 ring-[#005274]/15 shadow-xs'
                                    : 'bg-white/80 border-gray-200 hover:border-gray-300'
                                }`}
                              >
                                <div className="w-10 h-10 rounded-lg border border-gray-200 bg-slate-50 flex items-center justify-center overflow-hidden shrink-0">
                                  {thumbImg ? (
                                    <img
                                      src={getMediaUrl(thumbImg)}
                                      alt={side.name || `Variant ${idx + 1}`}
                                      className="w-full h-full object-contain p-0.5"
                                      onError={(e) => handleMediaError(e, thumbImg)}
                                    />
                                  ) : (
                                    <span className="text-[11px] font-bold text-gray-400">#{idx + 1}</span>
                                  )}
                                </div>

                                <div className="min-w-0 flex-1">
                                  <p className={`text-xs font-bold truncate ${isSelected ? 'text-[#005274]' : 'text-gray-900'}`}>
                                    {side.name?.trim() || `Variant #${idx + 1}`}
                                  </p>
                                  <div className="flex items-center gap-1.5 text-[11px] text-gray-500 mt-0.5 flex-wrap">
                                    <span className="font-bold text-gray-800">
                                      ₹{Number(displayVariantPrice || 0).toLocaleString('en-IN')}
                                    </span>
                                    {sSubs.length > 0 ? (
                                      <span className="px-1.5 py-0.2 bg-blue-50 text-blue-700 border border-blue-200 rounded text-[9px] font-bold">
                                        {sSubs.length} sub-variants
                                      </span>
                                    ) : sPacks.length > 0 && (
                                      <span className="px-1.5 py-0.2 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded text-[9px] font-bold">
                                        {sPacks.length} packs
                                      </span>
                                    )}
                                  </div>
                                </div>

                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    removeSideRow(idx);
                                  }}
                                  className="w-7 h-7 rounded-lg text-gray-400 hover:bg-red-50 hover:text-red-500 flex items-center justify-center shrink-0 transition-colors"
                                  title="Delete Variant"
                                >
                                  <FiTrash className="text-xs" />
                                </button>
                              </div>
                            );
                          })}
                        </div>

                        {/* Right Panel: Selected Variant Editor */}
                        <div className="md:col-span-8 p-4 sm:p-5 flex flex-col space-y-4">
                          {/* Sub-tabs inside selected variant */}
                          <div className="flex items-center justify-between gap-2 flex-wrap border-b border-gray-100 pb-3">
                            <span className="text-xs font-extrabold text-gray-900">
                              Editing: <span className="text-[#005274]">{activeSide.name?.trim() || `Variant #${safeSideIdx + 1}`}</span>
                            </span>
                            <div className="inline-flex bg-slate-100 p-1 rounded-xl gap-1 flex-wrap">
                              {[
                                { id: 'details', label: 'Price & Image' },
                                { id: 'subvariants', label: `Sub-Variants${hasActiveSubVariants ? ` (${activeSubVariants.length})` : ''}` },
                                ...(!hasActiveSubVariants
                                  ? [{ id: 'packs', label: `Pack Options${hasActiveSidePacks ? ` (${activeSidePacks.length})` : ''}` }]
                                  : []),
                                { id: 'specs', label: 'Description & Specs' },
                              ].map(sub => (
                                <button
                                  key={sub.id}
                                  type="button"
                                  onClick={() => setVariantSubTab(sub.id)}
                                  className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition-all ${
                                    variantSubTab === sub.id
                                      ? 'bg-white text-[#005274] shadow-2xs'
                                      : 'text-gray-600 hover:text-gray-900'
                                  }`}
                                >
                                  {sub.label}
                                </button>
                              ))}
                            </div>
                          </div>

                          {/* Sub-tab 1: Variant Price & Image */}
                          {variantSubTab === 'details' && (
                            <div className="space-y-4">
                              <div>
                                <label className="block text-xs font-semibold text-gray-700 mb-1.5">Variant / Side Name *</label>
                                <input
                                  value={activeSide.name}
                                  onChange={e => updateSideRow(safeSideIdx, 'name', e.target.value)}
                                  placeholder="e.g. 1/4 Watt, 40mm Side, or Small"
                                  className="w-full px-3.5 py-2.5 bg-slate-50/70 border border-gray-200 rounded-xl text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary-500/20 font-medium"
                                />
                              </div>

                              {!hasActiveSidePacks && !hasActiveSubVariants && (
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                  <div>
                                    <label className="block text-xs font-semibold text-gray-700 mb-1.5">Selling Price (₹) *</label>
                                    <input
                                      type="number"
                                      step="any"
                                      min="0"
                                      value={activeSide.price ?? ''}
                                      onChange={e => updateSideRow(safeSideIdx, 'price', e.target.value)}
                                      placeholder="0"
                                      className="w-full px-3.5 py-2.5 bg-slate-50/70 border border-gray-200 rounded-xl text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary-500/20 font-bold text-gray-900"
                                    />
                                  </div>
                                  <div>
                                    <label className="block text-xs font-semibold text-gray-700 mb-1.5">MRP (₹)</label>
                                    <input
                                      type="number"
                                      step="any"
                                      min="0"
                                      value={activeSide.oldPrice ?? ''}
                                      onChange={e => updateSideRow(safeSideIdx, 'oldPrice', e.target.value)}
                                      placeholder="0"
                                      className="w-full px-3.5 py-2.5 bg-slate-50/70 border border-gray-200 rounded-xl text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary-500/20 text-gray-600"
                                    />
                                  </div>
                                  <div>
                                    <label className="block text-xs font-semibold text-gray-700 mb-1.5">Stock Qty</label>
                                    <input
                                      type="number"
                                      min="0"
                                      value={activeSide.stockQty ?? ''}
                                      onChange={e => updateSideRow(safeSideIdx, 'stockQty', e.target.value)}
                                      placeholder="50"
                                      className="w-full px-3.5 py-2.5 bg-slate-50/70 border border-gray-200 rounded-xl text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary-500/20 font-bold text-emerald-700"
                                    />
                                  </div>
                                </div>
                              )}

                              {/* Variant Images (Max 2) */}
                              <div className="p-3.5 bg-slate-50/70 rounded-xl border border-gray-200/80 space-y-3">
                                <div className="flex items-center justify-between gap-2">
                                  <label className="block text-xs font-semibold text-gray-700">
                                    Variant Images ({(activeSide.images || []).length}/2 Max)
                                  </label>
                                  <label
                                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors ${
                                      (activeSide.images || []).length >= 2 || uploadingSideIdx === safeSideIdx
                                        ? 'bg-gray-100 text-gray-400 border-gray-200 cursor-not-allowed'
                                        : 'bg-blue-50 hover:bg-blue-100 text-blue-700 border-blue-200 cursor-pointer'
                                    }`}
                                  >
                                    <FiUploadCloud className="text-sm" />
                                    <span>{uploadingSideIdx === safeSideIdx ? 'Uploading...' : 'Upload Image'}</span>
                                    <input
                                      type="file"
                                      accept="image/*"
                                      className="hidden"
                                      disabled={(activeSide.images || []).length >= 2 || uploadingSideIdx === safeSideIdx}
                                      onChange={(e) => {
                                        const file = e.target.files?.[0];
                                        if (file) uploadSideImage(safeSideIdx, file);
                                        e.target.value = '';
                                      }}
                                    />
                                  </label>
                                </div>

                                <div className="flex items-center gap-2">
                                  <input
                                    type="text"
                                    value={sideImageUrlInput}
                                    disabled={(activeSide.images || []).length >= 2}
                                    onChange={e => setSideImageUrlInput(e.target.value)}
                                    placeholder={(activeSide.images || []).length >= 2 ? 'Max 2 images reached' : 'Paste variant image HTTPS URL...'}
                                    className="flex-1 px-3 py-2 bg-white border border-gray-200 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-primary-500/20 disabled:bg-gray-100"
                                  />
                                  <button
                                    type="button"
                                    disabled={(activeSide.images || []).length >= 2}
                                    onClick={() => addSideImageUrl(safeSideIdx)}
                                    className="px-3 py-2 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 rounded-lg text-xs font-bold transition-all shrink-0 disabled:opacity-50 disabled:cursor-not-allowed"
                                  >
                                    Add URL
                                  </button>
                                </div>

                                {(activeSide.images || []).length > 0 ? (
                                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                                    {(activeSide.images || []).map((vImg, imgIdx) => (
                                      <div
                                        key={imgIdx}
                                        className="relative aspect-square bg-white rounded-xl border border-gray-200 overflow-hidden group"
                                      >
                                        <img
                                          src={getMediaUrl(vImg)}
                                          alt={`${activeSide.name || 'Variant'} ${imgIdx + 1}`}
                                          onError={(e) => handleMediaError(e, vImg)}
                                          className="w-full h-full object-contain p-1.5"
                                        />
                                        <span className="absolute bottom-1 left-1 bg-[#005274] text-white text-[9px] font-bold px-1.5 py-0.5 rounded">
                                          {imgIdx === 0 ? 'Primary' : `#${imgIdx + 1}`}
                                        </span>
                                        <button
                                          type="button"
                                          onClick={() => removeSideImage(safeSideIdx, imgIdx)}
                                          className="absolute top-1 right-1 w-6 h-6 bg-red-500 text-white rounded-full flex items-center justify-center shadow-sm hover:bg-red-600"
                                          title="Remove Variant Image"
                                        >
                                          <FiX className="text-xs" />
                                        </button>
                                      </div>
                                    ))}
                                  </div>
                                ) : (
                                  <p className="text-[11px] text-gray-400 italic text-center py-3 bg-white rounded-lg border border-dashed border-gray-200">
                                    No variant images added yet (max 2 optional).
                                  </p>
                                )}
                              </div>
                            </div>
                          )}

                          {/* Sub-tab 2: Variant Sub-Variants (Unlimited nested sub-variants inside this Variant) */}
                          {variantSubTab === 'subvariants' && (
                            <div className="space-y-3">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <input
                                  value={activeSide.subVariantLabel || ''}
                                  onChange={e => updateSideRow(safeSideIdx, 'subVariantLabel', e.target.value)}
                                  placeholder="Sub-variant label (e.g. Resistance / Size)"
                                  className="px-3 py-1.5 bg-slate-50 border border-gray-200 rounded-lg text-xs font-medium flex-1 min-w-[180px] focus:bg-white focus:outline-none"
                                />
                                <button
                                  type="button"
                                  onClick={() => addSubVariant(safeSideIdx)}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 text-white hover:bg-blue-700 text-xs font-bold rounded-lg transition-all shrink-0"
                                >
                                  <FiPlus /> Add Sub-Variant
                                </button>
                              </div>

                              {hasActiveSubVariants && activeSubVariant ? (
                                <div className="space-y-3">
                                  {/* Sub-Variant Pills Selector */}
                                  <div className="flex flex-wrap gap-1.5 p-2 bg-slate-50 rounded-xl border border-gray-200/80 max-h-32 overflow-y-auto">
                                    {activeSubVariants.map((sv, sIdx) => {
                                      const isSubSel = safeSubIdx === sIdx;
                                      const svPrice = sv.packs?.length > 0 ? sv.packs[0]?.price : sv.price;
                                      return (
                                        <div
                                          key={sIdx}
                                          onClick={() => {
                                            setSelectedSubVariantIdx(sIdx);
                                            setSubVariantImageUrlInput('');
                                          }}
                                          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs cursor-pointer transition-all ${
                                            isSubSel
                                              ? 'bg-[#005274] text-white border-[#005274] font-bold shadow-2xs'
                                              : 'bg-white text-gray-800 border-gray-200 hover:border-gray-300 font-medium'
                                          }`}
                                        >
                                          <span className="truncate max-w-[120px]">
                                            {sv.name?.trim() || `#${sIdx + 1}`}
                                          </span>
                                          <span className={`text-[10px] ${isSubSel ? 'text-sky-100' : 'text-gray-500'}`}>
                                            ₹{Number(svPrice || 0).toLocaleString('en-IN')}
                                          </span>
                                          <button
                                            type="button"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              removeSubVariant(safeSideIdx, sIdx);
                                            }}
                                            className={`ml-0.5 rounded p-0.5 ${isSubSel ? 'hover:bg-white/20 text-white' : 'hover:bg-red-50 text-gray-400 hover:text-red-500'}`}
                                            title="Remove Sub-Variant"
                                          >
                                            <FiX className="text-[11px]" />
                                          </button>
                                        </div>
                                      );
                                    })}
                                  </div>

                                  {/* Active Sub-Variant Editor */}
                                  <div className="p-3.5 bg-slate-50/70 rounded-xl border border-gray-200 space-y-3">
                                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-200/80 pb-2.5">
                                      <span className="text-xs font-extrabold text-gray-900">
                                        Sub-Variant: <span className="text-[#005274]">{activeSubVariant.name?.trim() || `#${safeSubIdx + 1}`}</span>
                                      </span>
                                      <div className="inline-flex bg-white p-1 rounded-lg border border-gray-200 gap-1">
                                        {[
                                          { id: 'details', label: 'Price & Image' },
                                          { id: 'packs', label: `Pack Options${hasActiveSubPacks ? ` (${activeSubPacks.length})` : ''}` },
                                          { id: 'specs', label: 'Description & Specs' },
                                        ].map(t => (
                                          <button
                                            key={t.id}
                                            type="button"
                                            onClick={() => setSubVariantSubTab(t.id)}
                                            className={`px-2.5 py-1 rounded text-[11px] font-bold transition-all ${
                                              subVariantSubTab === t.id
                                                ? 'bg-[#005274] text-white'
                                                : 'text-gray-600 hover:text-gray-900'
                                            }`}
                                          >
                                            {t.label}
                                          </button>
                                        ))}
                                      </div>
                                    </div>

                                    {subVariantSubTab === 'details' && (
                                      <div className="space-y-3">
                                        <div>
                                          <label className="block text-xs font-semibold text-gray-700 mb-1">Sub-Variant Name *</label>
                                          <input
                                            value={activeSubVariant.name}
                                            onChange={e => updateSubVariant(safeSideIdx, safeSubIdx, 'name', e.target.value)}
                                            placeholder="e.g. 100 Ohm, 1K Ohm, or 5mm"
                                            className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-primary-500/20 font-medium"
                                          />
                                        </div>

                                        {!hasActiveSubPacks && (
                                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                                            <div>
                                              <label className="block text-[11px] font-semibold text-gray-700 mb-1">Selling Price (₹) *</label>
                                              <input
                                                type="number"
                                                step="any"
                                                min="0"
                                                value={activeSubVariant.price ?? ''}
                                                onChange={e => updateSubVariant(safeSideIdx, safeSubIdx, 'price', e.target.value)}
                                                placeholder="0"
                                                className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-xs font-bold text-gray-900 focus:outline-none"
                                              />
                                            </div>
                                            <div>
                                              <label className="block text-[11px] font-semibold text-gray-700 mb-1">MRP (₹)</label>
                                              <input
                                                type="number"
                                                step="any"
                                                min="0"
                                                value={activeSubVariant.oldPrice ?? ''}
                                                onChange={e => updateSubVariant(safeSideIdx, safeSubIdx, 'oldPrice', e.target.value)}
                                                placeholder="0"
                                                className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-xs text-gray-600 focus:outline-none"
                                              />
                                            </div>
                                            <div>
                                              <label className="block text-[11px] font-semibold text-gray-700 mb-1">Stock Qty</label>
                                              <input
                                                type="number"
                                                min="0"
                                                value={activeSubVariant.stockQty ?? ''}
                                                onChange={e => updateSubVariant(safeSideIdx, safeSubIdx, 'stockQty', e.target.value)}
                                                placeholder="50"
                                                className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-xs font-bold text-emerald-700 focus:outline-none"
                                              />
                                            </div>
                                          </div>
                                        )}

                                        {/* Sub-Variant Images (Max 2) */}
                                        <div className="p-3 bg-white rounded-xl border border-gray-200 space-y-2.5">
                                          <div className="flex items-center justify-between gap-2">
                                            <label className="text-xs font-semibold text-gray-700">
                                              Sub-Variant Images ({(activeSubVariant.images || []).length}/2 Max)
                                            </label>
                                            <label
                                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors ${
                                                (activeSubVariant.images || []).length >= 2 || uploadingSubIdx === safeSubIdx
                                                  ? 'bg-gray-100 text-gray-400 border-gray-200 cursor-not-allowed'
                                                  : 'bg-blue-50 hover:bg-blue-100 text-blue-700 border-blue-200 cursor-pointer'
                                              }`}
                                            >
                                              <FiUploadCloud className="text-xs" />
                                              <span>{uploadingSubIdx === safeSubIdx ? 'Uploading...' : 'Upload Image'}</span>
                                              <input
                                                type="file"
                                                accept="image/*"
                                                className="hidden"
                                                disabled={(activeSubVariant.images || []).length >= 2 || uploadingSubIdx === safeSubIdx}
                                                onChange={(e) => {
                                                  const file = e.target.files?.[0];
                                                  if (file) uploadSubVariantImage(safeSideIdx, safeSubIdx, file);
                                                  e.target.value = '';
                                                }}
                                              />
                                            </label>
                                          </div>

                                          <div className="flex items-center gap-2">
                                            <input
                                              type="text"
                                              value={subVariantImageUrlInput}
                                              disabled={(activeSubVariant.images || []).length >= 2}
                                              onChange={e => setSubVariantImageUrlInput(e.target.value)}
                                              placeholder={(activeSubVariant.images || []).length >= 2 ? 'Max 2 images reached' : 'Paste image HTTPS URL...'}
                                              className="flex-1 px-2.5 py-1.5 bg-slate-50 border border-gray-200 rounded-lg text-xs focus:bg-white focus:outline-none disabled:bg-gray-100"
                                            />
                                            <button
                                              type="button"
                                              disabled={(activeSubVariant.images || []).length >= 2}
                                              onClick={() => addSubVariantImageUrl(safeSideIdx, safeSubIdx)}
                                              className="px-2.5 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 rounded-lg text-xs font-bold shrink-0 disabled:opacity-50"
                                            >
                                              Add URL
                                            </button>
                                          </div>

                                          {(activeSubVariant.images || []).length > 0 && (
                                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                                              {(activeSubVariant.images || []).map((svImg, imgIdx) => (
                                                <div key={imgIdx} className="relative aspect-square bg-slate-50 rounded-lg border border-gray-200 overflow-hidden">
                                                  <img
                                                    src={getMediaUrl(svImg)}
                                                    alt={`${activeSubVariant.name || 'Sub-Variant'} ${imgIdx + 1}`}
                                                    onError={(e) => handleMediaError(e, svImg)}
                                                    className="w-full h-full object-contain p-1"
                                                  />
                                                  <button
                                                    type="button"
                                                    onClick={() => removeSubVariantImage(safeSideIdx, safeSubIdx, imgIdx)}
                                                    className="absolute top-1 right-1 w-5 h-5 bg-red-500 text-white rounded-full flex items-center justify-center shadow-xs hover:bg-red-600"
                                                    title="Remove Image"
                                                  >
                                                    <FiX className="text-[10px]" />
                                                  </button>
                                                </div>
                                              ))}
                                            </div>
                                          )}
                                        </div>
                                      </div>
                                    )}

                                    {subVariantSubTab === 'packs' && (
                                      <div className="space-y-3">
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                          <input
                                            value={activeSubVariant.packLabel || ''}
                                            onChange={e => updateSubVariant(safeSideIdx, safeSubIdx, 'packLabel', e.target.value)}
                                            placeholder="Section label (e.g. Pack size)"
                                            className="px-2.5 py-1.5 bg-white border border-gray-200 rounded-lg text-xs font-medium w-40 focus:outline-none"
                                          />
                                          <div className="flex items-center gap-2">
                                            <select
                                              value=""
                                              onChange={(e) => {
                                                if (e.target.value) addSubVariantPack(safeSideIdx, safeSubIdx, e.target.value);
                                              }}
                                              className="px-2.5 py-1.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-lg text-xs font-bold focus:outline-none cursor-pointer"
                                            >
                                              <option value="">+ Pack of (Qty)...</option>
                                              {[10, 20, 30, 50, 100, 200, 500].map(q => (
                                                <option key={q} value={q}>Pack of {q}</option>
                                              ))}
                                            </select>
                                            <button
                                              type="button"
                                              onClick={() => addSubVariantPack(safeSideIdx, safeSubIdx, '')}
                                              className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200 text-xs font-bold rounded-lg"
                                            >
                                              <FiPlus /> Custom Pack
                                            </button>
                                          </div>
                                        </div>

                                        {hasActiveSubPacks ? (
                                          <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                                            {activeSubPacks.map((pk, pkIdx) => (
                                              <div key={pkIdx} className="flex flex-wrap sm:flex-nowrap items-end gap-2 bg-white border border-gray-200 rounded-lg p-2">
                                                <div className="w-[calc(35%-0.3rem)] sm:w-18">
                                                  <label className="block text-[9px] font-bold uppercase text-gray-500 mb-0.5">Qty</label>
                                                  <input
                                                    type="number"
                                                    min="1"
                                                    value={pk.packQty ?? ''}
                                                    onChange={e => updateSubVariantPack(safeSideIdx, safeSubIdx, pkIdx, 'packQty', e.target.value)}
                                                    placeholder="10"
                                                    className="w-full px-2 py-1 bg-slate-50 border border-gray-200 rounded text-xs font-bold text-gray-900 focus:outline-none"
                                                  />
                                                </div>
                                                <div className="w-[calc(65%-0.3rem)] sm:flex-1">
                                                  <label className="block text-[9px] font-bold uppercase text-gray-500 mb-0.5">Label</label>
                                                  <input
                                                    value={pk.label ?? ''}
                                                    onChange={e => updateSubVariantPack(safeSideIdx, safeSubIdx, pkIdx, 'label', e.target.value)}
                                                    placeholder="Pack of 10"
                                                    className="w-full px-2 py-1 bg-white border border-gray-200 rounded text-xs font-semibold text-gray-800 focus:outline-none"
                                                  />
                                                </div>
                                                <div className="w-[calc(33%-0.4rem)] sm:w-22">
                                                  <label className="block text-[9px] font-bold uppercase text-gray-500 mb-0.5">Price (₹)</label>
                                                  <input
                                                    type="number"
                                                    step="any"
                                                    min="0"
                                                    value={pk.price ?? ''}
                                                    onChange={e => updateSubVariantPack(safeSideIdx, safeSubIdx, pkIdx, 'price', e.target.value)}
                                                    placeholder="0"
                                                    className="w-full px-2 py-1 bg-white border border-gray-200 rounded text-xs font-bold text-gray-900 focus:outline-none"
                                                  />
                                                </div>
                                                <div className="w-[calc(33%-0.4rem)] sm:w-20">
                                                  <label className="block text-[9px] font-bold uppercase text-gray-500 mb-0.5">MRP (₹)</label>
                                                  <input
                                                    type="number"
                                                    step="any"
                                                    min="0"
                                                    value={pk.oldPrice ?? ''}
                                                    onChange={e => updateSubVariantPack(safeSideIdx, safeSubIdx, pkIdx, 'oldPrice', e.target.value)}
                                                    placeholder="0"
                                                    className="w-full px-2 py-1 bg-white border border-gray-200 rounded text-xs text-gray-600 focus:outline-none"
                                                  />
                                                </div>
                                                <div className="w-[calc(33%-0.4rem)] sm:w-18">
                                                  <label className="block text-[9px] font-bold uppercase text-gray-500 mb-0.5">Stock</label>
                                                  <input
                                                    type="number"
                                                    min="0"
                                                    value={pk.stockQty ?? ''}
                                                    onChange={e => updateSubVariantPack(safeSideIdx, safeSubIdx, pkIdx, 'stockQty', e.target.value)}
                                                    placeholder="0"
                                                    className="w-full px-2 py-1 bg-white border border-gray-200 rounded text-xs font-bold text-emerald-700 focus:outline-none"
                                                  />
                                                </div>
                                                <button
                                                  type="button"
                                                  onClick={() => removeSubVariantPack(safeSideIdx, safeSubIdx, pkIdx)}
                                                  className="w-7 h-[28px] rounded bg-red-50 text-red-500 hover:bg-red-100 flex items-center justify-center shrink-0"
                                                  title="Remove Pack"
                                                >
                                                  <FiTrash className="text-[11px]" />
                                                </button>
                                              </div>
                                            ))}
                                          </div>
                                        ) : (
                                          <p className="text-xs text-gray-400 italic text-center py-5 bg-white rounded-lg border border-dashed border-gray-200">
                                            No pack options added for this sub-variant yet.
                                          </p>
                                        )}
                                      </div>
                                    )}

                                    {subVariantSubTab === 'specs' && (
                                      <div className="space-y-3">
                                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                                          <div>
                                            <label className="block text-xs font-semibold text-gray-700 mb-1">Sub-Variant Description</label>
                                            <textarea
                                              rows={3}
                                              value={activeSubVariant.description || ''}
                                              onChange={e => updateSubVariant(safeSideIdx, safeSubIdx, 'description', e.target.value)}
                                              placeholder="Optional description specific to this sub-variant..."
                                              className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-xs focus:outline-none resize-y"
                                            />
                                          </div>
                                          <div>
                                            <label className="block text-xs font-semibold text-gray-700 mb-1">Sub-Variant Features (One per line)</label>
                                            <textarea
                                              rows={3}
                                              value={activeSubVariant.featuresText || ''}
                                              onChange={e => updateSubVariant(safeSideIdx, safeSubIdx, 'featuresText', e.target.value)}
                                              placeholder="One feature per line..."
                                              className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-xs focus:outline-none resize-y"
                                            />
                                          </div>
                                        </div>

                                        <div>
                                          <div className="flex items-center justify-between mb-1.5">
                                            <label className="text-xs font-semibold text-gray-700">Sub-Variant Technical Specifications</label>
                                            <button
                                              type="button"
                                              onClick={() => addSubVariantSpec(safeSideIdx, safeSubIdx)}
                                              className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 rounded-lg text-xs font-bold"
                                            >
                                              <FiPlus /> Add Spec
                                            </button>
                                          </div>
                                          {(activeSubVariant.specsList || []).length > 0 ? (
                                            <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                                              {(activeSubVariant.specsList || []).map((sp, spIdx) => (
                                                <div key={spIdx} className="flex gap-2 items-center">
                                                  <input
                                                    value={sp.key}
                                                    onChange={e => updateSubVariantSpec(safeSideIdx, safeSubIdx, spIdx, 'key', e.target.value)}
                                                    placeholder="Spec Name"
                                                    className="flex-1 px-2.5 py-1.5 bg-white border border-gray-200 rounded-lg text-xs focus:outline-none"
                                                  />
                                                  <input
                                                    value={sp.value}
                                                    onChange={e => updateSubVariantSpec(safeSideIdx, safeSubIdx, spIdx, 'value', e.target.value)}
                                                    placeholder="Spec Value"
                                                    className="flex-1 px-2.5 py-1.5 bg-white border border-gray-200 rounded-lg text-xs focus:outline-none"
                                                  />
                                                  <button
                                                    type="button"
                                                    onClick={() => removeSubVariantSpec(safeSideIdx, safeSubIdx, spIdx)}
                                                    className="w-7 h-7 rounded-lg bg-red-50 text-red-500 hover:bg-red-100 flex items-center justify-center shrink-0"
                                                  >
                                                    <FiTrash className="text-xs" />
                                                  </button>
                                                </div>
                                              ))}
                                            </div>
                                          ) : (
                                            <p className="text-xs text-gray-400 italic py-3 text-center bg-white rounded-lg border border-dashed border-gray-200">
                                              No specs added for this sub-variant (optional).
                                            </p>
                                          )}
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                </div>
                              ) : (
                                <div className="p-6 text-center bg-slate-50/70 rounded-xl border border-dashed border-gray-200 space-y-2">
                                  <p className="text-xs text-gray-500">
                                    No sub-variants inside <strong>{activeSide.name?.trim() || `Variant #${safeSideIdx + 1}`}</strong> yet.
                                  </p>
                                  <p className="text-[11px] text-gray-400">
                                    Use &quot;+ Add Sub-Variant&quot; if this variant contains multiple sub-options (e.g. 10 sub-variants in Variant 1, 5 in Variant 2), each with separate Pack Options, Description &amp; Specs.
                                  </p>
                                </div>
                              )}
                            </div>
                          )}

                          {/* Sub-tab 3: Variant Pack Options (when no sub-variants) */}
                          {variantSubTab === 'packs' && !hasActiveSubVariants && (
                            <div className="space-y-3">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <input
                                  value={activeSide.packLabel || ''}
                                  onChange={e => updateSideRow(safeSideIdx, 'packLabel', e.target.value)}
                                  placeholder="Section label (e.g. Pack size)"
                                  className="px-3 py-1.5 bg-slate-50 border border-gray-200 rounded-lg text-xs font-medium w-44 focus:bg-white focus:outline-none"
                                />
                                <div className="flex items-center gap-2">
                                  <select
                                    value=""
                                    onChange={(e) => {
                                      if (e.target.value) addSidePack(safeSideIdx, e.target.value);
                                    }}
                                    className="px-3 py-1.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-lg text-xs font-bold focus:outline-none cursor-pointer"
                                  >
                                    <option value="">+ Pack of (Qty)...</option>
                                    {[10, 20, 30, 50, 100, 200, 500].map(q => (
                                      <option key={q} value={q}>Pack of {q}</option>
                                    ))}
                                  </select>
                                  <button
                                    type="button"
                                    onClick={() => addSidePack(safeSideIdx, '')}
                                    className="inline-flex items-center gap-1 px-3 py-1.5 bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200 text-xs font-bold rounded-lg transition-all"
                                  >
                                    <FiPlus /> Custom Pack
                                  </button>
                                </div>
                              </div>

                              {hasActiveSidePacks ? (
                                <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                                  {activeSidePacks.map((pk, pkIdx) => (
                                    <div key={pkIdx} className="flex flex-wrap sm:flex-nowrap items-end gap-2 bg-slate-50/70 border border-gray-200 rounded-xl p-2.5">
                                      <div className="w-[calc(35%-0.3rem)] sm:w-20">
                                        <label className="block text-[9px] font-bold uppercase text-gray-500 mb-1">Qty</label>
                                        <input
                                          type="number"
                                          min="1"
                                          value={pk.packQty ?? ''}
                                          onChange={e => updateSidePack(safeSideIdx, pkIdx, 'packQty', e.target.value)}
                                          placeholder="10"
                                          className="w-full px-2.5 py-1.5 bg-white border border-gray-200 rounded-lg text-xs font-bold text-gray-900 focus:outline-none"
                                        />
                                      </div>
                                      <div className="w-[calc(65%-0.3rem)] sm:flex-1">
                                        <label className="block text-[9px] font-bold uppercase text-gray-500 mb-1">Label</label>
                                        <input
                                          value={pk.label ?? ''}
                                          onChange={e => updateSidePack(safeSideIdx, pkIdx, 'label', e.target.value)}
                                          placeholder="Pack of 10"
                                          className="w-full px-2.5 py-1.5 bg-white border border-gray-200 rounded-lg text-xs font-semibold text-gray-800 focus:outline-none"
                                        />
                                      </div>
                                      <div className="w-[calc(33%-0.4rem)] sm:w-24">
                                        <label className="block text-[9px] font-bold uppercase text-gray-500 mb-1">Price (₹)</label>
                                        <input
                                          type="number"
                                          step="any"
                                          min="0"
                                          value={pk.price ?? ''}
                                          onChange={e => updateSidePack(safeSideIdx, pkIdx, 'price', e.target.value)}
                                          placeholder="0"
                                          className="w-full px-2.5 py-1.5 bg-white border border-gray-200 rounded-lg text-xs font-bold text-gray-900 focus:outline-none"
                                        />
                                      </div>
                                      <div className="w-[calc(33%-0.4rem)] sm:w-20">
                                        <label className="block text-[9px] font-bold uppercase text-gray-500 mb-1">MRP (₹)</label>
                                        <input
                                          type="number"
                                          step="any"
                                          min="0"
                                          value={pk.oldPrice ?? ''}
                                          onChange={e => updateSidePack(safeSideIdx, pkIdx, 'oldPrice', e.target.value)}
                                          placeholder="0"
                                          className="w-full px-2.5 py-1.5 bg-white border border-gray-200 rounded-lg text-xs text-gray-600 focus:outline-none"
                                        />
                                      </div>
                                      <div className="w-[calc(33%-0.4rem)] sm:w-20">
                                        <label className="block text-[9px] font-bold uppercase text-gray-500 mb-1">Stock</label>
                                        <input
                                          type="number"
                                          min="0"
                                          value={pk.stockQty ?? ''}
                                          onChange={e => updateSidePack(safeSideIdx, pkIdx, 'stockQty', e.target.value)}
                                          placeholder="0"
                                          className="w-full px-2.5 py-1.5 bg-white border border-gray-200 rounded-lg text-xs font-bold text-emerald-700 focus:outline-none"
                                        />
                                      </div>
                                      <button
                                        type="button"
                                        onClick={() => removeSidePack(safeSideIdx, pkIdx)}
                                        className="w-8 h-[30px] rounded-lg bg-red-50 text-red-500 hover:bg-red-100 flex items-center justify-center shrink-0"
                                        title="Remove Pack"
                                      >
                                        <FiTrash className="text-xs" />
                                      </button>
                                    </div>
                                  ))}
                                </div>
                              ) : (
                                <p className="text-xs text-gray-400 italic text-center py-8 bg-slate-50/70 rounded-xl border border-dashed border-gray-200">
                                  No pack options added for this variant. Select &quot;+ Pack of (Qty)&quot; above to add packs like Pack of 10, 20, 30.
                                </p>
                              )}
                            </div>
                          )}

                          {/* Sub-tab 3: Variant Description, Features & Specs */}
                          {variantSubTab === 'specs' && (
                            <div className="space-y-4">
                              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                                <div>
                                  <label className="block text-xs font-semibold text-gray-700 mb-1">Variant Description</label>
                                  <textarea
                                    rows={4}
                                    value={activeSide.description || ''}
                                    onChange={e => updateSideRow(safeSideIdx, 'description', e.target.value)}
                                    placeholder="Optional description specific to this variant..."
                                    className="w-full px-3 py-2 bg-slate-50/70 border border-gray-200 rounded-xl text-xs focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary-500/20 resize-y"
                                  />
                                </div>

                                <div>
                                  <label className="block text-xs font-semibold text-gray-700 mb-1">Variant Features (One per line)</label>
                                  <textarea
                                    rows={4}
                                    value={activeSide.featuresText || ''}
                                    onChange={e => updateSideRow(safeSideIdx, 'featuresText', e.target.value)}
                                    placeholder="Enter variant features (one per line)..."
                                    className="w-full px-3 py-2 bg-slate-50/70 border border-gray-200 rounded-xl text-xs focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary-500/20 resize-y"
                                  />
                                </div>
                              </div>

                              <div>
                                <div className="flex items-center justify-between mb-2">
                                  <label className="text-xs font-semibold text-gray-700">Variant Technical Specifications</label>
                                  <button
                                    type="button"
                                    onClick={() => addSideSpec(safeSideIdx)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 rounded-lg text-xs font-bold"
                                  >
                                    <FiPlus /> Add Spec
                                  </button>
                                </div>
                                {(activeSide.specsList || []).length > 0 ? (
                                  <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                                    {(activeSide.specsList || []).map((sp, spIdx) => (
                                      <div key={spIdx} className="flex gap-2 items-center">
                                        <input
                                          value={sp.key}
                                          onChange={e => updateSideSpec(safeSideIdx, spIdx, 'key', e.target.value)}
                                          placeholder="Spec Name (e.g. Tolerance)"
                                          className="flex-1 px-3 py-1.5 bg-slate-50 border border-gray-200 rounded-lg text-xs focus:bg-white focus:outline-none"
                                        />
                                        <input
                                          value={sp.value}
                                          onChange={e => updateSideSpec(safeSideIdx, spIdx, 'value', e.target.value)}
                                          placeholder="Spec Value (e.g. ±5%)"
                                          className="flex-1 px-3 py-1.5 bg-slate-50 border border-gray-200 rounded-lg text-xs focus:bg-white focus:outline-none"
                                        />
                                        <button
                                          type="button"
                                          onClick={() => removeSideSpec(safeSideIdx, spIdx)}
                                          className="w-7 h-7 rounded-lg bg-red-50 text-red-500 hover:bg-red-100 flex items-center justify-center shrink-0"
                                          title="Remove Spec"
                                        >
                                          <FiTrash className="text-xs" />
                                        </button>
                                      </div>
                                    ))}
                                  </div>
                                ) : (
                                  <p className="text-xs text-gray-400 italic py-4 text-center bg-slate-50/70 rounded-xl border border-dashed border-gray-200">
                                    No variant-specific specs added yet (optional).
                                  </p>
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="bg-white rounded-2xl border border-gray-200/80 shadow-xs p-6 sm:p-10 text-center space-y-4">
                      <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto text-xl">
                        <FiSliders />
                      </div>
                      <div className="max-w-md mx-auto space-y-1">
                        <h3 className="text-base font-bold text-gray-900">Side / Size Variant Prices</h3>
                        <p className="text-xs text-gray-500">
                          Add multiple variants (like sizes, wattages, or models). When variants are added, top-level pricing, packs, and specs hide automatically so each variant manages its own details cleanly.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={addSideRow}
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-sm transition-all"
                      >
                        <FiPlus /> Add Side / Size Variant
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 4: MEDIA (IMAGES & VIDEOS) */}
              {currentTab === 'media' && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 w-full">
                {/* Image Gallery Manager */}
                <div className="bg-white rounded-2xl border border-gray-200/80 shadow-xs p-4 sm:p-5 space-y-4">
                  <div className="flex items-center gap-2 border-b border-gray-100 pb-3">
                    <span className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center text-sm">
                      <FiImage />
                    </span>
                    <div>
                      <h3 className="text-sm font-bold text-gray-900">Image Gallery ({images.length}/10)</h3>
                      <p className="text-[11px] text-gray-500">Drag &amp; drop items to reorder. First image is primary.</p>
                    </div>
                  </div>

                  {/* Drag and Drop Zone */}
                  <div
                    onDragEnter={handleDragImg}
                    onDragOver={handleDragImg}
                    onDragLeave={handleDragImg}
                    onDrop={handleDropImg}
                    className={`w-full p-5 border-2 border-dashed rounded-xl flex flex-col items-center justify-center gap-2 transition-all cursor-pointer select-none ${
                      dragActiveImg
                        ? 'border-primary-500 bg-primary-50/20 scale-[1.01]'
                        : 'border-gray-200 bg-slate-50/70 hover:bg-slate-100/70'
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
                      <div className="text-center py-1">
                        <FiUploadCloud className={`text-3xl mx-auto mb-1.5 transition-colors ${dragActiveImg ? 'text-primary-600' : 'text-gray-400'}`} />
                        <p className="text-xs font-bold text-gray-700">Drag &amp; Drop Image or Click to Browse</p>
                        <p className="text-[11px] text-gray-400 mt-0.5">PNG, JPG, WebP up to 2MB</p>
                      </div>
                    )}
                  </div>

                  {/* URL Input */}
                  <div className="flex items-center gap-2">
                    <div className="relative flex-1">
                      <FiLink className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm" />
                      <input
                        value={imageUrlInput}
                        onChange={e => setImageUrlInput(e.target.value)}
                        placeholder="Paste image HTTPS URL..."
                        className="w-full pl-9 pr-3 py-2 bg-slate-50/70 border border-gray-200 rounded-lg text-xs focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={addImageUrl}
                      className="px-3 py-2 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 rounded-lg text-xs font-bold transition-all shrink-0"
                    >
                      Add URL
                    </button>
                  </div>

                  {/* Images Grid */}
                  {images.length > 0 ? (
                    <div className="grid grid-cols-4 sm:grid-cols-5 gap-2.5 p-2.5 bg-slate-50 rounded-xl border border-gray-200/70">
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
                    <p className="text-xs text-gray-400 italic text-center py-4 bg-slate-50/70 rounded-xl border border-dashed border-gray-200">
                      No images added yet (optional).
                    </p>
                  )}
                </div>

                {/* Video Manager */}
                <div className="bg-white rounded-2xl border border-gray-200/80 shadow-xs p-4 sm:p-5 space-y-4">
                  <div className="flex items-center gap-2 border-b border-gray-100 pb-3">
                    <span className="w-7 h-7 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center text-sm">
                      <FiVideo />
                    </span>
                    <div>
                      <h3 className="text-sm font-bold text-gray-900">Video Section ({videos.length}/2)</h3>
                      <p className="text-[11px] text-gray-500">Product demo clips (optional). Drag items to reorder.</p>
                    </div>
                  </div>

                  {/* Drag and Drop Zone */}
                  <div
                    onDragEnter={handleDragVid}
                    onDragOver={handleDragVid}
                    onDragLeave={handleDragVid}
                    onDrop={handleDropVid}
                    className={`w-full p-5 border-2 border-dashed rounded-xl flex flex-col items-center justify-center gap-2 transition-all cursor-pointer select-none ${
                      dragActiveVid
                        ? 'border-purple-500 bg-purple-50/20 scale-[1.01]'
                        : 'border-gray-200 bg-slate-50/70 hover:bg-slate-100/70'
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
                      <div className="text-center py-1">
                        <FiUploadCloud className={`text-3xl mx-auto mb-1.5 transition-colors ${dragActiveVid ? 'text-purple-600' : 'text-gray-400'}`} />
                        <p className="text-xs font-bold text-gray-700">Drag &amp; Drop Video or Click to Browse</p>
                        <p className="text-[11px] text-gray-400 mt-0.5">MP4, WebM up to 20MB</p>
                      </div>
                    )}
                  </div>

                  {/* URL Input */}
                  <div className="flex items-center gap-2">
                    <div className="relative flex-1">
                      <FiLink className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm" />
                      <input
                        value={videoUrlInput}
                        onChange={e => setVideoUrlInput(e.target.value)}
                        placeholder="Paste video HTTPS URL..."
                        className="w-full pl-9 pr-3 py-2 bg-slate-50/70 border border-gray-200 rounded-lg text-xs focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={addVideoUrl}
                      className="px-3 py-2 bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200 rounded-lg text-xs font-bold transition-all shrink-0"
                    >
                      Add URL
                    </button>
                  </div>

                  {/* Videos Display Grid */}
                  {videos.length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-2.5 bg-slate-50 rounded-xl border border-gray-200/70">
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
                          <span className="text-[10px] text-gray-500 mt-1.5 font-mono truncate">{vid}</span>
                          <button
                            type="button"
                            onClick={() => removeVideo(idx)}
                            className="absolute top-3 right-3 w-6 h-6 bg-red-500 text-white rounded-full flex items-center justify-center shadow-md hover:bg-red-600 z-10"
                            title="Remove Video"
                          >
                            <FiX className="text-xs" />
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-gray-400 italic text-center py-4 bg-slate-50/70 rounded-xl border border-dashed border-gray-200">
                      No videos added yet (optional).
                    </p>
                  )}
                </div>
              </div>
              )}
            </div>

            {/* Sticky Bottom Footer Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 px-5 sm:px-6 py-3.5 border-t border-gray-200/80 bg-white shrink-0">
              <div className="flex items-center gap-2">
                {currentTabIdx > 0 && (
                  <button
                    type="button"
                    onClick={() => setActiveTab(modalTabs[currentTabIdx - 1].id)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 text-gray-700 text-xs font-bold transition-colors"
                  >
                    <FiArrowLeft className="text-xs" /> Back
                  </button>
                )}
                {currentTabIdx < modalTabs.length - 1 && (
                  <button
                    type="button"
                    onClick={() => setActiveTab(modalTabs[currentTabIdx + 1].id)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-bold transition-colors"
                  >
                    Next <FiArrowRight className="text-xs" />
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2.5 ml-auto">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 text-sm font-semibold transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl text-white text-sm font-bold flex items-center gap-2 transition-all disabled:opacity-60 shadow-md hover:opacity-95"
                  style={{ background: 'linear-gradient(135deg,#2563EB,#06B6D4)' }}
                >
                  {saving ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <FiCheck />}
                  {product?._id ? 'Update Product' : 'Add Product'}
                </button>
              </div>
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
  const [itemsPerPage, setItemsPerPage] = useState(25);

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
      matchesFlexibleSearch(p.mpn, search) ||
      matchesFlexibleSearch(p.brand, search) ||
      (p.sides || []).some(s => matchesFlexibleSearch(s.name, search))
    );

  const getPageTitle = () => {
    if (filter === 'best-offers') return 'The Best Offers';
    if (filter === 'new-arrivals') return 'New Arrivals';
    if (filter === 'featured') return 'Featured Products';
    return 'All Products';
  };

  const totalPages = Math.max(1, Math.ceil(sortedAndFiltered.length / itemsPerPage));
  const safePage = Math.min(currentPage, totalPages);

  const handleExportProductsExcel = ({ filteredRecords, dateTag }) => {
    const slug = filter || 'all';
    const productRows = filteredRecords.map((p, idx) => [
      idx + 1,
      p.name || '',
      p.category || '',
      p.subcategory || '',
      p.mpn || 'N/A',
      p.brand || 'ComponentsDukan Pro',
      Number(p.price) || 0,
      p.oldPrice ? Number(p.oldPrice) : '',
      Number(p.discount) || 0,
      p.stock || 'In Stock',
      Number(p.stockQty ?? 0),
      Boolean(p.isFeatured),
      Boolean(p.isNew),
      Boolean(p.isBestOffer),
      p.badge || '',
      p.warranty || '',
      p.easyReturn || '',
      p.sides?.length || 0,
      p.packs?.length || 0,
      formatExcelDateTime(p.createdAt),
      formatExcelDateTime(p.updatedAt),
    ]);

    const variantRows = [];
    filteredRecords.forEach(p => {
      (p.sides || []).forEach(s => {
        variantRows.push([
          p.name || '',
          'Side / Size Variant',
          s.name || '',
          '',
          '',
          Number(s.price) || 0,
          s.oldPrice ? Number(s.oldPrice) : '',
          Number(s.stockQty ?? 0),
        ]);
        (s.packs || []).forEach(pk => {
          variantRows.push([
            p.name || '',
            'Variant Pack',
            s.name || '',
            pk.label || `Pack of ${pk.packQty || 1}`,
            Number(pk.packQty) || 1,
            Number(pk.price) || 0,
            pk.oldPrice ? Number(pk.oldPrice) : '',
            Number(pk.stockQty ?? 0),
          ]);
        });
        (s.subVariants || []).forEach(sv => {
          variantRows.push([
            p.name || '',
            'Sub-Variant',
            s.name || '',
            sv.name || '',
            '',
            Number(sv.price) || 0,
            sv.oldPrice ? Number(sv.oldPrice) : '',
            Number(sv.stockQty ?? 0),
          ]);
          (sv.packs || []).forEach(pk => {
            variantRows.push([
              p.name || '',
              'Sub-Variant Pack',
              `${s.name || ''} > ${sv.name || ''}`,
              pk.label || `Pack of ${pk.packQty || 1}`,
              Number(pk.packQty) || 1,
              Number(pk.price) || 0,
              pk.oldPrice ? Number(pk.oldPrice) : '',
              Number(pk.stockQty ?? 0),
            ]);
          });
        });
      });
      (p.packs || []).forEach(pk => {
        variantRows.push([
          p.name || '',
          'Product Pack',
          '',
          pk.label || `Pack of ${pk.packQty || 1}`,
          Number(pk.packQty) || 1,
          Number(pk.price) || 0,
          pk.oldPrice ? Number(pk.oldPrice) : '',
          Number(pk.stockQty ?? 0),
        ]);
      });
    });

    const sheets = [
      {
        name: 'Products',
        columns: [
          { label: '#' },
          { label: 'Product Name' },
          { label: 'Category' },
          { label: 'Subcategory' },
          { label: 'MPN' },
          { label: 'Brand' },
          { label: 'Selling Price (INR)' },
          { label: 'MRP (INR)' },
          { label: 'Discount (%)' },
          { label: 'Stock Status' },
          { label: 'Stock Qty' },
          { label: 'Featured' },
          { label: 'New Arrival' },
          { label: 'Best Offer' },
          { label: 'Badge' },
          { label: 'Warranty' },
          { label: 'Easy Return' },
          { label: 'Variants Count' },
          { label: 'Packs Count' },
          { label: 'Created Date' },
          { label: 'Updated Date' },
        ],
        rows: productRows,
      },
    ];

    if (variantRows.length > 0) {
      sheets.push({
        name: 'Variants & Packs',
        columns: [
          { label: 'Product Name' },
          { label: 'Option Type' },
          { label: 'Variant Name' },
          { label: 'Sub-Variant / Pack' },
          { label: 'Pack Qty' },
          { label: 'Price (INR)' },
          { label: 'MRP (INR)' },
          { label: 'Stock Qty' },
        ],
        rows: variantRows,
      });
    }

    downloadExcelWorkbook({
      filename: `${slug}_products_${dateTag}.xlsx`,
      sheets,
    });
  };

  return (
    <div className="min-h-screen bg-gray-50/50 flex flex-col w-full">
      <AdminHeader title={getPageTitle()} />
      <div className="p-4 sm:p-6 w-full flex-1 flex flex-col">
        {/* Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div className="relative flex-1 min-w-[220px] max-w-xs">
            <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm" />
            <input className="w-full pl-9 pr-4 py-2.5 bg-white border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all shadow-sm" placeholder="Search products..." value={search} onChange={e=>setSearch(e.target.value)} />
          </div>
          <div className="flex items-center gap-2.5 ml-auto">
            <AdminExcelExport
              records={sortedAndFiltered}
              dateFieldOptions={[
                { key: 'created', label: 'Created Date', getDate: p => p.createdAt },
                { key: 'updated', label: 'Updated Date', getDate: p => p.updatedAt || p.createdAt },
              ]}
              onExport={handleExportProductsExcel}
              itemLabel="products"
            />
            <button onClick={()=>setModal('add')}
              className="flex items-center gap-2 px-4 py-2.5 rounded-lg text-white text-sm font-bold transition-all hover:opacity-90 shadow-md"
              style={{ background: 'linear-gradient(135deg,#2563EB,#06B6D4)' }}>
              <FiPlus /> Add Product
            </button>
          </div>
        </div>

        {/* Descriptive Table Format */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden flex-1 flex flex-col w-full">
          {loading ? (
            <div className="flex-1 flex items-center justify-center py-12">
              <RoboLoader size="lg" label="Loading products..." />
            </div>
          ) : (
            <>
              <div className="overflow-x-auto flex-1">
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
                    ) : sortedAndFiltered.slice((safePage - 1) * itemsPerPage, safePage * itemsPerPage).map(p=>(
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
              </div>

              <AdminPagination
                currentPage={safePage}
                totalItems={sortedAndFiltered.length}
                itemsPerPage={itemsPerPage}
                onPageChange={setCurrentPage}
                onItemsPerPageChange={setItemsPerPage}
                itemLabel="products"
              />
            </>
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
