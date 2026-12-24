import { Link } from 'react-router-dom';
import PolicyLayout from '../components/legal/PolicyLayout';

const SECTIONS = [
  { id: 'overview', heading: 'Order Cancellation Overview' },
  { id: 'before-dispatch', heading: 'Cancellation Before Dispatch (Eligible Stages)' },
  { id: 'after-dispatch', heading: 'Cancellation After Packing or Dispatch' },
  { id: 'how-to-cancel', heading: 'How to Submit a Cancellation Request' },
  { id: 'prepaid-refunds', heading: 'Refunds for Cancelled Prepaid Orders' },
  { id: 'seller-cancellations', heading: 'Cancellations Initiated by ComponentsDukan' },
];

export default function CancellationPolicy() {
  return (
    <PolicyLayout
      title="Cancellation Policy"
      badge="Order Cancellations"
      subtitle="Information on when and how orders placed on ComponentsDukan can be cancelled before or after dispatch, and how prepaid order refunds are handled."
      sections={SECTIONS}
    >
      <section id="overview" className="scroll-mt-24 space-y-3">
        <h2 className="font-display font-bold text-xl text-secondary">
          1. Order Cancellation Overview
        </h2>
        <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
          We understand that project requirements can change. ComponentsDukan allows customers to cancel eligible orders directly from their account before fulfillment moves into packing and dispatch.
        </p>
      </section>

      <section id="before-dispatch" className="scroll-mt-24 space-y-3">
        <h2 className="font-display font-bold text-xl text-secondary">
          2. Cancellation Before Dispatch (Eligible Stages)
        </h2>
        <ul className="list-disc pl-5 space-y-2 text-sm sm:text-base text-slate-600 leading-relaxed">
          <li>
            Self-service order cancellation is available while your order status is <strong className="text-secondary">Placed</strong> or <strong className="text-secondary">Confirmed</strong>—prior to packing, courier handover, and dispatch.
          </li>
          <li>
            Once an eligible order is cancelled before dispatch, reserved item stock is restored automatically and the order will not be shipped.
          </li>
          <li>
            Eligible pre-dispatch cancellations made through your order dashboard do not carry an additional platform cancellation fee unless explicitly disclosed for specialized bulk or custom orders prior to confirmation.
          </li>
        </ul>
      </section>

      <section id="after-dispatch" className="scroll-mt-24 space-y-3">
        <h2 className="font-display font-bold text-xl text-secondary">
          3. Cancellation After Packing or Dispatch
        </h2>
        <ul className="list-disc pl-5 space-y-2 text-sm sm:text-base text-slate-600 leading-relaxed">
          <li>
            Once an order progresses to <strong className="text-secondary">Processing</strong>, <strong className="text-secondary">Packed</strong>, <strong className="text-secondary">Shipped</strong>, or <strong className="text-secondary">Out for Delivery</strong>, direct self-service cancellation is no longer available because the shipment is already in fulfillment or handed over to the courier partner.
          </li>
          <li>
            If you need urgent assistance before courier pickup, please contact our Customer Support desk immediately with your Order ID—we will check whether dispatch can still be halted, though interception cannot be guaranteed once handed to the courier.
          </li>
          <li>
            If an already-dispatched order cannot be intercepted before delivery, you may proceed under the terms of our{' '}
            <Link to="/refund-policy" className="text-primary-600 hover:underline font-medium">Refund Policy</Link>{' '}
            once the shipment is delivered, subject to item eligibility and condition requirements.
          </li>
        </ul>
      </section>

      <section id="how-to-cancel" className="scroll-mt-24 space-y-3">
        <h2 className="font-display font-bold text-xl text-secondary">
          4. How to Submit a Cancellation Request
        </h2>
        <ol className="list-decimal pl-5 space-y-2 text-sm sm:text-base text-slate-600 leading-relaxed">
          <li>Sign in to your ComponentsDukan account at <code className="text-xs bg-slate-100 px-1.5 py-0.5 rounded">https://componentsdukan.com</code>.</li>
          <li>Go to <Link to="/profile?tab=orders" className="text-primary-600 hover:underline font-medium">Profile &rarr; My Orders</Link>.</li>
          <li>Select the order you wish to cancel. If the order is still in <strong className="text-secondary">Placed</strong> or <strong className="text-secondary">Confirmed</strong> status, use the <strong className="text-secondary">Cancel Order</strong> action.</li>
          <li>For assistance or pre-dispatch queries, reach out via our <Link to="/contact" className="text-primary-600 hover:underline font-medium">Support Form</Link> or support email with your Order Number.</li>
        </ol>
      </section>

      <section id="prepaid-refunds" className="scroll-mt-24 space-y-3">
        <h2 className="font-display font-bold text-xl text-secondary">
          5. Refunds for Cancelled Prepaid Orders
        </h2>
        <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
          For prepaid orders paid via Razorpay (UPI, UPI QR, Credit/Debit Cards, Netbanking, or Wallets) that are successfully cancelled before dispatch, the captured payment is refunded back to the original payment method used at checkout. Bank or UPI settlement speed after refund initiation depends on your issuing bank or payment provider.
        </p>
        <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
          For Cash on Delivery (COD) orders cancelled before dispatch, no payment was collected at delivery and no refund payout is required.
        </p>
      </section>

      <section id="seller-cancellations" className="scroll-mt-24 space-y-3">
        <h2 className="font-display font-bold text-xl text-secondary">
          6. Cancellations Initiated by ComponentsDukan
        </h2>
        <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
          ComponentsDukan may cancel an order if stock becomes unexpectedly unavailable, a delivery PIN code becomes unserviceable, a manifest pricing error occurred, or payment/fraud verification fails. If a prepaid order is cancelled by us, you will be notified and a full refund will be initiated to your original payment method.
        </p>
      </section>
    </PolicyLayout>
  );
}
