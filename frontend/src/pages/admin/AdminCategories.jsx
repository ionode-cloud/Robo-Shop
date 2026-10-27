import { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FiSearch, FiPlus, FiEdit2, FiTrash2, FiCheck,
  FiX, FiChevronDown, FiChevronRight, FiTag, FiAward,
} from 'react-icons/fi';
import AdminHeader from '../../components/admin/AdminHeader';
import api from '../../lib/api';

const AUTH = () => ({ Authorization: `Bearer ${localStorage.getItem('admin_token')}` });

/* ═══════════════════════════════════════
   Inline editable text field
═══════════════════════════════════════ */
function InlineEdit({ value, onSave, onCancel, placeholder = '' }) {
  const [val, setVal] = useState(value);
  const ref = useRef(null);
  useEffect(() => { ref.current?.focus(); ref.current?.select(); }, []);
  const submit = () => { if (val.trim()) onSave(val.trim()); };
  return (
    <div className="flex items-center gap-1">
      <input
        ref={ref}
        value={val}
        onChange={e => setVal(e.target.value)}
        onKeyDown={e => { if (e.key === 'Enter') submit(); if (e.key === 'Escape') onCancel(); }}
        placeholder={placeholder}
        className="px-2 py-1 text-sm border border-blue-400 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-300 bg-white min-w-0 w-40"
      />
      <button onClick={submit}   className="w-6 h-6 rounded-md bg-green-100 text-green-600 flex items-center justify-center hover:bg-green-200 transition-colors"><FiCheck className="text-xs" /></button>
      <button onClick={onCancel} className="w-6 h-6 rounded-md bg-red-100 text-red-500 flex items-center justify-center hover:bg-red-200 transition-colors"><FiX className="text-xs" /></button>
    </div>
  );
}

/* ═══════════════════════════════════════
   Subcategory row
═══════════════════════════════════════ */
function SubRow({ sub, catId, onUpdated, onError, onDragStart, onDragOver, onDrop, onDragEnd }) {
  const [editing, setEditing] = useState(false);
  const [isDraggable, setIsDraggable] = useState(false);

  const save = async (name) => {
    try {
      const { data } = await api.put(`/categories/${catId}/subcategories/${sub._id}`, { name }, { headers: AUTH() });
      onUpdated(data.category);
      setEditing(false);
    } catch (err) { onError(err.response?.data?.message || 'Update failed'); }
  };

  const del = async () => {
    try {
      const { data } = await api.delete(`/categories/${catId}/subcategories/${sub._id}`, { headers: AUTH() });
      onUpdated(data.category);
    } catch (err) { onError(err.response?.data?.message || 'Delete failed'); }
  };

  return (
    <motion.div
      layout
      draggable={isDraggable}
      onDragStart={(e) => onDragStart(e, sub._id)}
      onDragEnd={() => {
        setIsDraggable(false);
        if (onDragEnd) onDragEnd();
      }}
      onDragOver={onDragOver}
      onDrop={(e) => {
        setIsDraggable(false);
        onDrop(e, sub._id);
      }}
      initial={{ opacity: 0, x: -10 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 10 }}
      className={`flex items-center gap-2 py-1.5 px-3 rounded-lg hover:bg-gray-50 group border border-transparent transition-colors ${
        isDraggable ? 'bg-blue-50/70 border-blue-200' : ''
      }`}
    >
      <div
        onMouseDown={() => setIsDraggable(true)}
        onMouseUp={() => setIsDraggable(false)}
        className="cursor-grab text-gray-300 hover:text-gray-500 transition select-none p-0.5 shrink-0"
        title="Drag to reorder subcategory"
      >
        ⋮⋮
      </div>
      <span className="w-1.5 h-1.5 rounded-full bg-blue-400 shrink-0" />
      {editing ? (
        <InlineEdit value={sub.name} onSave={save} onCancel={() => setEditing(false)} />
      ) : (
        <>
          <span className="text-sm text-gray-700 flex-1">{sub.name}</span>
          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
            <button onClick={() => setEditing(true)} className="w-6 h-6 rounded-md bg-blue-50 text-blue-500 flex items-center justify-center hover:bg-blue-100 transition-colors" title="Edit"><FiEdit2 className="text-xs" /></button>
            <button onClick={del}                    className="w-6 h-6 rounded-md bg-red-50 text-red-500 flex items-center justify-center hover:bg-red-100 transition-colors"  title="Delete"><FiTrash2 className="text-xs" /></button>
          </div>
        </>
      )}
    </motion.div>
  );
}

