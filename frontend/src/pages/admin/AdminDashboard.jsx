import { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { FiUsers, FiBox, FiShoppingBag, FiDollarSign, FiClock, FiDownload, FiTrendingUp } from 'react-icons/fi';
import api from '../../lib/api';
import { getSocket } from '../../lib/socket';
import AdminHeader from '../../components/admin/AdminHeader';
import AdminPagination from '../../components/admin/AdminPagination';
import RoboLoader from '../../components/ui/RoboLoader';

const STATUS_COLORS = {
  Placed:'bg-blue-100 text-blue-700', Confirmed:'bg-blue-100 text-blue-700',
  Processing:'bg-amber-100 text-amber-700', Shipped:'bg-amber-100 text-amber-700',
  Delivered:'bg-green-100 text-green-700', Cancelled:'bg-red-100 text-red-700',
};

function StatCard({ icon: Icon, label, value, sub, gradient, delay }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay }}
      className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm relative overflow-hidden"
    >
      <div className="absolute -top-4 -right-4 w-20 h-20 rounded-full opacity-10"
        style={{ background: gradient }} />
      <div className="flex items-start justify-between">
        <div>
          <p className="text-[11px] text-gray-400 font-semibold uppercase tracking-wide mb-1">{label}</p>
          <p className="font-display font-black text-2xl text-gray-900">{value}</p>
          {sub && <p className="text-[11px] text-gray-400 mt-0.5">{sub}</p>}
        </div>
        <div className="w-10 h-10 rounded-xl flex items-center justify-center text-white shadow"
          style={{ background: gradient }}>
          <Icon className="text-base" />
        </div>
      </div>
    </motion.div>
  );
}

/* ───────────────────────────────────────────
   CUSTOM REVENUE BAR CHART
 ─────────────────────────────────────────── */
