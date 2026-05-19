// src/pages/Signup.jsx
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { signup } from '../api/api';

/* ─── Premium Light Theme ─── */
const C = {
  bgGradient: 'radial-gradient(circle at 50% -10%, #ffffff 0%, #f1f5f9 60%, #e2e8f0 100%)',
  card: 'rgba(255, 255, 255, 0.6)',
  cardBorder: 'rgba(255, 255, 255, 0.8)',
  text: '#0f172a',
  subText: '#64748b',
  inputBg: 'rgba(255, 255, 255, 0.7)',
  inputBorder: 'rgba(203, 213, 225, 0.6)',
  inputFocus: '#3b82f6',
  buttonGradient: 'linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)',
  buttonShadow: '0 8px 24px rgba(37, 99, 235, 0.25)',
  red: '#ef4444',
  redBg: 'rgba(239, 68, 68, 0.1)',
};

/* ─── Input Component ─── */
const Input = ({ label, ...props }) => {
  const [isFocused, setIsFocused] = useState(false);
  return (
    <div style={{ marginBottom: 16 }}>
      <label style={{
        display: 'block',
        fontSize: 12,
        fontWeight: 600,
        color: isFocused ? '#1e293b' : C.subText,
        marginBottom: 8,
        letterSpacing: 0.5,
        transition: 'color 0.2s ease',
      }}>
        {label}
      </label>
      <input
        {...props}
        onFocus={(e) => {
          setIsFocused(true);
          if(props.onFocus) props.onFocus(e);
        }}
        onBlur={(e) => {
          setIsFocused(false);
          if(props.onBlur) props.onBlur(e);
        }}
        style={{
          width: '100%',
          boxSizing: 'border-box',
          background: C.inputBg,
          border: `1px solid ${isFocused ? C.inputFocus : C.inputBorder}`,
          borderRadius: 12,
          padding: '12px 16px',
          fontSize: 15,
          color: C.text,
          outline: 'none',
          transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
          boxShadow: isFocused ? `0 0 0 4px rgba(59, 130, 246, 0.15)` : 'none',
        }}
      />
    </div>
  );
};

