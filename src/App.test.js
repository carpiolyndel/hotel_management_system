import { fireEvent, render, screen, within, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import { act } from 'react';
import App from './App';
import { buildReportData } from './admin/reportData';
import { defaultHotelRooms, SHARED_HOTEL_KEYS } from './sharedHotelData';

// Existing dashboard tests use an in-memory database adapter. HTTP and SQLite
// behavior are exercised independently by server/server.test.cjs.
jest.mock('./apiStorage', () => ({
  hotelStorage: {
    getItem: key => globalThis.localStorage.getItem(key),
    setItem: (key, value) => globalThis.localStorage.setItem(key, value),
  },
  api: async (url, options) => {
    if (url === '/api/auth/me') throw new Error('Not logged in');
    if (url === '/api/auth/login') {
      const username = JSON.parse(options.body).username;
      return { role: username === 'FD-001' ? 'Frontdesk' : username === 'HK-001' ? 'Housekeeping' : 'Admin' };
    }
    return {};
  },
  loadHotelData: jest.fn(async () => {}),
  flushHotelData: jest.fn(async () => {}),
  hasUnsavedChanges: () => false,
  subscribeStorage: () => () => {},
  storageStatus: () => 'All changes saved',
}));

beforeEach(() => {
  window.localStorage.clear();
  URL.createObjectURL = jest.fn(() => 'blob:report');
  URL.revokeObjectURL = jest.fn();
});

async function renderAdminApp() {
  await loginAsRole('Admin');
}

async function loginAsRole(role) {
  const app = render(<App />);
  await waitFor(() => expect(screen.getByRole('button', { name: /log in/i })).toBeEnabled());
  const username = role === 'Frontdesk' ? 'FD-001' : role === 'Housekeeping' ? 'HK-001' : 'ADM-001';
  fireEvent.change(screen.getByLabelText(/username \/ employee id/i), { target: { value: username } });
  fireEvent.change(screen.getByLabelText(/^password$/i), { target: { value: 'demo-password' } });
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: /log in/i })); });
  await waitFor(() => expect(screen.queryByRole('heading', { name: /welcome back/i })).not.toBeInTheDocument());
  return app;
}

test('starts at login and opens the admin dashboard after submission', async () => {
  render(<App />);
  await waitFor(() => expect(screen.getByRole('button', { name: /log in/i })).toBeEnabled());

  expect(screen.getByRole('heading', { name: /welcome back/i })).toBeInTheDocument();
  expect(screen.getByLabelText(/username \/ employee id/i)).toBeRequired();
  expect(screen.getByLabelText(/^password$/i)).toBeRequired();

  fireEvent.change(screen.getByLabelText(/username \/ employee id/i), { target: { value: 'ADM-001' } });
  fireEvent.change(screen.getByLabelText(/^password$/i), { target: { value: 'demo-password' } });
  fireEvent.click(screen.getByRole('button', { name: /log in/i }));

  expect(await screen.findByRole('heading', { name: /dashboard overview/i })).toBeInTheDocument();
});

test('routes Frontdesk to its dashboard', async () => {
  await loginAsRole('Frontdesk');
  expect(screen.getByRole('heading', { name: /^dashboard$/i })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Room Availability' })).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: /process reservation/i })).toBeInTheDocument();
});

test('Frontdesk can view dirty-room status but cannot mark rooms ready', async () => {
  await loginAsRole('Frontdesk');
  fireEvent.click(screen.getByRole('button', { name: 'Room Availability' }));

  expect(screen.getByRole('heading', { name: /availability by stay dates/i })).toBeInTheDocument();
  expect(screen.getByText(/booked: robert fox/i)).toBeInTheDocument();

  fireEvent.change(screen.getByRole('combobox', { name: 'Room status' }), { target: { value: 'Dirty' } });
  const dirtyRoomCard = screen.getByText('104').closest('.room-availability-card');
  expect(within(dirtyRoomCard).getByText('Waiting for housekeeping')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /mark room ready/i })).not.toBeInTheDocument();
});

