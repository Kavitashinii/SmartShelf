// src/pages/ProfileManagement.jsx
import React, { useState, useEffect } from 'react';
import { getUsers, deleteUser, updateProfile } from '../api/api';

/* ─────────────────────────────────────────
   DESIGN TOKENS (Matching Dashboard)
───────────────────────────────────────── */
const T = {
  page:    '#f4f6f9',
  card:    '#ffffff',
  text:    '#111827',
  sub:     '#6b7280',
  border:  '#e5e7eb',
  muted:   '#f9fafb',
  hover:   '#f3f4f6',
  blue:    '#1d4ed8',
  blueSoft:'#eff6ff',
  green:   '#15803d',
  red:     '#b91c1c',
  amber:   '#b45309',
};

const Card = ({ children, style = {}, className = "" }) => (
  <div className={className} style={{ background: T.card, border: `1px solid ${T.border}`, borderRadius: 16, padding: 24, boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.02)', ...style }}>
    {children}
  </div>
);

const Badge = ({ children, color = T.blue }) => (
  <span style={{
    display: 'inline-block', fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em',
    padding: '4px 10px', borderRadius: 6, color, background: color + '15', border: `1px solid ${color}30`
  }}>{children}</span>
);

export default function ProfileManagement({ user }) {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  
  // Edit Profile state
  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState(user?.user_metadata?.full_name || 'Admin');
  const [savingName, setSavingName] = useState(false);

  const myRole = user?.user_metadata?.role || 'staff';
  const isOwner = myRole === 'owner';
  const displayRole = isOwner ? 'Store Owner' : 'Staff';

  const fetchUsers = async () => {
    if (!isOwner) return; // Staff don't fetch users
    try {
      setLoading(true);
      const res = await getUsers();
      setUsers(res.data || []);
    } catch (err) {
      setError('Failed to load users.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, [isOwner]);

  const handleDelete = async (id, email) => {
    if (id === user.id) {
      alert("You cannot delete your own account.");
      return;
    }
    if (window.confirm(`Are you sure you want to remove ${email}? They will lose access immediately.`)) {
      try {
        await deleteUser(id);
        setUsers(users.filter(u => u.id !== id));
      } catch (err) {
        alert(err.response?.data?.error || 'Failed to delete user');
      }
    }
  };

  const handleSaveName = async () => {
    setSavingName(true);
    try {
      await updateProfile(editName);
      // Update local storage so changes reflect immediately without logout
      const storedUser = JSON.parse(localStorage.getItem('smartShelfUser'));
      storedUser.user_metadata = { ...storedUser.user_metadata, full_name: editName };
      localStorage.setItem('smartShelfUser', JSON.stringify(storedUser));
      
      setIsEditing(false);
      // Optionally trigger a page reload or state update in App.js to refresh the sidebar name,
      // but for now, they'll see it here and it will persist.
      window.location.reload(); 
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to update name');
    } finally {
      setSavingName(false);
    }
  };

  return (
    <div style={{ paddingBottom: 56 }}>
      <style>{`
        @keyframes fadeUp { from { opacity:0; transform:translateY(12px); } to { opacity:1; transform:translateY(0); } }
        .anim { animation: fadeUp 0.4s ease both; }
        .input-field { width: 100%; padding: 12px 16px; border-radius: 10px; border: 1.5px solid ${T.border}; font-size: 14px; outline: none; transition: all 0.2s; background: ${T.muted}; }
        .input-field:focus { border-color: ${T.blue}; background: #fff; box-shadow: 0 0 0 3px ${T.blueSoft}; }
        .btn { padding: 12px 24px; border-radius: 10px; font-weight: 600; font-size: 14px; cursor: pointer; transition: all 0.15s; border: none; }
        .btn-primary { background: ${T.blue}; color: #fff; }
        .btn-primary:hover { background: #1e3a8a; }
        .btn-primary:disabled { opacity: 0.6; cursor: not-allowed; }
        .btn-secondary { background: ${T.muted}; color: ${T.text}; border: 1px solid ${T.border}; }
        .btn-secondary:hover { background: ${T.hover}; }
        .btn-danger { background: ${T.redSoft}; color: ${T.red}; padding: 8px 16px; font-size: 13px; }
        .btn-danger:hover { background: ${T.red}; color: #fff; }
        .row-hover:hover { background: ${T.hover}; }
      `}</style>

      {/* HEADER */}
      <div className="anim" style={{ marginBottom: 32 }}>
        <h1 style={{ fontSize: 28, fontWeight: 800, color: T.text, letterSpacing: '-0.02em', marginBottom: 6 }}>
          Profile Management
        </h1>
        <p style={{ fontSize: 15, color: T.sub }}>
          {isOwner ? 'Manage your account details and store staff access.' : 'View and update your personal account details.'}
        </p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 24, alignItems: 'start' }}>
        
        {/* MY PROFILE CARD */}
        <div className="anim" style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          <Card style={{ borderTop: `4px solid ${T.blue}` }}>
            <div style={{ marginBottom: 24, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div>
                <div style={{ fontSize: 18, fontWeight: 700, color: T.text }}>My Profile</div>
                <div style={{ fontSize: 14, color: T.sub, marginTop: 4 }}>Your personal account details</div>
              </div>
              {!isEditing && (
                <button className="btn btn-secondary" style={{ padding: '8px 16px', fontSize: 13 }} onClick={() => setIsEditing(true)}>
                  Edit Name
                </button>
              )}
            </div>
            
            <div style={{ display: 'flex', alignItems: 'center', gap: 20, marginBottom: 24 }}>
              <div style={{ width: 72, height: 72, borderRadius: '50%', background: T.muted, border: `1px solid ${T.border}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 24, fontWeight: 800, color: T.blue }}>
                {(user?.user_metadata?.full_name || 'A').charAt(0).toUpperCase()}
              </div>
              <div style={{ flex: 1 }}>
                {isEditing ? (
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <input 
                      type="text" 
                      className="input-field" 
                      value={editName} 
                      onChange={e => setEditName(e.target.value)} 
                      style={{ padding: '8px 12px' }}
                      autoFocus
                    />
                  </div>
                ) : (
                  <div style={{ fontSize: 20, fontWeight: 700, color: T.text }}>
                    {user?.user_metadata?.full_name || 'User'}
                  </div>
                )}
                
                <div style={{ fontSize: 14, color: T.sub, marginTop: 4 }}>{user?.email}</div>
                <div style={{ marginTop: 8 }}><Badge color={isOwner ? T.blue : T.green}>{displayRole}</Badge></div>
              </div>
            </div>

            {isEditing && (
              <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end', borderTop: `1px solid ${T.border}`, paddingTop: 16 }}>
                <button className="btn btn-secondary" onClick={() => setIsEditing(false)}>Cancel</button>
                <button className="btn btn-primary" onClick={handleSaveName} disabled={savingName || !editName.trim()}>
                  {savingName ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            )}
          </Card>
        </div>

        {/* STAFF LIST CARD (OWNERS ONLY) */}
        {isOwner && (
          <Card className="anim" style={{ animationDelay: '0.1s', padding: 0, overflow: 'hidden' }}>
            <div style={{ padding: '24px 24px 20px', borderBottom: `1px solid ${T.border}`, display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#fafafa' }}>
              <div>
                <div style={{ fontSize: 18, fontWeight: 700, color: T.text }}>Active Users</div>
                <div style={{ fontSize: 14, color: T.sub, marginTop: 4 }}>Manage who has access to this dashboard</div>
              </div>
              <Badge color={T.blue}>{users.length} Total</Badge>
            </div>
            
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                <thead>
                  <tr>
                    <th style={{ padding: '16px 24px', fontSize: 12, fontWeight: 600, color: T.sub, textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: `1px solid ${T.border}` }}>User</th>
                    <th style={{ padding: '16px 24px', fontSize: 12, fontWeight: 600, color: T.sub, textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: `1px solid ${T.border}` }}>Role</th>
                    <th style={{ padding: '16px 24px', fontSize: 12, fontWeight: 600, color: T.sub, textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: `1px solid ${T.border}`, textAlign: 'right' }}>Accessible Pages</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr><td colSpan={3} style={{ padding: 32, textAlign: 'center', color: T.sub }}>Loading users...</td></tr>
                  ) : error ? (
                    <tr><td colSpan={3} style={{ padding: 32, textAlign: 'center', color: T.red }}>{error}</td></tr>
                  ) : users.length === 0 ? (
                    <tr><td colSpan={3} style={{ padding: 32, textAlign: 'center', color: T.sub }}>No users found.</td></tr>
                  ) : (
                    users.map((u) => {
                      const uRole = u.user_metadata?.role || 'staff';
                      const uName = u.user_metadata?.full_name || 'Unknown User';
                      const isMe = u.id === user.id;
                      return (
                        <tr key={u.id} className="row-hover" style={{ borderBottom: `1px solid ${T.border}`, transition: 'background 0.15s' }}>
                          <td style={{ padding: '16px 24px' }}>
                            <div style={{ fontWeight: 600, color: T.text, fontSize: 15, display: 'flex', alignItems: 'center', gap: 8 }}>
                              {uName}
                              {isMe && <span style={{ fontSize: 11, background: T.muted, padding: '2px 8px', borderRadius: 99, color: T.sub, border: `1px solid ${T.border}` }}>You</span>}
                            </div>
                            <div style={{ fontSize: 13, color: T.sub, marginTop: 2 }}>{u.email}</div>
                            <div style={{ fontSize: 11, color: T.sub, marginTop: 6 }}>Added: {new Date(u.created_at).toLocaleDateString()}</div>
                          </td>
                          <td style={{ padding: '16px 24px' }}>
                            <Badge color={uRole === 'owner' ? T.blue : T.green}>
                              {uRole === 'owner' ? 'Owner' : 'Staff'}
                            </Badge>
                          </td>
                          <td style={{ padding: '16px 24px', textAlign: 'right', fontSize: 13, color: T.sub, lineHeight: 1.5 }}>
                            {uRole === 'owner' ? (
                              <span>All Pages <br/><span style={{ fontSize: 11 }}>(Includes Zone Config & Profile)</span></span>
                            ) : (
                              <span>Dashboard, Inventory, <br/>Alerts, History, Analytics</span>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}
