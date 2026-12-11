import React, { useMemo, useState } from 'react';
import './ManageRoomTypes.css';

const roomTypeColors = ['blue', 'green', 'orange', 'purple'];

function ManageRoomTypes({ roomTypes, rooms, onSaveRoomType, onDeleteRoomType, onAddRoomType }) {
	const [editingRoomType, setEditingRoomType] = useState(null);
	const [isDialogOpen, setIsDialogOpen] = useState(false);
	const [formError, setFormError] = useState('');

	const averagePrice = useMemo(() => roomTypes.length
		? roomTypes.reduce((total, roomType) => total + roomType.price, 0) / roomTypes.length
		: 0, [roomTypes]);
	const totalRooms = rooms.length;
	const mostRoomsType = roomTypes.reduce((mostRooms, roomType) => {
		const roomCount = rooms.filter((room) => room.type === roomType.name).length;
		return roomCount > mostRooms.count ? { name: roomType.name, count: roomCount } : mostRooms;
	}, { name: 'None', count: 0 });
	const occupancyRate = rooms.length ? Math.round((rooms.filter((room) => room.status === 'Occupied').length / rooms.length) * 100) : 0;

	function openEditDialog(roomType) {
		setEditingRoomType(roomType);
		setIsDialogOpen(true);
	}

	function saveRoomType(event) {
		event.preventDefault();
		const formData = new FormData(event.currentTarget);
		const roomType = {
			...editingRoomType,
			id: editingRoomType?.id ?? Date.now(),
			name: formData.get('name').trim(),
			price: Number(formData.get('price')),
			occupancy: formData.get('occupancy').trim(),
			rooms: rooms.filter((room) => room.type === formData.get('name').trim()).length,
			description: formData.get('description').trim(),
			color: editingRoomType?.color ?? roomTypeColors[roomTypes.length % roomTypeColors.length],
		};

		const error = onSaveRoomType(roomType);
		if (error) {
			setFormError(error);
			return;
		}
		setFormError('');
		setIsDialogOpen(false);
		setEditingRoomType(null);
	}

	function deleteRoomType(roomType) {
		if (window.confirm(`Delete ${roomType.name}?`)) {
			setFormError(onDeleteRoomType(roomType.id));
		}
	}

	return (
		<main className="dashboard-content roomtypes-page">
			<div className="roomtypes-content">
				<header className="roomtypes-page-heading">
					<div><h2>Manage Room Types</h2><p>Configure and monitor your hotel's room categories and their base configurations.</p></div>
					<button type="button" className="roomtypes-add-button" onClick={onAddRoomType}><span aria-hidden="true">+</span> Add New Room Type</button>
				</header>
				{formError && <p role="alert">{formError}</p>}

				<section className="roomtypes-table-panel" aria-label="Room type categories">
					<div className="roomtypes-table-scroll">
						<table className="roomtypes-table">
							<thead><tr><th>Type Name</th><th>Base Price</th><th>Max Occupancy</th><th>Total Rooms</th><th>Actions</th></tr></thead>
							<tbody>
								{roomTypes.map((roomType) => (
									<tr key={roomType.id}>
										<td><div className="roomtypes-name-cell"><span className={`roomtypes-type-icon ${roomType.color}`} aria-hidden="true"><i /></span><div><strong>{roomType.name}</strong><span>{roomType.description}</span></div></div></td>
										<td><strong className="roomtypes-price">₱{roomType.price.toFixed(2)}</strong><span className="roomtypes-per-night">/ night</span></td>
										<td><span className="roomtypes-occupancy"><span aria-hidden="true">♟</span>{roomType.occupancy}</span></td>
										<td><strong>{rooms.filter((room) => room.type === roomType.name).length} Rooms</strong></td>
										<td><div className="roomtypes-actions"><button type="button" aria-label={`Edit ${roomType.name}`} onClick={() => openEditDialog(roomType)}>✎</button><button type="button" aria-label={`Delete ${roomType.name}`} onClick={() => deleteRoomType(roomType)}>▤</button></div></td>
									</tr>
								))}
								{roomTypes.length === 0 && <tr><td className="roomtypes-empty" colSpan="5">No room types yet. Add one to get started.</td></tr>}
							</tbody>
						</table>
					</div>
					<footer className="roomtypes-pagination"><span>Showing 1 to {roomTypes.length} of {roomTypes.length} types</span><div><button type="button" disabled>Previous</button><button type="button" className="current">1</button><button type="button" disabled={roomTypes.length <= 4}>Next</button></div></footer>
				</section>

				<section className="roomtypes-stat-grid" aria-label="Room type statistics">
					<article className="roomtypes-stat-card"><span>Avg. Category Price</span><strong>₱{averagePrice.toFixed(2)}</strong></article>
					<article className="roomtypes-stat-card"><span>Most Rooms</span><strong className="most-booked"><i aria-hidden="true">♛</i>{mostRoomsType.name}</strong></article>
					<article className="roomtypes-stat-card"><span>Occupancy Rate</span><strong className="occupancy-rate">{occupancyRate}%</strong><div className="roomtypes-occupancy-track"><i style={{ width: `${occupancyRate}%` }} /></div><small>{occupancyRate}% of rooms occupied</small></article>
					<article className="roomtypes-stat-card inventory"><span>Total Inventory</span><strong>{totalRooms}</strong><small>Across {roomTypes.length} Categories</small></article>
				</section>
			</div>

			{isDialogOpen && (
				<div className="roomtypes-dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setIsDialogOpen(false); }}>
					<section className="roomtypes-dialog" role="dialog" aria-modal="true" aria-labelledby="roomtypes-dialog-title">
						<div className="roomtypes-dialog-heading"><div><span>ROOM CATEGORIES</span><h2 id="roomtypes-dialog-title">{editingRoomType ? 'Edit Room Type' : 'Add New Room Type'}</h2></div><button type="button" aria-label="Close" onClick={() => setIsDialogOpen(false)}>×</button></div>
						<form onSubmit={saveRoomType}>
							<label>Type Name<input name="name" defaultValue={editingRoomType?.name} placeholder="e.g. Family Suite" required /></label>
							<label>Base Price per Night<input name="price" type="number" min="0" step="0.01" defaultValue={editingRoomType?.price} placeholder="250.00" required /></label>
							<label>Maximum Occupancy<input name="occupancy" defaultValue={editingRoomType?.occupancy} placeholder="2 Adults" required /></label>
							<p>Room count is calculated from the room inventory.</p>
							<label className="roomtypes-description">Description<input name="description" defaultValue={editingRoomType?.description} placeholder="Short description of this room type" required /></label>
							<div className="roomtypes-dialog-actions"><button type="button" onClick={() => setIsDialogOpen(false)}>Cancel</button><button type="submit">{editingRoomType ? 'Save Changes' : 'Add Room Type'}</button></div>
						</form>
					</section>
				</div>
			)}
		</main>
	);
}

export default ManageRoomTypes;

