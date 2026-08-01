import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { FiTarget, FiEye, FiHeart, FiUsers, FiAward, FiPackage } from 'react-icons/fi';
import { MdElectricBolt } from 'react-icons/md';
import api, { getMediaUrl } from '../lib/api';

const iconMap = [FiUsers, FiPackage, FiAward, FiHeart];
const valueIconsMap = [FiEye, FiTarget, FiHeart];

export default function About() {
  const [heroTag, setHeroTag] = useState('⚡ OUR MISSION & STORY');
  const [heroTitle, setHeroTitle] = useState('About Us | The Maker Story');
  const [heroDescription, setHeroDescription] = useState("India's most trusted destination for authentic IoT components, microcontrollers, and robotics hardware designed for students, researchers, and professional developers.");
  const [storyText, setStoryText] = useState('Robo-Shop was born out of frustration. As hobbyist makers ourselves, we struggled to find quality IoT components at fair prices in India. Long import waits, questionable quality, and high costs were the norm.\n\nIn 2020, we decided to solve this problem. We established direct partnerships with leading manufacturers like Arduino, Raspberry Pi Foundation, Espressif, and Seeed Studio to bring authentic products directly to Indian makers.');
  const [quoteText, setQuoteText] = useState('"Empowering every Indian maker with the tools to build the future."');
  const [quoteAuthor, setQuoteAuthor] = useState('Aryan Sharma, Founder');
  const [stats, setStats] = useState([
    { value: '10,000+', label: 'Happy Customers' },
    { value: '500+', label: 'Products Listed' },
    { value: '50+', label: 'Brands' },
    { value: '99%', label: 'Satisfaction Rate' },
  ]);
  const [team, setTeam] = useState([
    { name: 'Aryan Sharma', role: 'Founder & CEO', image: '', emoji: '👨‍💼', desc: 'IoT enthusiast with 10+ years in electronics.' },
    { name: 'Priya Nair', role: 'CTO', image: '', emoji: '👩‍💻', desc: 'Embedded systems expert and open-source advocate.' },
    { name: 'Ravi Kumar', role: 'Head of Operations', image: '', emoji: '👨‍🔧', desc: 'Supply chain & logistics specialist.' },
    { name: 'Ananya Patel', role: 'Product Manager', image: '', emoji: '👩‍📊', desc: 'Bringing the best products to makers.' },
  ]);
  const [values, setValues] = useState([
    { title: 'Our Vision', text: 'To be the most trusted IoT components marketplace in South Asia, enabling a generation of innovative makers and entrepreneurs.', color: 'from-blue-500 to-blue-700' },
    { title: 'Our Mission', text: 'To provide authentic, affordable, and accessible electronics components with expert support and lightning-fast delivery across India.', color: 'from-cyan-500 to-blue-600' },
    { title: 'Our Values', text: 'Quality, authenticity, community, and innovation. We believe in building long-term relationships with our customers and the maker ecosystem.', color: 'from-indigo-500 to-purple-600' }
  ]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchAboutData = async () => {
      setLoading(true);
      try {
        const { data } = await api.get('/content/about');
        const info = data.data || {};
        if (info.heroTag) setHeroTag(info.heroTag);
        if (info.heroTitle) setHeroTitle(info.heroTitle);
        if (info.heroDescription) setHeroDescription(info.heroDescription);
        if (info.storyText) setStoryText(info.storyText);
        if (info.quoteText) setQuoteText(info.quoteText);
        if (info.quoteAuthor) setQuoteAuthor(info.quoteAuthor);
        if (info.stats && info.stats.length > 0) setStats(info.stats);
        if (info.team && info.team.length > 0) setTeam(info.team);
        if (info.values && info.values.length > 0) setValues(info.values);
      } catch (err) {
        console.error('Failed to load About page data:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchAboutData();
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 animate-pulse">
        {/* Hero Banner Skeleton */}
        <div className="bg-gradient-to-r from-gray-200 to-gray-300 py-4 sm:py-5 px-4">
          <div className="max-w-4xl mx-auto space-y-4">
            <div className="h-4 bg-gray-300 rounded w-28 mx-auto" />
            <div className="h-8 bg-gray-300 rounded w-3/4 mx-auto" />
            <div className="h-4 bg-gray-300 rounded w-5/6 mx-auto" />
          </div>
        </div>

        {/* Vision/Mission/Values Cards Skeleton */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[1, 2, 3].map(x => (
              <div key={x} className="bg-white rounded-3xl p-6 shadow-sm border border-gray-105 h-44 space-y-3">
                <div className="w-10 h-10 bg-gray-200 rounded-full" />
                <div className="h-5 bg-gray-200 rounded w-1/3" />
                <div className="h-4 bg-gray-200 rounded w-full" />
              </div>
            ))}
          </div>
        </div>

        {/* Story Section Skeleton */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
            <div className="lg:col-span-7 space-y-4">
              <div className="h-6 bg-gray-200 rounded w-1/4" />
              <div className="h-4 bg-gray-200 rounded w-full" />
              <div className="h-4 bg-gray-200 rounded w-5/6" />
              <div className="h-4 bg-gray-200 rounded w-4/5" />
            </div>
            <div className="lg:col-span-5 bg-white rounded-3xl p-6 shadow-sm border border-gray-100 h-44 shrink-0" />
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
            className="space-y-3.5 max-w-2xl"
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
        {/* Stats */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="grid grid-cols-2 md:grid-cols-4 gap-5 mb-16"
        >
          {stats.map((stat, i) => {
            const Icon = iconMap[i] || FiUsers;
            return (
              <div key={i} className="bg-white rounded-2xl shadow-card p-6 text-center hover:shadow-card-hover transition-all">
                <div className="w-12 h-12 bg-primary-50 rounded-xl flex items-center justify-center mx-auto mb-3">
                  <Icon className="text-primary-600 text-xl" />
                </div>
                <div className="font-display font-black text-3xl text-primary-600">{stat.value}</div>
                <div className="text-gray-500 text-sm mt-1">{stat.label}</div>
              </div>
            );
          })}
        </motion.div>

        {/* Story */}
        <div className="grid lg:grid-cols-2 gap-12 items-center mb-16">
          <motion.div
            initial={{ opacity: 0, x: -30 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
          >
            <h2 className="section-title mb-6">Our Story</h2>
            {storyText.split('\n').filter(p => p.trim()).map((paragraph, idx) => (
              <p key={idx} className="text-gray-600 leading-relaxed mb-4">
                {paragraph}
              </p>
            ))}
          </motion.div>
          <motion.div
            initial={{ opacity: 0, x: 30 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            className="bg-gradient-to-br from-primary-600 to-accent rounded-2xl p-8 text-white"
          >
            <MdElectricBolt className="text-4xl mb-4" />
            <blockquote className="font-display font-bold text-2xl leading-snug mb-4">
              {quoteText}
            </blockquote>
            <p className="text-white/70">— {quoteAuthor}</p>
          </motion.div>
        </div>

        {/* Vision & Mission */}
        <div className="grid md:grid-cols-3 gap-6 mb-16">
          {values.map((item, i) => {
            const Icon = valueIconsMap[i] || FiHeart;
            return (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1 }}
                className="bg-white rounded-2xl shadow-card p-6 hover:shadow-card-hover transition-all group"
              >
                <div className={`w-12 h-12 bg-gradient-to-br ${item.color || 'from-blue-500 to-blue-700'} rounded-xl flex items-center justify-center mb-4 text-white group-hover:scale-110 transition-transform`}>
                  <Icon className="text-xl" />
                </div>
                <h3 className="font-display font-bold text-lg text-gray-800 mb-3">{item.title}</h3>
                <p className="text-gray-500 text-sm leading-relaxed">{item.text}</p>
              </motion.div>
            );
          })}
        </div>

        {/* Team */}
        <div>
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-10"
          >
            <h2 className="section-title inline-block mx-auto after:mx-auto">Meet Our Team</h2>
            <p className="text-gray-500 text-sm mt-3">Passionate makers building the future of IoT commerce</p>
          </motion.div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-5">
            {team.map((member, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, scale: 0.9 }}
                whileInView={{ opacity: 1, scale: 1 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1 }}
                className="bg-white rounded-2xl shadow-card p-6 text-center hover:shadow-card-hover transition-all group"
              >
                <div className="w-20 h-20 rounded-full bg-gray-50 border border-gray-100 overflow-hidden mx-auto mb-4 flex items-center justify-center shrink-0 shadow-sm group-hover:scale-105 transition-transform">
                  {member.image ? (
                    <img
                      src={getMediaUrl(member.image)}
                      alt={member.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="text-4xl">{member.emoji || '👤'}</span>
                  )}
                </div>
                <h3 className="font-display font-bold text-gray-800 mb-1">{member.name}</h3>
                <div className="text-primary-600 text-xs font-semibold mb-2 uppercase tracking-wide">{member.role}</div>
                <p className="text-gray-400 text-xs leading-relaxed">{member.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
