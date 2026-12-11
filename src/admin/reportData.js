export function getPaidTransactions(reservations, bills) {
	const deposits = reservations
		.filter((reservation) => Number(reservation.deposit) > 0 && !bills.some((bill) => bill.id === reservation.id && Array.isArray(bill.paymentHistory) && bill.paymentHistory.some((payment) => Number(payment.amount) === Number(reservation.deposit))))
		.map((reservation) => ({
			id: `deposit-${reservation.id}`,
			reservationId: reservation.id,
			guest: reservation.guest,
			room: reservation.room,
			type: reservation.type,
			amount: Number(reservation.deposit),
			paidAt: reservation.depositPaidAt || reservation.createdAt || '',
			paymentMethod: reservation.paymentMethod || 'Not recorded',
			transactionType: 'Deposit',
		}));
	const settledInvoices = bills
		.flatMap((bill) => {
			const reservation = reservations.find((entry) => entry.id === bill.id);
			if (Array.isArray(bill.paymentHistory) && bill.paymentHistory.length) {
				return bill.paymentHistory
					.filter((payment) => payment.status === 'Succeeded' && Number(payment.amount) > 0)
					.map((payment) => ({
						id: payment.id,
						reservationId: bill.id,
						guest: bill.guest,
						room: bill.room,
						type: reservation?.type || '',
						amount: Number(payment.amount),
						paidAt: payment.paidAt || '',
						paymentMethod: payment.paymentMethod || 'Not recorded',
						transactionType: 'Invoice payment',
					}));
			}
			const recordedPayments = Number(bill.lastPaymentAmount) || Math.max(0, (Number(bill.paidAmount) || 0) - (Number(reservation?.deposit) || 0));
			const amount = recordedPayments || (bill.status === 'Paid' && !bill.paidAmount ? Number(bill.amount) || 0 : 0);
			if (!bill.paidAt || amount <= 0) return [];
			return [{
				id: bill.id,
				reservationId: bill.id,
				guest: bill.guest,
				room: bill.room,
				type: reservation?.type || '',
				amount,
				paidAt: bill.paidAt || '',
				paymentMethod: bill.paymentMethod || 'Not recorded',
				transactionType: 'Invoice payment',
			}];
		})
		.flat();
	return [...deposits, ...settledInvoices];
}

function localDateKey(value) {
	const date = value instanceof Date ? value : new Date(value);
	if (Number.isNaN(date.getTime())) return '';
	return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function getPeriodRange(period, referenceDate = new Date()) {
	const end = new Date(referenceDate.getFullYear(), referenceDate.getMonth(), referenceDate.getDate());
	const start = new Date(end);
	if (period === 'daily') {
		// start and end are already the same day
	} else if (period === 'weekly') {
		start.setDate(end.getDate() - 6);
	} else {
		start.setDate(1);
	}
	return { start: localDateKey(start), end: localDateKey(end) };
}

function isDateInRange(value, start, end) {
	if (!value) return false;
	const date = localDateKey(value);
	return date >= start && date <= end;
}

function buildPeriodicReport(period, { rooms, users, roomTypes, reservations, bills, housekeepingTasks }) {
	const range = getPeriodRange(period);
	const payments = getPaidTransactions(reservations, bills)
		.filter((payment) => isDateInRange(payment.paidAt, range.start, range.end));
	const periodReservations = reservations.filter((reservation) => (
		isDateInRange(reservation.createdAt, range.start, range.end)
		|| isDateInRange(reservation.arrival, range.start, range.end)
	));
	const periodTasks = housekeepingTasks.filter((task) => (
		isDateInRange(task.createdAt, range.start, range.end)
		|| isDateInRange(task.updatedAt, range.start, range.end)
	));

	return {
		period: { type: period, start: range.start, end: range.end },
		summary: {
			reservations: periodReservations.length,
			payments: payments.length,
			revenue: payments.reduce((sum, payment) => sum + payment.amount, 0),
			rooms: rooms.length,
			availableRooms: rooms.filter((room) => room.status === 'Available').length,
			housekeepingTasks: periodTasks.length,
		},
		payments,
		reservations: periodReservations,
		housekeepingTasks: periodTasks,
		inventory: rooms,
		users,
		roomTypes,
	};
}

export function buildReportData(title, { rooms, users, roomTypes, reservations, bills, housekeepingTasks }) {
	if (title === 'Daily Report') return buildPeriodicReport('daily', { rooms, users, roomTypes, reservations, bills, housekeepingTasks });
	if (title === 'Weekly Report') return buildPeriodicReport('weekly', { rooms, users, roomTypes, reservations, bills, housekeepingTasks });
	if (title === 'Monthly Report') return buildPeriodicReport('monthly', { rooms, users, roomTypes, reservations, bills, housekeepingTasks });
	if (title === 'Occupancy Report') {
		return {
			rooms,
			summary: rooms.reduce((counts, room) => {
				counts[room.status] = (counts[room.status] || 0) + 1;
				return counts;
			}, {}),
			reservations: reservations.filter((reservation) => ['Reserved', 'Confirmed', 'In-House'].includes(reservation.status)),
		};
	}
	if (title === 'Daily Sales') {
		const today = new Date().toDateString();
		const payments = getPaidTransactions(reservations, bills)
			.filter((payment) => payment.paidAt && new Date(payment.paidAt).toDateString() === today);
		return {
			payments,
			total: payments.reduce((sum, payment) => sum + payment.amount, 0),
		};
	}
	if (title === 'Guest List') {
		return reservations.map((reservation) => ({
			guest: reservation.guest,
			email: reservation.email || '',
			phone: reservation.phone || '',
			room: reservation.room,
			roomType: reservation.type,
			arrival: reservation.arrival,
			departure: reservation.departure,
			status: reservation.status,
		}));
	}
	if (title === 'Housekeeping Status') {
		return {
			rooms: rooms.filter((room) => ['Dirty', 'Cleaning', 'Available', 'Maintenance'].includes(room.status)),
			tasks: housekeepingTasks,
		};
	}
	return { rooms, users, roomTypes, reservations, bills, housekeepingTasks };
}

