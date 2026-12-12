import React, { useEffect, useMemo, useState } from 'react';
import { api, flushHotelData, hasUnsavedChanges, hotelStorage } from '../apiStorage';
import Sidebar from './Sidebar';
import ManageUser from './ManageUser';
import AddUserForm from './AddUserForm';
import AddRoom from './AddRoom';
import ManageRoomsPage from './ManageRooms';
import ManageRoomTypes from './ManageRoomTypes';
import ViewReports from './ViewReports';
import RevenueAnalytics from './RevenueAnalytics';
import AccountSettings from '../AccountSettings';
import { readUserProfile, saveUserProfile } from '../userProfile';
import { ADMIN_STORAGE_KEYS, defaultRoomTypes, defaultUsers, readStoredList } from './adminData';
import { getRoomAvailabilityDetails } from '../frontdesk/roomAvailabilityUtils';
import {
  defaultHotelReservations,
  defaultHotelRooms,
  defaultHousekeepingTasks,
  SHARED_HOTEL_KEYS,
  toAdminRoom,
  toSharedRoom,
  useSharedList,
} from '../sharedHotelData';
import './AdminDashboard.css';
import '../role-ui.css';
import NotificationModal from '../shared/NotificationModal';
import ProfileIcon from '../shared/ProfileIcon';

const navSections = [
  {
    title: 'Workspace',
    items: [{ label: 'Dashboard', icon: 'grid' }],
  },
  {
    title: 'Core Management',
    items: [
      { label: 'Manage Users', icon: 'users' },
      { label: 'Manage Rooms', icon: 'bed' },
      { label: 'Manage Room Types', icon: 'layers' },
    ],
  },
  {
    title: 'Data & Insights',
    items: [
      { label: 'View Reports', icon: 'chart' },
      { label: 'Revenue Analytics', icon: 'money' },
    ],
  },
];

function getLocalDateKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function formatAdminCurrency(amount) {
  return new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
    maximumFractionDigits: 0,
  }).format(amount);
}

function getBillPaymentTotalForDate(bill, dateKey) {
  const history = Array.isArray(bill.paymentHistory) ? bill.paymentHistory : [];
  if (history.length) {
    return history
      .filter((payment) => payment.status === 'Succeeded' && getLocalDateKey(new Date(payment.paidAt)) === dateKey)
      .reduce((total, payment) => total + (Number(payment.amount) || 0), 0);
  }
  return bill.paidAt?.slice(0, 10) === dateKey
    ? Number(bill.lastPaymentAmount) || Number(bill.paidAmount) || (bill.status === 'Paid' ? Number(bill.amount) || 0 : 0)
    : 0;
}

