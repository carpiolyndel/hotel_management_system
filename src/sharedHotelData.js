import { useEffect, useState } from 'react';
import { flushHotelData, hotelStorage, subscribeStorage } from './apiStorage';

export const SHARED_HOTEL_KEYS = {
  rooms: 'hms.shared.rooms',
  reservations: 'hms.shared.reservations',
  bills: 'hms.shared.bills',
  housekeepingTasks: 'hms.shared.housekeepingTasks',
};

const today = new Date();
const dateOffset = (offset) => {
  const date = new Date(today);
  date.setDate(date.getDate() + offset);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};

export const defaultHotelRooms = [
  { number: '101', type: 'Standard Double', status: 'Available', price: 4800 },
  { number: '102', type: 'Standard Double', status: 'Occupied', price: 4800 },
  { number: '103', type: 'Premium Suite', status: 'Available', price: 9000 },
  { number: '104', type: 'Standard Double', status: 'Dirty', price: 4800 },
  { number: '105', type: 'Premium Suite', status: 'Available', price: 9000 },
  { number: '112', type: 'Deluxe King', status: 'Dirty', price: 6500 },
  { number: '201', type: 'Standard Double', status: 'Occupied', price: 4800 },
  { number: '202', type: 'Standard Double', status: 'Occupied', price: 4800 },
  { number: '203', type: 'Premium Suite', status: 'Cleaning', price: 9000 },
  { number: '204', type: 'Standard Double', status: 'Dirty', price: 4800 },
  { number: '205', type: 'Standard Double', status: 'Occupied', price: 4800 },
  { number: '211', type: 'Standard Double', status: 'Occupied', price: 4800 },
  { number: '302', type: 'Presidential Suite', status: 'Available', price: 12400 },
  { number: '304', type: 'Premium Suite', status: 'Reserved', price: 9000 },
].map((room) => ({
  ...room,
  id: Number(room.number),
  floor: `Floor ${room.number[0]}`,
  label: room.status.toUpperCase(),
}));

export const defaultHotelReservations = [
  { id: 1, guest: 'Robert Fox', email: 'robert.fox@example.com', room: '304', type: 'Premium Suite', arrival: dateOffset(0), departure: dateOffset(4), queueType: 'Arrival', guests: 2, status: 'Reserved' },
  { id: 2, guest: 'Emily Blunt', email: 'emily.blunt@example.com', room: '211', type: 'Standard Double', arrival: dateOffset(-2), departure: dateOffset(1), queueType: 'Departure', guests: 1, status: 'In-House' },
];

function getLocalDate() {
  return dateOffset(0);
}

export const defaultHousekeepingTasks = [
  { id: '#TSK-8821', room: '104', assigned: 'Sarah J.', type: 'Deep Clean', status: 'Pending', started: 'Start: 09:15 AM', ended: 'Est. 10:30 AM', taskDate: getLocalDate() },
  { id: '#TSK-8822', room: '203', assigned: 'Markus W.', type: 'Quick Turn', status: 'In Progress', started: 'Start: 09:45 AM', ended: 'ETA: 10:15 AM', taskDate: getLocalDate() },
  { id: '#TSK-8823', room: '112', assigned: 'Alex P.', type: 'Deep Clean', status: 'Pending', started: 'Scheduled: 11:00 AM', ended: 'Duration: 1 hr', taskDate: getLocalDate() },
  { id: '#TSK-8824', room: '302', assigned: 'Linda F.', type: 'Full Inspection', status: 'Completed', started: 'Ended: 09:00 AM', ended: 'Duration: 45 m', taskDate: getLocalDate() },
];

// New installations start with no hotel records. Records are created through the UI.
defaultHotelRooms.splice(0);
defaultHotelReservations.splice(0);
defaultHousekeepingTasks.splice(0);

