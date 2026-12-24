const SiteContent = require('../models/SiteContent');
const { emitUpdate } = require('../config/socket');
const { sendServerError } = require('../utils/securityHelpers');

// Default page configurations
const DEFAULT_CONTENT = {
  home: {
    heroTag: '142 MAKERS CHECKED OUT IN THE LAST HOUR',
    heroTitle: 'Everything your next build needs.',
    heroDescription: 'Genuine ESP32, Arduino, sensors and robotics kits — sorted, bench-tested, and shipped within 24 hours from Bhubaneswar.',
    searchPlaceholder: "Try 'servo motor' or 'OLED'...",
    featurePill1: '50,000+ makers served',
    featurePill2: '1-yr replacement warranty',
    featurePill3: 'COD available',
    dealOfDay: {
      badge: '⚡ DEAL OF THE DAY',
      name: 'MPU6050 6-axis IMU Sensor',
      price: 99,
      oldPrice: 179,
      discount: '45% OFF',
      image: '/favicon.svg',
      buttonText: 'ADD DEAL TO CART',
      buttonLink: '/products'
    },
    autoplaySpeed: 5000,
    promoCards: [
      {
        title: 'Wireless Modules',
        subtitle: 'WiFi & Bluetooth',
        discount: 'Up to 35% OFF',
        bg: 'from-blue-600 to-cyan-500',
        icon: '📶',
        link: '/products?category=Modules',
      },
      {
        title: 'Sensors Collection',
        subtitle: 'Smart Sensing',
        discount: 'Starting ₹59',
        bg: 'from-indigo-600 to-blue-500',
        icon: '📡',
        link: '/products?category=Sensors',
      },
      {
        title: 'Robotics Kits',
        subtitle: 'Learn & Build',
        discount: 'Kits from ₹1999',
        bg: 'from-cyan-600 to-teal-500',
        icon: '🤖',
        link: '/products?category=Robotics',
      }
    ],
    slides: [
      {
        id: 1,
        tag: 'Mega Sale',
        title: 'ESP32',
        subtitle: 'Development Kits',
        description: 'Build Smart IoT Projects with the latest ESP32 boards. Up to 40% OFF this week only!',
        cta: 'Shop Now',
        ctaLink: '/products?category=ESP32',
        badge: '40% OFF',
        bg: 'from-[#0F172A] via-[#1e3a8a] to-[#2563eb]',
        image: '/images/hero-esp32.png',
        accentColor: '#06B6D4',
      },
      {
        id: 2,
        tag: 'New Collection',
        title: 'Arduino',
        subtitle: 'Boards & Shields',
        description: 'Perfect for Makers & Students. Complete Arduino collection from beginner to pro kits.',
        cta: 'Explore',
        ctaLink: '/products?category=Arduino',
        badge: 'NEW',
        bg: 'from-[#0F172A] via-[#1a1a5e] to-[#2563eb]',
        image: '/images/hero-arduino.png',
        accentColor: '#22d3ee',
      },
      {
        id: 3,
        tag: 'Best Seller',
        title: 'Robotics',
        subtitle: 'Starter Kits',
        description: 'Learn & Build Faster with our complete robotics kits. Everything you need in one box!',
        cta: 'Buy Now',
        ctaLink: '/products?category=Robotics',
        badge: '33% OFF',
        bg: 'from-[#0c1445] via-[#0F172A] to-[#1e3a8a]',
        image: '/images/hero-robotics.png',
        accentColor: '#a78bfa',
      }
    ],
    megaSale: {
      tag: 'Limited Time Offer',
      title: 'ComponentsDukan Mega Sale',
      description: 'Get huge discounts on IoT Components, Microcontrollers & Robotics Kits!',
      startDate: '2026-07-06T00:00:00',
      endDate: '2026-12-31T23:59:59',
      ctaText: 'Shop Now — Save Big!',
      ctaLink: '/products'
    },
    brands: [
      { name: 'Arduino', icon: '♾️', color: 'from-teal-500 to-cyan-600', desc: 'Microcontrollers & Shields', items: 24 },
      { name: 'Espressif', icon: '🔲', color: 'from-blue-500 to-indigo-600', desc: 'ESP32 & ESP8266 Chips', items: 15 },
      { name: 'Adafruit', icon: '🌸', color: 'from-pink-500 to-rose-600', desc: 'Sensors & Breakouts', items: 18 },
      { name: 'SparkFun', icon: '🔥', color: 'from-red-500 to-orange-600', desc: 'Prototyping boards', items: 12 },
      { name: 'Generic', icon: '⚙️', color: 'from-gray-500 to-gray-700', desc: 'Essential IoT spares', items: 42 }
    ]
  },
  about: {
    heroTag: '⚡ OUR MISSION & STORY',
    heroTitle: 'About Us | The Maker Story',
    heroDescription: "India's most trusted destination for authentic IoT components, microcontrollers, and robotics hardware designed for students, researchers, and professional developers.",
    storyText: 'ComponentsDukan was born out of frustration. As hobbyist makers ourselves, we struggled to find quality IoT components at fair prices in India. Long import waits, questionable quality, and high costs were the norm.\n\nIn 2020, we decided to solve this problem. We established direct partnerships with leading manufacturers like Arduino, Raspberry Pi Foundation, Espressif, and Seeed Studio to bring authentic products directly to Indian makers.',
    quoteText: '"Empowering every Indian maker with the tools to build the future."',
    quoteAuthor: 'Aryan Sharma, Founder',
    stats: [
      { label: 'Happy Customers', value: '10,000+' },
      { label: 'Products Listed', value: '500+' },
      { label: 'Brands Partnered', value: '50+' },
      { label: 'Satisfaction Rate', value: '99%' }
    ],
    team: [
      { name: 'Aryan Sharma', role: 'Founder & CEO', image: '', emoji: '👨‍💼', desc: 'IoT enthusiast with 10+ years in electronics.' },
      { name: 'Priya Nair', role: 'CTO', image: '', emoji: '👩‍💻', desc: 'Embedded systems expert and open-source advocate.' },
      { name: 'Ravi Kumar', role: 'Head of Operations', image: '', emoji: '👨‍🔧', desc: 'Supply chain & logistics specialist.' },
      { name: 'Ananya Patel', role: 'Product Manager', image: '', emoji: '👩‍📊', desc: 'Bringing the best products to makers.' }
    ],
    values: [
      { title: 'Our Vision', text: 'To be the most trusted IoT components marketplace in South Asia, enabling a generation of innovative makers and entrepreneurs.', color: 'from-blue-500 to-blue-700' },
      { title: 'Our Mission', text: 'To provide authentic, affordable, and accessible electronics components with expert support and lightning-fast delivery across India.', color: 'from-cyan-500 to-blue-600' },
      { title: 'Our Values', text: 'Quality, authenticity, community, and innovation. We believe in building long-term relationships with our customers and the maker ecosystem.', color: 'from-indigo-500 to-purple-600' }
    ]
  },
  contact: {
    heroTag: '📞 GET IN TOUCH',
    heroTitle: 'Contact Us | Support Desk',
    heroDescription: 'Have questions about product details, bulk orders, or order status? Send us a message and our technical support team will reach back within 24 hours.',
    phone: '+91 9853583228',
    phoneSubtitle: 'Mon–Sat, 9AM – 6PM IST',
    email: 'componentsdukan@gmail.com',
    emailSubtitle: 'We reply within 24 hours',
    address: '2nd Floor, Plot No 282/1998, Patrapada',
    addressSubtitle: 'Bhubaneswar, Patrapada, Odisha 751019',
    businessHours: 'Mon – Sat: 9AM – 6PM',
    businessHoursSubtitle: 'Sunday: Closed',
    mapEmbedUrl: 'https://maps.google.com/maps?q=20.2440906,85.7721662&t=&z=17&ie=UTF8&iwloc=&output=embed',
    mapLink: 'https://maps.app.goo.gl/XM3NkHp4cVz8piL27',
    quickHelp: [
      { question: 'How to track my order?', answer: 'You can track your order by visiting the "My Orders" section in your Profile page or clicking the "Track Order" link in the footer.' },
      { question: 'What is the return policy?', answer: 'We offer a 10-day return policy for unused products in their original packaging. Visit the "Returns & Refunds" section to initiate a return.' },
      { question: 'Do you offer bulk discounts?', answer: 'Yes, we offer bulk pricing for educational institutions and businesses. Please reach out to us via the contact form or email us with your requirements.' },
      { question: 'How to check product compatibility?', answer: 'Detailed datasheets, wiring diagrams, and sample codes are available on each product description page. If you need assistance, please contact our support team.' }
    ]
  },
  header: {
    announcement: '⚡ Welcome to ComponentsDukan! Free shipping on orders above ₹999 • COD available • 1-year replacement warranty',
    marqueeSpeed: 25,
    email: 'componentsdukan@gmail.com',
    phone: '+91 98765 43210'
  },
  footer: {
    copyright: '© 2026 ComponentsDukan. All Rights Reserved.',
    description: "India's premier online store for IoT components, microcontrollers, sensors, and robotics. Quality products delivered fast.",
    address: 'Plot 282/1998, 2nd Floor, Side of NH16, Near Aradhya Medicine Store, Patrapada, Bhubaneswar, Odisha 751019',
    phone: '+91 98765 43210',
    email: 'componentsdukan@gmail.com',
    facebook: 'https://facebook.com',
    twitter: 'https://twitter.com',
    instagram: 'https://instagram.com',
    youtube: 'https://youtube.com',
    linkedin: 'https://linkedin.com',
    playstore: 'https://play.google.com',
    appstore: 'https://apple.com',
    newsletterTitle: 'Subscribe to Our Newsletter',
    newsletterSubtitle: 'Get the latest IoT project ideas, deals & tutorials in your inbox.',
    categoriesLinks: [
      { label: 'ESP32', path: '/products?category=ESP32' },
      { label: 'Arduino', path: '/products?category=Arduino' },
      { label: 'Sensors', path: '/products?category=Sensors' },
      { label: 'Motors', path: '/products?category=Motors' },
      { label: 'Displays', path: '/products?category=Displays' }
    ],
    usefulLinks: [
      { label: 'Home', path: '/' },
      { label: 'About Us', path: '/about' },
      { label: 'Products', path: '/products' },
      { label: 'Contact', path: '/contact' },
      { label: 'Blog', path: '/#blog' }
    ],
    customerServiceLinks: [
      { label: 'Terms and Conditions', path: '/terms-and-conditions' },
      { label: 'Privacy Policy', path: '/privacy-policy' },
      { label: 'Refund Policy', path: '/refund-policy' },
      { label: 'Cancellation Policy', path: '/cancellation-policy' }
    ],
    bottomLinks: [
      { label: 'Terms and Conditions', path: '/terms-and-conditions' },
      { label: 'Privacy Policy', path: '/privacy-policy' },
      { label: 'Refund Policy', path: '/refund-policy' },
      { label: 'Cancellation Policy', path: '/cancellation-policy' }
    ]
  }
};

