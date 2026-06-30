import { motion } from 'framer-motion';
import { FiTarget, FiEye, FiHeart, FiUsers, FiAward, FiPackage } from 'react-icons/fi';
import { MdElectricBolt } from 'react-icons/md';

const team = [
  { name: 'Aryan Sharma', role: 'Founder & CEO', emoji: '👨‍💼', desc: 'IoT enthusiast with 10+ years in electronics.' },
  { name: 'Priya Nair', role: 'CTO', emoji: '👩‍💻', desc: 'Embedded systems expert and open-source advocate.' },
  { name: 'Ravi Kumar', role: 'Head of Operations', emoji: '👨‍🔧', desc: 'Supply chain & logistics specialist.' },
  { name: 'Ananya Patel', role: 'Product Manager', emoji: '👩‍📊', desc: 'Bringing the best products to makers.' },
];

const stats = [
  { value: '10,000+', label: 'Happy Customers', icon: FiUsers },
  { value: '500+', label: 'Products Listed', icon: FiPackage },
  { value: '50+', label: 'Brands', icon: FiAward },
  { value: '99%', label: 'Satisfaction Rate', icon: FiHeart },
];

export default function About() {
  return (
    <div className="min-h-screen bg-gray-50">
      {/* Hero */}
      <div className="bg-gradient-to-r from-secondary via-blue-900 to-primary-600 py-20 text-white text-center relative overflow-hidden">
        <div className="absolute inset-0 opacity-10">
          <div className="absolute w-64 h-64 bg-accent rounded-full -top-10 -left-10 blur-3xl" />
          <div className="absolute w-64 h-64 bg-primary-300 rounded-full -bottom-10 -right-10 blur-3xl" />
        </div>
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          className="relative z-10 container-custom"
        >
          <div className="flex items-center justify-center gap-3 mb-4">
            <MdElectricBolt className="text-accent text-3xl" />
            <span className="font-display font-black text-4xl">About Robo-Shop</span>
          </div>
          <p className="text-white/70 max-w-xl mx-auto text-lg">
            India's most trusted destination for IoT components, microcontrollers, and robotics kits.
          </p>
        </motion.div>
      </div>

      <div className="container-custom py-16">
        {/* Stats */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="grid grid-cols-2 md:grid-cols-4 gap-5 mb-16"
        >
          {stats.map(({ value, label, icon: Icon }, i) => (
            <div key={i} className="bg-white rounded-2xl shadow-card p-6 text-center hover:shadow-card-hover transition-all">
              <div className="w-12 h-12 bg-primary-50 rounded-xl flex items-center justify-center mx-auto mb-3">
                <Icon className="text-primary-600 text-xl" />
              </div>
              <div className="font-display font-black text-3xl text-primary-600">{value}</div>
              <div className="text-gray-500 text-sm mt-1">{label}</div>
            </div>
          ))}
        </motion.div>

        {/* Story */}
        <div className="grid lg:grid-cols-2 gap-12 items-center mb-16">
          <motion.div
            initial={{ opacity: 0, x: -30 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
          >
            <h2 className="section-title mb-6">Our Story</h2>
            <p className="text-gray-600 leading-relaxed mb-4">
              Robo-Shop was born out of frustration. As hobbyist makers ourselves, we struggled to find quality IoT components at fair prices in India. Long import waits, questionable quality, and high costs were the norm.
            </p>
            <p className="text-gray-600 leading-relaxed mb-4">
              In 2020, we decided to solve this problem. We established direct partnerships with leading manufacturers like Arduino, Raspberry Pi Foundation, Espressif, and Seeed Studio to bring authentic products directly to Indian makers.
            </p>
            <p className="text-gray-600 leading-relaxed">
              Today, Robo-Shop serves over 10,000 customers across India — from students learning electronics to professional engineers building industrial IoT solutions.
            </p>
          </motion.div>
          <motion.div
            initial={{ opacity: 0, x: 30 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            className="bg-gradient-to-br from-primary-600 to-accent rounded-2xl p-8 text-white"
          >
            <MdElectricBolt className="text-4xl mb-4" />
            <blockquote className="font-display font-bold text-2xl leading-snug mb-4">
              "Empowering every Indian maker with the tools to build the future."
            </blockquote>
            <p className="text-white/70">— Aryan Sharma, Founder</p>
          </motion.div>
        </div>

        {/* Vision & Mission */}
        <div className="grid md:grid-cols-3 gap-6 mb-16">
          {[
            {
              icon: FiEye,
              title: 'Our Vision',
              text: 'To be the most trusted IoT components marketplace in South Asia, enabling a generation of innovative makers and entrepreneurs.',
              color: 'from-blue-500 to-blue-700',
            },
            {
              icon: FiTarget,
              title: 'Our Mission',
              text: 'To provide authentic, affordable, and accessible electronics components with expert support and lightning-fast delivery across India.',
              color: 'from-cyan-500 to-blue-600',
            },
            {
              icon: FiHeart,
              title: 'Our Values',
              text: 'Quality, authenticity, community, and innovation. We believe in building long-term relationships with our customers and the maker ecosystem.',
              color: 'from-indigo-500 to-purple-600',
            },
          ].map(({ icon: Icon, title, text, color }, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.1 }}
              className="bg-white rounded-2xl shadow-card p-6 hover:shadow-card-hover transition-all group"
            >
              <div className={`w-12 h-12 bg-gradient-to-br ${color} rounded-xl flex items-center justify-center mb-4 text-white group-hover:scale-110 transition-transform`}>
                <Icon className="text-xl" />
              </div>
              <h3 className="font-display font-bold text-lg text-gray-800 mb-3">{title}</h3>
              <p className="text-gray-500 text-sm leading-relaxed">{text}</p>
            </motion.div>
          ))}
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
                <div className="text-5xl mb-4 group-hover:scale-110 transition-transform block">{member.emoji}</div>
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