test('confirms a Frontdesk reservation using a suggested available room', async () => {
  await loginAsRole('Frontdesk');
  const dateOffset = (offset) => {
    const date = new Date();
    date.setDate(date.getDate() + offset);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  };

  fireEvent.change(screen.getByLabelText(/guest name/i), { target: { value: 'Taylor Guest' } });
  fireEvent.change(screen.getByLabelText('Room type'), { target: { value: 'Premium Suite' } });
  fireEvent.change(screen.getByLabelText('Check-in'), { target: { value: dateOffset(0) } });
  fireEvent.change(screen.getByLabelText('Check-out'), { target: { value: dateOffset(2) } });
  fireEvent.change(screen.getByLabelText('Available room'), { target: { value: '103' } });
  fireEvent.click(screen.getByRole('button', { name: /confirm reservation/i }));

  expect(screen.getByRole('status')).toHaveTextContent(/reservation confirmed for taylor guest in room 103/i);
  expect(screen.getByText('Taylor Guest')).toBeInTheDocument();
  expect(screen.getAllByText('RESERVED')).toHaveLength(3);

  fireEvent.click(screen.getByRole('button', { name: 'Bill & Payments' }));
  expect(screen.getByText(/no invoices match/i)).toBeInTheDocument();
});

test('checks date-aware availability before saving a reservation from the Reservation tab', async () => {
  await loginAsRole('Frontdesk');
  const dateOffset = (offset) => {
    const date = new Date();
    date.setDate(date.getDate() + offset);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  };

  fireEvent.click(screen.getByRole('button', { name: 'Reservation' }));
  fireEvent.click(screen.getByRole('button', { name: /new reservation/i }));
  fireEvent.change(screen.getByLabelText(/first name/i), { target: { value: 'Jordan' } });
  fireEvent.change(screen.getByLabelText(/last name/i), { target: { value: 'Guest' } });
  fireEvent.change(screen.getByLabelText(/email address/i), { target: { value: 'jordan@example.com' } });
  fireEvent.change(screen.getByLabelText(/phone number/i), { target: { value: '09123456789' } });
  fireEvent.change(screen.getByLabelText(/identity proof number/i), { target: { value: 'ID-9001' } });
  fireEvent.change(screen.getByLabelText(/check-in date/i), { target: { value: dateOffset(0) } });
  fireEvent.change(screen.getByLabelText(/check-out date/i), { target: { value: dateOffset(1) } });
  expect(screen.getByRole('option', { name: /standard double \(8 total\)/i })).toBeInTheDocument();
  expect(screen.getByText(/1 of 8 standard double rooms available for selected dates/i)).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText(/room number/i), { target: { value: '101' } });

  expect(screen.getByRole('status')).toHaveTextContent(/room 101 is available/i);
  fireEvent.click(screen.getByRole('button', { name: /save reservation/i }));
  expect(screen.getByText('Jordan Guest')).toBeInTheDocument();
});

test('invalidates a selected room when a conflicting reservation arrives from another tab', async () => {
  await loginAsRole('Frontdesk');
  const dateOffset = (offset) => {
    const date = new Date();
    date.setDate(date.getDate() + offset);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  };

  fireEvent.click(screen.getByRole('button', { name: 'Reservation' }));
  fireEvent.click(screen.getByRole('button', { name: /new reservation/i }));
  fireEvent.change(screen.getByLabelText(/first name/i), { target: { value: 'Jordan' } });
  fireEvent.change(screen.getByLabelText(/last name/i), { target: { value: 'Guest' } });
  fireEvent.change(screen.getByLabelText(/email address/i), { target: { value: 'jordan@example.com' } });
  fireEvent.change(screen.getByLabelText(/phone number/i), { target: { value: '09123456789' } });
  fireEvent.change(screen.getByLabelText(/identity proof number/i), { target: { value: 'ID-9001' } });
  fireEvent.change(screen.getByLabelText(/check-in date/i), { target: { value: dateOffset(0) } });
  fireEvent.change(screen.getByLabelText(/check-out date/i), { target: { value: dateOffset(1) } });
  fireEvent.change(screen.getByLabelText(/room number/i), { target: { value: '101' } });

  const existingReservations = JSON.parse(window.localStorage.getItem(SHARED_HOTEL_KEYS.reservations));
  const updatedReservations = [...existingReservations, {
    id: 91,
    guest: 'Another Guest',
    room: '101',
    arrival: dateOffset(0),
    departure: dateOffset(1),
    status: 'Confirmed',
  }];
  const value = JSON.stringify(updatedReservations);
  window.localStorage.setItem(SHARED_HOTEL_KEYS.reservations, value);
  fireEvent(window, new StorageEvent('storage', { key: SHARED_HOTEL_KEYS.reservations, newValue: value }));

  expect(screen.getByRole('status')).toHaveTextContent(/selected room is no longer available/i);
  expect(screen.getByLabelText(/room number/i)).toHaveValue('');
  expect(screen.getByRole('button', { name: /save reservation/i })).toBeDisabled();
  expect(JSON.parse(window.localStorage.getItem(SHARED_HOTEL_KEYS.reservations)))
    .not.toEqual(expect.arrayContaining([expect.objectContaining({ guest: 'Jordan Guest' })]));
});

