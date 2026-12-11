import React, { useMemo, useState } from 'react';
import './RevenueAnalytics.css';
import { getPaidTransactions } from './reportData';

const chartColors = ['indigo', 'blue', 'sky', 'light-blue', 'pale-blue'];

function dateKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function parseDateKey(value) {
  return new Date(`${value}T00:00:00`);
}

function formatCurrency(value) {
  return new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
    maximumFractionDigits: 2,
  }).format(value || 0);
}

function getStayNights(reservation) {
  if (!reservation?.arrival || !reservation?.departure || reservation.departure <= reservation.arrival) return 0;
  return Math.ceil((parseDateKey(reservation.departure) - parseDateKey(reservation.arrival)) / 86400000);
}

function RevenueAnalytics({ rooms = [], reservations = [], bills = [] }) {
  const now = new Date();
  const [startDate, setStartDate] = useState(dateKey(new Date(now.getFullYear(), now.getMonth(), 1)));
  const [endDate, setEndDate] = useState(dateKey(now));
  const [roomType, setRoomType] = useState('All Room Types');
  const [refreshed, setRefreshed] = useState(false);
  const [showBreakdown, setShowBreakdown] = useState(false);

  const roomTypes = useMemo(
    () => [...new Set([...rooms.map((room) => room.type), ...reservations.map((reservation) => reservation.type)].filter(Boolean))].sort(),
    [rooms, reservations],
  );
  const transactions = useMemo(() => getPaidTransactions(reservations, bills).filter((payment) => {
    if (!payment.paidAt) return false;
    const paidDate = dateKey(new Date(payment.paidAt));
    return paidDate >= startDate && paidDate <= endDate
      && (roomType === 'All Room Types' || payment.type === roomType);
  }), [bills, endDate, reservations, roomType, startDate]);
  const revenue = transactions.reduce((total, payment) => total + payment.amount, 0);
  const reservationMap = new Map(reservations.map((reservation) => [reservation.id, reservation]));
  const paidReservationIds = [...new Set(transactions.map((payment) => payment.reservationId))];
  const paidNights = paidReservationIds.reduce((total, id) => total + getStayNights(reservationMap.get(id)), 0);
  const adr = paidNights ? revenue / paidNights : 0;
  const periodDays = Math.max(1, Math.ceil((parseDateKey(endDate) - parseDateKey(startDate)) / 86400000) + 1);
  const revpar = rooms.length && periodDays ? revenue / (rooms.length * periodDays) : 0;
  const typeRevenue = roomTypes.map((name, index) => ({
    name,
    amount: transactions.filter((payment) => payment.type === name).reduce((total, payment) => total + payment.amount, 0),
    color: chartColors[index % chartColors.length],
  })).filter((item) => item.amount > 0).sort((first, second) => second.amount - first.amount).slice(0, 5);
  const maxRoomRevenue = Math.max(...typeRevenue.map((item) => item.amount), 1);
  const paymentMethods = [...transactions.reduce((counts, payment) => {
    counts.set(payment.paymentMethod, (counts.get(payment.paymentMethod) || 0) + payment.amount);
    return counts;
  }, new Map())].map(([label, amount], index) => ({
    label,
    amount,
    percent: revenue ? Math.round((amount / revenue) * 100) : 0,
    color: chartColors[index % chartColors.length],
  })).sort((first, second) => second.amount - first.amount).slice(0, 4);

  const chartBuckets = Array.from({ length: 16 }, (_, index) => {
    const bucketStart = new Date(parseDateKey(startDate));
    bucketStart.setDate(bucketStart.getDate() + Math.floor((index * periodDays) / 16));
    const nextBucketStart = new Date(parseDateKey(startDate));
    nextBucketStart.setDate(nextBucketStart.getDate() + Math.floor(((index + 1) * periodDays) / 16));
    const from = dateKey(bucketStart);
    const to = index === 15 ? endDate : dateKey(nextBucketStart);
    const amount = transactions
      .filter((payment) => {
        const paidDate = dateKey(new Date(payment.paidAt));
        return paidDate >= from && (index === 15 ? paidDate <= to : paidDate < to);
      })
      .reduce((total, payment) => total + payment.amount, 0);
    return { x: 62 + (858 * index) / 15, y: amount };
  });
  const maxDailyRevenue = Math.max(...chartBuckets.map((bucket) => bucket.y), 1);
  const chartPoints = chartBuckets.map((bucket) => `${bucket.x},${251 - (bucket.y / maxDailyRevenue) * 205}`);
  const chartPath = chartPoints.map((point, index) => `${index ? 'L' : 'M'}${point}`).join('');
  const chartFill = `${chartPath}L920,272L62,272Z`;
  const bookingRows = paidReservationIds.map((id) => {
    const reservation = reservationMap.get(id);
    if (!reservation) return null;
    const paymentTotal = transactions.filter((payment) => payment.reservationId === id)
      .reduce((total, payment) => total + payment.amount, 0);
    const invoicePaid = bills.some((bill) => bill.id === id && bill.status === 'Paid');
    return {
      id,
      guest: reservation.guest,
      type: reservation.type || '',
      nights: getStayNights(reservation),
      amount: paymentTotal,
      status: invoicePaid ? 'Completed' : 'Deposit only',
    };
  }).filter(Boolean).sort((first, second) => second.amount - first.amount).slice(0, 8);

  function exportData() {
    const rows = [
      ['Date Paid', 'Guest', 'Room', 'Room Type', 'Transaction', 'Payment Method', 'Amount (PHP)'],
      ...transactions.map((payment) => [
        payment.paidAt,
        payment.guest,
        payment.room,
        payment.type,
        payment.transactionType,
        payment.paymentMethod,
        payment.amount,
      ]),
    ];
    const csv = rows.map((row) => row.map((value) => `"${String(value ?? '').replace(/"/g, '""')}"`).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'revenue-analytics.csv';
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <main className="dashboard-content analytics-page">
      <div className="analytics-content">
        <div className="analytics-toolbar">
          <label className="analytics-date-filter"><span>From</span><input aria-label="Revenue date range" type="date" value={startDate} max={endDate} onChange={(event) => setStartDate(event.target.value)} /></label>
          <label className="analytics-date-filter"><span>To</span><input aria-label="Revenue end date range" type="date" min={startDate} value={endDate} onChange={(event) => setEndDate(event.target.value)} /></label>
          <label className="analytics-room-filter"><select aria-label="Filter revenue by room type" value={roomType} onChange={(event) => setRoomType(event.target.value)}><option>All Room Types</option>{roomTypes.map((type) => <option key={type}>{type}</option>)}</select></label>
          <div className="analytics-toolbar-actions"><button className="analytics-export-button" type="button" onClick={exportData}><span aria-hidden="true">⇩</span> Export Data</button><button className="analytics-refresh-button" type="button" onClick={() => setRefreshed(true)}><span aria-hidden="true">↻</span> {refreshed ? 'Report Updated' : 'Refresh Report'}</button></div>
        </div>

        <section className="analytics-kpi-grid" aria-label="Revenue metrics">
          <article className="analytics-kpi-card"><span className="analytics-kpi-icon blue">▣</span><div><small>Recorded Payments</small><strong>{formatCurrency(revenue)}</strong><span>{transactions.length} transactions in selected period</span></div></article>
          <article className="analytics-kpi-card"><span className="analytics-kpi-icon green">◆</span><div><small>Average Daily Rate (ADR)</small><strong>{formatCurrency(adr)}</strong><span>{paidNights} paid stay nights</span></div></article>
          <article className="analytics-kpi-card"><span className="analytics-kpi-icon purple">●</span><div><small>Revenue per Available Room</small><strong>{formatCurrency(revpar)}</strong><span>{rooms.length} rooms · {periodDays} days</span></div></article>
        </section>

        <section className="analytics-panel revenue-time-panel">
          <div className="analytics-panel-heading"><div><h2>Revenue over Time</h2><p>Recorded payments from {startDate} to {endDate}</p></div><div className="analytics-chart-legend"><span><i className="current-month" />Recorded payments</span></div></div>
          <svg className="revenue-time-chart" viewBox="0 0 940 310" role="img" aria-label="Revenue over time for selected period">
            <g className="analytics-grid-lines"><path d="M62 35H920M62 89H920M62 143H920M62 197H920M62 251H920" /><text x="6" y="39">{formatCurrency(maxDailyRevenue)}</text><text x="6" y="147">{formatCurrency(maxDailyRevenue / 2)}</text><text x="36" y="294">₱0</text></g>
            <path className="revenue-current-fill" d={chartFill} />
            <path className="revenue-current-month" d={chartPath} />
            <g className="revenue-current-points">{chartBuckets.map((bucket, index) => <circle key={index} cx={bucket.x} cy={251 - (bucket.y / maxDailyRevenue) * 205} r="3.5" />)}</g>
            <g className="analytics-day-labels"><text x="62" y="296">{startDate}</text><text x="746" y="296">{endDate}</text></g>
          </svg>
        </section>

        <section className="analytics-lower-grid">
          <article className="analytics-panel room-revenue-panel">
            <div className="analytics-panel-heading"><h2>Revenue by Room Type</h2><span>{typeRevenue.length} room types</span></div>
            <div className="room-revenue-chart" role="img" aria-label="Revenue by room type bar chart">
              <div className="room-chart-y-axis"><span>{formatCurrency(maxRoomRevenue)}</span><span>{formatCurrency(maxRoomRevenue / 2)}</span><span>₱0</span></div>
              <div className="room-chart-bars">{typeRevenue.map((item) => <div className="room-chart-column" key={item.name}><div className={`room-chart-bar ${item.color}`} style={{ height: `${(item.amount / maxRoomRevenue) * 100}%` }} /><span>{item.name}</span></div>)}{!typeRevenue.length && <p>No room revenue has been recorded for this period.</p>}</div>
            </div>
          </article>

          <article className="analytics-panel revenue-distribution-panel">
            <div className="analytics-panel-heading"><h2>Payment Distribution</h2><span className="top-services-label">By method</span></div>
            <div className="revenue-stream-list">{paymentMethods.map((method) => <div className="revenue-stream" key={method.label}><div><strong>{method.label}</strong><span>{method.percent}% · {formatCurrency(method.amount)}</span></div><div className="revenue-stream-track"><i className={method.color} style={{ width: `${method.percent}%` }} /></div></div>)}{!paymentMethods.length && <p>No payment records in this period.</p>}</div>
            <button className="view-breakdown-button" type="button" onClick={() => setShowBreakdown(!showBreakdown)}>{showBreakdown ? 'Hide Payment Breakdown' : 'View Payment Breakdown'}</button>
            {showBreakdown && <p className="revenue-breakdown-note">{transactions.length} payments totaling {formatCurrency(revenue)} are included in this report.</p>}
          </article>
        </section>

        <section className="analytics-panel high-value-bookings-panel">
          <div className="analytics-panel-heading"><div><h2>Recent High-Value Bookings</h2><p>Reservations with recorded payments in the selected period</p></div><span>{bookingRows.length} bookings</span></div>
          <div className="analytics-bookings-table-wrap"><table className="analytics-bookings-table"><thead><tr><th>Guest Name</th><th>Room Type</th><th>Stay Duration</th><th>Revenue</th><th>Status</th></tr></thead><tbody>{bookingRows.map((booking) => <tr key={booking.id}><td><strong>{booking.guest}</strong></td><td>{booking.type}</td><td>{booking.nights} Nights</td><td><strong>{formatCurrency(booking.amount)}</strong></td><td><span className={`booking-status ${booking.status.toLowerCase().replaceAll(' ', '-')}`}>{booking.status}</span></td></tr>)}{!bookingRows.length && <tr><td colSpan="5">No reservations have recorded payments in this period.</td></tr>}</tbody></table></div>
        </section>
      </div>
    </main>
  );
}

export default RevenueAnalytics;
