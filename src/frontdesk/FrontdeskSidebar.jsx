import React from 'react';
import ProfileIcon from '../shared/ProfileIcon';

const navGroups = [
  {
    title: 'Core Management',
    items: [
      { label: 'Dashboard', icon: 'dashboard' },
      { label: 'Reservation', icon: 'reservation' },
      { label: 'Check-in', icon: 'checkin' },
      { label: 'Guest', icon: 'guest' },
    ],
  },
  {
    title: 'Billing & System',
    items: [
      { label: 'Bill & Payments', icon: 'billing' },
      { label: 'Room Availability', icon: 'bed' },
      { label: 'Reports', icon: 'reports' },
    ],
  },
];

function FrontdeskIcon({ name }) {
  const paths = {
    dashboard: <><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></>,
    reservation: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18M8 14h3M8 17h7" /></>,
    checkin: <><path d="M3 12h13M11 7l5 5-5 5" /><path d="M16 5h3a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-3" /></>,
    guest: <><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></>,
    billing: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 10h18M7 15h4" /></>,
    bed: <><path d="M3 7v11M21 7v11M3 10h18M5 10v7M19 10v7M3 17h18" /><circle cx="8" cy="8" r="2" /><circle cx="16" cy="8" r="2" /></>,
    reports: <><path d="M4 19V9M10 19V5M16 19v-7M22 19V3" /></>,
  };

  return <svg className="frontdesk-nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}

function FrontdeskSidebar({ activeNav, onNavChange, onLogout, profile }) {
  return (
    <aside className="frontdesk-sidebar">
      <a className="frontdesk-brand" href="#dashboard" onClick={() => onNavChange('Dashboard')}>
        <span className="frontdesk-brand-mark" aria-hidden="true">▦</span>
        <span><strong>HMS</strong><small>● FRONTDESK</small></span>
      </a>
      <nav className="frontdesk-navigation" aria-label="Front desk navigation">
        {navGroups.map((group) => (
          <div className="frontdesk-nav-group" key={group.title}>
            <p>{group.title}</p>
            {group.items.map((item) => (
              <button
                type="button"
                key={item.label}
                className={activeNav === item.label ? 'active' : ''}
                aria-current={activeNav === item.label ? 'page' : undefined}
                onClick={() => onNavChange(item.label)}
              >
                <FrontdeskIcon name={item.icon} />{item.label}
              </button>
            ))}
          </div>
        ))}
      </nav>
      <div className="frontdesk-profile">
        <div className="frontdesk-profile-card">
          <span className="frontdesk-avatar"><ProfileIcon /></span>
          <span><strong>{profile.name}</strong><small>{profile.email}</small></span>
        </div>
        <button type="button" className="frontdesk-logout" onClick={onLogout}>
          <span aria-hidden="true">⇥</span>Sign Out
        </button>
      </div>
    </aside>
  );
}

export default FrontdeskSidebar;
