import React, { useMemo, useState } from 'react';
import './FrontdeskDashboard.css';
import '../role-ui.css';
import FrontdeskSidebar from './FrontdeskSidebar';
import Reservation from './Reservation';
import CheckIn from './CheckIn';
import BillingPanel from './Bills&Payment';
import RoomAvailability from './RoomAvailability';
import AccountSettings from '../AccountSettings';
import { readUserProfile } from '../userProfile';
import { getAvailableRoomsForStay, getReservationNights } from './roomAvailabilityUtils';
import { defaultHotelRooms, defaultHotelReservations, SHARED_HOTEL_KEYS, useSharedList } from '../sharedHotelData';
import PeriodicReports from '../shared/PeriodicReports';
import NotificationModal from '../shared/NotificationModal';
import { sendReservationEmail } from '../emailService';
import { api, flushHotelData, loadHotelData } from '../apiStorage';
import ProfileIcon from '../shared/ProfileIcon';

function formatReservationId(id) {
  const value = String(id || '').replace(/^RES-/, '');
  return `RES-${value.padStart(6, '0')}`;
}

function normalizeReservationValue(value) {
  return String(value || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function normalizePhone(value) {
  return String(value || '').replace(/\D/g, '');
}

function getDateOffset(offset) {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getDateKey(value) {
  return String(value || '').slice(0, 10);
}

function normalizeCheckInPaymentStatus(value) {
  if (value === 'Paid in full' || value === 'Paid') return 'Paid';
  if (value === 'Deposit paid' || value === 'Partial') return 'Partial';
  return 'Pending';
}

function FrontdeskDashboard({ onLogout }) {
  const [activePage, setActivePage] = useState('Dashboard');
  const [isAccountSettingsOpen, setIsAccountSettingsOpen] = useState(false);
  const [profile, setProfile] = useState(() => readUserProfile('Frontdesk'));
  const [rooms, setRooms] = useSharedList(SHARED_HOTEL_KEYS.rooms, defaultHotelRooms);
  const [reservations, setReservations] = useSharedList(SHARED_HOTEL_KEYS.reservations, defaultHotelReservations);
  const [bills, setBills] = useSharedList(SHARED_HOTEL_KEYS.bills, []);
  const [notice, setNotice] = useState('');

  const guests = reservations;

  function navigateTo(page) {
    setActivePage(page);
    setNotice('');
  }

  function createDetailedReservation(details) {
    const guestName = normalizeReservationValue(details.guest);
    const guestEmail = normalizeReservationValue(details.email);
    const guestPhone = normalizePhone(details.phone);
    const identityNumber = normalizeReservationValue(details.idNumber);
    const activeStatuses = ['Pending', 'Reserved', 'Confirmed', 'Arriving', 'In-House'];
    const duplicateReservation = reservations.find((reservation) => {
      if (!activeStatuses.includes(reservation.status)) return false;
      const sameName = guestName && normalizeReservationValue(reservation.guest) === guestName;
      const sameEmail = guestEmail && normalizeReservationValue(reservation.email) === guestEmail;
      const samePhone = guestPhone && normalizePhone(reservation.phone) === guestPhone;
      const sameIdentity = identityNumber && normalizeReservationValue(reservation.idNumber) === identityNumber;
      return sameName || sameEmail || samePhone || sameIdentity;
    });
    if (duplicateReservation) {
      setNotice(`Duplicate reservation blocked. ${duplicateReservation.guest} already has an active reservation (${formatReservationId(duplicateReservation.id)}). Cancel or complete the existing reservation before creating another one.`);
      return false;
    }

    const room = rooms.find((entry) => entry.number === String(details.room) && entry.type === details.type);
    const roomStillAvailable = room && getAvailableRoomsForStay(
      rooms,
      reservations,
      details.arrival,
      details.departure,
      details.type,
    ).some((entry) => entry.number === room.number);
    if (!roomStillAvailable) {
      setNotice(`Room ${details.room} is no longer available for those dates. Check availability and select another room.`);
      return false;
    }
    addReservation(details, room);
    return true;
  }

  function addReservation(details, room) {
    const nextReservation = {
      id: Date.now(),
      ...details,
      status: 'Confirmed',
    };
    setReservations((current) => [nextReservation, ...current]);
    setRooms((current) => current.map((entry) => entry.number === room.number ? { ...entry, status: 'Reserved', label: 'RESERVED' } : entry));
    const reservationMessage = `Reservation successful! ${formatReservationId(nextReservation.id)} is confirmed for ${nextReservation.guest}. Room ${room.number}, ${formatGuestDate(nextReservation.arrival)} to ${formatGuestDate(nextReservation.departure)}.`;
    setNotice(`${reservationMessage} Sending confirmation email to ${nextReservation.email}...`);

    sendReservationEmail(nextReservation)
      .then(() => setNotice(`${reservationMessage} Confirmation email sent to ${nextReservation.email}.`))
      .catch((error) => setNotice(`${reservationMessage} Confirmation email failed: ${error.message}`));
  }
  async function updateReservation(id, status, checkInDetails = {}) {
    const reservation = reservations.find((entry) => entry.id === id);
    if (!reservation) return;
    const currentStatus = String(reservation.status || '').trim().toLowerCase().replace(/\s+/g, '-');
    if (status === 'Cancelled' || status === 'No-Show') {
      if (!['Reserved', 'Confirmed', 'Pending'].includes(reservation.status)) {
        setNotice(`${reservation.guest}'s reservation cannot be ${status === 'Cancelled' ? 'cancelled' : 'marked no-show'} from its current status.`);
        return;
      }
      if (status === 'No-Show' && (!reservation.arrival || getDateKey(reservation.arrival) > getDateOffset(0))) {
        setNotice(`${reservation.guest} can only be marked no-show on or after the arrival date.`);
        return;
      }
      try {
        await flushHotelData();
        await api(`/api/reservations/${encodeURIComponent(id)}/status`, { method: 'PATCH', body: JSON.stringify({ status }) });
        await loadHotelData();
      } catch (error) {
        setNotice(`Unable to update reservation status: ${error.message}`);
        return;
      }
      setReservations((current) => current.map((entry) => entry.id === id ? { ...entry, status } : entry));
      const hasOtherActiveReservation = reservations.some((entry) => (
        entry.id !== id
        && String(entry.room) === String(reservation.room)
        && ['Reserved', 'Confirmed', 'Arriving', 'In-House'].includes(entry.status)
      ));
      if (!hasOtherActiveReservation) {
        setRooms((current) => current.map((room) => (
          String(room.number) === String(reservation.room) && room.status === 'Reserved'
            ? { ...room, status: 'Available', label: 'AVAILABLE' }
            : room
        )));
      }
      setNotice(`${reservation.guest}'s reservation marked ${status === 'No-Show' ? 'no-show' : 'cancelled'}. The room is released if no other active reservation uses it.`);
      return;
    }
    if (status === 'In-House' && (!reservation.arrival || getDateKey(reservation.arrival) > getDateOffset(0))) {
      setNotice(`${reservation.guest} can check in on ${reservation.arrival || 'the scheduled arrival date'}.`);
      return;
    }
    const assignedRoom = rooms.find((room) => String(room.number) === String(reservation.room));
    if (status === 'In-House' && !assignedRoom) {
      setNotice(`Room ${reservation.room} is not in the room inventory. Check the reservation assignment.`);
      return;
    }
    if (status === 'In-House' && !['Available', 'Reserved'].includes(assignedRoom.status)) {
      setNotice(`Room ${reservation.room} is ${assignedRoom.status.toLowerCase()} and is not ready for check-in. Housekeeping must mark it available first.`);
      return;
    }
    if (status === 'Checked-Out' && currentStatus !== 'in-house') {
      setNotice(`${reservation.guest} cannot be checked out because the current status is ${reservation.status || 'unknown'}.`);
      return;
    }
    if (status === 'Checked-Out') {
      try {
        await flushHotelData();
        await api(`/api/reservations/${encodeURIComponent(id)}/status`, { method: 'PATCH', body: JSON.stringify({ status }) });
        await loadHotelData();
      } catch (error) {
        setNotice(`Unable to check out ${reservation.guest}: ${error.message}`);
        return;
      }
    }
    if (status === 'In-House') {
      try {
        await flushHotelData();
        const paymentStatus = normalizeCheckInPaymentStatus(checkInDetails.paymentStatus);
        await api('/api/checkin', { method: 'POST', body: JSON.stringify({ reservationId: id, paymentStatus, paymentMethod: checkInDetails.paymentMethod || '', paymentReference: checkInDetails.paymentReference || '' }) });
        await loadHotelData();
      } catch (error) {
        setNotice(`Unable to check in ${reservation.guest}: ${error.message}`);
        return;
      }
    }
    setReservations((current) => current.map((entry) => entry.id === id ? { ...entry, ...checkInDetails, paymentStatus: status === 'In-House' ? normalizeCheckInPaymentStatus(checkInDetails.paymentStatus) : checkInDetails.paymentStatus, status } : entry));
    if (status === 'In-House') {
      setRooms((current) => current.map((room) => room.number === reservation.room ? { ...room, status: 'Occupied', label: 'IN-HOUSE' } : room));
    } else if (status === 'Checked-Out') {
      setRooms((current) => current.map((room) => String(room.number) === String(reservation.room) ? { ...room, status: 'Dirty', label: 'DIRTY' } : room));
      if (!bills.some((bill) => bill.id === reservation.id)) {
        const room = rooms.find((entry) => entry.number === reservation.room);
        const total = Number(reservation.amount) || (Number(room?.price) || 0) * getReservationNights(reservation.arrival, reservation.departure);
        setBills((current) => [{
          id: reservation.id,
          guest: reservation.guest,
          room: reservation.room,
          totalAmount: total,
          paidAmount: Number(reservation.deposit) || 0,
          amount: Math.max(0, total - (Number(reservation.deposit) || 0)),
          status: total - (Number(reservation.deposit) || 0) <= 0 ? 'Paid' : 'Due',
          paymentMethod: reservation.paymentMethod || '',
          paidAt: Number(reservation.deposit) > 0 ? reservation.depositPaidAt : '',
          dueDate: reservation.departure || getDateOffset(1),
        }, ...current]);
      }
    }
    setNotice(status === 'Checked-Out'
      ? `${reservation.guest} checked out. A bill has been generated and is ready in Bills & Payments.`
      : `${reservation.guest} marked ${status.toLowerCase()}.`);
  }

  async function markBillPaid(id, paymentMethod, paymentAmount) {
    const bill = bills.find((entry) => entry.id === id);
    if (!bill || bill.status === 'Paid') return;
    const amount = Math.min(Math.max(0, Number(paymentAmount) || Number(bill.amount) || 0), Number(bill.amount) || 0);
    if (!amount) return;
    try {
      await flushHotelData();
      await api('/api/payments', { method: 'POST', body: JSON.stringify({ reservationId: id, amount, paymentMethod }) });
      await loadHotelData();
      const remaining = Math.max(0, (Number(bill.amount) || 0) - amount);
      setNotice(`${formatCurrency(amount)} payment recorded for ${bill.guest} via ${paymentMethod}. ${remaining ? `${formatCurrency(remaining)} remaining.` : 'Invoice fully paid.'}`);
    } catch (error) {
      setNotice(`Unable to record payment for ${bill.guest}: ${error.message}`);
    }
  }

  function recordPaymentFailure(id, paymentMethod) {
    const bill = bills.find((entry) => entry.id === id);
    if (!bill || bill.status === 'Paid') return;
    const paymentError = 'Payment was not completed. The invoice remains unpaid; check the payment method and retry.';
    setBills((current) => current.map((entry) => entry.id === id
      ? {
        ...entry,
        paymentAttemptStatus: 'Failed',
        paymentAttemptedAt: new Date().toISOString(),
        attemptedPaymentMethod: paymentMethod,
        paymentError,
      }
      : entry));
    setNotice(`Payment attempt for ${bill.guest} failed. The invoice remains unpaid.`);
  }

  async function addServiceCharge(id, charge) {
    try {
      await flushHotelData();
      await api(`/api/reservations/${encodeURIComponent(id)}/service-charges`, {
        method: 'POST',
        body: JSON.stringify(charge),
      });
      await loadHotelData();
      setNotice(`${charge.name} charge added to the guest bill and saved.`);
    } catch (error) {
      setNotice(`Unable to add ${charge.name} charge: ${error.message}`);
    }
  }

  function createMissingInvoices() {
    const existingBillIds = new Set(bills.map((bill) => bill.id));
    const newInvoices = reservations
      .filter((reservation) => reservation.status === 'Checked-Out' && !existingBillIds.has(reservation.id))
      .map((reservation) => {
        const room = rooms.find((entry) => entry.number === reservation.room);
        const total = Number(reservation.amount) || (Number(room?.price) || 0) * getReservationNights(reservation.arrival, reservation.departure);
        return {
          id: reservation.id,
          guest: reservation.guest,
          room: reservation.room,
          totalAmount: total,
          paidAmount: Number(reservation.deposit) || 0,
          amount: Math.max(0, total - (Number(reservation.deposit) || 0)),
          status: total - (Number(reservation.deposit) || 0) <= 0 ? 'Paid' : 'Due',
          paymentMethod: reservation.paymentMethod || '',
          paidAt: Number(reservation.deposit) > 0 ? reservation.depositPaidAt : '',
          dueDate: reservation.departure || getDateOffset(1),
        };
      });
    if (newInvoices.length) {
      setBills((current) => [...newInvoices, ...current]);
      setNotice(`${newInvoices.length} invoice${newInvoices.length === 1 ? '' : 's'} created.`);
    } else {
      setNotice('All reservations already have invoices.');
    }
  }

  return (
    <div className="frontdesk-app">
      <FrontdeskSidebar
        activeNav={activePage}
        onNavChange={navigateTo}
        onLogout={onLogout}
        profile={profile}
      />

      <main className="frontdesk-main">
        <header className="frontdesk-topbar">
          <div>
            <p className="frontdesk-topbar-kicker">FRONTDESK DASHBOARD</p>
            <h1>{activePage === 'Reservation' ? 'Reservations' : activePage === 'Check-in' ? 'Check-in' : activePage === 'Guest' ? 'Guest Directory' : activePage}</h1>
          </div>
          <div className="frontdesk-topbar-actions">
            <label className="frontdesk-search-box"><span aria-hidden="true">⌕</span><input type="search" placeholder="Search data..." aria-label="Search dashboard data" /></label>
            <button type="button" className="frontdesk-notification-button" aria-label="Notifications">◌<span /></button>
            <button type="button" className="frontdesk-top-avatar" onClick={() => setIsAccountSettingsOpen(true)} aria-label="Open account settings" aria-haspopup="dialog" aria-expanded={isAccountSettingsOpen}><ProfileIcon /></button>
          </div>
        </header>

        <div className="frontdesk-content">
          {activePage !== 'Reservation' && activePage !== 'Check-in' && activePage !== 'Bill & Payments' && activePage !== 'Room Availability' && activePage !== 'Reports' && (
            <div className="frontdesk-page-heading">
              <div><p className="frontdesk-subtitle">{activePage === 'Guest' ? 'Manage guest profiles, contact details, and stay history.' : 'Follow each stay from room availability through check-out and payment.'}</p></div>
              <button type="button" className="frontdesk-primary-button" onClick={() => setActivePage('Reservation')}><span aria-hidden="true">＋</span> New reservation</button>
            </div>
          )}

          {activePage === 'Dashboard' && (
            <>
              <FrontdeskMetrics reservations={reservations} bills={bills} />
              <FrontdeskWorkflow />
              <div className="frontdesk-dashboard-grid">
                <RoomAvailability rooms={rooms} reservations={reservations} compact />
                <ReservationForm
                  rooms={rooms}
                  reservations={reservations}
                  onCreate={createDetailedReservation}
                />
                <CheckInQueue reservations={reservations} onUpdate={updateReservation} />
                <BillingSummary bills={bills} onOpen={() => navigateTo('Bill & Payments')} />
              </div>
            </>
          )}

          {activePage === 'Room Availability' && (
            <RoomAvailability rooms={rooms} reservations={reservations} />
          )}

          {activePage === 'Reservation' && (
            <Reservation
              reservations={reservations}
              rooms={rooms}
              onUpdate={updateReservation}
              onCreate={createDetailedReservation}
            />
          )}

          {activePage === 'Check-in' && <CheckIn reservations={reservations} onUpdate={updateReservation} />}

          {activePage === 'Guest' && <GuestList guests={guests} bills={bills} onNewReservation={() => setActivePage('Reservation')} />}

          {activePage === 'Bill & Payments' && (
            <BillingPanel bills={bills} reservations={reservations} onMarkPaid={markBillPaid} onPaymentFailed={recordPaymentFailure} onCreateInvoices={createMissingInvoices} onAddServiceCharge={addServiceCharge} />
          )}
          {activePage === 'Reports' && <PeriodicReports role="Frontdesk" rooms={rooms} reservations={reservations} bills={bills} />}

        </div>
      </main>
      <NotificationModal
      type={/unable|cannot|no longer|not ready|failed|only|already have|duplicate|already has|blocked/i.test(notice) ? 'error' : 'success'}
        message={notice}
        onClose={() => setNotice('')}
      />
      {isAccountSettingsOpen && <AccountSettings profile={profile} readOnly onCancel={() => setIsAccountSettingsOpen(false)} />}
    </div>
  );
}

function FrontdeskWorkflow() {
  return (
    <nav className="frontdesk-workflow-path" aria-label="Frontdesk reservation workflow">
      {['Check availability', 'Process reservation', 'Check in', 'Guest stay', 'Check out & generate bill', 'Process payment'].map((step, index) => (
        <div className="frontdesk-workflow-path-step" key={step}>
          <span>{String(index + 1).padStart(2, '0')}</span>
          <strong>{step}</strong>
          {index < 5 && <i aria-hidden="true">›</i>}
        </div>
      ))}
    </nav>
  );
}

function FrontdeskMetrics({ reservations, bills }) {
  const today = getDateOffset(0);
  const activeReservations = reservations.filter((reservation) => !['Cancelled', 'No-Show'].includes(reservation.status));
  const arrivalsToday = activeReservations.filter((reservation) => getDateKey(reservation.arrival) === today).length;
  const inHouseGuests = activeReservations
    .filter((reservation) => reservation.status === 'In-House')
    .reduce((total, reservation) => total + (Number(reservation.guests) || 1), 0);
  const outstanding = bills
    .filter((bill) => bill.status !== 'Paid')
    .reduce((total, bill) => total + (Number(bill.amount) || 0), 0);

  const metrics = [
    { label: 'Total Reservations', value: activeReservations.length, note: `${reservations.length} records in total`, icon: '▣', tone: 'blue' },
    { label: "Today's Arrivals", value: arrivalsToday, note: 'Guests scheduled to check in', icon: '↘', tone: 'green' },
    { label: 'In-House Guests', value: inHouseGuests, note: 'Guests currently staying', icon: '♟', tone: 'blue' },
    { label: 'Outstanding Balance', value: formatFrontdeskCurrency(outstanding), note: 'Unpaid invoice balance', icon: '₱', tone: 'amber' },
  ];

  return (
    <section className="frontdesk-metrics" aria-label="Frontdesk dashboard summary">
      {metrics.map((metric) => (
        <article className="frontdesk-metric-card" key={metric.label}>
          <p>{metric.label}</p>
          <strong>{metric.value}</strong>
          <small>{metric.note}</small>
          <span className={`frontdesk-metric-icon ${metric.tone}`} aria-hidden="true">{metric.icon}</span>
        </article>
      ))}
    </section>
  );
}

function ReservationForm({ rooms, reservations, onCreate }) {
  const roomTypes = [...new Set(rooms.map((room) => room.type))];
  const [guestName, setGuestName] = useState('');
  const [guestEmail, setGuestEmail] = useState('');
  const [roomType, setRoomType] = useState(roomTypes[0] || '');
  const [arrival, setArrival] = useState(getDateOffset(0));
  const [departure, setDeparture] = useState(getDateOffset(1));
  const [selectedRoom, setSelectedRoom] = useState('');
  const [searched, setSearched] = useState(false);
  const availableRooms = getAvailableRoomsForStay(rooms, reservations, arrival, departure, roomType);
  const alternativeTypes = roomTypes.filter((type) => (
    type !== roomType && getAvailableRoomsForStay(rooms, reservations, arrival, departure, type).length > 0
  ));
  const validDates = arrival && departure > arrival;

  function resetSearch() {
    setSearched(false);
    setSelectedRoom('');
  }

  function checkAvailability(event) {
    event.preventDefault();
    setSearched(validDates);
    setSelectedRoom('');
  }

  function confirmReservation() {
    const room = availableRooms.find((entry) => entry.number === selectedRoom);
    if (!room || !guestName.trim() || !guestEmail.trim()) return;
    const nights = getReservationNights(arrival, departure);
    const saved = onCreate({
      guest: guestName.trim(),
      email: guestEmail.trim(),
      room: room.number,
      type: room.type,
      arrival,
      departure,
      amount: 0,
      guests: 1,
    });
    if (saved) {
      setGuestName('');
      setGuestEmail('');
      resetSearch();
    }
  }

  return (
    <section className="frontdesk-panel frontdesk-reservation-panel" aria-label="Reservation processing">
      <div className="frontdesk-panel-heading">
        <div className="frontdesk-step-title"><span>2</span><h2>Process Reservation</h2></div>
      </div>
      <form className="frontdesk-reservation-form" onSubmit={checkAvailability}>
        <label>Guest name<input value={guestName} onChange={(event) => setGuestName(event.target.value)} placeholder="Enter guest’s full name" required /></label>
        <label>Guest email<input type="email" value={guestEmail} onChange={(event) => setGuestEmail(event.target.value)} placeholder="guest@example.com" required /></label>
        <label>Room type
          <select value={roomType} onChange={(event) => { setRoomType(event.target.value); resetSearch(); }}>
            {roomTypes.map((type) => <option key={type}>{type}</option>)}
          </select>
        </label>
        <div className="frontdesk-date-fields">
          <label>Check-in<input type="date" value={arrival} onChange={(event) => { setArrival(event.target.value); resetSearch(); }} required /></label>
          <label>Check-out<input type="date" min={arrival || undefined} value={departure} onChange={(event) => { setDeparture(event.target.value); resetSearch(); }} required /></label>
        </div>
        <div className="frontdesk-suggestion">
          <div className="frontdesk-suggestion-heading"><span aria-hidden="true">✦</span><strong>Other available room types</strong></div>
          {!searched && <p>Check the selected dates to see available rooms and alternatives.</p>}
          {searched && availableRooms.length > 0 && <p>{availableRooms.length} {roomType} room{availableRooms.length === 1 ? '' : 's'} available for these dates.</p>}
          {searched && availableRooms.length === 0 && (
            <div className="frontdesk-suggestion-options">
              {alternativeTypes.map((type) => (
                <button type="button" key={type} onClick={() => { setRoomType(type); setSearched(true); setSelectedRoom(''); }}>{type}<span>Available</span></button>
              ))}
              {!alternativeTypes.length && <span className="frontdesk-no-alternatives">No rooms are available for these dates.</span>}
            </div>
          )}
        </div>
        {searched && availableRooms.length > 0 && (
          <label>Available room
            <select value={selectedRoom} onChange={(event) => setSelectedRoom(event.target.value)} required>
              <option value="">Select a room</option>
              {availableRooms.map((room) => <option key={room.number} value={room.number}>Room {room.number}</option>)}
            </select>
          </label>
        )}
        {!validDates && <p className="frontdesk-form-validation" role="alert">Check-out must be after check-in.</p>}
        {!searched && <button type="submit" className="frontdesk-primary-button frontdesk-submit-button" disabled={!validDates}>Check availability</button>}
        {searched && availableRooms.length > 0 && (
          <button type="button" className="frontdesk-primary-button frontdesk-submit-button" onClick={confirmReservation} disabled={!selectedRoom || !guestName.trim() || !guestEmail.trim()}>Confirm reservation</button>
        )}
      </form>
    </section>
  );
}

function CheckInQueue({ reservations, onUpdate }) {
  const today = getDateOffset(0);
  return (
    <section className="frontdesk-panel frontdesk-queue-panel" aria-label="Check-in and check-out queue">
      <div className="frontdesk-panel-heading"><div className="frontdesk-step-title"><span>3</span><h2>Check-in / Guest Stay / Check-out</h2></div></div>
      <div className="frontdesk-queue-table-wrap">
        <table className="frontdesk-queue-table">
          <thead><tr><th>Guest / Room</th><th>Type</th><th>Status</th><th>Action</th></tr></thead>
          <tbody>
        {reservations.filter((reservation) => ['Reserved', 'Confirmed', 'In-House'].includes(reservation.status)).map((reservation) => (
          <tr key={reservation.id}>
            <td><strong>{reservation.guest}</strong><small>Room {reservation.room}</small></td>
            <td>{reservation.queueType || reservation.arrival}</td>
            <td><span className={`frontdesk-reservation-status ${reservation.status.toLowerCase().replace(' ', '-')}`}>{reservation.status === 'In-House' ? 'IN-HOUSE' : reservation.status.toUpperCase()}</span></td>
            <td>
              {['Reserved', 'Confirmed'].includes(reservation.status) && <><span className="frontdesk-reservation-no-action">Use Check-in tab with reservation ID</span><button type="button" className="cancel" onClick={() => onUpdate(reservation.id, 'Cancelled')}>Cancel</button>{reservation.arrival && reservation.arrival <= today && <button type="button" className="no-show" onClick={() => onUpdate(reservation.id, 'No-Show')}>No-show</button>}</>}
              {reservation.status === 'In-House' && <button type="button" className="checkout" onClick={() => onUpdate(reservation.id, 'Checked-Out')}>Check-out</button>}
            </td>
          </tr>
        ))}
        {!reservations.some((reservation) => ['Reserved', 'Confirmed', 'In-House'].includes(reservation.status)) && <tr><td colSpan="4" className="frontdesk-empty-state">No arrivals or in-house stays require action.</td></tr>}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function BillingSummary({ bills, onOpen }) {
  const outstanding = bills.filter((bill) => bill.status !== 'Paid').reduce((total, bill) => total + Number(bill.amount || 0), 0);
  const paidCount = bills.filter((bill) => bill.status === 'Paid').length;
  return (
    <section className="frontdesk-panel frontdesk-current-bill">
      <div className="frontdesk-panel-heading"><div className="frontdesk-step-title"><span>6</span><h2>Billing &amp; Payment</h2></div></div>
      <div className="frontdesk-bill-summary">
        <div className="frontdesk-bill-title"><span>CHECKED-OUT INVOICES</span><span>{bills.length} total</span></div>
        <strong>{formatFrontdeskCurrency(outstanding)}</strong>
        <div><span>Outstanding balance</span><b>{bills.length - paidCount}</b></div>
        <div><span>Payments recorded</span><b>{paidCount}</b></div>
        <button type="button" onClick={onOpen}>Open Bills &amp; Payments</button>
      </div>
    </section>
  );
}

function formatFrontdeskCurrency(amount) {
  return new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
    maximumFractionDigits: 0,
  }).format(amount);
}

function GuestList({ guests, bills, onNewReservation }) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All guests');
  const [selectedGuest, setSelectedGuest] = useState(null);
  const guestRecords = useMemo(() => {
    const records = new Map();
    guests.forEach((reservation) => {
      const key = reservation.guest.trim().toLowerCase();
      const current = records.get(key);
      const stays = current ? [...current.stays, reservation] : [reservation];
      const currentStay = stays.find((stay) => stay.status === 'In-House')
        || stays.find((stay) => ['Reserved', 'Confirmed'].includes(stay.status))
        || stays.find((stay) => stay.status === 'Pending')
        || stays[0];
      records.set(key, { guest: reservation.guest, stays, currentStay });
    });
    return [...records.values()];
  }, [guests]);
  const getGuestStatus = (record) => {
    if (record.stays.some((stay) => stay.status === 'In-House')) return 'In-House';
    if (record.stays.some((stay) => ['Reserved', 'Confirmed'].includes(stay.status))) return 'Upcoming';
    if (record.stays.some((stay) => stay.status === 'Pending')) return 'Pending';
    return 'Checked-Out';
  };
  const inHouseCount = guestRecords.filter((record) => getGuestStatus(record) === 'In-House').length;
  const upcomingCount = guestRecords.filter((record) => getGuestStatus(record) === 'Upcoming').length;
  const filteredGuests = guestRecords.filter((record) => {
    const term = search.trim().toLowerCase();
    const stay = record.currentStay;
    const matchesSearch = !term || [record.guest, stay.email, stay.phone, stay.room, stay.type]
      .some((value) => String(value || '').toLowerCase().includes(term));
    return matchesSearch && (statusFilter === 'All guests' || getGuestStatus(record) === statusFilter);
  });

  return (
    <section className="frontdesk-guests-page" aria-label="Guest directory">
      <div className="frontdesk-guest-metrics" aria-label="Guest summary">
        <article><span>Total guests</span><strong>{guestRecords.length}</strong><small>Registered profiles</small></article>
        <article><span>Currently in-house</span><strong>{inHouseCount}</strong><small>Staying at the property</small></article>
        <article><span>Upcoming stays</span><strong>{upcomingCount}</strong><small>Confirmed reservations</small></article>
      </div>

      <section className="frontdesk-guest-directory">
        <div className="frontdesk-guest-tools">
          <label className="frontdesk-guest-search">
            <span aria-hidden="true">⌕</span>
            <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search guest, room, or contact..." aria-label="Search guests" />
          </label>
          <label className="frontdesk-guest-status-filter">
            <span>Status</span>
            <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} aria-label="Filter guests by stay status">
              {['All guests', 'In-House', 'Upcoming', 'Pending', 'Checked-Out'].map((status) => <option key={status}>{status}</option>)}
            </select>
          </label>
        </div>

        <div className="frontdesk-guest-table-wrap">
          <table className="frontdesk-guest-table">
            <thead><tr><th>Guest</th><th>Contact information</th><th>Room</th><th>Stay dates</th><th>Reservations</th><th>Status</th></tr></thead>
            <tbody>
              {filteredGuests.map((record) => {
                const stay = record.currentStay;
                const status = getGuestStatus(record);
                const initials = record.guest.split(/\s+/).map((part) => part[0]).slice(0, 2).join('').toUpperCase();
                return (
                  <tr key={record.guest.toLowerCase()}>
                    <td>
                      <div className="frontdesk-guest-name">
                        <span aria-hidden="true">{initials}</span>
                        <button type="button" onClick={() => setSelectedGuest(record)}>{record.guest}</button>
                      </div>
                    </td>
                    <td><strong>{stay.email || 'Email not provided'}</strong><small>{stay.phone || 'Phone not provided'}</small></td>
                    <td><strong>{stay.room === 'TBD' ? 'Unassigned' : `Room ${stay.room}`}</strong><small>{stay.type}</small></td>
                    <td><strong>{formatGuestDate(stay.arrival)}</strong><small>to {formatGuestDate(stay.departure)}</small></td>
                    <td>{record.stays.length} {record.stays.length === 1 ? 'stay' : 'stays'}</td>
                    <td><span className={`frontdesk-guest-status ${status.toLowerCase().replace('-', '')}`}>{status}</span></td>
                  </tr>
                );
              })}
              {filteredGuests.length === 0 && <tr><td colSpan="6" className="frontdesk-guest-empty">No guests match your search or selected status.</td></tr>}
            </tbody>
          </table>
        </div>
        <div className="frontdesk-guest-footer">Showing {filteredGuests.length} of {guestRecords.length} guests</div>
      </section>

      {selectedGuest && (
        <GuestDetailsDrawer
          guest={selectedGuest}
          bills={bills}
          status={getGuestStatus(selectedGuest)}
          onClose={() => setSelectedGuest(null)}
          onNewReservation={() => {
            setSelectedGuest(null);
            onNewReservation();
          }}
        />
      )}
    </section>
  );
}

function GuestDetailsDrawer({ guest, bills, status, onClose, onNewReservation }) {
  const stay = guest.currentStay;
  const initials = guest.guest.split(/\s+/).map((part) => part[0]).slice(0, 2).join('').toUpperCase();
  const guestBills = bills.filter((bill) => guest.stays.some((guestStay) => guestStay.id === bill.id));
  const billAmounts = new Map(guestBills.map((bill) => [bill.id, bill.amount]));
  const lifetimeValue = guest.stays.reduce(
    (total, guestStay) => total + (Number(guestStay.amount) || billAmounts.get(guestStay.id) || 0),
    0,
  );
  const outstandingBalance = guestBills
    .filter((bill) => bill.status === 'Due')
    .reduce((total, bill) => total + bill.amount, 0);

  return (
    <div className="frontdesk-guest-drawer-backdrop">
      <aside className="frontdesk-guest-drawer" role="dialog" aria-modal="false" aria-labelledby="frontdesk-guest-drawer-title">
        <div className="frontdesk-guest-drawer-header">
          <h2 id="frontdesk-guest-drawer-title">Guest Details</h2>
          <button type="button" onClick={onClose} aria-label="Close guest details">×</button>
        </div>

        <div className="frontdesk-guest-profile">
          <span className="frontdesk-guest-profile-avatar" aria-hidden="true">{initials}</span>
          <h3>{guest.guest}</h3>
          <p>Guest since {formatGuestDate(stay.arrival)}</p>
          <span className={`frontdesk-guest-status ${status.toLowerCase().replace('-', '')}`}>{status}</span>
        </div>

        <div className="frontdesk-guest-detail-stats">
          <div><strong>{guest.stays.length}</strong><span>Total stays</span></div>
          <div><strong>{formatCurrency(lifetimeValue)}</strong><span>Lifetime value</span></div>
          <div><strong>{formatCurrency(outstandingBalance)}</strong><span>Balance due</span></div>
        </div>

        <section className="frontdesk-guest-detail-section">
          <h3>Personal Information</h3>
          <dl>
            <div><dt>Email address</dt><dd>{stay.email || 'Not provided'}</dd></div>
            <div><dt>Phone number</dt><dd>{stay.phone || 'Not provided'}</dd></div>
            {(stay.idType || stay.idNumber) && <div><dt>Identity document</dt><dd>{[stay.idType, stay.idNumber].filter(Boolean).join(' · ')}</dd></div>}
          </dl>
        </section>

        <section className="frontdesk-guest-detail-section">
          <h3>Latest Reservation</h3>
          <dl>
            <div><dt>Booking reference</dt><dd>{stay.id}</dd></div>
            <div><dt>Reservation status</dt><dd>{stay.status}</dd></div>
            <div><dt>Room</dt><dd>{stay.room === 'TBD' ? 'Unassigned' : `Room ${stay.room}`}</dd></div>
            <div><dt>Room type</dt><dd>{stay.type || 'Not selected'}</dd></div>
            <div><dt>Check-in</dt><dd>{formatGuestDate(stay.arrival)}</dd></div>
            <div><dt>Check-out</dt><dd>{formatGuestDate(stay.departure)}</dd></div>
            <div><dt>Party size</dt><dd>{stay.adults || stay.guests || 1} adults{Number(stay.children) > 0 ? `, ${stay.children} children` : ''}</dd></div>
            {Number.isFinite(Number(stay.amount)) && <div><dt>Reservation total</dt><dd>{formatCurrency(Number(stay.amount))}</dd></div>}
            {Number(stay.deposit) > 0 && <div><dt>Deposit paid</dt><dd>{formatCurrency(Number(stay.deposit))} · {stay.paymentMethod || 'Payment method not recorded'}</dd></div>}
          </dl>
        </section>

        {guest.stays.length > 1 && (
          <section className="frontdesk-guest-detail-section">
            <h3>Stay History</h3>
            <div className="frontdesk-guest-stay-history">
              {guest.stays.map((guestStay) => (
                <article key={guestStay.id}>
                  <div><strong>{guestStay.room === 'TBD' ? 'Room unassigned' : `Room ${guestStay.room}`}</strong><span>{guestStay.status}</span></div>
                  <p>{formatGuestDate(guestStay.arrival)} – {formatGuestDate(guestStay.departure)}</p>
                  <small>{guestStay.type}{Number.isFinite(Number(guestStay.amount)) ? ` · ${formatCurrency(Number(guestStay.amount))}` : ''}</small>
                </article>
              ))}
            </div>
          </section>
        )}

        {(stay.requests || stay.paymentMethod) && (
          <section className="frontdesk-guest-detail-section">
            <h3>Preferences &amp; Notes</h3>
            {stay.paymentMethod && <p className="frontdesk-guest-preference">Preferred payment: {stay.paymentMethod}</p>}
            {stay.requests && <p className="frontdesk-guest-special-requests">{stay.requests}</p>}
          </section>
        )}

        <div className="frontdesk-guest-drawer-actions">
          <button type="button" onClick={onClose}>Close</button>
          <button type="button" onClick={onNewReservation}>＋ New Reservation</button>
        </div>
      </aside>
    </div>
  );
}

function formatGuestDate(value) {
  if (!value || value === 'Arrival' || value === 'Departure' || value === 'Today') return value || '—';
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

function formatCurrency(value) {
  return new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP', maximumFractionDigits: 0 }).format(value);
}

export default FrontdeskDashboard;
