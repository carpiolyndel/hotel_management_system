import React from 'react';
import './Sidebar.css';
import ProfileIcon from '../shared/ProfileIcon';

const navGroups = [
  {
    items: [{ label: 'Dashboard', icon: 'grid' }],
  },
  {
    title: 'Core Management',
    items: [
      { label: 'Manage Users', icon: 'users' },
      { label: 'Manage Rooms', icon: 'bed' },
      { label: 'Manage Room Types', icon: 'layers' },
    ],
  },
  {
    title: 'Data & Insights',
    items: [
      { label: 'View Reports', icon: 'chart' },
      { label: 'Revenue Analytics', icon: 'money' },
    ],
  },
];

function Icon({ name, size = 18 }) {
  const paths = {
    grid: <><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></>,
    users: <><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></>,
    bed: <><path d="M3 7v11M21 7v11M3 10h18M5 10v7M19 10v7M3 17h18M7 13h3M14 13h3"/></>,
    layers: <><path d="m12 2 9 5-9 5-9-5 9-5Z"/><path d="m3 12 9 5 9-5M3 17l9 5 9-5"/></>,
    chart: <><path d="M4 19V9M10 19V5M16 19v-7M22 19V3"/></>,
    money: <><path d="M12 2v20M17 6.5c0-1.4-2.2-2.5-5-2.5S7 5.1 7 6.5 9.2 9 12 9s5 1.1 5 2.5-2.2 2.5-5 2.5-5 1.1-5 2.5S9.2 19 12 19s5-1.1 5-2.5"/></>,
    building: <><path d="M4 21V5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v16M2 21h20"/><path d="M8 7h2M14 7h2M8 11h2M14 11h2M8 15h2M14 15h2M10 21v-3h4v3"/></>,
  };

  return (
    <svg className="btn-icon" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {paths[name]}
    </svg>
  );
}

function Sidebar({ activeNav, onNavChange, onLogout, profile }) {
  return (
    <aside className="hms-sidebar">
      <div className="sidebar-top">
        <div className="sidebar-logo-section">
          <div className="logo-icon-box" aria-hidden="true"><Icon name="building" size={20} /></div>
          <div>
            <h2 className="logo-text">HMS</h2>
            <span className="logo-subtext">● Admin Control Center</span>
          </div>
        </div>

        <nav className="sidebar-nav" aria-label="Main navigation">
          {navGroups.map((group) => (
            <div className="nav-group" key={group.title || group.items[0].label}>
              {group.title && <p className="group-title">{group.title}</p>}
              {group.items.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  className={activeNav === item.label ? 'nav-btn active' : 'nav-btn'}
                  onClick={() => onNavChange(item.label)}
                  aria-current={activeNav === item.label ? 'page' : undefined}
                >
                  <Icon name={item.icon} />
                  <span>{item.label}</span>
                </button>
              ))}
            </div>
          ))}
        </nav>
      </div>

      <div className="sidebar-footer">
        <div className="user-profile-card">
          <div className="avatar-circle"><ProfileIcon /></div>
          <div className="user-info">
            <p className="user-name">{profile.name}</p>
            <span className="user-email">{profile.email}</span>
          </div>
        </div>

        <button type="button" className="logout-btn" onClick={onLogout}>
          <span className="btn-icon" aria-hidden="true">⇥</span>Sign Out
        </button>
      </div>
    </aside>
  );
}

export default Sidebar;