function RevenueChart({ data, monthsRange, onRangeChange, onDownload, loading }) {
  if (!data) return null;
  const hasData = data && data.length > 0;

  const maxVal = hasData ? Math.max(...data.map(d => Number(d.revenue) || 0), 1000) : 1000;
  const height = 180;
  const width = 450;
  const paddingLeft = 55;
  const paddingRight = 15;
  const paddingTop = 25;
  const paddingBottom = 25;

  const chartWidth = width - paddingLeft - paddingRight;
  const chartHeight = height - paddingTop - paddingBottom;

  const barWidth = 28;
  const colCount = data.length;
  const gap = (chartWidth - colCount * barWidth) / (colCount - 1 || 1);

  return (
    <div className="bg-white border border-gray-100 rounded-2xl p-5 shadow-sm space-y-4">
      {/* Header controls inside card */}
      <div className="flex items-center justify-between gap-2 border-b border-gray-50 pb-3 flex-wrap">
        <div>
          <h3 className="font-display font-bold text-xs text-gray-400 uppercase tracking-wider">
            Total Revenue Trend
          </h3>
          <p className="text-[9px] text-gray-400">Total gross earnings aggregated from store orders</p>
        </div>
        
        <div className="flex items-center gap-2">
          {/* Months Range Dropdown Selector */}
          <select
            value={monthsRange}
            onChange={(e) => onRangeChange(Number(e.target.value))}
            className="text-[11px] bg-gray-50 border border-gray-200 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 font-bold text-gray-600 cursor-pointer transition-all"
          >
            <option value={3}>Last 3 Months</option>
            <option value={6}>Last 6 Months</option>
            <option value={12}>Last 12 Months</option>
          </select>

          {/* Download Revenue data button */}
          <button
            onClick={onDownload}
            title="Download Revenue Report (.CSV)"
            className="p-2 bg-gray-50 border border-gray-200 rounded-lg text-gray-600 hover:bg-gray-100 transition-colors duration-200 flex items-center justify-center shrink-0"
          >
            <FiDownload className="text-xs" />
          </button>
        </div>
      </div>

      <div className="relative">
        {loading ? (
          <div className="flex items-center justify-center h-[130px] w-full">
            <RoboLoader size="sm" label="" />
          </div>
        ) : (
          <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto">
            <defs>
              <linearGradient id="barGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#2563EB" />
                <stop offset="100%" stopColor="#06B6D4" />
              </linearGradient>
            </defs>

            {/* Grid lines */}
            {[0, 0.25, 0.5, 0.75, 1].map((ratio, i) => {
              const y = paddingTop + chartHeight * (1 - ratio);
              return (
                <g key={i}>
                  <line x1={paddingLeft} y1={y} x2={width - paddingRight} y2={y} stroke="#f1f5f9" strokeWidth="1.5" strokeDasharray="3 3" />
                  <text x={paddingLeft - 8} y={y + 3.5} textAnchor="end" className="text-[10px] font-semibold fill-gray-400">
                    ₹{Math.round((maxVal * ratio) / 1000)}K
                  </text>
                </g>
              );
            })}

            {/* Bars */}
            {hasData && data.map((item, i) => {
              const barHeight = (item.revenue / maxVal) * chartHeight;
              const x = paddingLeft + i * (barWidth + gap);
              const y = paddingTop + chartHeight - barHeight;

              return (
                <g key={i} className="group cursor-pointer">
                  {/* Bar */}
                  <rect
                    x={x}
                    y={y}
                    width={barWidth}
                    height={Math.max(barHeight, 4)}
                    rx="4"
                    ry="4"
                    fill="url(#barGrad)"
                    className="transition-all duration-300 hover:brightness-105"
                  />
                  
                  {/* Hover value label */}
                  <text
                    x={x + barWidth / 2}
                    y={y - 6}
                    textAnchor="middle"
                    className="text-[9px] font-bold fill-primary-600 opacity-0 group-hover:opacity-100 transition-opacity duration-200"
                  >
                    ₹{item.revenue.toLocaleString('en-IN')}
                  </text>

                  {/* X Axis Label */}
                  <text
                    x={x + barWidth / 2}
                    y={height - 6}
                    textAnchor="middle"
                    className="text-[9px] font-bold fill-gray-400 uppercase tracking-wider"
                  >
                    {item.month.split(' ')[0]}
                  </text>
                </g>
              );
            })}
          </svg>
        )}
      </div>
    </div>
  );
}

/* ───────────────────────────────────────────
   CUSTOM PRODUCTS SOLD AREA/LINE CHART
 ─────────────────────────────────────────── */
