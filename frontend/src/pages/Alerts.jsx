// src/pages/Alerts.jsx
import { useEffect, useState } from 'react';
import { getAlerts } from '../api/api';

/* ─── Design Tokens ─── */
const T = {
  bg: '#f4f6f8',
  card: '#ffffff',
  border: '#e5e7eb',
  text: '#111827',
  sub: '#6b7280',

  red: '#ef4444',
  red: '#ef4444',
  green: '#10b981',
  blue: '#3b82f6',
};

/* ─── Helpers ─── */
const parseDate = (d) => {
  if (!d) return new Date();
  let s = String(d);
  // Postgres timestamp without time zone strips the Z, meaning JS parses it as local time.
  // We explicitly append Z to treat the database string as UTC.
  if (s.includes('T') && !s.endsWith('Z') && !s.match(/[+-]\d{2}:?\d{2}$/)) {
    s += 'Z';
  }
  return new Date(s);
};

/* ─── Badge ─── */
const Badge = ({ color, children }) => (
  <span style={{
    fontSize: 11,
    fontWeight: 600,
    padding: '4px 10px',
    borderRadius: 999,
    background: color + '15',
    color: color,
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
      borderRadius: 14,
      padding: 18,
    }}>
      <div style={{ marginBottom: 12 }}>
        <div style={{ fontSize: 13, fontWeight: 600, color: T.text }}>
          {product.name || `Product ${alert.product_id}`}
        </div>
        <div style={{ fontSize: 12, color: T.sub }}>
          Zone {product.zone_id || '-'}
        </div>
      </div>

      {/* Progress */}
      <div style={{ marginBottom: 10 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
          <span style={{ color: T.sub }}>Stock</span>
          <span style={{ fontWeight: 600, color: T.red }}>
            {product.current_stock} / {product.threshold}
          </span>
        </div>

        <div style={{
          height: 5,
          borderRadius: 99,
          background: '#f1f1f1',
          marginTop: 6,
          overflow: 'hidden'
        }}>
          <div style={{
            width: `${pct}%`,
            height: '100%',
            background: T.red,
          }} />
        </div>
      </div>

      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        fontSize: 11,
        color: T.sub
      }}>
        <span>
          {parseDate(alert.created_at).toLocaleString('en-MY', { timeZone: 'Asia/Kuala_Lumpur' })}
        </span>
        <Badge color={T.red}>Pending</Badge>
      </div>
    </div>
  );
};

/* ─── Resolved Card ─── */
const ResolvedCard = ({ alert, product }) => (
  <div style={{
    background: T.card,
    border: `1px solid ${T.border}`,
    borderRadius: 12,
    padding: 14,
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center'
  }}>
    <div>
      <div style={{ fontSize: 13, fontWeight: 600 }}>
        {product.name || `Product ${alert.product_id}`}
      </div>
      <div style={{ fontSize: 11, color: T.sub }}>
        Zone {product.zone_id || '-'} • Resolved {parseDate(alert.resolved_at).toLocaleString('en-MY', { timeZone: 'Asia/Kuala_Lumpur' })}
      </div>
    </div>

    <Badge color={T.green}>Resolved</Badge>
  </div>
);

/* ─── Summary ─── */
const Summary = ({ active, resolved }) => (
  <div style={{ display: 'flex', gap: 14, marginBottom: 24 }}>
    <div style={{
      flex: 1,
      background: T.card,
      border: `1px solid ${T.border}`,
      borderRadius: 14,
      padding: 16
    }}>
      <div style={{ fontSize: 12, color: T.sub }}>Active Alerts</div>
      <div style={{
        fontSize: 28,
        fontWeight: 700,
        color: active > 0 ? T.red : T.green
      }}>
        {active}
      </div>
    </div>

    <div style={{
      flex: 1,
      background: T.card,
      border: `1px solid ${T.border}`,
      borderRadius: 14,
      padding: 16
    }}>
      <div style={{ fontSize: 12, color: T.sub }}>Resolved</div>
      <div style={{
        fontSize: 28,
        fontWeight: 700,
        color: T.blue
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
    gap: 10,
    marginBottom: 20
  }}>
    {['Active', 'Resolved'].map(t => (
      <button
        key={t}
        onClick={() => setTab(t)}
        style={{
          padding: '8px 16px',
          borderRadius: 8,
          border: 'none',
          cursor: 'pointer',
          fontWeight: 600,
          background: tab === t ? T.blue : '#e5e7eb',
          color: tab === t ? '#fff' : T.sub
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
    return <div style={{ padding: 40 }}>Loading...</div>;
  }

  return (
    <div style={{
      padding: 24,
      fontFamily: 'Inter, sans-serif'
    }}>

      {/* Header */}
      <div style={{ marginBottom: 20 }}>
        <h1 style={{ fontSize: 24, fontWeight: 700 }}>Alerts</h1>
        <p style={{ fontSize: 13, color: T.sub }}>
          Monitor low stock activity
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
          <div style={{ color: T.sub }}>No active alerts</div>
        ) : (
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(2,1fr)',
            gap: 14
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
          <div style={{ color: T.sub }}>No history</div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {alerts.resolved.map(a => (
              <ResolvedCard key={a.id} alert={a} product={a.products || {}} />
            ))}
          </div>
        )
      )}

    </div>
  );
}