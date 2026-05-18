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

/* ─── Design tokens — EXACTLY matching Dashboard.jsx palette ─── */
const T = {
  page:   '#eef2f5',           // soft cool gray background
  card:   '#dae5ee',           // clean white for sidebar
  text:   '#1a2634',           // deep slate for text
  sub:    '#5b6e8c',           // muted blue-gray for secondary
  border: '#e2e8f0',           // soft border
  muted:  '#eef2f6',           // subtle background
  
  // Accent colors from dashboard
  green:  '#2b6e5c',
  red:    '#b33a3a',
  blue:   '#2c5f8a',
  amber:  '#a4662a',
  violet: '#5b4b8a',
};

/* ─── Global styles ─────────────────────────────────────────── */
const GlobalStyles = () => (
  <style>{`
    @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;500&display=swap');

    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

    html, body, #root {
      height: 100%;
      background: ${T.page};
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
      font-weight: 500;
      color: ${T.sub};
      transition: all .2s ease;
      animation: slideIn .3s ease both;
    }
    .nav-link:hover {
      background: ${T.muted};
      color: ${T.text};
    }
    .nav-link.active {
      background: ${T.text};
      color: ${T.card};
      font-weight: 600;
    }

    /* Scrollbar styling */
    ::-webkit-scrollbar { width: 6px; }
    ::-webkit-scrollbar-track { background: transparent; }
    ::-webkit-scrollbar-thumb { background: ${T.border}; borderRadius: 99px; }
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
      background: T.card,
      borderRight: `1px solid ${T.border}`,
      padding: '32px 20px 24px',
      display: 'flex',
      flexDirection: 'column',
      position: 'fixed',
      height: '100vh',
      overflowY: 'auto',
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
          fontSize: 10, 
          color: T.sub, 
          letterSpacing: 1.2, 
          textTransform: 'uppercase', 
          marginTop: 4,
          fontWeight: 600,
        }}>
          Inventory Platform
        </div>
      </div>

      {/* User card */}
      <div style={{
        background: T.muted,
        border: `1px solid ${T.border}`,
        borderRadius: 12,
        padding: '12px 14px',
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        marginBottom: 32,
      }}>
        <div style={{
          width: 40, height: 40,
          borderRadius: '50%',
          background: T.text,
          color: T.card,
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
          <div style={{ fontSize: 11, color: T.sub, marginTop: 2, fontWeight: 500 }}>{role()}</div>
        </div>
      </div>

      {/* Section label */}
      <div style={{
        fontSize: 10, fontWeight: 700,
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
              opacity: 0.5,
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
          background: 'transparent',
          border: `1px solid ${T.border}`,
          borderRadius: 10,
          color: T.sub,
          cursor: 'pointer',
          fontSize: 13, fontWeight: 600,
          fontFamily: 'Plus Jakarta Sans, sans-serif',
          display: 'flex', alignItems: 'center', gap: 8,
          transition: 'all .2s ease',
        }}
        onMouseEnter={e => {
          e.currentTarget.style.background = '#fdf0f0';
          e.currentTarget.style.borderColor = '#f0d8d8';
          e.currentTarget.style.color = T.red;
        }}
        onMouseLeave={e => {
          e.currentTarget.style.background = 'transparent';
          e.currentTarget.style.borderColor = T.border;
          e.currentTarget.style.color = T.sub;
        }}
      >
        <span style={{ fontSize: 14 }}>→</span>
        Sign out
      </button>

      {/* Version */}
      <div style={{
        fontSize: 10, color: T.border,
        textAlign: 'center', marginTop: 16,
        fontFamily: 'JetBrains Mono, monospace',
        letterSpacing: 1,
      }}>
        v1.0.0
      </div>
    </aside>
  );
};

/* ─── App Loading Spinner ────────────────────────────────────── */
const AppLoader = () => (
  <>
    <GlobalStyles />
    <div style={{
      display: 'flex', justifyContent: 'center', alignItems: 'center',
      height: '100vh', background: T.page,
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
          border: `2px solid ${T.border}`,
          borderTop: `2px solid ${T.text}`,
          borderRadius: '50%',
          animation: 'spin 1s linear infinite',
        }} />
        <p style={{ color: T.sub, fontSize: 13, marginTop: 16, fontWeight: 500 }}>Loading…</p>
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
              <div style={{ display: 'flex', minHeight: '100vh', background: T.page }}>
                <Sidebar user={user} onLogout={() => { setIsAuthenticated(false); setUser(null); }} />

                {/* Main content */}
                <main style={{
                  flex: 1,
                  marginLeft: 260,
                  minHeight: '100vh',
                  overflowY: 'auto',
                  background: T.page,
                }}>
                  {/* Top rule */}
                  <div style={{
                    height: 3,
                    background: `linear-gradient(90deg, ${T.blue}, transparent)`,
                  }} />

                  <div style={{ padding: '40px 40px 60px' }}>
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