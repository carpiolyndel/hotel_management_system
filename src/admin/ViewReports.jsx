import React, { useEffect, useMemo, useState } from 'react';
import './ViewReports.css';
import { ADMIN_STORAGE_KEYS, readStoredList } from './adminData';
import { buildReportData, getPaidTransactions } from './reportData';

const reportCards = [
	{ title: 'Daily Report', description: 'Download today\'s reservations, payments, room availability, and operations summary.', icon: '◷', tone: 'blue', detail: 'Today' },
	{ title: 'Weekly Report', description: 'Download a seven-day overview of bookings, revenue, inventory, and housekeeping activity.', icon: '▥', tone: 'green', detail: 'Last 7 days' },
	{ title: 'Monthly Report', description: 'Download this month\'s consolidated performance and operations summary.', icon: '▦', tone: 'purple', detail: 'This month' },
	{ title: 'Occupancy Report', description: 'Download the current room inventory with each room status.', icon: '●', tone: 'blue', detail: 'Current snapshot' },
	{ title: 'Daily Sales', description: 'Download recorded reservation deposits and settled invoice payments.', icon: '↗', tone: 'green', detail: 'Payment records' },
	{ title: 'Guest List', description: 'Download guest contact and stay details from all reservations.', icon: '♟', tone: 'orange', detail: 'Reservation records' },
	{ title: 'Housekeeping Status', description: 'Download room inventory and current cleaning/readiness status.', icon: '⚒', tone: 'purple', detail: 'Current snapshot' },
	{ title: 'Monthly Summary', description: 'Download a JSON snapshot of users, rooms, and room types.', icon: '▣', tone: 'red', detail: 'JSON download' },
];

import { hotelStorage } from '../apiStorage';

function ViewReports({ rooms, users, roomTypes, reservations = [], bills = [], housekeepingTasks = [] }) {
	const [reportHistory, setReportHistory] = useState(() => readStoredList(ADMIN_STORAGE_KEYS.reportHistory, []));
	const [showHistory, setShowHistory] = useState(false);
	const [analyticsPeriod, setAnalyticsPeriod] = useState('daily');
	const analytics = useMemo(() => buildAnalytics(analyticsPeriod, rooms, reservations, bills), [analyticsPeriod, bills, reservations, rooms]);

	useEffect(() => {
		hotelStorage.setItem(ADMIN_STORAGE_KEYS.reportHistory, JSON.stringify(reportHistory));
	}, [reportHistory]);

	function generateReport(title) {
		const createdAt = new Date().toLocaleString();
		const data = buildReportData(title, { rooms, users, roomTypes, reservations, bills, housekeepingTasks });
		const paymentCount = getPaidTransactions(reservations, bills).length;
		const report = {
			title,
			generatedAt: createdAt,
			note: ['Daily Report', 'Weekly Report', 'Monthly Report', 'Daily Sales'].includes(title) && paymentCount === 0 ? 'No payments have been recorded for this period.' : undefined,
			data,
		};
		const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
		const downloadUrl = URL.createObjectURL(blob);
		const link = document.createElement('a');
		link.href = downloadUrl;
		link.download = `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.json`;
		link.click();
		URL.revokeObjectURL(downloadUrl);
		setReportHistory((history) => [{ title, generatedAt: createdAt }, ...history]);
	}

	return (
		<main className="dashboard-content reports-page">
			<div className="reports-content">
				<header className="reports-page-heading">
					<div><h2>Reports &amp; Insights</h2><p>Generate comprehensive reports to track performance, sales, and operations.</p></div>
					<button type="button" className="reports-print-button" onClick={() => window.print()}>Print A4 Analytics</button>
				</header>

				<section className="revenue-overview-panel" aria-label="Current room inventory summary">
					<div className="revenue-overview-heading">
						<div><h3>Current Room Inventory</h3><p>Live counts from the saved room inventory</p></div>
					</div>
					<div className="reports-revenue-chart" role="list" aria-label="Rooms by status">
						{['Available', 'Reserved', 'Occupied', 'Dirty', 'Cleaning', 'Maintenance'].map((status) => (
							<div role="listitem" key={status}><strong>{rooms.filter((room) => room.status.toLowerCase() === status.toLowerCase()).length}</strong><span>{status}</span></div>
						))}
						<div role="listitem"><strong>{rooms.length}</strong><span>Total Rooms</span></div>
					</div>
				</section>

				<section className="admin-report-analytics" aria-label="Daily and weekly report analytics">
					<div className="admin-report-analytics-heading">
						<div><h3>{analyticsPeriod === 'daily' ? 'Daily Report Analytics' : 'Weekly Report Analytics'}</h3><p>{analytics.start} to {analytics.end} · Live data from reservations and recorded payments</p></div>
						<div className="admin-report-period-toggle" role="tablist" aria-label="Analytics period">
							{['daily', 'weekly'].map((period) => <button key={period} type="button" role="tab" aria-selected={analyticsPeriod === period} className={analyticsPeriod === period ? 'active' : ''} onClick={() => setAnalyticsPeriod(period)}>{period === 'daily' ? 'Daily' : 'Weekly'}</button>)}
						</div>
					</div>
					<div className="admin-report-kpis">
						<article><span>Recorded Revenue</span><strong>{formatReportCurrency(analytics.revenue)}</strong><small>{analytics.paymentCount} payments</small></article>
						<article><span>Reservations</span><strong>{analytics.reservationCount}</strong><small>{analyticsPeriod === 'daily' ? 'Arrivals or bookings today' : 'Arrivals or bookings this week'}</small></article>
						<article><span>Occupancy Rate</span><strong>{analytics.occupancy}%</strong><small>{analytics.occupiedRooms} of {rooms.length} rooms occupied</small></article>
						<article><span>Available Rooms</span><strong>{analytics.availableRooms}</strong><small>Current inventory snapshot</small></article>
					</div>
					<div className="admin-report-chart-wrap">
						<div className="admin-report-chart-title"><strong>Revenue Trend</strong><span>{analytics.revenue ? 'Payments recorded in selected period' : 'No payments recorded in selected period'}</span></div>
						<svg className="admin-report-chart" viewBox="0 0 860 220" role="img" aria-label={`${analyticsPeriod} revenue trend`}>
							<path className="admin-report-chart-grid" d="M38 25H840M38 85H840M38 145H840M38 205H840" />
							<polygon className="admin-report-chart-area" points={analytics.areaPoints} />
							<polyline className="admin-report-chart-line" points={analytics.points} />
							{analytics.buckets.map((bucket) => <circle key={bucket.label} className="admin-report-chart-dot" cx={bucket.x} cy={bucket.y} r="4" />)}
						</svg>
						<div className={`admin-report-chart-labels ${analyticsPeriod}`}>{analytics.buckets.map((bucket) => <span key={bucket.label}>{bucket.label}</span>)}</div>
						{!analytics.revenue && <p className="admin-report-chart-empty">No payment records found. Complete a payment in Frontdesk to populate this chart.</p>}
					</div>
				</section>

				<section className="report-cards-grid" aria-label="Available reports">
					{reportCards.map((report) => (
						<article className="report-card" key={report.title}>
							<span className={`report-card-icon ${report.tone}`} aria-hidden="true">{report.icon}</span>
							<h3>{report.title}</h3>
							<p>{report.description}</p>
							<div className="report-card-footer"><span className={`report-card-detail ${report.detail === 'Live' ? 'live' : ''}`}>{report.detail}</span><button type="button" onClick={() => generateReport(report.title)} aria-label={`Generate ${report.title}`}><span aria-hidden="true">▣</span>Generate</button></div>
						</article>
					))}
					<button className="report-card custom-report-card" type="button" onClick={() => generateReport('Custom Report')}>
						<span className="custom-report-plus" aria-hidden="true">+</span><strong>Custom Report</strong><span>Build a personalized report</span>
					</button>
				</section>

				<footer className="reports-history-panel">
					<span className="reports-history-icon" aria-hidden="true">↶</span>
					<div><strong>{showHistory ? 'Report History' : 'Last Generated'}</strong><small>{showHistory ? reportHistory.length ? reportHistory.map((report) => `${report.title} · ${report.generatedAt}`).join(' | ') : 'No reports generated yet.' : reportHistory[0] ? `${reportHistory[0].title} · ${reportHistory[0].generatedAt}` : 'No reports generated yet.'}</small></div>
					<button type="button" onClick={() => setShowHistory(!showHistory)}>{showHistory ? 'Close History' : 'View History'}</button>
				</footer>
			</div>
		</main>
	);
}

