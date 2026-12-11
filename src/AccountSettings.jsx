import React, { useEffect, useState } from 'react';
import './AccountSettings.css';

function AccountSettings({ profile, onSave, onCancel, readOnly = false }) {
  const [form, setForm] = useState({
    name: profile.name,
    email: profile.email,
    phone: profile.phone,
  });
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    function closeOnEscape(event) {
      if (event.key === 'Escape') onCancel();
    }

    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [onCancel]);

  function updateField(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
    setSaved(false);
  }

  function submitProfile(event) {
    event.preventDefault();
    if (readOnly) return;
    onSave({ ...profile, ...form });
    setSaved(true);
  }

  return (
    <div className="account-modal-overlay" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onCancel();
    }}>
      <section className="account-settings" role="dialog" aria-modal="true" aria-labelledby="account-settings-title">
      <div className="account-settings-heading">
        <div>
          <p className="account-modal-kicker">USER ACCOUNT</p>
          <h1 id="account-settings-title">{readOnly ? 'Account Information' : 'Account Settings'}</h1>
          <p>{readOnly ? 'View your account and contact information.' : 'Manage your personal details and account information.'}</p>
        </div>
        <button type="button" className="account-close-button" onClick={onCancel} aria-label="Close account settings">×</button>
      </div>

      <div className="account-settings-grid">
        <section className="account-profile-summary" aria-label="Account overview">
          <div className="account-avatar">{profile.initials}</div>
          <p className="account-status"><span aria-hidden="true" /> Active account</p>
          <h2>{profile.name}</h2>
          <p className="account-summary-role">{profile.role}</p>
          <div className="account-summary-details">
            <div><span>Department</span><strong>{profile.department}</strong></div>
            <div><span>Employee ID</span><strong>{profile.employeeId}</strong></div>
          </div>
        </section>

        <div className="account-settings-panels">
          <section className="account-settings-panel">
            <div className="account-panel-heading">
              <span className="account-panel-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="8" r="4" /><path d="M5 21v-2a7 7 0 0 1 14 0v2" /></svg>
              </span>
              <div><h2>Personal Information</h2><p>{readOnly ? 'Your profile details. Contact an administrator if these need to be changed.' : 'Update your contact details shown in the system.'}</p></div>
            </div>

            {readOnly ? (
              <dl className="account-readonly-details">
                <div><dt>Full name</dt><dd>{profile.name}</dd></div>
                <div><dt>Work email</dt><dd>{profile.email}</dd></div>
                <div><dt>Contact number</dt><dd>{profile.phone || 'Not provided'}</dd></div>
                <div><dt>Employee ID</dt><dd>{profile.employeeId}</dd></div>
              </dl>
            ) : (
              <form className="account-profile-form" onSubmit={submitProfile}>
                <label>
                  Full name
                  <input name="name" type="text" autoComplete="name" value={form.name} onChange={updateField} required maxLength={80} />
                </label>
                <label>
                  Work email
                  <input name="email" type="email" autoComplete="email" value={form.email} onChange={updateField} required maxLength={120} />
                </label>
                <label>
                  Contact number
                  <input name="phone" type="tel" autoComplete="tel" value={form.phone} onChange={updateField} placeholder="Add a contact number" maxLength={30} />
                </label>
                <label>
                  Employee ID
                  <input type="text" value={profile.employeeId} readOnly />
                </label>
                <div className="account-form-actions">
                  {saved && <p className="account-save-confirmation" role="status">Profile changes saved.</p>}
                  <button type="button" className="account-cancel-button" onClick={onCancel}>Cancel</button>
                  <button type="submit" className="account-save-button">Save Changes</button>
                </div>
              </form>
            )}
          </section>

          <section className="account-security-panel">
            <div>
              <span className="account-security-icon" aria-hidden="true">✓</span>
              <div><h2>Account &amp; Security</h2><p>{readOnly ? 'Role and department changes are managed by the system administrator.' : 'Your role and department are managed by the system administrator.'}</p></div>
            </div>
            <span className="account-role-badge">{profile.role}</span>
          </section>
        </div>
      </div>
      </section>
    </div>
  );
}

export default AccountSettings;

