import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { FiSave, FiInfo, FiSliders, FiAward, FiRefreshCw, FiUsers, FiPlus, FiTrash2, FiImage, FiUploadCloud } from 'react-icons/fi';
import AdminHeader from '../../components/admin/AdminHeader';
import api, { getMediaUrl } from '../../lib/api';

const AUTH = () => ({ Authorization: `Bearer ${localStorage.getItem('admin_token')}` });

const VALUES_GRADIENTS = [
  { name: 'Blue Gradient', value: 'from-blue-500 to-blue-700' },
  { name: 'Cyan to Blue', value: 'from-cyan-500 to-blue-600' },
  { name: 'Indigo to Purple', value: 'from-indigo-500 to-purple-600' },
  { name: 'Teal to Cyan', value: 'from-teal-500 to-cyan-600' },
  { name: 'Rose to Orange', value: 'from-rose-500 to-orange-500' },
  { name: 'Purple to Pink', value: 'from-purple-500 to-pink-500' },
  { name: 'Violet to Purple', value: 'from-violet-500 to-purple-700' },
  { name: 'Blue to Cyan', value: 'from-blue-600 to-cyan-500' }
];

export default function AdminEditAbout() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState(null);

  const [heroTag, setHeroTag] = useState('');
  const [heroTitle, setHeroTitle] = useState('');
  const [heroDescription, setHeroDescription] = useState('');
  const [storyText, setStoryText] = useState('');
  const [quoteText, setQuoteText] = useState('');
  const [quoteAuthor, setQuoteAuthor] = useState('');
  const [stats, setStats] = useState([
    { label: '', value: '' },
    { label: '', value: '' },
    { label: '', value: '' },
    { label: '', value: '' }
  ]);
  const [team, setTeam] = useState([]);
  const [values, setValues] = useState([
    { title: '', text: '', color: '' },
    { title: '', text: '', color: '' },
    { title: '', text: '', color: '' }
  ]);
  const [uploadingIdx, setUploadingIdx] = useState(null);

  const notify = (msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  const fetchAboutContent = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/admin/content/about');
      const info = data.data || {};
      setHeroTag(info.heroTag || '');
      setHeroTitle(info.heroTitle || '');
      setHeroDescription(info.heroDescription || '');
      setStoryText(info.storyText || '');
      setQuoteText(info.quoteText || '"Empowering every Indian maker with the tools to build the future."');
      setQuoteAuthor(info.quoteAuthor || 'Aryan Sharma, Founder');
      if (info.stats && info.stats.length > 0) {
        setStats(info.stats);
      }
      setTeam(info.team || [
        { name: 'Aryan Sharma', role: 'Founder & CEO', image: '', emoji: '👨‍💼', desc: 'IoT enthusiast with 10+ years in electronics.' },
        { name: 'Priya Nair', role: 'CTO', image: '', emoji: '👩‍💻', desc: 'Embedded systems expert and open-source advocate.' },
        { name: 'Ravi Kumar', role: 'Head of Operations', image: '', emoji: '👨‍🔧', desc: 'Supply chain & logistics specialist.' },
        { name: 'Ananya Patel', role: 'Product Manager', image: '', emoji: '👩‍📊', desc: 'Bringing the best products to makers.' }
      ]);
      setValues(info.values || [
        { title: 'Our Vision', text: 'To be the most trusted IoT components marketplace in South Asia, enabling a generation of innovative makers and entrepreneurs.', color: 'from-blue-500 to-blue-700' },
        { title: 'Our Mission', text: 'To provide authentic, affordable, and accessible electronics components with expert support and lightning-fast delivery across India.', color: 'from-cyan-500 to-blue-600' },
        { title: 'Our Values', text: 'Quality, authenticity, community, and innovation. We believe in building long-term relationships with our customers and the maker ecosystem.', color: 'from-indigo-500 to-purple-600' }
      ]);
    } catch (err) {
      notify(err.response?.data?.message || 'Failed to fetch about page configurations', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAboutContent();
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.put('/admin/content/about', {
        data: {
          heroTag,
          heroTitle,
          heroDescription,
          storyText,
          quoteText,
          quoteAuthor,
          stats,
          team,
          values
        }
      }, { headers: AUTH() });
      notify('About Us page configuration saved successfully!');
    } catch (err) {
      notify(err.response?.data?.message || 'Failed to save configurations', 'error');
    } finally {
      setSaving(false);
    }
  };

  const updateStat = (index, field, value) => {
    const updated = [...stats];
    updated[index] = { ...updated[index], [field]: value };
    setStats(updated);
  };

  const addTeamMember = () => {
    setTeam(p => [
      ...p,
      { name: '', role: '', image: '', emoji: '👤', desc: '' }
    ]);
  };

  const deleteTeamMember = (index) => {
    setTeam(p => p.filter((_, idx) => idx !== index));
  };

  const updateTeamMemberField = (index, field, value) => {
    setTeam(p => p.map((m, idx) => idx === index ? { ...m, [field]: value } : m));
  };

  const updateValueField = (index, field, value) => {
    setValues(p => p.map((item, idx) => idx === index ? { ...item, [field]: value } : item));
  };

  const handleImageUpload = async (index, file) => {
    if (!file) return;
    setUploadingIdx(index);
    const formData = new FormData();
    formData.append('file', file);

    try {
      const { data } = await api.post('/upload', formData, {
        headers: {
          ...AUTH(),
          'Content-Type': 'multipart/form-data'
        }
      });
      updateTeamMemberField(index, 'image', data.url);
      notify(`Team member image uploaded successfully!`);
    } catch (err) {
      notify(err.response?.data?.message || 'Failed to upload image', 'error');
    } finally {
      setUploadingIdx(null);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <AdminHeader title="About Us Page Editor" />

      {/* Toast Alert */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -20, x: '-50%' }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className={`fixed top-4 left-1/2 z-50 px-4 py-2.5 rounded-xl shadow-lg font-semibold text-sm ${
              toast.type === 'error' ? 'bg-red-500 text-white' : 'bg-green-500 text-white'
            }`}
          >
            {toast.msg}
          </motion.div>
        )}
      </AnimatePresence>

      <div className="flex-1 p-6 w-full">
        {loading ? (
          <div className="flex items-center justify-center py-32">
            <div className="w-10 h-10 border-2 border-blue-200 border-t-blue-500 rounded-full animate-spin" />
          </div>
        ) : (
          <form onSubmit={handleSave} className="space-y-6">
            
            {/* Side-by-Side Hero & Story Content Settings */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Hero settings */}
              <div className="bg-white rounded-3xl border border-gray-100 p-6 shadow-sm flex flex-col">
                <div className="flex items-center gap-2 mb-4 text-primary-600 font-bold border-b border-gray-50 pb-3">
                  <FiInfo className="text-lg" />
                  <h3 className="text-gray-800 text-base">Hero Banner Content</h3>
                </div>
                <div className="flex-1 space-y-4 flex flex-col justify-between">
                  <div>
                    <label className="text-xs font-semibold text-gray-500 uppercase">Tagline Pill</label>
                    <input
                      type="text"
                      value={heroTag}
                      onChange={e => setHeroTag(e.target.value)}
                      required
                      className="w-full pl-3 pr-3 py-2 bg-gray-50/50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400 mt-1 transition-all"
                      placeholder="e.g. ⚡ OUR MISSION & STORY"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-gray-500 uppercase">Hero Title</label>
                    <input
                      type="text"
                      value={heroTitle}
                      onChange={e => setHeroTitle(e.target.value)}
                      required
                      className="w-full pl-3 pr-3 py-2 bg-gray-50/50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400 mt-1 transition-all"
                      placeholder="e.g. About Us | The Maker Story"
                    />
                  </div>
                  <div className="flex-1 flex flex-col">
                    <label className="text-xs font-semibold text-gray-500 uppercase">Hero Subtitle / Description</label>
                    <textarea
                      rows={3}
                      value={heroDescription}
                      onChange={e => setHeroDescription(e.target.value)}
                      required
                      className="w-full pl-3 pr-3 py-2 bg-gray-50/50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400 mt-1 transition-all resize-none flex-1"
                      placeholder="Brief intro description text..."
                    />
                  </div>
                </div>
              </div>

              {/* Story Text Settings */}
              <div className="bg-white rounded-3xl border border-gray-100 p-6 shadow-sm flex flex-col">
                <div className="flex items-center gap-2 mb-4 text-primary-600 font-bold border-b border-gray-50 pb-3">
                  <FiSliders className="text-lg" />
                  <h3 className="text-gray-800 text-base">Our Story Content</h3>
                </div>
                <div className="flex-1 flex flex-col">
                  <label className="text-xs font-semibold text-gray-500 uppercase">Detailed Story Paragraphs</label>
                  <textarea
                    value={storyText}
                    onChange={e => setStoryText(e.target.value)}
                    required
                    className="w-full pl-3 pr-3 py-2 bg-gray-50/50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400 mt-1 transition-all resize-none flex-1 min-h-[220px]"
                    placeholder="Tell your story to your customers..."
                  />
                </div>
                
                {/* Story Quote settings */}
                <div className="mt-4 pt-4 border-t border-gray-100 space-y-3">
                  <h4 className="text-gray-700 text-xs font-bold uppercase tracking-wider">Our Story Quote Banner</h4>
                  <div>
                    <label className="text-xs font-semibold text-gray-500 uppercase">Quote Text</label>
                    <input
                      type="text"
                      value={quoteText}
                      onChange={e => setQuoteText(e.target.value)}
                      required
                      className="w-full pl-3 pr-3 py-2 bg-gray-50/50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400 mt-1 transition-all"
                      placeholder="e.g. 'Empowering every Indian maker...'"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-gray-500 uppercase">Quote Author / Caption</label>
                    <input
                      type="text"
                      value={quoteAuthor}
                      onChange={e => setQuoteAuthor(e.target.value)}
                      required
                      className="w-full pl-3 pr-3 py-2 bg-gray-50/50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400 mt-1 transition-all"
                      placeholder="e.g. Aryan Sharma, Founder"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Vision, Mission & Values settings */}
            <div className="bg-white rounded-3xl border border-gray-100 p-6 shadow-sm">
              <div className="flex items-center gap-2 mb-4 text-primary-600 font-bold border-b border-gray-50 pb-3">
                <FiSliders className="text-lg" />
                <h3 className="text-gray-800 text-base">Vision, Mission & Values Content</h3>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {values.map((item, i) => (
                  <div key={i} className="border border-gray-150 rounded-2xl p-4 bg-gray-50/30 space-y-3">
                    <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wide">Card #{i + 1}</span>
                    <div>
                      <label className="text-[10px] font-semibold text-gray-500 uppercase">Card Title</label>
                      <input
                        type="text"
                        value={item.title || ''}
                        onChange={e => updateValueField(i, 'title', e.target.value)}
                        required
                        className="w-full pl-2.5 pr-2.5 py-1.5 bg-white border border-gray-200 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-blue-400 mt-1"
                        placeholder="e.g. Our Vision"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-semibold text-gray-500 uppercase">Card Content Text</label>
                      <textarea
                        rows={3}
                        value={item.text || ''}
                        onChange={e => updateValueField(i, 'text', e.target.value)}
                        required
                        className="w-full pl-2.5 pr-2.5 py-1.5 bg-white border border-gray-200 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-blue-400 mt-1 resize-none leading-snug"
                        placeholder="Describe the card vision/mission/value detail..."
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-semibold text-gray-500 uppercase">Color Gradient Classes</label>
                      <input
                        type="text"
                        value={item.color || ''}
                        onChange={e => updateValueField(i, 'color', e.target.value)}
                        required
                        className="w-full pl-2.5 pr-2.5 py-1 bg-white border border-gray-200 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-blue-400 mt-1 font-mono"
                        placeholder="from-blue-500 to-blue-700"
                      />
                    </div>
                    <div>
                      <label className="text-[9px] font-bold text-gray-400 uppercase block mb-1">Select Colors</label>
                      <div className="flex gap-1.5 flex-wrap">
                        {VALUES_GRADIENTS.map(g => (
                          <button
                            key={g.value}
                            type="button"
                            onClick={() => updateValueField(i, 'color', g.value)}
                            title={g.name}
                            className={`w-5 h-5 rounded-full bg-gradient-to-br ${g.value} border transition-all ${
                              item.color === g.value ? 'border-primary-600 scale-110 shadow-sm' : 'border-transparent hover:scale-105'
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Stats Metrics settings */}
            <div className="bg-white rounded-3xl border border-gray-100 p-6 shadow-sm">
              <div className="flex items-center gap-2 mb-4 text-primary-600 font-bold border-b border-gray-50 pb-3">
                <FiAward className="text-lg" />
                <h3 className="text-gray-800 text-base">Company Statistics (Stats row)</h3>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {stats.map((stat, i) => (
                  <div key={i} className="border border-gray-150 rounded-2xl p-4 bg-gray-50/30 space-y-2">
                    <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wide">Stat Metric #{i + 1}</span>
                    <div>
                      <label className="text-[9px] font-semibold text-gray-500 uppercase">Value</label>
                      <input
                        type="text"
                        value={stat.value}
                        onChange={e => updateStat(i, 'value', e.target.value)}
                        required
                        className="w-full pl-2 pr-2 py-1 bg-white border border-gray-200 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-blue-400 mt-0.5"
                        placeholder="e.g. 10,000+"
                      />
                    </div>
                    <div>
                      <label className="text-[9px] font-semibold text-gray-500 uppercase">Label</label>
                      <input
                        type="text"
                        value={stat.label}
                        onChange={e => updateStat(i, 'label', e.target.value)}
                        required
                        className="w-full pl-2 pr-2 py-1 bg-white border border-gray-200 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-blue-400 mt-0.5"
                        placeholder="e.g. Happy Customers"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Meet Our Team Settings */}
            <div className="bg-white rounded-3xl border border-gray-100 p-6 shadow-sm">
              <div className="flex items-center justify-between mb-4 border-b border-gray-50 pb-3">
                <div className="flex items-center gap-2 text-primary-600 font-bold">
                  <FiUsers className="text-lg" />
                  <h3 className="text-gray-800 text-base">Meet Our Team Manager</h3>
                </div>
                <button
                  type="button"
                  onClick={addTeamMember}
                  className="px-3 py-1.5 text-xs font-bold bg-green-50 hover:bg-green-100 text-green-600 border border-green-200 rounded-xl transition flex items-center gap-1"
                >
                  <FiPlus className="text-sm" /> Add Member
                </button>
              </div>

              {team.length === 0 ? (
                <p className="text-center text-xs text-gray-400 italic py-6">No team members defined. Add a member to display on the About page.</p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {team.map((member, i) => (
                    <div key={i} className="border border-gray-150 rounded-2xl p-4 bg-gray-50/30 relative group flex flex-col items-center">
                      <button
                        type="button"
                        onClick={() => deleteTeamMember(i)}
                        className="absolute top-3 right-3 text-red-400 hover:text-red-600 p-1 hover:bg-red-50 rounded-lg transition"
                        title="Delete Team Member"
                      >
                        <FiTrash2 className="text-sm" />
                      </button>

                      <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wide block mb-3 self-start">Team Member #{i + 1}</span>

                      {/* Image Preview / Upload */}
                      <div className="flex flex-col items-center gap-2 mb-3 shrink-0">
                        <div className="w-16 h-16 rounded-full border border-gray-200 overflow-hidden bg-white flex items-center justify-center shrink-0 relative">
                          {member.image ? (
                            <img
                              src={getMediaUrl(member.image)}
                              alt="Preview"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <span className="text-3xl text-gray-400">{member.emoji || '👤'}</span>
                          )}
                          {uploadingIdx === i && (
                            <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                              <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                            </div>
                          )}
                        </div>
                        
                        <label className="cursor-pointer px-2 py-1 bg-blue-50 hover:bg-blue-100 text-blue-600 rounded-lg text-[10px] font-bold transition flex items-center gap-1 border border-blue-200">
                          <FiUploadCloud /> Upload
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={e => handleImageUpload(i, e.target.files[0])}
                          />
                        </label>
                      </div>

                      {/* Fields */}
                      <div className="w-full space-y-2 text-left">
                        <div>
                          <label className="text-[9px] font-semibold text-gray-500 uppercase">Full Name</label>
                          <input
                            type="text"
                            value={member.name || ''}
                            onChange={e => updateTeamMemberField(i, 'name', e.target.value)}
                            required
                            className="w-full pl-2 pr-2 py-1 bg-white border border-gray-200 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-blue-400 mt-0.5"
                            placeholder="e.g. Aryan Sharma"
                          />
                        </div>
                        <div>
                          <label className="text-[9px] font-semibold text-gray-500 uppercase">Role / Title</label>
                          <input
                            type="text"
                            value={member.role || ''}
                            onChange={e => updateTeamMemberField(i, 'role', e.target.value)}
                            required
                            className="w-full pl-2 pr-2 py-1 bg-white border border-gray-200 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-blue-400 mt-0.5"
                            placeholder="e.g. Founder & CEO"
                          />
                        </div>
                        <div>
                          <label className="text-[9px] font-semibold text-gray-500 uppercase">Fallback Emoji</label>
                          <input
                            type="text"
                            value={member.emoji || ''}
                            onChange={e => updateTeamMemberField(i, 'emoji', e.target.value)}
                            className="w-full pl-2 pr-2 py-1 bg-white border border-gray-200 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-blue-400 mt-0.5"
                            placeholder="e.g. 👨‍💼"
                          />
                        </div>
                        <div>
                          <label className="text-[9px] font-semibold text-gray-500 uppercase">Brief Bio</label>
                          <textarea
                            rows={2}
                            value={member.desc || ''}
                            onChange={e => updateTeamMemberField(i, 'desc', e.target.value)}
                            required
                            className="w-full pl-2 pr-2 py-1 bg-white border border-gray-200 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-blue-400 mt-0.5 resize-none leading-snug"
                            placeholder="Describe background..."
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Actions */}
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={fetchAboutContent}
                className="px-4 py-2.5 rounded-xl border border-gray-200 text-gray-700 bg-white hover:bg-gray-50 text-sm font-semibold flex items-center gap-1.5 transition-colors"
              >
                <FiRefreshCw /> Reset
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2.5 rounded-xl text-white text-sm font-bold flex items-center gap-1.5 disabled:opacity-60 transition-all shadow-md"
                style={{ background: 'linear-gradient(135deg,#2563EB,#06B6D4)' }}
              >
                {saving ? (
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : (
                  <FiSave />
                )}
                Save Settings
              </button>
            </div>

          </form>
        )}
      </div>
    </div>
  );
}
