import React from 'react';
import './Sidebar.css';
import ProfileIcon from '../shared/ProfileIcon';

const navGroups = [
	{
		title: 'Housekeeping',
		items: [
			{ label: 'Dashboard', icon: 'home' },
			{ label: 'Room Status', icon: 'bed' },
			{ label: 'Tasks Log', icon: 'list' },
		],
	},
	{
		title: 'Data & Insights',
		items: [
			{ label: 'Efficiency Reports', icon: 'chart' },
			{ label: 'Reports', icon: 'chart' },
		],
	},
];

function SidebarIcon({ name }) {
	const paths = {
		home: <><path d="m3 10 9-7 9 7"/><path d="M5 9v11h14V9M9 20v-6h6v6"/></>,
		bed: <><path d="M3 7v11M21 7v11M3 10h18M5 10v7M19 10v7M3 17h18"/><circle cx="8" cy="8" r="2"/><circle cx="16" cy="8" r="2"/></>,
		list: <><path d="M9 6h12M9 12h12M9 18h12"/><path d="M4 6h.01M4 12h.01M4 18h.01"/></>,
		chart: <><path d="M4 19V9M10 19V5M16 19v-7M22 19V3"/></>,
	};

	return <svg className="housekeeping-nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}

function HousekeepingSidebar({ activeNav, onNavChange, onLogout, profile }) {
	return (
		<aside className="housekeeping-sidebar">
			<div className="housekeeping-sidebar-top">
				<div className="housekeeping-brand"><span className="housekeeping-brand-mark" aria-hidden="true">H</span><div><strong>HMS</strong><small>● HOUSEKEEPING PANEL</small></div></div>
				<nav className="housekeeping-nav" aria-label="Housekeeping navigation">
					{navGroups.map((group) => <div className="housekeeping-nav-group" key={group.title}><p>{group.title}</p>{group.items.map((item) => <button className={activeNav === item.label ? 'active' : ''} type="button" key={item.label} onClick={() => onNavChange(item.label)} aria-current={activeNav === item.label ? 'page' : undefined}><SidebarIcon name={item.icon}/><span>{item.label}</span></button>)}</div>)}
				</nav>
			</div>
			<div className="housekeeping-sidebar-footer"><div className="housekeeping-profile"><span><ProfileIcon /></span><div><strong>{profile.name}</strong><small>{profile.email}</small></div></div><button type="button" className="housekeeping-signout" onClick={onLogout}><span aria-hidden="true">⇥</span>Sign Out</button></div>
		</aside>
	);
}

export default HousekeepingSidebar;

