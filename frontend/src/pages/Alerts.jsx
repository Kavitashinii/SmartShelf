// src/pages/Alerts.jsx
import { useEffect, useState } from 'react';
import { getAlerts } from '../api/api';

/* ─── Premium Solid Minimalist Theme ─── */
const T = {
  card:   '#ffffff',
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

/* ─── Helpers ─── */
const parseDate = (d) => {
  if (!d) return new Date();
  let s = String(d);
  if (s.includes('T') && !s.endsWith('Z') && !s.match(/[+-]\d{2}:?\d{2}$/)) {
    s += 'Z';
  }
  return new Date(s);
};

/* ─── Badge ─── */
const Badge = ({ color, children }) => (
  <span style={{
    fontSize: 11,
    fontWeight: 700,
    padding: '4px 10px',
    borderRadius: 6,
    background: color + '15',
    color: color,
    letterSpacing: 0.5,
  }}>
    {children}
  </span>
);

/* ─── Active Alert Card ─── */
const ActiveAlertCard = ({ alert, product }) => {
  const pct = product.threshold
    ? Math.min(100, (product.current_stock / product.threshold) * 100)
    : 0;

  return (
    <div style={{
      background: T.card,
      border: `1px solid ${T.border}`,
      borderLeft: `4px solid ${T.red}`,
      borderRadius: 16,
      padding: 24,
      boxShadow: '0 1px 3px rgba(0,0,0,0.04), 0 10px 15px -5px rgba(0,0,0,0.02)',
      transition: 'transform 0.2s, box-shadow 0.2s',
    }}
    onMouseEnter={e => {
      e.currentTarget.style.transform = 'translateY(-2px)';
      e.currentTarget.style.boxShadow = '0 4px 6px -1px rgba(0,0,0,0.05), 0 20px 25px -5px rgba(0,0,0,0.05)';
    }}
    onMouseLeave={e => {
      e.currentTarget.style.transform = 'none';
      e.currentTarget.style.boxShadow = '0 1px 3px rgba(0,0,0,0.04), 0 10px 15px -5px rgba(0,0,0,0.02)';
    }}>
      <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <div style={{ fontSize: 15, fontWeight: 700, color: T.text, marginBottom: 4 }}>
            {product.name || `Product ${alert.product_id}`}
          </div>
          <div style={{ fontSize: 13, color: T.sub, fontWeight: 500 }}>
            Zone {product.zone_id || '-'}
          </div>
        </div>
        <Badge color={T.red}>ACTION REQUIRED</Badge>
      </div>

      {/* Progress */}
      <div style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 8, fontWeight: 600 }}>
          <span style={{ color: T.sub }}>Stock Level</span>
          <span style={{ color: T.red }}>
            {product.current_stock} / {product.threshold} min
          </span>
        </div>

        <div style={{
          height: 6,
          borderRadius: 99,
          background: T.muted,
          overflow: 'hidden'
        }}>
          <div style={{
            width: `${pct}%`,
            height: '100%',
            background: T.red,
            transition: 'width 0.6s ease'
          }} />
        </div>
      </div>

      <div style={{
        fontSize: 12,
        color: T.sub,
        fontFamily: 'JetBrains Mono, monospace',
        fontWeight: 500,
      }}>
        Reported: {parseDate(alert.created_at).toLocaleString('en-MY', { timeZone: 'Asia/Kuala_Lumpur' })}
      </div>
    </div>
  );
};

/* ─── Resolved Card ─── */
const ResolvedCard = ({ alert, product }) => (
  <div style={{
    background: T.card,
    border: `1px solid ${T.border}`,
    borderRadius: 16,
    padding: '16px 24px',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    boxShadow: '0 1px 2px rgba(0,0,0,0.02)',
  }}>
    <div>
      <div style={{ fontSize: 14, fontWeight: 700, color: T.text, marginBottom: 4 }}>
        {product.name || `Product ${alert.product_id}`}
      </div>
      <div style={{ fontSize: 12, color: T.sub, fontWeight: 500 }}>
        Zone {product.zone_id || '-'} • Resolved {parseDate(alert.resolved_at).toLocaleString('en-MY', { timeZone: 'Asia/Kuala_Lumpur' })}
      </div>
    </div>

    <Badge color={T.green}>RESOLVED</Badge>
  </div>
);

/* ─── Summary ─── */
const Summary = ({ active, resolved }) => (
  <div style={{ display: 'flex', gap: 20, marginBottom: 32 }}>
    <div style={{
      flex: 1,
      background: T.card,
      border: `1px solid ${T.border}`,
      borderTop: `4px solid ${active > 0 ? T.red : T.green}`,
      borderRadius: 16,
      padding: 24,
      boxShadow: '0 1px 3px rgba(0,0,0,0.04)'
    }}>
      <div style={{ fontSize: 13, color: T.sub, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 1, marginBottom: 8 }}>Active Alerts</div>
      <div style={{
        fontSize: 42,
        fontWeight: 700,
        color: active > 0 ? T.red : T.text,
        fontFamily: 'JetBrains Mono, monospace',
        lineHeight: 1
      }}>
        {active}
      </div>
    </div>

    <div style={{
      flex: 1,
      background: T.card,
      border: `1px solid ${T.border}`,
      borderTop: `4px solid ${T.blue}`,
      borderRadius: 16,
      padding: 24,
      boxShadow: '0 1px 3px rgba(0,0,0,0.04)'
    }}>
      <div style={{ fontSize: 13, color: T.sub, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 1, marginBottom: 8 }}>Resolved</div>
      <div style={{
        fontSize: 42,
        fontWeight: 700,
        color: T.text,
        fontFamily: 'JetBrains Mono, monospace',
        lineHeight: 1
      }}>
        {resolved}
      </div>
    </div>
  </div>
);

