import { NavLink } from 'react-router-dom';
import { FiHome, FiInfo, FiMail, FiSliders } from 'react-icons/fi';

export default function PagesManagementTabs() {
  const tabs = [
    { to: '/admin/edit-home', label: 'Home Page', icon: FiHome },
    { to: '/admin/edit-contact', label: 'Contact Page Editor', icon: FiMail },
    { to: '/admin/edit-header-footer', label: 'Header & Footer', icon: FiSliders },
  ];

  const activeGrad = { background: 'linear-gradient(135deg, #2563EB, #06B6D4)' };

  return (
    <div className="bg-white rounded-2xl border border-gray-100 p-2 shadow-sm mb-6 flex items-center gap-2 overflow-x-auto scrollbar-none">
      {tabs.map((tab) => {
        const Icon = tab.icon;
        return (
          <NavLink
            key={tab.to}
            to={tab.to}
            className={({ isActive }) =>
              `flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all shrink-0 ${
                isActive
                  ? 'text-white shadow-md shadow-blue-500/20'
                  : 'text-gray-600 bg-gray-50 hover:bg-gray-100 hover:text-gray-900'
              }`
            }
            style={({ isActive }) => (isActive ? activeGrad : {})}
          >
            <Icon className="text-sm shrink-0" />
            <span>{tab.label}</span>
          </NavLink>
        );
      })}
    </div>
  );
}
