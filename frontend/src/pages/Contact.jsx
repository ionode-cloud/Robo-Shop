import { motion } from 'framer-motion';
import { FiMail, FiPhone, FiMapPin, FiClock, FiSend } from 'react-icons/fi';
import { MdElectricBolt } from 'react-icons/md';
import { useState } from 'react';
import api from '../lib/api';

const contactInfo = [
  {
    icon: FiPhone,
    label: 'Phone',
    value: '+91 98765 43210',
    sub: 'Mon–Sat, 9AM – 6PM IST',
    href: 'tel:+919876543210',
    color: 'from-blue-500 to-blue-700',
  },
  {
    icon: FiMail,
    label: 'Email',
    value: 'support@robo-shop.in',
    sub: 'We reply within 24 hours',
    href: 'mailto:support@robo-shop.in',
    color: 'from-cyan-500 to-blue-600',
  },
  {
    icon: FiMapPin,
    label: 'Address',
    value: 'Plot 282/1998, 2nd Floor, NH16',
    sub: 'Patrapada, Bhubaneswar, Odisha 751019',
    href: 'https://maps.app.goo.gl/5ggK61jueqPAkobG9',
    color: 'from-indigo-500 to-purple-600',
  },
  {
    icon: FiClock,
    label: 'Business Hours',
    value: 'Mon – Sat: 9AM – 6PM',
    sub: 'Sunday: Closed',
    href: null,
    color: 'from-teal-500 to-cyan-600',
  },
];

export default function Contact() {
  const [form, setForm] = useState({ name: '', email: '', subject: '', message: '' });
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);

  const update = (f, v) => setForm(p => ({ ...p, [f]: v }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name || !form.email || !form.subject || !form.message) {
      return alert('Please fill in all fields.');
    }
    setLoading(true);
    try {
      await api.post('/contact', form);
      setSent(true);
      setForm({ name: '', email: '', subject: '', message: '' });
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to send message. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* ── HERO BANNER ── */}
      <div className="relative overflow-hidden bg-gradient-to-r from-primary-700 via-primary-600 to-cyan-600 text-white py-12 sm:py-16 px-4">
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
              📞 GET IN TOUCH
            </span>
            <h1 className="font-display font-black text-3xl sm:text-4xl leading-tight">
              Contact Us <span className="text-white/80 font-normal">| Support Desk</span>
            </h1>
            <p className="text-white/85 text-sm leading-relaxed font-medium font-sans">
              Have questions about product details, bulk orders, or order status? Send us a message and our technical support team will reach back within 24 hours.
            </p>
          </motion.div>
        </div>
      </div>

      <div className="container-custom py-14">
        {/* Contact Info Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-12">
          {contactInfo.map(({ icon: Icon, label, value, sub, href, color }, i) => (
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
            <h2 className="font-display font-bold text-2xl text-secondary mb-1">Send a Message</h2>
            <p className="text-gray-500 text-sm mb-6">Fill out the form and our team will get back to you within 24 hours.</p>

            {sent ? (
              <motion.div
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                className="text-center py-10"
              >
                <div className="text-5xl mb-4">✅</div>
                <h3 className="font-display font-bold text-xl text-gray-800 mb-2">Message Sent!</h3>
                <p className="text-gray-500 text-sm">Thank you for reaching out. We'll reply to <strong>{form.email}</strong> shortly.</p>
                <button
                  onClick={() => { setSent(false); setForm({ name: '', email: '', subject: '', message: '' }); }}
                  className="mt-4 btn-outline text-sm"
                >
                  Send Another
                </button>
              </motion.div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid sm:grid-cols-2 gap-4">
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
                </div>
                <div>
                  <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide block mb-1.5">Subject</label>
                  <input
                    type="text"
                    id="contact-subject"
                    value={form.subject}
                    onChange={e => update('subject', e.target.value)}
                    placeholder="Order inquiry, product question..."
                    required
                    className="input-field text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide block mb-1.5">Message</label>
                  <textarea
                    id="contact-message"
                    value={form.message}
                    onChange={e => update('message', e.target.value)}
                    placeholder="Tell us how we can help you..."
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
                src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3742.8!2d85.7602!3d20.2456!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x0%3A0x0!2zMjDCsDE0JzQ0LjIiTiA4NcKwNDUnMzYuNyJF!5e0!3m2!1sen!2sin!4v1234567890"
                width="100%"
                height="100%"
                style={{ border: 0, minHeight: '260px' }}
                allowFullScreen
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
              <a
                href="https://maps.app.goo.gl/5ggK61jueqPAkobG9"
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
                {[
                  'How to track my order?',
                  'What is the return policy?',
                  'Do you offer bulk discounts?',
                  'How to check product compatibility?',
                ].map((q, i) => (
                  <button
                    key={i}
                    className="w-full text-left text-sm text-gray-600 hover:text-primary-600 py-2 border-b border-gray-50 last:border-0 flex items-center justify-between group transition-colors"
                  >
                    <span>{q}</span>
                    <span className="text-gray-300 group-hover:text-primary-600 transition-colors">→</span>
                  </button>
                ))}
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </div>
  );
}
