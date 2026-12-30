const Razorpay = require('razorpay');
const crypto = require('crypto');
const mongoose = require('mongoose');
const Payment = require('../models/Payment');
const Order = require('../models/Order');
const { emitUpdate } = require('../config/socket');
const { computeAuthoritativeOrderPricing } = require('../utils/orderPricing');
const { finalizeCapturedRazorpayOrder, normalizeRazorpayMethod } = require('../utils/orderFulfillment');
const { upsertBillFromOrder } = require('../utils/billStore');
const { isValidObjectId, asCleanString } = require('../utils/securityHelpers');

const QR_EXPIRY_SECONDS = 300; // 5 minutes for dynamic UPI QR
let paymentIndexMigrationPromise = null;
const inFlightOrderCreations = new Map();

const ensurePaymentIndexesSynced = async () => {
  if (mongoose.connection.readyState !== 1 || typeof Payment.migrateIndexes !== 'function') return;
  if (!paymentIndexMigrationPromise) {
    paymentIndexMigrationPromise = Payment.migrateIndexes().catch((err) => {
      paymentIndexMigrationPromise = null;
      console.warn('Payment index migration deferred:', err.message);
    });
  }
  await paymentIndexMigrationPromise;
};

const getRazorpayInstance = () => {
  const key_id = (process.env.RAZORPAY_KEY_ID || '').trim();
  const key_secret = (process.env.RAZORPAY_KEY_SECRET || '').trim();
  if (!key_id || !key_secret || key_id === 'rzp_test_robo_shop_2026' || key_secret === 'robo_shop_razorpay_secret_2026') {
    console.error('Razorpay Order Creation Error: RAZORPAY_KEY_ID or RAZORPAY_KEY_SECRET is missing or still set to placeholder.');
    const err = new Error('Online payment is currently unavailable because payment gateway keys are not configured on the server. Please use Cash on Delivery (COD).');
    err.statusCode = 503;
    throw err;
  }
  return new Razorpay({ key_id, key_secret });
};

const timingSafeHexEqual = (expectedHex, actualSig) => {
  if (!expectedHex || !actualSig || typeof actualSig !== 'string') return false;
  const expBuf = Buffer.from(expectedHex, 'utf8');
  const actBuf = Buffer.from(actualSig.trim(), 'utf8');
  return expBuf.length === actBuf.length && crypto.timingSafeEqual(expBuf, actBuf);
};

/**
 * Returns configured webhook verification secrets (primary first, optional rotation previous second).
 * Never invents or falls back to a hardcoded default secret.
 */
const getConfiguredWebhookSecrets = () => {
  const primary = String(process.env.RAZORPAY_WEBHOOK_SECRET || '').trim();
  if (!primary) return [];
  const previous = String(process.env.RAZORPAY_WEBHOOK_SECRET_PREVIOUS || '').trim();
  return previous && previous !== primary ? [primary, previous] : [primary];
};

/**
 * Verifies X-Razorpay-Signature against raw request bytes using HMAC SHA256 + timingSafeEqual.
 */
const verifyRazorpayWebhookSignature = (rawBuffer, signatureHeader, secrets) => {
  if (!Buffer.isBuffer(rawBuffer) || rawBuffer.length === 0) return false;
  if (typeof signatureHeader !== 'string' || !Array.isArray(secrets) || secrets.length === 0) return false;

  const normalizedSig = signatureHeader.trim().toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(normalizedSig)) return false;

  const sigBuf = Buffer.from(normalizedSig, 'hex');
  let isValid = false;

  for (const secret of secrets) {
    const expectedBuf = crypto.createHmac('sha256', secret).update(rawBuffer).digest();
    if (expectedBuf.length === sigBuf.length && crypto.timingSafeEqual(expectedBuf, sigBuf)) {
      isValid = true;
    }
  }

  return isValid;
};

const ensurePaymentCaptured = async (rzpInstance, rzpPayment, expectedPaise) => {
  if (!rzpPayment) return null;
  if (rzpPayment.status === 'captured') return rzpPayment;
  if (rzpPayment.status === 'authorized') {
    try {
      const captured = await rzpInstance.payments.capture(
        String(rzpPayment.id),
        Math.round(expectedPaise),
        'INR'
      );
      return captured || (await rzpInstance.payments.fetch(String(rzpPayment.id)));
    } catch {
      return await rzpInstance.payments.fetch(String(rzpPayment.id));
    }
  }
  return rzpPayment;
};

exports.getRazorpayInstance = getRazorpayInstance;

/**
 * POST /api/payment/create-order (and alias POST /api/payment/razorpay-order)
 * Computes payable total exclusively from trusted DB prices/fees and optionally creates a dynamic UPI QR.
 */
