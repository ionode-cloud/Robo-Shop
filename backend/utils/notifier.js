/**
 * Simulated Notification Hub (SMS, Email, In-App Notifications)
 */
exports.notifyCustomer = (order, type, details = {}) => {
  const customerMobile = order.shippingAddress?.mobile || order.user?.mobile || 'N/A';
  const customerEmail = order.user?.email || 'customer@roboshop.com';
  const customerName = order.user?.fullName || order.shippingAddress?.fullName || 'Customer';
  const orderRef = `#${order._id.toString().slice(-6).toUpperCase()}`;

  let smsMessage = '';
  let emailSubject = '';
  let emailBody = '';

  switch (type) {
    case 'Confirmed':
      smsMessage = `Dear ${customerName}, your order ${orderRef} has been confirmed. Est Delivery: ${new Date(order.estimatedDeliveryDate).toLocaleDateString('en-IN')}. Thank you!`;
      emailSubject = `Order Confirmed: ${orderRef}`;
      emailBody = `Hi ${customerName},\n\nYour order has been confirmed. Estimated delivery: ${new Date(order.estimatedDeliveryDate).toLocaleDateString('en-IN')}.\n\nTotal Paid: ₹${order.totalAmount}`;
      break;

    case 'Packed':
      smsMessage = `Hi ${customerName}, your order ${orderRef} is packed and ready for dispatch. Tracking ID will be shared soon.`;
      emailSubject = `Order Packed: ${orderRef}`;
      emailBody = `Hi ${customerName},\n\nYour order has been packed and is ready to be dispatched from our fulfillment center.`;
      break;

    case 'Shipped':
      smsMessage = `Hi ${customerName}, your order ${orderRef} has been shipped via ${order.courierPartner}. Track here: ID ${order.trackingNumber}`;
      emailSubject = `Order Shipped: ${orderRef}`;
      emailBody = `Hi ${customerName},\n\nYour order has been shipped via ${order.courierPartner}. Tracking ID: ${order.trackingNumber}`;
      break;

    case 'Out for Delivery':
      smsMessage = `Dear ${customerName}, your order ${orderRef} is out for delivery today. Please keep cash ready if paying via COD.`;
      emailSubject = `Out for Delivery: ${orderRef}`;
      emailBody = `Hi ${customerName},\n\nYour order is out for delivery today. Our courier agent will contact you shortly.`;
      break;

    case 'Delivered':
      smsMessage = `Congratulations ${customerName}! Your order ${orderRef} has been delivered successfully. Rate your products today.`;
      emailSubject = `Order Delivered: ${orderRef}`;
      emailBody = `Hi ${customerName},\n\nYour order ${orderRef} has been delivered successfully.`;
      break;

    case 'Delayed':
      smsMessage = `Dear ${customerName}, order ${orderRef} is delayed by ${details.days} days due to ${order.delayReason}. New Delivery: ${new Date(order.estimatedDeliveryDate).toLocaleDateString('en-IN')}.`;
      emailSubject = `Delivery Delayed: ${orderRef}`;
      emailBody = `Hi ${customerName},\n\nWe apologize, but your order is delayed due to: ${order.delayReason}. New expected delivery: ${new Date(order.estimatedDeliveryDate).toLocaleDateString('en-IN')}`;
      break;

    case 'Cancelled':
      smsMessage = `Hello ${customerName}, order ${orderRef} has been cancelled. Refund if any will be processed within 5-7 business days.`;
      emailSubject = `Order Cancelled: ${orderRef}`;
      emailBody = `Hi ${customerName},\n\nYour order ${orderRef} has been cancelled.`;
      break;

    case 'Return Rejected':
      smsMessage = `Dear ${customerName}, your return request for order ${orderRef} was rejected. Reason: ${details.reason || 'Not specified'}.`;
      emailSubject = `Return Request Rejected: ${orderRef}`;
      emailBody = `Hi ${customerName},\n\nYour return request has been rejected.\n\nReason: ${details.reason || 'Not specified'}`;
      break;

    default:
      smsMessage = `Hi ${customerName}, your order ${orderRef} has been updated to: ${type}`;
      emailSubject = `Order Update: ${orderRef}`;
      emailBody = `Hi ${customerName},\n\nYour order status has been updated to: ${type}`;
  }

  if (process.env.NODE_ENV !== 'production') {
    const maskedMobile = customerMobile !== 'N/A' && customerMobile.length >= 4
      ? `******${customerMobile.slice(-4)}`
      : customerMobile;
    console.log(`\n=================== NOTIFICATION DISPATCH ===================`);
    console.log(`📡 [SMS] Sent to ${maskedMobile}: "${smsMessage}"`);
    console.log(`📧 [EMAIL] Sent: "${emailSubject}"`);
    console.log(`📱 [IN-APP] Registered alert for user: ${order.user?._id || 'Guest'}`);
    console.log(`=============================================================\n`);
  }
};
