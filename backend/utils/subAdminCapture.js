const SubAdminRequest = require('../models/SubAdminRequest');
const Product = require('../models/Product');
const Category = require('../models/Category');
const Badge = require('../models/Badge');
const Order = require('../models/Order');
const Coupon = require('../models/Coupon');
const DeliveryZone = require('../models/DeliveryZone');
const DeliveryFee = require('../models/DeliveryFee');
const CourierPartner = require('../models/CourierPartner');
const ExtraFee = require('../models/ExtraFee');
const Contact = require('../models/Contact');
const User = require('../models/User');
const SiteContent = require('../models/SiteContent');
const { emitUpdate } = require('../config/socket');
const { isValidObjectId } = require('./securityHelpers');
const { normalizeApiPathname } = require('../config/adminPermissions');

const buildActionMetadata = async (method, rawPath, body = {}) => {
  const path = normalizeApiPathname(rawPath);
  const m = String(method || '').toUpperCase();

  // Products
  if (m === 'POST' && path === '/api/products') {
    return { action: 'Add Product', targetLabel: body?.name || 'New Product', previousSnapshot: null };
  }
  let match = path.match(/^\/api\/products\/([^/]+)$/);
  if (match) {
    const id = match[1];
    const existing = isValidObjectId(id)
      ? await Product.findById(id).select('name category subcategory price oldPrice stockQty stock mpn brand').lean()
      : null;
    return {
      action: m === 'DELETE' ? 'Delete Product' : 'Update Product / Restock',
      targetLabel: existing?.name || body?.name || id,
      previousSnapshot: existing,
    };
  }

  // Categories & Subcategories
  if (m === 'POST' && path === '/api/categories') {
    return { action: 'Add Category', targetLabel: body?.name || 'New Category', previousSnapshot: null };
  }
  if (m === 'POST' && path === '/api/categories/reorder') {
    return { action: 'Reorder Categories', targetLabel: `${(body?.categoryIds || []).length} categories`, previousSnapshot: null };
  }
  match = path.match(/^\/api\/categories\/([^/]+)\/subcategories\/reorder$/);
  if (match && m === 'POST') {
    const existing = isValidObjectId(match[1]) ? await Category.findById(match[1]).select('name').lean() : null;
    return {
      action: 'Reorder Subcategories',
      targetLabel: existing?.name || match[1],
      previousSnapshot: existing,
    };
  }
  match = path.match(/^\/api\/categories\/([^/]+)\/subcategories$/);
  if (match && m === 'POST') {
    const existing = isValidObjectId(match[1]) ? await Category.findById(match[1]).select('name subcategories').lean() : null;
    return {
      action: 'Add Subcategory',
      targetLabel: `${existing?.name || match[1]} → ${body?.name || 'New Subcategory'}`,
      previousSnapshot: existing ? { name: existing.name } : null,
    };
  }
  match = path.match(/^\/api\/categories\/([^/]+)\/subcategories\/([^/]+)$/);
  if (match) {
    const existing = isValidObjectId(match[1]) ? await Category.findById(match[1]).select('name subcategories').lean() : null;
    const sub = existing?.subcategories?.find((s) => String(s._id) === match[2]);
    return {
      action: m === 'DELETE' ? 'Delete Subcategory' : 'Rename Subcategory',
      targetLabel: `${existing?.name || match[1]} → ${sub?.name || body?.name || match[2]}`,
      previousSnapshot: sub ? { category: existing.name, subcategory: sub.name } : null,
    };
  }
  match = path.match(/^\/api\/categories\/([^/]+)$/);
  if (match) {
    const existing = isValidObjectId(match[1]) ? await Category.findById(match[1]).select('name subcategories').lean() : null;
    return {
      action: m === 'DELETE' ? 'Delete Category' : 'Update Category',
      targetLabel: existing?.name || body?.name || match[1],
      previousSnapshot: existing ? { name: existing.name, subcategoriesCount: existing.subcategories?.length || 0 } : null,
    };
  }

  // Badges
  if (m === 'POST' && path === '/api/badges') {
    return { action: 'Add Badge', targetLabel: body?.name || 'New Badge', previousSnapshot: null };
  }
  match = path.match(/^\/api\/badges\/([^/]+)$/);
  if (match) {
    const existing = isValidObjectId(match[1]) ? await Badge.findById(match[1]).select('name color').lean() : null;
    return {
      action: m === 'DELETE' ? 'Delete Badge' : 'Update Badge',
      targetLabel: existing?.name || body?.name || match[1],
      previousSnapshot: existing,
    };
  }

  // Coupons
  if (m === 'POST' && path === '/api/coupons') {
    return { action: 'Save Discount Coupon', targetLabel: body?.code || 'Coupon', previousSnapshot: null };
  }
  match = path.match(/^\/api\/coupons\/([^/]+)$/);
  if (match && m === 'DELETE') {
    const existing = isValidObjectId(match[1]) ? await Coupon.findById(match[1]).select('code type value isActive').lean() : null;
    return { action: 'Delete Discount Coupon', targetLabel: existing?.code || match[1], previousSnapshot: existing };
  }

  // Price Details
  if (m === 'POST' && path === '/api/price-details') {
    return { action: 'Add Extra / COD Fee', targetLabel: body?.name || 'Fee', previousSnapshot: null };
  }
  match = path.match(/^\/api\/price-details\/([^/]+)$/);
  if (match) {
    const existing = isValidObjectId(match[1]) ? await ExtraFee.findById(match[1]).select('name type appliesTo amount isActive').lean() : null;
    return {
      action: m === 'DELETE' ? 'Delete Extra / COD Fee' : 'Update Extra / COD Fee',
      targetLabel: existing?.name || body?.name || match[1],
      previousSnapshot: existing,
    };
  }

  // Orders
  match = path.match(/^\/api\/orders\/([^/]+)\/(status|courier|delay|edit|reject-return)$/);
  if (match) {
    const existing = isValidObjectId(match[1])
      ? await Order.findById(match[1]).select('orderNumber orderStatus paymentStatus totalAmount courierPartner trackingNumber').lean()
      : null;
    const actionMap = {
      status: 'Update Order Status',
      courier: 'Assign Courier',
      delay: 'Mark Order Delayed',
      edit: 'Edit Order Details',
      'reject-return': 'Reject Return Request',
    };
    return {
      action: actionMap[match[2]] || 'Update Order',
      targetLabel: existing?.orderNumber || `Order ${match[1].slice(-6).toUpperCase()}`,
      previousSnapshot: existing,
    };
  }

  // Delivery Zones / Fees / Settings / Couriers
  if (m === 'POST' && path === '/api/delivery-zones') {
    return { action: 'Add Delivery Zone', targetLabel: `${body?.district || body?.city || ''} (${body?.pincode || ''})`.trim(), previousSnapshot: null };
  }
  match = path.match(/^\/api\/delivery-zones\/([^/]+)$/);
  if (match) {
    const existing = isValidObjectId(match[1]) ? await DeliveryZone.findById(match[1]).select('district city state pincode deliveryFee deliveryDays isActive').lean() : null;
    return {
      action: m === 'DELETE' ? 'Delete Delivery Zone' : 'Update Delivery Zone',
      targetLabel: existing ? `${existing.district || existing.city} (${existing.pincode})` : match[1],
      previousSnapshot: existing,
    };
  }
  if (m === 'POST' && path === '/api/delivery-fees') {
    return { action: 'Save Delivery Fee', targetLabel: body?.city || 'City Fee', previousSnapshot: null };
  }
  match = path.match(/^\/api\/delivery-fees\/([^/]+)$/);
  if (match && m === 'DELETE') {
    const existing = isValidObjectId(match[1]) ? await DeliveryFee.findById(match[1]).select('city fee isActive').lean() : null;
    return { action: 'Delete Delivery Fee', targetLabel: existing?.city || match[1], previousSnapshot: existing };
  }
  if (m === 'PUT' && path === '/api/delivery-settings') {
    return { action: 'Update Delivery Settings', targetLabel: 'Store Delivery Settings', previousSnapshot: null };
  }
  if (m === 'POST' && path === '/api/couriers') {
    return { action: 'Add Courier Partner', targetLabel: body?.name || 'Courier', previousSnapshot: null };
  }
  match = path.match(/^\/api\/couriers\/([^/]+)$/);
  if (match) {
    const existing = isValidObjectId(match[1]) ? await CourierPartner.findById(match[1]).select('name contact website isActive').lean() : null;
    return {
      action: m === 'DELETE' ? 'Delete Courier Partner' : 'Update Courier Partner',
      targetLabel: existing?.name || body?.name || match[1],
      previousSnapshot: existing,
    };
  }

  // Bulk Order Inquiries (Contact)
  match = path.match(/^\/api\/contact\/([^/]+)$/);
  if (match && m === 'DELETE') {
    const existing = isValidObjectId(match[1]) ? await Contact.findById(match[1]).select('name email subject').lean() : null;
    return { action: 'Delete Bulk Order Inquiry', targetLabel: existing?.subject || existing?.name || match[1], previousSnapshot: existing };
  }

  // Pages Management (SiteContent)
  match = path.match(/^\/api\/(?:admin\/)?content\/([^/]+)$/);
  if (match && m === 'PUT') {
    const existing = await SiteContent.findOne({ key: match[1] }).select('key').lean();
    return { action: `Update Page (${match[1]})`, targetLabel: match[1], previousSnapshot: existing };
  }

  // Users Registry
  match = path.match(/^\/api\/admin\/users\/([^/]+)\/toggle$/);
  if (match && m === 'PATCH') {
    const existing = isValidObjectId(match[1]) ? await User.findById(match[1]).select('fullName email isActive').lean() : null;
    return { action: 'Toggle User Status', targetLabel: existing ? `${existing.fullName} (${existing.email})` : match[1], previousSnapshot: existing };
  }
  match = path.match(/^\/api\/admin\/users\/([^/]+)$/);
  if (match && m === 'DELETE') {
    const existing = isValidObjectId(match[1]) ? await User.findById(match[1]).select('fullName email role').lean() : null;
    return { action: 'Delete User', targetLabel: existing ? `${existing.fullName} (${existing.email})` : match[1], previousSnapshot: existing };
  }

  return { action: `${m} ${path}`, targetLabel: body?.name || body?.title || path, previousSnapshot: null };
};

