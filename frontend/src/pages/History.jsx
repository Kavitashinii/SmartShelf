// src/pages/History.jsx
import { useEffect, useState } from 'react';
import { getEvents } from '../api/api';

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

// ─── Helpers ─────────────────────────────────────
const parseDate = (d) => {
  if (!d) return new Date();
  let s = String(d);
  if (s.includes('T') && !s.endsWith('Z') && !s.match(/[+-]\d{2}:?\d{2}$/)) {
    s += 'Z';
  }
  return new Date(s);
};

// ─── Badge ──────────────────────────────────────
const Badge = ({ type }) => {
  const styles = {
    remove:  { color: T.red },
    reduce:  { color: T.amber },
    restock: { color: T.blue },
    add:     { color: T.blue },
    adjust:  { color: T.green },
  };

  const getLabel = () => {
    switch(type) {
      case 'remove': return 'PURCHASED';
      case 'restock':
      case 'add': return 'RESTOCKED';
      case 'reduce':
      case 'adjust': return 'EDITED';
      default: return type.toUpperCase();
    }
  };

  const s = styles[type] || styles.adjust;

  return (
    <span style={{
      background: s.color + '10',
      color: s.color,
      borderRadius: 6,
      padding: '4px 10px',
      fontSize: 11,
      fontWeight: 700,
      letterSpacing: 0.5,
    }}>
      {getLabel()}
    </span>
  );
};

// ─── Empty State ─────────────────────────────────
const EmptyState = () => (
  <div style={{
    textAlign: 'center',
    padding: '60px 24px',
    background: T.card,
    border: `1px solid ${T.border}`,
    borderRadius: 16,
  }}>
    <div style={{ fontSize: 16, fontWeight: 700, color: T.text, marginBottom: 8 }}>
      No history available
    </div>
    <div style={{ color: T.sub, fontSize: 14, fontWeight: 500 }}>
      Inventory events will appear here once activity is detected.
    </div>
  </div>
);

// ─── MAIN PAGE ───────────────────────────────────
export default function History() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterDate, setFilterDate] = useState('all');

  useEffect(() => {
    getEvents()
      .then(res => setEvents(res.data))
      .catch(() => console.error('Failed to load history'))
      .finally(() => setLoading(false));
  }, []);

  const availableDates = [...new Set(events.map(e => parseDate(e.timestamp).toLocaleDateString('en-CA', { timeZone: 'Asia/Kuala_Lumpur' })))]
    .sort((a, b) => b.localeCompare(a));

  const displayedEvents = events.filter(e => {
    if (filterDate === 'all') return true;
    return parseDate(e.timestamp).toLocaleDateString('en-CA', { timeZone: 'Asia/Kuala_Lumpur' }) === filterDate;
  });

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
          <p style={{ color: T.sub, fontSize: 14, fontWeight: 500 }}>Loading history...</p>
        </div>
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }

  return (
    <div>

      {/* Header */}
      <div style={{ marginBottom: 32, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <h1 style={{
            fontSize: 32,
            fontWeight: 800,
            color: T.text,
            marginBottom: 8,
            letterSpacing: -0.5
          }}>
            Event History
          </h1>
          <p style={{ color: T.sub, fontSize: 14, fontWeight: 500 }}>
            Complete audit trail of inventory changes
          </p>
        </div>

        {events.length > 0 && (
          <select 
            value={filterDate} 
            onChange={(e) => setFilterDate(e.target.value)}
            style={{
              padding: '10px 16px',
              borderRadius: 10,
              border: `1px solid ${T.border}`,
              background: T.card,
              color: T.text,
              fontSize: 14,
              fontWeight: 600,
              outline: 'none',
              cursor: 'pointer',
              fontFamily: 'Plus Jakarta Sans, sans-serif',
              boxShadow: '0 1px 2px rgba(0,0,0,0.02)'
            }}
          >
            <option value="all">All Dates</option>
            {availableDates.map(date => (
              <option key={date} value={date}>{date}</option>
            ))}
          </select>
        )}
      </div>

      {/* Table */}
      {displayedEvents.length === 0 ? (
        <EmptyState />
      ) : (
        <div style={{
          background: T.card,
          border: `1px solid ${T.border}`,
          borderRadius: 16,
          overflow: 'hidden',
          boxShadow: '0 1px 3px rgba(0,0,0,0.04), 0 10px 15px -5px rgba(0,0,0,0.02)',
        }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead>
              <tr style={{ background: T.muted }}>
                {['Product', 'Zone', 'Event Type', 'Stock Before', 'Stock After', 'Timestamp'].map(header => (
                  <th key={header} style={{
                    padding: '16px 20px',
                    textAlign: 'left',
                    color: T.sub,
                    fontSize: 11,
                    letterSpacing: 0.5,
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    borderBottom: `1px solid ${T.border}`,
                  }}>
                    {header}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody>
              {displayedEvents.map(event => (
                <tr
                  key={event.id}
                  style={{
                    borderBottom: `1px solid ${T.border}`,
                    transition: 'background 0.2s ease',
                  }}
                  onMouseEnter={e => e.currentTarget.style.background = T.muted}
                  onMouseLeave={e => e.currentTarget.style.background = T.card}
                >
                  <td style={{ padding: '16px 20px', fontWeight: 600, color: T.text, fontSize: 14 }}>
                    {event.details?.match(/^\[(.*?)\]/)?.[1] || event.products?.name || `Product #${event.product_id}`}
                  </td>

                  <td style={{ padding: '16px 20px', color: T.sub, fontSize: 13, fontWeight: 500 }}>
                    {event.zone_id ? `Zone ${event.zone_id}` : '-'}
                  </td>

                  <td style={{ padding: '16px 20px' }}>
                    <Badge type={event.event_type} />
                  </td>

                  <td style={{
                    padding: '16px 20px',
                    fontFamily: 'JetBrains Mono, monospace',
                    color: T.sub,
                    fontSize: 14
                  }}>
                    {event.stock_before}
                  </td>

                  <td style={{
                    padding: '16px 20px',
                    fontFamily: 'JetBrains Mono, monospace',
                    color: T.text,
                    fontWeight: 700,
                    fontSize: 14
                  }}>
                    {event.stock_after}
                  </td>

                  <td style={{
                    padding: '16px 20px',
                    color: T.sub,
                    fontSize: 12,
                    fontFamily: 'JetBrains Mono, monospace',
                    fontWeight: 500
                  }}>
                    {parseDate(event.timestamp).toLocaleString('en-MY', { timeZone: 'Asia/Kuala_Lumpur' })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Footer */}
          <div style={{
            padding: '16px 20px',
            borderTop: `1px solid ${T.border}`,
            background: T.card,
            fontSize: 13,
            color: T.sub,
            fontWeight: 500
          }}>
            Showing <strong style={{ color: T.text }}>{displayedEvents.length}</strong> event{displayedEvents.length !== 1 ? 's' : ''}
          </div>
        </div>
      )}

      {/* Animations */}
      <style>{`
        @keyframes spin {
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
}