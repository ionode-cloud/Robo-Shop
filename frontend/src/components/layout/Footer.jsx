import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { FiMail, FiPhone, FiMapPin } from 'react-icons/fi';
import api from '../../lib/api';
import { MdElectricBolt } from 'react-icons/md';

const REQUIRED_POLICY_LINKS = [
  { label: 'Terms and Conditions', path: '/terms-and-conditions' },
  { label: 'Privacy Policy', path: '/privacy-policy' },
  { label: 'Refund Policy', path: '/refund-policy' },
  { label: 'Cancellation Policy', path: '/cancellation-policy' },
];

const REMOVED_CUSTOMER_SERVICE_PATHS = new Set(['/shipping', '/returns', '/track']);

const ensureComplianceLinks = (links = []) => {
  const pathRemap = {
    '/terms': '/terms-and-conditions',
    '/terms-of-service': '/terms-and-conditions',
    '/privacy': '/privacy-policy',
  };
  const normalized = links
    .filter((item) => !REMOVED_CUSTOMER_SERVICE_PATHS.has(String(item?.path || '').trim()))
    .map((item) => {
      const nextPath = pathRemap[item.path] || item.path;
      const nextLabel =
        nextPath === '/terms-and-conditions' && String(item?.label || '').trim().toLowerCase() === 'terms of service'
          ? 'Terms and Conditions'
          : item.label;
      return {
        ...item,
        label: nextLabel,
        path: nextPath,
      };
    });
  const existingPaths = new Set(normalized.map((item) => item.path));
  for (const required of REQUIRED_POLICY_LINKS) {
    if (!existingPaths.has(required.path)) {
      normalized.push(required);
    }
  }
  return normalized;
};

const LEGACY_EMAILS = new Set(['info@robogenesis.in', 'support@robogenesis.in', 'support@robo-shop.in']);
const resolveSupportEmail = (val) => {
  const clean = String(val || '').trim();
  return !clean || LEGACY_EMAILS.has(clean.toLowerCase()) ? 'componentsdukan@gmail.com' : clean;
};