/* ═══════════════════════════════════════
   Category row card
═══════════════════════════════════════ */
function CategoryCard({ cat, onUpdated, onDeleted, onSuccess, onError, onDragStart, onDragOver, onDrop, onDragEnd }) {
  const [open, setOpen]               = useState(false);
  const [editingName, setEditingName] = useState(false);
  const [addingSub, setAddingSub]     = useState(false);
  const [isDraggable, setIsDraggable] = useState(false);
  const [draggedSubId, setDraggedSubId] = useState(null);

  const saveName = async (name) => {
    try {
      const { data } = await api.put(`/categories/${cat._id}`, { name }, { headers: AUTH() });
      onUpdated(data.category);
      setEditingName(false);
    } catch (err) { onError(err.response?.data?.message || 'Update failed'); }
  };

  const del = async () => {
    if (!confirm(`Delete category "${cat.name}" and all its subcategories?`)) return;
    try {
      await api.delete(`/categories/${cat._id}`, { headers: AUTH() });
      onDeleted(cat._id);
    } catch (err) { onError(err.response?.data?.message || 'Delete failed'); }
  };

  const addSub = async (name) => {
    try {
      const { data } = await api.post(`/categories/${cat._id}/subcategories`, { name }, { headers: AUTH() });
      onUpdated(data.category);
      setAddingSub(false);
      setOpen(true);
    } catch (err) { onError(err.response?.data?.message || 'Failed to add subcategory'); }
  };

  // Subcategories drag & drop sorting handlers
  const handleSubDragStart = (e, subId) => {
    e.stopPropagation();
    e.dataTransfer.setData('text/plain', subId);
    setDraggedSubId(subId);
  };

  const handleSubDragOver = (e) => {
    e.preventDefault();
  };

  const handleSubDrop = async (e, targetSubId) => {
    e.preventDefault();
    e.stopPropagation();
    const sourceSubId = e.dataTransfer.getData('text/plain');
    if (!sourceSubId || sourceSubId === targetSubId) return;

    const sourceIndex = cat.subcategories.findIndex(s => s._id === sourceSubId);
    const targetIndex = cat.subcategories.findIndex(s => s._id === targetSubId);
    if (sourceIndex === -1 || targetIndex === -1) return;

    const newSubs = [...cat.subcategories];
    const [draggedSub] = newSubs.splice(sourceIndex, 1);
    newSubs.splice(targetIndex, 0, draggedSub);

    // Optimistically update frontend state
    const updatedCategory = { ...cat, subcategories: newSubs };
    onUpdated(updatedCategory);

    // Call backend to persist sorting order
    try {
      const subcategoryIds = newSubs.map(s => s._id);
      const { data } = await api.post(`/categories/${cat._id}/subcategories/reorder`, { subcategoryIds }, { headers: AUTH() });
      onUpdated(data.category);
      onSuccess('Subcategories reordered successfully');
    } catch (err) {
      onError(err.response?.data?.message || 'Failed to reorder subcategories');
    }
    setDraggedSubId(null);
  };

  return (
    <motion.div
      layout
      draggable={isDraggable}
      onDragStart={(e) => onDragStart(e, cat._id)}
      onDragEnd={() => {
        setIsDraggable(false);
        if (onDragEnd) onDragEnd();
      }}
      onDragOver={onDragOver}
      onDrop={(e) => {
        setIsDraggable(false);
        onDrop(e, cat._id);
      }}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.97 }}
      className={`bg-white rounded-2xl border shadow-sm overflow-hidden transition-colors ${
        isDraggable ? 'border-primary-400 ring-2 ring-primary-100' : 'border-gray-100'
      }`}
    >
      {/* ── Category header row ── */}
      <div className="flex items-center gap-3 px-4 py-3 group">
        {/* Drag handle */}
        <div
          onMouseDown={() => setIsDraggable(true)}
          onMouseUp={() => setIsDraggable(false)}
          className="cursor-grab text-gray-300 hover:text-gray-500 transition select-none p-1 shrink-0"
          title="Drag to reorder category"
        >
          ⋮⋮
        </div>

        {/* Expand toggle */}
        <button
          onClick={() => setOpen(o => !o)}
          className="w-7 h-7 rounded-lg flex items-center justify-center text-gray-400 hover:bg-gray-100 hover:text-gray-700 transition-all shrink-0"
        >
          {open ? <FiChevronDown /> : <FiChevronRight />}
        </button>

        {/* Category icon */}
        <div
          className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
          style={{ background: 'linear-gradient(135deg,#2563EB,#06B6D4)' }}
        >
          <FiTag className="text-white text-sm" />
        </div>

        {/* Category name / inline edit */}
        <div className="flex-1 min-w-0">
          {editingName ? (
            <InlineEdit value={cat.name} onSave={saveName} onCancel={() => setEditingName(false)} />
          ) : (
            <div className="flex items-center gap-2">
              <span className="font-semibold text-gray-800 text-sm">{cat.name}</span>
              <span className="text-xs text-gray-400 bg-gray-100 px-2 py-0.5 rounded-full">{cat.subcategories.length} sub</span>
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="flex items-center gap-1.5 shrink-0">
          {/* + subcategory */}
          <button
            onClick={() => { setAddingSub(true); setOpen(true); }}
            title="Add subcategory"
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-white transition-all hover:opacity-90 shadow-sm"
            style={{ background: 'linear-gradient(135deg,#2563EB,#06B6D4)' }}
          >
            <FiPlus className="text-xs" /> Sub
          </button>
          <button onClick={() => setEditingName(true)} title="Edit category" className="w-8 h-8 rounded-lg bg-amber-50 text-amber-500 flex items-center justify-center hover:bg-amber-100 transition-colors"><FiEdit2 className="text-sm" /></button>
          <button onClick={del}                         title="Delete category" className="w-8 h-8 rounded-lg bg-red-50 text-red-500 flex items-center justify-center hover:bg-red-100 transition-colors"><FiTrash2 className="text-sm" /></button>
        </div>
      </div>

      {/* ── Subcategory drawer ── */}
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            key="subs"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22, ease: 'easeInOut' }}
            className="overflow-hidden"
          >
            <div className="border-t border-gray-100 px-4 py-2 space-y-0.5 bg-gray-50/60">
              <AnimatePresence>
                {cat.subcategories.length === 0 && !addingSub && (
                  <p className="text-xs text-gray-400 italic py-2 text-center">No subcategories yet — click <strong>+ Sub</strong> to add one</p>
                )}
                {cat.subcategories.map(sub => (
                  <SubRow
                    key={sub._id}
                    sub={sub}
                    catId={cat._id}
                    onUpdated={onUpdated}
                    onError={onError}
                    onDragStart={handleSubDragStart}
                    onDragOver={handleSubDragOver}
                    onDrop={handleSubDrop}
                    onDragEnd={() => setDraggedSubId(null)}
                  />
                ))}
              </AnimatePresence>

              {/* Inline add-sub input */}
              <AnimatePresence>
                {addingSub && (
                  <motion.div
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    className="flex items-center gap-2 py-2 px-2"
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-blue-300 shrink-0" />
                    <InlineEdit
                      value=""
                      placeholder="Subcategory name…"
                      onSave={addSub}
                      onCancel={() => setAddingSub(false)}
                    />
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

/* ═══════════════════════════════════════
   Add Category Modal
═══════════════════════════════════════ */
function AddCategoryModal({ onClose, onCreated }) {
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const ref = useRef(null);
  useEffect(() => { ref.current?.focus(); }, []);

  const submit = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    setError('');
    try {
      const { data } = await api.post('/categories', { name: name.trim() }, { headers: AUTH() });
      onCreated(data.category);
      onClose();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create category');
    } finally { setSaving(false); }
  };

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="bg-white rounded-2xl shadow-2xl w-full max-w-sm overflow-hidden"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
          <h2 className="font-display font-bold text-base text-gray-900">Add New Category</h2>
          <button onClick={onClose} className="w-8 h-8 rounded-lg bg-gray-100 flex items-center justify-center hover:bg-gray-200 transition-colors"><FiX /></button>
        </div>
        <form onSubmit={submit} className="p-5 space-y-4">
          {error && <p className="text-xs font-semibold text-red-600 bg-red-50 border border-red-200 px-3 py-2 rounded-lg">{error}</p>}
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">Category Name *</label>
            <input
              ref={ref}
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="e.g. Arduino, Sensors…"
              required
              className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-300 focus:border-blue-400 transition-all"
            />
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 text-sm font-semibold transition-colors">Cancel</button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-lg text-white text-sm font-bold flex items-center gap-2 disabled:opacity-60 transition-all"
              style={{ background: 'linear-gradient(135deg,#2563EB,#06B6D4)' }}
            >
              {saving ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <FiPlus />}
              Add Category
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  );
}