function getLocalDateKey(date) {
	return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function formatReportCurrency(amount) {
	return new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP', maximumFractionDigits: 0 }).format(amount);
}

function buildAnalytics(period, rooms, reservations, bills) {
	const today = new Date();
	const end = new Date(today.getFullYear(), today.getMonth(), today.getDate());
	const start = new Date(end);
	if (period === 'weekly') start.setDate(start.getDate() - 6);
	const startKey = getLocalDateKey(start);
	const endKey = getLocalDateKey(end);
	const payments = getPaidTransactions(reservations, bills).filter((payment) => {
		const key = payment.paidAt ? getLocalDateKey(new Date(payment.paidAt)) : '';
		return key >= startKey && key <= endKey;
	});
	const periodReservations = reservations.filter((reservation) => [reservation.createdAt, reservation.arrival].some((value) => {
		if (!value) return false;
		const key = getLocalDateKey(new Date(value));
		return key >= startKey && key <= endKey;
	}));
	const bucketCount = period === 'daily' ? 24 : 7;
	const buckets = Array.from({ length: bucketCount }, (_, index) => {
		const date = new Date(start);
		if (period === 'daily') date.setHours(index, 0, 0, 0);
		else date.setDate(start.getDate() + index);
		const key = period === 'daily' ? index : getLocalDateKey(date);
		const amount = payments.filter((payment) => period === 'daily'
			? new Date(payment.paidAt).getHours() === index
			: getLocalDateKey(new Date(payment.paidAt)) === key).reduce((total, payment) => total + payment.amount, 0);
		return { label: period === 'daily' ? `${String(index).padStart(2, '0')}:00` : date.toLocaleDateString(undefined, { weekday: 'short' }), amount, x: 38 + (802 * index) / Math.max(bucketCount - 1, 1) };
	});
	const max = Math.max(...buckets.map((bucket) => bucket.amount), 1);
	buckets.forEach((bucket) => { bucket.y = 190 - (bucket.amount / max) * 155; });
	const points = buckets.map((bucket) => `${bucket.x},${bucket.y}`).join(' ');
	const occupiedRooms = rooms.filter((room) => ['Occupied', 'In-House'].includes(room.status)).length;
	return {
		start: startKey,
		end: endKey,
		revenue: payments.reduce((total, payment) => total + payment.amount, 0),
		paymentCount: payments.length,
		reservationCount: periodReservations.length,
		occupiedRooms,
		availableRooms: rooms.filter((room) => room.status === 'Available').length,
		occupancy: rooms.length ? Math.round((occupiedRooms / rooms.length) * 100) : 0,
		buckets,
		points,
		areaPoints: `38,190 ${points} 840,190`,
	};
}

export default ViewReports;

