import React, { useMemo, useState } from 'react';
import NotificationModal from '../shared/NotificationModal';

function getTodayDate() {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, '0');
  const day = String(today.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function formatDate(value) {
  if (!value) return '—';
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

function CheckIn({ reservations, onUpdate }) {
  const [search, setSearch] = useState('');
  const [reservationId, setReservationId] = useState('');
  const [foundReservation, setFoundReservation] = useState(null);
  const [selectedReservation, setSelectedReservation] = useState(null);
  const [lookupMessage, setLookupMessage] = useState('');
  const emptyCheckInForm = { guestName: '', idType: '', idNumber: '', paymentStatus: '', paymentMethod: '', paymentReference: '', paymentAmount: '', termsAccepted: false };
  const [checkInForm, setCheckInForm] = useState(emptyCheckInForm);
  const today = getTodayDate();
  const arrivals = useMemo(() => reservations
    .filter((reservation) => ['Reserved', 'Confirmed', 'In-House'].includes(reservation.status))
    .filter((reservation) => {
      const term = search.trim().toLowerCase();
      return !term || [reservation.guest, reservation.room, reservation.type, reservation.email]
        .some((value) => String(value || '').toLowerCase().includes(term));
    }), [reservations, search]);
  const readyCount = arrivals.filter((reservation) => reservation.status !== 'In-House' && reservation.arrival <= today).length;
  const inHouseCount = arrivals.filter((reservation) => reservation.status === 'In-House').length;

  function findReservation(event) {
    event.preventDefault();
    const enteredId = reservationId.trim().toLowerCase();
    const match = reservations.find((reservation) => {
      const rawId = String(reservation.id || '').toLowerCase();
      const formattedId = formatReservationId(reservation.id).toLowerCase();
      return enteredId === rawId || enteredId === formattedId;
    });

    setFoundReservation(match || null);
    setSelectedReservation(null);
    setCheckInForm(emptyCheckInForm);
    setLookupMessage(match ? '' : 'No reservation found. Enter the booking reference exactly as shown on the confirmation.');
  }

  function selectFoundReservation(reservation) {
    setSelectedReservation(reservation);
    setCheckInForm({ ...emptyCheckInForm, guestName: reservation.guest || '', idType: reservation.idType || '', idNumber: reservation.idNumber || '' });
  }

  function checkInSelectedReservation(event) {
    event.preventDefault();
    if (!selectedReservation || !checkInForm.guestName.trim() || !checkInForm.idType || !checkInForm.idNumber.trim() || !checkInForm.paymentStatus || !checkInForm.paymentMethod || !checkInForm.termsAccepted) return;
    onUpdate(selectedReservation.id, 'In-House', { guestNameVerified: checkInForm.guestName.trim(), idType: checkInForm.idType, idNumber: checkInForm.idNumber.trim(), paymentStatus: checkInForm.paymentStatus, paymentMethod: checkInForm.paymentMethod, paymentReference: checkInForm.paymentReference.trim(), paymentAmount: Number(checkInForm.paymentAmount) || 0, paymentVerifiedAt: new Date().toISOString(), checkedInAt: new Date().toISOString() });
  }

  return (
    <section className="frontdesk-reservations-page" aria-label="Check-in management">
      <div className="frontdesk-page-heading">
        <div>
          <h2>Check-in</h2>
          <p className="frontdesk-subtitle">Process today’s arrivals and manage guests currently in-house.</p>
        </div>
      </div>

      <section className="frontdesk-reservation-metrics" aria-label="Check-in summary">
        <article className="frontdesk-reservation-metric"><p>Ready for check-in</p><strong>{readyCount}</strong><small>Arrivals today or earlier</small></article>
        <article className="frontdesk-reservation-metric"><p>Upcoming arrivals</p><strong>{arrivals.filter((reservation) => reservation.status !== 'In-House' && reservation.arrival > today).length}</strong><small>Scheduled for a future date</small></article>
        <article className="frontdesk-reservation-metric"><p>Currently in-house</p><strong>{inHouseCount}</strong><small>Guests checked in</small></article>
      </section>

      <section className="frontdesk-reservations-panel" aria-label="Check-in queue">
        <section className="frontdesk-checkin-lookup" aria-label="Find reservation for check-in">
          <div className="frontdesk-panel-heading">
            <div className="frontdesk-step-title"><span>1</span><h3>Find reservation</h3></div>
          </div>
          <p>Enter the reservation ID from the guest&apos;s booking confirmation to begin check-in.</p>
          <form className="frontdesk-checkin-lookup-form" onSubmit={findReservation}>
            <label htmlFor="checkin-reservation-id">Reservation ID</label>
            <input
              id="checkin-reservation-id"
              value={reservationId}
              onChange={(event) => { setReservationId(event.target.value); setLookupMessage(''); setFoundReservation(null); setSelectedReservation(null); }}
              placeholder="e.g. RES-000001"
              autoComplete="off"
              required
            />
            <button type="submit" className="frontdesk-primary-button">Find reservation</button>
          </form>
          {foundReservation && !selectedReservation && (
            <button type="button" className="frontdesk-checkin-confirmation frontdesk-checkin-result" aria-label={`Select reservation for ${foundReservation.guest}`} onClick={() => selectFoundReservation(foundReservation)}>
              <div>
                <strong>{foundReservation.guest}</strong>
                <span>{formatReservationId(foundReservation.id)} Â· Room {foundReservation.room} Â· {foundReservation.type}</span>
                <span>{formatDate(foundReservation.arrival)} â€“ {formatDate(foundReservation.departure)}</span>
              </div>
              <span className="frontdesk-checkin-result-action">Click to select this reservation</span>
            </button>
          )}
          {selectedReservation && (
            <form className="frontdesk-checkin-confirmation" aria-label="Reservation verification" onSubmit={checkInSelectedReservation}>
              <div>
                <strong>{selectedReservation.guest}</strong>
                <span>{formatReservationId(selectedReservation.id)} · Room {selectedReservation.room} · {selectedReservation.type}</span>
                <span>{formatDate(selectedReservation.arrival)} – {formatDate(selectedReservation.departure)}</span>
              </div>
              {selectedReservation.status === 'In-House' ? (
                <span className="frontdesk-reservation-status in-house">ALREADY CHECKED IN</span>
              ) : selectedReservation.status === 'Checked-Out' || selectedReservation.status === 'Cancelled' || selectedReservation.status === 'No-Show' ? (
                <span className="frontdesk-form-validation">This reservation is {selectedReservation.status.toLowerCase()} and cannot be checked in.</span>
              ) : selectedReservation.arrival > today ? (
                <span className="frontdesk-reservation-no-action">Check-in opens {formatDate(selectedReservation.arrival)}</span>
              ) : (
                <div className="frontdesk-checkin-verification-fields">
                  <label>Guest full name<input value={checkInForm.guestName} onChange={(event) => setCheckInForm((current) => ({ ...current, guestName: event.target.value }))} required /></label>
                  <label>Valid ID type<select value={checkInForm.idType} onChange={(event) => setCheckInForm((current) => ({ ...current, idType: event.target.value }))} required><option value="">Select ID</option><option>Passport</option><option>Driver&apos;s License</option><option>National ID</option><option>Other Government ID</option></select></label>
                  <label>ID number<input value={checkInForm.idNumber} onChange={(event) => setCheckInForm((current) => ({ ...current, idNumber: event.target.value }))} required /></label>
                  <label>Payment status<select value={checkInForm.paymentStatus} onChange={(event) => setCheckInForm((current) => ({ ...current, paymentStatus: event.target.value }))} required><option value="">Select status</option><option>Paid in full</option><option>Deposit paid</option><option>Pay at checkout</option></select></label>
                  <label>Payment method<select value={checkInForm.paymentMethod} onChange={(event) => setCheckInForm((current) => ({ ...current, paymentMethod: event.target.value }))} required><option value="">Select method</option><option>Cash</option><option>Credit/Debit Card</option><option>Bank Transfer</option><option>Online Payment</option><option>Not applicable</option></select></label>
                  <label>Amount received<input type="number" min="0" step="0.01" value={checkInForm.paymentAmount} onChange={(event) => setCheckInForm((current) => ({ ...current, paymentAmount: event.target.value }))} placeholder="0.00" /></label>
                  <label>Payment reference<input value={checkInForm.paymentReference} onChange={(event) => setCheckInForm((current) => ({ ...current, paymentReference: event.target.value }))} placeholder="Receipt or transaction no." /></label>
                  <label className="frontdesk-checkin-checkbox"><input type="checkbox" checked={checkInForm.termsAccepted} onChange={(event) => setCheckInForm((current) => ({ ...current, termsAccepted: event.target.checked }))} /> Guest confirmed stay details and hotel policies</label>
                  <button type="submit">Complete check-in</button>
                </div>
              )}
            </form>
          )}
        </section>
        <div className="frontdesk-reservation-filters">
          <label className="frontdesk-reservation-search">
            <span aria-hidden="true">⌕</span>
            <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search guest, room, or email..." aria-label="Search check-in queue" />
          </label>
        </div>
        <div className="frontdesk-reservations-table-wrap">
          <table className="frontdesk-reservations-table">
            <thead><tr><th>Reservation ID</th><th>Guest</th><th>Stay dates</th><th>Room</th><th>Status</th><th>Action</th></tr></thead>
            <tbody>
              {arrivals.map((reservation) => {
                const canCheckIn = reservation.status !== 'In-House' && reservation.arrival <= today;
                return <tr key={reservation.id}>
                  <td><strong>{formatReservationId(reservation.id)}</strong><small>Booking reference</small></td>
                  <td><strong>{reservation.guest}</strong><small>{reservation.email || reservation.phone || 'Guest contact not provided'}</small></td>
                  <td><span>{formatDate(reservation.arrival)} – {formatDate(reservation.departure)}</span></td>
                  <td><strong>Room {reservation.room}</strong><small>{reservation.type}</small></td>
                  <td><span className={`frontdesk-reservation-status ${reservation.status.toLowerCase().replace(/\s+/g, '-')}`}>{reservation.status === 'In-House' ? 'IN-HOUSE' : reservation.status.toUpperCase()}</span></td>
                  <td className="frontdesk-reservation-actions">
                    {canCheckIn && <span className="frontdesk-reservation-no-action">Use reservation ID above</span>}
                    {reservation.status !== 'In-House' && !canCheckIn && <span className="frontdesk-reservation-no-action">Opens {formatDate(reservation.arrival)}</span>}
                    {reservation.status === 'In-House' && <button type="button" className="checkout" onClick={() => onUpdate(reservation.id, 'Checked-Out')}>Check-out</button>}
                  </td>
                </tr>;
              })}
              {!arrivals.length && <tr><td className="frontdesk-reservations-empty" colSpan="6">No check-in records match your search.</td></tr>}
            </tbody>
          </table>
        </div>
        <NotificationModal type="error" message={lookupMessage} onClose={() => setLookupMessage('')} />
      </section>
    </section>
  );
}

function formatReservationId(id) {
  const value = String(id || '').replace(/^RES-/, '');
  return `RES-${value.padStart(6, '0')}`;
}

export default CheckIn;
