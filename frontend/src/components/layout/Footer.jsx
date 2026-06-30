import { Link } from 'react-router-dom';
import { FiMail, FiPhone, FiMapPin, FiArrowRight } from 'react-icons/fi';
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
  return (
    <footer className="bg-secondary text-gray-300">
      {/* Desktop/Tablet Footer */}
      <div className="desktop-footer">
        {/* Newsletter Banner */}
        <div className="bg-blue-cyan py-10">
          <div className="container-custom flex flex-col md:flex-row items-center justify-between gap-6">
            <div>
              <h3 className="font-display font-bold text-2xl text-white mb-1">
                Subscribe to Our Newsletter
              </h3>
              <p className="text-white/80 text-sm">
                Get the latest IoT project ideas, deals & tutorials in your inbox.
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
                India's premier online store for IoT components, microcontrollers, sensors, and robotics. Quality products delivered fast.
              </p>

              {/* Contact Info */}
              <div className="space-y-2 text-sm mb-5">
                <div className="flex items-start gap-2 text-gray-400">
                  <FiMapPin className="text-accent flex-shrink-0 mt-0.5" />
                  <a
                    href="https://maps.app.goo.gl/5ggK61jueqPAkobG9"
                    target="_blank"
                    rel="noreferrer"
                    className="hover:text-accent transition leading-relaxed"
                  >
                    Plot 282/1998, 2nd Floor, Side of NH16,<br />
                    Near Aradhya Medicine Store,<br />
                    Patrapada, Bhubaneswar, Odisha 751019
                  </a>
                </div>
                <div className="flex items-center gap-2 text-gray-400">
                  <FiPhone className="text-accent flex-shrink-0" />
                  <a href="tel:+919876543210" className="hover:text-accent transition">+91 98765 43210</a>
                </div>
                <div className="flex items-center gap-2 text-gray-400">
                  <FiMail className="text-accent flex-shrink-0" />
                  <a href="mailto:support@robo-shop.in" className="hover:text-accent transition">support@robo-shop.in</a>
                </div>
              </div>

              {/* Social Links */}
              <div className="flex items-center gap-2">
                {socialLinks.map(({ icon: Icon, href, color }, i) => (
                  <a
                    key={i}
                    href={href}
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
                {footerLinks.categories.map(link => (
                  <li key={link.label}>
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
                {footerLinks.usefulLinks.map(link => (
                  <li key={link.label}>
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
                {footerLinks.customerService.map(link => (
                  <li key={link.label}>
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
                  href="#"
                  className="flex items-center gap-3 bg-white/10 hover:bg-white/20 border border-white/20 rounded-xl px-4 py-3 transition-all group"
                >
                  <FaGooglePlay className="text-2xl text-green-400" />
                  <div>
                    <div className="text-xs text-gray-400">Get it on</div>
                    <div className="text-sm font-semibold text-white">Google Play</div>
                  </div>
                </a>
                <a
                  href="#"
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
              © 2026 <span className="text-accent font-semibold">Robo-Shop</span>. All rights reserved.
            </p>
            <div className="flex items-center gap-4 text-sm text-gray-500">
              <Link to="/privacy" className="hover:text-accent transition">Privacy</Link>
              <Link to="/terms" className="hover:text-accent transition">Terms</Link>
              <Link to="/sitemap" className="hover:text-accent transition">Sitemap</Link>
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
          India's premier online store for IoT components, microcontrollers, sensors, and robotics. Quality products delivered fast.
        </p>

        {/* Contact Info */}
        <div className="mobile-contact-section">
          <div className="mobile-contact-item">
            <FiMapPin className="text-accent flex-shrink-0 mt-0.5" />
            <a
              href="https://maps.app.goo.gl/5ggK61jueqPAkobG9"
              target="_blank"
              rel="noreferrer"
            >
              Plot 282/1998, 2nd Floor, Side of NH16,<br />
              Near Aradhya Medicine Store,<br />
              Patrapada, Bhubaneswar, Odisha 751019
            </a>
          </div>
          <div className="mobile-contact-item">
            <FiPhone className="text-accent flex-shrink-0" />
            <a href="tel:+919876543210">+91 98765 43210</a>
          </div>
          <div className="mobile-contact-item">
            <FiMail className="text-accent flex-shrink-0" />
            <a href="mailto:support@robo-shop.in">support@robo-shop.in</a>
          </div>
        </div>

        {/* Social Links */}
        <div className="mobile-social-section">
          {socialLinks.map(({ icon: Icon, href, color }, i) => (
            <a
              key={i}
              href={href}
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
