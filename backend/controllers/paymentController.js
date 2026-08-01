const Razorpay = require('razorpay');
const crypto = require('crypto');

// Initialize Razorpay instance safely
const getRazorpayInstance = () => {
  const key_id = process.env.RAZORPAY_KEY_ID || 'rzp_test_robo_shop_2026';
  const key_secret = process.env.RAZORPAY_KEY_SECRET || 'robo_shop_razorpay_secret_2026';
  return new Razorpay({ key_id, key_secret });
};

// ── Create Razorpay Order ──
exports.createRazorpayOrder = async (req, res) => {
  try {
    const { amount } = req.body;
    if (!amount || amount <= 0) {
      return res.status(400).json({ success: false, message: 'Invalid order amount' });
    }

    const key_id = process.env.RAZORPAY_KEY_ID || 'rzp_test_robo_shop_2026';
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
    console.error('Razorpay Order Creation Error:', err);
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

    const key_secret = process.env.RAZORPAY_KEY_SECRET || 'robo_shop_razorpay_secret_2026';
    const bodyData = razorpay_order_id + '|' + razorpay_payment_id;

    const expectedSignature = crypto
      .createHmac('sha256', key_secret)
      .update(bodyData.toString())
      .digest('hex');

    const isSignatureValid = expectedSignature === razorpay_signature;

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
    console.error('Razorpay Verification Error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
};