test('cancelling a reservation releases its room in shared inventory', async () => {
  await loginAsRole('Frontdesk');
  fireEvent.click(screen.getByRole('button', { name: 'Reservation' }));
  fireEvent.click(screen.getByRole('button', { name: 'Cancel reservation for Robert Fox' }));

  expect(screen.getByRole('status')).toHaveTextContent(/robert fox's reservation marked cancelled/i);
  expect(JSON.parse(window.localStorage.getItem(SHARED_HOTEL_KEYS.reservations)))
    .toEqual(expect.arrayContaining([expect.objectContaining({ id: 1, status: 'Cancelled' })]));
  expect(JSON.parse(window.localStorage.getItem(SHARED_HOTEL_KEYS.rooms)))
    .toEqual(expect.arrayContaining([expect.objectContaining({ number: '304', status: 'Available' })]));
});

test('marks an arrived reservation as no-show and releases its room', async () => {
  await loginAsRole('Frontdesk');
  fireEvent.click(screen.getByRole('button', { name: 'Reservation' }));
  fireEvent.click(screen.getByRole('button', { name: 'Mark Robert Fox as no-show' }));

  expect(screen.getByRole('status')).toHaveTextContent(/robert fox's reservation marked no-show/i);
  expect(JSON.parse(window.localStorage.getItem(SHARED_HOTEL_KEYS.reservations)))
    .toEqual(expect.arrayContaining([expect.objectContaining({ id: 1, status: 'No-Show' })]));
  expect(JSON.parse(window.localStorage.getItem(SHARED_HOTEL_KEYS.rooms)))
    .toEqual(expect.arrayContaining([expect.objectContaining({ number: '304', status: 'Available' })]));
});

test('generates a bill at check-out and completes payment from Bills & Payments', async () => {
  await loginAsRole('Frontdesk');
  fireEvent.click(screen.getByRole('button', { name: /check-in/i }));
  fireEvent.click(screen.getAllByRole('button', { name: /check-out/i })[0]);

  expect(screen.getByRole('status')).toHaveTextContent(/checked out\. a bill has been generated/i);
  fireEvent.click(screen.getByRole('button', { name: 'Bill & Payments' }));
  expect(screen.getByText('INV-1')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Settle' }));
  fireEvent.click(screen.getByRole('button', { name: /process payment/i }));

  expect(screen.getByRole('heading', { name: /payment successful/i })).toBeInTheDocument();
});

test('keeps invoice unpaid after a failed payment attempt and allows retry', async () => {
  await loginAsRole('Frontdesk');
  fireEvent.click(screen.getByRole('button', { name: /check-in/i }));
  fireEvent.click(screen.getAllByRole('button', { name: /check-out/i })[0]);
  fireEvent.click(screen.getByRole('button', { name: 'Bill & Payments' }));
  fireEvent.click(screen.getByRole('button', { name: 'Settle' }));
  fireEvent.click(screen.getByRole('button', { name: /simulate payment failure/i }));

  expect(screen.getByRole('alert')).toHaveTextContent(/invoice remains unpaid/i);
  expect(JSON.parse(window.localStorage.getItem(SHARED_HOTEL_KEYS.bills)))
    .toEqual(expect.arrayContaining([expect.objectContaining({ id: 1, status: 'Due', paymentAttemptStatus: 'Failed' })]));
  expect(screen.getByRole('button', { name: /process payment/i })).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: /process payment/i }));

  expect(screen.getByRole('heading', { name: /payment successful/i })).toBeInTheDocument();
  expect(JSON.parse(window.localStorage.getItem(SHARED_HOTEL_KEYS.bills)))
    .toEqual(expect.arrayContaining([expect.objectContaining({ id: 1, status: 'Paid', paymentAttemptStatus: 'Succeeded' })]));
});

