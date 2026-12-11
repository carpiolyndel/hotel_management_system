import React, { useState } from 'react';
import './ManageUser.css';

const roomTypes = [
	{ name: 'Deluxe Suite', detail: '12 Rooms', price: '₱3,500 / night', color: 'pink' },
	{ name: 'Standard King', detail: '18 Rooms', price: '₱2,000 / night', color: 'blue' },
	{ name: 'Presidential', detail: '4 Rooms', price: '₱8,500 / night', color: 'green' },
];

const rooms = [
	{ number: '101', status: 'available' },
	{ number: '102', status: 'occupied' },
	{ number: '103', status: 'available' },
	{ number: '104', status: 'dirty' },
	{ number: '105', status: 'available' },
];

function SectionIcon({ children, tone }) {
	return <span className={`user-section-icon ${tone}`} aria-hidden="true">{children}</span>;
}

function ManageUser({ users, onSaveUser, onDeleteUser, onAddUser, onAddRoom }) {
	const [editingUser, setEditingUser] = useState(null);
	const [editError, setEditError] = useState('');
	const metrics = [
		{ label: 'Total Users', value: users.length, change: 'Registered accounts', tone: 'green' },
		{ label: 'Active Users', value: users.filter((user) => user.status === 'Active').length, change: 'Enabled accounts', tone: 'purple' },
		{ label: 'Inactive Users', value: users.filter((user) => user.status === 'Inactive').length, change: 'Disabled accounts', tone: 'green' },
		{ label: 'Admin Users', value: users.filter((user) => user.role === 'Admin').length, change: 'Administrator role', tone: 'featured' },
	];

	function saveUser(event) {
		event.preventDefault();
		const formData = new FormData(event.currentTarget);
		const updatedUser = {
			...editingUser,
			name: formData.get('name').trim(),
			email: formData.get('email').trim(),
			username: formData.get('username').trim(),
			role: formData.get('role'),
			status: formData.get('status'),
			initials: formData.get('name').trim().split(/\s+/).map((part) => part[0]).join('').slice(0, 2).toUpperCase(),
		};
		const newPassword = formData.get('password').trim();
		if (newPassword) {
			if (newPassword.length < 8) {
				setEditError('Password must contain at least 8 characters.');
				return;
			}
			updatedUser.password = newPassword;
		}

		const error = onSaveUser(updatedUser);
		if (error) {
			setEditError(error);
			return;
		}
		setEditError('');
		setEditingUser(null);
	}

	return (
		<main className="dashboard-content user-dashboard">
			<section className="user-metrics-grid" aria-label="Hotel metrics">
				{metrics.map((metric) => (
					<article className={`user-metric-card ${metric.tone}`} key={metric.label}>
						<span className="user-metric-label">{metric.label}</span>
						<strong>{metric.value}</strong>
						<span className="user-metric-change">{metric.change}</span>
					</article>
				))}
			</section>

			<section className="user-overview-grid">
				<article className="user-reference-panel system-users-panel">
					<div className="user-reference-heading">
						<div className="user-section-title">
							<SectionIcon tone="pink">♙</SectionIcon>
							<h2>System Users <span>(Manage)</span></h2>
						</div>
						<div className="user-heading-actions">
							<button type="button" className="user-filter-button">Filter</button>
							<button type="button" className="user-add-button" onClick={onAddUser}>+ Add User</button>
						</div>
					</div>
					<div className="user-table-wrap">
						<table className="user-table">
							<thead><tr><th>User</th><th>Role</th><th>Status</th><th>Last Login</th><th>Actions</th></tr></thead>
							<tbody>
								{users.map((user) => (
									<tr key={user.id}>
										<td><div className="user-table-person"><span className="user-table-avatar">{user.initials}</span><strong>{user.name}</strong></div></td>
										<td><span className={`user-role ${user.role === 'Admin' ? 'admin' : 'staff'}`}>{user.role}</span></td>
										<td><span className={`user-active-dot ${user.status.toLowerCase()}`} />{user.status}</td>
										<td>{user.lastLogin}</td>
										<td><button className="user-row-action" type="button" aria-label={`Edit ${user.name}`} onClick={() => { setEditError(''); setEditingUser(user); }}>✎</button><button className="user-row-action" type="button" aria-label={`Delete ${user.name}`} onClick={() => { if (window.confirm(`Delete ${user.name}?`)) onDeleteUser(user.id); }}>▤</button></td>
									</tr>
								))}
							</tbody>
						</table>
					</div>
				</article>

				<aside className="user-reference-panel room-types-panel">
					<div className="user-reference-heading">
						<div className="user-section-title"><h2>Room Types</h2></div>
						<button className="user-more-button" type="button" aria-label="Room type options">⋯</button>
					</div>
					<div className="room-type-list">
						{roomTypes.map((roomType) => (
							<div className={`room-type-item ${roomType.color}`} key={roomType.name}>
								<div><strong>{roomType.name}</strong><span>{roomType.detail}</span></div>
								<div><strong>{roomType.price}</strong><span>per night</span></div>
							</div>
						))}
					</div>
				</aside>
			</section>

			<section className="user-reference-panel inventory-panel">
				<div className="user-reference-heading inventory-heading">
					<div className="user-section-title"><SectionIcon tone="green">▦</SectionIcon><h2>Room Inventory <span>(Rooms)</span></h2></div>
					<div className="inventory-tools">
						<div className="inventory-legend"><span className="available">Available</span><span className="occupied">Occupied</span><span className="dirty">Dirty</span></div>
						<button className="user-add-button" type="button" onClick={onAddRoom}>Add Room</button>
					</div>
				</div>
				<div className="room-inventory-grid">
					{rooms.map((room) => <div className={`room-inventory-tile ${room.status}`} key={room.number}><span>Room</span><strong>{room.number}</strong></div>)}
					<button className="room-inventory-add" type="button" aria-label="Add room" onClick={onAddRoom}><strong>+</strong><span>Add Room</span></button>
				</div>
			</section>

			<section className="user-reference-panel reports-panel">
				<div className="user-reference-heading">
					<div className="user-section-title"><SectionIcon tone="mint">▥</SectionIcon><h2>Operational Reports <span>(Revenue &amp; Occupancy)</span></h2></div>
					<button className="report-period-button" type="button">Last 30 Days⌄</button>
				</div>
				<div className="reports-grid">
					<div className="revenue-report">
						<h3>Monthly Revenue Growth</h3>
						<svg className="revenue-chart" viewBox="0 0 440 210" role="img" aria-label="Monthly revenue growth chart">
							<g className="revenue-chart-grid"><path d="M44 24H424M44 68H424M44 112H424M44 156H424" /><text x="4" y="28">₱30k</text><text x="4" y="72">₱20k</text><text x="4" y="116">₱10k</text><text x="25" y="160">0</text></g>
							<path className="revenue-chart-fill" d="M44 139L140 88L235 113L330 57L424 20V176H44Z" />
							<path className="revenue-chart-line" d="M44 139L140 88L235 113L330 57L424 20" />
							<g className="revenue-chart-points"><circle cx="44" cy="139" r="4"/><circle cx="140" cy="88" r="4"/><circle cx="235" cy="113" r="4"/><circle cx="330" cy="57" r="4"/><circle cx="424" cy="20" r="4"/></g>
							<g className="revenue-chart-labels"><text x="44" y="198">Week 1</text><text x="140" y="198">Week 2</text><text x="235" y="198">Week 3</text><text x="330" y="198">Week 4</text></g>
						</svg>
					</div>
					<div className="occupancy-report">
						<h3>Occupancy by Room Type</h3>
						<div className="occupancy-chart-area">
							<div className="occupancy-donut" role="img" aria-label="Occupancy by room type: Deluxe 42%, Standard 32%, Executive 18%, Other 8%"><span>84%<small>Occupied</small></span></div>
							<div className="occupancy-legend"><span><i className="deluxe" />Deluxe</span><span><i className="standard" />Standard</span><span><i className="executive" />Executive</span><span><i className="other" />Other</span></div>
						</div>
					</div>
				</div>
			</section>

			{editingUser && (
				<div className="user-edit-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setEditingUser(null); }}>
					<section className="user-edit-dialog" role="dialog" aria-modal="true" aria-labelledby="user-edit-title">
						<header className="user-edit-heading"><div><h2 id="user-edit-title">Edit User</h2><p>Update user details and account access.</p></div><button type="button" aria-label="Close edit user dialog" onClick={() => setEditingUser(null)}>×</button></header>
						<div className="user-edit-summary"><span className="user-edit-avatar">{editingUser.initials}</span><div><strong>{editingUser.name}</strong><small>Created {editingUser.lastLogin}</small></div><span className={`user-edit-current-status ${editingUser.status.toLowerCase()}`}>{editingUser.status}</span></div>
						<form className="user-edit-form" onSubmit={saveUser}>
							<label>Full Name<input name="name" defaultValue={editingUser.name} required /></label>
							<label>Email Address<input name="email" type="email" defaultValue={editingUser.email} required /></label>
								<label>Username<input name="username" defaultValue={editingUser.username || ''} minLength="3" maxLength="255" required /></label>
							<label>New Password <small>(leave blank to keep current password)</small><input name="password" type="password" minLength="8" maxLength="256" autoComplete="new-password" placeholder="Enter a new password" /></label>
							<div className="user-edit-field-row"><label>Role<select name="role" defaultValue={editingUser.role}><option>Admin</option><option>Frontdesk</option><option>Housekeeping</option></select></label><label>Status<select name="status" defaultValue={editingUser.status}><option>Active</option><option>Inactive</option></select></label></div>
							<p className="user-edit-note">The selected role determines which hotel resources this user can access.</p>
							{editError && <p className="user-edit-note" role="alert">{editError}</p>}
							<div className="user-edit-actions"><button type="button" onClick={() => setEditingUser(null)}>Cancel</button><button type="submit">Save Changes</button></div>
						</form>
					</section>
				</div>
			)}
		</main>
	);
}

export default ManageUser;
