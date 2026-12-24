import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  FiShield,
  FiFileText,
  FiRefreshCw,
  FiXCircle,
  FiMail,
  FiPhone,
  FiMapPin,
  FiClock,
  FiChevronRight,
  FiCalendar,
} from 'react-icons/fi';
import api from '../../lib/api';

const POLICY_NAV = [
  { label: 'Terms and Conditions', path: '/terms-and-conditions', icon: FiFileText },
  { label: 'Privacy Policy', path: '/privacy-policy', icon: FiShield },
  { label: 'Refund Policy', path: '/refund-policy', icon: FiRefreshCw },
  { label: 'Cancellation Policy', path: '/cancellation-policy', icon: FiXCircle },
];

export const LAST_UPDATED_DATE = 'December 24, 2026';

export default function PolicyLayout({
  title,
  subtitle,
  badge = 'Store Compliance Policy',
  sections = [],
  children,
}) {
  const { pathname } = useLocation();
  const [contactInfo, setContactInfo] = useState({
    phone: '+91 9853583228',
    email: 'componentsdukan@gmail.com',
    address: '2nd Floor, Plot No 282/1998, Patrapada, Bhubaneswar, Odisha 751019',
    hours: 'Mon – Sat: 9AM – 6PM IST (Sunday: Closed)',
  });

  useEffect(() => {
    const previousTitle = document.title;
    document.title = `${title} | ComponentsDukan`;
    return () => {
      document.title = previousTitle || 'ComponentsDukan';
    };
  }, [title]);

  useEffect(() => {
    let active = true;
    const loadContact = async () => {
      try {
        const { data } = await api.get('/content/contact');
        const info = data?.data || {};
        if (!active) return;
        const cleanEmail = String(info.email || '').trim();
        setContactInfo((prev) => {
          const normalizedEmail = ['info@robogenesis.in', 'support@robogenesis.in', 'support@robo-shop.in'].includes(cleanEmail.toLowerCase())
            ? 'componentsdukan@gmail.com'
            : (cleanEmail || prev.email);
          return {
            phone: info.phone || prev.phone,
            email: normalizedEmail,
            address: [info.address, info.addressSubtitle].filter(Boolean).join(', ') || prev.address,
            hours: [info.businessHours, info.businessHoursSubtitle].filter(Boolean).join(' • ') || prev.hours,
          };
        });
      } catch {
        // Keep verified fallback contact details when API is unreachable
      }
    };
    loadContact();
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-800 pb-16">
      {/* Top Header Strip */}
      <div className="bg-white border-b border-gray-200">
        <div className="container-custom py-8 sm:py-10">
          {/* Breadcrumb */}
          <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs sm:text-sm text-gray-500 mb-4 flex-wrap">
            <Link to="/" className="hover:text-primary-600 transition-colors font-medium">
              Home
            </Link>
            <FiChevronRight className="text-gray-400 shrink-0" />
            <span className="text-gray-400">Policies</span>
            <FiChevronRight className="text-gray-400 shrink-0" />
            <span className="text-secondary font-semibold">{title}</span>
          </nav>

          <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
            <div className="max-w-3xl">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-primary-50 text-primary-700 border border-primary-100 mb-3">
                {badge}
              </span>
              <h1 className="font-display font-black text-2xl sm:text-3xl lg:text-4xl text-secondary tracking-tight">
                {title}
              </h1>
              {subtitle && (
                <p className="text-slate-600 text-sm sm:text-base mt-2.5 leading-relaxed">
                  {subtitle}
                </p>
              )}
            </div>

            <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-50 border border-gray-200 text-xs sm:text-sm text-slate-600 font-medium shrink-0 self-start md:self-auto">
              <FiCalendar className="text-primary-600 shrink-0" />
              <span>Last Updated: <strong className="text-secondary">{LAST_UPDATED_DATE}</strong></span>
            </div>
          </div>

          {/* Policy Quick Switcher */}
          <div className="mt-6 flex flex-wrap gap-2">
            {POLICY_NAV.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.path;
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all border ${
                    isActive
                      ? 'bg-primary-600 text-white border-primary-600 shadow-sm'
                      : 'bg-white text-slate-600 border-gray-200 hover:border-primary-300 hover:text-primary-700'
                  }`}
                >
                  <Icon className="text-sm shrink-0" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>
        </div>
      </div>

      {/* Main Content Layout */}
      <div className="container-custom pt-8 sm:pt-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Sidebar Table of Contents + Support Card */}
          <aside className="lg:col-span-4 xl:col-span-3 space-y-6 lg:sticky lg:top-24">
            {sections.length > 0 && (
              <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm">
                <h2 className="font-display font-bold text-sm uppercase tracking-wider text-secondary mb-3">
                  On This Page
                </h2>
                <ul className="space-y-1.5">
                  {sections.map((section, index) => (
                    <li key={section.id}>
                      <a
                        href={`#${section.id}`}
                        className="flex items-start gap-2 text-xs sm:text-sm text-slate-600 hover:text-primary-600 py-1 transition-colors"
                      >
                        <span className="text-primary-600 font-bold tabular-nums shrink-0">
                          {index + 1}.
                        </span>
                        <span className="leading-snug">{section.heading}</span>
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm">
              <h2 className="font-display font-bold text-sm uppercase tracking-wider text-secondary mb-3">
                Customer Support
              </h2>
              <p className="text-xs text-slate-500 leading-relaxed mb-4">
                Have questions about your order, payment, return, or policy terms? Reach our support desk directly:
              </p>
              <div className="space-y-3 text-xs text-slate-700">
                <div className="flex items-start gap-2.5">
                  <FiMail className="text-primary-600 shrink-0 mt-0.5 text-sm" />
                  <a
                    href={`mailto:${contactInfo.email}`}
                    className="font-semibold text-primary-700 hover:underline break-all"
                  >
                    {contactInfo.email}
                  </a>
                </div>
                <div className="flex items-start gap-2.5">
                  <FiPhone className="text-primary-600 shrink-0 mt-0.5 text-sm" />
                  <a
                    href={`tel:${contactInfo.phone.replace(/\s+/g, '')}`}
                    className="font-semibold text-slate-800 hover:text-primary-600"
                  >
                    {contactInfo.phone}
                  </a>
                </div>
                <div className="flex items-start gap-2.5">
                  <FiClock className="text-primary-600 shrink-0 mt-0.5 text-sm" />
                  <span>{contactInfo.hours}</span>
                </div>
                <div className="flex items-start gap-2.5">
                  <FiMapPin className="text-primary-600 shrink-0 mt-0.5 text-sm" />
                  <span className="leading-relaxed">{contactInfo.address}</span>
                </div>
              </div>
              <div className="mt-4 pt-4 border-t border-gray-100">
                <Link
                  to="/contact"
                  className="inline-flex items-center justify-center w-full px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-primary-600 text-white text-xs font-bold transition-colors"
                >
                  Open Support &amp; Contact Form
                </Link>
              </div>
            </div>
          </aside>

          {/* Policy Document Body */}
          <article className="lg:col-span-8 xl:col-span-9 bg-white rounded-2xl border border-gray-200 p-6 sm:p-8 lg:p-10 shadow-sm space-y-8">
            {children}

            {/* Verified Support Footer inside Document */}
            <section className="pt-6 border-t border-gray-200">
              <h2 className="font-display font-bold text-lg text-secondary mb-2">
                Contact Us for Policy Inquiries
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed mb-3">
                For clarifications regarding this policy or any order placed on{' '}
                <strong className="text-secondary">https://componentsdukan.com</strong>, please contact ComponentsDukan Customer Support:
              </p>
              <div className="bg-slate-50 rounded-xl border border-gray-200 p-4 text-sm text-slate-700 space-y-1.5">
                <p><strong>Storefront:</strong> ComponentsDukan (https://componentsdukan.com)</p>
                <p>
                  <strong>Email:</strong>{' '}
                  <a href={`mailto:${contactInfo.email}`} className="text-primary-600 hover:underline font-medium">
                    {contactInfo.email}
                  </a>
                </p>
                <p>
                  <strong>Phone:</strong>{' '}
                  <a href={`tel:${contactInfo.phone.replace(/\s+/g, '')}`} className="text-primary-600 hover:underline font-medium">
                    {contactInfo.phone}
                  </a>
                </p>
                <p><strong>Support Hours:</strong> {contactInfo.hours}</p>
                <p><strong>Address:</strong> {contactInfo.address}</p>
              </div>
            </section>
          </article>
        </div>
      </div>
    </div>
  );
}