test('shares check-out room status with Housekeeping and makes it available after cleaning', async () => {
  const frontdesk = await loginAsRole('Frontdesk');
  fireEvent.click(screen.getByRole('button', { name: /check-in/i }));
  fireEvent.click(screen.getAllByRole('button', { name: /check-out/i })[0]);

  expect(JSON.parse(window.localStorage.getItem(SHARED_HOTEL_KEYS.rooms)))
    .toEqual(expect.arrayContaining([expect.objectContaining({ number: '304', status: 'Dirty' })]));
  frontdesk.unmount();

  await loginAsRole('Housekeeping');
  fireEvent.click(screen.getByRole('button', { name: /room status/i }));
  fireEvent.click(screen.getByRole('button', { name: 'Dirty' }));
  expect(screen.getByText('304')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Clean room 304' }));
  fireEvent.click(screen.getByRole('button', { name: /complete task/i }));

  expect(JSON.parse(window.localStorage.getItem(SHARED_HOTEL_KEYS.rooms)))
    .toEqual(expect.arrayContaining([expect.objectContaining({ number: '304', status: 'Available' })]));
  expect(JSON.parse(window.localStorage.getItem(SHARED_HOTEL_KEYS.housekeepingTasks)))
    .toEqual(expect.arrayContaining([expect.objectContaining({ room: '304', status: 'Completed' })]));
});

test('checks in an arriving Frontdesk guest', async () => {
  await loginAsRole('Frontdesk');
  fireEvent.click(screen.getByRole('button', { name: /check-in/i }));

  expect(screen.getByRole('status')).toHaveTextContent(/robert fox marked in-house/i);
  expect(screen.getAllByText('IN-HOUSE')).toHaveLength(2);
});

test('blocks Frontdesk check-in while the assigned room is dirty', async () => {
  const rooms = defaultHotelRooms.map((room) => (
    room.number === '304' ? { ...room, status: 'Dirty' } : room
  ));
  window.localStorage.setItem(SHARED_HOTEL_KEYS.rooms, JSON.stringify(rooms));
  await loginAsRole('Frontdesk');

  fireEvent.click(screen.getByRole('button', { name: /check-in/i }));

  expect(screen.getByRole('status')).toHaveTextContent(/not ready for check-in/i);
  expect(JSON.parse(window.localStorage.getItem(SHARED_HOTEL_KEYS.reservations)))
    .toEqual(expect.arrayContaining([expect.objectContaining({ id: 1, status: 'Reserved' })]));
});

test('routes Housekeeping to its workspace', async () => {
  await loginAsRole('Housekeeping');
  expect(screen.getByRole('heading', { name: /housekeeping dashboard/i })).toBeInTheDocument();
  expect(screen.getByText('Dirty Rooms')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /room status/i }));
  expect(screen.getByText('Total Rooms')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /all rooms/i })).toBeInTheDocument();
  expect(screen.getByText('104')).toBeInTheDocument();
  expect(screen.getByLabelText(/search tasks/i)).toBeInTheDocument();
});

test('Admin can edit account details from the topbar avatar', async () => {
  await loginAsRole('Admin');
  fireEvent.click(screen.getByRole('button', { name: 'Open account settings' }));

  expect(screen.getByRole('dialog', { name: /account settings/i })).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: /dashboard/i })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Open account settings' })).toHaveAttribute('aria-expanded', 'true');
  expect(screen.getByLabelText(/employee id/i)).toHaveAttribute('readonly');
  fireEvent.change(screen.getByLabelText(/full name/i), { target: { value: 'Updated Staff Name' } });
  fireEvent.change(screen.getByLabelText(/work email/i), { target: { value: 'updated.staff@example.com' } });
  fireEvent.change(screen.getByLabelText(/contact number/i), { target: { value: '09171234567' } });
  fireEvent.click(screen.getByRole('button', { name: /save changes/i }));

  expect(screen.getByRole('status')).toHaveTextContent(/profile changes saved/i);
  expect(screen.getByRole('heading', { name: 'Updated Staff Name' })).toBeInTheDocument();
  expect(JSON.parse(window.localStorage.getItem('hms.profile.admin'))).toMatchObject({
    name: 'Updated Staff Name',
    email: 'updated.staff@example.com',
    phone: '09171234567',
  });
  fireEvent.keyDown(window, { key: 'Escape' });
  expect(screen.queryByRole('dialog', { name: /account settings/i })).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Open account settings' })).toHaveAttribute('aria-expanded', 'false');
  expect(screen.getByText('Updated Staff Name')).toBeInTheDocument();
});

