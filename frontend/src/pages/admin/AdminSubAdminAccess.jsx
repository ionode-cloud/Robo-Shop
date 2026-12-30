import { useState, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  FiSearch,
  FiCheck,
  FiX,
  FiEye,
  FiClock,
  FiCheckCircle,
  FiXCircle,
  FiShield,
  FiRefreshCw,
  FiCalendar,
} from 'react-icons/fi';
import api from '../../lib/api';
import { getSocket } from '../../lib/socket';
import AdminHeader from '../../components/admin/AdminHeader';
import AdminPagination from '../../components/admin/AdminPagination';
import AdminExcelExport from '../../components/admin/AdminExcelExport';
import RoboLoader from '../../components/ui/RoboLoader';
import {
  downloadExcelWorkbook,
  filterRecordsByDate,
  formatExcelDateTime,
  toLocalDateInputValue,
} from '../../utils/excelExport';

function ActionBadge({ action }) {
  const act = String(action || '').toUpperCase();
  const isDelete = act.includes('DELETE') || act.includes('REMOVE');
  const isCreate = act.includes('ADD') || act.includes('CREATE');
  const style = isDelete
    ? 'bg-red-100 text-red-700'
    : isCreate
      ? 'bg-emerald-100 text-emerald-700'
      : 'bg-blue-100 text-blue-700';

  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${style}`}>
      {action || 'Modify'}
    </span>
  );
}

function RequestDetailsModal({ request, processingId, onClose, onApprove, onReject }) {
  const [reviewNote, setReviewNote] = useState(request?.reviewNote || '');

  if (!request) return null;
  const isPending = request.status === 'pending';
  const busy = processingId === request._id;

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="bg-white rounded-2xl shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 shrink-0">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-display font-bold text-base text-gray-900 flex items-center gap-2">
                <FiShield className="text-amber-500" />
                {isPending ? 'Sub Admin Modification Details' : 'Sub Admin History Record'}
              </h2>
              {!isPending && (
                <span
                  className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                    request.status === 'approved'
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-red-100 text-red-700'
                  }`}
                >
                  {request.status === 'approved' ? 'Approved & Applied' : 'Rejected'}
                </span>
              )}
            </div>
            <p className="text-xs text-gray-500 mt-0.5">
              Sub Admin: <span className="font-semibold text-gray-800">{request.subAdminName}</span> ({request.subAdminEmail})
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-gray-100 flex items-center justify-center hover:bg-gray-200 transition-colors"
          >
            <FiX />
          </button>
        </div>

        <div className="p-6 overflow-y-auto flex-1 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-gray-50 rounded-xl p-3 border border-gray-100">
              <div className="text-[10px] font-bold uppercase text-gray-400">Module</div>
              <div className="text-xs font-bold text-gray-900 mt-1">{request.module || request.tabKey}</div>
            </div>
            <div className="bg-gray-50 rounded-xl p-3 border border-gray-100">
              <div className="text-[10px] font-bold uppercase text-gray-400">Action</div>
              <div className="mt-1"><ActionBadge action={request.action} /></div>
            </div>
            <div className="bg-gray-50 rounded-xl p-3 border border-gray-100">
              <div className="text-[10px] font-bold uppercase text-gray-400">Requested Date</div>
              <div className="text-xs font-semibold text-gray-800 mt-1">
                {formatExcelDateTime(request.createdAt)}
              </div>
            </div>
            <div className="bg-gray-50 rounded-xl p-3 border border-gray-100">
              <div className="text-[10px] font-bold uppercase text-gray-400">
                {isPending ? 'Status' : 'Permission Date'}
              </div>
              <div className="text-xs font-semibold text-gray-800 mt-1">
                {isPending
                  ? 'Waiting for Admin'
                  : formatExcelDateTime(request.reviewedAt || request.updatedAt)}
              </div>
              {!isPending && (
                <div className="text-[11px] text-gray-400 mt-0.5">
                  By: {request.reviewedByName || 'Admin'}
                </div>
              )}
            </div>
          </div>

          <div className="bg-gray-50 rounded-xl p-3 border border-gray-100">
            <div className="text-[10px] font-bold uppercase text-gray-400">Target / Endpoint</div>
            <div className="text-xs font-semibold text-gray-900 mt-1 break-all">
              {request.targetLabel || '—'}
            </div>
            <div className="text-[11px] font-mono text-gray-500 mt-0.5">
              {request.method} {request.apiPath}
            </div>
            {!isPending && request.reviewNote && (
              <div className="text-xs text-gray-700 mt-2 pt-2 border-t border-gray-200">
                <span className="font-semibold">Admin Note:</span> {request.reviewNote}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="border border-blue-100 bg-blue-50/30 rounded-xl p-4">
              <h3 className="text-xs font-bold text-blue-900 mb-2">
                {isPending ? 'Requested Changes (Payload)' : 'Submitted Changes (Payload)'}
              </h3>
              <pre className="text-[11px] font-mono text-gray-700 bg-white border border-blue-100 rounded-lg p-3 max-h-64 overflow-auto whitespace-pre-wrap break-words">
                {JSON.stringify(request.payload ?? {}, null, 2)}
              </pre>
            </div>

            <div className="border border-gray-200 bg-gray-50/50 rounded-xl p-4">
              <h3 className="text-xs font-bold text-gray-800 mb-2">Previous Record Snapshot</h3>
              <pre className="text-[11px] font-mono text-gray-700 bg-white border border-gray-200 rounded-lg p-3 max-h-64 overflow-auto whitespace-pre-wrap break-words">
                {request.previousSnapshot ? JSON.stringify(request.previousSnapshot, null, 2) : 'No prior snapshot recorded.'}
              </pre>
            </div>
          </div>

          {isPending && (
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1.5">
                Admin Permission Note (optional)
              </label>
              <input
                type="text"
                value={reviewNote}
                onChange={(e) => setReviewNote(e.target.value)}
                placeholder="e.g. Verified product pricing / Approved order status change"
                className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
              />
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3 px-6 py-4 border-t border-gray-100 bg-gray-50/50 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 text-sm font-semibold transition-colors"
          >
            Close
          </button>
          {isPending && (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={() => onReject(request._id, reviewNote)}
                className="px-4 py-2 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 text-sm font-bold flex items-center gap-1.5 transition-colors disabled:opacity-50"
              >
                <FiX /> Reject
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => onApprove(request._id, reviewNote)}
                className="px-5 py-2 rounded-lg text-white text-sm font-bold flex items-center gap-1.5 transition-all hover:opacity-90 disabled:opacity-50 shadow-sm"
                style={{ background: 'linear-gradient(135deg,#059669,#10B981)' }}
              >
                <FiCheck /> {busy ? 'Applying...' : 'Give Permission & Apply'}
              </button>
            </>
          )}
        </div>
      </motion.div>
    </div>
  );
}

export default function AdminSubAdminAccess() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = searchParams.get('tab') === 'history' ? 'history' : 'pending';
  const todayStr = toLocalDateInputValue(new Date());

  const [activeTab, setActiveTab] = useState(initialTab); // 'pending' | 'history'
  const [allRequests, setAllRequests] = useState([]);
  const [counts, setCounts] = useState({ pending: 0, approved: 0, rejected: 0, total: 0 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [processingId, setProcessingId] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(25);

  // History calendar & status filters
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'approved' | 'rejected'
  const [dateMode, setDateMode] = useState('all'); // 'all' | 'single' | 'range'
  const [dateField, setDateField] = useState('reviewedAt'); // 'reviewedAt' | 'createdAt'
  const [singleDate, setSingleDate] = useState(todayStr);
  const [fromDate, setFromDate] = useState(todayStr);
  const [toDate, setToDate] = useState(todayStr);

  useEffect(() => {
    const paramTab = searchParams.get('tab');
    if (paramTab === 'history' || paramTab === 'pending') {
      setActiveTab(paramTab);
    }
  }, [searchParams]);

  const switchSectionTab = (tab) => {
    setActiveTab(tab);
    setCurrentPage(1);
    setSearchParams(tab === 'history' ? { tab: 'history' } : {}, { replace: true });
  };

  const fetchAllRequests = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/admin/subadmin-requests?status=all');
      setAllRequests(data.requests || []);
      setCounts(data.counts || { pending: 0, approved: 0, rejected: 0, total: 0 });
    } catch {
      setAllRequests([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAllRequests();
    const socket = getSocket();
    socket.on('subadmin_requests_update', fetchAllRequests);
    return () => {
      socket.off('subadmin_requests_update', fetchAllRequests);
    };
  }, []);

  useEffect(() => {
    setCurrentPage(1);
  }, [activeTab, search, statusFilter, dateMode, dateField, singleDate, fromDate, toDate]);

  const handleApprove = async (id, reviewNote = '') => {
    setProcessingId(id);
    setFeedback(null);
    try {
      const { data } = await api.post(`/admin/subadmin-requests/${id}/approve`, { reviewNote });
      setFeedback({ type: 'success', text: data?.message || 'Permission granted and change applied.' });
      setSelectedRequest(null);
      await fetchAllRequests();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err.response?.data?.message || 'Failed to apply approved Sub Admin modification.',
      });
    } finally {
      setProcessingId(null);
    }
  };

  const handleReject = async (id, reviewNote = '') => {
    setProcessingId(id);
    setFeedback(null);
    try {
      const { data } = await api.post(`/admin/subadmin-requests/${id}/reject`, { reviewNote });
      setFeedback({ type: 'success', text: data?.message || 'Sub Admin modification rejected.' });
      setSelectedRequest(null);
      await fetchAllRequests();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err.response?.data?.message || 'Failed to reject request.',
      });
    } finally {
      setProcessingId(null);
    }
  };

  const applyPreset = (preset) => {
    const now = new Date();
    const today = toLocalDateInputValue(now);

    if (preset === 'all') {
      setDateMode('all');
      return;
    }
    if (preset === 'today') {
      setDateMode('single');
      setSingleDate(today);
      return;
    }
    if (preset === '7d') {
      const start = new Date(now);
      start.setDate(start.getDate() - 6);
      setDateMode('range');
      setFromDate(toLocalDateInputValue(start));
      setToDate(today);
      return;
    }
    if (preset === 'month') {
      const start = new Date(now.getFullYear(), now.getMonth(), 1);
      setDateMode('range');
      setFromDate(toLocalDateInputValue(start));
      setToDate(today);
    }
  };

  const isRangeInvalid =
    activeTab === 'history' && dateMode === 'range' && fromDate && toDate && fromDate > toDate;

  const pendingItems = useMemo(
    () => allRequests.filter((r) => r.status === 'pending'),
    [allRequests]
  );

  const historyItems = useMemo(
    () => allRequests.filter((r) => r.status === 'approved' || r.status === 'rejected'),
    [allRequests]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();

    if (activeTab === 'pending') {
      if (!q) return pendingItems;
      return pendingItems.filter((r) =>
        [r.subAdminName, r.subAdminEmail, r.module, r.action, r.targetLabel, r.apiPath]
          .some((v) => String(v || '').toLowerCase().includes(q))
      );
    }

    if (isRangeInvalid) return [];

    const byDate = filterRecordsByDate(historyItems, {
      mode: dateMode,
      singleDate,
      fromDate,
      toDate,
      getDate: (rec) =>
        dateField === 'createdAt' ? rec.createdAt : (rec.reviewedAt || rec.updatedAt || rec.createdAt),
    });

    const byStatus =
      statusFilter === 'all' ? byDate : byDate.filter((r) => r.status === statusFilter);

    if (!q) return byStatus;

    return byStatus.filter((r) =>
      [r.subAdminName, r.subAdminEmail, r.reviewedByName, r.module, r.action, r.targetLabel, r.reviewNote]
        .some((v) => String(v || '').toLowerCase().includes(q))
    );
  }, [
    activeTab,
    pendingItems,
    historyItems,
    search,
    isRangeInvalid,
    dateMode,
    dateField,
    singleDate,
    fromDate,
    toDate,
    statusFilter,
  ]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / itemsPerPage));
  const safePage = Math.min(currentPage, totalPages);
  const pageItems = filtered.slice((safePage - 1) * itemsPerPage, safePage * itemsPerPage);

  const handleExport = (exportRecords, { dateTag }) => {
    if (activeTab === 'pending') {
      downloadExcelWorkbook({
        filename: `subadmin_pending_access_${dateTag}`,
        sheets: [
          {
            name: 'Pending Requests',
            columns: [
              { label: 'Requested Date' },
              { label: 'Sub Admin Name' },
              { label: 'Sub Admin Email' },
              { label: 'Module' },
              { label: 'Action' },
              { label: 'Target / Details' },
              { label: 'API Path' },
              { label: 'Payload JSON' },
            ],
            rows: exportRecords.map((r) => [
              formatExcelDateTime(r.createdAt),
              r.subAdminName || '—',
              r.subAdminEmail || '—',
              r.module || r.tabKey || '—',
              r.action || '—',
              r.targetLabel || '—',
              `${r.method || ''} ${r.apiPath || ''}`.trim(),
              JSON.stringify(r.payload ?? {}),
            ]),
          },
        ],
      });
      return;
    }

    downloadExcelWorkbook({
      filename: `subadmin_permission_history_${dateTag}`,
      sheets: [
        {
          name: 'Sub Admin History',
          columns: [
            { label: 'Permission Date' },
            { label: 'Requested Date' },
            { label: 'Status' },
            { label: 'Sub Admin Name' },
            { label: 'Sub Admin Email' },
            { label: 'Module' },
            { label: 'Action' },
            { label: 'Modification Details' },
            { label: 'Approved / Rejected By' },
            { label: 'Review Note' },
          ],
          rows: exportRecords.map((r) => [
            formatExcelDateTime(r.reviewedAt || r.updatedAt),
            formatExcelDateTime(r.createdAt),
            r.status === 'approved' ? 'Approved' : 'Rejected',
            r.subAdminName || '—',
            r.subAdminEmail || '—',
            r.module || r.tabKey || '—',
            r.action || '—',
            r.targetLabel || '—',
            r.reviewedByName || '—',
            r.reviewNote || '—',
          ]),
        },
      ],
    });
  };

  return (
    <div className="min-h-screen bg-gray-50/50 flex flex-col w-full">
      <AdminHeader title="SubAdmin Access" />
      <div className="p-4 sm:p-6 w-full flex-1 flex flex-col gap-5">
        {/* Stats Row */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <button
            type="button"
            onClick={() => switchSectionTab('pending')}
            className={`text-left bg-white rounded-2xl border p-4 shadow-sm flex items-center justify-between transition-all ${
              activeTab === 'pending'
                ? 'border-amber-400 ring-2 ring-amber-500/20'
                : 'border-amber-100 hover:border-amber-300'
            }`}
          >
            <div>
              <div className="text-xs font-semibold text-gray-500">Waiting for Permission</div>
              <div className="text-2xl font-display font-bold text-amber-600 mt-1">{counts.pending}</div>
            </div>
            <div className="w-11 h-11 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center text-xl">
              <FiClock />
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              switchSectionTab('history');
              setStatusFilter('approved');
            }}
            className={`text-left bg-white rounded-2xl border p-4 shadow-sm flex items-center justify-between transition-all ${
              activeTab === 'history' && statusFilter === 'approved'
                ? 'border-emerald-400 ring-2 ring-emerald-500/20'
                : 'border-emerald-100 hover:border-emerald-300'
            }`}
          >
            <div>
              <div className="text-xs font-semibold text-gray-500">Approved & Applied</div>
              <div className="text-2xl font-display font-bold text-emerald-600 mt-1">{counts.approved}</div>
            </div>
            <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center text-xl">
              <FiCheckCircle />
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              switchSectionTab('history');
              setStatusFilter('rejected');
            }}
            className={`text-left bg-white rounded-2xl border p-4 shadow-sm flex items-center justify-between transition-all ${
              activeTab === 'history' && statusFilter === 'rejected'
                ? 'border-red-400 ring-2 ring-red-500/20'
                : 'border-red-100 hover:border-red-300'
            }`}
          >
            <div>
              <div className="text-xs font-semibold text-gray-500">Rejected Requests</div>
              <div className="text-2xl font-display font-bold text-red-600 mt-1">{counts.rejected}</div>
            </div>
            <div className="w-11 h-11 rounded-xl bg-red-50 text-red-500 flex items-center justify-center text-xl">
              <FiXCircle />
            </div>
          </button>
        </div>

        {/* Sub-Tabs Inside SubAdmin Access: Pending Permission vs Sub Admin History */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-white rounded-2xl border border-gray-100 shadow-sm px-4 py-3">
          <div className="flex items-center gap-2 bg-gray-100 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => switchSectionTab('pending')}
              className={`px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-2 transition-all ${
                activeTab === 'pending'
                  ? 'bg-white text-gray-900 shadow-sm'
                  : 'text-gray-500 hover:text-gray-800'
              }`}
            >
              <FiShield className={activeTab === 'pending' ? 'text-amber-500' : ''} />
              <span>Pending Requests</span>
              <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-700">
                {counts.pending}
              </span>
            </button>

            <button
              type="button"
              onClick={() => switchSectionTab('history')}
              className={`px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-2 transition-all ${
                activeTab === 'history'
                  ? 'bg-white text-gray-900 shadow-sm'
                  : 'text-gray-500 hover:text-gray-800'
              }`}
            >
              <FiCalendar className={activeTab === 'history' ? 'text-blue-600' : ''} />
              <span>Sub Admin History</span>
              <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-blue-100 text-blue-700">
                {counts.approved + counts.rejected}
              </span>
            </button>
          </div>

          <div className="flex items-center gap-2.5 ml-auto">
            <button
              type="button"
              onClick={fetchAllRequests}
              className="px-3.5 py-2 rounded-lg bg-white border border-gray-200 text-gray-700 text-xs font-semibold hover:bg-gray-50 flex items-center gap-1.5"
            >
              <FiRefreshCw className="text-sm" /> Refresh
            </button>
            <AdminExcelExport
              records={filtered}
              dateFieldOptions={
                activeTab === 'history'
                  ? [
                      { key: 'reviewedAt', label: 'Permission Date', getDate: (r) => r.reviewedAt || r.updatedAt },
                      { key: 'createdAt', label: 'Requested Date', getDate: (r) => r.createdAt },
                    ]
                  : [{ key: 'createdAt', label: 'Requested Date', getDate: (r) => r.createdAt }]
              }
              onExport={handleExport}
              itemLabel={activeTab === 'pending' ? 'pending requests' : 'history records'}
            />
          </div>
        </div>

        {feedback && (
          <div
            className={`px-4 py-3 rounded-xl text-xs font-semibold flex items-center justify-between border ${
              feedback.type === 'error'
                ? 'bg-red-50 border-red-200 text-red-700'
                : 'bg-emerald-50 border-emerald-200 text-emerald-800'
            }`}
          >
            <span>{feedback.text}</span>
            <button type="button" onClick={() => setFeedback(null)} className="ml-4 hover:opacity-70">
              <FiX />
            </button>
          </div>
        )}

        {/* Toolbar + Calendar (for History tab) */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[220px] max-w-sm">
              <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm" />
              <input
                className="w-full pl-9 pr-4 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                placeholder={
                  activeTab === 'pending'
                    ? 'Search Sub Admin name, module, item...'
                    : 'Search Sub Admin, action, reviewer note...'
                }
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            {activeTab === 'history' && (
              <>
                <div className="flex items-center bg-gray-100 p-1 rounded-xl">
                  {[
                    { key: 'all', label: `All (${counts.approved + counts.rejected})` },
                    { key: 'approved', label: `Approved (${counts.approved})` },
                    { key: 'rejected', label: `Rejected (${counts.rejected})` },
                  ].map((st) => (
                    <button
                      key={st.key}
                      type="button"
                      onClick={() => setStatusFilter(st.key)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                        statusFilter === st.key
                          ? 'bg-white text-gray-900 shadow-sm'
                          : 'text-gray-500 hover:text-gray-800'
                      }`}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>

                <select
                  value={dateField}
                  onChange={(e) => setDateField(e.target.value)}
                  className="px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-xs font-semibold text-gray-700 focus:outline-none focus:border-blue-500"
                >
                  <option value="reviewedAt">Filter by: Permission Date</option>
                  <option value="createdAt">Filter by: Requested Date</option>
                </select>
              </>
            )}
          </div>

          {activeTab === 'history' && (
            <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-gray-100">
              <div className="flex items-center gap-1.5">
                <FiCalendar className="text-blue-600 mr-1" />
                {[
                  { key: 'all', label: 'All Dates' },
                  { key: 'single', label: 'Single Date' },
                  { key: 'range', label: 'Date Range' },
                ].map((m) => (
                  <button
                    key={m.key}
                    type="button"
                    onClick={() => setDateMode(m.key)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
                      dateMode === m.key
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              {dateMode === 'single' && (
                <div className="flex items-center gap-2">
                  <label className="text-xs font-semibold text-gray-500">Select Date:</label>
                  <input
                    type="date"
                    value={singleDate}
                    onChange={(e) => setSingleDate(e.target.value)}
                    className="px-3 py-1.5 bg-white border border-gray-300 rounded-lg text-xs font-semibold text-gray-800 focus:outline-none focus:border-blue-500"
                  />
                </div>
              )}

              {dateMode === 'range' && (
                <div className="flex flex-wrap items-center gap-2">
                  <label className="text-xs font-semibold text-gray-500">From:</label>
                  <input
                    type="date"
                    value={fromDate}
                    onChange={(e) => setFromDate(e.target.value)}
                    className="px-3 py-1.5 bg-white border border-gray-300 rounded-lg text-xs font-semibold text-gray-800 focus:outline-none focus:border-blue-500"
                  />
                  <label className="text-xs font-semibold text-gray-500">To:</label>
                  <input
                    type="date"
                    value={toDate}
                    onChange={(e) => setToDate(e.target.value)}
                    className="px-3 py-1.5 bg-white border border-gray-300 rounded-lg text-xs font-semibold text-gray-800 focus:outline-none focus:border-blue-500"
                  />
                  {isRangeInvalid && (
                    <span className="text-xs font-semibold text-red-500">
                      From date must be before To date
                    </span>
                  )}
                </div>
              )}

              <div className="flex items-center gap-1.5 ml-auto flex-wrap">
                {[
                  { key: 'today', label: 'Today' },
                  { key: '7d', label: 'Last 7 Days' },
                  { key: 'month', label: 'This Month' },
                  { key: 'all', label: 'Clear Calendar' },
                ].map((preset) => (
                  <button
                    key={preset.key}
                    type="button"
                    onClick={() => applyPreset(preset.key)}
                    className="px-2.5 py-1 rounded-md bg-gray-100 hover:bg-gray-200 text-gray-700 text-[11px] font-semibold transition-colors"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Table */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden flex-1 flex flex-col w-full">
          {loading ? (
            <div className="flex-1 flex items-center justify-center py-12">
              <RoboLoader size="lg" label="Loading Sub Admin access records..." />
            </div>
          ) : activeTab === 'pending' ? (
            <>
              <div className="overflow-x-auto flex-1">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50 border-b border-gray-100 text-xs text-gray-400 uppercase tracking-wide">
                    <tr>
                      {['Sub Admin', 'Module / Tab', 'Action', 'Modification Details', 'Requested Date', 'Permission'].map((h) => (
                        <th key={h} className="text-left px-5 py-3 font-semibold">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {pageItems.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="text-center py-14 text-gray-400 text-sm">
                          No pending Sub Admin permission requests.
                        </td>
                      </tr>
                    ) : (
                      pageItems.map((req) => (
                        <motion.tr
                          key={req._id}
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          className="hover:bg-gray-50/50 transition-colors"
                        >
                          <td className="px-5 py-3.5">
                            <div className="flex items-center gap-3">
                              <div
                                className="w-8 h-8 rounded-full flex items-center justify-center text-white font-bold text-xs shrink-0"
                                style={{ background: 'linear-gradient(135deg,#F59E0B,#F97316)' }}
                              >
                                {req.subAdminName?.[0]?.toUpperCase() || 'S'}
                              </div>
                              <div>
                                <div className="font-semibold text-gray-900">{req.subAdminName}</div>
                                <div className="text-[11px] text-gray-400">{req.subAdminEmail}</div>
                              </div>
                            </div>
                          </td>

                          <td className="px-5 py-3.5">
                            <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-semibold">
                              {req.module || req.tabKey}
                            </span>
                          </td>

                          <td className="px-5 py-3.5">
                            <ActionBadge action={req.action} />
                          </td>

                          <td className="px-5 py-3.5 max-w-xs">
                            <div className="font-semibold text-gray-800 truncate" title={req.targetLabel}>
                              {req.targetLabel || '—'}
                            </div>
                            <div className="text-[11px] font-mono text-gray-400 truncate">
                              {req.method} {req.apiPath}
                            </div>
                          </td>

                          <td className="px-5 py-3.5 text-xs text-gray-500 whitespace-nowrap">
                            {formatExcelDateTime(req.createdAt)}
                          </td>

                          <td className="px-5 py-3.5">
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setSelectedRequest(req)}
                                className="px-3 py-1.5 rounded-lg bg-blue-50 text-blue-600 hover:bg-blue-100 text-xs font-semibold flex items-center gap-1 transition-colors"
                              >
                                <FiEye className="text-xs" /> View Details
                              </button>
                              <button
                                type="button"
                                disabled={processingId === req._id}
                                onClick={() => handleApprove(req._id)}
                                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1 transition-colors disabled:opacity-50"
                              >
                                <FiCheck className="text-xs" /> Give Permission
                              </button>
                              <button
                                type="button"
                                disabled={processingId === req._id}
                                onClick={() => handleReject(req._id)}
                                className="px-3 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 text-xs font-bold flex items-center gap-1 transition-colors disabled:opacity-50"
                              >
                                <FiX className="text-xs" /> Reject
                              </button>
                            </div>
                          </td>
                        </motion.tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              <AdminPagination
                currentPage={safePage}
                totalItems={filtered.length}
                itemsPerPage={itemsPerPage}
                onPageChange={setCurrentPage}
                onItemsPerPageChange={setItemsPerPage}
                itemLabel="pending requests"
              />
            </>
          ) : (
            <>
              <div className="overflow-x-auto flex-1">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50 border-b border-gray-100 text-xs text-gray-400 uppercase tracking-wide">
                    <tr>
                      {['Permission Date', 'Sub Admin', 'Module & Action', 'Details', 'Status & Admin', 'View'].map((h) => (
                        <th key={h} className="text-left px-5 py-3 font-semibold">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {pageItems.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="text-center py-14 text-gray-400 text-sm">
                          No Sub Admin history records found for the selected filter.
                        </td>
                      </tr>
                    ) : (
                      pageItems.map((rec) => {
                        const approved = rec.status === 'approved';
                        return (
                          <motion.tr
                            key={rec._id}
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            className="hover:bg-gray-50/50 transition-colors"
                          >
                            <td className="px-5 py-3.5 text-xs whitespace-nowrap">
                              <div className="font-semibold text-gray-900">
                                {formatExcelDateTime(rec.reviewedAt || rec.updatedAt)}
                              </div>
                              <div className="text-[11px] text-gray-400 mt-0.5">
                                Req: {formatExcelDateTime(rec.createdAt)}
                              </div>
                            </td>

                            <td className="px-5 py-3.5">
                              <div className="font-semibold text-gray-900">{rec.subAdminName}</div>
                              <div className="text-[11px] text-gray-400">{rec.subAdminEmail}</div>
                            </td>

                            <td className="px-5 py-3.5">
                              <div className="flex flex-col gap-1 items-start">
                                <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-xs font-semibold">
                                  {rec.module || rec.tabKey}
                                </span>
                                <ActionBadge action={rec.action} />
                              </div>
                            </td>

                            <td className="px-5 py-3.5 max-w-xs">
                              <div className="font-semibold text-gray-800 truncate" title={rec.targetLabel}>
                                {rec.targetLabel || '—'}
                              </div>
                              {rec.reviewNote ? (
                                <div className="text-[11px] text-gray-500 truncate mt-0.5" title={rec.reviewNote}>
                                  Note: {rec.reviewNote}
                                </div>
                              ) : (
                                <div className="text-[11px] font-mono text-gray-400 truncate mt-0.5">
                                  {rec.method} {rec.apiPath}
                                </div>
                              )}
                            </td>

                            <td className="px-5 py-3.5">
                              <div className="flex flex-col gap-1 items-start">
                                <span
                                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                                    approved
                                      ? 'bg-emerald-100 text-emerald-700'
                                      : 'bg-red-100 text-red-700'
                                  }`}
                                >
                                  {approved ? <FiCheckCircle className="text-[11px]" /> : <FiXCircle className="text-[11px]" />}
                                  {approved ? 'Approved' : 'Rejected'}
                                </span>
                                <span className="text-[11px] text-gray-400">
                                  By: {rec.reviewedByName || 'Admin'}
                                </span>
                              </div>
                            </td>

                            <td className="px-5 py-3.5">
                              <button
                                type="button"
                                onClick={() => setSelectedRequest(rec)}
                                className="px-3 py-1.5 rounded-lg bg-blue-50 text-blue-600 hover:bg-blue-100 text-xs font-semibold flex items-center gap-1 transition-colors"
                              >
                                <FiEye className="text-xs" /> Details
                              </button>
                            </td>
                          </motion.tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              <AdminPagination
                currentPage={safePage}
                totalItems={filtered.length}
                itemsPerPage={itemsPerPage}
                onPageChange={setCurrentPage}
                onItemsPerPageChange={setItemsPerPage}
                itemLabel="history records"
              />
            </>
          )}
        </div>
      </div>

      {selectedRequest && (
        <RequestDetailsModal
          request={selectedRequest}
          processingId={processingId}
          onClose={() => setSelectedRequest(null)}
          onApprove={handleApprove}
          onReject={handleReject}
        />
      )}
    </div>
  );
}
