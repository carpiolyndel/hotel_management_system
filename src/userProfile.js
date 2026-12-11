import { hotelStorage } from './apiStorage';
const defaultProfiles = {
  Admin: {
    name: 'Carpio, Lyndel J.',
    email: 'lyndelcarpio@gmail.com',
    phone: '',
    employeeId: 'ADM-001',
    role: 'Administrator',
    department: 'Administration',
  },
  Frontdesk: {
    name: 'Dela Cerna, Nicole',
    email: 'nicole.dela.cerna@gmail.com',
    phone: '',
    employeeId: 'FD-001',
    role: 'Frontdesk Staff',
    department: 'Front Office',
  },
  Housekeeping: {
    name: 'Irene Cebuano',
    email: 'irene@grandhotel.com',
    phone: '',
    employeeId: 'HK-001',
    role: 'Housekeeping Staff',
    department: 'Housekeeping',
  },
};

function getInitials(name) {
  return name.trim().split(/\s+/).map((part) => part[0]).join('').slice(0, 2).toUpperCase();
}

export function getDefaultProfile(role) {
  const profile = defaultProfiles[role];
  if (!profile) {
    throw new Error(`No default profile is configured for "${role}".`);
  }

  return { ...profile, initials: getInitials(profile.name) };
}

export function readUserProfile(role) {
  const fallback = getDefaultProfile(role);
  const storedProfile = hotelStorage.getItem(`hms.profile.${role.toLowerCase()}`);
  if (storedProfile === null) {
    return fallback;
  }

  const profile = JSON.parse(storedProfile);
  if (!profile || typeof profile.name !== 'string' || typeof profile.email !== 'string' || typeof profile.phone !== 'string') {
    throw new Error(`Saved ${role} profile is invalid.`);
  }

  return {
    ...fallback,
    ...profile,
    role: profile.role || fallback.role,
    department: profile.department || fallback.department,
    employeeId: profile.employeeId || fallback.employeeId,
    initials: getInitials(profile.name),
  };
}

export function saveUserProfile(role, profile) {
  const savedProfile = {
    ...profile,
    initials: getInitials(profile.name),
  };
  hotelStorage.setItem(`hms.profile.${role.toLowerCase()}`, JSON.stringify(savedProfile));
  return savedProfile;
}

