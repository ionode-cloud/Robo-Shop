const ADMIN_TABS = [
  { key: 'dashboard', label: 'Dashboard Stats', group: 'Overview' },
  { key: 'revenue', label: 'Revenue & Bills', group: 'Overview' },
  { key: 'products', label: 'All Products', group: 'Products Catalog' },
  { key: 'best-offers', label: 'Best Offers', group: 'Products Catalog' },
  { key: 'new-arrivals', label: 'New Arrivals', group: 'Products Catalog' },
  { key: 'featured', label: 'Featured Items', group: 'Products Catalog' },
  { key: 'restock', label: 'Restock Section', group: 'Inventory & Discounts' },
  { key: 'categories', label: 'Category & Badges', group: 'Inventory & Discounts' },
  { key: 'discounts', label: 'Discount Coupons', group: 'Inventory & Discounts' },
  { key: 'price-details', label: 'Price Details', group: 'Inventory & Discounts' },
  { key: 'orders', label: 'Orders & Status', group: 'Orders & Logistics' },
  { key: 'delivery-zones', label: 'District Delivery & Fees / Logistics', group: 'Orders & Logistics' },
  { key: 'contact', label: 'Bulk Order', group: 'Orders & Logistics' },
  { key: 'pages', label: 'Pages Management', group: 'Content & Access' },
  { key: 'users', label: 'Users Registry', group: 'Content & Access' },
];

const VALID_ADMIN_TAB_KEYS = new Set(ADMIN_TABS.map((t) => t.key));

const isAdminPanelRole = (role) => role === 'admin' || role === 'subadmin';

const sanitizeAllowedTabs = (rawTabs) => {
  if (!Array.isArray(rawTabs)) return [];
  const clean = [];
  const seen = new Set();
  for (const item of rawTabs) {
    const key = String(item || '').trim();
    if (VALID_ADMIN_TAB_KEYS.has(key) && !seen.has(key)) {
      seen.add(key);
      clean.push(key);
    }
  }
  return clean;
};

const normalizeApiPathname = (rawUrl = '') => {
  const pathOnly = String(rawUrl || '').split('?')[0].replace(/\/+$/, '');
  return pathOnly || '/';
};

/**
 * Resolves an admin-protected API request to:
 * - fullAdminOnly: true when restricted strictly to Full Admin
 * - allowedTabKeys: array of tab keys where having ANY grants access
 * - primaryTabKey & moduleName: human labels for SubAdmin approval queue
 */
const resolveTabForRequest = (method, originalUrl) => {
  const path = normalizeApiPathname(originalUrl);
  const m = String(method || 'GET').toUpperCase();

  // Strictly Full Admin only endpoints
  if (
    path.startsWith('/api/admin/credentials') ||
    path.startsWith('/api/admin/subadmin-requests') ||
    /^\/api\/admin\/users\/[^/]+\/role$/i.test(path)
  ) {
    return { fullAdminOnly: true, allowedTabKeys: [], primaryTabKey: 'admin-only', moduleName: 'Admin Roles' };
  }

  // Notifications & upload are shared helper endpoints for any authenticated admin panel user
  if (path.startsWith('/api/admin/notifications') || path.startsWith('/api/upload') || path.startsWith('/api/auth')) {
    return { fullAdminOnly: false, sharedUtility: true, allowedTabKeys: [], primaryTabKey: 'utility', moduleName: 'Utility' };
  }

  if (path.startsWith('/api/admin/stats')) {
    return { fullAdminOnly: false, allowedTabKeys: ['dashboard'], primaryTabKey: 'dashboard', moduleName: 'Dashboard Stats' };
  }

  if (path.startsWith('/api/admin/revenue') || path.startsWith('/api/admin/bills')) {
    return { fullAdminOnly: false, allowedTabKeys: ['revenue'], primaryTabKey: 'revenue', moduleName: 'Revenue & Bills' };
  }

  if (path.startsWith('/api/products')) {
    return {
      fullAdminOnly: false,
      allowedTabKeys: ['products', 'best-offers', 'new-arrivals', 'featured', 'restock'],
      primaryTabKey: 'products',
      moduleName: 'Products Catalog',
    };
  }

  if (path.startsWith('/api/categories') || path.startsWith('/api/badges')) {
    return { fullAdminOnly: false, allowedTabKeys: ['categories'], primaryTabKey: 'categories', moduleName: 'Category & Badges' };
  }

  if (path.startsWith('/api/coupons')) {
    return { fullAdminOnly: false, allowedTabKeys: ['discounts'], primaryTabKey: 'discounts', moduleName: 'Discount Coupons' };
  }

  if (path.startsWith('/api/price-details')) {
    return { fullAdminOnly: false, allowedTabKeys: ['price-details'], primaryTabKey: 'price-details', moduleName: 'Price Details' };
  }

  if (path.startsWith('/api/orders')) {
    return {
      fullAdminOnly: false,
      allowedTabKeys: ['orders', 'revenue'],
      primaryTabKey: 'orders',
      moduleName: 'Orders & Logistics',
    };
  }

  if (
    path.startsWith('/api/delivery-zones') ||
    path.startsWith('/api/delivery-fees') ||
    path.startsWith('/api/delivery-settings') ||
    path.startsWith('/api/couriers')
  ) {
    return {
      fullAdminOnly: false,
      allowedTabKeys: ['delivery-zones', 'price-details'],
      primaryTabKey: 'delivery-zones',
      moduleName: 'Delivery & Logistics',
    };
  }

  if (path.startsWith('/api/contact')) {
    return { fullAdminOnly: false, allowedTabKeys: ['contact'], primaryTabKey: 'contact', moduleName: 'Bulk Order' };
  }

  if (path.startsWith('/api/admin/content') || path.startsWith('/api/content')) {
    return { fullAdminOnly: false, allowedTabKeys: ['pages'], primaryTabKey: 'pages', moduleName: 'Pages Management' };
  }

  if (path.startsWith('/api/admin/users')) {
    return { fullAdminOnly: false, allowedTabKeys: ['users'], primaryTabKey: 'users', moduleName: 'Users Registry' };
  }

  // Fallback for any other mutating admin route
  return {
    fullAdminOnly: m !== 'GET',
    allowedTabKeys: [],
    primaryTabKey: 'admin-only',
    moduleName: 'Admin',
  };
};

module.exports = {
  ADMIN_TABS,
  VALID_ADMIN_TAB_KEYS,
  isAdminPanelRole,
  sanitizeAllowedTabs,
  normalizeApiPathname,
  resolveTabForRequest,
};
