import { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FiSearch, FiPlus, FiEdit2, FiTrash2, FiCheck,
  FiX, FiChevronDown, FiChevronRight, FiTag, FiAward,
  FiLayers, FiMove, FiMaximize2, FiMinimize2
} from 'react-icons/fi';
import AdminHeader from '../../components/admin/AdminHeader';
import AdminPagination from '../../components/admin/AdminPagination';
import AdminExcelExport from '../../components/admin/AdminExcelExport';
import { downloadExcelWorkbook, formatExcelDateTime } from '../../utils/excelExport';
import api from '../../lib/api';
import RoboLoader from '../../components/ui/RoboLoader';

const AUTH = () => ({ 'X-Auth-Scope': 'admin' });

const BADGE_THEMES = {
  blue: {
    pill: 'bg-[#2563EB] text-white shadow-blue-500/20',
    soft: 'bg-blue-50 text-blue-700 border-blue-200',
    dot: 'bg-blue-600',
    label: 'Blue Theme',
  },
  red: {
    pill: 'bg-red-500 text-white shadow-red-500/20',
    soft: 'bg-red-50 text-red-700 border-red-200',
    dot: 'bg-red-500',
    label: 'Red Theme',
  },
  green: {
    pill: 'bg-emerald-500 text-white shadow-emerald-500/20',
    soft: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    dot: 'bg-emerald-500',
    label: 'Green Theme',
  },
};

/* ═══════════════════════════════════════
   Inline editable text field
═══════════════════════════════════════ */
function InlineEdit({ value, onSave, onCancel, placeholder = '' }) {
  const [val, setVal] = useState(value);
  const ref = useRef(null);
  useEffect(() => {
    ref.current?.focus();
    ref.current?.select();
  }, []);

  const submit = () => {
    if (val.trim()) onSave(val.trim());
  };

  return (
    <div className="flex items-center gap-1.5 flex-1 max-w-sm">
      <input
        ref={ref}
        value={val}
        onChange={e => setVal(e.target.value)}
        onKeyDown={e => {
          if (e.key === 'Enter') {
            e.preventDefault();
            submit();
          }
          if (e.key === 'Escape') onCancel();
        }}
        placeholder={placeholder}
        className="flex-1 min-w-0 px-3 py-1.5 text-xs font-semibold text-gray-800 border border-primary-400 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500/20 bg-white shadow-2xs"
      />
      <button
        type="button"
        onClick={submit}
        title="Save"
        className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-600 border border-emerald-200 flex items-center justify-center hover:bg-emerald-600 hover:text-white transition-colors shrink-0"
      >
        <FiCheck className="text-xs" />
      </button>
      <button
        type="button"
        onClick={onCancel}
        title="Cancel"
        className="w-7 h-7 rounded-lg bg-gray-100 text-gray-500 flex items-center justify-center hover:bg-rose-50 hover:text-rose-600 transition-colors shrink-0"
      >
        <FiX className="text-xs" />
      </button>
    </div>
  );
}

/* ═══════════════════════════════════════
   Subcategory row
═══════════════════════════════════════ */
function SubRow({ sub, index, catId, isDragged, onUpdated, onError, onDragStart, onDragOver, onDrop, onDragEnd }) {
  const [editing, setEditing] = useState(false);
  const [isDraggable, setIsDraggable] = useState(false);

  const save = async (name) => {
    try {
      const { data } = await api.put(`/categories/${catId}/subcategories/${sub._id}`, { name }, { headers: AUTH() });
      setEditing(false);
      if (data?.pendingApproval) return;
      onUpdated(data.category);
    } catch (err) {
      onError(err.response?.data?.message || 'Update failed');
    }
  };

  const del = async () => {
    try {
      const { data } = await api.delete(`/categories/${catId}/subcategories/${sub._id}`, { headers: AUTH() });
      if (data?.pendingApproval) return;
      onUpdated(data.category);
    } catch (err) {
      onError(err.response?.data?.message || 'Delete failed');
    }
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
      initial={{ opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.96 }}
      className={`flex items-center gap-2.5 px-3 py-2 rounded-xl bg-white border transition-all group ${
        isDraggable || isDragged
          ? 'border-primary-400 bg-blue-50/60 shadow-sm'
          : 'border-gray-200/70 hover:border-primary-200 hover:shadow-2xs'
      }`}
    >
      <div
        onMouseDown={() => setIsDraggable(true)}
        onMouseUp={() => setIsDraggable(false)}
        className="cursor-grab active:cursor-grabbing text-gray-300 hover:text-gray-500 transition select-none p-0.5 shrink-0"
        title="Drag to reorder subcategory"
      >
        <FiMove className="text-xs" />
      </div>

      <span className="w-5 h-5 rounded-md bg-gray-100 text-gray-500 text-[10px] font-extrabold flex items-center justify-center shrink-0">
        {index + 1}
      </span>

      {editing ? (
        <InlineEdit value={sub.name} onSave={save} onCancel={() => setEditing(false)} />
      ) : (
        <>
          <span className="text-xs font-semibold text-gray-800 flex-1 truncate">{sub.name}</span>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="w-7 h-7 rounded-lg bg-gray-50 text-gray-500 flex items-center justify-center hover:bg-blue-50 hover:text-blue-600 transition-colors"
              title="Rename subcategory"
            >
              <FiEdit2 className="text-xs" />
            </button>
            <button
              type="button"
              onClick={del}
              className="w-7 h-7 rounded-lg bg-rose-50/70 text-rose-500 flex items-center justify-center hover:bg-rose-600 hover:text-white transition-colors"
              title="Delete subcategory"
            >
              <FiTrash2 className="text-xs" />
            </button>
          </div>
        </>
      )}
    </motion.div>
  );
}