const captureSubAdminRequest = async (req, res, { tabKey, moduleName }) => {
  try {
    const meta = await buildActionMetadata(req.method, req.originalUrl, req.body);

    const requestDoc = await SubAdminRequest.create({
      subAdmin: req.user._id,
      subAdminName: req.user.fullName || 'Sub Admin',
      subAdminEmail: req.user.email || '',
      tabKey: tabKey || '',
      module: moduleName || 'Admin',
      action: meta.action,
      targetLabel: meta.targetLabel,
      method: String(req.method || 'POST').toUpperCase(),
      apiPath: normalizeApiPathname(req.originalUrl),
      payload: req.body && typeof req.body === 'object' ? req.body : {},
      previousSnapshot: meta.previousSnapshot || null,
      status: 'pending',
    });

    emitUpdate('subadmin_requests_update', { action: 'create', requestId: requestDoc._id });

    return res.status(202).json({
      success: true,
      pendingApproval: true,
      requestId: requestDoc._id,
      message: `${meta.action} submitted for Admin permission. It will apply once approved in SubAdmin Access.`,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to queue SubAdmin request for approval',
    });
  }
};

const invokeController = (handler, { user, body, params }) =>
  new Promise((resolve, reject) => {
    let settled = false;
    const fakeReq = {
      user,
      body: body || {},
      params: params || {},
      query: {},
      headers: {},
      get: () => '',
    };
    const fakeRes = {
      statusCode: 200,
      status(code) {
        this.statusCode = code;
        return this;
      },
      json(data) {
        if (!settled) {
          settled = true;
          if (this.statusCode >= 400) {
            reject(new Error(data?.message || `Action failed with status ${this.statusCode}`));
          } else {
            resolve({ statusCode: this.statusCode, data });
          }
        }
        return this;
      },
      send(data) {
        if (!settled) {
          settled = true;
          if (this.statusCode >= 400) {
            reject(new Error(typeof data === 'string' ? data : `Action failed with status ${this.statusCode}`));
          } else {
            resolve({ statusCode: this.statusCode, data });
          }
        }
        return this;
      },
    };

    Promise.resolve(handler(fakeReq, fakeRes)).catch((err) => {
      if (!settled) {
        settled = true;
        reject(err);
      }
    });
  });

