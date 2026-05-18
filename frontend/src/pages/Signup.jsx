// src/pages/Signup.jsx
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { signup } from '../api/api';

/* ─── Theme (same as dashboard) ─── */
const C = {
  page:   '#eef2f5',
  card:   '#ffffff',
  text:   '#1a2634',
  sub:    '#5b6e8c',
  border: '#e2e8f0',
  muted:  '#eef2f6',

  blue:   '#2c5f8a',
  green:  '#2b6e5c',
  red:    '#b33a3a',
};

/* ─── Input Component ─── */
const Input = ({ label, ...props }) => (
  <div style={{ marginBottom: 18 }}>
    <label style={{
      display: 'block',
      fontSize: 11,
      fontWeight: 700,
      color: C.sub,
      marginBottom: 6,
      letterSpacing: 1,
      textTransform: 'uppercase',
    }}>
      {label}
    </label>
    <input
      {...props}
      style={{
        width: '100%',
        background: '#fff',
        border: `1px solid ${C.border}`,
        borderRadius: 10,
        padding: '12px 14px',
        fontSize: 14,
        color: C.text,
        outline: 'none',
        transition: 'all 0.2s ease',
      }}
      onFocus={(e) => {
        e.target.style.border = `1px solid ${C.blue}`;
        e.target.style.boxShadow = `0 0 0 3px ${C.blue}22`;
      }}
      onBlur={(e) => {
        e.target.style.border = `1px solid ${C.border}`;
        e.target.style.boxShadow = 'none';
      }}
    />
  </div>
);

const Select = ({ label, options, ...props }) => (
  <div style={{ marginBottom: 18 }}>
    <label style={{
      display: 'block', fontSize: 11, fontWeight: 700, color: C.sub, marginBottom: 6, letterSpacing: 1, textTransform: 'uppercase',
    }}>
      {label}
    </label>
    <select
      {...props}
      style={{
        width: '100%', background: '#fff', border: `1px solid ${C.border}`, borderRadius: 10, padding: '12px 14px', fontSize: 14, color: C.text, outline: 'none', transition: 'all 0.2s ease', cursor: 'pointer'
      }}
      onFocus={(e) => { e.target.style.border = `1px solid ${C.blue}`; e.target.style.boxShadow = `0 0 0 3px ${C.blue}22`; }}
      onBlur={(e) => { e.target.style.border = `1px solid ${C.border}`; e.target.style.boxShadow = 'none'; }}
    >
      {options.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
    </select>
  </div>
);

export default function Signup() {
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [role, setRole] = useState('owner');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (password !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    setLoading(true);
    setError('');

    try {
      await signup(email, password, fullName, role);
      navigate('/login');
    } catch (err) {
      setError(err.response?.data?.error || 'Signup failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: C.page,
      fontFamily: 'Plus Jakarta Sans, sans-serif',
      padding: 20,
    }}>
      <div style={{
        width: '100%',
        maxWidth: 420,
        background: C.card,
        border: `1px solid ${C.border}`,
        borderRadius: 16,
        padding: '32px 32px 28px',
        boxShadow: '0 8px 30px rgba(0,0,0,.05)',
        animation: 'fadeUp 0.4s ease',
      }}>

        {/* Header */}
        <div style={{ marginBottom: 26 }}>
          <h1 style={{
            fontSize: 26,
            fontWeight: 800,
            color: C.text,
            marginBottom: 6,
            letterSpacing: -0.5,
          }}>
            Create Account
          </h1>
          <p style={{ fontSize: 13, color: C.sub }}>
            Start managing your SmartShelf system
          </p>
        </div>

        {/* Error */}
        {error && (
          <div style={{
            background: '#fff5f5',
            border: `1px solid ${C.red}`,
            borderRadius: 10,
            padding: '10px 14px',
            marginBottom: 18,
            color: C.red,
            fontSize: 13,
            fontWeight: 500,
          }}>
            {error}
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit}>
          <Input
            label="Full Name"
            type="text"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            required
          />

          <Input
            label="Email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />

          <Input
            label="Password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />

          <Input
            label="Confirm Password"
            type="password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            required
          />

          <Select
            label="Account Type"
            value={role}
            onChange={(e) => setRole(e.target.value)}
            options={[
              { value: 'owner', label: 'Store Owner (Full Access)' },
              { value: 'staff', label: 'Staff (Limited Access)' }
            ]}
          />

          <button
            type="submit"
            disabled={loading}
            style={{
              width: '100%',
              background: C.blue,
              border: 'none',
              borderRadius: 10,
              padding: '12px',
              color: '#fff',
              fontSize: 14,
              fontWeight: 700,
              cursor: 'pointer',
              marginTop: 6,
              transition: 'all 0.2s ease',
              boxShadow: `0 4px 14px ${C.blue}33`,
            }}
            onMouseEnter={e => e.currentTarget.style.opacity = 0.9}
            onMouseLeave={e => e.currentTarget.style.opacity = 1}
          >
            {loading ? 'Creating account...' : 'Sign Up'}
          </button>
        </form>

        {/* Footer */}
        <div style={{
          marginTop: 22,
          textAlign: 'center',
          fontSize: 13,
          color: C.sub,
        }}>
          Already have an account?{' '}
          <span
            onClick={() => navigate('/login')}
            style={{
              color: C.blue,
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            Login
          </span>
        </div>
      </div>

      {/* Animation */}
      <style>{`
        @keyframes fadeUp {
          from { opacity: 0; transform: translateY(12px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
}