const Razorpay = require('razorpay');
const crypto = require('crypto');

// Initialize Razorpay instance safely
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

// ── Create Razorpay Order ──
exports.getRazorpayInstance = getRazorpayInstance;

exports.createRazorpayOrder = async (req, res) => {
  try {
    const amount = Number(req.body.amount);
    if (!Number.isFinite(amount) || amount < 1) {
      return res.status(400).json({ success: false, message: 'Order amount must be at least ₹1 for online payment.' });
    }

    const key_id = (process.env.RAZORPAY_KEY_ID || '').trim();
    const instance = getRazorpayInstance();

    // Razorpay amount in paise (1 INR = 100 Paise)
    const options = {
      amount: Math.round(amount * 100),
      currency: 'INR',
      receipt: `robo_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      payment_capture: 1
    };

    const order = await instance.orders.create(options);
    res.status(200).json({
      success: true,
      key_id,
      orderId: order.id,
      amount: order.amount,
      currency: order.currency
    });
  } catch (err) {
    const errorMessage = err?.error?.description || err?.message || 'Failed to initialize Razorpay payment';
    const statusCode = err?.statusCode && err.statusCode >= 400 && err.statusCode < 600 ? err.statusCode : 500;
    console.error('Razorpay Order Creation Error:', errorMessage);
    res.status(statusCode).json({ success: false, message: errorMessage });
  }
};

// ── Verify Razorpay Payment Signature ──
exports.verifyRazorpayPayment = async (req, res) => {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;
    
    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({ success: false, message: 'Missing Razorpay signature details' });
    }

    const key_secret = (process.env.RAZORPAY_KEY_SECRET || '').trim();
    if (!key_secret) {
      return res.status(500).json({ success: false, message: 'Razorpay secret key not configured' });
    }

    const bodyData = `${razorpay_order_id}|${razorpay_payment_id}`;
    const expectedSignature = crypto
      .createHmac('sha256', key_secret)
      .update(bodyData)
      .digest('hex');

    const expectedBuf = Buffer.from(expectedSignature, 'utf8');
    const actualBuf = Buffer.from(String(razorpay_signature), 'utf8');

    const isSignatureValid =
      expectedBuf.length === actualBuf.length &&
      crypto.timingSafeEqual(expectedBuf, actualBuf);

    if (isSignatureValid) {
      res.status(200).json({
        success: true,
        message: 'Payment verified successfully',
        paymentId: razorpay_payment_id,
        orderId: razorpay_order_id
      });
    } else {
      res.status(400).json({ success: false, message: 'Invalid Razorpay payment signature' });
    }
  } catch (err) {
    console.error('Razorpay Verification Error:', err.message);
    res.status(500).json({ success: false, message: err.message || 'Verification error' });
  }
};