export default function Footer() {
  const [description, setDescription] = useState("India's premier online store for IoT components, microcontrollers, sensors, and robotics. Quality products delivered fast.");
  const [address, setAddress] = useState("Plot 282/1998, 2nd Floor, Side of NH16, Near Aradhya Medicine Store, Patrapada, Bhubaneswar, Odisha 751019");
  const [phone, setPhone] = useState("+91 98765 43210");
  const [email, setEmail] = useState("componentsdukan@gmail.com");
  const [copyright, setCopyright] = useState("© 2026 ComponentsDukan. All Rights Reserved.");

  const [categoriesLinks, setCategoriesLinks] = useState([
    { label: 'ESP32', path: '/products?category=ESP32' },
    { label: 'Arduino', path: '/products?category=Arduino' },
    { label: 'Sensors', path: '/products?category=Sensors' },
    { label: 'Motors', path: '/products?category=Motors' },
    { label: 'Displays', path: '/products?category=Displays' }
  ]);
  const [usefulLinks, setUsefulLinks] = useState([
    { label: 'Home', path: '/' },
    { label: 'Products', path: '/products' },
    { label: 'Bulk Order', path: '/contact' },
    { label: 'Blog', path: '/#blog' }
  ]);
  const [customerServiceLinks, setCustomerServiceLinks] = useState([
    { label: 'Terms and Conditions', path: '/terms-and-conditions' },
    { label: 'Privacy Policy', path: '/privacy-policy' },
    { label: 'Refund Policy', path: '/refund-policy' },
    { label: 'Cancellation Policy', path: '/cancellation-policy' }
  ]);
  const [bottomLinks, setBottomLinks] = useState([
    { label: 'Terms and Conditions', path: '/terms-and-conditions' },
    { label: 'Privacy Policy', path: '/privacy-policy' },
    { label: 'Refund Policy', path: '/refund-policy' },
    { label: 'Cancellation Policy', path: '/cancellation-policy' }
  ]);

  useEffect(() => {
    const fetchFooterData = async () => {
      try {
        const { data } = await api.get('/content/footer');
        const info = data.data || {};
        if (info.description) setDescription(info.description);
        if (info.address) setAddress(info.address);
        if (info.phone) setPhone(info.phone);
        if (info.email) setEmail(resolveSupportEmail(info.email));
        if (info.copyright) setCopyright(info.copyright);
        if (info.categoriesLinks && info.categoriesLinks.length > 0) setCategoriesLinks(info.categoriesLinks);
        if (info.usefulLinks && info.usefulLinks.length > 0) setUsefulLinks(info.usefulLinks);
        if (info.customerServiceLinks && info.customerServiceLinks.length > 0) setCustomerServiceLinks(ensureComplianceLinks(info.customerServiceLinks));
        if (info.bottomLinks && info.bottomLinks.length > 0) setBottomLinks(ensureComplianceLinks(info.bottomLinks));
      } catch (err) {
        console.error('Failed to load footer data:', err);
      }
    };
    fetchFooterData();
  }, []);

  return (
    <footer className="bg-secondary text-gray-300">
      {/* Desktop/Tablet Footer */}
      <div className="desktop-footer">
        {/* Main Footer */}
        <div className="container-custom py-14">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-8">
            {/* Brand Column */}
            <div className="lg:col-span-1">
              <Link to="/" className="flex items-center gap-2 mb-4">
                <div className="w-9 h-9 bg-blue-cyan rounded-lg flex items-center justify-center">
                  <MdElectricBolt className="text-white text-xl" />
                </div>
                <span className="font-display font-black text-xl text-white">
                  Components<span className="text-accent">Dukan</span>
                </span>
              </Link>
              <p className="text-gray-400 text-sm leading-relaxed mb-5">
                {description}
              </p>
            </div>

            {/* Categories */}
            <div>
              <h4 className="font-display font-bold text-white mb-4 text-base">Categories</h4>
              <ul className="space-y-2.5">
                {categoriesLinks.map((link, idx) => (
                  <li key={idx}>
                    <Link
                      to={link.path}
                      className="text-sm text-gray-400 hover:text-accent transition-colors flex items-center gap-1.5 group"
                    >
                      <span className="w-1 h-1 bg-accent rounded-full opacity-0 group-hover:opacity-100 transition-opacity" />
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            {/* Useful Links */}
            <div>
              <h4 className="font-display font-bold text-white mb-4 text-base">Useful Links</h4>
              <ul className="space-y-2.5">
                {usefulLinks.map((link, idx) => (
                  <li key={idx}>
                    <Link
                      to={link.path}
                      className="text-sm text-gray-400 hover:text-accent transition-colors flex items-center gap-1.5 group"
                    >
                      <span className="w-1 h-1 bg-accent rounded-full opacity-0 group-hover:opacity-100 transition-opacity" />
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            {/* Customer Service */}
            <div>
              <h4 className="font-display font-bold text-white mb-4 text-base">Customer Service</h4>
              <ul className="space-y-2.5">
                {customerServiceLinks.map((link, idx) => (
                  <li key={idx}>
                    <Link
                      to={link.path}
                      className="text-sm text-gray-400 hover:text-accent transition-colors flex items-center gap-1.5 group"
                    >
                      <span className="w-1 h-1 bg-accent rounded-full opacity-0 group-hover:opacity-100 transition-opacity" />
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            {/* Contact Info */}
            <div>
              <h4 className="font-display font-bold text-white mb-4 text-base">Contact Info</h4>
              <div className="space-y-3 text-sm">
                <div className="flex items-start gap-2 text-gray-400">
                  <FiMapPin className="text-accent flex-shrink-0 mt-0.5" />
                  <span className="hover:text-accent transition leading-relaxed whitespace-pre-line text-xs font-semibold">
                    {address}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-gray-400">
                  <FiPhone className="text-accent flex-shrink-0" />
                  <a href={`tel:${phone}`} className="hover:text-accent transition text-xs font-semibold">{phone}</a>
                </div>
                <div className="flex items-center gap-2 text-gray-400">
                  <FiMail className="text-accent flex-shrink-0" />
                  <a href={`mailto:${email}`} className="hover:text-accent transition text-xs font-semibold">{email}</a>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="border-t border-white/10 py-5">
          <div className="container-custom flex flex-col sm:flex-row items-center justify-between gap-3">
            <p className="text-gray-500 text-sm">
              {copyright}
            </p>
            <div className="flex items-center gap-4 text-sm text-gray-500">
              {bottomLinks.map((link, idx) => (
                <Link key={idx} to={link.path} className="hover:text-accent transition">
                  {link.label}
                </Link>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Mobile Footer */}
      <div className="mobile-footer">
        <div className="mobile-logo-section">
          <Link to="/" className="flex items-center gap-2">
            <div className="w-9 h-9 bg-blue-cyan rounded-lg flex items-center justify-center">
              <MdElectricBolt className="text-white text-xl" />
            </div>
            <span className="font-display font-black text-xl text-white">
              Components<span className="text-accent">Dukan</span>
            </span>
          </Link>
        </div>
        <p className="mobile-description">
          {description}
        </p>

        {/* Contact Info */}
        <div className="mobile-contact-section">
          <div className="mobile-contact-item">
            <FiMapPin className="text-accent flex-shrink-0 mt-0.5" />
            <span className="leading-relaxed whitespace-pre-line text-xs font-semibold">
              {address}
            </span>
          </div>
          <div className="mobile-contact-item">
            <FiPhone className="text-accent flex-shrink-0" />
            <a href={`tel:${phone}`}>{phone}</a>
          </div>
          <div className="mobile-contact-item">
            <FiMail className="text-accent flex-shrink-0" />
            <a href={`mailto:${email}`}>{email}</a>
          </div>
        </div>

        {/* Policy Links */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-gray-400 border-t border-white/10 pt-3">
          {REQUIRED_POLICY_LINKS.map((link) => (
            <Link key={link.path} to={link.path} className="hover:text-accent transition">
              {link.label}
            </Link>
          ))}
        </div>
      </div>
    </footer>
  );
}
