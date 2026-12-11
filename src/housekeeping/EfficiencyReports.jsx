import React, { useMemo, useState } from 'react';
import './EfficiencyReports.css';

function EfficiencyReports({ tasks }) {
	const [showRoster, setShowRoster] = useState(false);
	const completedTasks = tasks.filter((task) => task.status === 'Completed').length;
	const reportedIssues = tasks.filter((task) => task.status === 'Pending' || task.status === 'Maintenance').length;
	const distribution = useMemo(() => {
		const entries = [
			{ label: 'Deep Clean', color: '#5746d8', count: tasks.filter((task) => task.type === 'Deep Clean').length },
			{ label: 'Quick Turn', color: '#38be78', count: tasks.filter((task) => task.type === 'Quick Turn').length },
			{ label: 'Maintenance', color: '#ffad4d', count: tasks.filter((task) => task.type === 'Maintenance').length },
			{ label: 'Inspection', color: '#d84bcf', count: tasks.filter((task) => task.type === 'Full Inspection').length },
		];
		const total = entries.reduce((sum, entry) => sum + entry.count, 0);
		let offset = 0;
		const stops = entries.map((entry) => {
			const start = offset;
			offset += total ? (entry.count / total) * 100 : 0;
			return `${entry.color} ${start}% ${offset}%`;
		});
		return { entries, background: total ? `conic-gradient(${stops.join(', ')})` : '#e9edf2' };
	}, [tasks]);
	const staff = useMemo(() => {
		const totals = tasks.reduce((summary, task) => {
			const member = summary[task.assigned] || { completed: 0, total: 0 };
			member.total += 1;
			if (task.status === 'Completed') member.completed += 1;
			summary[task.assigned] = member;
			return summary;
		}, {});
		return Object.entries(totals)
			.map(([name, counts]) => ({ name, ...counts, efficiency: counts.total ? Math.round((counts.completed / counts.total) * 100) : 0 }))
			.sort((left, right) => right.completed - left.completed)
			.map((member, index) => ({ ...member, rank: String(index + 1).padStart(2, '0') }));
	}, [tasks]);

	return (
		<main className="dashboard-content efficiency-page">
			<div className="efficiency-content">
				<div className="efficiency-toolbar">
					<p>Performance analytics and team productivity metrics.</p>
					<div><button type="button" onClick={() => window.print()}>↻ Print Report</button></div>
				</div>

				<section className="efficiency-metrics" aria-label="Efficiency metrics">
					<article><span>Avg. Cleaning Time</span><strong>— <small>Timing data not recorded</small></strong></article>
					<article><span>Tasks Completed</span><strong>{completedTasks} <small>From the current task log</small></strong></article>
					<article><span>Staff Efficiency</span><strong>{tasks.length ? `${Math.round((completedTasks / tasks.length) * 100)}%` : '0%'} <small>Completed tasks / all tasks</small></strong></article>
					<article className="reported-issues"><span>Reported Issues</span><strong>{reportedIssues} <small>Pending or maintenance tasks</small></strong></article>
				</section>

				<section className="efficiency-charts">
					<article className="efficiency-panel productivity-panel">
						<div className="efficiency-panel-heading"><h2>Current Task Status</h2><span>{tasks.length} total tasks</span></div>
						<div className="task-status-chart" role="img" aria-label={`Task status totals: ${tasks.filter((task) => task.status === 'Completed').length} completed, ${tasks.filter((task) => task.status === 'In Progress' || task.status === 'Cleaning').length} in progress, ${tasks.filter((task) => task.status === 'Pending').length} pending`}>
							{[
								{ label: 'Completed', count: completedTasks, color: 'complete' },
								{ label: 'In Progress', count: tasks.filter((task) => task.status === 'In Progress' || task.status === 'Cleaning').length, color: 'progress' },
								{ label: 'Pending', count: tasks.filter((task) => task.status === 'Pending').length, color: 'pending' },
							].map((status) => <div className="task-status-bar" key={status.label}><span>{status.label}</span><div><i className={status.color} style={{ width: `${tasks.length ? (status.count / tasks.length) * 100 : 0}%` }}/></div><strong>{status.count}</strong></div>)}
						</div>
					</article>

					<article className="efficiency-panel distribution-panel"><div className="efficiency-panel-heading"><h2>Task Distribution</h2></div><div className="distribution-content"><div className="distribution-donut" role="img" aria-label={`Task distribution across ${tasks.length} logged tasks`} style={{ background: distribution.background }}/><div className="distribution-legend">{distribution.entries.map((entry) => <span key={entry.label}><i style={{ background: entry.color }}/>{entry.label} ({entry.count})</span>)}</div></div></article>
				</section>

				<section className="efficiency-panel leaderboard-panel"><div className="efficiency-panel-heading"><h2>Staff Performance Leaderboard</h2><button type="button" onClick={() => setShowRoster(!showRoster)}>{showRoster ? 'Top Performers' : 'View Full Roster'} →</button></div><div className="leaderboard-scroll"><table><thead><tr><th>Rank</th><th>Staff Member</th><th>Tasks Completed</th><th>Total Tasks</th><th>Avg. Time/Task</th><th>Efficiency</th></tr></thead><tbody>{(showRoster ? staff : staff.slice(0, 3)).map((member) => <tr key={member.rank}><td><strong>{member.rank}</strong></td><td><div className="leaderboard-person"><span>{member.name.split(' ').map((part) => part[0]).join('')}</span><div><strong>{member.name}</strong><small>Housekeeping Staff</small></div></div></td><td>{member.completed}</td><td>{member.total}</td><td>—</td><td><span className="leaderboard-track"><i style={{ width: `${member.efficiency}%` }}/></span></td></tr>)}{staff.length === 0 && <tr><td colSpan="6" className="task-log-empty">No staff task data is available.</td></tr>}</tbody></table></div></section>

				<footer className="efficiency-footer"><span>Current housekeeping task data · Updated {new Date().toLocaleString()}</span><div><span>{tasks.length} logged tasks</span></div></footer>
			</div>
		</main>
	);
}

export default EfficiencyReports;

