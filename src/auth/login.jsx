import React from 'react';
import './login.css';

function Login({ onLogin, message, busy }) {
  return (
    <main className="login-page">
      <section className="login-layout" aria-label="Hotel management login">
        <aside className="login-visual" aria-hidden="true">
          <div className="visual-overlay" />
          <div className="hotel-mark">
            <span className="hotel-mark__letter">H</span>
            <span className="hotel-mark__text">HOTEL<br />MANAGEMENT</span>
          </div>
          <div className="visual-copy">
            <p className="visual-copy__eyebrow">WELCOME TO THE SYSTEM</p>
            <h1>Manage your hotel with confidence.</h1>
            <p>Secure access for authorized personnel and efficient hotel operations.</p>
          </div>
          <div className="visual-pattern" />
        </aside>

        <div className="login-panel">
          <div className="login-card">
            <div className="brand-logo" aria-label="Hotel management logo">
              <span>H</span>
            </div>

            <div className="login-heading">
              <p className="login-heading__eyebrow">AUTHORIZED PERSONNEL</p>
              <h2>Welcome Back!</h2>
              <p>Please log in to your account</p>
            </div>

            <form className="login-form" onSubmit={(event) => { event.preventDefault(); const data = new FormData(event.currentTarget); onLogin?.({ username: data.get('username'), password: data.get('password'), remember: data.get('remember') === 'on' }); }}>
              <div className="form-field">
                <label htmlFor="employee-id">Username / Employee ID</label>
                <input
                  id="employee-id"
                  name="username"
                  type="text"
                  placeholder="Enter your ID"
                  autoComplete="username"
                  required
                />
              </div>

              <div className="form-field">
                <label htmlFor="password">Password</label>
                <input
                  id="password"
                  name="password"
                  type="password"
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  required
                />
              </div>

              <label className="remember-me" htmlFor="remember">
                <input id="remember" name="remember" type="checkbox" />
                <span className="custom-checkbox" aria-hidden="true" />
                <span>Remember me</span>
              </label>

              <button type="submit" disabled={busy}>{busy ? 'CONNECTING…' : 'LOG IN'}</button>
            </form>

            {message && <p className="login-message" role="alert">{message}</p>}

            <div className="security-note">
              <span className="security-note__dot" />
              <p>Authorized Personnel Only</p>
              <span className="security-note__dot security-note__dot--red" />
              <p>System logs are recorded</p>
            </div>

            <p className="copyright">Copyright © 2026. All rights reserved.</p>
          </div>
        </div>
      </section>
    </main>
  );
}

export default Login;

