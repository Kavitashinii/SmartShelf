// src/pages/ZoneConfig.jsx
import { useEffect, useState } from 'react';
import { getProducts, updateProductName, updateProductThreshold } from '../api/api';
import { onZoneConfigUpdate } from '../api/api';

/* ─── Design tokens ─── */
const T = {
  page:   '#eef2f5',
  card:   '#ffffff',
  text:   '#1a2634',
  sub:    '#5b6e8c',
  border: '#e2e8f0',
  muted:  '#eef2f6',
  green:  '#2b6e5c',
  red:    '#b33a3a',
  blue:   '#2c5f8a',
  amber:  '#a4662a',
  violet: '#5b4b8a',
};

const Badge = ({ color, children }) => (
  <span style={{
    background: color + '15',
    color: color,
    border: `1px solid ${color}33`,
    borderRadius: 99,
    padding: '4px 12px',
    fontSize: 11,
    fontWeight: 600,
  }}>
    {children}
  </span>
);

const Btn = ({ children, color = T.blue, onClick, small, outline }) => (
  <button
    onClick={onClick}
    style={{
      background: outline ? 'transparent' : color + '15',
      border: `1px solid ${color}66`,
      color: color,
      borderRadius: 8,
      padding: small ? '6px 14px' : '10px 20px',
      fontSize: small ? 12 : 13,
      fontWeight: 600,
      cursor: 'pointer',
      fontFamily: 'Plus Jakarta Sans, sans-serif',
      transition: 'all 0.2s ease',
    }}
    onMouseEnter={e => e.currentTarget.style.background = color + '25'}
    onMouseLeave={e => e.currentTarget.style.background = outline ? 'transparent' : color + '15'}
  >
    {children}
  </button>
);

// Zone Card Component
const ZoneCard = ({ zone, onUpdateName, onUpdateThreshold, isSaving }) => {
  const [isEditingName, setIsEditingName] = useState(false);
  const [editName, setEditName] = useState(zone.name);
  const [editThreshold, setEditThreshold] = useState(zone.threshold);

  const handleSaveName = async () => {
    if (editName.trim() === '') return;
    await onUpdateName(zone.id, editName);
    setIsEditingName(false);
  };

  const handleSaveThreshold = async () => {
    if (editThreshold < 1) return;
    await onUpdateThreshold(zone.id, editThreshold);
  };

  const isLow = zone.current_stock <= zone.threshold;

  return (
    <div style={{
      background: T.card,
      border: `1px solid ${T.border}`,
      borderRadius: 16,
      padding: 20,
      transition: 'all 0.2s ease',
    }}>
      {/* Zone Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <div style={{
          background: T.blue + '15',
          color: T.blue,
          padding: '4px 12px',
          borderRadius: 20,
          fontSize: 12,
          fontWeight: 600,
        }}>
          Zone {zone.zone_id}
        </div>
        <Badge color={isLow ? T.red : T.green}>
          {isLow ? 'Low Stock' : 'In Stock'}
        </Badge>
      </div>

      {/* Product Name */}
      <div style={{ marginBottom: 20 }}>
        <label style={{ fontSize: 11, fontWeight: 600, color: T.sub, textTransform: 'uppercase', letterSpacing: 0.5, display: 'block', marginBottom: 6 }}>
          Product Name
        </label>
        {isEditingName ? (
          <div style={{ display: 'flex', gap: 8 }}>
            <input
              type="text"
              value={editName}
              onChange={e => setEditName(e.target.value)}
              style={{
                flex: 1,
                background: T.muted,
                border: `1px solid ${T.border}`,
                borderRadius: 8,
                padding: '10px 12px',
                fontSize: 14,
                fontWeight: 600,
                color: T.text,
                outline: 'none',
              }}
              autoFocus
            />
            <Btn small color={T.green} onClick={handleSaveName} disabled={isSaving}>Save</Btn>
            <Btn small color={T.sub} outline onClick={() => { setIsEditingName(false); setEditName(zone.name); }}>Cancel</Btn>
          </div>
        ) : (
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 16, fontWeight: 700, color: T.text }}>{zone.name}</span>
            <Btn small color={T.blue} outline onClick={() => setIsEditingName(true)}>Edit</Btn>
          </div>
        )}
      </div>

      {/* Stock Info */}
      <div style={{ marginBottom: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
          <span style={{ fontSize: 13, color: T.sub }}>Current Stock</span>
          <span style={{ fontSize: 18, fontWeight: 700, color: isLow ? T.red : T.text }}>
            {zone.current_stock}
          </span>
        </div>
        <div style={{
          background: T.muted,
          borderRadius: 8,
          height: 6,
          overflow: 'hidden'
        }}>
          <div style={{
            width: `${Math.min(100, (zone.current_stock / 10) * 100)}%`,
            height: '100%',
            background: isLow ? T.red : T.green,
            borderRadius: 8,
          }} />
        </div>
      </div>

      {/* Threshold Setting */}
      <div>
        <label style={{ fontSize: 11, fontWeight: 600, color: T.sub, textTransform: 'uppercase', letterSpacing: 0.5, display: 'block', marginBottom: 6 }}>
          Alert Threshold
        </label>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <input
            type="number"
            min="1"
            max="20"
            value={editThreshold}
            onChange={e => setEditThreshold(parseInt(e.target.value))}
            style={{
              width: 80,
              background: T.muted,
              border: `1px solid ${T.border}`,
              borderRadius: 8,
              padding: '8px 12px',
              fontSize: 14,
              fontWeight: 600,
              color: T.text,
              textAlign: 'center',
              outline: 'none',
            }}
          />
          <Btn small color={T.blue} onClick={handleSaveThreshold} disabled={isSaving}>Save</Btn>
          <span style={{ fontSize: 12, color: T.sub, marginLeft: 'auto' }}>
            Alert when stock ≤ {editThreshold}
          </span>
        </div>
      </div>
    </div>
  );
};

