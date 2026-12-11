import React, { useMemo, useState } from 'react';
import './RoomStatus.css';
import NotificationModal from '../shared/NotificationModal';

const roomTabs = ['All Rooms', 'Dirty', 'Available', 'Stay-over', 'Checkout', 'Maintenance'];

function RoomStatus({ rooms, searchQuery, onCleanRoom }) {
	const [activeTab, setActiveTab] = useState('All Rooms');
	const [floor, setFloor] = useState('All Floors');
	const [notice, setNotice] = useState('');

	const filteredRooms = useMemo(() => rooms.filter((room) => {
		const matchesTab = activeTab === 'All Rooms'
			|| (activeTab === 'Dirty' && ['Dirty', 'Pending'].includes(room.status))
			|| (activeTab === 'Available' ? room.category === 'Available' && room.status === 'Clean' : room.category === activeTab)
			|| (activeTab === 'Maintenance' && (room.status === 'Maintenance' || room.task === 'Maintenance'));
		const matchesFloor = floor === 'All Floors' || room.floor === floor;
		const search = searchQuery.trim().toLowerCase();
		const matchesSearch = [room.number, room.floor, room.type, room.status, room.assignedTo, room.task]
			.some((value) => value.toLowerCase().includes(search));
		return matchesTab && matchesFloor && matchesSearch;
	}), [activeTab, floor, rooms, searchQuery]);
	const cleanRooms = rooms.filter((room) => room.status === 'Clean' && room.category === 'Available').length;
	const dirtyRooms = rooms.filter((room) => ['Dirty', 'Pending'].includes(room.status)).length;
	const occupiedRooms = rooms.filter((room) => room.category === 'Stay-over').length;

	function selectTab(tab) {
		setActiveTab(tab);
		setNotice('');
	}

	return (
		<main className="dashboard-content room-status-page">
			<div className="room-status-toolbar"><p><span aria-hidden="true">●</span>Real-time status of all hotel accommodations.</p><div><label className="room-floor-filter"><span aria-hidden="true">▽</span><select aria-label="Filter by floor" value={floor} onChange={(event) => setFloor(event.target.value)}><option>All Floors</option>{[...new Set(rooms.map((room) => room.floor))].map((roomFloor) => <option key={roomFloor}>{roomFloor}</option>)}</select></label><button type="button" onClick={() => setNotice('Room statuses refreshed.')}>↻ Update Status</button></div></div>

			<section className="room-status-metrics" aria-label="Room status summary">
				<article><span>Total Rooms</span><strong>{rooms.length}</strong></article>
				<article className="ready"><span>Clean &amp; Ready</span><strong>{cleanRooms}</strong></article>
				<article className="dirty"><span>Dirty</span><strong>{dirtyRooms}</strong></article>
				<article className="occupied"><span>Occupied</span><strong>{occupiedRooms}</strong></article>
			</section>

			<nav className="room-status-tabs" aria-label="Room status filters">{roomTabs.map((tab) => <button type="button" className={activeTab === tab ? 'active' : ''} key={tab} onClick={() => selectTab(tab)}>{tab}</button>)}</nav>

			<section className="room-status-results" aria-label={`${activeTab} room list`}>
				<div className="room-status-card-grid">
					{filteredRooms.map((room) => (
						<article className="room-status-card" key={room.number}>
							<div className="room-status-card-heading"><strong>{room.number}</strong><span className={`room-status-pill ${room.status.toLowerCase()}`}>{room.status}</span></div>
							<div className="room-status-assigned"><small>{room.category === 'Stay-over' ? 'Guest Status' : 'Assigned To'}</small><span className="room-assignee-avatar">{room.assignedTo.slice(0, 1)}</span><strong>{room.assignedTo}</strong></div>
							<p className="room-status-type">▰ {room.type}</p>
							<div className="room-status-card-footer"><span>{room.task}</span>{['Dirty', 'Pending', 'Cleaning'].includes(room.status) && room.category !== 'Stay-over' ? <button type="button" aria-label={`Clean room ${room.number}`} onClick={() => onCleanRoom(room.number)}>✓</button> : room.status === 'Clean' ? <span className="room-ready-label">Ready</span> : <span>{room.category}</span>}</div>
						</article>
					))}
					{filteredRooms.length === 0 && <p className="room-status-empty">No rooms found for this filter.</p>}
				</div>
				<div className="room-status-results-info"><span>Showing {filteredRooms.length} of {rooms.length} rooms</span></div>
			</section>
			<NotificationModal message={notice} onClose={() => setNotice('')} />
		</main>
	);
}

export default RoomStatus;

