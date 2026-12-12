import React, { useEffect, useMemo, useState } from 'react';
import HousekeepingSidebar from './Sidebar';
import RoomStatus from './RoomStatus';
import TaskLog from './TaskLog';
import ExportLog from './ExportLog';
import CleaningTask from './CleaningTask';
import EfficiencyReports from './EfficiencyReports';
import AccountSettings from '../AccountSettings';
import ProfileIcon from '../shared/ProfileIcon';
import { readUserProfile } from '../userProfile';
import {
  defaultHotelReservations,
  defaultHotelRooms,
  defaultHousekeepingTasks,
  SHARED_HOTEL_KEYS,
  toHousekeepingRoom,
  useSharedList,
} from '../sharedHotelData';
import '../admin/AdminDashboard.css';
import './HousekeepingDashboard.css';
import './housekeeping-typography.css';
import './CleaningTask.css';
import '../role-ui.css';
import PeriodicReports from '../shared/PeriodicReports';
import NotificationModal from '../shared/NotificationModal';
import { api } from '../apiStorage';

function getLocalDate() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function HousekeepingDashboard({ onLogout }) {
  const [activeNav, setActiveNav] = useState('Dashboard');
  const [isAccountSettingsOpen, setIsAccountSettingsOpen] = useState(false);
  const [profile, setProfile] = useState(() => readUserProfile('Housekeeping'));
  const [sharedRooms, setSharedRooms] = useSharedList(SHARED_HOTEL_KEYS.rooms, defaultHotelRooms);
  const [reservations, setReservations] = useSharedList(SHARED_HOTEL_KEYS.reservations, defaultHotelReservations);
  const [tasks, setTasks] = useSharedList(SHARED_HOTEL_KEYS.housekeepingTasks, defaultHousekeepingTasks);
  const [cleaningRemarks, setCleaningRemarks] = useState('');
  const [logRoomNumber, setLogRoomNumber] = useState('104');
  const [logStatus, setLogStatus] = useState('Clean');
  const [searchQuery, setSearchQuery] = useState('');
  const [notice, setNotice] = useState('');
  const [selectedRoomNumber, setSelectedRoomNumber] = useState('');
  const [cleaningOrigin, setCleaningOrigin] = useState('Dashboard');
  const rooms = useMemo(() => sharedRooms.map((room) => toHousekeepingRoom(room, reservations)), [sharedRooms, reservations]);
  const dirtyRooms = rooms.filter((room) => ['Dirty', 'Pending'].includes(room.status)).length;
  const availableRooms = rooms.filter((room) => room.status === 'Clean' && room.category === 'Available').length;
  const occupiedRooms = rooms.filter((room) => room.category === 'Stay-over').length;
  const completedTasks = tasks.filter((task) => task.status === 'Completed').length;
  const dashboardRooms = rooms.filter((room) => ['Dirty', 'Pending', 'Cleaning'].includes(room.status)
    && room.category !== 'Stay-over'
    && [room.number, room.type, room.status, room.assignedTo]
    .some((value) => value.toLowerCase().includes(searchQuery.trim().toLowerCase())));
  const selectedRoom = rooms.find((room) => room.number === selectedRoomNumber);
  const activity = useMemo(() => tasks.slice(0, 4).map((task) => ({
    room: `Room ${task.room} - ${task.type}`,
    logId: task.id.replace('#TSK-', 'HK-'),
    time: task.ended,
    status: task.status,
  })), [tasks]);

  async function refreshFromDatabase(showNotice = true) {
    try {
      const result = await api('/api/data');
      const data = result.data || {};
      if (Array.isArray(data[SHARED_HOTEL_KEYS.rooms])) setSharedRooms(data[SHARED_HOTEL_KEYS.rooms]);
      if (Array.isArray(data[SHARED_HOTEL_KEYS.reservations])) setReservations(data[SHARED_HOTEL_KEYS.reservations]);
      if (Array.isArray(data[SHARED_HOTEL_KEYS.housekeepingTasks])) setTasks(data[SHARED_HOTEL_KEYS.housekeepingTasks]);
      if (showNotice) setNotice('Room status refreshed from the database.');
    } catch (error) {
      if (showNotice) setNotice(`Unable to refresh room status: ${error.message}`);
    }
  }

  useEffect(() => {
    const refreshWhenVisible = () => {
      if (document.visibilityState === 'visible') refreshFromDatabase(false);
    };
    const interval = window.setInterval(refreshWhenVisible, 10000);
    window.addEventListener('focus', refreshWhenVisible);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', refreshWhenVisible);
    };
  }, []);

  function openCleaningTask(roomNumber, origin) {
    setSelectedRoomNumber(roomNumber);
    setCleaningOrigin(origin);
    setNotice('');
    setActiveNav('Clean Room');
  }

  function persistCleaningTask({ roomNumber, taskType, status, remarks }) {
    const taskStatus = status === 'Clean' ? 'Completed' : status === 'Maintenance' ? 'Pending' : 'In Progress';
    const timestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const taskDate = getLocalDate();
    const savedRoom = sharedRooms.find((room) => String(room.number) === String(roomNumber));
    const hasInHouseGuest = reservations.some((reservation) => (
      String(reservation.room) === String(roomNumber) && reservation.status === 'In-House'
    ));
    const canUpdateStatus = savedRoom && (
      ['Dirty', 'Pending', 'Cleaning'].includes(savedRoom.status)
      || (savedRoom.status === 'Maintenance' && ['Clean', 'Maintenance'].includes(status))
      || (savedRoom.status === 'Available' && status === 'Maintenance')
    );
    if (!savedRoom || ['Occupied', 'Reserved'].includes(savedRoom.status) || hasInHouseGuest || !canUpdateStatus) {
      setNotice(`Room ${roomNumber} cannot be updated while it is ${savedRoom?.status?.toLowerCase() || 'not in the inventory'}.`);
      return false;
    }

    const roomStatus = status === 'Clean' ? 'Available' : status;
    setSharedRooms((currentRooms) => currentRooms.map((room) => String(room.number) === String(roomNumber)
      ? { ...room, status: roomStatus, label: roomStatus.toUpperCase() }
      : room));
    setTasks((currentTasks) => {
      const existingTask = currentTasks.find((task) => String(task.room) === String(roomNumber) && task.status !== 'Completed');
      if (existingTask) {
        return [
          { ...existingTask, type: taskType, status: taskStatus, ended: `${status === 'Clean' ? 'Completed' : 'Updated'}: ${timestamp}`, remarks, taskDate },
          ...currentTasks.filter((task) => task.id !== existingTask.id),
        ];
      }
      return [{ id: `#TSK-${Date.now()}`, room: String(roomNumber), assigned: 'Irene Cebuano', type: taskType, status: taskStatus, started: `Started: ${timestamp}`, ended: `${status === 'Clean' ? 'Completed' : 'Updated'}: ${timestamp}`, remarks, taskDate }, ...currentTasks];
    });
    setNotice(`Room ${roomNumber} updated to ${status === 'Clean' ? 'Clean & Ready' : status}.`);
    return true;
  }

  function saveCleaningTask(taskDetails) {
    if (persistCleaningTask(taskDetails)) {
      setCleaningRemarks('');
      setActiveNav(cleaningOrigin);
    }
  }

  function updateTask(taskId, status) {
    const task = tasks.find((item) => item.id === taskId);
    if (status === 'Completed' && task) {
      persistCleaningTask({ roomNumber: task.room, taskType: task.type, status: 'Clean', remarks: task.remarks || '' });
    } else if (status === 'In Progress' && task) {
      persistCleaningTask({ roomNumber: task.room, taskType: task.type, status: 'Cleaning', remarks: task.remarks || '' });
    } else {
      setTasks((currentTasks) => currentTasks.map((item) => item.id === taskId ? { ...item, status } : item));
      setNotice(`${taskId} marked ${status.toLowerCase()}.`);
    }
  }

  function recordTask(event) {
    event.preventDefault();
    const room = rooms.find((item) => item.number === logRoomNumber);
    if (room) {
      persistCleaningTask({ roomNumber: room.number, taskType: room.task === 'Available' ? 'Deep Clean' : room.task, status: logStatus, remarks: cleaningRemarks });
    }
    setCleaningRemarks('');
  }

  return (
    <div className="housekeeping-shell">
      <HousekeepingSidebar
        activeNav={activeNav === 'Export Log' ? 'Tasks Log' : activeNav}
        onNavChange={setActiveNav}
        onLogout={onLogout}
        profile={profile}
      />
      <div className="admin-main">
        <header className="topbar">
          <div><p className="topbar-kicker">HOUSEKEEPING PANEL</p><h1>{activeNav === 'Dashboard' ? 'Housekeeping Dashboard' : activeNav}</h1></div>
          <div className="topbar-actions">{['Dashboard', 'Room Status', 'Tasks Log'].includes(activeNav) && (
            <label className="search-box" htmlFor={activeNav === 'Tasks Log' ? 'housekeeping-tasks-search' : 'housekeeping-search'}>
              <span aria-hidden="true">⌕</span>
              <input
                id={activeNav === 'Tasks Log' ? 'housekeeping-tasks-search' : 'housekeeping-search'}
                type="search"
                placeholder={activeNav === 'Tasks Log' ? 'Search housekeeping tasks...' : 'Search rooms or tasks...'}
                aria-label={activeNav === 'Tasks Log' ? 'Search housekeeping tasks' : 'Search tasks'}
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
              />
            </label>
          )}<button className="icon-button" type="button" aria-label="Notifications">◌<span /></button><button className="top-avatar" type="button" onClick={() => setIsAccountSettingsOpen(true)} aria-label="Open account settings" aria-haspopup="dialog" aria-expanded={isAccountSettingsOpen}><ProfileIcon /></button></div>
        </header>

        {activeNav === 'Clean Room' && selectedRoom ? <CleaningTask room={selectedRoom} onCancel={() => setActiveNav(cleaningOrigin)} onSave={saveCleaningTask} /> : activeNav === 'Room Status' ? <RoomStatus rooms={rooms} searchQuery={searchQuery} onCleanRoom={(roomNumber) => openCleaningTask(roomNumber, 'Room Status')} /> : activeNav === 'Tasks Log' ? <TaskLog tasks={tasks} rooms={rooms} searchQuery={searchQuery} onUpdateTask={updateTask} onExportLog={() => setActiveNav('Export Log')} /> : activeNav === 'Export Log' ? <ExportLog rooms={rooms} tasks={tasks} onBack={() => setActiveNav('Tasks Log')} /> : activeNav === 'Efficiency Reports' ? <EfficiencyReports tasks={tasks} /> : activeNav === 'Reports' ? <PeriodicReports role="Housekeeping" rooms={rooms} reservations={reservations} housekeepingTasks={tasks} /> : <main className="dashboard-content housekeeping-content">
          <div className="housekeeping-content-heading"><p>Monitoring and updating room cleanliness status.</p><button type="button" onClick={() => refreshFromDatabase()}>↻ Refresh Status</button></div>
          <section className="housekeeping-metrics" aria-label="Housekeeping status">
            <article><span className="housekeeping-metric-icon violet">⚒</span><div><small>Dirty Rooms</small><strong>{dirtyRooms}</strong><span className="attention">● Need cleaning now</span></div></article>
            <article><span className="housekeeping-metric-icon green">◉</span><div><small>Available Rooms</small><strong>{availableRooms}</strong><span className="ready">● Ready for guests</span></div></article>
            <article><span className="housekeeping-metric-icon lavender">♟</span><div><small>Occupied Rooms</small><strong>{occupiedRooms}</strong><span className="occupied">● Currently in use</span></div></article>
            <article className="completed-metric"><span className="housekeeping-metric-icon blue">✓</span><div><small>Tasks Completed</small><strong>{completedTasks}</strong><span>Across all listed tasks</span></div></article>
          </section>

          <section className="housekeeping-room-panel">
            <div className="housekeeping-room-heading"><div><span>1</span><h2>View Rooms Status <b>=</b> <em>Dirty</em></h2></div><small>● {dirtyRooms} rooms need cleaning</small></div>
            <div className="housekeeping-room-grid">
              {dashboardRooms.map((room) => {
                const canClean = ['Dirty', 'Pending', 'Cleaning'].includes(room.status) && room.category !== 'Stay-over';
                return <article className="housekeeping-room-card" key={room.number}><div className="housekeeping-room-meta"><small>Room Number</small><span className={room.status.toLowerCase()}>{room.status}</span></div><strong>{room.number}</strong><p>▰ {room.type}</p><small>{room.checkout ? `Checkout at ${room.checkout} Today` : room.category}</small><button type="button" disabled={!canClean} onClick={() => openCleaningTask(room.number, 'Dashboard')}>{canClean ? '✓ Clean Room' : room.status === 'Clean' ? '✓ Ready' : room.category}</button></article>;
              })}
              {dashboardRooms.length === 0 && <p className="room-status-empty">No rooms currently need cleaning.</p>}
            </div>
          </section>

          <section className="housekeeping-lower-grid">
            <article className="housekeeping-log-panel"><div className="housekeeping-panel-title"><span className="log-icon" aria-hidden="true">▤</span><div><h2>Update Housekeeping Log</h2><p>(Record Cleaning Details)</p></div></div>
              <form onSubmit={recordTask}><div className="housekeeping-log-fields"><label>Room Number<select value={logRoomNumber} onChange={(event) => setLogRoomNumber(event.target.value)}>{rooms.map((room) => <option key={room.number} value={room.number}>Room {room.number}</option>)}</select></label><label>Completion Status<select value={logStatus} onChange={(event) => setLogStatus(event.target.value)}><option value="Clean">Completed / Ready</option><option value="Cleaning">In Progress</option><option value="Maintenance">Needs Maintenance</option></select></label></div><label className="housekeeping-remarks">Cleaning Remarks<textarea value={cleaningRemarks} onChange={(event) => setCleaningRemarks(event.target.value)} placeholder="Room 104 thoroughly sanitized, minibar restocked, linens changed. No damage found." rows="3" /></label><div className="housekeeping-log-submit-row"><button type="submit">▣ Record Task Details</button></div></form>
            </article>

            <article className="housekeeping-activity-panel"><div className="housekeeping-panel-title"><span className="activity-icon" aria-hidden="true">♟</span><div><h2>Recent Activity</h2></div></div><div className="housekeeping-activity-list">{activity.map((entry) => <div className="housekeeping-activity-item" key={entry.logId}><div><small>Recent Activity</small><strong>{entry.room}</strong><span>Log ID: {entry.logId}</span></div><div><b>{entry.status}</b><small>{entry.time}</small></div></div>)}</div></article>
          </section>
        </main>}
        <NotificationModal type={/cannot|not in the inventory/i.test(notice) ? 'error' : 'success'} message={notice} onClose={() => setNotice('')} />
        {isAccountSettingsOpen && <AccountSettings profile={profile} readOnly onCancel={() => setIsAccountSettingsOpen(false)} />}
      </div>
    </div>
  );
}

export default HousekeepingDashboard;
