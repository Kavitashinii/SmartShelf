// src/App.js
import { BrowserRouter, Routes, Route, NavLink, Navigate } from 'react-router-dom';
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Dashboard from './pages/Dashboard';
import Inventory from './pages/Inventory';
import Alerts from './pages/Alerts';
import History from './pages/History';
import Analytics from './pages/Analytics';
import ZoneConfig from './pages/ZoneConfig';
import ProfileManagement from './pages/ProfileManagement';
import Login from './pages/Login';
import Signup from './pages/Signup';
import { logout, getCurrentUserFromStorage, clearAuthData } from './api/api';
import './index.css';

/* ─── Solid Premium Minimalist Theme (Darker Accents) ─── */
const T = {
  pageBg: '#f8fafc',
  sidebarBg: '#ffffff',
  text:   '#0f172a',
  sub:    '#475569',
  border: '#e2e8f0',
  muted:  '#f1f5f9',
  
  green:  '#047857',
  red:    '#b91c1c',
  blue:   '#1d4ed8',
  amber:  '#b45309',
  violet: '#6d28d9',
};

/* ─── Global styles ─────────────────────────────────────────── */
const GlobalStyles = () => (
  <style>{`
    @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;500;600;700&display=swap');

    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

    html, body, #root {
      height: 100%;
      background: ${T.pageBg};
      font-family: 'Plus Jakarta Sans', sans-serif;
      color: ${T.text};
      -webkit-font-smoothing: antialiased;
    }

    @keyframes spin {
      to { transform: rotate(360deg); }
    }
    @keyframes fadeIn {
      from { opacity: 0; }
      to   { opacity: 1; }
    }
    @keyframes slideIn {
      from { opacity: 0; transform: translateX(-12px); }
      to   { opacity: 1; transform: translateX(0); }
    }

    /* Sidebar nav links */
    .nav-link {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 10px 14px;
      border-radius: 10px;
      text-decoration: none;
      font-size: 14px;
      font-weight: 600;
      color: ${T.sub};
      transition: all .2s ease;
      animation: slideIn .3s ease both;
    }
    .nav-link:hover {
      background: ${T.muted};
      color: ${T.text};
    }
    .nav-link.active {
      background: ${T.blue};
      color: #ffffff;
      box-shadow: 0 4px 10px rgba(29, 78, 216, 0.25);
    }
    .nav-link.active span {
      opacity: 1 !important;
    }

    /* Scrollbar styling */
    ::-webkit-scrollbar { width: 8px; }
    ::-webkit-scrollbar-track { background: transparent; }
    ::-webkit-scrollbar-thumb { background: #cbd5e1; borderRadius: 99px; border: 2px solid ${T.pageBg}; }
    ::-webkit-scrollbar-thumb:hover { background: #94a3b8; }
  `}</style>
);

/* ─── Sidebar ────────────────────────────────────────────────── */
const Sidebar = ({ user, onLogout }) => {
  const navigate = useNavigate();

  const handleLogout = async () => {
    try {
      await logout();
    } catch (_) {}
    clearAuthData();
    onLogout();
    navigate('/login');
  };

  const initials = () => {
    if (user?.user_metadata?.full_name) return user.user_metadata.full_name.charAt(0).toUpperCase();
    if (user?.email) return user.email.charAt(0).toUpperCase();
    return 'U';
  };

  const name = () => {
    if (user?.user_metadata?.full_name) return user.user_metadata.full_name;
    if (user?.email) return user.email.split('@')[0];
    return 'User';
  };

  const role = () =>
    user?.user_metadata?.role === 'owner' ? 'Store Owner' : 'Staff';

  const isOwner = user?.user_metadata?.role === 'owner';

  const links = [
    { to: '/',            label: 'Dashboard' },
    { to: '/inventory',   label: 'Inventory' },
    { to: '/alerts',      label: 'Alerts' },
    { to: '/history',     label: 'History' },
    { to: '/analytics',   label: 'Analytics' },
    ...(isOwner ? [{ to: '/zone-config', label: 'Zone Config' }] : []),
    { to: '/profile',     label: 'Profile Management' },
  ];

  return (
    <aside style={{
      width: 260,
      background: T.sidebarBg,
      borderRight: `1px solid ${T.border}`,
      padding: '32px 20px 24px',
      display: 'flex',
      flexDirection: 'column',
      position: 'fixed',
      height: '100vh',
      overflowY: 'auto',
      zIndex: 10,
    }}>

      {/* Wordmark */}
      <div style={{ paddingLeft: 14, marginBottom: 40 }}>
        <div style={{
          fontFamily: 'Plus Jakarta Sans, sans-serif',
          fontSize: 22,
          fontWeight: 800,
          color: T.text,
          letterSpacing: -0.5,
        }}>
          SmartShelf
        </div>
        <div style={{ 
          fontSize: 11, 
          color: T.sub, 
          letterSpacing: 1.2, 
          textTransform: 'uppercase', 
          marginTop: 4,
          fontWeight: 700,
        }}>
          Inventory Platform
        </div>
      </div>

      {/* User card */}
      <div style={{
        background: '#ffffff',
        border: `1px solid ${T.border}`,
        borderRadius: 12,
        padding: '12px 14px',
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        marginBottom: 32,
        boxShadow: '0 2px 4px rgba(0,0,0,0.02)',
      }}>
        <div style={{
          width: 40, height: 40,
          borderRadius: '50%',
          background: T.text,
          color: '#ffffff',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontFamily: 'Plus Jakarta Sans, sans-serif',
          fontSize: 16, fontWeight: 700,
          flexShrink: 0,
        }}>
          {initials()}
        </div>
        <div style={{ overflow: 'hidden' }}>
          <div style={{
            fontSize: 14, fontWeight: 700, color: T.text,
            whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
          }}>
            {name()}
          </div>
          <div style={{ fontSize: 12, color: T.sub, marginTop: 2, fontWeight: 500 }}>{role()}</div>
        </div>
      </div>

      {/* Section label */}
      <div style={{
        fontSize: 11, fontWeight: 700,
        color: T.sub, letterSpacing: 1.2,
        textTransform: 'uppercase',
        paddingLeft: 14,
        marginBottom: 12,
      }}>
        Navigation
      </div>

      {/* Nav links */}
      <nav style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        {links.map(({ to, label }, i) => (
          <NavLink
            key={to}
            to={to}
            end
            className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
            style={{ animationDelay: `${i * 40}ms` }}
          >
            <span style={{
              width: 6, height: 6,
              borderRadius: '50%',
              background: 'currentColor',
              display: 'inline-block',
              flexShrink: 0,
              opacity: 0.4,
            }} />
            {label}
          </NavLink>
        ))}
      </nav>

      {/* Divider */}
      <div style={{ flex: 1 }} />
      <div style={{ height: 1, background: T.border, margin: '20px 0' }} />

      {/* Logout */}
      <button
        onClick={handleLogout}
        style={{
          width: '100%',
          padding: '10px 14px',
          background: '#ffffff',
          border: `1px solid ${T.border}`,
          borderRadius: 10,
          color: T.text,
          cursor: 'pointer',
          fontSize: 13, fontWeight: 600,
          fontFamily: 'Plus Jakarta Sans, sans-serif',
          display: 'flex', alignItems: 'center', gap: 8,
          transition: 'all .2s ease',
          boxShadow: '0 1px 2px rgba(0,0,0,0.02)'
        }}
        onMouseEnter={e => {
          e.currentTarget.style.background = '#fef2f2';
          e.currentTarget.style.borderColor = '#fecaca';
          e.currentTarget.style.color = T.red;
        }}
        onMouseLeave={e => {
          e.currentTarget.style.background = '#ffffff';
          e.currentTarget.style.borderColor = T.border;
          e.currentTarget.style.color = T.text;
        }}
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path>
          <polyline points="16 17 21 12 16 7"></polyline>
          <line x1="21" y1="12" x2="9" y2="12"></line>
        </svg>
        Sign out
      </button>
    </aside>
  );
};

