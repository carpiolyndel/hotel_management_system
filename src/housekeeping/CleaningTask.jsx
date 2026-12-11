import React, { useState } from 'react';

function CleaningTask({ room, onCancel, onSave }) {
  const [taskType, setTaskType] = useState(room?.task === 'Maintenance' ? 'Maintenance' : room?.task === 'Checkout' ? 'Quick Turn' : 'Deep Clean');
  const [status, setStatus] = useState('Clean');
  const [remarks, setRemarks] = useState('');

  function submitTask(event) {
    event.preventDefault();
    onSave({ roomNumber: room.number, taskType, status, remarks });
  }

  return (
    <main className="dashboard-content cleaning-task-page">
      <div className="cleaning-task-content">
        <form className="cleaning-task-form" onSubmit={submitTask}>
          <header className="cleaning-task-heading">
            <div><h2>Cleaning Task Details</h2><p>Record the cleaning work completed for this room.</p></div>
            <div><button type="button" className="cleaning-task-cancel" onClick={onCancel}>Cancel</button><button type="submit" className="cleaning-task-save">Save Task</button></div>
          </header>

          <section className="cleaning-task-room-summary" aria-label="Selected room">
            <span className="cleaning-task-room-icon" aria-hidden="true">⌂</span>
            <div><strong>Room {room.number}</strong><small>{room.type} · {room.floor}</small></div>
            <span className={`cleaning-task-old-status ${room.status.toLowerCase()}`}>{room.status}</span>
          </section>

          <div className="cleaning-task-fields">
            <label>Task Type<select value={taskType} onChange={(event) => setTaskType(event.target.value)}><option>Deep Clean</option><option>Quick Turn</option><option>Full Inspection</option><option>Maintenance</option></select></label>
            <label>Completion Status<select value={status} onChange={(event) => setStatus(event.target.value)}><option value="Clean">Clean &amp; Ready</option><option value="Cleaning">In Progress</option><option value="Maintenance">Needs Maintenance</option></select></label>
            <label className="cleaning-task-remarks">Cleaning Remarks<textarea value={remarks} onChange={(event) => setRemarks(event.target.value)} placeholder="Describe the cleaning completed, supplies restocked, or issues found..." rows="5" /></label>
          </div>

          <footer className="cleaning-task-footer"><span>Room status will update when this task is saved.</span><button type="submit">✓ Complete Task</button></footer>
        </form>
      </div>
    </main>
  );
}

export default CleaningTask;