// Allowed site content keys
const ALLOWED_CONTENT_KEYS = ['home', 'about', 'contact', 'header', 'footer'];
const LEGACY_SUPPORT_EMAILS = new Set([
  'info@robogenesis.in',
  'support@robogenesis.in',
  'support@robo-shop.in',
]);
const normalizeFooterPolicyLinks = (links) => {
  if (!Array.isArray(links)) return links;
  return links.map((item) => {
    if (!item || typeof item !== 'object') return item;
    const rawPath = String(item.path || '').trim();
    const isLegacyTermsPath = rawPath === '/terms-of-service' || rawPath === '/terms';
    const nextPath = isLegacyTermsPath ? '/terms-and-conditions' : item.path;
    const nextLabel =
      (isLegacyTermsPath || rawPath === '/terms-and-conditions') &&
      String(item.label || '').trim().toLowerCase() === 'terms of service'
        ? 'Terms and Conditions'
        : item.label;
    return { ...item, label: nextLabel, path: nextPath };
  });
};

const normalizeSiteContentData = (data) => {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return data;
  const next = { ...data };
  if (typeof next.email === 'string' && LEGACY_SUPPORT_EMAILS.has(next.email.trim().toLowerCase())) {
    next.email = 'componentsdukan@gmail.com';
  }
  if (Array.isArray(next.customerServiceLinks)) {
    next.customerServiceLinks = normalizeFooterPolicyLinks(next.customerServiceLinks);
  }
  if (Array.isArray(next.bottomLinks)) {
    next.bottomLinks = normalizeFooterPolicyLinks(next.bottomLinks);
  }
  return next;
};