test.each([
  ['Housekeeping', 'Irene Cebuano', 'irene@grandhotel.com'],
  ['Frontdesk', 'Dela Cerna, Nicole', 'nicole.dela.cerna@gmail.com'],
])('%s can view account details but cannot edit them', async (role, name, email) => {
  await loginAsRole(role);
  fireEvent.click(screen.getByRole('button', { name: 'Open account settings' }));

  const dialog = screen.getByRole('dialog', { name: /account information/i });
  const accountInfo = within(dialog);
  const details = dialog.querySelector('.account-readonly-details');
  expect(details).toHaveTextContent(name);
  expect(details).toHaveTextContent(email);
  expect(details).toHaveTextContent('Not provided');
  expect(details).toHaveTextContent(role === 'Housekeeping' ? 'HK-001' : 'FD-001');
  expect(screen.queryByRole('button', { name: /save changes/i })).not.toBeInTheDocument();
  expect(accountInfo.queryByLabelText(/full name|work email|contact number/i)).not.toBeInTheDocument();

  fireEvent.keyDown(window, { key: 'Escape' });
  expect(screen.queryByRole('dialog', { name: /account information/i })).not.toBeInTheDocument();
});

test('opens the Housekeeping task log from its sidebar', async () => {
  await loginAsRole('Housekeeping');
  fireEvent.click(screen.getByRole('button', { name: /tasks log/i }));

  expect(screen.getByRole('table')).toBeInTheDocument();
  expect(screen.getByText('#TSK-8821')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Pending' })).toBeInTheDocument();
  expect(screen.getByLabelText(/search housekeeping tasks/i)).toBeInTheDocument();
});

test('opens Export Log from the Housekeeping task log', async () => {
  await loginAsRole('Housekeeping');
  expect(screen.queryByRole('button', { name: 'Export Log' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /tasks log/i }));
  fireEvent.click(screen.getByRole('button', { name: /download housekeeping task log/i }));

  expect(screen.getByRole('heading', { name: /report configuration/i })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /download selected report/i })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Tasks Log' })).toHaveAttribute('aria-current', 'page');
  expect(screen.getByRole('button', { name: '← Back to Tasks Log' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: '← Back to Tasks Log' }));
  expect(screen.getByText('#TSK-8821')).toBeInTheDocument();
});

test('renders the admin dashboard overview', async () => {
  await renderAdminApp();

  expect(await screen.findByRole('heading', { name: /dashboard overview/i })).toBeInTheDocument();
  expect(screen.getByText('Total Bookings')).toBeInTheDocument();
  expect(screen.getByText("Today's Revenue")).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: /recent activity/i })).toBeInTheDocument();
});

test('updates the admin dashboard when shared room data changes in another tab', async () => {
  await renderAdminApp();
  const initialAvailable = Number(screen.getByText('Available Rooms').closest('.metric-card').querySelector('strong').textContent);
  const updatedRooms = [...defaultHotelRooms, {
    id: 405,
    number: '405',
    type: 'Standard Double',
    status: 'Available',
    price: 4800,
    floor: 'Floor 4',
    label: 'AVAILABLE',
  }];
  const roomsValue = JSON.stringify(updatedRooms);
  window.localStorage.setItem(SHARED_HOTEL_KEYS.rooms, roomsValue);
  fireEvent(window, new StorageEvent('storage', {
    key: SHARED_HOTEL_KEYS.rooms,
    newValue: roomsValue,
  }));

  const availableMetric = screen.getByText('Available Rooms').closest('.metric-card');
  await waitFor(() => expect(Number(availableMetric.querySelector('strong').textContent)).toBe(initialAvailable + 1));

  fireEvent.click(screen.getByRole('button', { name: /manage rooms/i }));
  expect(screen.getByText('Room 405')).toBeInTheDocument();
});

