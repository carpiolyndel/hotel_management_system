import React, { useMemo, useState } from 'react';
import NewReservationForm from './NewReservation';

const PAGE_SIZE = 4;

function Reservation({ reservations, rooms, onUpdate, onCreate }) {
  const [showForm, setShowForm] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All bookings');
  const [typeFilter, setTypeFilter] = useState('All room types');
  const [startDateFilter, setStartDateFilter] = useState('');
  const [endDateFilter, setEndDateFilter] = useState('');
  const [page, setPage] = useState(1);
  const roomTypes = useMemo(
    () => [...new Set([...rooms.map((room) => room.type), ...reservations.map((reservation) => reservation.type)])],
    [rooms, reservations],
  );
  const counts = useMemo(() => ({
    total: reservations.length,
    arrivalsToday: reservations.filter((reservation) => reservation.arrival === getTodayDate()).length,
    occupancy: rooms.length
      ? Math.round((rooms.filter((room) => room.status === 'Occupied').length / rooms.length) * 1000) / 10
      : 0,
    pending: reservations.filter((reservation) => reservation.status === 'Pending').length,
  }), [reservations, rooms]);
  const filteredReservations = useMemo(() => {
    const term = search.trim().toLowerCase();
    return reservations.filter((reservation) => {
      const matchesSearch = !term || [
        reservation.id, formatReservationId(reservation.id), reservation.guest, reservation.email, reservation.phone, reservation.room, reservation.type,
      ].some((value) => String(value || '').toLowerCase().includes(term));
      return matchesSearch
        && (statusFilter === 'All bookings' || reservation.status === statusFilter)
        && (typeFilter === 'All room types' || reservation.type === typeFilter)
        && (!startDateFilter || reservation.departure >= startDateFilter)
        && (!endDateFilter || reservation.arrival <= endDateFilter);
    });
  }, [reservations, search, statusFilter, typeFilter, startDateFilter, endDateFilter]);
  const pageCount = Math.max(1, Math.ceil(filteredReservations.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const firstIndex = (currentPage - 1) * PAGE_SIZE;
  const visibleReservations = filteredReservations.slice(firstIndex, firstIndex + PAGE_SIZE);

  function updateFilter(setter, value) {
    setter(value);
    setPage(1);
  }

  function saveReservation(details) {
    if (onCreate(details)) setShowForm(false);
  }

  if (showForm) {
    return (
      <NewReservationForm
        rooms={rooms}
        reservations={reservations}
        roomTypes={roomTypes}
        onCancel={() => setShowForm(false)}
        onSave={saveReservation}
      />
    );
  }

  return (
    <div className="frontdesk-reservations-page">
      <div className="frontdesk-page-heading">
        <div><p className="frontdesk-subtitle">Manage guest check-ins, table/room bookings, and stay details.</p></div>
        <button type="button" className="frontdesk-primary-button" onClick={() => setShowForm(true)}>
          <span aria-hidden="true">＋</span> New reservation
        </button>
      </div>

      <section className="frontdesk-reservation-metrics" aria-label="Reservation summary">
        <ReservationMetric label="Total Reservations" value={counts.total} helper="All bookings" />
        <ReservationMetric label="Today's Arrivals" value={counts.arrivalsToday} helper="Expected check-ins" />
        <ReservationMetric label="Occupancy Rate" value={`${counts.occupancy}%`} helper="Rooms currently occupied" />
        <ReservationMetric label="Pending Inquiries" value={counts.pending} helper="Requires action" />
      </section>

      <section className="frontdesk-reservations-panel" aria-label="Reservations list">
        <div className="frontdesk-reservation-filters">
          <label className="frontdesk-reservation-search">
            <span aria-hidden="true">⌕</span>
            <input type="search" value={search} onChange={(event) => updateFilter(setSearch, event.target.value)} placeholder="Search guest, room, or email..." aria-label="Search reservations" />
          </label>
          <label className="frontdesk-reservation-filter">
            <select value={statusFilter} onChange={(event) => updateFilter(setStatusFilter, event.target.value)} aria-label="Filter reservations by status">
              <option>All bookings</option>
              {['Reserved', 'Confirmed', 'In-House', 'Checked-Out', 'Pending', 'Cancelled'].map((status) => <option key={status}>{status}</option>)}
            </select>
          </label>
          <label className="frontdesk-reservation-filter">
            <select value={typeFilter} onChange={(event) => updateFilter(setTypeFilter, event.target.value)} aria-label="Filter reservations by room type">
              <option>All room types</option>
              {roomTypes.map((type) => <option key={type}>{type}</option>)}
            </select>
          </label>
          <div className="frontdesk-reservation-date-range" aria-label="Filter reservations by date range">
            <label><span className="frontdesk-filter-label">From</span>
              <input type="date" value={startDateFilter} onChange={(event) => updateFilter(setStartDateFilter, event.target.value)} aria-label="Check-in date from" />
            </label>
            <span aria-hidden="true">–</span>
            <label><span className="frontdesk-filter-label">To</span>
              <input type="date" value={endDateFilter} onChange={(event) => updateFilter(setEndDateFilter, event.target.value)} aria-label="Check-out date to" />
            </label>
          </div>
        </div>
        <div className="frontdesk-reservations-table-wrap">
          <table className="frontdesk-reservations-table">
            <thead><tr><th>Reservation ID</th><th>Guest details</th><th>Check-in / Out</th><th>Room / Unit</th><th>Party size</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody>
              {visibleReservations.map((reservation) => (
                <tr key={reservation.id}>
                  <td><strong>{formatReservationId(reservation.id)}</strong><small>Booking reference</small></td>
                  <td><strong>{reservation.guest}</strong><small>{reservation.email || reservation.phone || 'Guest contact not provided'}</small></td>
                  <td><span>{formatDate(reservation.arrival)} – {formatDate(reservation.departure)}</span><small>{getNights(reservation.arrival, reservation.departure)}</small></td>
                  <td><strong>Room {reservation.room}</strong><small>{reservation.type}</small></td>
                  <td>{reservation.guests || 1} {reservation.guests === 1 || !reservation.guests ? 'Adult' : 'Guests'}</td>
                  <td><span className={`frontdesk-reservation-status ${getStatusClass(reservation.status)}`}>{getStatusLabel(reservation.status)}</span></td>
                  <td className="frontdesk-reservation-actions">
                    {['Reserved', 'Confirmed'].includes(reservation.status) && <><button type="button" disabled={!reservation.arrival || getDateKey(reservation.arrival) > getTodayDate()} title={getDateKey(reservation.arrival) > getTodayDate() ? `Check-in opens ${formatDate(reservation.arrival)}` : undefined} onClick={() => onUpdate(reservation.id, 'In-House')}>Check-in</button><button type="button" className="cancel" aria-label={`Cancel reservation for ${reservation.guest}`} onClick={() => onUpdate(reservation.id, 'Cancelled')}>Cancel</button>{reservation.arrival && getDateKey(reservation.arrival) <= getTodayDate() && <button type="button" className="no-show" aria-label={`Mark ${reservation.guest} as no-show`} onClick={() => onUpdate(reservation.id, 'No-Show')}>No-show</button>}</>}
                    {reservation.status === 'In-House' && <button type="button" className="checkout" onClick={() => onUpdate(reservation.id, 'Checked-Out')}>Check-out</button>}
                    {['Checked-Out', 'Pending', 'Cancelled', 'No-Show'].includes(reservation.status) && <span className="frontdesk-reservation-no-action">—</span>}
                  </td>
                </tr>
              ))}
              {visibleReservations.length === 0 && <tr><td className="frontdesk-reservations-empty" colSpan="7">No reservations match these filters.</td></tr>}
            </tbody>
          </table>
        </div>
        <div className="frontdesk-reservations-pagination">
          <span>Showing {filteredReservations.length ? firstIndex + 1 : 0}–{Math.min(firstIndex + PAGE_SIZE, filteredReservations.length)} of {filteredReservations.length}</span>
          <div>
            <button type="button" aria-label="Previous page" onClick={() => setPage((current) => Math.max(1, current - 1))} disabled={currentPage === 1}>‹</button>
            {Array.from({ length: pageCount }, (_, index) => (
              <button type="button" key={index + 1} className={currentPage === index + 1 ? 'active' : ''} aria-label={`Page ${index + 1}`} aria-current={currentPage === index + 1 ? 'page' : undefined} onClick={() => setPage(index + 1)}>{index + 1}</button>
            ))}
            <button type="button" aria-label="Next page" onClick={() => setPage((current) => Math.min(pageCount, current + 1))} disabled={currentPage === pageCount}>›</button>
          </div>
        </div>
      </section>
    </div>
  );
}

function ReservationMetric({ label, value, helper }) {
  return <article className="frontdesk-reservation-metric"><p>{label}</p><div><strong>{value}</strong></div><small><span aria-hidden="true">•</span>{helper}</small></article>;
}

function formatDate(value) {
  if (!value || value === 'Arrival' || value === 'Departure' || value === 'Today') return value || '—';
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

function getTodayDate() {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, '0');
  const day = String(today.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getDateKey(value) {
  return String(value || '').slice(0, 10);
}

function getNights(arrival, departure) {
  const start = new Date(`${arrival}T00:00:00`);
  const end = new Date(`${departure}T00:00:00`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return 'Stay dates';
  const nights = Math.ceil((end - start) / 86400000);
  return `${nights} ${nights === 1 ? 'Night' : 'Nights'}`;
}

function getStatusClass(status) {
  return status.toLowerCase().replace(/\s+/g, '-');
}

function getStatusLabel(status) {
  return status === 'Confirmed' ? 'Reserved' : status;
}

function formatReservationId(id) {
  const value = String(id || '').replace(/^RES-/, '');
  return `RES-${value.padStart(6, '0')}`;
}

export default Reservation;
