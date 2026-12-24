import { Link } from 'react-router-dom';
import PolicyLayout from '../components/legal/PolicyLayout';

const SECTIONS = [
  { id: 'acceptance', heading: 'Website Usage & Acceptance' },
  { id: 'accounts', heading: 'Customer Accounts & Security' },
  { id: 'products-pricing', heading: 'Product Descriptions, Pricing & Stock Availability' },
  { id: 'orders-payment', heading: 'Order Placement & Payment Terms' },
  { id: 'shipping-delivery', heading: 'Shipping & Delivery' },
  { id: 'cancellations-returns', heading: 'Cancellations, Returns & Refunds' },
  { id: 'intellectual-property', heading: 'Acceptable Use & Intellectual Property' },
  { id: 'liability', heading: 'Limitation of Liability' },
  { id: 'disputes', heading: 'Governing Law & Dispute Resolution' },
];

export default function TermsOfService() {
  return (
    <PolicyLayout
      title="Terms and Conditions"
      badge="Legal & Compliance"
      subtitle="These Terms and Conditions govern your access to and purchases made on ComponentsDukan (https://componentsdukan.com), an online marketplace for robotics kits, microcontrollers, sensors, and electronic components."
      sections={SECTIONS}
    >
      <section id="acceptance" className="scroll-mt-24 space-y-3">
        <h2 className="font-display font-bold text-xl text-secondary">
          1. Website Usage &amp; Acceptance
        </h2>
        <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
          By accessing, browsing, creating an account, or placing an order on{' '}
          <strong className="text-secondary">ComponentsDukan</strong> (<code className="text-xs bg-slate-100 px-1.5 py-0.5 rounded">https://componentsdukan.com</code>), you agree to be bound by these Terms and Conditions and our{' '}
          <Link to="/privacy-policy" className="text-primary-600 hover:underline font-medium">Privacy Policy</Link>,{' '}
          <Link to="/refund-policy" className="text-primary-600 hover:underline font-medium">Refund Policy</Link>, and{' '}
          <Link to="/cancellation-policy" className="text-primary-600 hover:underline font-medium">Cancellation Policy</Link>.
        </p>
        <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
          You represent that you are legally capable of entering into a binding contract under applicable Indian law, or are accessing the website under the supervision of a parent, legal guardian, or authorized institutional representative.
        </p>
      </section>

      <section id="accounts" className="scroll-mt-24 space-y-3">
        <h2 className="font-display font-bold text-xl text-secondary">
          2. Customer Accounts &amp; Security
        </h2>
        <ul className="list-disc pl-5 space-y-2 text-sm sm:text-base text-slate-600 leading-relaxed">
          <li>
            Customers may register using an email address and password or via supported Google Sign-In authentication to place orders, manage delivery addresses, track shipments, and download invoices.
          </li>
          <li>
            You are responsible for maintaining the confidentiality of your login credentials and for all activities performed under your account.
          </li>
          <li>
            You agree to provide accurate, current, and complete contact and delivery details (including recipient name, mobile number, street address, city, state, and PIN code).
          </li>
          <li>
            ComponentsDukan reserves the right to suspend or deactivate accounts involved in fraudulent transactions, abusive conduct, or unauthorized attempts to interfere with platform security.
          </li>
        </ul>
      </section>

      <section id="products-pricing" className="scroll-mt-24 space-y-3">
        <h2 className="font-display font-bold text-xl text-secondary">
          3. Product Descriptions, Pricing &amp; Stock Availability
        </h2>
        <ul className="list-disc pl-5 space-y-2 text-sm sm:text-base text-slate-600 leading-relaxed">
          <li>
            We strive to ensure that technical specifications, images, variants, and descriptions of microcontrollers, sensors, motors, and electronic modules are accurate. However, minor visual or packaging variations from component manufacturers may occur.
          </li>
          <li>
            All prices are displayed in <strong className="text-secondary">Indian Rupees (INR / ₹)</strong>. Applicable delivery charges, Cash on Delivery (COD) fees, platform/handling charges, and coupon discounts (where applicable) are clearly itemized during checkout prior to payment confirmation.
          </li>
          <li>
            Product availability and stock quantities are updated in real time, but remain subject to verification at order confirmation. If an ordered item becomes unavailable after payment, we will notify you and process a resolution or refund in accordance with our{' '}
            <Link to="/refund-policy" className="text-primary-600 hover:underline font-medium">Refund Policy</Link>.
          </li>
          <li>
            In the event of a manifest typographical or pricing error, ComponentsDukan reserves the right to cancel the affected order prior to dispatch and notify you immediately, with a full refund of any amount already paid.
          </li>
        </ul>
      </section>

      <section id="orders-payment" className="scroll-mt-24 space-y-3">
        <h2 className="font-display font-bold text-xl text-secondary">
          4. Order Placement &amp; Payment Terms
        </h2>
        <ul className="list-disc pl-5 space-y-2 text-sm sm:text-base text-slate-600 leading-relaxed">
          <li>
            Placing an order constitutes an offer to purchase the selected components subject to these Terms. Order totals are validated server-side against authoritative catalog prices, delivery zone charges, and active fee rules before payment authorization or order confirmation.
          </li>
          <li>
            <strong className="text-secondary">Supported Payment Methods:</strong> Online payments are processed securely through <strong className="text-secondary">Razorpay</strong> (including eligible UPI applications, dynamic UPI QR, Credit/Debit Cards, Netbanking, and Wallets). Where enabled at checkout, <strong className="text-secondary">Cash on Delivery (COD)</strong> is also supported subject to applicable COD charges displayed prior to order placement.
          </li>
          <li>
            Online prepaid orders are confirmed only after payment capture and backend verification via Razorpay. Failed, cancelled, or incomplete online payment attempts do not confirm an order.
          </li>
          <li>
            Electronic invoices for confirmed orders can be accessed from the <strong className="text-secondary">My Orders</strong> section of your customer profile.
          </li>
        </ul>
      </section>

      <section id="shipping-delivery" className="scroll-mt-24 space-y-3">
        <h2 className="font-display font-bold text-xl text-secondary">
          5. Shipping &amp; Delivery
        </h2>
        <ul className="list-disc pl-5 space-y-2 text-sm sm:text-base text-slate-600 leading-relaxed">
          <li>
            Orders are dispatched from our Bhubaneswar, Odisha fulfillment location through partnered courier services. Estimated delivery timelines, express options (where available), and applicable shipping charges depend on your delivery PIN code and courier availability, and are displayed at checkout.
          </li>
          <li>
            Once shipped, tracking details and courier partner information are updated in your <strong className="text-secondary">My Orders</strong> dashboard.
          </li>
          <li>
            Delivery timelines are good-faith estimates and may occasionally be impacted by courier transit delays, weather, regional restrictions, or inaccurate shipping addresses.
          </li>
        </ul>
      </section>

      <section id="cancellations-returns" className="scroll-mt-24 space-y-3">
        <h2 className="font-display font-bold text-xl text-secondary">
          6. Cancellations, Returns &amp; Refunds
        </h2>
        <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
          All order cancellations, returns, and refund requests are governed by our{' '}
          <Link to="/cancellation-policy" className="text-primary-600 hover:underline font-medium">Cancellation Policy</Link>{' '}
          and{' '}
          <Link to="/refund-policy" className="text-primary-600 hover:underline font-medium">Refund Policy</Link>.
        </p>
      </section>

      <section id="intellectual-property" className="scroll-mt-24 space-y-3">
        <h2 className="font-display font-bold text-xl text-secondary">
          7. Acceptable Use &amp; Intellectual Property
        </h2>
        <ul className="list-disc pl-5 space-y-2 text-sm sm:text-base text-slate-600 leading-relaxed">
          <li>
            All website design, branding, product compilations, text, graphics, and software powering ComponentsDukan are protected under applicable intellectual property laws and may not be scraped, copied, or redistributed commercially without prior written consent.
          </li>
          <li>
            You agree not to bypass security controls, submit automated spam or malicious payloads, probe APIs outside normal browser usage, or misrepresent your identity during checkout or support requests.
          </li>
        </ul>
      </section>

      <section id="liability" className="scroll-mt-24 space-y-3">
        <h2 className="font-display font-bold text-xl text-secondary">
          8. Limitation of Liability
        </h2>
        <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
          Electronic components, development boards, sensors, motors, and power modules require appropriate technical handling, ESD precautions, and correct voltage/polarity connections. ComponentsDukan is not liable for damage to equipment, circuits, or third-party property resulting from improper installation, over-voltage, reverse polarity, soldering errors, or misuse after delivery.
        </p>
        <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
          To the maximum extent permitted by applicable law, ComponentsDukan&apos;s aggregate liability arising out of or relating to any order shall not exceed the total amount paid by the customer for that specific order.
        </p>
      </section>

      <section id="disputes" className="scroll-mt-24 space-y-3">
        <h2 className="font-display font-bold text-xl text-secondary">
          9. Governing Law &amp; Dispute Resolution
        </h2>
        <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
          These Terms and Conditions are governed by and construed in accordance with the laws of <strong className="text-secondary">India</strong>. Customers are encouraged to first contact our support desk to resolve any order, billing, or delivery concern amicably. Subject to applicable law, disputes shall be subject to the jurisdiction of competent courts in <strong className="text-secondary">Bhubaneswar, Odisha, India</strong>.
        </p>
      </section>
    </PolicyLayout>
  );
}