test('shows the same date-aware room availability in the Admin inventory', async () => {
  const dateOffset = (offset) => {
    const date = new Date();
    date.setDate(date.getDate() + offset);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  };
  const reservations = JSON.parse(window.localStorage.getItem(SHARED_HOTEL_KEYS.reservations) || 'null');
  const sharedReservations = reservations || [
    { id: 1, guest: 'Robert Fox', room: '304', arrival: dateOffset(0), departure: dateOffset(4), status: 'Reserved' },
    { id: 2, guest: 'Emily Blunt', room: '211', arrival: dateOffset(-2), departure: dateOffset(1), status: 'In-House' },
  ];
  window.localStorage.setItem(SHARED_HOTEL_KEYS.reservations, JSON.stringify([
    ...sharedReservations,
    { id: 99, guest: 'Taylor Guest', room: '101', arrival: dateOffset(0), departure: dateOffset(1), status: 'Confirmed' },
  ]));

  await renderAdminApp();
  const availableMetric = screen.getByText('Available Rooms').closest('.metric-card');
  expect(within(availableMetric).getByText('3')).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: /manage rooms/i }));
  fireEvent.change(screen.getByRole('searchbox', { name: /search rooms/i }), { target: { value: '101' } });
  const roomRow = screen.getByText('Room 101').closest('tr');
  expect(roomRow.querySelector('.room-availability-label')).toHaveTextContent('Reserved');
});

test('opens user management inside the shared admin layout', async () => {
  await renderAdminApp();

  fireEvent.click(screen.getByRole('button', { name: /manage users/i }));

  expect(screen.getByRole('heading', { name: /manage users/i })).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: /system users/i })).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: /room inventory/i })).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: /operational reports/i })).toBeInTheDocument();
  expect(screen.getByLabelText(/search dashboard data/i)).toBeInTheDocument();
});

test('opens the edit user popup and saves user changes', async () => {
  await renderAdminApp();

  fireEvent.click(screen.getByRole('button', { name: /manage users/i }));
  fireEvent.click(screen.getByRole('button', { name: /edit carpio, lyndel j\./i }));

  expect(screen.getByRole('dialog')).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: /edit user/i })).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText(/full name/i), { target: { value: 'Carpio, Lyndel J. Updated' } });
  fireEvent.change(screen.getByLabelText(/^role$/i), { target: { value: 'Housekeeping' } });
  fireEvent.change(screen.getByLabelText(/^status$/i), { target: { value: 'Inactive' } });
  fireEvent.click(screen.getByRole('button', { name: /save changes/i }));

  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(screen.getByText('Carpio, Lyndel J. Updated')).toBeInTheDocument();
  expect(screen.getByText('Inactive')).toBeInTheDocument();
});

test('opens Add User inside the shared admin layout', async () => {
  await renderAdminApp();

  fireEvent.click(screen.getByRole('button', { name: /manage users/i }));
  fireEvent.click(screen.getByRole('button', { name: /add user/i }));

  expect(screen.getByRole('heading', { name: 'Add User' })).toBeInTheDocument();
  expect(screen.getByLabelText(/full name/i)).toBeInTheDocument();
  expect(screen.getByLabelText(/search dashboard data/i)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Manage Users' })).toHaveAttribute('aria-current', 'page');

  fireEvent.click(screen.getByRole('button', { name: /cancel/i }));
  expect(screen.getByRole('heading', { name: /system users/i })).toBeInTheDocument();
});

test('adds a user to the shared admin list and saves it in browser storage', async () => {
  await renderAdminApp();
  fireEvent.click(screen.getByRole('button', { name: /manage users/i }));
  fireEvent.click(screen.getByRole('button', { name: /add user/i }));
  fireEvent.change(screen.getByLabelText(/full name/i), { target: { value: 'Taylor Guest' } });
  fireEvent.change(screen.getByLabelText(/email address/i), { target: { value: 'taylor@example.com' } });
  fireEvent.change(screen.getByLabelText(/login username/i), { target: { value: 'taylor.guest' } });
  fireEvent.change(screen.getByLabelText(/operational role/i), { target: { value: 'Frontdesk' } });
  fireEvent.change(screen.getByLabelText(/access password/i), { target: { value: 'temporary-password' } });
  fireEvent.click(screen.getByRole('button', { name: /register staff member/i }));

  expect(screen.getByText('Taylor Guest')).toBeInTheDocument();
  expect(JSON.parse(window.localStorage.getItem('hms.admin.users'))).toEqual(expect.arrayContaining([
    expect.objectContaining({ name: 'Taylor Guest', email: 'taylor@example.com', username: 'taylor.guest', role: 'Frontdesk' }),
  ]));
});

test('opens AddRoom from Manage Users and returns to that page', async () => {
  await renderAdminApp();

  fireEvent.click(screen.getByRole('button', { name: /manage users/i }));
  fireEvent.click(screen.getAllByRole('button', { name: /add room/i })[0]);

  expect(screen.getByRole('heading', { name: /room details/i })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Manage Users' })).toHaveAttribute('aria-current', 'page');
  expect(screen.getByLabelText(/search dashboard data/i)).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: /cancel/i }));
  expect(screen.getByRole('heading', { name: /system users/i })).toBeInTheDocument();
});