function formatAdminDate(value) {
  if (!value) return '—';
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

function Icon({ name, size = 20 }) {
  const paths = {
    grid: <><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></>,
    users: <><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></>,
    bed: <><path d="M3 7v11M21 7v11M3 10h18M5 10v7M19 10v7M3 17h18M7 13h3M14 13h3"/></>,
    layers: <><path d="m12 2 9 5-9 5-9-5 9-5Z"/><path d="m3 12 9 5 9-5M3 17l9 5 9-5"/></>,
    chart: <><path d="M4 19V9M10 19V5M16 19v-7M22 19V3"/></>,
    money: <><path d="M12 2v20M17 6.5c0-1.4-2.2-2.5-5-2.5S7 5.1 7 6.5 9.2 9 12 9s5 1.1 5 2.5-2.2 2.5-5 2.5-5 1.1-5 2.5S9.2 19 12 19s5-1.1 5-2.5"/></>,
  };

  return (
    <svg className="icon" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {paths[name]}
    </svg>
  );
}

function AdminDashboard({ onLogout }) {
  const [activeNav, setActiveNav] = useState('Dashboard');
  const [isAccountSettingsOpen, setIsAccountSettingsOpen] = useState(false);
  const [roomOrigin, setRoomOrigin] = useState('Manage Rooms');
  const [users, setUsers] = useState(() => readStoredList(ADMIN_STORAGE_KEYS.users, defaultUsers));
  const [sharedRooms, setSharedRooms] = useSharedList(SHARED_HOTEL_KEYS.rooms, defaultHotelRooms);
  const [reservations, setReservations] = useSharedList(SHARED_HOTEL_KEYS.reservations, defaultHotelReservations);
  const [bills, setBills] = useSharedList(SHARED_HOTEL_KEYS.bills, []);
  const [housekeepingTasks, setHousekeepingTasks] = useSharedList(SHARED_HOTEL_KEYS.housekeepingTasks, defaultHousekeepingTasks);
  const [roomTypes, setRoomTypes] = useState(() => {
    const savedTypes = readStoredList(ADMIN_STORAGE_KEYS.roomTypes, defaultRoomTypes);
    return savedTypes;
  });
  const [profile, setProfile] = useState(() => readUserProfile('Admin'));
  const [notice, setNotice] = useState(null);
  const rooms = useMemo(() => sharedRooms.map(toAdminRoom), [sharedRooms]);
  const sharedData = { reservations, bills, tasks: housekeepingTasks };
  const today = getLocalDateKey(new Date());
  const tomorrowDate = new Date();
  tomorrowDate.setDate(tomorrowDate.getDate() + 1);
  const tomorrow = getLocalDateKey(tomorrowDate);
  const roomAvailability = useMemo(() => sharedRooms.map((room) => ({
    number: String(room.number),
    ...getRoomAvailabilityDetails(room, reservations, today, tomorrow, today),
  })), [sharedRooms, reservations, today, tomorrow]);
  const activeGuests = reservations.filter((reservation) => reservation.status === 'In-House').length;
  const availableRooms = roomAvailability.filter((room) => room.availabilityStatus === 'Available').length;
  const todayRevenue = bills
    .reduce((total, bill) => total + getBillPaymentTotalForDate(bill, today), 0);
  const dashboardMetrics = [
    { label: 'Total Bookings', value: reservations.length, tone: 'green' },
    { label: 'Active Guests', value: activeGuests, tone: 'green' },
    { label: 'Available Rooms', value: availableRooms, tone: 'green' },
    { label: "Today's Revenue", value: formatAdminCurrency(todayRevenue), tone: 'green' },
  ];
  const weeklyRevenue = Array.from({ length: 7 }, (_, index) => {
    const date = new Date();
    date.setDate(date.getDate() - (6 - index));
    const dateKey = getLocalDateKey(date);
    const amount = bills
      .reduce((total, bill) => total + getBillPaymentTotalForDate(bill, dateKey), 0);
    return { date, amount };
  });
  const maxDailyRevenue = Math.max(...weeklyRevenue.map((day) => day.amount), 0);
  const revenueChartPoints = weeklyRevenue.map((day, index) => {
    const x = 18 + (index * 664) / Math.max(weeklyRevenue.length - 1, 1);
    const y = 196 - (maxDailyRevenue ? (day.amount / maxDailyRevenue) * 170 : 0);
    return `${x},${y}`;
  }).join(' ');
  const revenueAreaPoints = `18,196 ${revenueChartPoints} 682,196`;
  const roomStatusCounts = [
    { label: 'Available', tone: 'green', count: roomAvailability.filter((room) => room.availabilityStatus === 'Available').length },
    { label: 'Reserved', tone: 'yellow', count: roomAvailability.filter((room) => room.availabilityStatus === 'Reserved').length },
    { label: 'Occupied', tone: 'blue', count: roomAvailability.filter((room) => room.availabilityStatus === 'Occupied').length },
    { label: 'Cleaning', tone: 'yellow', count: roomAvailability.filter((room) => ['Dirty', 'Cleaning'].includes(room.availabilityStatus)).length },
    { label: 'Under Repair', tone: 'red', count: roomAvailability.filter((room) => room.availabilityStatus === 'Maintenance').length },
  ];
  const upcomingReservations = reservations
    .filter((reservation) => ['Reserved', 'Confirmed', 'Pending'].includes(reservation.status))
    .sort((first, second) => String(first.arrival || '').localeCompare(String(second.arrival || '')))
    .slice(0, 3);
  const recentReservations = reservations.slice(0, 5);

  useEffect(() => {
    hotelStorage.setItem(ADMIN_STORAGE_KEYS.users, JSON.stringify(users));
    flushHotelData();
  }, [users]);

  useEffect(() => {
    hotelStorage.setItem(ADMIN_STORAGE_KEYS.rooms, JSON.stringify(rooms));
    flushHotelData();
  }, [rooms]);

  useEffect(() => {
    hotelStorage.setItem(ADMIN_STORAGE_KEYS.roomTypes, JSON.stringify(roomTypes));
    flushHotelData();
  }, [roomTypes]);

  useEffect(() => {
    let active = true;
    async function refreshAdminData() {
      if (!active || hasUnsavedChanges()) return;
      try {
        const result = await api('/api/data');
        const data = result.data || {};
        const updateIfChanged = (current, next, setter) => {
          if (Array.isArray(next) && JSON.stringify(current) !== JSON.stringify(next)) setter(next);
        };
        updateIfChanged(sharedRooms, data[SHARED_HOTEL_KEYS.rooms], setSharedRooms);
        updateIfChanged(reservations, data[SHARED_HOTEL_KEYS.reservations], setReservations);
        updateIfChanged(bills, data[SHARED_HOTEL_KEYS.bills], setBills);
        updateIfChanged(housekeepingTasks, data[SHARED_HOTEL_KEYS.housekeepingTasks], setHousekeepingTasks);
        updateIfChanged(users, data[ADMIN_STORAGE_KEYS.users], setUsers);
        updateIfChanged(roomTypes, data[ADMIN_STORAGE_KEYS.roomTypes], setRoomTypes);
      } catch (error) {
        console.warn('Admin data refresh failed:', error.message);
      }
    }
    refreshAdminData();
    const interval = window.setInterval(refreshAdminData, 5000);
    window.addEventListener('focus', refreshAdminData);
    return () => { active = false; window.clearInterval(interval); window.removeEventListener('focus', refreshAdminData); };
  }, [bills, housekeepingTasks, reservations, roomTypes, sharedRooms, users]);

  function openAddRoom(origin) {
    setRoomOrigin(origin);
    setActiveNav('Add Room');
  }

  function updateProfile(updatedProfile) {
    setProfile(saveUserProfile('Admin', updatedProfile));
  }

  function saveUser(user) {
    if (users.some((currentUser) => currentUser.id !== user.id && currentUser.email.toLowerCase() === user.email.toLowerCase())) {
      setNotice({ type: 'error', message: 'Unable to save user: this email address is already in use.' });
      return 'A user with this email address already exists.';
    }
    if (!user.username || users.some((currentUser) => currentUser.id !== user.id && currentUser.username?.toLowerCase() === user.username.toLowerCase())) {
      setNotice({ type: 'error', message: 'Unable to save user: a unique login username is required.' });
      return 'A unique login username is required.';
    }
    setUsers((currentUsers) => user.id && currentUsers.some((currentUser) => currentUser.id === user.id)
      ? currentUsers.map((currentUser) => currentUser.id === user.id ? user : currentUser)
      : [...currentUsers, user]);
    setNotice({ type: 'success', message: `${user.id ? 'User updated' : 'User added'} successfully.` });
    return '';
  }

  function saveRoom(room) {
    const duplicateRoom = rooms.some((currentRoom) => currentRoom.number.toLowerCase() === room.number.toLowerCase() && currentRoom.id !== room.id);
    if (duplicateRoom) {
      setNotice({ type: 'error', message: 'Unable to save room: that room number is already in use.' });
      return 'That room number is already in use.';
    }
    setSharedRooms((currentRooms) => {
      const existingRoom = currentRooms.find((currentRoom) => currentRoom.id === room.id);
      const nextRoom = toSharedRoom(room, existingRoom);
      return existingRoom
        ? currentRooms.map((currentRoom) => currentRoom.id === room.id ? nextRoom : currentRoom)
        : [...currentRooms, nextRoom];
    });
    setNotice({ type: 'success', message: `Room ${room.number} saved successfully.` });
    return '';
  }

  function saveRoomType(roomType) {
    const duplicateName = roomTypes.some((currentRoomType) => currentRoomType.name.toLowerCase() === roomType.name.toLowerCase() && currentRoomType.id !== roomType.id);
    if (duplicateName) {
      setNotice({ type: 'error', message: 'Unable to save room type: that name is already in use.' });
      return 'A room type with this name already exists.';
    }
    const previousRoomType = roomTypes.find((currentRoomType) => currentRoomType.id === roomType.id);
    if (previousRoomType && previousRoomType.name !== roomType.name) {
      setSharedRooms((currentRooms) => currentRooms.map((room) => room.type === previousRoomType.name ? { ...room, type: roomType.name } : room));
    }
    setRoomTypes((currentRoomTypes) => roomType.id && currentRoomTypes.some((currentRoomType) => currentRoomType.id === roomType.id)
      ? currentRoomTypes.map((currentRoomType) => currentRoomType.id === roomType.id ? roomType : currentRoomType)
      : [...currentRoomTypes, roomType]);
    setNotice({ type: 'success', message: `Room type “${roomType.name}” saved successfully.` });
    return '';
  }

  function deleteRoomType(roomTypeId) {
    const roomType = roomTypes.find((currentRoomType) => currentRoomType.id === roomTypeId);
    if (roomType && rooms.some((room) => room.type === roomType.name)) {
      setNotice({ type: 'error', message: 'Unable to delete room type: it is still assigned to rooms.' });
      return 'This room type is assigned to rooms. Reassign those rooms before deleting it.';
    }
    setRoomTypes((currentRoomTypes) => currentRoomTypes.filter((currentRoomType) => currentRoomType.id !== roomTypeId));
    setNotice({ type: 'success', message: 'Room type deleted successfully.' });
    return '';
  }

  function deleteRoom(roomId) {
    const room = rooms.find((entry) => entry.id === roomId);
    const hasActiveReservation = reservations.some((reservation) => (
      String(reservation.room) === String(room?.number).replace(/^Room\s*/i, '')
      && ['Reserved', 'Confirmed', 'Arriving', 'In-House'].includes(reservation.status)
    ));
    if (room && (['Occupied', 'Reserved'].includes(room.status) || hasActiveReservation)) {
      setNotice({ type: 'error', message: 'Unable to delete room: it has an active stay or reservation.' });
      return 'Rooms with an active stay or reservation cannot be removed from inventory.';
    }
    setSharedRooms((currentRooms) => currentRooms.filter((entry) => entry.id !== roomId));
    setNotice({ type: 'success', message: `Room ${room?.number || ''} deleted successfully.` });
    return '';
  }

  function deleteUser(userId) {
    setUsers((currentUsers) => currentUsers.filter((user) => user.id !== userId));
    setNotice({ type: 'success', message: 'User deleted successfully.' });
  }

  return (
    <div className="admin-shell">
      <Sidebar
        activeNav={activeNav === 'Add User' ? 'Manage Users' : activeNav === 'Add Room' ? roomOrigin : activeNav === 'Add Room Type' ? 'Manage Room Types' : activeNav}
        onNavChange={setActiveNav}
        onLogout={onLogout || (() => setActiveNav('Dashboard'))}
        profile={profile}
      />

      <div className="admin-main">
        <header className="topbar">
          <div>
            <p className="topbar-kicker">ADMIN DASHBOARD</p>
            <h1>{activeNav === 'Dashboard' ? 'Dashboard Overview' : activeNav}</h1>
          </div>
          <div className="topbar-actions">
            <label className="search-box">
              <span aria-hidden="true">⌕</span>
              <input type="search" placeholder="Search data..." aria-label="Search dashboard data" />
            </label>
            <button className="icon-button" type="button" aria-label="Notifications">◌<span /></button>
            <button type="button" className="top-avatar" onClick={() => setIsAccountSettingsOpen(true)} aria-label="Open account settings" aria-haspopup="dialog" aria-expanded={isAccountSettingsOpen}><ProfileIcon /></button>
          </div>
        </header>

        {activeNav === 'Manage Users' ? <ManageUser users={users} onSaveUser={saveUser} onDeleteUser={deleteUser} onAddUser={() => setActiveNav('Add User')} onAddRoom={() => openAddRoom('Manage Users')} /> : activeNav === 'Add User' ? <AddUserForm onSaveUser={saveUser} onCancel={() => setActiveNav('Manage Users')} /> : activeNav === 'Add Room' ? <AddRoom roomTypes={roomTypes} onSaveRoom={saveRoom} onCancel={() => setActiveNav(roomOrigin)} /> : activeNav === 'Manage Rooms' ? <ManageRoomsPage rooms={rooms} roomAvailability={roomAvailability} roomTypes={roomTypes} onSaveRoom={saveRoom} onDeleteRoom={deleteRoom} onAddRoom={() => openAddRoom('Manage Rooms')} /> : activeNav === 'Manage Room Types' ? <ManageRoomTypes roomTypes={roomTypes} rooms={rooms} onSaveRoomType={saveRoomType} onDeleteRoomType={deleteRoomType} onAddRoomType={() => setActiveNav('Add Room Type')} /> : activeNav === 'Add Room Type' ? <AddRoom mode="type" onSaveRoomType={saveRoomType} onCancel={() => setActiveNav('Manage Room Types')} /> : activeNav === 'View Reports' ? <ViewReports rooms={rooms} users={users} roomTypes={roomTypes} reservations={sharedData.reservations} bills={sharedData.bills} housekeepingTasks={sharedData.tasks} /> : activeNav === 'Revenue Analytics' ? <RevenueAnalytics rooms={rooms} reservations={sharedData.reservations} bills={sharedData.bills} /> : (
        <main className="dashboard-content">
          <section className="metrics-grid" aria-label="Dashboard metrics">
            {dashboardMetrics.map((metric) => (
              <article className="metric-card" key={metric.label}>
                <div className="metric-top">
                  <span>{metric.label}</span>
                  <span className={`metric-change ${metric.tone}`}>LIVE</span>
                </div>
                <strong>{metric.value}</strong>
              </article>
            ))}
          </section>

          <section className="dashboard-grid">
            <article className="panel revenue-panel">
              <div className="panel-heading">
                <div>
                  <h2>Weekly Revenue Trends</h2>
                  <p>Recorded payments for the last seven days</p>
                </div>
              </div>
              <div className="chart" aria-label="Weekly revenue chart">
                <div className="chart-grid" />
                <svg className="revenue-chart" viewBox="0 0 700 220" role="img" aria-label="Revenue trend for the last seven days" preserveAspectRatio="none">
                  <polygon className="revenue-area" points={revenueAreaPoints} />
                  <polyline className="revenue-line" points={revenueChartPoints} />
                  {weeklyRevenue.map((day, index) => {
                    const x = 18 + (index * 664) / Math.max(weeklyRevenue.length - 1, 1);
                    const y = 196 - (maxDailyRevenue ? (day.amount / maxDailyRevenue) * 170 : 0);
                    return <circle key={getLocalDateKey(day.date)} className="revenue-dot" cx={x} cy={y} r="5" />;
                  })}
                </svg>
                <div className="chart-labels">{weeklyRevenue.map((day) => <span key={getLocalDateKey(day.date)}>{day.date.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}</span>)}</div>
                {!maxDailyRevenue && <p className="admin-chart-empty">No payments recorded this week.</p>}
              </div>
            </article>

            <aside className="panel quick-panel">
              <div className="panel-heading compact">
                <div><h2>Upcoming Reservations</h2></div>
              </div>
              <div className="quick-actions">
                {upcomingReservations.map((reservation) => (
                  <div className="quick-item" key={reservation.id}>
                    <div className="guest-avatar">{reservation.guest.split(/\s+/).map((part) => part[0]).slice(0, 2).join('')}</div>
                    <div><strong>{reservation.guest}</strong><span>Room {reservation.room} · {formatAdminDate(reservation.arrival)}</span></div>
                    <span className={`status${reservation.status === 'Pending' ? ' pending' : ''}`}>{reservation.status}</span>
                  </div>
                ))}
                {!upcomingReservations.length && <p className="admin-dashboard-empty">No upcoming reservations.</p>}
              </div>

              <div className="room-status">
                <h3>Room Status</h3>
                <div className="room-status-chart" style={{ '--room-status-gradient': `conic-gradient(${roomStatusCounts.map(({ tone, count }, index) => `${tone === 'green' ? '#10b981' : tone === 'blue' ? '#3b82f6' : tone === 'yellow' ? '#f59e0b' : '#ef4444'} ${(roomStatusCounts.slice(0, index).reduce((sum, item) => sum + item.count, 0) / Math.max(rooms.length, 1)) * 360}deg ${((roomStatusCounts.slice(0, index + 1).reduce((sum, item) => sum + item.count, 0)) / Math.max(rooms.length, 1)) * 360}deg`).join(', ')})` }}>
                  <div className="room-status-hole"><strong>{rooms.length}</strong><span>Total Rooms</span></div>
                </div>
                <div className="room-status-legend">
                  {roomStatusCounts.slice(0, 3).map(({ label, tone, count }) => <span key={label}><i className={tone} />{label} <strong>{count}</strong></span>)}
                </div>
              </div>
            </aside>
          </section>

          <section className="panel activity-panel">
            <div className="panel-heading">
              <div><h2>Recent Activity</h2><p>Latest reservations and current stay status</p></div>
            </div>
            <div className="table-wrap">
              <table>
                <thead><tr><th>Transaction ID</th><th>Guest</th><th>Room Type</th><th>Date</th><th>Amount</th><th>Status</th></tr></thead>
                <tbody>
                  {recentReservations.map((reservation) => (
                    <tr key={reservation.id}>
                      <td><strong>BK-{reservation.id}</strong></td>
                      <td><div className="table-guest"><span className="mini-avatar">{reservation.guest.split(/\s+/).map((part) => part[0]).slice(0, 2).join('')}</span>{reservation.guest}</div></td>
                      <td>{reservation.type}</td><td>{formatAdminDate(reservation.arrival)}</td><td><strong>{formatAdminCurrency(Number(reservation.amount) || 0)}</strong></td>
                      <td><span className={`table-status ${reservation.status === 'In-House' ? 'success' : reservation.status === 'Pending' ? 'pending' : ''}`}>{reservation.status}</span></td>
                    </tr>
                  ))}
                  {!recentReservations.length && <tr><td colSpan="6" className="admin-dashboard-empty">No reservations have been created yet.</td></tr>}
                </tbody>
              </table>
            </div>
          </section>
        </main>
        )}
      </div>
      <NotificationModal type={notice?.type} message={notice?.message} onClose={() => setNotice(null)} />
      {isAccountSettingsOpen && <AccountSettings profile={profile} onSave={updateProfile} onCancel={() => setIsAccountSettingsOpen(false)} />}
    </div>
  );
}

export default AdminDashboard;
