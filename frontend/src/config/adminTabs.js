export const ADMIN_TABS = [
  { key: 'dashboard', label: 'Dashboard Stats', path: '/admin/dashboard', group: 'Overview' },
  { key: 'revenue', label: 'Revenue & Bills', path: '/admin/revenue', group: 'Overview' },
  { key: 'products', label: 'All Products', path: '/admin/products', group: 'Products Catalog' },
  { key: 'best-offers', label: 'Best Offers', path: '/admin/best-offers', group: 'Products Catalog' },
  { key: 'new-arrivals', label: 'New Arrivals', path: '/admin/new-arrivals', group: 'Products Catalog' },
  { key: 'featured', label: 'Featured Items', path: '/admin/featured', group: 'Products Catalog' },
  { key: 'restock', label: 'Restock Section', path: '/admin/restock', group: 'Inventory & Discounts' },
  { key: 'categories', label: 'Category & Badges', path: '/admin/categories', group: 'Inventory & Discounts' },
  { key: 'discounts', label: 'Discount Coupons', path: '/admin/discounts', group: 'Inventory & Discounts' },
  { key: 'price-details', label: 'Price Details', path: '/admin/price-details', group: 'Inventory & Discounts' },
  { key: 'orders', label: 'Orders & Status', path: '/admin/orders', group: 'Orders & Logistics' },
  { key: 'delivery-zones', label: 'District Delivery & Fees / Logistics', path: '/admin/delivery-zones', group: 'Orders & Logistics' },
  { key: 'contact', label: 'Bulk Order', path: '/admin/contact', group: 'Orders & Logistics' },
  { key: 'pages', label: 'Pages Management', path: '/admin/pages', group: 'Content & Access' },
  { key: 'users', label: 'Users Registry', path: '/admin/users', group: 'Content & Access' },
];

export const ADMIN_TAB_MAP = Object.fromEntries(ADMIN_TABS.map((tab) => [tab.key, tab]));

export const ADMIN_TAB_GROUPS = ADMIN_TABS.reduce((acc, tab) => {
  if (!acc[tab.group]) acc[tab.group] = [];
  acc[tab.group].push(tab);
  return acc;
}, {});

export const isAdminPanelUser = (user) => {
  if (!user) return false;
  return user.role === 'admin' || user.role === 'subadmin';
};

export const isFullAdmin = (user) => user?.role === 'admin';

export const canAccessTab = (user, tabKey) => {
  if (!user) return false;
  if (user.role === 'admin') return true;
  if (user.role !== 'subadmin') return false;
  const allowed = Array.isArray(user.allowedTabs) ? user.allowedTabs : [];
  return allowed.includes(tabKey);
};

export const getFirstAllowedAdminPath = (user) => {
  if (!user) return '/admin/login';
  if (user.role === 'admin') return '/admin/dashboard';
  if (user.role !== 'subadmin') return '/';
  const allowed = Array.isArray(user.allowedTabs) ? user.allowedTabs : [];
  const firstTab = ADMIN_TABS.find((t) => allowed.includes(t.key));
  return firstTab ? firstTab.path : '/admin/no-access';
};
