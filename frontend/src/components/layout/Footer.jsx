import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { FiMail, FiPhone, FiMapPin, FiArrowRight } from 'react-icons/fi';
import api from '../../lib/api';
import {
  FaFacebookF, FaTwitter, FaInstagram, FaYoutube, FaLinkedinIn,
  FaGooglePlay, FaApple
} from 'react-icons/fa';
import { MdElectricBolt } from 'react-icons/md';

const footerLinks = {
  categories: [
    { label: 'ESP32', path: '/products?category=ESP32' },
    { label: 'Arduino', path: '/products?category=Arduino' },
    { label: 'Sensors', path: '/products?category=Sensors' },
    { label: 'Motors', path: '/products?category=Motors' },
    { label: 'Displays', path: '/products?category=Displays' },
  ],
  usefulLinks: [
    { label: 'Home', path: '/' },
    { label: 'About Us', path: '/about' },
    { label: 'Products', path: '/products' },
    { label: 'Contact', path: '/contact' },
    { label: 'Blog', path: '/#blog' },
  ],
  customerService: [
    { label: 'Shipping Policy', path: '/shipping' },
    { label: 'Returns & Refunds', path: '/returns' },
    { label: 'Privacy Policy', path: '/privacy' },
    { label: 'Terms of Service', path: '/terms' },
    { label: 'Track Order', path: '/track' },
  ],
};

const socialLinks = [
  { icon: FaFacebookF, href: '#', color: 'hover:bg-blue-600' },
  { icon: FaTwitter, href: '#', color: 'hover:bg-sky-500' },
  { icon: FaInstagram, href: '#', color: 'hover:bg-pink-600' },
  { icon: FaYoutube, href: '#', color: 'hover:bg-red-600' },
  { icon: FaLinkedinIn, href: '#', color: 'hover:bg-blue-700' },
];

