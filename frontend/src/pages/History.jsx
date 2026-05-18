// src/pages/History.jsx
import { useEffect, useState } from 'react';
import { getEvents } from '../api/api';

/* ─── Design tokens (same as Alerts/Dashboard) ─── */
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
      background: s.color + '15',
      color: s.color,
      border: `1px solid ${s.color}33`,
      borderRadius: 6,
      padding: '3px 10px',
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
    padding: '48px 24px',
    background: T.card,
    border: `1px solid ${T.border}`,
    borderRadius: 16,
  }}>
    <div style={{ fontSize: 16, fontWeight: 600, color: T.text, marginBottom: 6 }}>
      No history available
    </div>
    <div style={{ color: T.sub, fontSize: 13 }}>
      Inventory events will appear here once activity is detected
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
            border: `2px solid ${T.border}`,
            borderTop: `2px solid ${T.blue}`,
            borderRadius: '50%',
            width: 32,
            height: 32,
            animation: 'spin 1s linear infinite',
            margin: '0 auto 14px',
          }} />
          <p style={{ color: T.sub, fontSize: 13 }}>Loading history...</p>
        </div>
      </div>
    );
  }

  return (
    <div>

      {/* Header */}
      <div style={{ marginBottom: 28, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <h1 style={{
            fontSize: 26,
            fontWeight: 800,
            color: T.text,
            marginBottom: 6,
            letterSpacing: -0.5
          }}>
            Event History
          </h1>
          <p style={{ color: T.sub, fontSize: 13 }}>
            Complete audit trail of inventory changes
          </p>
        </div>

        {events.length > 0 && (
          <select 
            value={filterDate} 
            onChange={(e) => setFilterDate(e.target.value)}
            style={{
              padding: '8px 12px',
              borderRadius: 8,
              border: `1px solid ${T.border}`,
              background: T.card,
              color: T.text,
              fontSize: 13,
              fontWeight: 600,
              outline: 'none',
              cursor: 'pointer'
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
          boxShadow: '0 1px 2px rgba(0,0,0,.04)',
        }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead>
              <tr style={{ background: T.muted }}>
                {['Product', 'Zone', 'Event Type', 'Stock Before', 'Stock After', 'Timestamp'].map(header => (
                  <th key={header} style={{
                    padding: '14px 16px',
                    textAlign: 'left',
                    color: T.sub,
                    fontSize: 11,
                    letterSpacing: 1.2,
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
                  <td style={{ padding: '13px 16px', fontWeight: 600, color: T.text }}>
                    {event.details?.match(/^\[(.*?)\]/)?.[1] || event.products?.name || `Product #${event.product_id}`}
                  </td>

                  <td style={{ padding: '13px 16px', color: T.sub, fontSize: 13 }}>
                    {event.zone_id ? `Zone ${event.zone_id}` : '-'}
                  </td>

                  <td style={{ padding: '13px 16px' }}>
                    <Badge type={event.event_type} />
                  </td>

                  <td style={{
                    padding: '13px 16px',
                    fontFamily: 'JetBrains Mono, monospace',
                    color: T.sub
                  }}>
                    {event.stock_before}
                  </td>

                  <td style={{
                    padding: '13px 16px',
                    fontFamily: 'JetBrains Mono, monospace',
                    color: T.text,
                    fontWeight: 600
                  }}>
                    {event.stock_after}
                  </td>

                  <td style={{
                    padding: '13px 16px',
                    color: T.sub,
                    fontSize: 12,
                    fontFamily: 'JetBrains Mono, monospace'
                  }}>
                    {parseDate(event.timestamp).toLocaleString('en-MY', { timeZone: 'Asia/Kuala_Lumpur' })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Footer */}
          <div style={{
            padding: '12px 16px',
            borderTop: `1px solid ${T.border}`,
            background: T.muted,
            fontSize: 12,
            color: T.sub,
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