test('opens Manage Rooms inside the shared admin layout and filters rooms', async () => {
  await renderAdminApp();

  fireEvent.click(screen.getByRole('button', { name: /manage rooms/i }));

  expect(screen.getByRole('heading', { name: 'Manage Rooms' })).toBeInTheDocument();
  expect(screen.getByText('Total Units')).toBeInTheDocument();
  expect(screen.getByText('Room 101')).toBeInTheDocument();
  expect(screen.getByLabelText(/search dashboard data/i)).toBeInTheDocument();

  fireEvent.change(screen.getByRole('searchbox', { name: /search rooms/i }), { target: { value: '205' } });
  expect(screen.getByText('Room 205')).toBeInTheDocument();
  expect(screen.queryByText('Room 101')).not.toBeInTheDocument();
});

test('opens AddRoom from Manage Rooms and returns to that page', async () => {
  await renderAdminApp();

  fireEvent.click(screen.getByRole('button', { name: /manage rooms/i }));
  fireEvent.click(screen.getByRole('button', { name: 'Add Room' }));

  expect(screen.getByRole('heading', { name: /room details/i })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Manage Rooms' })).toHaveAttribute('aria-current', 'page');

  fireEvent.click(screen.getByRole('button', { name: /cancel/i }));
  expect(screen.getByRole('heading', { name: 'Manage Rooms' })).toBeInTheDocument();
});

test('saves a new room into the shared inventory and browser storage', async () => {
  await renderAdminApp();
  fireEvent.click(screen.getByRole('button', { name: /manage rooms/i }));
  fireEvent.click(screen.getByRole('button', { name: 'Add Room' }));
  fireEvent.change(screen.getByLabelText(/^room number$/i), { target: { value: '405' } });
  fireEvent.change(screen.getByLabelText(/^floor$/i), { target: { value: 'Floor 4' } });
  fireEvent.change(screen.getByLabelText(/^price per night/i), { target: { value: '250' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save Room' }));

  expect(screen.getByRole('heading', { name: 'Manage Rooms' })).toBeInTheDocument();
  expect(screen.getByText('Room 405')).toBeInTheDocument();
  expect(JSON.parse(window.localStorage.getItem('hms.admin.rooms'))).toEqual(expect.arrayContaining([
    expect.objectContaining({ number: 'Room 405', floor: 'Floor 4' }),
  ]));
});

test('syncs an Admin-created room to Frontdesk availability after switching roles', async () => {
  const admin = await loginAsRole('Admin');
  fireEvent.click(screen.getByRole('button', { name: /manage rooms/i }));
  fireEvent.click(screen.getByRole('button', { name: 'Add Room' }));
  fireEvent.change(screen.getByLabelText(/^room number$/i), { target: { value: '405' } });
  fireEvent.change(screen.getByLabelText(/^floor$/i), { target: { value: 'Floor 4' } });
  fireEvent.change(screen.getByLabelText(/^price per night/i), { target: { value: '250' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save Room' }));
  admin.unmount();

  await loginAsRole('Frontdesk');
  fireEvent.click(screen.getByRole('button', { name: 'Room Availability' }));
  fireEvent.change(screen.getByRole('searchbox', { name: /search rooms/i }), { target: { value: '405' } });

  expect(screen.getByText('405')).toBeInTheDocument();
  const addedRoomCard = screen.getByText('405').closest('.room-availability-card');
  expect(within(addedRoomCard).getByText('Available')).toBeInTheDocument();
});

test('syncs Frontdesk check-in status to the Admin room inventory after switching roles', async () => {
  const frontdesk = await loginAsRole('Frontdesk');
  fireEvent.click(screen.getByRole('button', { name: /check-in/i }));
  frontdesk.unmount();

  await loginAsRole('Admin');
  fireEvent.click(screen.getByRole('button', { name: /manage rooms/i }));
  fireEvent.change(screen.getByRole('searchbox', { name: /search rooms/i }), { target: { value: '304' } });

  const roomRow = screen.getByText('Room 304').closest('tr');
  expect(roomRow.querySelector('.room-availability-label')).toHaveTextContent('Occupied');
});

test('opens the Add Room Type form from the catalog inside the shared admin layout', async () => {
  await renderAdminApp();

  fireEvent.click(screen.getByRole('button', { name: /manage room types/i }));

  expect(screen.getAllByRole('heading', { name: /manage room types/i })).toHaveLength(2);
  expect(screen.getByText('Single Room')).toBeInTheDocument();
  expect(screen.getByText('Avg. Category Price')).toBeInTheDocument();
  expect(screen.getByLabelText(/search dashboard data/i)).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: /add new room type/i }));
  expect(screen.getByRole('heading', { name: /create new room type/i })).toBeInTheDocument();
  expect(screen.getByLabelText(/room type name/i)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Manage Room Types' })).toHaveAttribute('aria-current', 'page');
  expect(screen.getByLabelText(/search dashboard data/i)).toBeInTheDocument();
});

test('saves a new room type into the shared catalog and browser storage', async () => {
  await renderAdminApp();
  fireEvent.click(screen.getByRole('button', { name: /manage room types/i }));
  fireEvent.click(screen.getByRole('button', { name: /add new room type/i }));
  fireEvent.change(screen.getByLabelText(/room type name/i), { target: { value: 'Family Suite' } });
  fireEvent.change(screen.getByLabelText(/room size/i), { target: { value: '52' } });
  fireEvent.click(screen.getByRole('button', { name: /save room type/i }));

  expect(screen.getAllByRole('heading', { name: /manage room types/i })).toHaveLength(2);
  expect(screen.getByText('Family Suite')).toBeInTheDocument();
  expect(JSON.parse(window.localStorage.getItem('hms.admin.roomTypes'))).toEqual(expect.arrayContaining([
    expect.objectContaining({ name: 'Family Suite', price: 250 }),
  ]));
});

test('opens View Reports inside the shared admin layout', async () => {
  await renderAdminApp();

  fireEvent.click(screen.getByRole('button', { name: /view reports/i }));

  expect(screen.getByRole('heading', { name: /reports & insights/i })).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: /current room inventory/i })).toBeInTheDocument();
  expect(screen.getByText('Occupancy Report')).toBeInTheDocument();
  expect(screen.getByLabelText(/search dashboard data/i)).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: /generate daily sales/i }));
  expect(screen.getByText(/daily sales ·/i)).toBeInTheDocument();
  expect(URL.createObjectURL).toHaveBeenCalled();
  expect(JSON.parse(window.localStorage.getItem('hms.admin.reportHistory'))[0].title).toBe('Daily Sales');
});