// Retrieve content configurations (Public or Admin)
exports.getContentByKey = async (req, res) => {
  try {
    const key = String(req.params.key || '').trim().toLowerCase();
    if (!ALLOWED_CONTENT_KEYS.includes(key)) {
      return res.status(400).json({ success: false, message: 'Invalid content section key' });
    }
    let content = await SiteContent.findOne({ key });
    
    // If not found, return default
    if (!content) {
      const defaultData = DEFAULT_CONTENT[key] || {};
      return res.json({ success: true, key, data: normalizeSiteContentData(defaultData) });
    }
    
    res.json({ success: true, key, data: normalizeSiteContentData(content.data) });
  } catch (err) {
    return sendServerError(res, err, 'Site content operation failed');
  }
};

// Save content configurations (Admin Only)
exports.updateContentByKey = async (req, res) => {
  try {
    const key = String(req.params.key || '').trim().toLowerCase();
    if (!ALLOWED_CONTENT_KEYS.includes(key)) {
      return res.status(400).json({ success: false, message: 'Invalid content section key' });
    }
    const { data } = req.body;
    
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      return res.status(400).json({ success: false, message: 'Valid data object is required' });
    }

    let content = await SiteContent.findOne({ key });
    if (!content) {
      content = await SiteContent.create({ key, data });
    } else {
      content.data = data;
      // Mark as modified if it's mixed schema
      content.markModified('data');
      await content.save();
    }

    emitUpdate('site_content_update', { key, action: 'update' });
    res.json({ success: true, message: `${key.toUpperCase()} configuration saved successfully!`, data: content.data });
  } catch (err) {
    return sendServerError(res, err, 'Site content operation failed');
  }
};