export function readSharedList(key, fallback) {
  const stored = hotelStorage.getItem(key);
  if (stored === null) {
    if (key !== SHARED_HOTEL_KEYS.rooms) return fallback;

    const legacyRooms = hotelStorage.getItem('hms.admin.rooms');
    if (legacyRooms === null) return fallback;
    const savedRooms = JSON.parse(legacyRooms);
    if (!Array.isArray(savedRooms)) {
      throw new Error('Saved admin room data must be a list.');
    }
    const migratedRooms = savedRooms.map((room) => toSharedRoom(room));
    const defaultRoomNumbers = new Set(fallback.map((room) => String(room.number)));
    return [
      ...fallback.map((room) => {
        const legacyRoom = migratedRooms.find((savedRoom) => String(savedRoom.number) === String(room.number));
        return legacyRoom
          ? { ...room, type: legacyRoom.type, floor: legacyRoom.floor, price: legacyRoom.price }
          : room;
      }),
      ...migratedRooms.filter((room) => !defaultRoomNumbers.has(String(room.number))),
    ];
  }

  const value = JSON.parse(stored);
  if (!Array.isArray(value)) {
    throw new Error(`Saved hotel data for "${key}" must be a list.`);
  }
  return value;
}

export function useSharedList(key, fallback) {
  const [items, setItems] = useState(() => readSharedList(key, fallback));

  useEffect(() => {
    hotelStorage.setItem(key, JSON.stringify(items));
    flushHotelData();
  }, [items, key]);

  useEffect(() => {
    function syncFromAnotherTab(event) {
      if (event.key !== key || event.newValue === null) return;
      const updatedItems = JSON.parse(event.newValue);
      if (!Array.isArray(updatedItems)) {
        throw new Error(`Saved hotel data for "${key}" must be a list.`);
      }
      setItems((currentItems) => JSON.stringify(currentItems) === event.newValue ? currentItems : updatedItems);
    }

    window.addEventListener('storage', syncFromAnotherTab);
    return () => window.removeEventListener('storage', syncFromAnotherTab);
  }, [key]);

  useEffect(() => {
    const unsubscribe = subscribeStorage(() => {
      const stored = hotelStorage.getItem(key);
      if (stored === null) return;
      const updatedItems = JSON.parse(stored);
      if (!Array.isArray(updatedItems)) {
        throw new Error(`Saved hotel data for "${key}" must be a list.`);
      }
      setItems((currentItems) => stored === JSON.stringify(currentItems) ? currentItems : updatedItems);
    });
    return unsubscribe;
  }, [key]);

  return [items, setItems];
}

export function toAdminRoom(room) {
  const number = String(room.number).replace(/^Room\s*/i, '');
  const price = Number(String(room.price).replace(/[^\d.]/g, '')) || 0;
  return {
    ...room,
    id: room.id ?? (Number(number) || number),
    number: `Room ${number}`,
    price: `₱${price.toFixed(2)}`,
  };
}

export function toSharedRoom(room, previousRoom) {
  const number = String(room.number).replace(/^Room\s*/i, '');
  const price = Number(String(room.price).replace(/[^\d.]/g, '')) || 0;
  return {
    ...previousRoom,
    ...room,
    id: room.id ?? (Number(number) || number),
    number,
    price,
    floor: room.floor || previousRoom?.floor || `Floor ${number[0]}`,
    label: room.status.toUpperCase(),
  };
}

export function toHousekeepingRoom(room, reservations) {
  const currentStay = reservations.find((reservation) => (
    String(reservation.room) === String(room.number) && reservation.status === 'In-House'
  ));
  const category = room.status === 'Occupied' || currentStay
    ? 'Stay-over'
    : room.status === 'Reserved'
      ? 'Checkout'
      : room.status === 'Maintenance'
        ? 'Maintenance'
        : 'Available';
  const task = room.status === 'Dirty'
    ? 'Checkout'
    : room.status === 'Cleaning'
      ? 'Quick Turn'
      : room.status === 'Maintenance'
        ? 'Maintenance'
        : room.status === 'Occupied'
          ? 'Stay-over'
          : 'Available';

  return {
    ...room,
    status: room.status === 'Available' ? 'Clean' : room.status,
    assignedTo: currentStay?.guest || (room.status === 'Occupied' ? 'Guest' : 'Housekeeping'),
    category,
    checkout: currentStay?.departure || '',
    task,
  };
}