test('opens Revenue Analytics inside the shared admin layout', async () => {
  await renderAdminApp();

  fireEvent.click(screen.getByRole('button', { name: /revenue analytics/i }));

  expect(screen.getByRole('heading', { name: 'Revenue Analytics' })).toBeInTheDocument();
  expect(screen.getAllByText('₱0.00')).toHaveLength(3);
  expect(screen.getByRole('img', { name: /revenue over time/i })).toBeInTheDocument();
  expect(screen.getByLabelText(/search dashboard data/i)).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: /view payment breakdown/i }));
  expect(screen.getByText(/payments totaling/i)).toBeInTheDocument();
});

test('builds admin reports from persisted reservation, payment, and housekeeping records', async () => {
  const reservations = [
    { id: 20, guest: 'Test Guest', email: 'guest@example.com', room: '104', type: 'Standard Double', arrival: '2026-10-10', departure: '2026-10-12', status: 'Checked-Out' },
  ];
  const bills = [{ id: 20, guest: 'Test Guest', room: '104', amount: 5000, status: 'Paid', paidAt: new Date().toISOString(), paymentMethod: 'Cash' }];
  const rooms = [{ number: 'Room 104', status: 'Available' }];
  const guestReport = buildReportData('Guest List', { rooms, users: [], roomTypes: [], reservations, bills, housekeepingTasks: [] });
  const salesReport = buildReportData('Daily Sales', { rooms, users: [], roomTypes: [], reservations, bills, housekeepingTasks: [] });
  const occupancyReport = buildReportData('Occupancy Report', { rooms, users: [], roomTypes: [], reservations, bills, housekeepingTasks: [] });

  expect(guestReport).toEqual([expect.objectContaining({ guest: 'Test Guest', room: '104', status: 'Checked-Out' })]);
  expect(salesReport.total).toBe(5000);
  expect(salesReport.payments).toEqual([expect.objectContaining({ amount: 5000, paymentMethod: 'Cash' })]);
  expect(occupancyReport.summary.Available).toBe(1);
});