/* ─── Tabs ─── */
const Tabs = ({ tab, setTab }) => (
  <div style={{
    display: 'flex',
    gap: 8,
    marginBottom: 24,
    background: T.card,
    padding: 6,
    borderRadius: 12,
    border: `1px solid ${T.border}`,
    display: 'inline-flex'
  }}>
    {['Active', 'Resolved'].map(t => (
      <button
        key={t}
        onClick={() => setTab(t)}
        style={{
          padding: '8px 20px',
          borderRadius: 8,
          border: 'none',
          cursor: 'pointer',
          fontWeight: 600,
          fontSize: 13,
          fontFamily: 'Plus Jakarta Sans, sans-serif',
          background: tab === t ? T.blue : 'transparent',
          color: tab === t ? '#fff' : T.sub,
          transition: 'all 0.2s ease',
          boxShadow: tab === t ? '0 2px 4px rgba(29, 78, 216, 0.2)' : 'none'
        }}
      >
        {t}
      </button>
    ))}
  </div>
);

/* ─── MAIN ─── */
export default function Alerts() {
  const [alerts, setAlerts] = useState({ active: [], resolved: [] });
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('Active');

  const load = async () => {
    try {
      const res = await getAlerts();
      const data = res.data;

      const activeMap = {};
      data.filter(a => a.status === 'active').forEach(a => {
        if (!activeMap[a.product_id] ||
            parseDate(a.created_at) > parseDate(activeMap[a.product_id].created_at)) {
          activeMap[a.product_id] = a;
        }
      });

      const resolved = data
        .filter(a => a.status === 'resolved')
        .sort((a,b) => parseDate(b.resolved_at) - parseDate(a.resolved_at));

      setAlerts({
        active: Object.values(activeMap),
        resolved
      });

    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    const i = setInterval(load, 15000);
    return () => clearInterval(i);
  }, []);

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '60vh' }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{
            border: `3px solid ${T.border}`,
            borderTop: `3px solid ${T.blue}`,
            borderRadius: '50%',
            width: 32,
            height: 32,
            animation: 'spin 1s linear infinite',
            margin: '0 auto 16px',
          }} />
          <p style={{ color: T.sub, fontSize: 14, fontWeight: 500 }}>Loading alerts...</p>
        </div>
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }

  return (
    <div style={{
      fontFamily: 'Plus Jakarta Sans, sans-serif'
    }}>

      {/* Header */}
      <div style={{ marginBottom: 32 }}>
        <h1 style={{ fontSize: 32, fontWeight: 800, color: T.text, letterSpacing: '-0.5px' }}>Alerts</h1>
        <p style={{ fontSize: 14, color: T.sub, marginTop: 8, fontWeight: 500 }}>
          Monitor low stock activity and resolve pending issues
        </p>
      </div>

      <Summary
        active={alerts.active.length}
        resolved={alerts.resolved.length}
      />

      <Tabs tab={tab} setTab={setTab} />

      {/* Active */}
      {tab === 'Active' && (
        alerts.active.length === 0 ? (
          <div style={{
            textAlign: 'center',
            padding: '60px 24px',
            background: T.card,
            border: `1px solid ${T.border}`,
            borderRadius: 16,
          }}>
            <div style={{ fontSize: 16, fontWeight: 700, color: T.text, marginBottom: 8 }}>No active alerts</div>
            <div style={{ color: T.sub, fontSize: 14, fontWeight: 500 }}>All products are currently stocked above their thresholds.</div>
          </div>
        ) : (
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))',
            gap: 20
          }}>
            {alerts.active.map(a => (
              <ActiveAlertCard key={a.id} alert={a} product={a.products || {}} />
            ))}
          </div>
        )
      )}

      {/* Resolved */}
      {tab === 'Resolved' && (
        alerts.resolved.length === 0 ? (
          <div style={{
            textAlign: 'center',
            padding: '60px 24px',
            background: T.card,
            border: `1px solid ${T.border}`,
            borderRadius: 16,
          }}>
            <div style={{ fontSize: 16, fontWeight: 700, color: T.text, marginBottom: 8 }}>No resolved alerts</div>
            <div style={{ color: T.sub, fontSize: 14, fontWeight: 500 }}>You haven't resolved any alerts yet.</div>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {alerts.resolved.map(a => (
              <ResolvedCard key={a.id} alert={a} product={a.products || {}} />
            ))}
          </div>
        )
      )}

    </div>
  );
}