import React, { useMemo, useState } from 'react';
import './RoomAvailability.css';
import { getRoomAvailabilityDetails } from './roomAvailabilityUtils';

function getLocalDateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function addDays(dateKey, days) {
  const date = new Date(`${dateKey}T00:00:00`);
  date.setDate(date.getDate() + days);
  return getLocalDateKey(date);
}

function formatDate(dateKey) {
  if (!dateKey) return 'Date not set';
  const date = new Date(`${dateKey}T00:00:00`);
  return Number.isNaN(date.getTime())
    ? dateKey
    : date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

function formatPrice(value) {
  return new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
    maximumFractionDigits: 0,
  }).format(value || 0);
}

function getRoomFloor(roomNumber) {
  return Math.floor(Number(roomNumber) / 100) || 0;
}

function RoomAvailability({ rooms, reservations = [], compact = false }) {
  const today = getLocalDateKey(new Date());
  const [arrival, setArrival] = useState(today);
  const [departure, setDeparture] = useState(addDays(today, 1));
  const [roomType, setRoomType] = useState('All room types');
  const [statusFilter, setStatusFilter] = useState('All statuses');
  const [search, setSearch] = useState('');

  const roomTypes = useMemo(
    () => [...new Set(rooms.map((room) => room.type).filter(Boolean))].sort(),
    [rooms],
  );
  const isValidDateRange = arrival && departure && departure > arrival;

  const roomDetails = useMemo(() => rooms.map((room) => {
    return {
      ...room,
      ...getRoomAvailabilityDetails(room, reservations, arrival, departure, today),
    };
  }), [arrival, departure, reservations, rooms, today]);

  const filteredRooms = roomDetails.filter((room) => {
    const term = search.trim().toLowerCase();
    const matchesSearch = !term || [room.number, room.type, room.occupant, room.label]
      .some((value) => String(value || '').toLowerCase().includes(term));
    const matchesType = roomType === 'All room types' || room.type === roomType;
    const matchesStatus = statusFilter === 'All statuses' || room.availabilityStatus === statusFilter;
    return matchesSearch && matchesType && matchesStatus;
  }).sort((first, second) => String(first.number).localeCompare(String(second.number), undefined, { numeric: true }));

  const availableCount = roomDetails.filter((room) => room.availabilityStatus === 'Available').length;
  const occupiedCount = roomDetails.filter((room) => room.status === 'Occupied').length;
  const cleaningCount = roomDetails.filter((room) => ['Dirty', 'Cleaning'].includes(room.status)).length;
  const reservedCount = roomDetails.filter((room) => room.availabilityStatus === 'Reserved').length;
  const floors = [...new Set(filteredRooms.map((room) => getRoomFloor(room.number)))].sort((first, second) => first - second);

  if (compact) {
    return (
      <section className="frontdesk-panel frontdesk-room-panel" aria-label="Room status and availability">
        <div className="frontdesk-panel-heading">
          <div className="frontdesk-step-title"><span>1</span><h2>Room Status &amp; Availability</h2></div>
          <span className="frontdesk-count">{availableCount} available</span>
        </div>
        {floors.map((floor) => (
          <div className="frontdesk-floor" key={floor}>
            <p>FLOOR {floor}</p>
            <div className="frontdesk-room-grid">
              {filteredRooms.filter((room) => getRoomFloor(room.number) === floor).map((room) => (
                <article className="frontdesk-room-card" key={room.number}>
                  <strong>{room.number}</strong>
                  <span className={`frontdesk-room-status ${room.availabilityStatus.toLowerCase()}`}>
                    {room.availabilityStatus.toUpperCase()}
                  </span>
                </article>
              ))}
            </div>
          </div>
        ))}
      </section>
    );
  }

  return (
    <section className="room-availability-page" aria-label="Room availability">
      <header className="room-availability-heading">
        <div>
          <p className="room-availability-eyebrow">FRONT OFFICE · ROOM INVENTORY</p>
          <h2>Availability by stay dates</h2>
          <p>Check room status, upcoming stays, and availability for your guests’ dates.</p>
        </div>
        <span className="room-availability-date">{new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}</span>
      </header>

      <div className="room-availability-metrics" aria-label="Room summary">
        <article><span>Total rooms</span><strong>{rooms.length}</strong><small>In hotel inventory</small></article>
        <article className="available"><span>Available for these dates</span><strong>{availableCount}</strong><small>{formatDate(arrival)} – {formatDate(departure)}</small></article>
        <article className="occupied"><span>Occupied now</span><strong>{occupiedCount}</strong><small>Currently checked in</small></article>
        <article className="cleaning"><span>Needs cleaning</span><strong>{cleaningCount}</strong><small>Not ready for check-in</small></article>
      </div>

      <section className="room-availability-search">
        <div className="room-availability-search-heading">
          <div><h3>Find an available room</h3><p>Availability updates when you change the stay dates.</p></div>
          <span>{reservedCount} reserved for selected dates</span>
        </div>
        <div className="room-availability-filters">
          <label>Check-in<input type="date" value={arrival} onChange={(event) => {
            setArrival(event.target.value);
            if (event.target.value && departure <= event.target.value) setDeparture(addDays(event.target.value, 1));
          }} /></label>
          <label>Check-out<input type="date" min={arrival || undefined} value={departure} onChange={(event) => setDeparture(event.target.value)} /></label>
          <label>Room type<select value={roomType} onChange={(event) => setRoomType(event.target.value)}>
            <option>All room types</option>
            {roomTypes.map((type) => <option key={type}>{type}</option>)}
          </select></label>
          <label>Room status<select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
            {['All statuses', 'Available', 'Reserved', 'Occupied', 'Dirty', 'Cleaning', 'Maintenance', 'Unavailable'].map((status) => <option key={status}>{status}</option>)}
          </select></label>
          <label className="room-availability-search-input">Search rooms<input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Room number or guest" /></label>
        </div>
        {!isValidDateRange && <p className="room-availability-validation" role="alert">Check-out must be after check-in.</p>}
      </section>

      <section className="room-availability-inventory">
        <div className="room-availability-inventory-heading">
          <div><h3>Room inventory</h3><p>{filteredRooms.length} of {rooms.length} rooms shown</p></div>
          <div className="room-availability-legend" aria-label="Room status key">
            {['Available', 'Reserved', 'Occupied', 'Dirty', 'Cleaning', 'Maintenance'].map((status) => (
              <span key={status}><i className={status.toLowerCase()} />{status}</span>
            ))}
          </div>
        </div>

        {!filteredRooms.length ? (
          <div className="room-availability-empty">No rooms match these filters.</div>
        ) : floors.map((floor) => (
          <div className="room-availability-floor" key={floor}>
            <div className="room-availability-floor-heading"><strong>Floor {floor}</strong><span>{filteredRooms.filter((room) => getRoomFloor(room.number) === floor).length} rooms</span></div>
            <div className="room-availability-grid">
              {filteredRooms.filter((room) => getRoomFloor(room.number) === floor).map((room) => (
                    <article className={`room-availability-card ${room.availabilityStatus.toLowerCase()}`} key={room.number}>
                  <div className="room-availability-card-top">
                    <div><span>ROOM</span><strong>{room.number}</strong></div>
                    <span className={`room-availability-status ${room.availabilityStatus.toLowerCase()}`}>{room.availabilityStatus}</span>
                  </div>
                  <h4>{room.type}</h4>
                  <p className="room-availability-rate">{formatPrice(room.price)} <span>/ night</span></p>
                  <div className="room-availability-card-detail">
                    {room.availabilityStatus === 'Occupied' && <span>Guest: {room.occupant || 'Currently in-house'}</span>}
                    {room.conflictingReservation && <span>Booked: {room.conflictingReservation.guest} · {formatDate(room.conflictingReservation.arrival)} – {formatDate(room.conflictingReservation.departure)}</span>}
                    {room.availabilityStatus === 'Dirty' && <span>Waiting for housekeeping</span>}
                    {room.availabilityStatus === 'Cleaning' && <span>Housekeeping in progress</span>}
                    {room.availabilityStatus === 'Maintenance' && <span>Under maintenance</span>}
                    {room.availabilityStatus === 'Available' && <span>Ready for the selected dates</span>}
                    {room.availabilityStatus === 'Reserved' && !room.conflictingReservation && <span>Reserved for a guest</span>}
                    {room.availabilityStatus === 'Unavailable' && <span>Enter a valid check-in and check-out range</span>}
                  </div>
                    </article>
              ))}
            </div>
          </div>
        ))}
      </section>
    </section>
  );
}

export default RoomAvailability;
