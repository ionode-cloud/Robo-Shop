import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { FiSearch, FiTrash2, FiMail, FiCalendar, FiUser, FiPhone, FiEye, FiX } from 'react-icons/fi';
import AdminHeader from '../../components/admin/AdminHeader';
import AdminPagination from '../../components/admin/AdminPagination';
import AdminExcelExport from '../../components/admin/AdminExcelExport';
import { downloadExcelWorkbook, formatExcelDateTime } from '../../utils/excelExport';
import api from '../../lib/api';
import { getSocket } from '../../lib/socket';
import RoboLoader from '../../components/ui/RoboLoader';

const AUTH = () => ({ 'X-Auth-Scope': 'admin' });

export default function AdminContact() {
  const [contacts, setContacts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [toast, setToast] = useState(null);
  const [selectedMessage, setSelectedMessage] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(25);

  const notify = (msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3500);
  };

  const getMobileNumber = (c) => {
    if (c.phone) return c.phone;
    if (c.message && c.message.includes('Mobile Number:')) {
      const match = c.message.match(/Mobile Number:\s*([^\n\r]+)/i);
      if (match && match[1]) return match[1].trim();
    }
    return '';
  };

  const fetchContacts = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/contact', { headers: AUTH() });
      setContacts(data.contacts || []);
    } catch (err) {
      notify(err.response?.data?.message || 'Failed to load bulk order requests', 'error');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchContacts();

    // Listen for live contact updates via Socket.IO
    const socket = getSocket();
    socket.on('contacts_update', fetchContacts);
    return () => {
      socket.off('contacts_update', fetchContacts);
    };
  }, [fetchContacts]);

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this submission?')) return;
    try {
      const { data } = await api.delete(`/contact/${id}`, { headers: AUTH() });
      if (data?.pendingApproval) {
        notify(data.message || 'Delete request submitted for Admin approval.');
        return;
      }
      notify('Submission deleted successfully');
      setContacts(prev => prev.filter(c => c._id !== id));
      if (selectedMessage?._id === id) {
        setSelectedMessage(null);
      }
    } catch (err) {
      notify(err.response?.data?.message || 'Failed to delete submission', 'error');
    }
  };

  const filteredContacts = contacts.filter(c => {
    const mob = getMobileNumber(c);
    const q = search.toLowerCase();
    return (
      c.name.toLowerCase().includes(q) ||
      c.email.toLowerCase().includes(q) ||
      mob.toLowerCase().includes(q) ||
      c.subject.toLowerCase().includes(q) ||
      c.message.toLowerCase().includes(q)
    );
  });

  const totalPages = Math.max(1, Math.ceil(filteredContacts.length / itemsPerPage));
  const safePage = Math.min(currentPage, totalPages);
  const pagedContacts = filteredContacts.slice((safePage - 1) * itemsPerPage, safePage * itemsPerPage);

  useEffect(() => {
    setCurrentPage(1);
  }, [search]);

  const handleExportContactsExcel = ({ filteredRecords, dateTag }) => {
    const rows = filteredRecords.map((c, idx) => [
      idx + 1,
      formatExcelDateTime(c.createdAt),
      c.name || '',
      c.email || '',
      getMobileNumber(c) || '—',
      c.subject || '',
      c.message || '',
    ]);

    downloadExcelWorkbook({
      filename: `bulk_order_inquiries_${dateTag}.xlsx`,
      sheets: [
        {
          name: 'Bulk Order Inquiries',
          columns: [
            { label: '#' },
            { label: 'Inquiry Date' },
            { label: 'Sender Name' },
            { label: 'Email' },
            { label: 'Mobile Number' },
            { label: 'Subject' },
            { label: 'Message' },
          ],
          rows,
        },
      ],
    });
    notify(`Downloaded ${filteredRecords.length} inquiries to Excel`);
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col w-full">
      <AdminHeader title="Bulk Order Inquiries" />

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

      <div className="flex-1 flex flex-col p-4 sm:p-6 w-full">
        {/* Statistics and Toolbar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <div className="flex items-center gap-4">
            <div className="bg-white px-4 py-2 rounded-2xl border border-gray-100 shadow-sm flex items-center gap-2">
              <span className="text-gray-400 font-medium text-sm">Total Bulk Order Inquiries:</span>
              <strong className="text-primary-600 text-base font-bold">{contacts.length}</strong>
            </div>
            {search && (
              <div className="bg-blue-50 text-blue-600 px-3 py-1 rounded-xl text-xs font-semibold">
                Found {filteredContacts.length} matches
              </div>
            )}
          </div>

          <div className="flex flex-wrap sm:flex-nowrap items-center gap-3 w-full md:w-auto justify-end">
            <div className="relative flex-1 md:w-72">
              <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm" />
              <input
                className="w-full pl-9 pr-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-400 transition-all shadow-sm"
                placeholder="Search name, mobile, email, message..."
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
            </div>
            <AdminExcelExport
              records={filteredContacts}
              getDate={c => c.createdAt}
              onExport={handleExportContactsExcel}
              itemLabel="inquiries"
            />
          </div>
        </div>

        {/* Content list */}
        {loading ? (
          <div className="flex items-center justify-center py-24">
            <RoboLoader size="lg" label="Loading inquiries..." />
          </div>
        ) : filteredContacts.length === 0 ? (
          <div className="bg-white rounded-3xl border border-gray-100 p-16 flex-1 flex flex-col items-center justify-center text-center text-gray-400 shadow-sm">
            <div className="w-16 h-16 bg-gray-50 rounded-2xl flex items-center justify-center mx-auto mb-4 text-gray-300">
              <FiMail className="text-3xl" />
            </div>
            <p className="font-semibold text-gray-600">
              {search ? 'No requests match your search filter' : 'No bulk order inquiries yet'}
            </p>
            <p className="text-xs text-gray-400 mt-1">
              {search ? 'Try adjusting your search terms' : 'Quotations and bulk order requests submitted from the front-end will appear here'}
            </p>
          </div>
        ) : (
          <div className="bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden w-full flex-1 flex flex-col">
            <div className="overflow-x-auto w-full flex-1">
              <table className="w-full border-collapse text-left min-w-[850px]">
                <thead>
                  <tr className="bg-gray-50/75 border-b border-gray-100 text-xs font-bold text-gray-500 uppercase tracking-wider">
                    <th className="p-4 pl-6">Date</th>
                    <th className="p-4">Sender</th>
                    <th className="p-4">Mobile No</th>
                    <th className="p-4">Subject</th>
                    <th className="p-4">Message Snippet</th>
                    <th className="p-4 pr-6 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 text-sm text-gray-700">
                  <AnimatePresence initial={false}>
                    {pagedContacts.map(c => {
                      const mob = getMobileNumber(c);
                      return (
                        <motion.tr
                          key={c._id}
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          exit={{ opacity: 0 }}
                          className="hover:bg-gray-50/50 transition-colors"
                        >
                          <td className="p-4 pl-6 whitespace-nowrap text-xs text-gray-400">
                            <div className="flex items-center gap-1.5">
                              <FiCalendar className="shrink-0" />
                              {new Date(c.createdAt).toLocaleDateString(undefined, {
                                month: 'short',
                                day: 'numeric',
                                year: 'numeric',
                              })}
                            </div>
                          </td>
                          <td className="p-4 whitespace-nowrap">
                            <div>
                              <div className="font-bold text-gray-800 flex items-center gap-1">
                                <FiUser className="text-gray-400 text-xs shrink-0" />
                                {c.name}
                              </div>
                              <a
                                href={`mailto:${c.email}`}
                                className="text-xs text-blue-500 hover:underline block mt-0.5"
                              >
                                {c.email}
                              </a>
                            </div>
                          </td>
                          <td className="p-4 whitespace-nowrap">
                            {mob ? (
                              <a
                                href={`tel:${mob.replace(/\s+/g, '')}`}
                                className="text-xs font-mono font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 px-2.5 py-1 rounded-lg border border-emerald-100/80 inline-flex items-center gap-1.5 transition-colors"
                              >
                                <FiPhone className="text-emerald-500 text-xs shrink-0" />
                                {mob}
                              </a>
                            ) : (
                              <span className="text-xs text-gray-400 font-mono">—</span>
                            )}
                          </td>
                          <td className="p-4 font-semibold text-gray-800 max-w-[180px] truncate">
                            {c.subject}
                          </td>
                          <td className="p-4 text-gray-500 max-w-[300px] truncate">
                            {c.message}
                          </td>
                          <td className="p-4 pr-6 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-2">
                              <button
                                onClick={() => setSelectedMessage(c)}
                                className="p-2 rounded-xl bg-blue-50 text-blue-600 hover:bg-blue-100 transition-colors"
                                title="Read Message Detail"
                              >
                                <FiEye className="text-sm" />
                              </button>
                              <button
                                onClick={() => handleDelete(c._id)}
                                className="p-2 rounded-xl bg-rose-50 text-rose-600 hover:bg-rose-100 transition-colors"
                                title="Delete Message"
                              >
                                <FiTrash2 className="text-sm" />
                              </button>
                            </div>
                          </td>
                        </motion.tr>
                      );
                    })}
                  </AnimatePresence>
                </tbody>
              </table>
            </div>

            <AdminPagination
              currentPage={safePage}
              totalItems={filteredContacts.length}
              itemsPerPage={itemsPerPage}
              onPageChange={setCurrentPage}
              onItemsPerPageChange={setItemsPerPage}
              itemLabel="inquiries"
            />
          </div>
        )}
      </div>

      {/* Message Viewer Modal */}
      <AnimatePresence>
        {selectedMessage && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-3xl max-w-lg w-full overflow-hidden shadow-2xl border border-gray-100"
            >
              <div className="p-5 border-b border-gray-100 flex items-center justify-between bg-gradient-to-r from-blue-50 to-cyan-50/50">
                <div className="flex items-center gap-2 text-primary-600">
                  <FiMail className="text-lg" />
                  <h3 className="font-display font-bold text-gray-800 text-base">
                    Bulk Order Inquiry Detail
                  </h3>
                </div>
                <button
                  onClick={() => setSelectedMessage(null)}
                  className="w-8 h-8 rounded-xl bg-white shadow-sm flex items-center justify-center text-gray-400 hover:text-gray-600 border border-gray-100 transition-colors"
                >
                  <FiX />
                </button>
              </div>

              <div className="p-6 space-y-4">
                <div className="grid grid-cols-2 gap-4 text-xs">
                  <div>
                    <span className="text-gray-400 font-semibold block uppercase">Sender</span>
                    <span className="font-bold text-gray-800 text-sm mt-0.5 block">
                      {selectedMessage.name}
                    </span>
                  </div>
                  <div>
                    <span className="text-gray-400 font-semibold block uppercase">Date Received</span>
                    <span className="font-medium text-gray-700 mt-0.5 block">
                      {new Date(selectedMessage.createdAt).toLocaleString()}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4 text-xs">
                  <div>
                    <span className="text-gray-400 font-semibold block uppercase">Email Address</span>
                    <a
                      href={`mailto:${selectedMessage.email}`}
                      className="font-semibold text-blue-600 hover:underline text-sm mt-0.5 inline-block"
                    >
                      {selectedMessage.email}
                    </a>
                  </div>
                  <div>
                    <span className="text-gray-400 font-semibold block uppercase">Mobile Number</span>
                    {getMobileNumber(selectedMessage) ? (
                      <a
                        href={`tel:${getMobileNumber(selectedMessage).replace(/\s+/g, '')}`}
                        className="font-semibold font-mono text-emerald-700 hover:underline text-sm mt-0.5 inline-flex items-center gap-1"
                      >
                        <FiPhone className="text-emerald-500 text-xs" />
                        {getMobileNumber(selectedMessage)}
                      </a>
                    ) : (
                      <span className="text-gray-400 font-mono text-xs mt-0.5 block">—</span>
                    )}
                  </div>
                </div>

                <div>
                  <span className="text-gray-400 font-semibold block text-xs uppercase">Subject</span>
                  <p className="font-bold text-gray-800 text-sm mt-0.5">
                    {selectedMessage.subject}
                  </p>
                </div>

                <div className="border-t border-gray-100 pt-4">
                  <span className="text-gray-400 font-semibold block text-xs uppercase mb-2">Message</span>
                  <div className="bg-gray-50 rounded-2xl p-4 border border-gray-100 text-gray-700 text-sm leading-relaxed whitespace-pre-wrap max-h-60 overflow-y-auto">
                    {selectedMessage.message}
                  </div>
                </div>
              </div>

              <div className="p-4 bg-gray-50/50 border-t border-gray-100 flex justify-end gap-2">
                <button
                  onClick={() => handleDelete(selectedMessage._id)}
                  className="px-4 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 font-semibold text-xs transition-colors flex items-center gap-1.5"
                >
                  <FiTrash2 /> Delete Submission
                </button>
                <button
                  onClick={() => setSelectedMessage(null)}
                  className="px-4 py-2 rounded-xl bg-white hover:bg-gray-100 text-gray-700 border border-gray-200 font-semibold text-xs transition-colors"
                >
                  Close
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