/* ═══════════════════════════════════════
   Category row card
═══════════════════════════════════════ */
function CategoryCard({
  cat,
  orderIndex,
  forceExpanded,
  isDragged,
  onUpdated,
  onDeleted,
  onSuccess,
  onError,
  onDragStart,
  onDragOver,
  onDrop,
  onDragEnd,
}) {
  const [open, setOpen] = useState(false);
  const [editingName, setEditingName] = useState(false);
  const [addingSub, setAddingSub] = useState(false);
  const [isDraggable, setIsDraggable] = useState(false);
  const [draggedSubId, setDraggedSubId] = useState(null);

  useEffect(() => {
    if (typeof forceExpanded === 'boolean') {
      setOpen(forceExpanded);
    }
  }, [forceExpanded]);

  const saveName = async (name) => {
    try {
      const { data } = await api.put(`/categories/${cat._id}`, { name }, { headers: AUTH() });
      setEditingName(false);
      if (data?.pendingApproval) {
        onSuccess(data.message);
        return;
      }
      onUpdated(data.category);
      onSuccess('Category renamed successfully');
    } catch (err) {
      onError(err.response?.data?.message || 'Update failed');
    }
  };

  const del = async () => {
    if (!confirm(`Delete category "${cat.name}" and all its subcategories?`)) return;
    try {
      const { data } = await api.delete(`/categories/${cat._id}`, { headers: AUTH() });
      if (data?.pendingApproval) {
        onSuccess(data.message);
        return;
      }
      onDeleted(cat._id);
      onSuccess('Category deleted');
    } catch (err) {
      onError(err.response?.data?.message || 'Delete failed');
    }
  };

  const addSub = async (name) => {
    try {
      const { data } = await api.post(`/categories/${cat._id}/subcategories`, { name }, { headers: AUTH() });
      setAddingSub(false);
      if (data?.pendingApproval) {
        onSuccess(data.message);
        return;
      }
      onUpdated(data.category);
      setOpen(true);
      onSuccess(`Added subcategory "${name}"`);
    } catch (err) {
      onError(err.response?.data?.message || 'Failed to add subcategory');
    }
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
    if (!sourceSubId || sourceSubId === targetSubId) {
      setDraggedSubId(null);
      return;
    }

    const sourceIndex = cat.subcategories.findIndex(s => s._id === sourceSubId);
    const targetIndex = cat.subcategories.findIndex(s => s._id === targetSubId);
    if (sourceIndex === -1 || targetIndex === -1) {
      setDraggedSubId(null);
      return;
    }

    const newSubs = [...cat.subcategories];
    const [draggedSub] = newSubs.splice(sourceIndex, 1);
    newSubs.splice(targetIndex, 0, draggedSub);

    const updatedCategory = { ...cat, subcategories: newSubs };
    onUpdated(updatedCategory);

    try {
      const subcategoryIds = newSubs.map(s => s._id);
      const { data } = await api.post(`/categories/${cat._id}/subcategories/reorder`, { subcategoryIds }, { headers: AUTH() });
      if (data?.pendingApproval) {
        onUpdated(cat);
        onSuccess(data.message);
        setDraggedSubId(null);
        return;
      }
      onUpdated(data.category);
      onSuccess('Subcategories reordered successfully');
    } catch (err) {
      onError(err.response?.data?.message || 'Failed to reorder subcategories');
    }
    setDraggedSubId(null);
  };

  const subCount = cat.subcategories?.length || 0;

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
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.98 }}
      className={`bg-white rounded-2xl border overflow-hidden transition-all ${
        isDraggable || isDragged
          ? 'border-primary-400 ring-2 ring-primary-500/20 shadow-md'
          : open
            ? 'border-blue-200/80 shadow-sm'
            : 'border-gray-200/80 hover:border-gray-300 shadow-2xs'
      }`}
    >
      {/* ── Category header row ── */}
      <div className="flex flex-wrap sm:flex-nowrap items-center gap-3 px-4 py-3.5">
        <div className="flex items-center gap-2.5 shrink-0">
          {/* Drag handle */}
          <div
            onMouseDown={() => setIsDraggable(true)}
            onMouseUp={() => setIsDraggable(false)}
            className="cursor-grab active:cursor-grabbing text-gray-300 hover:text-gray-600 transition select-none p-1.5 rounded-lg hover:bg-gray-100"
            title="Drag to reorder category"
          >
            <FiMove className="text-sm" />
          </div>

          {/* Order Number */}
          <span className="w-7 h-7 rounded-lg bg-gray-100 text-gray-600 font-mono text-[11px] font-black flex items-center justify-center">
            #{orderIndex}
          </span>

          {/* Expand toggle */}
          <button
            type="button"
            onClick={() => setOpen(o => !o)}
            className={`w-8 h-8 rounded-xl flex items-center justify-center transition-all ${
              open ? 'bg-blue-50 text-primary-600' : 'bg-gray-50 text-gray-500 hover:bg-gray-100 hover:text-gray-800'
            }`}
            title={open ? 'Collapse subcategories' : 'Expand subcategories'}
          >
            {open ? <FiChevronDown /> : <FiChevronRight />}
          </button>

          {/* Category icon */}
          <div
            className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 shadow-xs"
            style={{ background: 'linear-gradient(135deg,#2563EB,#06B6D4)' }}
          >
            <FiTag className="text-white text-sm" />
          </div>
        </div>

        {/* Category name + quick subcategory preview */}
        <div
          className="flex-1 min-w-0 cursor-pointer"
          onClick={() => {
            if (!editingName) setOpen(o => !o);
          }}
        >
          {editingName ? (
            <div onClick={e => e.stopPropagation()}>
              <InlineEdit value={cat.name} onSave={saveName} onCancel={() => setEditingName(false)} />
            </div>
          ) : (
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-bold text-gray-900 text-sm">{cat.name}</span>
                <span
                  className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${
                    subCount > 0
                      ? 'bg-blue-50 text-blue-700 border-blue-200/80'
                      : 'bg-gray-50 text-gray-500 border-gray-200/80'
                  }`}
                >
                  {subCount} {subCount === 1 ? 'subcategory' : 'subcategories'}
                </span>
              </div>

              {!open && subCount > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {cat.subcategories.slice(0, 5).map(s => (
                    <span
                      key={s._id}
                      className="text-[10px] font-semibold text-gray-600 bg-gray-100/90 px-2 py-0.5 rounded-md"
                    >
                      {s.name}
                    </span>
                  ))}
                  {subCount > 5 && (
                    <span className="text-[10px] font-bold text-primary-600 px-1">
                      +{subCount - 5} more
                    </span>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="flex items-center gap-1.5 shrink-0 ml-auto">
          <button
            type="button"
            onClick={() => {
              setAddingSub(true);
              setOpen(true);
            }}
            title="Add subcategory"
            className="flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold text-white transition-all hover:opacity-90 shadow-xs"
            style={{ background: 'linear-gradient(135deg,#2563EB,#06B6D4)' }}
          >
            <FiPlus className="text-xs" /> Add Sub
          </button>
          <button
            type="button"
            onClick={() => setEditingName(true)}
            title="Rename category"
            className="w-8 h-8 rounded-xl bg-gray-100 text-gray-600 flex items-center justify-center hover:bg-primary-600 hover:text-white transition-colors"
          >
            <FiEdit2 className="text-xs" />
          </button>
          <button
            type="button"
            onClick={del}
            title="Delete category"
            className="w-8 h-8 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center hover:bg-rose-600 hover:text-white transition-colors"
          >
            <FiTrash2 className="text-xs" />
          </button>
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
            transition={{ duration: 0.2, ease: 'easeInOut' }}
            className="overflow-hidden"
          >
            <div className="border-t border-gray-100 px-4 sm:px-6 py-4 bg-gray-50/70 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-black uppercase tracking-wider text-gray-500">
                  Subcategories ({subCount})
                </p>
                {!addingSub && (
                  <button
                    type="button"
                    onClick={() => setAddingSub(true)}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-primary-600 hover:text-primary-700 bg-blue-50 hover:bg-blue-100 px-2.5 py-1 rounded-lg transition-colors"
                  >
                    <FiPlus className="text-xs" /> New Subcategory
                  </button>
                )}
              </div>

              {subCount === 0 && !addingSub ? (
                <div className="rounded-xl border border-dashed border-gray-200 bg-white/70 py-5 text-center">
                  <p className="text-xs text-gray-500 font-medium">
                    No subcategories inside <strong>{cat.name}</strong> yet.
                  </p>
                  <button
                    type="button"
                    onClick={() => setAddingSub(true)}
                    className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-primary-600 hover:underline"
                  >
                    <FiPlus /> Add your first subcategory
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  <AnimatePresence>
                    {cat.subcategories.map((sub, idx) => (
                      <SubRow
                        key={sub._id}
                        sub={sub}
                        index={idx}
                        catId={cat._id}
                        isDragged={draggedSubId === sub._id}
                        onUpdated={onUpdated}
                        onError={onError}
                        onDragStart={handleSubDragStart}
                        onDragOver={handleSubDragOver}
                        onDrop={handleSubDrop}
                        onDragEnd={() => setDraggedSubId(null)}
                      />
                    ))}
                  </AnimatePresence>
                </div>
              )}

              {/* Inline add-sub input */}
              <AnimatePresence>
                {addingSub && (
                  <motion.div
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    className="flex items-center gap-2.5 pt-2 border-t border-gray-200/70"
                  >
                    <span className="text-xs font-bold text-gray-600 shrink-0">New Subcategory:</span>
                    <InlineEdit
                      value=""
                      placeholder="Enter subcategory name…"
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
      if (data?.pendingApproval) {
        onClose();
        return;
      }
      onCreated(data.category);
      onClose();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create category');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/45 z-50 flex items-center justify-center p-4 backdrop-blur-xs">
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="bg-white rounded-2xl shadow-2xl border border-gray-100 w-full max-w-md overflow-hidden"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 bg-gray-50/60">
          <div className="flex items-center gap-2.5">
            <div
              className="w-8 h-8 rounded-xl flex items-center justify-center text-white shadow-xs"
              style={{ background: 'linear-gradient(135deg,#2563EB,#06B6D4)' }}
            >
              <FiTag className="text-sm" />
            </div>
            <div>
              <h2 className="font-display font-bold text-sm text-gray-900">Add New Category</h2>
              <p className="text-[11px] text-gray-400 font-medium">Create a top-level store category</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-xl bg-gray-100 flex items-center justify-center hover:bg-gray-200 text-gray-500 transition-colors"
          >
            <FiX />
          </button>
        </div>

        <form onSubmit={submit} className="p-5 space-y-4">
          {error && (
            <p className="text-xs font-semibold text-rose-600 bg-rose-50 border border-rose-200 px-3 py-2 rounded-xl">
              {error}
            </p>
          )}
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1.5">Category Name *</label>
            <input
              ref={ref}
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="e.g. Arduino, Sensors, 3D Printing…"
              required
              className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium focus:outline-none focus:bg-white focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-gray-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-60 transition-all shadow-xs"
              style={{ background: 'linear-gradient(135deg,#2563EB,#06B6D4)' }}
            >
              {saving ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <FiPlus />}
              Create Category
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
function BadgeCard({ badge, onUpdated, onDeleted, onSuccess, onError }) {
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ name: badge.name, color: badge.color || 'blue' });

  const save = async () => {
    if (!form.name.trim()) return;
    try {
      const { data } = await api.put(`/badges/${badge._id}`, form, { headers: AUTH() });
      setEditing(false);
      if (data?.pendingApproval) {
        onSuccess(data.message);
        return;
      }
      onUpdated(data.badge);
      onSuccess('Badge updated successfully');
    } catch (err) {
      onError(err.response?.data?.message || 'Update failed');
    }
  };

  const del = async () => {
    if (!confirm(`Delete badge "${badge.name}"?`)) return;
    try {
      const { data } = await api.delete(`/badges/${badge._id}`, { headers: AUTH() });
      if (data?.pendingApproval) {
        onSuccess(data.message);
        return;
      }
      onDeleted(badge._id);
      onSuccess('Badge deleted');
    } catch (err) {
      onError(err.response?.data?.message || 'Delete failed');
    }
  };

  const theme = BADGE_THEMES[editing ? form.color : badge.color] || BADGE_THEMES.blue;

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.97 }}
      className={`rounded-2xl border p-4 transition-all flex flex-col justify-between gap-4 ${
        editing
          ? 'bg-blue-50/30 border-primary-300 shadow-sm'
          : 'bg-white border-gray-200/80 hover:border-gray-300 shadow-2xs'
      }`}
    >
      {editing ? (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-wider text-gray-400">Preview</span>
            <span className={`px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider shadow-xs ${theme.pill}`}>
              {form.name.trim() || 'Badge'}
            </span>
          </div>

          <input
            value={form.name}
            onChange={e => setForm({ ...form, name: e.target.value })}
            placeholder="Badge text..."
            className="w-full px-3 py-2 text-xs font-bold border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 bg-white"
          />

          <div className="flex items-center gap-2">
            {['blue', 'red', 'green'].map(c => (
              <button
                key={c}
                type="button"
                onClick={() => setForm({ ...form, color: c })}
                className={`flex-1 py-1.5 rounded-xl text-[11px] font-bold transition-all capitalize border ${
                  form.color === c
                    ? BADGE_THEMES[c].pill + ' border-transparent shadow-xs'
                    : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
                }`}
              >
                {c}
              </button>
            ))}
          </div>

          <div className="flex justify-end gap-1.5 pt-2 border-t border-gray-200/70">
            <button
              type="button"
              onClick={() => {
                setEditing(false);
                setForm({ name: badge.name, color: badge.color || 'blue' });
              }}
              className="px-3 py-1.5 rounded-xl bg-gray-100 text-gray-600 text-xs font-bold hover:bg-gray-200 transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={save}
              className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 transition-colors flex items-center gap-1"
            >
              <FiCheck className="text-xs" /> Save
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-2 min-w-0">
              <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider shadow-xs ${theme.pill}`}>
                {badge.name}
              </span>
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-gray-500">
                <span className={`w-2 h-2 rounded-full ${theme.dot}`} />
                <span>{theme.label}</span>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setEditing(true)}
                title="Edit badge"
                className="w-8 h-8 rounded-xl bg-gray-100 text-gray-600 flex items-center justify-center hover:bg-primary-600 hover:text-white transition-colors"
              >
                <FiEdit2 className="text-xs" />
              </button>
              <button
                type="button"
                onClick={del}
                title="Delete badge"
                className="w-8 h-8 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center hover:bg-rose-600 hover:text-white transition-colors"
              >
                <FiTrash2 className="text-xs" />
              </button>
            </div>
          </div>

          <div className="pt-2.5 border-t border-gray-100 flex items-center justify-between text-[11px] text-gray-400 font-medium">
            <span>Selectable in Add / Edit Product</span>
            <span className={`px-2 py-0.5 rounded-md border text-[10px] font-bold ${theme.soft}`}>
              Active
            </span>
          </div>
        </>
      )}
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
      if (data?.pendingApproval) {
        onClose();
        return;
      }
      onCreated(data.badge);
      onClose();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create badge');
    } finally {
      setSaving(false);
    }
  };

  const activeTheme = BADGE_THEMES[color] || BADGE_THEMES.blue;

  return (
    <div className="fixed inset-0 bg-black/45 z-50 flex items-center justify-center p-4 backdrop-blur-xs">
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="bg-white rounded-2xl shadow-2xl border border-gray-100 w-full max-w-md overflow-hidden"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 bg-gray-50/60">
          <div className="flex items-center gap-2.5">
            <div
              className="w-8 h-8 rounded-xl flex items-center justify-center text-white shadow-xs"
              style={{ background: 'linear-gradient(135deg,#2563EB,#06B6D4)' }}
            >
              <FiAward className="text-sm" />
            </div>
            <div>
              <h2 className="font-display font-bold text-sm text-gray-900">Add Custom Badge</h2>
              <p className="text-[11px] text-gray-400 font-medium">Highlight deals, arrivals, or tags on product cards</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-xl bg-gray-100 flex items-center justify-center hover:bg-gray-200 text-gray-500 transition-colors"
          >
            <FiX />
          </button>
        </div>

        <form onSubmit={submit} className="p-5 space-y-4">
          {error && (
            <p className="text-xs font-semibold text-rose-600 bg-rose-50 border border-rose-200 px-3 py-2 rounded-xl">
              {error}
            </p>
          )}

          {/* Live Preview Strip */}
          <div className="flex items-center justify-between p-3 rounded-xl bg-gray-50 border border-gray-200/70">
            <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400">Live Preview</span>
            <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider shadow-xs ${activeTheme.pill}`}>
              {name.trim() || 'Sample Badge'}
            </span>
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1.5">Badge Text *</label>
            <input
              ref={ref}
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="e.g. Sale, Hot, Best Seller…"
              required
              className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium focus:outline-none focus:bg-white focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 mb-2">Badge Color Theme *</label>
            <div className="grid grid-cols-3 gap-2.5">
              {['blue', 'red', 'green'].map(c => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  className={`px-3 py-2.5 rounded-xl text-xs font-bold transition-all capitalize border ${
                    color === c
                      ? BADGE_THEMES[c].pill + ' border-transparent shadow-sm'
                      : 'bg-gray-50 text-gray-600 border-gray-200 hover:bg-gray-100'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-gray-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-60 transition-all shadow-xs"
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
  const [activeTab, setActiveTab] = useState('categories'); // 'categories' | 'badges'
  const [categories, setCategories] = useState([]);
  const [badges, setBadges] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [showAddBadge, setShowAddBadge] = useState(false);
  const [toast, setToast] = useState(null); // { msg, type }
  const [categoriesPage, setCategoriesPage] = useState(1);
  const [badgesPage, setBadgesPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(25);
  const [expandAllState, setExpandAllState] = useState(undefined);
  const [draggedCategoryId, setDraggedCategoryId] = useState(null);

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
    } catch {
      setCategories([]);
    }
  }, []);

  const fetchBadges = useCallback(async () => {
    try {
      const { data } = await api.get('/badges');
      setBadges(data.badges || []);
    } catch {
      setBadges([]);
    }
  }, []);

  const loadAll = useCallback(async () => {
    setLoading(true);
    await Promise.all([fetchCategories(), fetchBadges()]);
    setLoading(false);
  }, [fetchCategories, fetchBadges]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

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
    if (!sourceId || sourceId === targetId) {
      setDraggedCategoryId(null);
      return;
    }

    const sourceIndex = categories.findIndex(c => c._id === sourceId);
    const targetIndex = categories.findIndex(c => c._id === targetId);
    if (sourceIndex === -1 || targetIndex === -1) {
      setDraggedCategoryId(null);
      return;
    }

    const prevCategories = categories;
    const newCategories = [...categories];
    const [draggedItem] = newCategories.splice(sourceIndex, 1);
    newCategories.splice(targetIndex, 0, draggedItem);

    setCategories(newCategories);

    try {
      const categoryIds = newCategories.map(c => c._id);
      const { data } = await api.post('/categories/reorder', { categoryIds }, { headers: AUTH() });
      if (data?.pendingApproval) {
        setCategories(prevCategories);
        notify(data.message, 'success');
        setDraggedCategoryId(null);
        return;
      }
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

  const handleCreated = (cat) => {
    setCategories(prev => [...prev, cat]);
    notify(`Created category "${cat.name}"`, 'success');
  };

  // Badge list handlers
  const handleBadgeUpdated = (updated) =>
    setBadges(prev => prev.map(b => b._id === updated._id ? updated : b));

  const handleBadgeDeleted = (id) =>
    setBadges(prev => prev.filter(b => b._id !== id));

  const handleBadgeCreated = (badge) => {
    setBadges(prev => [...prev, badge]);
    notify(`Created badge "${badge.name}"`, 'success');
  };

  const filteredCategories = categories.filter(c =>
    c.name.toLowerCase().includes(search.toLowerCase()) ||
    c.subcategories.some(s => s.name.toLowerCase().includes(search.toLowerCase()))
  );

  const filteredBadges = badges.filter(b =>
    b.name.toLowerCase().includes(search.toLowerCase())
  );

  const totalSubcategories = categories.reduce((a, c) => a + (c.subcategories?.length || 0), 0);

  const catTotalPages = Math.max(1, Math.ceil(filteredCategories.length / itemsPerPage));
  const safeCatPage = Math.min(categoriesPage, catTotalPages);
  const badgeTotalPages = Math.max(1, Math.ceil(filteredBadges.length / itemsPerPage));
  const safeBadgePage = Math.min(badgesPage, badgeTotalPages);

  const handleExportCategoriesExcel = ({ filteredRecords, dateTag }) => {
    const categoryRows = filteredRecords.map((cat, idx) => [
      idx + 1,
      cat.name || '',
      cat.subcategories?.length || 0,
      (cat.subcategories || []).map(s => s.name).join(', '),
      cat.isActive === false ? 'Inactive' : 'Active',
      formatExcelDateTime(cat.createdAt),
      formatExcelDateTime(cat.updatedAt),
    ]);

    const subRows = [];
    filteredRecords.forEach(cat => {
      (cat.subcategories || []).forEach((sub, sIdx) => {
        subRows.push([
          cat.name || '',
          sIdx + 1,
          sub.name || '',
        ]);
      });
    });

    downloadExcelWorkbook({
      filename: `categories_${dateTag}.xlsx`,
      sheets: [
        {
          name: 'Categories',
          columns: [
            { label: 'Order #' },
            { label: 'Category Name' },
            { label: 'Subcategories Count' },
            { label: 'Subcategories' },
            { label: 'Status' },
            { label: 'Created Date' },
            { label: 'Updated Date' },
          ],
          rows: categoryRows,
        },
        {
          name: 'Subcategories',
          columns: [
            { label: 'Category Name' },
            { label: 'Sub Order #' },
            { label: 'Subcategory Name' },
          ],
          rows: subRows,
        },
      ],
    });
    notify(`Downloaded ${filteredRecords.length} categories to Excel`, 'success');
  };

  const handleExportBadgesExcel = ({ filteredRecords, dateTag }) => {
    const badgeRows = filteredRecords.map((b, idx) => [
      idx + 1,
      b.name || '',
      (b.color || 'blue').toUpperCase(),
      formatExcelDateTime(b.createdAt),
      formatExcelDateTime(b.updatedAt),
    ]);

    downloadExcelWorkbook({
      filename: `product_badges_${dateTag}.xlsx`,
      sheets: [
        {
          name: 'Product Badges',
          columns: [
            { label: '#' },
            { label: 'Badge Name' },
            { label: 'Color Theme' },
            { label: 'Created Date' },
            { label: 'Updated Date' },
          ],
          rows: badgeRows,
        },
      ],
    });
    notify(`Downloaded ${filteredRecords.length} badges to Excel`, 'success');
  };

  return (
    <div className="min-h-screen bg-gray-50/50 flex flex-col w-full">
      <AdminHeader title="Category & Badges" />

      <div className="p-4 sm:p-6 w-full flex-1 flex flex-col space-y-5">
        {/* ── Toast notification ── */}
        <AnimatePresence>
          {toast && (
            <motion.div
              initial={{ opacity: 0, y: -16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -16 }}
              className={`fixed top-5 right-5 z-50 px-4 py-3 rounded-2xl shadow-xl text-xs font-bold flex items-center gap-2 ${
                toast.type === 'error' ? 'bg-rose-600 text-white' : 'bg-emerald-600 text-white'
              }`}
            >
              {toast.type === 'error' ? <FiX /> : <FiCheck />}
              {toast.msg}
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── Top Summary KPI Cards ── */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <button
            type="button"
            onClick={() => { setActiveTab('categories'); setSearch(''); }}
            className={`text-left bg-white rounded-2xl p-4 sm:p-5 border transition-all shadow-xs flex items-center justify-between ${
              activeTab === 'categories'
                ? 'border-blue-300 ring-2 ring-blue-500/10'
                : 'border-gray-200/80 hover:border-blue-200'
            }`}
          >
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400">Categories</p>
              <p className="font-display font-black text-2xl text-gray-900 mt-0.5">{categories.length}</p>
              <p className="text-[11px] font-semibold text-blue-600 mt-0.5">Store catalog sections</p>
            </div>
            <div
              className="w-11 h-11 rounded-2xl flex items-center justify-center text-white shadow-xs shrink-0"
              style={{ background: 'linear-gradient(135deg,#2563EB,#06B6D4)' }}
            >
              <FiLayers className="text-lg" />
            </div>
          </button>

          <button
            type="button"
            onClick={() => { setActiveTab('categories'); setSearch(''); }}
            className="text-left bg-white rounded-2xl p-4 sm:p-5 border border-gray-200/80 hover:border-indigo-200 transition-all shadow-xs flex items-center justify-between"
          >
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400">Subcategories</p>
              <p className="font-display font-black text-2xl text-gray-900 mt-0.5">{totalSubcategories}</p>
              <p className="text-[11px] font-semibold text-indigo-600 mt-0.5">Nested product filters</p>
            </div>
            <div
              className="w-11 h-11 rounded-2xl flex items-center justify-center text-white shadow-xs shrink-0"
              style={{ background: 'linear-gradient(135deg,#6366F1,#8B5CF6)' }}
            >
              <FiTag className="text-lg" />
            </div>
          </button>

          <button
            type="button"
            onClick={() => { setActiveTab('badges'); setSearch(''); }}
            className={`text-left bg-white rounded-2xl p-4 sm:p-5 border transition-all shadow-xs flex items-center justify-between ${
              activeTab === 'badges'
                ? 'border-emerald-300 ring-2 ring-emerald-500/10'
                : 'border-gray-200/80 hover:border-emerald-200'
            }`}
          >
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400">Product Badges</p>
              <p className="font-display font-black text-2xl text-gray-900 mt-0.5">{badges.length}</p>
              <p className="text-[11px] font-semibold text-emerald-600 mt-0.5">Promotional product tags</p>
            </div>
            <div
              className="w-11 h-11 rounded-2xl flex items-center justify-center text-white shadow-xs shrink-0"
              style={{ background: 'linear-gradient(135deg,#10B981,#059669)' }}
            >
              <FiAward className="text-lg" />
            </div>
          </button>
        </div>

        {/* ── Tabs & Control Bar ── */}
        <div className="bg-white rounded-2xl border border-gray-200/80 p-3 sm:p-4 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Pill Tab Switcher */}
          <div className="flex items-center gap-2 bg-gray-100 p-1 rounded-xl w-full lg:w-auto overflow-x-auto">
            <button
              type="button"
              onClick={() => { setActiveTab('categories'); setSearch(''); }}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-extrabold transition-all shrink-0 ${
                activeTab === 'categories'
                  ? 'text-white shadow-sm'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
              style={activeTab === 'categories' ? { background: 'linear-gradient(135deg,#2563EB,#06B6D4)' } : {}}
            >
              <FiLayers className="text-sm" />
              <span>Categories &amp; Subcategories</span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                  activeTab === 'categories' ? 'bg-white/20 text-white' : 'bg-white text-gray-700'
                }`}
              >
                {categories.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => { setActiveTab('badges'); setSearch(''); }}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-extrabold transition-all shrink-0 ${
                activeTab === 'badges'
                  ? 'text-white shadow-sm'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
              style={activeTab === 'badges' ? { background: 'linear-gradient(135deg,#2563EB,#06B6D4)' } : {}}
            >
              <FiAward className="text-sm" />
              <span>Product Badges</span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                  activeTab === 'badges' ? 'bg-white/20 text-white' : 'bg-white text-gray-700'
                }`}
              >
                {badges.length}
              </span>
            </button>
          </div>

          {/* Search & Actions */}
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 flex-1 lg:justify-end">
            <div className="relative flex-1 lg:max-w-xs min-w-[200px]">
              <FiSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-sm" />
              <input
                className="w-full pl-9 pr-8 py-2 bg-gray-50/80 border border-gray-200 rounded-xl text-xs font-semibold text-gray-800 placeholder-gray-400 focus:outline-none focus:bg-white focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all"
                placeholder={activeTab === 'categories' ? 'Search categories or subcategories…' : 'Search custom badges…'}
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 text-xs"
                >
                  <FiX />
                </button>
              )}
            </div>

            {activeTab === 'categories' && filteredCategories.length > 0 && (
              <button
                type="button"
                onClick={() => setExpandAllState(prev => !prev)}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold transition-colors shrink-0"
              >
                {expandAllState ? <FiMinimize2 className="text-xs" /> : <FiMaximize2 className="text-xs" />}
                <span>{expandAllState ? 'Collapse All' : 'Expand All'}</span>
              </button>
            )}

            {activeTab === 'categories' ? (
              <AdminExcelExport
                records={filteredCategories}
                dateFieldOptions={[
                  { key: 'created', label: 'Created Date', getDate: r => r.createdAt },
                  { key: 'updated', label: 'Updated Date', getDate: r => r.updatedAt || r.createdAt },
                ]}
                onExport={handleExportCategoriesExcel}
                itemLabel="categories"
              />
            ) : (
              <AdminExcelExport
                records={filteredBadges}
                dateFieldOptions={[
                  { key: 'created', label: 'Created Date', getDate: r => r.createdAt },
                  { key: 'updated', label: 'Updated Date', getDate: r => r.updatedAt || r.createdAt },
                ]}
                onExport={handleExportBadgesExcel}
                itemLabel="badges"
              />
            )}

            {activeTab === 'categories' ? (
              <button
                type="button"
                onClick={() => setShowAdd(true)}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-white text-xs font-bold transition-all hover:opacity-90 shadow-xs shrink-0"
                style={{ background: 'linear-gradient(135deg,#2563EB,#06B6D4)' }}
              >
                <FiPlus className="text-sm" /> Add Category
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setShowAddBadge(true)}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-white text-xs font-bold transition-all hover:opacity-90 shadow-xs shrink-0"
                style={{ background: 'linear-gradient(135deg,#2563EB,#06B6D4)' }}
              >
                <FiPlus className="text-sm" /> Add Badge
              </button>
            )}
          </div>
        </div>

        {/* ── Full-Height Main Container Card ── */}
        <div className="bg-white rounded-2xl border border-gray-200/80 shadow-xs overflow-hidden flex-1 flex flex-col w-full">
          {loading ? (
            <div className="flex-1 flex items-center justify-center py-20">
              <RoboLoader size="lg" label="Loading categories & badges..." />
            </div>
          ) : activeTab === 'categories' ? (
            filteredCategories.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center py-20 px-4 text-center text-gray-400">
                <div className="w-16 h-16 rounded-2xl bg-blue-50 text-blue-500 flex items-center justify-center text-2xl mb-3">
                  <FiLayers />
                </div>
                <p className="font-bold text-sm text-gray-700">
                  {search ? 'No categories match your search' : 'No categories yet'}
                </p>
                <p className="text-xs text-gray-400 mt-1">
                  {search ? 'Try clearing or changing your search keyword.' : 'Click "Add Category" to organize your storefront catalog.'}
                </p>
              </div>
            ) : (
              <>
                <div className="px-5 py-3 bg-gray-50/70 border-b border-gray-100 flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-gray-500">
                  <span>
                    Click any category to manage its subcategories, or drag{' '}
                    <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-white border border-gray-200 text-gray-700 font-bold">
                      <FiMove className="inline mr-1 text-[10px]" /> Reorder
                    </span>{' '}
                    to change storefront display order.
                  </span>
                  <span className="text-gray-400">
                    Showing <strong className="text-gray-700">{filteredCategories.length}</strong> categories
                  </span>
                </div>

                <div className="p-4 sm:p-5 space-y-3 flex-1">
                  <AnimatePresence>
                    {filteredCategories
                      .slice((safeCatPage - 1) * itemsPerPage, safeCatPage * itemsPerPage)
                      .map((cat, idx) => (
                        <CategoryCard
                          key={cat._id}
                          cat={cat}
                          orderIndex={(safeCatPage - 1) * itemsPerPage + idx + 1}
                          forceExpanded={expandAllState}
                          isDragged={draggedCategoryId === cat._id}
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

                <AdminPagination
                  currentPage={safeCatPage}
                  totalItems={filteredCategories.length}
                  itemsPerPage={itemsPerPage}
                  onPageChange={setCategoriesPage}
                  onItemsPerPageChange={setItemsPerPage}
                  itemLabel="categories"
                />
              </>
            )
          ) : filteredBadges.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center py-20 px-4 text-center text-gray-400">
              <div className="w-16 h-16 rounded-2xl bg-emerald-50 text-emerald-500 flex items-center justify-center text-2xl mb-3">
                <FiAward />
              </div>
              <p className="font-bold text-sm text-gray-700">
                {search ? 'No custom badges match your search' : 'No custom badges yet'}
              </p>
              <p className="text-xs text-gray-400 mt-1">
                {search ? 'Try clearing your search filter.' : 'Click "Add Badge" to create promotional labels for your products.'}
              </p>
            </div>
          ) : (
            <>
              <div className="px-5 py-3 bg-gray-50/70 border-b border-gray-100 flex items-center justify-between text-[11px] font-semibold text-gray-500">
                <span>Custom badges can be assigned to any product inside the Products Catalog editor.</span>
                <span className="text-gray-400">
                  Total: <strong className="text-gray-700">{filteredBadges.length}</strong> badges
                </span>
              </div>

              <div className="p-4 sm:p-5 flex-1">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                  <AnimatePresence>
                    {filteredBadges
                      .slice((safeBadgePage - 1) * itemsPerPage, safeBadgePage * itemsPerPage)
                      .map(badge => (
                        <BadgeCard
                          key={badge._id}
                          badge={badge}
                          onUpdated={handleBadgeUpdated}
                          onDeleted={handleBadgeDeleted}
                          onSuccess={msg => notify(msg, 'success')}
                          onError={msg => notify(msg, 'error')}
                        />
                      ))}
                  </AnimatePresence>
                </div>
              </div>

              <AdminPagination
                currentPage={safeBadgePage}
                totalItems={filteredBadges.length}
                itemsPerPage={itemsPerPage}
                onPageChange={setBadgesPage}
                onItemsPerPageChange={setItemsPerPage}
                itemLabel="badges"
              />
            </>
          )}
        </div>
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