function ProductsSoldChart({ data, monthsRange, onRangeChange, onDownload, loading }) {
  if (!data) return null;
  const hasData = data && data.length > 0;

  const maxVal = hasData ? Math.max(...data.map(d => Number(d.sold) || 0), 10) : 10;
  const height = 180;
  const width = 450;
  const paddingLeft = 45;
  const paddingRight = 15;
  const paddingTop = 25;
  const paddingBottom = 25;

  const chartWidth = width - paddingLeft - paddingRight;
  const chartHeight = height - paddingTop - paddingBottom;

  // Compute points coordinates safely
  const points = hasData ? data.filter(item => item && item.sold !== undefined).map((item, i, arr) => {
    const x = paddingLeft + i * (chartWidth / (arr.length - 1 || 1));
    const y = paddingTop + chartHeight - ((item.sold || 0) / maxVal) * chartHeight;
    return { x, y, label: item.sold || 0, month: item.month || '' };
  }) : [];

  // Construct SVG Path safely
  const linePath = points.length > 0 ? points.map((p, i) => p ? `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}` : '').filter(Boolean).join(' ') : '';
  const areaPath = (points.length > 0 && points[0] && points[points.length - 1]) 
    ? `${linePath} L ${points[points.length - 1].x} ${paddingTop + chartHeight} L ${points[0].x} ${paddingTop + chartHeight} Z` 
    : '';

  return (
    <div className="bg-white border border-gray-100 rounded-2xl p-5 shadow-sm space-y-4">
      {/* Header controls inside card */}
      <div className="flex items-center justify-between gap-2 border-b border-gray-50 pb-3 flex-wrap">
        <div>
          <h3 className="font-display font-bold text-xs text-gray-400 uppercase tracking-wider">
            Products Sold Trend
          </h3>
          <p className="text-[9px] text-gray-400">Total quantity unit volume dispatched</p>
        </div>
        
        <div className="flex items-center gap-2">
          {/* Months Range Dropdown Selector */}
          <select
            value={monthsRange}
            onChange={(e) => onRangeChange(Number(e.target.value))}
            className="text-[11px] bg-gray-50 border border-gray-200 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 font-bold text-gray-600 cursor-pointer transition-all"
          >
            <option value={3}>Last 3 Months</option>
            <option value={6}>Last 6 Months</option>
            <option value={12}>Last 12 Months</option>
          </select>

          {/* Download Sold products data button */}
          <button
            onClick={onDownload}
            title="Download Sold Units Report (.CSV)"
            className="p-2 bg-gray-50 border border-gray-200 rounded-lg text-gray-600 hover:bg-gray-100 transition-colors duration-200 flex items-center justify-center shrink-0"
          >
            <FiDownload className="text-xs" />
          </button>
        </div>
      </div>

      <div className="relative">
        {loading ? (
          <div className="flex items-center justify-center h-[130px] w-full">
            <RoboLoader size="sm" label="" />
          </div>
        ) : (
          <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto">
            <defs>
              <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#8B5CF6" stopOpacity="0.25" />
                <stop offset="100%" stopColor="#8B5CF6" stopOpacity="0.00" />
              </linearGradient>
            </defs>

            {/* Grid lines */}
            {[0, 0.25, 0.5, 0.75, 1].map((ratio, i) => {
              const y = paddingTop + chartHeight * (1 - ratio);
              return (
                <g key={i}>
                  <line x1={paddingLeft} y1={y} x2={width - paddingRight} y2={y} stroke="#f1f5f9" strokeWidth="1.5" strokeDasharray="3 3" />
                  <text x={paddingLeft - 8} y={y + 3.5} textAnchor="end" className="text-[10px] font-semibold fill-gray-400">
                    {Math.round(maxVal * ratio)}
                  </text>
                </g>
              );
            })}

            {/* Filled Area */}
            <path d={areaPath} fill="url(#areaGrad)" />

            {/* Glowing Line */}
            <path d={linePath} fill="none" stroke="#8B5CF6" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />

            {/* Interactive dots and text labels */}
            {points.map((p, i) => (
              <g key={i} className="group cursor-pointer">
                {/* Pulse circle on hover */}
                <circle cx={p.x} cy={p.y} r="8" fill="#8B5CF6" className="opacity-0 group-hover:opacity-20 transition-opacity duration-200" />
                
                {/* Center dot */}
                <circle cx={p.x} cy={p.y} r="4.5" fill="#ffffff" stroke="#8B5CF6" strokeWidth="2.5" />

                {/* Tooltip value */}
                <text
                  x={p.x}
                  y={p.y - 8}
                  textAnchor="middle"
                  className="text-[9px] font-bold fill-purple-600 opacity-0 group-hover:opacity-100 transition-opacity duration-200"
                >
                  {p.label} units
                </text>

                {/* X Axis label */}
                <text
                  x={p.x}
                  y={height - 6}
                  textAnchor="middle"
                  className="text-[9px] font-bold fill-gray-400 uppercase tracking-wider"
                >
                  {p.month.split(' ')[0]}
                </text>
              </g>
            ))}
          </svg>
        )}
      </div>
    </div>
  );
}