const Select = ({ label, options, ...props }) => {
  const [isFocused, setIsFocused] = useState(false);
  return (
    <div style={{ marginBottom: 24 }}>
      <label style={{
        display: 'block', fontSize: 12, fontWeight: 600, color: isFocused ? '#1e293b' : C.subText, marginBottom: 8, letterSpacing: 0.5, transition: 'color 0.2s ease',
      }}>
        {label}
      </label>
      <div style={{ position: 'relative' }}>
        <select
          {...props}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          style={{
            appearance: 'none',
            width: '100%',
            boxSizing: 'border-box',
            background: C.inputBg,
            border: `1px solid ${isFocused ? C.inputFocus : C.inputBorder}`,
            borderRadius: 12,
            padding: '12px 16px',
            fontSize: 15,
            color: C.text,
            outline: 'none',
            transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
            boxShadow: isFocused ? `0 0 0 4px rgba(59, 130, 246, 0.15)` : 'none',
            cursor: 'pointer'
          }}
        >
          {options.map(opt => <option key={opt.value} value={opt.value} style={{ background: '#ffffff', color: '#0f172a' }}>{opt.label}</option>)}
        </select>
        <svg style={{ position: 'absolute', right: 16, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={C.subText} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="6 9 12 15 18 9"></polyline>
        </svg>
      </div>
    </div>
  );
};

export default function Signup() {
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [role, setRole] = useState('owner');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [isHoveringBtn, setIsHoveringBtn] = useState(false);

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
      background: C.bgGradient,
      fontFamily: '"Inter", "Plus Jakarta Sans", sans-serif',
      padding: '40px 20px',
      position: 'relative',
      overflow: 'hidden',
    }}>
      {/* Decorative Orbs */}
      <div style={{
        position: 'absolute', top: '-10%', right: '-10%', width: 500, height: 500,
        background: 'radial-gradient(circle, rgba(139, 92, 246, 0.1) 0%, transparent 70%)',
        filter: 'blur(60px)', zIndex: 0, pointerEvents: 'none'
      }} />
      <div style={{
        position: 'absolute', bottom: '-20%', left: '-10%', width: 600, height: 600,
        background: 'radial-gradient(circle, rgba(59, 130, 246, 0.08) 0%, transparent 70%)',
        filter: 'blur(80px)', zIndex: 0, pointerEvents: 'none'
      }} />

      <div style={{
        width: '100%',
        maxWidth: 480,
        background: C.card,
        backdropFilter: 'blur(24px)',
        WebkitBackdropFilter: 'blur(24px)',
        border: `1px solid ${C.cardBorder}`,
        borderRadius: 24,
        padding: '40px 40px 36px',
        boxShadow: '0 24px 60px rgba(0,0,0,0.05)',
        animation: 'scaleUp 0.6s cubic-bezier(0.16, 1, 0.3, 1)',
        zIndex: 1,
      }}>

        {/* Header */}
        <div style={{ marginBottom: 32, textAlign: 'center' }}>
          <h1 style={{
            fontSize: 28,
            fontWeight: 800,
            color: C.text,
            marginBottom: 8,
            letterSpacing: '-0.5px'
          }}>
            Join SmartShelf
          </h1>
          <p style={{ fontSize: 15, color: C.subText }}>
            Create an account to manage your inventory
          </p>
        </div>

        {/* Error */}
        {error && (
          <div style={{
            background: C.redBg,
            border: `1px solid rgba(239, 68, 68, 0.3)`,
            borderRadius: 12,
            padding: '12px 16px',
            marginBottom: 24,
            color: C.red,
            fontSize: 14,
            fontWeight: 500,
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            animation: 'shake 0.4s ease',
          }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10"></circle>
              <line x1="12" y1="8" x2="12" y2="12"></line>
              <line x1="12" y1="16" x2="12.01" y2="16"></line>
            </svg>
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
            placeholder="John Doe"
            required
          />

          <Input
            label="Email Address"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@company.com"
            required
          />

          <div style={{ display: 'flex', gap: 16 }}>
            <div style={{ flex: 1 }}>
              <Input
                label="Password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                required
              />
            </div>
            <div style={{ flex: 1 }}>
              <Input
                label="Confirm"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="••••••••"
                required
              />
            </div>
          </div>

          <Select
            label="Account Role"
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
            onMouseEnter={() => setIsHoveringBtn(true)}
            onMouseLeave={() => setIsHoveringBtn(false)}
            style={{
              width: '100%',
              background: C.buttonGradient,
              border: 'none',
              borderRadius: 12,
              padding: '14px',
              color: '#ffffff',
              fontSize: 15,
              fontWeight: 600,
              cursor: loading ? 'not-allowed' : 'pointer',
              marginTop: 8,
              transition: 'all 0.3s ease',
              boxShadow: isHoveringBtn ? '0 12px 24px rgba(37, 99, 235, 0.4)' : C.buttonShadow,
              transform: isHoveringBtn && !loading ? 'translateY(-2px)' : 'none',
              opacity: loading ? 0.7 : 1,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
            }}
          >
            {loading ? (
              <svg style={{ animation: 'spin 1s linear infinite' }} width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="12" y1="2" x2="12" y2="6"></line>
                <line x1="12" y1="18" x2="12" y2="22"></line>
                <line x1="4.93" y1="4.93" x2="7.76" y2="7.76"></line>
                <line x1="16.24" y1="16.24" x2="19.07" y2="19.07"></line>
                <line x1="2" y1="12" x2="6" y2="12"></line>
                <line x1="18" y1="12" x2="22" y2="12"></line>
                <line x1="4.93" y1="19.07" x2="7.76" y2="16.24"></line>
                <line x1="16.24" y1="7.76" x2="19.07" y2="4.93"></line>
              </svg>
            ) : 'Create Account'}
          </button>
        </form>

        {/* Footer */}
        <div style={{
          marginTop: 32,
          textAlign: 'center',
          fontSize: 14,
          color: C.subText,
        }}>
          Already have an account?{' '}
          <span
            onClick={() => navigate('/login')}
            style={{
              color: '#3b82f6',
              fontWeight: 600,
              cursor: 'pointer',
              transition: 'color 0.2s ease',
            }}
            onMouseEnter={e => e.currentTarget.style.color = '#1d4ed8'}
            onMouseLeave={e => e.currentTarget.style.color = '#3b82f6'}
          >
            Sign in
          </span>
        </div>
      </div>

      {/* Global Animation Styles */}
      <style>{`
        @keyframes scaleUp {
          from { opacity: 0; transform: scale(0.95) translateY(20px); }
          to { opacity: 1; transform: scale(1) translateY(0); }
        }
        @keyframes spin {
          100% { transform: rotate(360deg); }
        }
        @keyframes shake {
          0%, 100% { transform: translateX(0); }
          25% { transform: translateX(-4px); }
          75% { transform: translateX(4px); }
        }
        input:-webkit-autofill,
        input:-webkit-autofill:hover, 
        input:-webkit-autofill:focus, 
        input:-webkit-autofill:active{
            -webkit-box-shadow: 0 0 0 30px #ffffff inset !important;
            -webkit-text-fill-color: #0f172a !important;
            transition: background-color 5000s ease-in-out 0s;
        }
      `}</style>
    </div>
  );
}