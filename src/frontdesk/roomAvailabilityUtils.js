const ACTIVE_RESERVATION_STATUSES = ['Reserved', 'Confirmed', 'In-House', 'Arriving'];

export function isValidStay(arrival, departure) {
  return Boolean(arrival && departure && departure > arrival);
}

export function isRoomAvailableForStay(room, reservations, arrival, departure, excludeReservationId) {
  if (!isValidStay(arrival, departure) || !['Available', 'Reserved', 'Occupied'].includes(room.status)) return false;

  const activeRoomReservations = reservations.filter((reservation) => (
    String(reservation.room) === String(room.number)
    && reservation.id !== excludeReservationId
    && ACTIVE_RESERVATION_STATUSES.includes(reservation.status)
  ));
  const reservationWithUnknownDates = activeRoomReservations.some((reservation) => !reservation.arrival || !reservation.departure);
  if (reservationWithUnknownDates) return false;

  const hasReservationConflict = activeRoomReservations.some((reservation) => (
    reservation.arrival < departure && reservation.departure > arrival
  ));
  if (hasReservationConflict) return false;

  if (room.status === 'Occupied') {
    const hasKnownCurrentStay = activeRoomReservations.some((reservation) => reservation.status === 'In-House');
    if (!hasKnownCurrentStay) return false;
  }

  if (room.status === 'Reserved' && activeRoomReservations.length === 0) return false;
  return true;
}

export function getRoomAvailabilityDetails(room, reservations, arrival, departure, today) {
  const activeReservations = reservations.filter((reservation) => (
    String(reservation.room) === String(room.number)
    && ['Reserved', 'Confirmed', 'In-House', 'Arriving'].includes(reservation.status)
    && reservation.arrival
    && reservation.departure
  ));
  const conflictingReservation = isValidStay(arrival, departure)
    ? activeReservations.find((reservation) => reservation.arrival < departure && reservation.departure > arrival)
    : null;
  const currentStay = activeReservations.find((reservation) => reservation.status === 'In-House');
  const operationalBlock = ['Dirty', 'Cleaning', 'Maintenance'].includes(room.status)
    || (arrival <= today && room.status === 'Occupied');
  const availabilityStatus = !isValidStay(arrival, departure)
    ? 'Unavailable'
    : operationalBlock
      ? room.status
      : isRoomAvailableForStay(room, reservations, arrival, departure)
        ? 'Available'
        : conflictingReservation?.status === 'In-House'
          ? 'Occupied'
          : 'Reserved';
  const occupant = currentStay?.guest || (
    room.status === 'Occupied' && room.label && room.label.toLowerCase().startsWith('guest ')
      ? room.label.replace(/^guest\s+/i, '')
      : ''
  );

  return { availabilityStatus, conflictingReservation, occupant };
}

export function getAvailableRoomsForStay(rooms, reservations, arrival, departure, roomType = 'All room types') {
  return rooms.filter((room) => (
    (roomType === 'All room types' || room.type === roomType)
    && isRoomAvailableForStay(room, reservations, arrival, departure)
  ));
}

export function getReservationNights(arrival, departure) {
  if (!isValidStay(arrival, departure)) return 0;
  const start = new Date(`${arrival}T00:00:00`);
  const end = new Date(`${departure}T00:00:00`);
  return Math.ceil((end - start) / 86400000);
}