export default function Footer() {
  const [description, setDescription] = useState("India's premier online store for IoT components, microcontrollers, sensors, and robotics. Quality products delivered fast.");
  const [address, setAddress] = useState("Plot 282/1998, 2nd Floor, Side of NH16, Near Aradhya Medicine Store, Patrapada, Bhubaneswar, Odisha 751019");
  const [phone, setPhone] = useState("+91 98765 43210");
  const [email, setEmail] = useState("support@robo-shop.in");
  const [copyright, setCopyright] = useState("© 2026 Robo-Shop. All Rights Reserved.");
  const [facebook, setFacebook] = useState('');
  const [twitter, setTwitter] = useState('');
  const [instagram, setInstagram] = useState('');
  const [youtube, setYoutube] = useState('');
  const [linkedin, setLinkedin] = useState('');
  const [playstore, setPlaystore] = useState('');
  const [appstore, setAppstore] = useState('');
  const [newsletterTitle, setNewsletterTitle] = useState('Subscribe to Our Newsletter');
  const [newsletterSubtitle, setNewsletterSubtitle] = useState('Get the latest IoT project ideas, deals & tutorials in your inbox.');

  const [categoriesLinks, setCategoriesLinks] = useState([
    { label: 'ESP32', path: '/products?category=ESP32' },
    { label: 'Arduino', path: '/products?category=Arduino' },
    { label: 'Sensors', path: '/products?category=Sensors' },
    { label: 'Motors', path: '/products?category=Motors' },
    { label: 'Displays', path: '/products?category=Displays' }
  ]);
  const [usefulLinks, setUsefulLinks] = useState([
    { label: 'Home', path: '/' },
    { label: 'About Us', path: '/about' },
    { label: 'Products', path: '/products' },
    { label: 'Contact', path: '/contact' },
    { label: 'Blog', path: '/#blog' }
  ]);
  const [customerServiceLinks, setCustomerServiceLinks] = useState([
    { label: 'Shipping Policy', path: '/shipping' },
    { label: 'Returns & Refunds', path: '/returns' },
    { label: 'Privacy Policy', path: '/privacy' },
    { label: 'Terms of Service', path: '/terms' },
    { label: 'Track Order', path: '/track' }
  ]);
  const [bottomLinks, setBottomLinks] = useState([
    { label: 'Privacy', path: '/privacy' },
    { label: 'Terms', path: '/terms' },
    { label: 'Sitemap', path: '/sitemap' }
  ]);

  useEffect(() => {
    const fetchFooterData = async () => {
      try {
        const { data } = await api.get('/content/footer');
        const info = data.data || {};
        if (info.description) setDescription(info.description);
        if (info.address) setAddress(info.address);
        if (info.phone) setPhone(info.phone);
        if (info.email) setEmail(info.email);
        if (info.copyright) setCopyright(info.copyright);
        if (info.facebook !== undefined) setFacebook(info.facebook);
        if (info.twitter !== undefined) setTwitter(info.twitter);
        if (info.instagram !== undefined) setInstagram(info.instagram);
        if (info.youtube !== undefined) setYoutube(info.youtube);
        if (info.linkedin !== undefined) setLinkedin(info.linkedin);
        if (info.playstore !== undefined) setPlaystore(info.playstore);
        if (info.appstore !== undefined) setAppstore(info.appstore);
        if (info.newsletterTitle) setNewsletterTitle(info.newsletterTitle);
        if (info.newsletterSubtitle) setNewsletterSubtitle(info.newsletterSubtitle);
        if (info.categoriesLinks && info.categoriesLinks.length > 0) setCategoriesLinks(info.categoriesLinks);
        if (info.usefulLinks && info.usefulLinks.length > 0) setUsefulLinks(info.usefulLinks);
        if (info.customerServiceLinks && info.customerServiceLinks.length > 0) setCustomerServiceLinks(info.customerServiceLinks);
        if (info.bottomLinks && info.bottomLinks.length > 0) setBottomLinks(info.bottomLinks);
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
        {/* Newsletter Banner */}
        <div className="bg-blue-cyan py-10">
          <div className="container-custom flex flex-col md:flex-row items-center justify-between gap-6">
            <div>
              <h3 className="font-display font-bold text-2xl text-white mb-1">
                {newsletterTitle}
              </h3>
              <p className="text-white/80 text-sm">
                {newsletterSubtitle}
              </p>
            </div>
            <form className="flex w-full max-w-md gap-2" onSubmit={e => e.preventDefault()}>
              <input
                type="email"
                placeholder="Enter your email address"
                className="flex-1 px-4 py-3 rounded-lg text-gray-800 focus:outline-none focus:ring-2 focus:ring-white text-sm"
              />
              <button
                type="submit"
                className="bg-secondary hover:bg-secondary/80 text-white px-5 py-3 rounded-lg font-semibold flex items-center gap-2 transition whitespace-nowrap text-sm"
              >
                Subscribe <FiArrowRight />
              </button>
            </form>
          </div>
        </div>

        {/* Main Footer */}
        <div className="container-custom py-14">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-10">
            {/* Brand Column */}
            <div className="lg:col-span-1">
              <Link to="/" className="flex items-center gap-2 mb-4">
                <div className="w-9 h-9 bg-blue-cyan rounded-lg flex items-center justify-center">
                  <MdElectricBolt className="text-white text-xl" />
                </div>
                <span className="font-display font-black text-xl text-white">
                  Robo<span className="text-accent">-Shop</span>
                </span>
              </Link>
              <p className="text-gray-400 text-sm leading-relaxed mb-5">
                {description}
              </p>

              {/* Contact Info */}
              <div className="space-y-2 text-sm mb-5">
                <div className="flex items-start gap-2 text-gray-400">
                  <FiMapPin className="text-accent flex-shrink-0 mt-0.5" />
                  <span className="hover:text-accent transition leading-relaxed whitespace-pre-line text-xs font-semibold">
                    {address}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-gray-400">
                  <FiPhone className="text-accent flex-shrink-0" />
                  <a href={`tel:${phone}`} className="hover:text-accent transition">{phone}</a>
                </div>
                <div className="flex items-center gap-2 text-gray-400">
                  <FiMail className="text-accent flex-shrink-0" />
                  <a href={`mailto:${email}`} className="hover:text-accent transition">{email}</a>
                </div>
              </div>

              {/* Social Links */}
              <div className="flex items-center gap-2">
                {[
                  { icon: FaFacebookF, href: facebook, color: 'hover:bg-blue-600' },
                  { icon: FaTwitter, href: twitter, color: 'hover:bg-sky-500' },
                  { icon: FaInstagram, href: instagram, color: 'hover:bg-pink-600' },
                  { icon: FaYoutube, href: youtube, color: 'hover:bg-red-600' },
                  { icon: FaLinkedinIn, href: linkedin, color: 'hover:bg-blue-700' },
                ].map(({ icon: Icon, href, color }, i) => (
                  <a
                    key={i}
                    href={href || '#'}
                    target="_blank"
                    rel="noreferrer"
                    className={`w-8 h-8 bg-white/10 rounded-lg flex items-center justify-center text-gray-400 hover:text-white ${color} transition-all duration-200`}
                  >
                    <Icon className="text-sm" />
                  </a>
                ))}
              </div>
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

            {/* App Download */}
            <div>
              <h4 className="font-display font-bold text-white mb-4 text-base">Download App</h4>
              <p className="text-sm text-gray-400 mb-4">
                Shop on the go! Download our mobile app for exclusive deals.
              </p>
              <div className="space-y-3">
                <a
                  href={playstore || '#'}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-3 bg-white/10 hover:bg-white/20 border border-white/20 rounded-xl px-4 py-3 transition-all group"
                >
                  <FaGooglePlay className="text-2xl text-green-400" />
                  <div>
                    <div className="text-xs text-gray-400">Get it on</div>
                    <div className="text-sm font-semibold text-white">Google Play</div>
                  </div>
                </a>
                <a
                  href={appstore || '#'}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-3 bg-white/10 hover:bg-white/20 border border-white/20 rounded-xl px-4 py-3 transition-all group"
                >
                  <FaApple className="text-2xl text-gray-300" />
                  <div>
                    <div className="text-xs text-gray-400">Download on</div>
                    <div className="text-sm font-semibold text-white">App Store</div>
                  </div>
                </a>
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
            {/* Payment Icons */}
            <div className="flex items-center gap-2 text-xs text-gray-500">
              <span className="bg-white/10 px-2 py-1 rounded text-gray-300 font-mono">VISA</span>
              <span className="bg-white/10 px-2 py-1 rounded text-gray-300 font-mono">MC</span>
              <span className="bg-white/10 px-2 py-1 rounded text-gray-300 font-mono">UPI</span>
              <span className="bg-white/10 px-2 py-1 rounded text-gray-300 font-mono">COD</span>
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
              Robo<span className="text-accent">-Shop</span>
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

        {/* Social Links */}
        <div className="mobile-social-section">
          {[
            { icon: FaFacebookF, href: facebook, color: 'hover:bg-blue-600' },
            { icon: FaTwitter, href: twitter, color: 'hover:bg-sky-500' },
            { icon: FaInstagram, href: instagram, color: 'hover:bg-pink-600' },
            { icon: FaYoutube, href: youtube, color: 'hover:bg-red-600' },
            { icon: FaLinkedinIn, href: linkedin, color: 'hover:bg-blue-700' },
          ].map(({ icon: Icon, href, color }, i) => (
            <a
              key={i}
              href={href || '#'}
              target="_blank"
              rel="noreferrer"
              className={`w-10 h-10 bg-white/10 rounded-lg flex items-center justify-center text-gray-400 hover:text-white ${color} transition-all duration-200`}
            >
              <Icon className="text-base" />
            </a>
          ))}
        </div>
      </div>
    </footer>
  );
}
