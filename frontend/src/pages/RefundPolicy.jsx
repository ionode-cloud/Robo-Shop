import { Link } from 'react-router-dom';
import PolicyLayout from '../components/legal/PolicyLayout';

const SECTIONS = [
  { id: 'eligibility', heading: 'Refund & Return Eligibility' },
  { id: 'defective-wrong', heading: 'Defective, Damaged, or Incorrect Deliveries' },
  { id: 'non-refundable', heading: 'Non-Refundable & Non-Returnable Items' },
  { id: 'request-procedure', heading: 'How to Request a Return or Refund' },
  { id: 'inspection', heading: 'Inspection & Verification' },
  { id: 'processing', heading: 'Refund Processing & Payout Methods' },
];

export default function RefundPolicy() {
  return (
    <PolicyLayout
      title="Refund Policy"
      badge="Returns & Refunds"
      subtitle="Clear guidelines covering defective or damaged electronic components, incorrect deliveries, return inspection, and how approved refunds are processed on ComponentsDukan."
      sections={SECTIONS}
    >
      <section id="eligibility" className="scroll-mt-24 space-y-3">
        <h2 className="font-display font-bold text-xl text-secondary">
          1. Refund &amp; Return Eligibility
        </h2>
        <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
          ComponentsDukan strives to ensure all microcontrollers, sensors, robotics kits, and electronic components arrive in working condition and match your order. Return requests can be initiated only after an order has reached <strong className="text-secondary">Delivered</strong> status, within the return window displayed on the applicable product listing or order details.
        </p>
        <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
          To qualify for a return or refund, items must be unused, un-soldered, free from physical or electrical damage caused after delivery, and accompanied by original packaging, accessories, and documentation where supplied.
        </p>
      </section>

      <section id="defective-wrong" className="scroll-mt-24 space-y-3">
        <h2 className="font-display font-bold text-xl text-secondary">
          2. Defective, Damaged, or Incorrect Deliveries
        </h2>
        <ul className="list-disc pl-5 space-y-2 text-sm sm:text-base text-slate-600 leading-relaxed">
          <li>
            <strong className="text-secondary">Damaged in Transit:</strong> If your package arrives visibly crushed, tampered with, or physically damaged, please take clear photographs of the outer packaging and contents immediately upon receipt and raise a return request.
          </li>
          <li>
            <strong className="text-secondary">Dead on Arrival (DOA) / Defective Component:</strong> Items found factory-defective upon initial arrival (prior to soldering or circuit modification) are eligible for verification and refund or replacement subject to inspection.
          </li>
          <li>
            <strong className="text-secondary">Incorrect or Missing Item:</strong> If you receive a wrong product, mismatched specification/variant, or missing item compared to your invoice, please contact Customer Support or submit a return request with photo evidence so we can resolve it promptly.
          </li>
        </ul>
      </section>

      <section id="non-refundable" className="scroll-mt-24 space-y-3">
        <h2 className="font-display font-bold text-xl text-secondary">
          3. Non-Refundable &amp; Non-Returnable Conditions
        </h2>
        <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
          Due to the sensitive nature of electronic hardware and integrated circuits, returns or refunds generally cannot be accepted in the following situations:
        </p>
        <ul className="list-disc pl-5 space-y-2 text-sm sm:text-base text-slate-600 leading-relaxed">
          <li>Components that have been soldered, cut, modified, flashed with custom firmware causing bricking, or physically altered after delivery.</li>
          <li>Items damaged due to incorrect wiring, reverse polarity, over-voltage, short circuits, electrostatic discharge (ESD), liquid exposure, or improper mechanical load.</li>
          <li>Products returned without original anti-static bags, headers, cables, or kit components, or with missing serial/identifying labels.</li>
          <li>Items outside the return eligibility period stated for that product, or return requests submitted without required photographic evidence.</li>
        </ul>
      </section>

      <section id="request-procedure" className="scroll-mt-24 space-y-3">
        <h2 className="font-display font-bold text-xl text-secondary">
          4. How to Request a Return or Refund
        </h2>
        <ol className="list-decimal pl-5 space-y-2 text-sm sm:text-base text-slate-600 leading-relaxed">
          <li>Sign in to your account and open <strong className="text-secondary">Profile &rarr; My Orders</strong> (or visit <Link to="/profile?tab=returns" className="text-primary-600 hover:underline font-medium">Returns</Link>).</li>
          <li>Locate the delivered order and submit a return request specifying a clear reason for the return.</li>
          <li>Upload a clear photograph showing the current condition of the product (and outer packaging if damaged in transit).</li>
          <li>Select your preferred refund destination: <strong className="text-secondary">Original Payment Method</strong> (for Razorpay online payments) or <strong className="text-secondary">Bank Transfer</strong> (required for Cash on Delivery orders, providing account holder name, bank name, account number, and IFSC code).</li>
        </ol>
      </section>

      <section id="inspection" className="scroll-mt-24 space-y-3">
        <h2 className="font-display font-bold text-xl text-secondary">
          5. Inspection &amp; Verification
        </h2>
        <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
          Every return request undergoes review by our operations team based on your submitted reason, condition photo, and—where physical return pickup/shipment is required—physical bench inspection upon receipt. If a return request does not meet eligibility criteria (for example, post-delivery soldering or user-induced electrical burn), the request may be rejected with a documented explanation.
        </p>
      </section>

      <section id="processing" className="scroll-mt-24 space-y-3">
        <h2 className="font-display font-bold text-xl text-secondary">
          6. Refund Processing &amp; Payout Methods
        </h2>
        <ul className="list-disc pl-5 space-y-2 text-sm sm:text-base text-slate-600 leading-relaxed">
          <li>
            <strong className="text-secondary">Prepaid Online Orders (Razorpay):</strong> Approved refunds are initiated back to your original payment source (UPI, card, netbanking, or wallet) through Razorpay. Final credit appearance in your statement depends on your bank or payment provider&apos;s settlement cycle.
          </li>
          <li>
            <strong className="text-secondary">Cash on Delivery (COD) Orders:</strong> Approved refunds for paid COD orders are processed via bank transfer to the bank account details submitted in your return request.
          </li>
          <li>
            <strong className="text-secondary">Cancelled Prepaid Orders:</strong> Orders cancelled before dispatch in accordance with our{' '}
            <Link to="/cancellation-policy" className="text-primary-600 hover:underline font-medium">Cancellation Policy</Link>{' '}
            are processed for refund to the original payment method.
          </li>
          <li>
            You can track your return and refund status directly in <strong className="text-secondary">Profile &rarr; My Orders</strong>.
          </li>
        </ul>
      </section>
    </PolicyLayout>
  );
}
