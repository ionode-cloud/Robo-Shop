import PolicyLayout from '../components/legal/PolicyLayout';

const SECTIONS = [
  { id: 'overview', heading: 'Scope & Overview' },
  { id: 'data-collected', heading: 'Information We Collect' },
  { id: 'data-usage', heading: 'How We Use Personal Data' },
  { id: 'payments', heading: 'Payment Gateway Processing' },
  { id: 'cookies', heading: 'Cookies & Browser Storage' },
  { id: 'third-party', heading: 'Third-Party Service Providers' },
  { id: 'data-security', heading: 'Data Protection & Retention' },
  { id: 'your-rights', heading: 'Your Choices & Account Control' },
];

export default function PrivacyPolicy() {
  return (
    <PolicyLayout
      title="Privacy Policy"
      badge="Data Protection & Privacy"
      subtitle="ComponentsDukan values your privacy. This Privacy Policy explains how we collect, use, store, and safeguard your information when you use https://componentsdukan.com."
      sections={SECTIONS}
    >
      <section id="overview" className="scroll-mt-24 space-y-3">
        <h2 className="font-display font-bold text-xl text-secondary">
          1. Scope &amp; Overview
        </h2>
        <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
          This Privacy Policy applies to personal information collected through the ComponentsDukan e-commerce platform (<code className="text-xs bg-slate-100 px-1.5 py-0.5 rounded">https://componentsdukan.com</code>), customer account registration, checkout, order management, and customer support inquiries.
        </p>
      </section>

      <section id="data-collected" className="scroll-mt-24 space-y-3">
        <h2 className="font-display font-bold text-xl text-secondary">
          2. Information We Collect
        </h2>
        <ul className="list-disc pl-5 space-y-2 text-sm sm:text-base text-slate-600 leading-relaxed">
          <li>
            <strong className="text-secondary">Account Information:</strong> Full name, email address, mobile number, and encrypted authentication credentials (passwords are securely hashed using bcrypt and never stored or exposed in plain text for customer accounts), or basic profile data authorized through Google Sign-In.
          </li>
          <li>
            <strong className="text-secondary">Shipping &amp; Delivery Details:</strong> Recipient full name, delivery mobile number, street address, city, state, and PIN code required to calculate delivery zone charges and fulfill shipments.
          </li>
          <li>
            <strong className="text-secondary">Order History &amp; Transaction Metadata:</strong> Purchased items, quantities, pricing breakdown, invoices, Razorpay order IDs, payment IDs, payment status, and order/return tracking history.
          </li>
          <li>
            <strong className="text-secondary">Return &amp; Refund Information:</strong> When you request a post-delivery return, we collect the return reason, uploaded product condition photograph, and—if you opt for a bank refund—account holder name, bank name, account number, and IFSC code solely for processing that refund.
          </li>
          <li>
            <strong className="text-secondary">Support &amp; Bulk Order Inquiries:</strong> Name, email, phone number, subject, and message submitted through our Contact / Bulk Order page.
          </li>
          <li>
            <strong className="text-secondary">Technical &amp; Security Telemetry:</strong> Standard server logs such as request timestamps, rate-limiting identifiers, and CSRF verification tokens used to protect against unauthorized access and abuse.
          </li>
        </ul>
      </section>

      <section id="data-usage" className="scroll-mt-24 space-y-3">
        <h2 className="font-display font-bold text-xl text-secondary">
          3. How We Use Personal Data
        </h2>
        <ul className="list-disc pl-5 space-y-2 text-sm sm:text-base text-slate-600 leading-relaxed">
          <li>To authenticate your account and keep your shopping session secure.</li>
          <li>To process, confirm, pack, ship, and deliver orders and provide tracking updates and invoices.</li>
          <li>To verify online payments, reconcile webhook confirmations, prevent duplicate charges, and process eligible cancellations or refunds.</li>
          <li>To respond to customer support requests, technical product queries, and bulk quotation inquiries.</li>
          <li>To enforce platform security, prevent fraud, and comply with applicable legal or tax obligations.</li>
        </ul>
        <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
          ComponentsDukan does <strong className="text-secondary">not</strong> sell or rent customer personal data to third-party marketers.
        </p>
      </section>

      <section id="payments" className="scroll-mt-24 space-y-3">
        <h2 className="font-display font-bold text-xl text-secondary">
          4. Payment Gateway Processing
        </h2>
        <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
          Online payments on ComponentsDukan are processed via <strong className="text-secondary">Razorpay</strong> over encrypted HTTPS connections. Sensitive payment credentials such as full card numbers, CVV codes, netbanking passwords, or UPI PINs are entered directly within Razorpay&apos;s secure checkout interface and are <strong className="text-secondary">never collected, processed, or stored</strong> on ComponentsDukan servers.
        </p>
        <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
          Our backend receives and stores only non-sensitive payment verification identifiers (such as Razorpay Order ID, Payment ID, payment method category, amount, currency, and verified payment status) to confirm your order and prevent duplicate or fraudulent transactions.
        </p>
      </section>

      <section id="cookies" className="scroll-mt-24 space-y-3">
        <h2 className="font-display font-bold text-xl text-secondary">
          5. Cookies &amp; Browser Storage
        </h2>
        <ul className="list-disc pl-5 space-y-2 text-sm sm:text-base text-slate-600 leading-relaxed">
          <li>
            <strong className="text-secondary">Authentication &amp; Security Cookies:</strong> We use <code className="text-xs bg-slate-100 px-1.5 py-0.5 rounded">HttpOnly</code> session and refresh cookies alongside a CSRF protection cookie to authenticate signed-in sessions and protect state-changing requests without exposing authentication tokens to browser scripts.
          </li>
          <li>
            <strong className="text-secondary">Local Browser Storage:</strong> Non-sensitive preferences and storefront state—such as shopping cart items, wishlist items, recently viewed products, and basic profile display details—are stored in browser storage for user convenience.
          </li>
        </ul>
      </section>

      <section id="third-party" className="scroll-mt-24 space-y-3">
        <h2 className="font-display font-bold text-xl text-secondary">
          6. Third-Party Service Providers
        </h2>
        <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
          We share only the minimum information necessary with trusted service providers who enable core store operations:
        </p>
        <ul className="list-disc pl-5 space-y-2 text-sm sm:text-base text-slate-600 leading-relaxed">
          <li><strong className="text-secondary">Razorpay:</strong> Payment processing, UPI/QR/card/netbanking/wallet authorization, and refund settlement.</li>
          <li><strong className="text-secondary">Courier &amp; Logistics Partners:</strong> Recipient name, phone number, and delivery address solely to deliver your shipment and provide tracking updates.</li>
          <li><strong className="text-secondary">Google Identity Services:</strong> Used strictly when you choose &ldquo;Continue with Google&rdquo; to sign in.</li>
          <li><strong className="text-secondary">Hosting &amp; Database Infrastructure:</strong> Application hosting and MongoDB data storage protected by access controls and transport encryption.</li>
        </ul>
      </section>

      <section id="data-security" className="scroll-mt-24 space-y-3">
        <h2 className="font-display font-bold text-xl text-secondary">
          7. Data Protection &amp; Retention
        </h2>
        <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
          We implement industry-standard technical safeguards including HTTPS transport encryption, HTTP security headers, CSRF validation, input sanitization, bcrypt password hashing, server-side authorization checks, and HMAC SHA-256 signature verification for payment callbacks and webhooks. Order and invoice records are retained as needed to provide customer order history, handle returns or warranty support, and meet applicable accounting requirements.
        </p>
      </section>

      <section id="your-rights" className="scroll-mt-24 space-y-3">
        <h2 className="font-display font-bold text-xl text-secondary">
          8. Your Choices &amp; Account Control
        </h2>
        <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
          You can review and update your saved profile and address information directly inside your <strong className="text-secondary">Profile</strong> page after signing in, or contact our support desk to request correction or deletion of account details subject to legal and order-fulfillment record-keeping obligations.
        </p>
      </section>
    </PolicyLayout>
  );
}