/* ─── App Loading Spinner ────────────────────────────────────── */
const AppLoader = () => (
  <>
    <GlobalStyles />
    <div style={{
      display: 'flex', justifyContent: 'center', alignItems: 'center',
      height: '100vh', background: T.pageBg,
    }}>
      <div style={{ textAlign: 'center', animation: 'fadeIn .4s ease' }}>
        <div style={{
          fontFamily: 'Plus Jakarta Sans, sans-serif',
          fontSize: 24, fontWeight: 800,
          color: T.text, marginBottom: 24,
          letterSpacing: -0.5,
        }}>
          SmartShelf
        </div>
        <div style={{
          width: 32, height: 32, margin: '0 auto',
          border: `3px solid ${T.border}`,
          borderTop: `3px solid ${T.text}`,
          borderRadius: '50%',
          animation: 'spin 1s linear infinite',
        }} />
        <p style={{ color: T.sub, fontSize: 13, marginTop: 16, fontWeight: 600 }}>Loading…</p>
      </div>
    </div>
  </>
);

/* ─── Main App ───────────────────────────────────────────────── */
function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('smartShelfToken');
    const storedUser = getCurrentUserFromStorage();
    if (token && storedUser) {
      setIsAuthenticated(true);
      setUser(storedUser);
    }
    setLoading(false);
  }, []);

  if (loading) return <AppLoader />;

  return (
    <>
      <GlobalStyles />
      <BrowserRouter>
        <Routes>
          {/* Public */}
          <Route path="/login"  element={<Login  onLogin={(u) => { setIsAuthenticated(true); setUser(u); }} />} />
          <Route path="/signup" element={<Signup />} />

          {/* Protected */}
          <Route path="/*" element={
            isAuthenticated ? (
              <div style={{ display: 'flex', minHeight: '100vh', background: T.pageBg }}>
                <Sidebar user={user} onLogout={() => { setIsAuthenticated(false); setUser(null); }} />

                {/* Main content */}
                <main style={{
                  flex: 1,
                  marginLeft: 260,
                  minHeight: '100vh',
                  overflowY: 'auto',
                  background: T.pageBg,
                }}>
                  <div style={{ padding: '40px 48px 60px' }}>
                    <Routes>
                      <Route path="/"           element={<Dashboard />} />
                      <Route path="/inventory"  element={<Inventory />} />
                      <Route path="/alerts"     element={<Alerts />} />
                      <Route path="/history"    element={<History />} />
                      <Route path="/analytics"  element={<Analytics />} />
                      <Route 
                        path="/zone-config" 
                        element={user?.user_metadata?.role === 'owner' ? <ZoneConfig /> : <Navigate to="/" replace />} 
                      />
                      <Route 
                        path="/profile" 
                        element={<ProfileManagement user={user} />} 
                      />
                      <Route path="*"           element={<Navigate to="/" replace />} />
                    </Routes>
                  </div>
                </main>
              </div>
            ) : (
              <Navigate to="/login" replace />
            )
          } />
        </Routes>
      </BrowserRouter>
    </>
  );
}

export default App;