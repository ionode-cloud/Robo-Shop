const Razorpay = require('razorpay');
const crypto = require('crypto');

// Initialize Razorpay instance safely
const getRazorpayInstance = () => {
  const key_id = process.env.RAZORPAY_KEY_ID;
  const key_secret = process.env.RAZORPAY_KEY_SECRET;
  if (!key_id || !key_secret) {
    throw new Error('Razorpay payment gateway keys are not configured');
  }
  return new Razorpay({ key_id, key_secret });
};

// ── Create Razorpay Order ──
exports.createRazorpayOrder = async (req, res) => {
  try {
    const amount = Number(req.body.amount);
    if (!amount || isNaN(amount) || amount <= 0) {
      return res.status(400).json({ success: false, message: 'Invalid order amount' });
    }

    const key_id = process.env.RAZORPAY_KEY_ID;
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
    console.error('Razorpay Order Creation Error:', err.message);
    res.status(500).json({ success: false, message: err.message || 'Failed to initialize Razorpay payment' });
  }
};

// ── Verify Razorpay Payment Signature ──
exports.verifyRazorpayPayment = async (req, res) => {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;
    
    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({ success: false, message: 'Missing Razorpay signature details' });
    }

    const key_secret = process.env.RAZORPAY_KEY_SECRET;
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