export default function AdminDashboard() {
  const [stats, setStats] = useState(null);
  const [recentOrders, setRecentOrders] = useState([]);
  const [loadingOrders, setLoadingOrders] = useState(true);
  const [recentPage, setRecentPage] = useState(1);
  const [recentPerPage, setRecentPerPage] = useState(10);

  // Split states & loadings for independent month filters
  const [monthlyRevenue, setMonthlyRevenue] = useState([]);
  const [revenueMonths, setRevenueMonths] = useState(6);
  const [loadingRevenue, setLoadingRevenue] = useState(true);

  const [monthlyProductsSold, setMonthlyProductsSold] = useState([]);
  const [soldMonths, setSoldMonths] = useState(6);
  const [loadingSold, setLoadingSold] = useState(true);
  const initialLoadedRef = useRef(false);

  // Single initial fetch for cards, recent orders, and both 6-month charts + Socket.IO real-time refresh
  useEffect(() => {
    const loadAllDashboardStats = () => {
      api.get(`/admin/stats?months=6`)
        .then(({ data }) => {
          setStats(data.stats);
          setRecentOrders(data.recentOrders || []);
          setMonthlyRevenue(data.monthlyRevenue || []);
          setMonthlyProductsSold(data.monthlyProductsSold || []);
        })
        .catch(() => {
          setStats({ totalUsers: 0, totalProducts: 0, totalOrders: 0, totalRevenue: 0 });
        })
        .finally(() => {
          initialLoadedRef.current = true;
          setLoadingOrders(false);
          setLoadingRevenue(false);
          setLoadingSold(false);
        });
    };

    loadAllDashboardStats();

    const socket = getSocket();
    const handleUpdate = () => loadAllDashboardStats();
    socket.on('orders_update', handleUpdate);
    socket.on('products_update', handleUpdate);
    socket.on('users_update', handleUpdate);
    return () => {
      socket.off('orders_update', handleUpdate);
      socket.off('products_update', handleUpdate);
      socket.off('users_update', handleUpdate);
    };
  }, []);

  // Fetch Monthly Revenue only when user changes range after initial load
  useEffect(() => {
    if (!initialLoadedRef.current) return;
    setLoadingRevenue(true);
    api.get(`/admin/stats?months=${revenueMonths}&section=revenue`)
      .then(({ data }) => {
        setMonthlyRevenue(data.monthlyRevenue || []);
      })
      .catch((err) => console.error(err))
      .finally(() => setLoadingRevenue(false));
  }, [revenueMonths]);

  // Fetch Monthly Products Sold only when user changes range after initial load
  useEffect(() => {
    if (!initialLoadedRef.current) return;
    setLoadingSold(true);
    api.get(`/admin/stats?months=${soldMonths}&section=sold`)
      .then(({ data }) => {
        setMonthlyProductsSold(data.monthlyProductsSold || []);
      })
      .catch((err) => console.error(err))
      .finally(() => setLoadingSold(false));
  }, [soldMonths]);

  // Dedicated download utilities
  const downloadRevenueCSV = () => {
    if (monthlyRevenue.length === 0) return alert('No revenue data available to download');
    let csv = 'data:text/csv;charset=utf-8,Month,Total Revenue (INR)\n';
    monthlyRevenue.forEach(d => {
      csv += `"${d.month}",${d.revenue}\n`;
    });
    const link = document.createElement('a');
    link.href = encodeURI(csv);
    link.download = `roboshop_revenue_report_${revenueMonths}_months.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const downloadSoldCSV = () => {
    if (monthlyProductsSold.length === 0) return alert('No sold data available to download');
    let csv = 'data:text/csv;charset=utf-8,Month,Products Sold (Units)\n';
    monthlyProductsSold.forEach(d => {
      csv += `"${d.month}",${d.sold}\n`;
    });
    const link = document.createElement('a');
    link.href = encodeURI(csv);
    link.download = `roboshop_units_sold_report_${soldMonths}_months.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const cards = [
    { icon: FiUsers,        label: 'Total Users',    value: stats?.totalUsers    ?? '—', sub: 'Registered accounts', gradient: 'linear-gradient(135deg,#2563EB,#60a5fa)', delay: 0    },
    { icon: FiBox,          label: 'Total Products',  value: stats?.totalProducts  ?? '—', sub: 'Active listings',      gradient: 'linear-gradient(135deg,#06b6d4,#67e8f9)', delay: 0.05 },
    { icon: FiShoppingBag,  label: 'Total Orders',    value: stats?.totalOrders    ?? '—', sub: 'All time orders',      gradient: 'linear-gradient(135deg,#8b5cf6,#c4b5fd)', delay: 0.1  },
    { icon: FiDollarSign,   label: 'Total Revenue',   value: stats ? `₹${stats.totalRevenue.toLocaleString('en-IN')}` : '—', sub: 'Gross sales', gradient: 'linear-gradient(135deg,#10b981,#6ee7b7)', delay: 0.15 },
  ];

  const recentTotalPages = Math.max(1, Math.ceil(recentOrders.length / recentPerPage));
  const safeRecentPage = Math.min(recentPage, recentTotalPages);
  const pagedRecentOrders = recentOrders.slice(
    (safeRecentPage - 1) * recentPerPage,
    safeRecentPage * recentPerPage
  );

  return (
    <div className="min-h-screen bg-gray-50/50 flex flex-col w-full">
      <AdminHeader title="Dashboard" />
      <div className="p-4 sm:p-6 space-y-6 w-full flex-1 flex flex-col">
        
        {/* Stat Cards Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {cards.map(c => <StatCard key={c.label} {...c} />)}
        </div>

        {/* ── CHARTS SECTION ── */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <RevenueChart
            data={monthlyRevenue}
            monthsRange={revenueMonths}
            onRangeChange={setRevenueMonths}
            onDownload={downloadRevenueCSV}
            loading={loadingRevenue}
          />
          
          <ProductsSoldChart
            data={monthlyProductsSold}
            monthsRange={soldMonths}
            onRangeChange={setSoldMonths}
            onDownload={downloadSoldCSV}
            loading={loadingSold}
          />
        </div>

        {/* Recent Orders Table */}
        <motion.div
          initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}
          className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden flex-1 flex flex-col w-full"
        >
          <div className="flex items-center gap-2 px-6 py-4 border-b border-gray-100">
            <FiClock className="text-primary-600" />
            <h2 className="font-display font-bold text-sm text-gray-900">Recent Orders</h2>
          </div>
          {loadingOrders ? (
            <div className="flex-1 flex items-center justify-center py-10">
              <RoboLoader size="lg" label="Loading recent orders..." />
            </div>
          ) : recentOrders.length === 0 ? (
            <p className="text-center py-12 text-gray-400 text-sm">No orders yet 🛒</p>
          ) : (
            <>
              <div className="overflow-x-auto flex-1">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50 text-xs text-gray-400 uppercase tracking-wide">
                    <tr>
                      {['Order ID','Customer','Amount','Status','Date'].map(h => (
                        <th key={h} className="text-left px-5 py-3 font-semibold">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {pagedRecentOrders.map(o => (
                      <tr key={o._id} className="hover:bg-gray-50/50 transition-colors">
                        <td className="px-5 py-3 font-mono text-xs font-bold text-primary-600">{o.orderNumber || `RoBo-IND-${o._id.slice(-6).toUpperCase()}`}</td>
                        <td className="px-5 py-3 font-medium text-gray-800">{o.user?.fullName || '—'}</td>
                        <td className="px-5 py-3 font-semibold text-gray-800">₹{o.totalAmount?.toLocaleString('en-IN')}</td>
                        <td className="px-5 py-3">
                          <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${STATUS_COLORS[o.orderStatus] || 'bg-gray-100 text-gray-600'}`}>
                            {o.orderStatus}
                          </span>
                        </td>
                        <td className="px-5 py-3 text-gray-400 text-xs">{new Date(o.createdAt).toLocaleDateString('en-IN')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <AdminPagination
                currentPage={safeRecentPage}
                totalItems={recentOrders.length}
                itemsPerPage={recentPerPage}
                onPageChange={setRecentPage}
                onItemsPerPageChange={setRecentPerPage}
                itemLabel="recent orders"
                pageSizeOptions={[5, 10, 25, 50]}
              />
            </>
          )}
        </motion.div>
      </div>
    </div>
  );
}
