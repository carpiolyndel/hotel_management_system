import React, { useEffect, useState } from 'react';
import AdminDashboard from './admin/AdminDashboard';
import Login from './auth/login';
import FrontdeskDashboard from './frontdesk/FrontdeskDashboard';
import HousekeepingDashboard from './housekeeping/HousekeepingDashboard';
import { api, loadHotelData, flushHotelData, hasUnsavedChanges } from './apiStorage';

const rolePaths = {
  Admin: '/admin',
  Frontdesk: '/frontdesk',
  Housekeeping: '/housekeeping',
};

function redirectTo(path, replace = false) {
  const method = replace ? 'replaceState' : 'pushState';
  if (window.location.pathname !== path) window.history[method]({}, '', path);
}

function App() {
  const [userRole, setUserRole] = useState('');
  const [loginMessage, setLoginMessage] = useState('');
  const [busy, setBusy] = useState(true);
  useEffect(() => {
    let active = true;
    api('/api/auth/me').then(async user => {
      await loadHotelData();
      if (active) {
        setUserRole(user.role);
        redirectTo(rolePaths[user.role] || '/login', true);
      }
    }).catch(() => {}).finally(() => { if (active) setBusy(false); });
    const warn = event => {
      if (hasUnsavedChanges()) { event.preventDefault(); event.returnValue = ''; }
    };
    window.addEventListener('beforeunload', warn);
    const refresh = window.setInterval(() => {
      if (!hasUnsavedChanges()) loadHotelData().catch(() => {});
    }, 10000);
    return () => { active = false; window.clearInterval(refresh); window.removeEventListener('beforeunload', warn); };
  }, []);

  async function handleLogin(credentials) {
    setBusy(true);
    setLoginMessage('');
    try {
      const user = await api('/api/auth/login', { method: 'POST', body: JSON.stringify(credentials) });
      await loadHotelData();
      setUserRole(user.role);
      redirectTo(rolePaths[user.role] || '/login');
    } catch (error) { setLoginMessage(error.message); }
    finally { setBusy(false); }
  }

  async function signOut() {
    try {
      await flushHotelData();
      if (hasUnsavedChanges()) return;
      await api('/api/auth/logout', { method: 'POST', body: '{}' });
      setUserRole('');
      redirectTo('/login');
    } catch (error) { console.error('Sign out failed:', error); }
  }

  return (
    <div>
      {!userRole
        ? <Login onLogin={handleLogin} message={loginMessage} busy={busy} />
        : userRole === 'Admin'
          ? <AdminDashboard onLogout={signOut} />
          : userRole === 'Frontdesk'
            ? <FrontdeskDashboard onLogout={signOut} />
            : <HousekeepingDashboard onLogout={signOut} />}
    </div>
  );
}

export default App;

