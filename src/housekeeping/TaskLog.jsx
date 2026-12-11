import React, { useMemo, useState } from 'react';
import './TaskLog.css';
import NotificationModal from '../shared/NotificationModal';

const taskTabs = ['All Tasks', 'Pending', 'In Progress', 'Completed'];

function TaskLog({ tasks, rooms, searchQuery, onUpdateTask, onExportLog }) {
  const [activeTab, setActiveTab] = useState('All Tasks');
  const [floor, setFloor] = useState('All Floors');
  const [notice, setNotice] = useState('');

  const visibleTasks = useMemo(() => tasks.filter((task) => {
    const room = rooms.find((entry) => entry.number === task.room);
    const matchesTab = activeTab === 'All Tasks'
      || (activeTab === 'In Progress' ? task.status === 'In Progress' || task.status === 'Cleaning' : task.status === activeTab);
    const search = searchQuery.trim().toLowerCase();
    const matchesSearch = [task.id, task.room, task.assigned, task.type, task.status]
      .some((value) => value.toLowerCase().includes(search));
    return matchesTab && (floor === 'All Floors' || room?.floor === floor) && matchesSearch;
  }), [activeTab, floor, rooms, searchQuery, tasks]);

  function updateTask(taskId, status) {
    onUpdateTask(taskId, status);
    setNotice(`${taskId} marked ${status.toLowerCase()}.`);
  }

  return (
    <main className="dashboard-content task-log-page">
      <div className="task-log-toolbar">
        <div><p>Manage and track daily room service activities.</p></div>
        <div><label className="task-log-filter"><span aria-hidden="true">▽</span><select aria-label="Filter tasks by floor" value={floor} onChange={(event) => setFloor(event.target.value)}><option>All Floors</option>{[...new Set(rooms.map((room) => room.floor))].map((roomFloor) => <option key={roomFloor}>{roomFloor}</option>)}</select></label><button type="button" className="task-log-export" aria-label="Download housekeeping task log" onClick={onExportLog}><span aria-hidden="true">⇩</span> Export Log</button></div>
      </div>

      <nav className="task-log-tabs" aria-label="Task status filters">{taskTabs.map((tab) => <button className={activeTab === tab ? 'active' : ''} type="button" key={tab} onClick={() => setActiveTab(tab)}>{tab}</button>)}</nav>

      <section className="task-log-table-panel" aria-label="Housekeeping task log">
        <div className="task-log-table-scroll"><table className="task-log-table"><thead><tr><th>Task ID</th><th>Room Number</th><th>Assigned Staff</th><th>Task Type</th><th>Status</th><th>Timeline</th><th>Actions</th></tr></thead><tbody>
          {visibleTasks.map((task) => <tr key={task.id}><td><strong>{task.id}</strong></td><td><strong className="task-room-number">{task.room}</strong></td><td><div className="task-assignee"><span>{task.assigned.split(' ').map((part) => part[0]).join('').slice(0, 1)}</span><strong>{task.assigned}</strong></div></td><td>{task.type}</td><td><span className={`task-status ${task.status.toLowerCase().replace(' ', '-')}`}>{task.status}</span></td><td><span className="task-timeline">{task.started}<small>{task.ended}</small></span></td><td><div className="task-actions"><button type="button" aria-label={`Mark ${task.id} in progress`} disabled={task.status === 'Completed' || task.status === 'In Progress'} onClick={() => updateTask(task.id, 'In Progress')}>▶</button><button type="button" aria-label={`Mark ${task.id} complete`} disabled={task.status === 'Completed'} onClick={() => updateTask(task.id, 'Completed')}>✓</button></div></td></tr>)}
          {visibleTasks.length === 0 && <tr><td colSpan="7" className="task-log-empty">No tasks in this status.</td></tr>}
        </tbody></table></div>
        <footer className="task-log-pagination"><span>Showing {visibleTasks.length} of {tasks.length} tasks</span></footer>
      </section>
      <NotificationModal message={notice} onClose={() => setNotice('')} />
    </main>
  );
}

export default TaskLog;