const resolveControllerRoute = (method, rawPath) => {
  const path = normalizeApiPathname(rawPath);
  const m = String(method || '').toUpperCase();

  const productController = require('../controllers/productController');
  const categoryController = require('../controllers/categoryController');
  const badgeController = require('../controllers/badgeController');
  const couponController = require('../controllers/couponController');
  const priceDetailController = require('../controllers/priceDetailController');
  const orderController = require('../controllers/orderController');
  const deliveryZoneController = require('../controllers/deliveryZoneController');
  const deliveryFeeController = require('../controllers/deliveryFeeController');
  const deliverySettingsController = require('../controllers/deliverySettingsController');
  const courierController = require('../controllers/courierController');
  const contactController = require('../controllers/contactController');
  const siteContentController = require('../controllers/siteContentController');
  const userController = require('../controllers/userController');

  const routes = [
    ['POST', /^\/api\/products$/, productController.createProduct, () => ({})],
    ['PUT', /^\/api\/products\/([^/]+)$/, productController.updateProduct, (x) => ({ id: x[1] })],
    ['DELETE', /^\/api\/products\/([^/]+)$/, productController.deleteProduct, (x) => ({ id: x[1] })],

    ['POST', /^\/api\/categories\/reorder$/, categoryController.reorderCategories, () => ({})],
    ['POST', /^\/api\/categories$/, categoryController.createCategory, () => ({})],
    ['PUT', /^\/api\/categories\/([^/]+)$/, categoryController.updateCategory, (x) => ({ id: x[1] })],
    ['DELETE', /^\/api\/categories\/([^/]+)$/, categoryController.deleteCategory, (x) => ({ id: x[1] })],
    ['POST', /^\/api\/categories\/([^/]+)\/subcategories\/reorder$/, categoryController.reorderSubcategories, (x) => ({ id: x[1] })],
    ['POST', /^\/api\/categories\/([^/]+)\/subcategories$/, categoryController.addSubcategory, (x) => ({ id: x[1] })],
    ['PUT', /^\/api\/categories\/([^/]+)\/subcategories\/([^/]+)$/, categoryController.updateSubcategory, (x) => ({ id: x[1], subId: x[2] })],
    ['DELETE', /^\/api\/categories\/([^/]+)\/subcategories\/([^/]+)$/, categoryController.deleteSubcategory, (x) => ({ id: x[1], subId: x[2] })],

    ['POST', /^\/api\/badges$/, badgeController.createBadge, () => ({})],
    ['PUT', /^\/api\/badges\/([^/]+)$/, badgeController.updateBadge, (x) => ({ id: x[1] })],
    ['DELETE', /^\/api\/badges\/([^/]+)$/, badgeController.deleteBadge, (x) => ({ id: x[1] })],

    ['POST', /^\/api\/coupons$/, couponController.saveCoupon, () => ({})],
    ['DELETE', /^\/api\/coupons\/([^/]+)$/, couponController.deleteCoupon, (x) => ({ id: x[1] })],

    ['POST', /^\/api\/price-details$/, priceDetailController.createExtraFee, () => ({})],
    ['PUT', /^\/api\/price-details\/([^/]+)$/, priceDetailController.updateExtraFee, (x) => ({ id: x[1] })],
    ['DELETE', /^\/api\/price-details\/([^/]+)$/, priceDetailController.deleteExtraFee, (x) => ({ id: x[1] })],

    ['PUT', /^\/api\/orders\/([^/]+)\/status$/, orderController.updateOrderStatus, (x) => ({ id: x[1] })],
    ['PUT', /^\/api\/orders\/([^/]+)\/courier$/, orderController.assignCourier, (x) => ({ id: x[1] })],
    ['PUT', /^\/api\/orders\/([^/]+)\/delay$/, orderController.markDelayed, (x) => ({ id: x[1] })],
    ['PUT', /^\/api\/orders\/([^/]+)\/edit$/, orderController.editOrder, (x) => ({ id: x[1] })],
    ['PUT', /^\/api\/orders\/([^/]+)\/reject-return$/, orderController.rejectReturn, (x) => ({ id: x[1] })],

    ['POST', /^\/api\/delivery-zones$/, deliveryZoneController.createZone, () => ({})],
    ['PUT', /^\/api\/delivery-zones\/([^/]+)$/, deliveryZoneController.updateZone, (x) => ({ id: x[1] })],
    ['DELETE', /^\/api\/delivery-zones\/([^/]+)$/, deliveryZoneController.deleteZone, (x) => ({ id: x[1] })],

    ['POST', /^\/api\/delivery-fees$/, deliveryFeeController.saveDeliveryFee, () => ({})],
    ['DELETE', /^\/api\/delivery-fees\/([^/]+)$/, deliveryFeeController.deleteDeliveryFee, (x) => ({ id: x[1] })],

    ['PUT', /^\/api\/delivery-settings$/, deliverySettingsController.updateSettings, () => ({})],

    ['POST', /^\/api\/couriers$/, courierController.createCourier, () => ({})],
    ['PUT', /^\/api\/couriers\/([^/]+)$/, courierController.updateCourier, (x) => ({ id: x[1] })],
    ['DELETE', /^\/api\/couriers\/([^/]+)$/, courierController.deleteCourier, (x) => ({ id: x[1] })],

    ['DELETE', /^\/api\/contact\/([^/]+)$/, contactController.deleteContact, (x) => ({ id: x[1] })],

    ['PUT', /^\/api\/(?:admin\/)?content\/([^/]+)$/, siteContentController.updateContentByKey, (x) => ({ key: x[1] })],

    ['PATCH', /^\/api\/admin\/users\/([^/]+)\/toggle$/, userController.toggleUser, (x) => ({ id: x[1] })],
    ['DELETE', /^\/api\/admin\/users\/([^/]+)$/, userController.deleteUser, (x) => ({ id: x[1] })],
  ];

  for (const [routeMethod, regex, handler, mapParams] of routes) {
    if (routeMethod !== m) continue;
    const match = path.match(regex);
    if (match) {
      return { handler, params: mapParams(match) };
    }
  }
  return null;
};

const executeApprovedSubAdminRequest = async (reqDoc, reviewerUser) => {
  const resolved = resolveControllerRoute(reqDoc.method, reqDoc.apiPath);
  if (!resolved) {
    throw new Error(`Unsupported action route: ${reqDoc.method} ${reqDoc.apiPath}`);
  }
  return invokeController(resolved.handler, {
    user: reviewerUser,
    body: reqDoc.payload,
    params: resolved.params,
  });
};

module.exports = {
  captureSubAdminRequest,
  executeApprovedSubAdminRequest,
};
