import React, { useState } from 'react';
import './AddUserForm.css';

function AddUserForm({ onCancel, onSaveUser }) {
	const [showPassword, setShowPassword] = useState(false);
	const [imageName, setImageName] = useState('');
	const [error, setError] = useState('');

	function submitUser(event) {
		event.preventDefault();
		const formData = new FormData(event.currentTarget);
		const name = formData.get('fullName').trim();
		const result = onSaveUser({
			id: `user-${Date.now()}`,
			name,
			username: formData.get('username').trim(),
			password: formData.get('password'),
			email: formData.get('email').trim(),
			initials: name.split(/\s+/).map((part) => part[0]).join('').slice(0, 2).toUpperCase(),
			role: formData.get('role'),
			status: 'Active',
			lastLogin: 'Never',
			team: formData.get('team'),
		});
		if (result) {
			setError(result);
			return;
		}
		setError('');
		onCancel();
	}

  return (
    <main className="dashboard-content add-user-content">
      <div className="add-user-layout">
        <section className="add-user-form-card">
          <form className="add-user-form" onSubmit={submitUser}>
            <div className="add-user-field-grid">
              <label className="add-user-field">
                <span>Full Name</span>
                <input type="text" name="fullName" placeholder="e.g. John Doe" required />
              </label>
              <label className="add-user-field">
                <span>Email Address</span>
                <input type="email" name="email" placeholder="john.doe@grandhotel.com" required />
              </label>
              <label className="add-user-field">
                <span>Username</span>
                <input type="text" name="username" minLength={3} maxLength={255} autoComplete="username" placeholder="john.doe" required />
              </label>
              <label className="add-user-field">
                <span>Operational Role</span>
                <select name="role" defaultValue="" required>
                  <option value="" disabled>Select a role...</option>
                  <option>Admin</option>
                  <option>Frontdesk</option>
                  <option>Housekeeping</option>
                </select>
              </label>
              <label className="add-user-field">
                <span>Access Password</span>
                <span className="add-user-password-wrap">
                  <input type={showPassword ? 'text' : 'password'} name="password" minLength={8} maxLength={256} placeholder="••••••••" required />
                  <button type="button" className="add-user-password-toggle" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? 'Hide password' : 'Show password'}>
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="2.5"/></svg>
                  </button>
                </span>
              </label>
            </div>

            <fieldset className="add-user-teams">
              <legend>Department / Team</legend>
              <label className="operations"><input type="radio" name="team" value="Operations" defaultChecked /><span>Operations</span></label>
              <label className="service"><input type="radio" name="team" value="Service" /><span>Service</span></label>
              <label className="management"><input type="radio" name="team" value="Management" /><span>Management</span></label>
            </fieldset>

            <div className="add-user-form-actions">
              <button className="add-user-cancel" type="button" onClick={onCancel}>Cancel</button>
              <button className="add-user-submit" type="submit"><span aria-hidden="true" />Register Staff Member</button>
            </div>
            {error && <p className="add-user-error" role="alert">{error}</p>}
          </form>
        </section>

        <aside className="add-user-side-panels">
          <section className="add-user-profile-panel">
            <span className="add-user-upload-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L9 17l-4 1 1-4Z"/></svg>
            </span>
            <strong>Profile Picture</strong>
            <span className="add-user-image-help">Optional JPG, PNG, max 5MB</span>
            <label className="add-user-image-button">
              Choose Image
              <input type="file" accept="image/png,image/jpeg" onChange={(event) => setImageName(event.target.files?.[0]?.name || '')} />
            </label>
            {imageName && <span className="add-user-image-name">{imageName}</span>}
          </section>

          <section className="add-user-permissions-panel">
            <span className="add-user-permissions-label">ROLE PRIVILEGES</span>
            <h2>Access Controls</h2>
            <ul>
              <li>Manage active user and staff profiles</li>
              <li>Update room booking status</li>
              <li>Access reports for operational insights</li>
            </ul>
            <div className="add-user-security-note">
              <strong>SECURITY NOTE</strong>
              <span>Staff access follows the permissions assigned to each operational role.</span>
            </div>
          </section>
        </aside>
      </div>
    </main>
  );
}

export default AddUserForm;