exports.createRazorpayOrder = async (req, res) => {
  try {
    await ensurePaymentIndexesSynced();

    const { items, shippingAddress, couponCode = '', isExpress = false, upiMode = 'standard', idempotencyKey = '' } = req.body || {};

    const pricing = await computeAuthoritativeOrderPricing({
      items,
      shippingAddress,
      couponCode,
      isExpress: Boolean(isExpress),
      paymentMethod: 'Razorpay',
    });

    if (pricing.totalAmount < 1) {
      return res.status(400).json({
        success: false,
        message: 'Order amount must be at least ₹1 for online payment.',
      });
    }

    const key_id = (process.env.RAZORPAY_KEY_ID || '').trim();
    const checkoutConfigId = (process.env.RAZORPAY_CHECKOUT_CONFIG_ID || '').trim();
    const instance = getRazorpayInstance();
    const amountPaise = Math.round(pricing.totalAmount * 100);
    const cleanMode = asCleanString(upiMode, 30) || 'standard';
    const cleanIdempotencyKey = asCleanString(idempotencyKey, 80) || '';
    const creationLockKey = cleanIdempotencyKey ? `${String(req.user._id)}:${cleanIdempotencyKey}` : '';

    if (creationLockKey && inFlightOrderCreations.has(creationLockKey)) {
      const existingPayload = await inFlightOrderCreations.get(creationLockKey);
      return res.status(200).json({ ...existingPayload, reused: true });
    }

    if (cleanIdempotencyKey) {
      const existingPayment = await Payment.findOne({
        user: req.user._id,
        idempotencyKey: cleanIdempotencyKey,
      }).lean();

      const notExpiredQr = !existingPayment?.qrCloseBy || new Date() < new Date(existingPayment.qrCloseBy);
      if (
        existingPayment &&
        ['CREATED', 'PENDING'].includes(existingPayment.status) &&
        existingPayment.amountPaise === amountPaise &&
        notExpiredQr
      ) {
        return res.status(200).json({
          success: true,
          reused: true,
          key_id,
          orderId: existingPayment.razorpayOrderId,
          amount: existingPayment.amountPaise,
          amountInr: existingPayment.amount,
          currency: existingPayment.currency || 'INR',
          paymentRecordId: existingPayment._id,
          status: existingPayment.status,
          ...(checkoutConfigId ? { checkoutConfigId } : {}),
          qrAvailable: Boolean(existingPayment.qrImageUrl),
          qrId: existingPayment.razorpayQrId || null,
          qrImageUrl: existingPayment.qrImageUrl || '',
          qrCloseBy: existingPayment.qrCloseBy ? Math.floor(new Date(existingPayment.qrCloseBy).getTime() / 1000) : null,
        });
      }
    }

    const createOrderTask = (async () => {
      const rzpOrder = await instance.orders.create({
        amount: amountPaise,
        currency: 'INR',
        receipt: `cd_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
        payment_capture: 1,
        ...(checkoutConfigId ? { checkout_config_id: checkoutConfigId } : {}),
        notes: {
          userId: String(req.user._id),
          upiMode: cleanMode,
        },
      });

      let qrCode = null;
      let qrError = '';
      if (cleanMode === 'upi_qr' && instance.qrCode && typeof instance.qrCode.create === 'function') {
        try {
          const closeByEpoch = Math.floor(Date.now() / 1000) + QR_EXPIRY_SECONDS;
          qrCode = await instance.qrCode.create({
            type: 'upi_qr',
            name: 'ComponentsDukan',
            usage: 'single_use',
            fixed_amount: true,
            payment_amount: amountPaise,
            description: `ComponentsDukan Order (${rzpOrder.id.slice(-8)})`,
            close_by: closeByEpoch,
            notes: {
              razorpay_order_id: rzpOrder.id,
              userId: String(req.user._id),
            },
          });
        } catch (qrErr) {
          qrError = qrErr?.error?.description || qrErr?.message || 'Dynamic QR API unavailable on this account';
          console.warn('Razorpay Dynamic QR fallback to Standard Checkout QR:', qrError);
        }
      }

      const paymentDoc = await Payment.create({
        user: req.user._id,
        razorpayOrderId: rzpOrder.id,
        ...(qrCode?.id ? { razorpayQrId: qrCode.id } : {}),
        ...(cleanIdempotencyKey ? { idempotencyKey: cleanIdempotencyKey } : {}),
        qrImageUrl: qrCode?.image_url || '',
        qrCloseBy: qrCode?.close_by ? new Date(qrCode.close_by * 1000) : null,
        amount: pricing.totalAmount,
        amountPaise,
        currency: rzpOrder.currency || 'INR',
        paymentMethod: cleanMode === 'upi_qr' ? 'upi_qr' : cleanMode === 'upi_apps' ? 'upi_intent' : 'razorpay',
        upiFlow: cleanMode === 'upi_qr' ? 'qr' : cleanMode === 'upi_apps' ? 'intent' : 'standard',
        status: qrCode ? 'PENDING' : 'CREATED',
        checkoutSnapshot: {
          items: pricing.validatedItems,
          shippingAddress: pricing.cleanAddress,
          couponCode: pricing.couponCode,
          isExpress: Boolean(isExpress),
          subtotal: pricing.subtotal,
          couponDiscount: pricing.couponDiscount,
          shippingCharge: pricing.shippingCharge,
          extraFees: pricing.extraFees,
          extraFeesTotal: pricing.extraFeesTotal,
          deliveryDays: pricing.deliveryDays,
          deliveryZone: pricing.zoneName,
        },
        transactionTimestamp: new Date(),
      });

      return {
        success: true,
        key_id,
        orderId: rzpOrder.id,
        amount: rzpOrder.amount,
        amountInr: pricing.totalAmount,
        currency: rzpOrder.currency || 'INR',
        paymentRecordId: paymentDoc._id,
        status: paymentDoc.status,
        ...(checkoutConfigId ? { checkoutConfigId } : {}),
        qrAvailable: Boolean(qrCode?.image_url),
        qrId: qrCode?.id || null,
        qrImageUrl: qrCode?.image_url || '',
        qrCloseBy: qrCode?.close_by || null,
        qrFallbackReason: qrError || undefined,
      };
    })();

    if (creationLockKey) {
      inFlightOrderCreations.set(creationLockKey, createOrderTask);
    }

    let responsePayload;
    try {
      responsePayload = await createOrderTask;
    } finally {
      if (creationLockKey && inFlightOrderCreations.get(creationLockKey) === createOrderTask) {
        inFlightOrderCreations.delete(creationLockKey);
      }
    }

    res.status(200).json(responsePayload);
  } catch (err) {
    const isDuplicateKey = err?.code === 11000;
    const rawDetail = err?.error?.description || err?.message || 'Unknown error';
    console.error('Razorpay Order Creation Error:', rawDetail);

    if (isDuplicateKey) {
      return res.status(409).json({
        success: false,
        message: 'A duplicate payment initialization conflict occurred. Please try again.',
      });
    }

    const explicitClientStatus = err?.statusCode && err.statusCode >= 400 && err.statusCode < 500 ? err.statusCode : null;
    if (explicitClientStatus) {
      return res.status(explicitClientStatus).json({ success: false, message: rawDetail });
    }
    if (err?.statusCode === 503) {
      return res.status(503).json({ success: false, message: rawDetail });
    }

    res.status(500).json({
      success: false,
      message: 'Unable to initialize Razorpay payment right now. Please try again.',
    });
  }
};

/**
 * POST /api/payment/verify (and alias POST /api/payment/verify-payment)
 * Verifies HMAC SHA256 signature, fetches live Razorpay payment status, confirms CAPTURED state,
 * and idempotently finalizes the Order.
 */
exports.verifyRazorpayPayment = async (req, res) => {
  try {
    const razorpay_order_id = asCleanString(req.body.razorpay_order_id || req.body.razorpayOrderId, 100);
    const razorpay_payment_id = asCleanString(req.body.razorpay_payment_id || req.body.razorpayPaymentId, 100);
    const razorpay_signature = asCleanString(req.body.razorpay_signature || req.body.razorpaySignature, 200);

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({ success: false, message: 'Missing Razorpay signature details' });
    }

    const key_secret = (process.env.RAZORPAY_KEY_SECRET || '').trim();
    if (!key_secret) {
      return res.status(503).json({ success: false, message: 'Razorpay secret key not configured' });
    }

    const paymentDoc = await Payment.findOne({ razorpayOrderId: razorpay_order_id });
    if (paymentDoc && String(paymentDoc.user) !== String(req.user._id) && req.user.role !== 'admin' && req.user.role !== 'subadmin') {
      return res.status(403).json({ success: false, message: 'Access denied — you do not own this payment.' });
    }

    const expectedSignature = crypto
      .createHmac('sha256', key_secret)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest('hex');

    if (!timingSafeHexEqual(expectedSignature, razorpay_signature)) {
      if (paymentDoc && paymentDoc.status !== 'CAPTURED') {
        paymentDoc.status = 'FAILED';
        paymentDoc.failureReason = 'Invalid payment signature';
        await paymentDoc.save();
      }
      return res.status(400).json({ success: false, message: 'Invalid Razorpay payment signature' });
    }

    // Check duplicate payment ID reuse across different Razorpay orders
    const duplicatePayment = await Payment.findOne({
      razorpayPaymentId: razorpay_payment_id,
      razorpayOrderId: mongoose.trusted({ $ne: razorpay_order_id }),
    }).select('_id');
    if (duplicatePayment) {
      return res.status(409).json({
        success: false,
        message: 'This Razorpay payment ID is already associated with another transaction.',
      });
    }

    const rzpInstance = getRazorpayInstance();
    let rzpPayment = await rzpInstance.payments.fetch(razorpay_payment_id);

    if (!rzpPayment || rzpPayment.order_id !== razorpay_order_id || String(rzpPayment.currency).toUpperCase() !== 'INR') {
      return res.status(400).json({
        success: false,
        message: 'Payment details do not match this order or currency.',
      });
    }

    const expectedPaise = paymentDoc ? paymentDoc.amountPaise : Number(rzpPayment.amount);
    if (Number(rzpPayment.amount) < expectedPaise) {
      return res.status(400).json({
        success: false,
        message: 'Paid amount is less than the required order total.',
      });
    }

    rzpPayment = await ensurePaymentCaptured(rzpInstance, rzpPayment, expectedPaise);

    if (rzpPayment.status === 'failed') {
      if (paymentDoc) {
        paymentDoc.razorpayPaymentId = razorpay_payment_id;
        paymentDoc.status = 'FAILED';
        paymentDoc.failureReason = rzpPayment.error_description || 'Payment failed';
        await paymentDoc.save();
      }
      return res.status(400).json({
        success: false,
        status: 'FAILED',
        message: rzpPayment.error_description || 'Payment failed at gateway.',
      });
    }

    if (rzpPayment.status !== 'captured') {
      if (paymentDoc) {
        paymentDoc.razorpayPaymentId = razorpay_payment_id;
        paymentDoc.status = rzpPayment.status === 'authorized' ? 'AUTHORIZED' : 'PENDING';
        await paymentDoc.save();
      }
      return res.status(202).json({
        success: false,
        pending: true,
        status: rzpPayment.status === 'authorized' ? 'AUTHORIZED' : 'PENDING',
        message: 'Payment is still awaiting bank capture confirmation.',
      });
    }

    if (!paymentDoc) {
      // Safely reconstruct Payment only if checkout payload is provided and authoritative pricing matches paid amount
      if (!Array.isArray(req.body?.items) || req.body.items.length === 0 || !req.body?.shippingAddress) {
        return res.status(404).json({
          success: false,
          message: 'Payment record not found. Please contact support with your Razorpay Payment ID.',
        });
      }

      const recoveredPricing = await computeAuthoritativeOrderPricing({
        items: req.body.items,
        shippingAddress: req.body.shippingAddress,
        couponCode: req.body.couponCode || '',
        isExpress: Boolean(req.body.isExpress),
        paymentMethod: 'Razorpay',
      });
      const recoveredPaise = Math.round(recoveredPricing.totalAmount * 100);
      if (Number(rzpPayment.amount) < recoveredPaise) {
        return res.status(400).json({
          success: false,
          message: 'Paid amount is less than the authoritative order total.',
        });
      }

      const recoveredPayment = await Payment.findOneAndUpdate(
        { razorpayOrderId: razorpay_order_id },
        {
          $setOnInsert: {
            user: req.user._id,
            razorpayOrderId: razorpay_order_id,
            amount: recoveredPricing.totalAmount,
            amountPaise: recoveredPaise,
            currency: 'INR',
            paymentMethod: normalizeRazorpayMethod(rzpPayment),
            status: 'AUTHORIZED',
            checkoutSnapshot: {
              items: recoveredPricing.validatedItems,
              shippingAddress: recoveredPricing.cleanAddress,
              couponCode: recoveredPricing.couponCode,
              isExpress: Boolean(req.body.isExpress),
              subtotal: recoveredPricing.subtotal,
              couponDiscount: recoveredPricing.couponDiscount,
              shippingCharge: recoveredPricing.shippingCharge,
              extraFees: recoveredPricing.extraFees,
              extraFeesTotal: recoveredPricing.extraFeesTotal,
              deliveryDays: recoveredPricing.deliveryDays,
              deliveryZone: recoveredPricing.zoneName,
            },
            transactionTimestamp: new Date(),
          },
        },
        { upsert: true, new: true }
      );

      if (String(recoveredPayment.user) !== String(req.user._id) && req.user.role !== 'admin' && req.user.role !== 'subadmin') {
        return res.status(403).json({ success: false, message: 'Access denied — you do not own this payment.' });
      }

      const recoveredResult = await finalizeCapturedRazorpayOrder({
        paymentDoc: recoveredPayment,
        rzpPayment,
        razorpaySignature: razorpay_signature,
        fallbackPayload: req.body,
      });

      return res.status(200).json({
        success: true,
        verified: true,
        alreadyProcessed: recoveredResult.alreadyProcessed,
        status: 'CAPTURED',
        message: 'Payment verified and captured successfully',
        paymentId: razorpay_payment_id,
        orderId: razorpay_order_id,
        order: recoveredResult.order,
        payment: {
          _id: recoveredPayment._id,
          status: recoveredPayment.status,
          paymentMethod: recoveredPayment.paymentMethod,
          amount: recoveredPayment.amount,
          currency: recoveredPayment.currency,
        },
      });
    }

    const { order, alreadyProcessed } = await finalizeCapturedRazorpayOrder({
      paymentDoc,
      rzpPayment,
      razorpaySignature: razorpay_signature,
      fallbackPayload: req.body,
    });

    res.status(200).json({
      success: true,
      verified: true,
      alreadyProcessed,
      status: 'CAPTURED',
      message: 'Payment verified and captured successfully',
      paymentId: razorpay_payment_id,
      orderId: razorpay_order_id,
      order,
      payment: {
        _id: paymentDoc._id,
        status: paymentDoc.status,
        paymentMethod: paymentDoc.paymentMethod,
        amount: paymentDoc.amount,
        currency: paymentDoc.currency,
      },
    });
  } catch (err) {
    const statusCode = err?.statusCode && err.statusCode >= 400 && err.statusCode < 600 ? err.statusCode : 500;
    console.error('Razorpay Verification Error:', err.message);
    res.status(statusCode).json({ success: false, message: err.message || 'Verification error' });
  }
};

/**
 * GET /api/payment/status/:orderId
 * Returns authoritative payment & order status for the owning user, actively reconciling pending QR/UPI intents with Razorpay.
 */
exports.getPaymentStatus = async (req, res) => {
  try {
    const cleanId = asCleanString(req.params.orderId, 100);
    if (!cleanId) {
      return res.status(400).json({ success: false, message: 'Payment or Order ID is required.' });
    }

    let paymentDoc = await Payment.findOne({ razorpayOrderId: cleanId });
    if (!paymentDoc && isValidObjectId(cleanId)) {
      paymentDoc = await Payment.findOne({
        $or: [{ _id: cleanId }, { order: cleanId }],
      });
    }

    if (!paymentDoc) {
      return res.status(404).json({ success: false, message: 'Payment record not found.' });
    }

    if (String(paymentDoc.user) !== String(req.user._id) && req.user.role !== 'admin' && req.user.role !== 'subadmin') {
      return res.status(403).json({ success: false, message: 'Access denied — you do not own this payment.' });
    }

    let order = paymentDoc.order ? await Order.findById(paymentDoc.order) : null;
    let qrExpired = Boolean(paymentDoc.qrCloseBy && new Date() > paymentDoc.qrCloseBy && paymentDoc.status !== 'CAPTURED');

    if (['CREATED', 'PENDING', 'AUTHORIZED'].includes(paymentDoc.status)) {
      try {
        const rzpInstance = getRazorpayInstance();
        const candidatePayments = [];

        if (paymentDoc.razorpayQrId) {
          const [qrPaymentsRes, qrInfo] = await Promise.allSettled([
            rzpInstance.qrCode.fetchAllPayments(paymentDoc.razorpayQrId, { count: 10 }),
            rzpInstance.qrCode.fetch(paymentDoc.razorpayQrId),
          ]);

          if (qrPaymentsRes.status === 'fulfilled' && Array.isArray(qrPaymentsRes.value?.items)) {
            candidatePayments.push(...qrPaymentsRes.value.items);
          }
          if (qrInfo.status === 'fulfilled' && qrInfo.value?.status === 'closed' && qrInfo.value?.payments_count_received === 0) {
            qrExpired = true;
          }
        }

        const orderPaymentsRes = await rzpInstance.orders.fetchPayments(paymentDoc.razorpayOrderId).catch(() => null);
        if (orderPaymentsRes && Array.isArray(orderPaymentsRes.items)) {
          candidatePayments.push(...orderPaymentsRes.items);
        }

        const capturedCandidate = candidatePayments.find(
          (p) => p.status === 'captured' && String(p.currency).toUpperCase() === 'INR' && Number(p.amount) >= paymentDoc.amountPaise
        );
        const authorizedCandidate = !capturedCandidate
          ? candidatePayments.find(
              (p) => p.status === 'authorized' && String(p.currency).toUpperCase() === 'INR' && Number(p.amount) >= paymentDoc.amountPaise
            )
          : null;

        let finalizedPayment = capturedCandidate || null;
        if (!finalizedPayment && authorizedCandidate) {
          const maybeCaptured = await ensurePaymentCaptured(rzpInstance, authorizedCandidate, paymentDoc.amountPaise);
          if (maybeCaptured?.status === 'captured') {
            finalizedPayment = maybeCaptured;
          } else {
            paymentDoc.status = 'AUTHORIZED';
            paymentDoc.razorpayPaymentId = String(authorizedCandidate.id);
            await paymentDoc.save();
          }
        }

        if (finalizedPayment) {
          const result = await finalizeCapturedRazorpayOrder({
            paymentDoc,
            rzpPayment: finalizedPayment,
          });
          order = result.order;
          qrExpired = false;
        } else if (qrExpired) {
          paymentDoc.status = 'FAILED';
          paymentDoc.failureReason = 'QR code expired before payment completion.';
          await paymentDoc.save();
        } else {
          const failedCandidate = candidatePayments.find((p) => p.status === 'failed');
          if (failedCandidate && paymentDoc.status !== 'AUTHORIZED') {
            paymentDoc.failureReason = failedCandidate.error_description || '';
          }
        }
      } catch (pollErr) {
        console.warn('Payment status reconciliation warning:', pollErr.message);
      }
    }

    res.status(200).json({
      success: true,
      status: paymentDoc.status,
      paid: paymentDoc.status === 'CAPTURED',
      terminal: ['CAPTURED', 'FAILED', 'REFUNDED'].includes(paymentDoc.status),
      qrExpired,
      failureReason: paymentDoc.failureReason || '',
      razorpayOrderId: paymentDoc.razorpayOrderId,
      razorpayPaymentId: paymentDoc.razorpayPaymentId,
      qrCloseBy: paymentDoc.qrCloseBy,
      order,
      payment: {
        _id: paymentDoc._id,
        amount: paymentDoc.amount,
        currency: paymentDoc.currency,
        paymentMethod: paymentDoc.paymentMethod,
        status: paymentDoc.status,
        transactionTimestamp: paymentDoc.transactionTimestamp,
      },
    });
  } catch (err) {
    console.error('Get Payment Status Error:', err.message);
    res.status(500).json({ success: false, message: 'Failed to retrieve payment status' });
  }
};

/**
 * POST /api/payment/qr/:orderId/cancel
 * Safely cancels an unpaid Dynamic UPI QR payment and closes the Razorpay QR code when open.
 */
exports.cancelQrPayment = async (req, res) => {
  try {
    const cleanId = asCleanString(req.params.orderId, 100);
    if (!cleanId) {
      return res.status(400).json({ success: false, message: 'Order ID is required.' });
    }

    const paymentDoc = await Payment.findOne({ razorpayOrderId: cleanId });
    if (!paymentDoc) {
      return res.status(404).json({ success: false, message: 'Payment record not found.' });
    }

    if (String(paymentDoc.user) !== String(req.user._id) && req.user.role !== 'admin' && req.user.role !== 'subadmin') {
      return res.status(403).json({ success: false, message: 'Access denied — you do not own this payment.' });
    }

    if (paymentDoc.status === 'CAPTURED') {
      const existingOrder = paymentDoc.order ? await Order.findById(paymentDoc.order) : null;
      return res.status(200).json({
        success: true,
        alreadyCaptured: true,
        paid: true,
        status: 'CAPTURED',
        order: existingOrder,
      });
    }

    if (paymentDoc.razorpayQrId) {
      try {
        const rzpInstance = getRazorpayInstance();
        if (rzpInstance.qrCode && typeof rzpInstance.qrCode.close === 'function') {
          await rzpInstance.qrCode.close(paymentDoc.razorpayQrId).catch(() => {});
        }
      } catch {
        // Ignore gateway QR close failures if already closed/expired
      }
    }

    if (['CREATED', 'PENDING'].includes(paymentDoc.status)) {
      paymentDoc.status = 'FAILED';
      paymentDoc.failureReason = 'QR payment cancelled by customer.';
      await paymentDoc.save();
    }

    res.status(200).json({
      success: true,
      status: paymentDoc.status,
      paid: false,
      terminal: true,
    });
  } catch (err) {
    console.error('Cancel QR Payment Error:', err.message);
    res.status(500).json({ success: false, message: 'Failed to cancel QR payment' });
  }
};

/**
 * POST /api/payment/webhook
 * Mounted BEFORE express.json() & csrfProtect using express.raw({ type: 'application/json' }).
 * Verifies raw-body HMAC SHA256 signature using RAZORPAY_WEBHOOK_SECRET (with optional rotation previous secret)
 * and guarantees atomic idempotent event processing.
 */
exports.handleRazorpayWebhook = async (req, res) => {
  let claimedPaymentId = null;
  let claimedEventKey = null;

  try {
    const webhookSecrets = getConfiguredWebhookSecrets();
    if (webhookSecrets.length === 0) {
      console.error('Razorpay Webhook Error: RAZORPAY_WEBHOOK_SECRET is not configured.');
      return res.status(503).json({ success: false, message: 'Webhook secret not configured' });
    }

    if (typeof req.is === 'function' && !req.is('application/json')) {
      return res.status(415).json({
        success: false,
        message: 'Unsupported Media Type: expected application/json webhook payload.',
      });
    }

    if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Invalid webhook payload: non-empty raw JSON body is required.',
      });
    }

    const rawHeaderSig =
      (typeof req.get === 'function' ? req.get('X-Razorpay-Signature') : null) ||
      req.headers?.['x-razorpay-signature'];
    const signature = typeof rawHeaderSig === 'string' ? rawHeaderSig.trim() : '';

    if (!signature) {
      return res.status(401).json({ success: false, message: 'Missing Razorpay webhook signature' });
    }

    if (!verifyRazorpayWebhookSignature(req.body, signature, webhookSecrets)) {
      console.warn('Razorpay Webhook Warning: Invalid signature rejected.');
      return res.status(401).json({ success: false, message: 'Invalid webhook signature' });
    }

    let payload;
    try {
      payload = JSON.parse(req.body.toString('utf8'));
    } catch {
      return res.status(400).json({ success: false, message: 'Malformed webhook JSON payload' });
    }

    if (!payload || typeof payload !== 'object' || Array.isArray(payload) || typeof payload.event !== 'string') {
      return res.status(400).json({ success: false, message: 'Malformed webhook payload structure' });
    }

    const eventName = payload.event.trim();
    if (!eventName) {
      return res.status(400).json({ success: false, message: 'Missing webhook event type' });
    }

    const paymentEntity = payload?.payload?.payment?.entity || null;
    const orderEntity = payload?.payload?.order?.entity || null;
    const qrEntity = payload?.payload?.qr_code?.entity || null;
    const refundEntity = payload?.payload?.refund?.entity || null;

    const rzpOrderId = asCleanString(
      paymentEntity?.order_id ||
        orderEntity?.id ||
        qrEntity?.notes?.razorpay_order_id ||
        '',
      100
    ) || null;
    const rzpQrId = asCleanString(qrEntity?.id || '', 100) || null;
    const rzpPaymentId = asCleanString(paymentEntity?.id || refundEntity?.payment_id || '', 100) || null;

    let paymentDoc = null;
    if (rzpOrderId) {
      paymentDoc = await Payment.findOne({ razorpayOrderId: rzpOrderId });
    }
    if (!paymentDoc && rzpQrId) {
      paymentDoc = await Payment.findOne({ razorpayQrId: rzpQrId });
    }
    if (!paymentDoc && rzpPaymentId) {
      paymentDoc = await Payment.findOne({ razorpayPaymentId: rzpPaymentId });
    }

    if (!paymentDoc) {
      return res.status(200).json({ success: true, ignored: true, message: 'No matching local payment record' });
    }

    // Strict duplicate webhook idempotency check
    const rawEventIdHeader =
      (typeof req.get === 'function' ? req.get('X-Razorpay-Event-Id') : null) ||
      req.headers?.['x-razorpay-event-id'];
    const eventKey = asCleanString(
      (typeof rawEventIdHeader === 'string' && rawEventIdHeader.trim()) ||
        `${eventName}:${rzpPaymentId || rzpQrId || rzpOrderId}:${payload?.created_at || ''}`,
      160
    );

    if (Array.isArray(paymentDoc.processedWebhookEvents) && paymentDoc.processedWebhookEvents.includes(eventKey)) {
      return res.status(200).json({ success: true, duplicate: true });
    }

    // Atomically claim event before processing side effects and sync updated document in memory
    const claimedDoc = await Payment.findOneAndUpdate(
      { _id: paymentDoc._id, processedWebhookEvents: mongoose.trusted({ $ne: eventKey }) },
      { $push: { processedWebhookEvents: { $each: [eventKey], $slice: -50 } } },
      { new: true }
    );
    if (!claimedDoc) {
      return res.status(200).json({ success: true, duplicate: true });
    }

    paymentDoc = claimedDoc;
    claimedPaymentId = claimedDoc._id;
    claimedEventKey = eventKey;

    if (['payment.captured', 'order.paid', 'qr_code.paid'].includes(eventName) && paymentEntity) {
      if (paymentDoc.status === 'REFUNDED') {
        return res.status(200).json({ success: true, event: eventName, status: 'REFUNDED' });
      }

      if (paymentEntity.order_id && String(paymentEntity.order_id) !== String(paymentDoc.razorpayOrderId)) {
        await Payment.updateOne(
          { _id: paymentDoc._id },
          { $pull: { processedWebhookEvents: eventKey } }
        ).catch(() => {});
        return res.status(400).json({
          success: false,
          message: 'Webhook payment order_id does not match local payment record.',
        });
      }

      const verifiedPayment =
        paymentEntity.status === 'captured'
          ? paymentEntity
          : await ensurePaymentCaptured(getRazorpayInstance(), paymentEntity, paymentDoc.amountPaise);

      if (
        verifiedPayment &&
        verifiedPayment.status === 'captured' &&
        String(verifiedPayment.currency).toUpperCase() === 'INR' &&
        Number(verifiedPayment.amount) >= paymentDoc.amountPaise
      ) {
        const result = await finalizeCapturedRazorpayOrder({
          paymentDoc,
          rzpPayment: verifiedPayment,
        });
        if (eventName === 'qr_code.paid' && paymentDoc.paymentMethod !== 'upi_qr') {
          paymentDoc.paymentMethod = 'upi_qr';
          paymentDoc.upiFlow = 'qr';
          await paymentDoc.save();
        }
        return res.status(200).json({
          success: true,
          event: eventName,
          status: paymentDoc.status,
          alreadyProcessed: result.alreadyProcessed,
        });
      }

      paymentDoc.status = 'FAILED';
      paymentDoc.razorpayPaymentId = asCleanString(verifiedPayment?.id || paymentEntity.id || '', 100) || paymentDoc.razorpayPaymentId;
      paymentDoc.failureReason = 'Webhook payment validation failed: payment not captured in expected INR amount.';
      await paymentDoc.save();
    } else if (eventName === 'payment.authorized' && paymentEntity) {
      if (!['CAPTURED', 'REFUNDED'].includes(paymentDoc.status)) {
        paymentDoc.status = 'AUTHORIZED';
        paymentDoc.razorpayPaymentId = String(paymentEntity.id);
        paymentDoc.paymentMethod = normalizeRazorpayMethod(paymentEntity);
        await paymentDoc.save();
        emitUpdate('payment_status_update', {
          razorpayOrderId: paymentDoc.razorpayOrderId,
          status: 'AUTHORIZED',
          userId: String(paymentDoc.user),
        });
      }
    } else if (eventName === 'payment.failed' && paymentEntity) {
      if (!['CAPTURED', 'REFUNDED'].includes(paymentDoc.status)) {
        paymentDoc.status = 'FAILED';
        paymentDoc.razorpayPaymentId = String(paymentEntity.id);
        paymentDoc.failureReason = asCleanString(paymentEntity.error_description || 'Payment failed', 250);
        await paymentDoc.save();
        emitUpdate('payment_status_update', {
          razorpayOrderId: paymentDoc.razorpayOrderId,
          status: 'FAILED',
          failureReason: paymentDoc.failureReason,
          userId: String(paymentDoc.user),
        });
      }
    } else if (eventName === 'qr_code.closed') {
      if (['CREATED', 'PENDING'].includes(paymentDoc.status)) {
        paymentDoc.status = 'FAILED';
        paymentDoc.failureReason = 'QR code expired or closed without payment.';
        await paymentDoc.save();
        emitUpdate('payment_status_update', {
          razorpayOrderId: paymentDoc.razorpayOrderId,
          status: 'FAILED',
          failureReason: paymentDoc.failureReason,
          userId: String(paymentDoc.user),
        });
      }
    } else if (['refund.created', 'refund.processed'].includes(eventName)) {
      paymentDoc.status = 'REFUNDED';
      await paymentDoc.save();
      if (paymentDoc.order) {
        let updatedOrder = null;
        if (eventName === 'refund.processed') {
          updatedOrder = await Order.findByIdAndUpdate(
            paymentDoc.order,
            {
              $set: {
                paymentStatus: 'Refunded',
                refundStatus: 'Refunded',
              },
            },
            { new: true }
          );
        } else {
          await Order.updateOne(
            { _id: paymentDoc.order, refundStatus: mongoose.trusted({ $ne: 'Refunded' }) },
            { $set: { paymentStatus: 'Refunded', refundStatus: 'Pending' } }
          );
          await Order.updateOne(
            { _id: paymentDoc.order, refundStatus: 'Refunded' },
            { $set: { paymentStatus: 'Refunded' } }
          );
          updatedOrder = await Order.findById(paymentDoc.order);
        }
        if (updatedOrder) {
          await upsertBillFromOrder(updatedOrder, paymentDoc);
        }
      }
      emitUpdate('payment_status_update', {
        razorpayOrderId: paymentDoc.razorpayOrderId,
        orderId: paymentDoc.order,
        status: 'REFUNDED',
        userId: String(paymentDoc.user),
      });
    }

    res.status(200).json({ success: true, event: eventName, status: paymentDoc.status });
  } catch (err) {
    if (claimedPaymentId && claimedEventKey) {
      await Payment.updateOne(
        { _id: claimedPaymentId },
        { $pull: { processedWebhookEvents: claimedEventKey } }
      ).catch(() => {});
    }
    console.error('Razorpay Webhook Processing Error:', err.message);
    res.status(500).json({ success: false, message: 'Webhook processing failed' });
  }
};

exports.getConfiguredWebhookSecrets = getConfiguredWebhookSecrets;
exports.verifyRazorpayWebhookSignature = verifyRazorpayWebhookSignature;
