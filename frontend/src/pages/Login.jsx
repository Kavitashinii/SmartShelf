// src/pages/Login.jsx
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { login, setAuthData } from '../api/api';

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
    <div style={{ marginBottom: 20 }}>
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
          padding: '14px 16px',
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

export default function Login({ onLogin }) {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [isHoveringBtn, setIsHoveringBtn] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const response = await login(email, password);
      if (response.data.success) {
        setAuthData(response.data.session.access_token, response.data.user);
        onLogin(response.data.user);
        navigate('/');
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Login failed');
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
      padding: 20,
      position: 'relative',
      overflow: 'hidden',
    }}>
      {/* Decorative Orbs */}
      <div style={{
        position: 'absolute', top: '-10%', left: '-10%', width: 500, height: 500,
        background: 'radial-gradient(circle, rgba(59, 130, 246, 0.1) 0%, transparent 70%)',
        filter: 'blur(60px)', zIndex: 0, pointerEvents: 'none'
      }} />
      <div style={{
        position: 'absolute', bottom: '-20%', right: '-10%', width: 600, height: 600,
        background: 'radial-gradient(circle, rgba(139, 92, 246, 0.08) 0%, transparent 70%)',
        filter: 'blur(80px)', zIndex: 0, pointerEvents: 'none'
      }} />

      <div style={{
        width: '100%',
        maxWidth: 440,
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
          <div style={{ 
            width: 48, height: 48, borderRadius: 14, 
            background: 'linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            margin: '0 auto 20px',
            boxShadow: '0 8px 16px rgba(37, 99, 235, 0.3)',
            animation: 'float 6s ease-in-out infinite'
          }}>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 2L2 7l10 5 10-5-10-5z" />
              <path d="M2 17l10 5 10-5" />
              <path d="M2 12l10 5 10-5" />
            </svg>
          </div>
          <h1 style={{
            fontSize: 28,
            fontWeight: 800,
            color: C.text,
            marginBottom: 8,
            letterSpacing: '-0.5px'
          }}>
            Welcome Back
          </h1>
          <p style={{ fontSize: 15, color: C.subText }}>
            Sign in to your SmartShelf system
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
            label="Email Address"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@company.com"
            required
          />
          <Input
            label="Password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            required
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
              marginTop: 12,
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
            ) : 'Sign In'}
          </button>
        </form>

        {/* Footer */}
        <div style={{
          marginTop: 32,
          textAlign: 'center',
          fontSize: 14,
          color: C.subText,
        }}>
          Don’t have an account?{' '}
          <span
            onClick={() => navigate('/signup')}
            style={{
              color: '#3b82f6',
              fontWeight: 600,
              cursor: 'pointer',
              transition: 'color 0.2s ease',
            }}
            onMouseEnter={e => e.currentTarget.style.color = '#1d4ed8'}
            onMouseLeave={e => e.currentTarget.style.color = '#3b82f6'}
          >
            Create one now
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
        @keyframes float {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-8px); }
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