import React, { useEffect, useMemo, useState } from 'react';
import './NewReservation.css';
import { getAvailableRoomsForStay, getReservationNights } from './roomAvailabilityUtils';

function getRoomFloor(roomNumber) {
  return Math.floor(Number(roomNumber) / 100) || 0;
}

function NewReservationForm({ rooms, reservations, roomTypes, onCancel, onSave }) {
  const [form, setForm] = useState({
    firstName: '', lastName: '', email: '', phone: '', idType: 'Passport', idNumber: '',
    arrival: '', departure: '', adults: 1, children: 0,
    type: roomTypes[0] || '', room: '', requests: '', deposit: 0, paymentMethod: 'Cash',
  });
  const [availabilityMessage, setAvailabilityMessage] = useState('');
  const [availabilityChecked, setAvailabilityChecked] = useState(false);
  const [showQrPh, setShowQrPh] = useState(false);
  const [showNfc, setShowNfc] = useState(false);
  const availableRooms = useMemo(
    () => getAvailableRoomsForStay(rooms, reservations, form.arrival, form.departure, form.type),
    [rooms, reservations, form.arrival, form.departure, form.type],
  );
  const alternativeTypes = useMemo(() => roomTypes.filter((type) => (
    type !== form.type
    && getAvailableRoomsForStay(rooms, reservations, form.arrival, form.departure, type).length > 0
  )), [roomTypes, rooms, reservations, form.arrival, form.departure, form.type]);
  const selectedTypeRoomCount = rooms.filter((room) => room.type === form.type).length;
  const validStay = Boolean(form.arrival && form.departure && form.departure > form.arrival);
  const selectedRoom = rooms.find((room) => String(room.number) === String(form.room));
  const totalAmount = validStay && selectedRoom
    ? (Number(selectedRoom.price) || 0) * getReservationNights(form.arrival, form.departure)
    : 0;
  const depositAmount = Math.max(0, Number(form.deposit) || 0);
  const canSave = form.firstName.trim() && form.lastName.trim() && form.email.trim() && form.phone.trim()
    && form.idNumber.trim() && validStay && form.type && form.room
    && availableRooms.some((room) => String(room.number) === String(form.room))
    && depositAmount <= totalAmount
    && availabilityChecked;

  useEffect(() => {
    if (!form.room || availableRooms.some((room) => String(room.number) === String(form.room))) return;
    setForm((current) => ({ ...current, room: '' }));
    setAvailabilityChecked(false);
    setAvailabilityMessage('The selected room is no longer available. Choose another room; availability updates automatically.');
  }, [availableRooms, form.room]);

  useEffect(() => {
    if (!form.room) {
      setAvailabilityChecked(false);
      setAvailabilityMessage('Select a room to check availability automatically.');
      return;
    }
    if (!validStay) {
      setAvailabilityChecked(false);
      setAvailabilityMessage('Select valid check-in and check-out dates.');
      return;
    }
    const roomAvailable = availableRooms.some((room) => String(room.number) === String(form.room));
    setAvailabilityChecked(roomAvailable);
    setAvailabilityMessage(roomAvailable
      ? `Room ${form.room} is available for the selected dates.`
      : `Room ${form.room} is not available for the selected dates. Choose another room.`);
  }, [availableRooms, form.room, validStay]);

  function patchForm(key, value) {
    setForm((current) => ({ ...current, [key]: value }));
    if (key === 'paymentMethod') {
      setShowQrPh(value === 'QR Ph');
      setShowNfc(value === 'Credit / Debit Card');
    }
    if (['type', 'room', 'arrival', 'departure'].includes(key)) {
      setAvailabilityMessage('Checking room availability...');
    }
  }

  function submit(event) {
    event.preventDefault();
    if (!canSave) return;
    onSave({
      guest: `${form.firstName.trim()} ${form.lastName.trim()}`,
      email: form.email.trim(),
      phone: form.phone.trim(),
      idType: form.idType,
      idNumber: form.idNumber.trim(),
      guests: Number(form.adults) + Number(form.children),
      adults: Number(form.adults),
      children: Number(form.children),
      arrival: form.arrival,
      departure: form.departure,
      type: form.type,
      room: form.room,
      amount: totalAmount,
      deposit: depositAmount,
      depositPaidAt: depositAmount > 0 ? new Date().toISOString() : '',
      paymentMethod: depositAmount > 0 ? form.paymentMethod : '',
      requests: form.requests.trim(),
    });
  }

  return (
    <section className="frontdesk-new-reservation">
      <div key="reservation-heading" className="frontdesk-page-heading">
        <div key="heading-content"><h2 key="heading-title">New Reservation</h2><p key="heading-description" className="frontdesk-subtitle">Enter details to create a new booking for a guest.</p></div>
      </div>
      <form key="reservation-form" className="frontdesk-new-reservation-card" onSubmit={submit}>
        <FormSection key="guest-details" title="Guest Details">
          <FormField key="first-name" label="First name"><input autoComplete="given-name" value={form.firstName} onChange={(event) => patchForm('firstName', event.target.value)} placeholder="e.g. Robert" required /></FormField>
          <FormField key="last-name" label="Last name"><input autoComplete="family-name" value={form.lastName} onChange={(event) => patchForm('lastName', event.target.value)} placeholder="e.g. Fox" required /></FormField>
          <FormField key="email" label="Email address"><input type="email" autoComplete="email" value={form.email} onChange={(event) => patchForm('email', event.target.value)} placeholder="robert.fox@example.com" required /></FormField>
          <FormField key="phone" label="Phone number"><input type="tel" autoComplete="tel" value={form.phone} onChange={(event) => patchForm('phone', event.target.value)} placeholder="+1 (555) 000-0000" required /></FormField>
          <FormField key="identity-type" label="Identity proof type"><select value={form.idType} onChange={(event) => patchForm('idType', event.target.value)}><option key="passport">Passport</option><option key="license">Driver's License</option><option key="national-id">National ID</option><option key="other">Other</option></select></FormField>
          <FormField key="identity-number" label="Identity proof number"><input value={form.idNumber} onChange={(event) => patchForm('idNumber', event.target.value)} placeholder="Enter document number" required /></FormField>
        </FormSection>
        <FormSection key="stay-information" title="Stay Information">
          <FormField key="check-in" label="Check-in date"><input type="date" value={form.arrival} onChange={(event) => patchForm('arrival', event.target.value)} required /></FormField>
          <FormField key="check-out" label="Check-out date"><input type="date" min={form.arrival || undefined} value={form.departure} onChange={(event) => patchForm('departure', event.target.value)} required /></FormField>
          <FormField key="adults" label="Number of adults"><input type="number" min="1" value={form.adults} onChange={(event) => patchForm('adults', event.target.value)} required /></FormField>
          <FormField key="children" label="Number of children"><input type="number" min="0" value={form.children} onChange={(event) => patchForm('children', event.target.value)} required /></FormField>
        </FormSection>
        <FormSection key="room-selection" title="Room Selection" extraClass="frontdesk-room-selection-fields">
          <FormField key="room-type" label="Room type"><select value={form.type} onChange={(event) => { patchForm('type', event.target.value); patchForm('room', ''); }} required>
            {roomTypes.map((type) => {
              const inventoryCount = rooms.filter((room) => room.type === type).length;
              return <option key={type} value={type}>{type} ({inventoryCount} total)</option>;
            })}
          </select></FormField>
          <FormField key="room-number" label="Room number"><select value={form.room} onChange={(event) => patchForm('room', event.target.value)} required>
            <option key="select-room-placeholder" value="">Select room for these dates</option>
            {[...new Set(availableRooms.map((room) => getRoomFloor(room.number)))].sort((a, b) => a - b).map((floor) => (
              <optgroup key={floor} label={`Floor ${floor}`}>
                {availableRooms.filter((room) => getRoomFloor(room.number) === floor).map((room) => <option key={room.number} value={room.number}>Room {room.number}</option>)}
              </optgroup>
            ))}
          </select></FormField>
          <p key="room-availability-count" className="frontdesk-availability-summary" aria-live="polite">
            {validStay
              ? `${availableRooms.length} of ${selectedTypeRoomCount} ${form.type} rooms available for selected dates.`
              : `${selectedTypeRoomCount} ${form.type} rooms in inventory. Select stay dates to see availability.`}
          </p>
          {availabilityMessage && <p key="availability-message" className={`frontdesk-availability-message${availabilityChecked ? ' available' : ''}`} role="status">{availabilityMessage}</p>}
          {validStay && !availableRooms.length && (
            <div key="no-availability" className="frontdesk-availability-message">
              <p key="no-available-rooms-message">No {form.type} rooms are available for these dates. Try another room type:</p>
              {alternativeTypes.length
                ? alternativeTypes.map((type) => <button type="button" key={type} onClick={() => { patchForm('type', type); patchForm('room', ''); }}>{type}</button>)
                : <span key="no-alternative-types">No other room types are available for these dates.</span>}
            </div>
          )}
        </FormSection>
        <FormSection key="payment-details" title="Payment Details" extraClass="frontdesk-payment-details">
          <div className="frontdesk-reservation-payment-summary"><span>Total reservation amount</span><strong>₱{totalAmount.toLocaleString('en-PH', { minimumFractionDigits: 2 })}</strong><small>Select a room first to calculate the deposit. The remaining balance will be payable at checkout.</small></div>
          <FormField key="deposit" label="Deposit / partial payment"><input type="number" min="0" max={totalAmount} step="0.01" value={form.deposit} onChange={(event) => patchForm('deposit', event.target.value)} placeholder="0.00" /></FormField>
          <FormField key="payment-method" label="Deposit payment method"><select value={form.paymentMethod} onChange={(event) => patchForm('paymentMethod', event.target.value)}><option>Cash</option><option>Credit / Debit Card</option><option>QR Ph</option><option>GCash</option><option>Maya</option><option>Bank Transfer</option></select></FormField>
          {showQrPh && <div className="frontdesk-payment-method-preview frontdesk-qrph-preview" role="status">
            <div><strong>QR Ph payment</strong><small>Scan this demo QR code to pay the selected deposit.</small></div>
            <img src={`https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(`HMS|QRPh|Deposit|${depositAmount.toFixed(2)}|Room:${form.room || 'TBD'}`)}`} alt="QR Ph deposit payment code" />
            <span>Amount: ₱{depositAmount.toLocaleString('en-PH', { minimumFractionDigits: 2 })}</span>
          </div>}
          {showNfc && <div className="frontdesk-payment-method-preview frontdesk-nfc-preview" role="status">
            <div className="frontdesk-nfc-icon" aria-hidden="true"><span>)))</span></div>
            <div><strong>Tap card to pay</strong><small>NFC/card reader simulation. No real charge is processed.</small></div>
          </div>}
          {depositAmount > totalAmount && <p className="frontdesk-availability-message" role="alert">Deposit cannot be higher than the total reservation amount.</p>}
        </FormSection>
        <FormSection key="additional-info" title="Additional Info" extraClass="frontdesk-extra-info">
          <FormField key="special-requests" label="Special requests"><textarea value={form.requests} onChange={(event) => patchForm('requests', event.target.value)} placeholder="e.g. Early check-in requested, allergies, special occasion..." /></FormField>
        </FormSection>
        <div key="reservation-actions" className="frontdesk-new-reservation-actions">
          <button key="cancel" type="button" className="frontdesk-cancel-reservation" onClick={onCancel}>Cancel</button>
          <button key="save" type="submit" className="frontdesk-save-reservation" disabled={!canSave}>＋ Save Reservation</button>
        </div>
      </form>
    </section>
  );
}

function FormSection({ title, extraClass = '', children }) {
  return <section className={`frontdesk-form-section ${extraClass}`}><h3 key="section-title">{title}</h3><div key="section-fields" className="frontdesk-form-fields">{children}</div></section>;
}

function FormField({ label, children }) {
  return <label className="frontdesk-form-field"><span key="field-label">{label}</span>{children}</label>;
}

export default NewReservationForm;
