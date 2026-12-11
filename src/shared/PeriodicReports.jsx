import React, { useMemo, useState } from 'react';
import { buildReportData, getPaidTransactions } from '../admin/reportData';
import './PeriodicReports.css';
import NotificationModal from './NotificationModal';

const periods = [
  { title: 'Daily Report', description: 'Today\'s reservations, payments, room availability, and operations.', tone: 'blue' },
  { title: 'Weekly Report', description: 'The last seven days of bookings, revenue, inventory, and activity.', tone: 'green' },
  { title: 'Monthly Report', description: 'This month\'s consolidated performance and operations summary.', tone: 'purple' },
];

function PeriodicReports({ role, rooms = [], reservations = [], bills = [], housekeepingTasks = [] }) {
  const [history, setHistory] = useState([]);
  const [notification, setNotification] = useState('');
  const reportData = useMemo(() => ({ rooms, users: [], roomTypes: [], reservations, bills, housekeepingTasks }), [bills, housekeepingTasks, reservations, rooms]);
  const analytics = useMemo(() => {
    const today = new Date();
    const days = Array.from({ length: 7 }, (_, index) => {
      const date = new Date(today);
      date.setDate(today.getDate() - (6 - index));
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
      return { key, label: date.toLocaleDateString(undefined, { weekday: 'short' }), revenue: 0, reservations: 0 };
    });
    const dayMap = new Map(days.map((day) => [day.key, day]));
    getPaidTransactions(reservations, bills).forEach((payment) => {
      const day = dayMap.get(String(payment.paidAt || '').slice(0, 10));
      if (day) day.revenue += Number(payment.amount) || 0;
    });
    reservations.forEach((reservation) => {
      const day = dayMap.get(String(reservation.createdAt || reservation.arrival || '').slice(0, 10));
      if (day) day.reservations += 1;
    });
    const maxRevenue = Math.max(...days.map((day) => day.revenue), 1);
    const points = days.map((day, index) => `${24 + index * 52},${124 - (day.revenue / maxRevenue) * 94}`).join(' ');
    return {
      days,
      points,
      areaPoints: `20,124 ${points} 336,124`,
      revenue: days.reduce((sum, day) => sum + day.revenue, 0),
      occupied: rooms.filter((room) => room.status === 'Occupied').length,
      completedTasks: housekeepingTasks.filter((task) => task.status === 'Completed').length,
    };
  }, [bills, housekeepingTasks, reservations, rooms]);

  function generateReport(title) {
    const generatedAt = new Date().toLocaleString();
    const data = buildReportData(title, reportData);
    const report = { role, title, generatedAt, data };
    const url = URL.createObjectURL(new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `${role.toLowerCase()}-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.json`;
    link.click();
    URL.revokeObjectURL(url);
    setHistory((current) => [{ title, generatedAt }, ...current]);
    setNotification(`${title} generated successfully and downloaded.`);
  }

  return (
    <main className="periodic-reports-page">
      <div className="periodic-reports-content">
        <header className="periodic-reports-heading">
          <div><p>{role.toUpperCase()} REPORTS</p><h2>Daily, Weekly &amp; Monthly Reports</h2><span>Download operational reports using the latest saved hotel records.</span></div>
          <button type="button" onClick={() => window.print()}>Print report</button>
        </header>
        <section className="periodic-report-cards" aria-label={`${role} periodic reports`}>
          {periods.map((period) => (
            <article className="periodic-report-card" key={period.title}>
              <span className={`periodic-report-icon ${period.tone}`} aria-hidden="true">▦</span>
              <h3>{period.title}</h3>
              <p>{period.description}</p>
              <button type="button" aria-label={`Generate ${period.title}`} onClick={() => generateReport(period.title)}>⇩ Generate Report</button>
            </article>
          ))}
        </section>
        <section className="periodic-report-summary" aria-label="Report data summary">
          <div><strong>{reservations.length}</strong><span>Reservations</span></div>
          <div><strong>{bills.filter((bill) => bill.status === 'Paid').length}</strong><span>Paid invoices</span></div>
          <div><strong>{rooms.length}</strong><span>Rooms tracked</span></div>
          <div><strong>{housekeepingTasks.length}</strong><span>Housekeeping tasks</span></div>
        </section>
        <section className="periodic-report-analytics" aria-label="Report analytics">
          <div className="periodic-analytics-heading"><div><span>LIVE OPERATIONS ANALYTICS</span><h3>Seven-day performance</h3><p>Revenue, reservations, occupancy, and housekeeping activity.</p></div><strong>₱{analytics.revenue.toLocaleString('en-PH', { maximumFractionDigits: 0 })}</strong></div>
          <div className="periodic-analytics-grid">
            <div className="periodic-analytics-chart"><div className="periodic-chart-label"><strong>Revenue trend</strong><span>Last 7 days</span></div><svg viewBox="0 0 360 145" role="img" aria-label="Seven-day revenue trend"><line x1="20" y1="30" x2="350" y2="30" /><line x1="20" y1="75" x2="350" y2="75" /><line x1="20" y1="120" x2="350" y2="120" /><polygon points={analytics.areaPoints} /><polyline points={analytics.points} />{analytics.days.map((day, index) => <circle key={day.key} cx={24 + index * 52} cy={124 - (day.revenue / Math.max(...analytics.days.map((item) => item.revenue), 1)) * 94} r="3" />)}</svg><div className="periodic-chart-days">{analytics.days.map((day) => <span key={day.key}>{day.label}</span>)}</div></div>
            <div className="periodic-analytics-kpis"><article><span>Occupied rooms</span><strong>{analytics.occupied}</strong><small>of {rooms.length} rooms</small></article><article><span>Completed tasks</span><strong>{analytics.completedTasks}</strong><small>Housekeeping output</small></article><article><span>Reservations</span><strong>{analytics.days.reduce((sum, day) => sum + day.reservations, 0)}</strong><small>Last 7 days</small></article></div>
          </div>
        </section>
        <footer className="periodic-report-history" role="status">
          {history.length ? `Last generated: ${history[0].title} · ${history[0].generatedAt}` : 'No periodic report generated yet.'}
        </footer>
      </div>
      <NotificationModal message={notification} onClose={() => setNotification('')} />
    </main>
  );
}

export default PeriodicReports;
