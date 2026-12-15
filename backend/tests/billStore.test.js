/**
 * Automated Bill Store (backend/bill.json) Verification Suite
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const os = require('os');
const mongoose = require('mongoose');
const {
  BILL_FILE_PATH,
  formatOrderAsBill,
  upsertBillFromOrder,
  readBillsStore,
} = require('../utils/billStore');

async function runTests() {
  const tempBillFile = path.join(os.tmpdir(), `cd_bill_test_${Date.now()}.json`);
  let passed = 0;

  const test = async (name, fn) => {
    await fn();
    passed += 1;
    console.log(`PASS | ${name}`);
  };

  try {
    await test('1. Real backend/bill.json exists and contains valid JSON store structure', async () => {
      assert.strictEqual(fs.existsSync(BILL_FILE_PATH), true);
      const parsed = JSON.parse(fs.readFileSync(BILL_FILE_PATH, 'utf8'));
      assert.strictEqual(Array.isArray(parsed.bills), true);
      assert.strictEqual(typeof parsed.totalBills, 'number');
    });

    await test('2. formatOrderAsBill creates clean bill record and strips signatures/secrets', async () => {
      const orderId = new mongoose.Types.ObjectId();
      const userId = new mongoose.Types.ObjectId();
      const bill = formatOrderAsBill({
        _id: orderId,
        orderNumber: 'RoBo-IND-101010',
        user: { _id: userId, fullName: 'Aarav', email: 'aarav@example.com', mobile: '+919853583228' },
        items: [{ product: new mongoose.Types.ObjectId(), name: 'Arduino Uno', quantity: 2, price: 499 }],
        shippingAddress: {
          fullName: 'Aarav',
          mobile: '+919853583228',
          addressLine: 'Patrapada',
          city: 'Bhubaneswar',
          state: 'Odisha',
          pincode: '751019',
        },
        paymentMethod: 'Razorpay',
        paymentStatus: 'Paid',
        refundStatus: 'N/A',
        razorpayOrderId: 'order_123',
        razorpayPaymentId: 'pay_123',
        razorpaySignature: 'secret_sig_must_not_be_stored',
        subtotal: 998,
        shippingCharge: 50,
        totalAmount: 1048,
        orderStatus: 'Confirmed',
        orderDate: new Date('2026-12-15T10:00:00Z'),
      });

      assert.strictEqual(bill.billNumber, 'INV-RoBo-IND-101010');
      assert.strictEqual(bill.items[0].lineTotal, 998);
      assert.strictEqual(bill.totalAmount, 1048);
      assert.strictEqual(JSON.stringify(bill).includes('secret_sig_must_not_be_stored'), false);
    });

    await test('3. upsertBillFromOrder writes atomically and updates existing bill without duplicates under concurrency', async () => {
      const id1 = new mongoose.Types.ObjectId();
      const id2 = new mongoose.Types.ObjectId();

      await Promise.all([
        upsertBillFromOrder(
          {
            _id: id1,
            orderNumber: 'RoBo-IND-111111',
            user: new mongoose.Types.ObjectId(),
            items: [{ name: 'Sensor', quantity: 1, price: 150 }],
            shippingAddress: { fullName: 'Buyer 1', mobile: '+919999999991', city: 'Cuttack', state: 'Odisha', pincode: '753001' },
            paymentMethod: 'COD',
            paymentStatus: 'Pending',
            subtotal: 150,
            totalAmount: 150,
            orderStatus: 'Placed',
          },
          null,
          tempBillFile
        ),
        upsertBillFromOrder(
          {
            _id: id2,
            orderNumber: 'RoBo-IND-222222',
            user: new mongoose.Types.ObjectId(),
            items: [{ name: 'Motor', quantity: 1, price: 300 }],
            shippingAddress: { fullName: 'Buyer 2', mobile: '+919999999992', city: 'Puri', state: 'Odisha', pincode: '752001' },
            paymentMethod: 'Razorpay',
            paymentStatus: 'Paid',
            subtotal: 300,
            totalAmount: 300,
            orderStatus: 'Confirmed',
          },
          { paymentMethod: 'upi_intent', razorpayPaymentId: 'pay_upi_002' },
          tempBillFile
        ),
      ]);

      // Update order 1 payment status -> must update in place rather than duplicate
      await upsertBillFromOrder(
        {
          _id: id1,
          orderNumber: 'RoBo-IND-111111',
          user: new mongoose.Types.ObjectId(),
          items: [{ name: 'Sensor', quantity: 1, price: 150 }],
          shippingAddress: { fullName: 'Buyer 1', mobile: '+919999999991', city: 'Cuttack', state: 'Odisha', pincode: '753001' },
          paymentMethod: 'COD',
          paymentStatus: 'Paid',
          subtotal: 150,
          totalAmount: 150,
          orderStatus: 'Delivered',
        },
        null,
        tempBillFile
      );

      const store = await readBillsStore(tempBillFile);
      assert.strictEqual(store.totalBills, 2);
      assert.strictEqual(store.bills.length, 2);
      const updatedBill1 = store.bills.find((b) => b.orderNumber === 'RoBo-IND-111111');
      assert.strictEqual(updatedBill1.payment.status, 'Paid');
      assert.strictEqual(updatedBill1.orderStatus, 'Delivered');
    });

    console.log(`\nALL ${passed} BILL STORE TESTS PASSED.`);
  } finally {
    if (fs.existsSync(tempBillFile)) {
      fs.unlinkSync(tempBillFile);
    }
  }
}

runTests().catch((err) => {
  console.error('BILL STORE TEST FAILED:', err);
  process.exit(1);
});
