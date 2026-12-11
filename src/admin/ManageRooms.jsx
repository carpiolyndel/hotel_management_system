import React, { useState } from 'react';
import './ManageRooms.css';

function ManageRoomsPage({ rooms, roomAvailability = [], roomTypes, onSaveRoom, onDeleteRoom, onAddRoom }) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All Status');
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingRoom, setEditingRoom] = useState(null);
  const [formError, setFormError] = useState('');
  const roomMetrics = [
    { label: 'Total Units', value: rooms.length, note: 'Rooms in inventory', tone: 'green' },
    { label: 'Occupied', value: rooms.filter((room) => room.status === 'Occupied').length, note: `${rooms.length ? Math.round((rooms.filter((room) => room.status === 'Occupied').length / rooms.length) * 100) : 0}% occupancy rate`, tone: 'pink' },
    { label: 'Maintenance', value: rooms.filter((room) => room.status === 'Maintenance').length, note: 'Under maintenance', tone: 'yellow' },
    { label: 'Available Today', value: roomAvailability.filter((room) => room.availabilityStatus === 'Available').length, note: 'For the Frontdesk date range', tone: 'featured' },
    { label: 'Needs Cleaning', value: rooms.filter((room) => ['Dirty', 'Cleaning'].includes(room.status)).length, note: 'Dirty or being cleaned', tone: 'yellow' },
  ];

  const filteredRooms = rooms.filter((room) => {
    const matchesSearch = `${room.number} ${room.type} ${room.floor}`.toLowerCase().includes(search.toLowerCase());
    const matchesStatus = statusFilter === 'All Status' || room.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  function openAddRoom() {
    onAddRoom();
  }

  function openEditRoom(room) {
    setEditingRoom(room);
    setIsDialogOpen(true);
  }

  function saveRoom(event) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const roomNumber = formData.get('roomNumber').trim();
    const room = {
      ...editingRoom,
      id: editingRoom?.id ?? Date.now(),
      number: `Room ${roomNumber}`,
      type: formData.get('roomType'),
      floor: formData.get('floor').trim(),
      status: formData.get('status'),
      price: `₱${Number(formData.get('price')).toFixed(2)}`,
    };

    const error = onSaveRoom(room);
    if (error) {
      setFormError(error);
      return;
    }
    setFormError('');
    setIsDialogOpen(false);
    setEditingRoom(null);
  }

  function deleteRoom(room) {
    if (window.confirm(`Remove ${room.number} from the inventory?`)) {
      const error = onDeleteRoom(room.id);
      if (error) setFormError(error);
    }
  }

  return (
    <main className="dashboard-content rooms-page">
      <section className="room-metrics-grid" aria-label="Room inventory metrics">
        {roomMetrics.map((metric) => (
          <article className={`room-metric-card ${metric.tone}`} key={metric.label}>
            <span>{metric.label}</span>
            <strong>{metric.value}</strong>
            <small>{metric.note}</small>
          </article>
        ))}
      </section>

      <section className="rooms-table-panel" aria-label="Room inventory">
        <div className="rooms-toolbar">
          <label className="rooms-search">
            <span aria-hidden="true">⌕</span>
            <input type="search" placeholder="Search by Room Number or Type..." value={search} onChange={(event) => setSearch(event.target.value)} aria-label="Search rooms" />
          </label>
          <div className="rooms-toolbar-actions">
            <button type="button" className="room-add-button" onClick={openAddRoom}>Add Room</button>
            <label className="room-filter-select">
              <span className="room-filter-icon" aria-hidden="true">☷</span>
              <select aria-label="Filter rooms by status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
                <option>All Status</option>
                <option>Available</option>
                <option>Occupied</option>
                <option>Dirty</option>
                <option>Cleaning</option>
                <option>Maintenance</option>
              </select>
            </label>
            <button className="room-tool-button" type="button" aria-label="Room table settings">⚙</button>
            <button className="room-tool-button export" type="button" aria-label="Export rooms" onClick={() => window.print()}>⇩</button>
          </div>
        </div>
        {formError && !isDialogOpen && <p role="alert">{formError}</p>}

        <div className="rooms-table-scroll">
          <table className="rooms-table">
            <thead><tr><th>Room Info</th><th>Room Type</th><th>Status</th><th>Availability Today</th><th>Price / Night</th><th>Actions</th></tr></thead>
            <tbody>
              {filteredRooms.map((room) => {
                const roomNumber = room.number.replace(/^Room\s*/i, '');
                const availabilityStatus = roomAvailability.find((entry) => entry.number === roomNumber)?.availabilityStatus || 'Unavailable';
                return (
                  <tr key={room.id}>
                    <td><strong>{room.number}</strong><span>{room.floor}</span></td>
                    <td><span className={`room-type-tag ${room.type.toLowerCase().replaceAll(' ', '-')}`}>{room.type}</span></td>
                    <td><span className={`room-status-label ${room.status.toLowerCase()}`}><i />{room.status}</span></td>
                    <td><span className={`room-availability-label ${availabilityStatus.toLowerCase()}`}>{availabilityStatus}</span></td>
                    <td><strong className="room-price">{room.price}</strong></td>
                    <td>
                      <div className="room-row-actions">
                        <button type="button" aria-label={`Edit ${room.number}`} onClick={() => openEditRoom(room)}>✎</button>
                        <button type="button" aria-label={`Delete ${room.number}`} onClick={() => deleteRoom(room)}>▤</button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filteredRooms.length === 0 && <tr><td className="room-empty-state" colSpan="6">No rooms match your search.</td></tr>}
            </tbody>
          </table>
        </div>

        <div className="rooms-pagination">
          <span>Showing {filteredRooms.length} of {rooms.length} rooms</span>
          <div><button type="button" disabled>Previous</button><button type="button" className="current-page" aria-current="page">1</button><button type="button" disabled>Next</button></div>
        </div>
      </section>

      {isDialogOpen && (
        <div className="room-dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setIsDialogOpen(false); }}>
          <section className="room-dialog" role="dialog" aria-modal="true" aria-labelledby="room-dialog-title">
            <div className="room-dialog-heading"><div><span>ROOM INVENTORY</span><h2 id="room-dialog-title">{editingRoom ? 'Edit room' : 'Add room'}</h2></div><button type="button" aria-label="Close" onClick={() => setIsDialogOpen(false)}>×</button></div>
            <form onSubmit={saveRoom}>
              <label>Room Number<input name="roomNumber" type="number" min="1" defaultValue={editingRoom?.number.replace('Room ', '')} placeholder="e.g. 106" required /></label>
              <label>Room Type<select name="roomType" defaultValue={editingRoom?.type || roomTypes[0]?.name} required>{roomTypes.map((roomType) => <option key={roomType.id}>{roomType.name}</option>)}</select></label>
              <label>Floor / Wing<input name="floor" defaultValue={editingRoom?.floor} placeholder="e.g. Floor 1 • Wing A" required /></label>
              <div className="room-dialog-row">
                <label>Status<select name="status" defaultValue={editingRoom?.status || 'Available'}><option>Available</option><option>Reserved</option><option>Occupied</option><option>Dirty</option><option>Cleaning</option><option>Maintenance</option></select></label>
                <label>Price / Night<input name="price" type="number" min="0" step="0.01" defaultValue={editingRoom?.price.replace(/[₱,]/g, '')} placeholder="120.00" required /></label>
              </div>
              {formError && <p role="alert">{formError}</p>}
              <div className="room-dialog-actions"><button type="button" onClick={() => setIsDialogOpen(false)}>Cancel</button><button type="submit">{editingRoom ? 'Save Changes' : 'Add Room'}</button></div>
            </form>
          </section>
        </div>
      )}
    </main>
  );
}

export default ManageRoomsPage;
