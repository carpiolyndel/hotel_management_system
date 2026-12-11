import React, { useMemo, useState } from 'react';
import './ExportLog.css';
import NotificationModal from '../shared/NotificationModal';

const reportTypes = [
  { id: 'efficiency', title: 'Efficiency Report', description: 'Cleaning times & turnaround metrics', icon: '↗' },
  { id: 'room-status', title: 'Room Status Summary', description: 'Current snapshot of all room states', icon: '▤' },
  { id: 'staff-performance', title: 'Staff Performance', description: 'Tasks completed per staff member', icon: '♟' },
];

function ExportLog({ rooms, tasks, onBack }) {
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(today);
  const [reportType, setReportType] = useState('efficiency');
  const [fileFormat, setFileFormat] = useState('PDF Document');
  const [notice, setNotice] = useState('');
  const selectedReport = reportTypes.find((report) => report.id === reportType);
  const isSnapshotDateInRange = startDate <= today && endDate >= today;
  const reportData = useMemo(() => {
    const filteredTasks = tasks.filter((task) => {
      const taskDate = task.taskDate || today;
      return taskDate >= startDate && taskDate <= endDate;
    });

    if (reportType === 'room-status') {
      return {
        headers: ['Room', 'Floor', 'Type', 'Status', 'Category', 'Assigned To', 'Current Task'],
        records: isSnapshotDateInRange ? rooms.map((room) => [
          room.number, room.floor, room.type, room.status, room.category, room.assignedTo, room.task,
        ]) : [],
      };
    }

    if (reportType === 'staff-performance') {
      const staff = filteredTasks.reduce((summary, task) => {
        const member = summary[task.assigned] || { completed: 0, total: 0 };
        member.total += 1;
        if (task.status === 'Completed') member.completed += 1;
        summary[task.assigned] = member;
        return summary;
      }, {});
      return {
        headers: ['Staff Member', 'Tasks Completed', 'Total Tasks'],
        records: Object.entries(staff).map(([name, totals]) => [name, totals.completed, totals.total]),
      };
    }

    return {
      headers: ['Task ID', 'Room', 'Task Type', 'Status', 'Assigned Staff', 'Task Date', 'Started', 'Updated', 'Remarks'],
      records: filteredTasks.map((task) => [
        task.id, task.room, task.type, task.status, task.assigned, task.taskDate || today,
        task.started, task.ended, task.remarks || '',
      ]),
    };
  }, [endDate, isSnapshotDateInRange, reportType, rooms, startDate, tasks, today]);
  const analytics = useMemo(() => {
    const filteredTasks = tasks.filter((task) => {
      const taskDate = task.taskDate || today;
      return taskDate >= startDate && taskDate <= endDate;
    });
    const completed = filteredTasks.filter((task) => task.status === 'Completed').length;
    const inProgress = filteredTasks.filter((task) => ['In Progress', 'Cleaning'].includes(task.status)).length;
    const pending = filteredTasks.filter((task) => task.status === 'Pending').length;
    return { completed, inProgress, pending, total: filteredTasks.length, ready: rooms.filter((room) => room.status === 'Available').length };
  }, [endDate, rooms, startDate, tasks, today]);

  function exportReport(event) {
    event.preventDefault();
    if (!selectedReport) {
      setNotice('Select a valid report type before exporting.');
      return;
    }
    if (startDate > endDate) {
      setNotice('The start date must be on or before the end date.');
      return;
    }
    if (reportType === 'room-status' && !isSnapshotDateInRange) {
      setNotice('Room status is a current snapshot. Select a date range that includes today to export it.');
      return;
    }

    if (fileFormat === 'PDF Document') {
      window.print();
      setNotice(`${selectedReport.title} is ready to print or save as PDF. Only the report will be printed.`);
      return;
    }

    const rows = [
      ['Report', selectedReport.title],
      ['Start Date', startDate],
      ['End Date', endDate],
      [],
      reportData.headers,
      ...reportData.records,
    ];
    const csv = rows.map((row) => row.map((cell) => `"${String(cell ?? '').replaceAll('"', '""')}"`).join(',')).join('\r\n');
    const excelBom = fileFormat === 'Excel-compatible CSV' ? '\uFEFF' : '';
    const blob = new Blob([excelBom, csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${selectedReport.id}-${startDate}-to-${endDate}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    setNotice(fileFormat === 'Excel-compatible CSV'
      ? `${selectedReport.title} downloaded as an Excel-compatible CSV file (${reportData.records.length} records).`
      : `${selectedReport.title} downloaded as CSV (${reportData.records.length} records).`);
  }

  return (
    <main className="dashboard-content export-log-page">
      <div className="export-log-toolbar"><p><span aria-hidden="true">●</span>Export housekeeping performance and status data.</p><button type="button" onClick={onBack}>← Back to Tasks Log</button></div>
      <div className="export-log-layout">
        <section className="export-config-panel">
          <div className="export-panel-heading"><span aria-hidden="true">◩</span><div><h2>Report Configuration</h2><p>Select parameters for your data export.</p></div></div>
          <form onSubmit={exportReport}>
            <fieldset className="export-fieldset"><legend>Select Date Range</legend><div className="export-date-grid"><label>Start Date<input type="date" value={startDate} max={endDate} onChange={(event) => setStartDate(event.target.value)} required /></label><label>End Date<input type="date" value={endDate} min={startDate} onChange={(event) => setEndDate(event.target.value)} required /></label></div></fieldset>
            <fieldset className="export-fieldset"><legend>Select Report Type</legend><div className="export-type-grid">{reportTypes.map((report) => <label className={`export-type-option ${reportType === report.id ? 'selected' : ''}`} key={report.id}><input type="radio" name="reportType" value={report.id} checked={reportType === report.id} onChange={() => setReportType(report.id)} /><span className="export-type-check">✓</span><span className="export-type-icon">{report.icon}</span><strong>{report.title}</strong><small>{report.description}</small></label>)}</div></fieldset>
            <fieldset className="export-fieldset"><legend>File Format</legend><div className="export-format-options">{['PDF Document', 'Excel-compatible CSV', 'CSV (Raw Data)'].map((format) => <label key={format}><input type="radio" name="fileFormat" value={format} checked={fileFormat === format} onChange={() => setFileFormat(format)} />{format}</label>)}</div></fieldset>
            <button className="export-download-button" type="submit"><span aria-hidden="true">⇩</span> Download Selected Report</button>
          </form>
        </section>

        <aside className="export-log-aside">
          <section className="export-activity-panel"><div className="export-aside-heading"><span aria-hidden="true">♟</span><h2>Recent Activity</h2></div><div className="export-activity-list">{tasks.slice(0, 4).map((task) => <article key={task.id}><div><small>Recent Activity</small><strong>Room {task.room} - {task.type}</strong><span>Log ID: {task.id}</span></div><div><b>{task.status}</b><small>{task.ended}</small></div></article>)}</div>{tasks.length === 0 && <p className="export-log-notice">No housekeeping activity has been recorded.</p>}</section>
          <section className="export-ready-panel"><span aria-hidden="true">▤</span><p>Ready to export {rooms.length} room records and {tasks.length} housekeeping tasks.</p><strong><i /> Systems operational</strong></section>
        </aside>
      </div>
      <section className="export-analytics-panel" aria-label="Housekeeping report analytics">
        <div className="export-analytics-heading"><div><span>REPORT ANALYTICS</span><h2>Operational performance</h2><p>Live task completion and room readiness for the selected period.</p></div><strong>{analytics.total} tasks</strong></div>
        <div className="export-analytics-content"><div className="export-task-bars"><div><span>Completed</span><b>{analytics.completed}</b><i><em style={{ width: `${analytics.total ? (analytics.completed / analytics.total) * 100 : 0}%` }} /></i></div><div><span>In progress</span><b>{analytics.inProgress}</b><i><em style={{ width: `${analytics.total ? (analytics.inProgress / analytics.total) * 100 : 0}%` }} /></i></div><div><span>Pending</span><b>{analytics.pending}</b><i><em style={{ width: `${analytics.total ? (analytics.pending / analytics.total) * 100 : 0}%` }} /></i></div></div><div className="export-analytics-kpis"><article><span>Completion rate</span><strong>{analytics.total ? Math.round((analytics.completed / analytics.total) * 100) : 0}%</strong></article><article><span>Rooms ready</span><strong>{analytics.ready}</strong></article></div></div>
      </section>
      <section className="export-printable" aria-hidden="true">
        <h1>{selectedReport?.title || 'Housekeeping Report'}</h1>
        <p>Date range: {startDate} to {endDate}</p>
        {reportType === 'room-status' && <p>Current room status snapshot as of {today}</p>}
        <table>
          <thead><tr>{reportData.headers.map((header) => <th key={header}>{header}</th>)}</tr></thead>
          <tbody>
            {reportData.records.map((record, index) => <tr key={`${record[0]}-${index}`}>{record.map((value, column) => <td key={`${column}-${value}`}>{value}</td>)}</tr>)}
            {reportData.records.length === 0 && <tr><td colSpan={reportData.headers.length}>No records in the selected date range.</td></tr>}
          </tbody>
        </table>
      </section>
      <NotificationModal type={/valid|must be|snapshot/i.test(notice) ? 'error' : 'success'} message={notice} onClose={() => setNotice('')} />
    </main>
  );
}

export default ExportLog;