/* ═══════════════════════════════════════
   Badge Row Card Component
═══════════════════════════════════════ */
function BadgeCard({ badge, onUpdated, onDeleted, onError }) {
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ name: badge.name, color: badge.color });

  const save = async () => {
    if (!form.name.trim()) return;
    try {
      const { data } = await api.put(`/badges/${badge._id}`, form, { headers: AUTH() });
      onUpdated(data.badge);
      setEditing(false);
    } catch (err) { onError(err.response?.data?.message || 'Update failed'); }
  };

  const del = async () => {
    if (!confirm(`Delete badge "${badge.name}"?`)) return;
    try {
      await api.delete(`/badges/${badge._id}`, { headers: AUTH() });
      onDeleted(badge._id);
    } catch (err) { onError(err.response?.data?.message || 'Delete failed'); }
  };

  const badgeColorClasses = {
    red: 'bg-red-500 text-white',
    blue: 'bg-[#2563EB] text-white',
    green: 'bg-green-500 text-white'
  };

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.97 }}
      className="bg-white rounded-xl border border-gray-100 shadow-sm p-4 flex items-center justify-between gap-4"
    >
      <div className="flex-1">
        {editing ? (
          <div className="flex flex-col gap-2">
            <input
              value={form.name}
              onChange={e => setForm({ ...form, name: e.target.value })}
              className="px-3 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-300 focus:border-blue-400 bg-gray-50"
            />
            <div className="flex gap-2 mt-1">
              {['blue', 'red', 'green'].map(c => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setForm({ ...form, color: c })}
                  className={`px-3 py-1 rounded-full text-xs font-semibold transition-all capitalize ${
                    form.color === c
                      ? badgeColorClasses[c] + ' ring-2 ring-offset-2 ring-gray-300 scale-105'
                      : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-3">
            <span className={`px-2.5 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${badgeColorClasses[badge.color] || badgeColorClasses.blue}`}>
              {badge.name}
            </span>
          </div>
        )}
      </div>

      <div className="flex items-center gap-2">
        {editing ? (
          <>
            <button onClick={save} className="w-8 h-8 rounded-lg bg-green-50 text-green-600 flex items-center justify-center hover:bg-green-100 transition-colors"><FiCheck className="text-sm" /></button>
            <button onClick={() => { setEditing(false); setForm({ name: badge.name, color: badge.color }); }} className="w-8 h-8 rounded-lg bg-gray-50 text-gray-500 flex items-center justify-center hover:bg-gray-100 transition-colors"><FiX className="text-sm" /></button>
          </>
        ) : (
          <>
            <button onClick={() => setEditing(true)} title="Edit badge" className="w-8 h-8 rounded-lg bg-amber-50 text-amber-500 flex items-center justify-center hover:bg-amber-100 transition-colors"><FiEdit2 className="text-sm" /></button>
            <button onClick={del}                   title="Delete badge" className="w-8 h-8 rounded-lg bg-red-50 text-red-500 flex items-center justify-center hover:bg-red-100 transition-colors"><FiTrash2 className="text-sm" /></button>
          </>
        )}
      </div>
    </motion.div>
  );
}

/* ═══════════════════════════════════════
   Add Badge Modal
═══════════════════════════════════════ */
function AddBadgeModal({ onClose, onCreated }) {
  const [name, setName] = useState('');
  const [color, setColor] = useState('blue');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const ref = useRef(null);
  useEffect(() => { ref.current?.focus(); }, []);

  const submit = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    setError('');
    try {
      const { data } = await api.post('/badges', { name: name.trim(), color }, { headers: AUTH() });
      onCreated(data.badge);
      onClose();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create badge');
    } finally { setSaving(false); }
  };

  const badgeColorClasses = {
    red: 'bg-red-500 text-white',
    blue: 'bg-[#2563EB] text-white',
    green: 'bg-green-500 text-white'
  };

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="bg-white rounded-2xl shadow-2xl w-full max-w-sm overflow-hidden"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
          <h2 className="font-display font-bold text-base text-gray-900">Add Custom Badge</h2>
          <button onClick={onClose} className="w-8 h-8 rounded-lg bg-gray-100 flex items-center justify-center hover:bg-gray-200 transition-colors"><FiX /></button>
        </div>
        <form onSubmit={submit} className="p-5 space-y-4">
          {error && <p className="text-xs font-semibold text-red-600 bg-red-50 border border-red-200 px-3 py-2 rounded-lg">{error}</p>}
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">Badge Text *</label>
            <input
              ref={ref}
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="e.g. Sale, Hot, New…"
              required
              className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-300 focus:border-blue-400 transition-all"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-2">Badge Color Theme *</label>
            <div className="flex gap-3">
              {['blue', 'red', 'green'].map(c => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition-all capitalize ${
                    color === c
                      ? badgeColorClasses[c] + ' ring-2 ring-offset-2 ring-gray-300 scale-105 shadow-md'
                      : 'bg-gray-100 text-gray-600 hover:bg-gray-200 hover:scale-102'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 text-sm font-semibold transition-colors">Cancel</button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-lg text-white text-sm font-bold flex items-center gap-2 disabled:opacity-60 transition-all shadow-md"
              style={{ background: 'linear-gradient(135deg,#2563EB,#06B6D4)' }}
            >
              {saving ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <FiPlus />}
              Create Badge
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  );
}

/* ═══════════════════════════════════════
   Main Page Component
═══════════════════════════════════════ */
export default function AdminCategories() {
  const [activeTab, setActiveTab]   = useState('categories'); // 'categories' | 'badges'
  const [categories, setCategories] = useState([]);
  const [badges, setBadges]         = useState([]);
  const [loading, setLoading]       = useState(true);
  const [search, setSearch]         = useState('');
  const [showAdd, setShowAdd]       = useState(false);
  const [showAddBadge, setShowAddBadge] = useState(false);
  const [toast, setToast]           = useState(null); // { msg, type }
  const [categoriesPage, setCategoriesPage] = useState(1);
  const [badgesPage, setBadgesPage] = useState(1);
  const itemsPerPage = 50;

  useEffect(() => {
    setCategoriesPage(1);
    setBadgesPage(1);
  }, [search, activeTab]);

  const notify = (msg, type = 'error') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3500);
  };

  const fetchCategories = useCallback(async () => {
    try {
      const { data } = await api.get('/categories');
      setCategories(data.categories || []);
    } catch { setCategories([]); }
  }, []);

  const fetchBadges = useCallback(async () => {
    try {
      const { data } = await api.get('/badges');
      setBadges(data.badges || []);
    } catch { setBadges([]); }
  }, []);

  const loadAll = useCallback(async () => {
    setLoading(true);
    await Promise.all([fetchCategories(), fetchBadges()]);
    setLoading(false);
  }, [fetchCategories, fetchBadges]);

  useEffect(() => { loadAll(); }, [loadAll]);

  const [draggedCategoryId, setDraggedCategoryId] = useState(null);

  const handleCategoryDragStart = (e, id) => {
    e.dataTransfer.setData('text/plain', id);
    setDraggedCategoryId(id);
  };

  const handleCategoryDragOver = (e) => {
    e.preventDefault();
  };

  const handleCategoryDrop = async (e, targetId) => {
    e.preventDefault();
    const sourceId = e.dataTransfer.getData('text/plain');
    if (!sourceId || sourceId === targetId) return;

    const sourceIndex = categories.findIndex(c => c._id === sourceId);
    const targetIndex = categories.findIndex(c => c._id === targetId);
    if (sourceIndex === -1 || targetIndex === -1) return;

    const newCategories = [...categories];
    const [draggedItem] = newCategories.splice(sourceIndex, 1);
    newCategories.splice(targetIndex, 0, draggedItem);

    setCategories(newCategories);

    try {
      const categoryIds = newCategories.map(c => c._id);
      await api.post('/categories/reorder', { categoryIds }, { headers: AUTH() });
      notify('Categories reordered successfully', 'success');
    } catch (err) {
      notify(err.response?.data?.message || 'Failed to reorder categories', 'error');
      loadAll();
    }
    setDraggedCategoryId(null);
  };

  // Category list handlers
  const handleUpdated = (updated) =>
    setCategories(prev => prev.map(c => c._id === updated._id ? updated : c));

  const handleDeleted = (id) =>
    setCategories(prev => prev.filter(c => c._id !== id));

  const handleCreated = (cat) =>
    setCategories(prev => [...prev, cat]);

  // Badge list handlers
  const handleBadgeUpdated = (updated) =>
    setBadges(prev => prev.map(b => b._id === updated._id ? updated : b));

  const handleBadgeDeleted = (id) =>
    setBadges(prev => prev.filter(b => b._id !== id));

  const handleBadgeCreated = (badge) =>
    setBadges(prev => [...prev, badge]);

  const filteredCategories = categories.filter(c =>
    c.name.toLowerCase().includes(search.toLowerCase()) ||
    c.subcategories.some(s => s.name.toLowerCase().includes(search.toLowerCase()))
  );

  const filteredBadges = badges.filter(b =>
    b.name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-gray-50/50">
      <AdminHeader title="Store Management" />

      <div className="p-6 max-w-3xl">

        {/* ── Toast notification ── */}
        <AnimatePresence>
          {toast && (
            <motion.div
              initial={{ opacity: 0, y: -16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -16 }}
              className={`fixed top-5 right-5 z-50 px-4 py-3 rounded-xl shadow-lg text-sm font-semibold flex items-center gap-2 ${
                toast.type === 'error' ? 'bg-red-500 text-white' : 'bg-green-500 text-white'
              }`}
            >
              {toast.type === 'error' ? <FiX /> : <FiCheck />}
              {toast.msg}
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── Tabs Navigator ── */}
        <div className="flex border-b border-gray-200 mb-6 gap-6">
          <button
            onClick={() => { setActiveTab('categories'); setSearch(''); }}
            className={`pb-3 text-sm font-semibold transition-all relative ${
              activeTab === 'categories' ? 'text-primary-600' : 'text-gray-400 hover:text-gray-700'
            }`}
          >
            Categories & Subcategories
            {activeTab === 'categories' && (
              <motion.div layoutId="activeTabBorder" className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary-600" />
            )}
          </button>
          <button
            onClick={() => { setActiveTab('badges'); setSearch(''); }}
            className={`pb-3 text-sm font-semibold transition-all relative ${
              activeTab === 'badges' ? 'text-primary-600' : 'text-gray-400 hover:text-gray-700'
            }`}
          >
            Product Badges
            {activeTab === 'badges' && (
              <motion.div layoutId="activeTabBorder" className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary-600" />
            )}
          </button>
        </div>

        {/* ── Toolbar ── */}
        <div className="flex items-center gap-3 mb-5">
          <div className="relative flex-1 max-w-xs">
            <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm" />
            <input
              className="w-full pl-9 pr-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-400 transition-all shadow-sm"
              placeholder={activeTab === 'categories' ? "Search categories or subcategories…" : "Search custom badges…"}
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
          {activeTab === 'categories' ? (
            <button
              onClick={() => setShowAdd(true)}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-white text-sm font-bold transition-all hover:opacity-90 shadow-md"
              style={{ background: 'linear-gradient(135deg,#2563EB,#06B6D4)' }}
            >
              <FiPlus /> Add Category
            </button>
          ) : (
            <button
              onClick={() => setShowAddBadge(true)}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-white text-sm font-bold transition-all hover:opacity-90 shadow-md"
              style={{ background: 'linear-gradient(135deg,#2563EB,#06B6D4)' }}
            >
              <FiPlus /> Add Badge
            </button>
          )}
        </div>

        {/* ── Content View ── */}
        {loading ? (
          <div className="flex items-center justify-center py-24">
            <div className="w-10 h-10 border-2 border-blue-200 border-t-blue-500 rounded-full animate-spin" />
          </div>
        ) : activeTab === 'categories' ? (
          <>
            {/* Stats strip */}
            <div className="flex items-center gap-4 mb-5 text-xs text-gray-500">
              <span><strong className="text-gray-800 text-sm">{categories.length}</strong> categories</span>
              <span className="text-gray-300">|</span>
              <span><strong className="text-gray-800 text-sm">{categories.reduce((a, c) => a + c.subcategories.length, 0)}</strong> subcategories total</span>
            </div>

            {/* List */}
            {filteredCategories.length === 0 ? (
              <div className="text-center py-20 text-gray-400">
                <div className="text-5xl mb-3">📂</div>
                <p className="font-medium">{search ? 'No categories match your search' : 'No categories yet'}</p>
                {!search && <p className="text-sm mt-1">Click <strong>Add Category</strong> to create your first one</p>}
              </div>
            ) : (
              <div className="space-y-4">
                <div className="space-y-2">
                  <AnimatePresence>
                    {filteredCategories.slice((categoriesPage - 1) * itemsPerPage, categoriesPage * itemsPerPage).map(cat => (
                      <CategoryCard
                        key={cat._id}
                        cat={cat}
                        onUpdated={handleUpdated}
                        onDeleted={handleDeleted}
                        onSuccess={msg => notify(msg, 'success')}
                        onError={msg => notify(msg, 'error')}
                        onDragStart={handleCategoryDragStart}
                        onDragOver={handleCategoryDragOver}
                        onDrop={handleCategoryDrop}
                        onDragEnd={() => setDraggedCategoryId(null)}
                      />
                    ))}
                  </AnimatePresence>
                </div>

                {/* Categories Pagination Controls */}
                {filteredCategories.length > itemsPerPage && (
                  <div className="flex items-center justify-between border-t border-gray-150 pt-4 bg-transparent flex-wrap gap-4">
                    <div className="flex flex-1 justify-between sm:hidden">
                      <button
                        onClick={() => setCategoriesPage(prev => Math.max(prev - 1, 1))}
                        disabled={categoriesPage === 1}
                        className="px-4 py-2 border border-gray-200 rounded-xl text-xs font-semibold text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                      >
                        Previous
                      </button>
                      <button
                        onClick={() => setCategoriesPage(prev => Math.min(prev + 1, Math.ceil(filteredCategories.length / itemsPerPage)))}
                        disabled={categoriesPage === Math.ceil(filteredCategories.length / itemsPerPage)}
                        className="px-4 py-2 border border-gray-200 rounded-xl text-xs font-semibold text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                      >
                        Next
                      </button>
                    </div>
                    <div className="hidden sm:flex sm:flex-1 sm:items-center sm:justify-between">
                      <div>
                        <p className="text-xs text-gray-500 font-semibold">
                          Showing <span className="text-gray-800 font-bold">{Math.min((categoriesPage - 1) * itemsPerPage + 1, filteredCategories.length)}</span> to{' '}
                          <span className="text-gray-800 font-bold">{Math.min(categoriesPage * itemsPerPage, filteredCategories.length)}</span> of{' '}
                          <span className="text-gray-800 font-bold">{filteredCategories.length}</span> entries
                        </p>
                      </div>
                      <div>
                        <nav className="isolate inline-flex -space-x-px rounded-xl shadow-sm border border-gray-200 overflow-hidden" aria-label="Pagination">
                          <button
                            onClick={() => setCategoriesPage(prev => Math.max(prev - 1, 1))}
                            disabled={categoriesPage === 1}
                            className="relative inline-flex items-center px-3 py-2 text-gray-400 hover:bg-gray-50 bg-white disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                          >
                            &lt;
                          </button>
                          {Array.from({ length: Math.ceil(filteredCategories.length / itemsPerPage) }, (_, i) => i + 1).map(page => (
                            <button
                              key={page}
                              onClick={() => setCategoriesPage(page)}
                              className={`relative inline-flex items-center px-3.5 py-2 text-xs font-bold transition-all border-r border-gray-200 last:border-0 ${
                                categoriesPage === page
                                  ? 'bg-blue-600 text-white'
                                  : 'text-gray-700 hover:bg-gray-50 bg-white'
                              }`}
                            >
                              {page}
                            </button>
                          ))}
                          <button
                            onClick={() => setCategoriesPage(prev => Math.min(prev + 1, Math.ceil(filteredCategories.length / itemsPerPage)))}
                            disabled={categoriesPage === Math.ceil(filteredCategories.length / itemsPerPage)}
                            className="relative inline-flex items-center px-3 py-2 text-gray-400 hover:bg-gray-50 bg-white disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                          >
                            &gt;
                          </button>
                        </nav>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </>
        ) : (
          <>
            {/* Stats strip */}
            <div className="flex items-center gap-4 mb-5 text-xs text-gray-500">
              <span><strong className="text-gray-800 text-sm">{badges.length}</strong> badges total</span>
            </div>

            {/* List */}
            {filteredBadges.length === 0 ? (
              <div className="text-center py-20 text-gray-400">
                <div className="text-5xl mb-3">🏷️</div>
                <p className="font-medium">{search ? 'No custom badges match your search' : 'No custom badges yet'}</p>
                {!search && <p className="text-sm mt-1">Click <strong>Add Badge</strong> to create your first custom badge</p>}
              </div>
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <AnimatePresence>
                    {filteredBadges.slice((badgesPage - 1) * itemsPerPage, badgesPage * itemsPerPage).map(badge => (
                      <BadgeCard
                        key={badge._id}
                        badge={badge}
                        onUpdated={handleBadgeUpdated}
                        onDeleted={handleBadgeDeleted}
                        onError={msg => notify(msg, 'error')}
                      />
                    ))}
                  </AnimatePresence>
                </div>

                {/* Badges Pagination Controls */}
                {filteredBadges.length > itemsPerPage && (
                  <div className="flex items-center justify-between border-t border-gray-150 pt-4 bg-transparent flex-wrap gap-4">
                    <div className="flex flex-1 justify-between sm:hidden">
                      <button
                        onClick={() => setBadgesPage(prev => Math.max(prev - 1, 1))}
                        disabled={badgesPage === 1}
                        className="px-4 py-2 border border-gray-200 rounded-xl text-xs font-semibold text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                      >
                        Previous
                      </button>
                      <button
                        onClick={() => setBadgesPage(prev => Math.min(prev + 1, Math.ceil(filteredBadges.length / itemsPerPage)))}
                        disabled={badgesPage === Math.ceil(filteredBadges.length / itemsPerPage)}
                        className="px-4 py-2 border border-gray-200 rounded-xl text-xs font-semibold text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                      >
                        Next
                      </button>
                    </div>
                    <div className="hidden sm:flex sm:flex-1 sm:items-center sm:justify-between">
                      <div>
                        <p className="text-xs text-gray-500 font-semibold">
                          Showing <span className="text-gray-800 font-bold">{Math.min((badgesPage - 1) * itemsPerPage + 1, filteredBadges.length)}</span> to{' '}
                          <span className="text-gray-800 font-bold">{Math.min(badgesPage * itemsPerPage, filteredBadges.length)}</span> of{' '}
                          <span className="text-gray-800 font-bold">{filteredBadges.length}</span> entries
                        </p>
                      </div>
                      <div>
                        <nav className="isolate inline-flex -space-x-px rounded-xl shadow-sm border border-gray-200 overflow-hidden" aria-label="Pagination">
                          <button
                            onClick={() => setBadgesPage(prev => Math.max(prev - 1, 1))}
                            disabled={badgesPage === 1}
                            className="relative inline-flex items-center px-3 py-2 text-gray-400 hover:bg-gray-50 bg-white disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                          >
                            &lt;
                          </button>
                          {Array.from({ length: Math.ceil(filteredBadges.length / itemsPerPage) }, (_, i) => i + 1).map(page => (
                            <button
                              key={page}
                              onClick={() => setBadgesPage(page)}
                              className={`relative inline-flex items-center px-3.5 py-2 text-xs font-bold transition-all border-r border-gray-200 last:border-0 ${
                                badgesPage === page
                                  ? 'bg-blue-600 text-white'
                                  : 'text-gray-700 hover:bg-gray-50 bg-white'
                              }`}
                            >
                              {page}
                            </button>
                          ))}
                          <button
                            onClick={() => setBadgesPage(prev => Math.min(prev + 1, Math.ceil(filteredBadges.length / itemsPerPage)))}
                            disabled={badgesPage === Math.ceil(filteredBadges.length / itemsPerPage)}
                            className="relative inline-flex items-center px-3 py-2 text-gray-400 hover:bg-gray-50 bg-white disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                          >
                            &gt;
                          </button>
                        </nav>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>

      {/* ── Add category modal ── */}
      <AnimatePresence>
        {showAdd && (
          <AddCategoryModal
            onClose={() => setShowAdd(false)}
            onCreated={handleCreated}
          />
        )}
      </AnimatePresence>

      {/* ── Add badge modal ── */}
      <AnimatePresence>
        {showAddBadge && (
          <AddBadgeModal
            onClose={() => setShowAddBadge(false)}
            onCreated={handleBadgeCreated}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
