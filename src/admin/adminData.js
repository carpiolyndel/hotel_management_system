import { hotelStorage } from '../apiStorage';
export const ADMIN_STORAGE_KEYS = {
	users: 'hms.admin.users',
	rooms: 'hms.admin.rooms',
	roomTypes: 'hms.admin.roomTypes',
	reportHistory: 'hms.admin.reportHistory',
};

export const defaultUsers = [
	{ id: 'ADM-001', name: 'Carpio, Lyndel J.', email: 'lyndelcarpio@gmail.com', username: 'admin', initials: 'CL', role: 'Admin', status: 'Active', lastLogin: 'Never' },
	{ id: 'user-housekeeping', name: 'James Gonzales', email: 'james.gonzales@grandhotel.com', username: 'james.gonzales', initials: 'JG', role: 'Housekeeping', status: 'Active', lastLogin: 'Oct 12, 2023' },
];

export const defaultRooms = [
	{ id: 101, number: 'Room 101', type: 'Deluxe Suite', floor: 'Floor 1 • Wing A', status: 'Available', price: '₱240.00' },
	{ id: 102, number: 'Room 102', type: 'Standard King', floor: 'Floor 1 • Wing A', status: 'Occupied', price: '₱120.00' },
	{ id: 205, number: 'Room 205', type: 'Presidential', floor: 'Floor 2 • Wing B', status: 'Maintenance', price: '₱450.00' },
	{ id: 104, number: 'Room 104', type: 'Standard King', floor: 'Floor 1 • Wing B', status: 'Available', price: '₱120.00' },
	{ id: 302, number: 'Room 302', type: 'Executive Room', floor: 'Floor 3 • Wing C', status: 'Occupied', price: '₱180.00' },
];

export const defaultRoomTypes = [
	{ id: 1, name: 'Single Room', price: 120, occupancy: '1 Adult', rooms: 24, description: 'Standard cozy single bed', color: 'blue' },
	{ id: 2, name: 'Double Room', price: 180, occupancy: '2 Adults', rooms: 42, description: 'Two single beds or one queen', color: 'green' },
	{ id: 3, name: 'Deluxe Suite', price: 350, occupancy: '3 Adults, 1 Child', rooms: 12, description: 'Luxury space with living area', color: 'orange' },
	{ id: 4, name: 'Penthouse', price: 850, occupancy: '4 Adults', rooms: 4, description: 'Top floor panoramic view', color: 'purple' },
	{ id: 5, name: 'Standard Double', price: 4800, occupancy: '2 Adults', rooms: 0, description: 'Comfortable standard double room', color: 'blue' },
	{ id: 6, name: 'Premium Suite', price: 9000, occupancy: '2 Adults', rooms: 0, description: 'Premium suite with additional living space', color: 'green' },
	{ id: 7, name: 'Deluxe King', price: 6500, occupancy: '2 Adults', rooms: 0, description: 'Deluxe king room', color: 'orange' },
	{ id: 8, name: 'Presidential Suite', price: 12400, occupancy: '4 Adults', rooms: 0, description: 'Presidential suite with premium amenities', color: 'purple' },
];

// New installations start with no admin-managed records.
defaultUsers.splice(0);
defaultRooms.splice(0);
defaultRoomTypes.splice(0);

export function readStoredList(key, fallback) {
	const storedValue = hotelStorage.getItem(key);
	if (storedValue === null) {
		return fallback;
	}

	const value = JSON.parse(storedValue);
	if (!Array.isArray(value)) {
		throw new Error(`Saved admin data for "${key}" must be a list.`);
	}

	return value;
}
