import { motion } from 'framer-motion';
import { FiMail, FiPhone, FiMapPin, FiClock, FiSend } from 'react-icons/fi';
import { MdElectricBolt } from 'react-icons/md';
import { useState, useEffect } from 'react';
import api from '../lib/api';

export default function Contact() {
  const [heroTag, setHeroTag] = useState('📦 BULK ORDER INQUIRY');
  const [heroTitle, setHeroTitle] = useState('Bulk Order | Request Quotation');
  const [heroDescription, setHeroDescription] = useState('Looking to place a bulk order for your school, college, lab, or business? Fill out this form and get the best discounted wholesale prices with GST invoices.');

  const [phone, setPhone] = useState('+91 98765 43210');
  const [phoneSub, setPhoneSub] = useState('Mon–Sat, 9AM – 6PM IST');
  const [email, setEmail] = useState('support@robo-shop.in');
  const [emailSub, setEmailSub] = useState('We reply within 24 hours');
  const [address, setAddress] = useState('Plot 282/1998, 2nd Floor, NH16');
  const [addressSub, setAddressSub] = useState('Patrapada, Bhubaneswar, Odisha 751019');
  const [businessHours, setBusinessHours] = useState('Mon – Sat: 9AM – 6PM');
  const [businessHoursSub, setBusinessHoursSub] = useState('Sunday: Closed');
  const [mapEmbedUrl, setMapEmbedUrl] = useState('https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3742.8!2d85.7602!3d20.2456!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x0%3A0x0!2zMjDCsDE0JzQ0LjIiTiA4NcKwNDUnMzYuNyJF!5e0!3m2!1sen!2sin!4v1234567890');
  const [mapLink, setMapLink] = useState('https://maps.app.goo.gl/5ggK61jueqPAkobG9');
  const [quickHelp, setQuickHelp] = useState([
    { question: 'How to track my order?', answer: 'You can track your order by visiting the "My Orders" section in your Profile page or clicking the "Track Order" link in the footer.' },
    { question: 'What is the return policy?', answer: 'We offer a 10-day return policy for unused products in their original packaging. Visit the "Returns & Refunds" section to initiate a return.' },
    { question: 'Do you offer bulk discounts?', answer: 'Yes, we offer bulk pricing for educational institutions and businesses. Please reach out to us via the contact form or email us with your requirements.' },
    { question: 'How to check product compatibility?', answer: 'Detailed datasheets, wiring diagrams, and sample codes are available on each product description page. If you need assistance, please contact our support team.' }
  ]);
  const [activeFaqIndex, setActiveFaqIndex] = useState(null);

  const [loadingConfig, setLoadingConfig] = useState(true);
  const [form, setForm] = useState({ name: '', email: '', phone: '', subject: '', message: '' });
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const fetchContactData = async () => {
      setLoadingConfig(true);
      try {
        const { data } = await api.get('/content/contact');
        const info = data.data || {};
        if (info.heroTag) setHeroTag(info.heroTag);
        if (info.heroTitle) setHeroTitle(info.heroTitle);
        if (info.heroDescription) setHeroDescription(info.heroDescription);
        if (info.phone) setPhone(info.phone);
        if (info.phoneSubtitle) setPhoneSub(info.phoneSubtitle);
        if (info.email) setEmail(info.email);
        if (info.emailSubtitle) setEmailSub(info.emailSubtitle);
        if (info.address) setAddress(info.address);
        if (info.addressSubtitle) setAddressSub(info.addressSubtitle);
        if (info.businessHours) setBusinessHours(info.businessHours);
        if (info.businessHoursSubtitle) setBusinessHoursSub(info.businessHoursSubtitle);
        if (info.mapEmbedUrl) {
          let cleanedUrl = info.mapEmbedUrl;
          if (cleanedUrl.includes('<iframe')) {
            const match = cleanedUrl.match(/src=["']([^"']+)["']/);
            if (match && match[1]) {
              cleanedUrl = match[1];
            }
          }
          setMapEmbedUrl(cleanedUrl);
        }
        if (info.mapLink) setMapLink(info.mapLink);
        if (info.quickHelp) setQuickHelp(info.quickHelp);
      } catch (err) {
        console.error('Failed to load Contact configuration data:', err);
      } finally {
        setLoadingConfig(false);
      }
    };
    fetchContactData();
  }, []);

  const infoCards = [
    {
      icon: FiPhone,
      label: 'Phone',
      value: phone,
      sub: phoneSub,
      href: `tel:${phone.replace(/\s+/g, '')}`,
      color: 'from-blue-500 to-blue-700',
    },
    {
      icon: FiMail,
      label: 'Email',
      value: email,
      sub: emailSub,
      href: `mailto:${email}`,
      color: 'from-cyan-500 to-blue-600',
    },
    {
      icon: FiMapPin,
      label: 'Address',
      value: address,
      sub: addressSub,
      href: 'https://maps.app.goo.gl/5ggK61jueqPAkobG9',
      color: 'from-indigo-500 to-purple-600',
    },
    {
      icon: FiClock,
      label: 'Business Hours',
      value: businessHours,
      sub: businessHoursSub,
      href: null,
      color: 'from-teal-500 to-cyan-600',
    },
  ];

  const update = (f, v) => setForm(p => ({ ...p, [f]: v }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name || !form.email || !form.phone || !form.subject || !form.message) {
      return alert('Please fill in all fields.');
    }
    setLoading(true);
    try {
      const payload = {
        name: form.name,
        email: form.email,
        phone: form.phone,
        subject: `[BULK ORDER] ${form.subject}`,
        message: `Mobile Number: ${form.phone}\n\n${form.message}`
      };
      await api.post('/contact', payload);
      setSent(true);
      setForm({ name: '', email: '', phone: '', subject: '', message: '' });
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to submit bulk order request. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  if (loadingConfig) {
    return (
      <div className="min-h-screen bg-gray-50 animate-pulse">
        {/* Hero Banner Skeleton */}
        <div className="bg-gradient-to-r from-gray-200 to-gray-300 py-4 sm:py-5 px-4">
          <div className="max-w-4xl mx-auto space-y-4">
            <div className="h-4 bg-gray-300 rounded w-28" />
            <div className="h-8 bg-gray-300 rounded w-3/4" />
            <div className="h-4 bg-gray-300 rounded w-5/6" />
          </div>
        </div>

        {/* Info Cards Row Skeleton */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[1, 2, 3, 4].map(x => (
              <div key={x} className="bg-white rounded-3xl p-6 shadow-sm border border-gray-105 h-32 flex gap-4 items-center">
                <div className="w-12 h-12 bg-gray-200 rounded-full shrink-0" />
                <div className="space-y-2 flex-grow">
                  <div className="h-4 bg-gray-200 rounded w-1/3" />
                  <div className="h-4 bg-gray-200 rounded w-full" />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Form and Map Skeleton */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-7 bg-white rounded-3xl p-6 shadow-sm border border-gray-100 h-[480px]" />
            <div className="lg:col-span-5 space-y-6">
              <div className="bg-white rounded-3xl p-6 shadow-sm border border-gray-100 h-64" />
              <div className="bg-white rounded-3xl p-6 shadow-sm border border-gray-100 h-44" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* ── HERO BANNER ── */}
      <div className="relative overflow-hidden bg-gradient-to-r from-primary-700 via-primary-600 to-cyan-600 text-white py-4 sm:py-5 px-4">
        {/* Decorative elements */}
        <div className="absolute top-0 right-0 w-80 h-80 bg-white/10 rounded-full translate-x-1/3 -translate-y-1/3 blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-60 h-60 bg-black/10 rounded-full -translate-x-1/3 translate-y-1/3 blur-2xl pointer-events-none" />
        
        <div className="container-custom relative z-10">
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="space-y-3.5 max-w-2xl text-left"
          >
            <span className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-widest px-3 py-1 rounded-full bg-white/20 backdrop-blur-sm border border-white/10">
              {heroTag}
            </span>
            <h1 className="font-display font-black text-3xl sm:text-4xl leading-tight">
              {heroTitle}
            </h1>
            <p className="text-white/85 text-sm leading-relaxed font-medium font-sans">
              {heroDescription}
            </p>
          </motion.div>
        </div>
      </div>

      <div className="container-custom py-6 sm:py-8">
        {/* Contact Info Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-12">
          {infoCards.map(({ icon: Icon, label, value, sub, href, color }, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.08 }}
              whileHover={{ y: -4 }}
              className="bg-white rounded-2xl shadow-card p-5 hover:shadow-card-hover transition-all text-center"
            >
              <div className={`w-12 h-12 bg-gradient-to-br ${color} rounded-xl flex items-center justify-center mx-auto mb-3 text-white`}>
                <Icon className="text-xl" />
              </div>
              <div className="font-semibold text-xs text-gray-400 uppercase tracking-wide mb-1">{label}</div>
              {href ? (
                <a href={href} className="font-bold text-gray-800 text-sm hover:text-primary-600 transition block mb-0.5">
                  {value}
                </a>
              ) : (
                <div className="font-bold text-gray-800 text-sm mb-0.5">{value}</div>
              )}
              <div className="text-xs text-gray-400">{sub}</div>
            </motion.div>
          ))}
        </div>

        {/* Form + Map */}
        <div className="grid lg:grid-cols-2 gap-8">
          {/* Contact Form */}
          <motion.div
            initial={{ opacity: 0, x: -30 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            className="bg-white rounded-2xl shadow-card p-8"
          >
            <h2 className="font-display font-bold text-2xl text-secondary mb-1">Bulk Order Form</h2>
            <p className="text-gray-500 text-sm mb-6">Looking to place a bulk order? Fill out this form and get the best discounted wholesale prices with GST invoices.</p>

            {sent ? (
              <motion.div
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                className="text-center py-10"
              >
                <div className="text-5xl mb-4">✅</div>
                <h3 className="font-display font-bold text-xl text-gray-800 mb-2">Request Submitted!</h3>
                <p className="text-gray-500 text-sm">Thank you for reaching out. We will send the bulk quotation to <strong>{form.email}</strong> shortly.</p>
                <button
                  onClick={() => { setSent(false); setForm({ name: '', email: '', phone: '', subject: '', message: '' }); }}
                  className="mt-4 btn-outline text-sm"
                >
                  Send Another
                </button>
              </motion.div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid sm:grid-cols-3 gap-4">
                  <div>
                    <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide block mb-1.5">Your Name</label>
                    <input
                      type="text"
                      id="contact-name"
                      value={form.name}
                      onChange={e => update('name', e.target.value)}
                      placeholder="Arjun Sharma"
                      required
                      className="input-field text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide block mb-1.5">Email Address</label>
                    <input
                      type="email"
                      id="contact-email"
                      value={form.email}
                      onChange={e => update('email', e.target.value)}
                      placeholder="you@example.com"
                      required
                      className="input-field text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide block mb-1.5">Mobile Number</label>
                    <input
                      type="tel"
                      id="contact-phone"
                      value={form.phone || ''}
                      onChange={e => update('phone', e.target.value)}
                      placeholder="+91 98765 43210"
                      required
                      className="input-field text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide block mb-1.5">Subject / Requirement</label>
                  <input
                    type="text"
                    id="contact-subject"
                    value={form.subject}
                    onChange={e => update('subject', e.target.value)}
                    placeholder="Quotation request for ESP32, Arduino boards..."
                    required
                    className="input-field text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide block mb-1.5">Message / Product List & Quantities</label>
                  <textarea
                    id="contact-message"
                    value={form.message}
                    onChange={e => update('message', e.target.value)}
                    placeholder="Please specify components needed and their quantities..."
                    required
                    rows={5}
                    className="input-field text-sm resize-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="btn-primary w-full flex items-center justify-center gap-2 py-3"
                >
                  {loading ? (
                    <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  ) : (
                    <><FiSend /> Send Message</>
                  )}
                </button>
              </form>
            )}
          </motion.div>

          {/* Map / Info */}
          <motion.div
            initial={{ opacity: 0, x: 30 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            className="flex flex-col gap-5"
          >
            {/* Google Maps Embed */}
            <div className="flex-1 bg-white rounded-2xl shadow-card overflow-hidden min-h-64 relative">
              <iframe
                title="Robo-Shop Location"
                src={mapEmbedUrl}
                width="100%"
                height="100%"
                style={{ border: 0, minHeight: '260px' }}
                allowFullScreen
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
              <a
                href={mapLink}
                target="_blank"
                rel="noreferrer"
                className="absolute bottom-3 right-3 btn-primary text-xs py-1.5 px-3 shadow-lg"
              >
                Open in Maps ↗
              </a>
            </div>

            {/* FAQ Quick links */}
            <div className="bg-white rounded-2xl shadow-card p-6">
              <h3 className="font-display font-bold text-gray-800 mb-4">Quick Help</h3>
              <div className="space-y-2">
                {quickHelp.map((item, i) => {
                  const isOpen = activeFaqIndex === i;
                  return (
                    <div key={i} className="border-b border-gray-50 last:border-0 py-2">
                      <button
                        type="button"
                        onClick={() => setActiveFaqIndex(isOpen ? null : i)}
                        className="w-full text-left text-sm font-semibold text-gray-600 hover:text-primary-600 flex items-center justify-between group transition-colors focus:outline-none"
                      >
                        <span>{item.question}</span>
                        <span className={`text-gray-400 group-hover:text-primary-600 transition-transform duration-200 ${isOpen ? 'rotate-90' : ''}`}>
                          →
                        </span>
                      </button>
                      {isOpen && (
                        <p className="mt-2 text-xs text-gray-500 leading-relaxed bg-gray-50/50 p-2.5 rounded-xl border border-gray-100">
                          {item.answer}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </div>
  );
}