export default function ZoneConfig() {
  const [zones, setZones] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState(null);

  const loadZones = async () => {
    try {
      const res = await getProducts();
      const sorted = res.data.sort((a, b) => a.zone_id - b.zone_id);
      setZones(sorted);
    } catch (err) {
      console.error('Failed to load zones:', err);
      showToast('Failed to load zones', T.red);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadZones();
    
    // Listen for real-time updates
    if (typeof onZoneConfigUpdate === 'function') {
      onZoneConfigUpdate((update) => {
        if (update.type === 'name') {
          setZones(prev => prev.map(z => 
            z.id === update.id ? { ...z, name: update.name } : z
          ));
          showToast(`Zone name updated to "${update.name}"`, T.green);
        } else if (update.type === 'threshold') {
          setZones(prev => prev.map(z => 
            z.id === update.id ? { ...z, threshold: update.threshold } : z
          ));
          showToast(`Threshold updated to ${update.threshold}`, T.blue);
        }
      });
    }
  }, []);

  const showToast = (msg, color) => {
    setToast({ msg, color });
    setTimeout(() => setToast(null), 3000);
  };

  const handleUpdateName = async (id, newName) => {
    setSaving(true);
    try {
      await updateProductName(id, newName);
      showToast('Product name updated successfully!', T.green);
      loadZones(); // Refresh
    } catch (err) {
      console.error('Failed to update name:', err);
      showToast('Failed to update name', T.red);
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateThreshold = async (id, newThreshold) => {
    setSaving(true);
    try {
      await updateProductThreshold(id, newThreshold);
      showToast(`Threshold updated to ${newThreshold}`, T.green);
      loadZones(); // Refresh
    } catch (err) {
      console.error('Failed to update threshold:', err);
      showToast('Failed to update threshold', T.red);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '60vh' }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{
            border: `2px solid ${T.border}`,
            borderTop: `2px solid ${T.blue}`,
            borderRadius: '50%',
            width: 32,
            height: 32,
            animation: 'spin 1s linear infinite',
            margin: '0 auto 14px',
          }} />
          <p style={{ color: T.sub }}>Loading zone configuration...</p>
        </div>
      </div>
    );
  }

  return (
    <div>
      {/* Toast */}
      {toast && (
        <div style={{
          position: 'fixed',
          top: 24,
          right: 24,
          zIndex: 999,
          background: T.card,
          border: `1px solid ${toast.color}66`,
          borderRadius: 10,
          padding: '12px 20px',
          color: toast.color,
          fontWeight: 600,
          fontSize: 13,
          boxShadow: '0 4px 16px rgba(0,0,0,.08)',
          animation: 'fadeUp 0.3s ease',
        }}>
          {toast.msg}
        </div>
      )}

      {/* Header */}
      <div style={{ marginBottom: 28 }}>
        <h1 style={{ fontSize: 26, fontWeight: 800, color: T.text, marginBottom: 6, letterSpacing: -0.5 }}>
          Zone Configuration
        </h1>
        <p style={{ color: T.sub, fontSize: 13 }}>
          Manage product names and alert thresholds for all shelf zones
        </p>
      </div>



      {/* Zones Grid */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(2, 1fr)',
        gap: 20,
      }}>
        {zones.map(zone => (
          <ZoneCard
            key={zone.id}
            zone={zone}
            onUpdateName={handleUpdateName}
            onUpdateThreshold={handleUpdateThreshold}
            isSaving={saving}
          />
        ))}
      </div>



      <style>{`
        @keyframes spin {
          to { transform: rotate(360deg); }
        }
        @keyframes fadeUp {
          from { opacity: 0; transform: translateY(12px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
}