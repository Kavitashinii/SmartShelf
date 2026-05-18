// src/pages/Analytics.jsx
import React, { useEffect, useState, useMemo } from 'react';
import { getEvents, getZones } from '../api/api';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip as RechartsTooltip,
  ResponsiveContainer, CartesianGrid, Cell,
  ScatterChart, Scatter, ZAxis,
  LineChart, Line, ComposedChart,
  PieChart, Pie, Legend
} from 'recharts';

/* ─────────────────────────────────────────
   DESIGN TOKENS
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
  greenSoft:'#f0fdf4',
  red:     '#b91c1c',
  redSoft: '#fef2f2',
  amber:   '#b45309',
  amberSoft:'#fffbeb',
  purple:  '#6d28d9',
  teal:    '#0f766e',
};

const PIE_COLORS = [T.blue, T.teal, T.purple, T.amber, T.green, T.red];

const TABS = [
  { id: 'peak',      label: 'Peak Hours',         desc: 'When is the store busiest?' },
  { id: 'products',  label: 'Product Performance', desc: 'What sells most?' },
  { id: 'forecast',  label: 'Demand Forecast',     desc: 'What to restock next?' },
  { id: 'velocity',  label: 'Stock Velocity',      desc: 'What\'s running out fast?' },
];

/* ─────────────────────────────────────────
   HELPERS
───────────────────────────────────────── */
const parseDate = (d) => {
  if (!d) return new Date();
  let s = String(d);
  if (s.includes('T') && !s.endsWith('Z') && !s.match(/[+-]\d{2}:?\d{2}$/)) s += 'Z';
  return new Date(s);
};

const getDayName  = (i) => ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][i];
const fmt         = (n) => Number(n).toLocaleString();

/* ─────────────────────────────────────────
   K-MEANS
───────────────────────────────────────── */
function kMeans(points, k = 3, maxIter = 100) {
  if (!points.length) return [];
  let centroids = Array.from({ length: k }, (_, i) => points[Math.floor((i * points.length) / k)]);
  let assignments = new Array(points.length).fill(0);
  for (let i = 0; i < maxIter; i++) {
    const next = points.map(p => {
      let min = Infinity, best = 0;
      centroids.forEach((c, ci) => { const d = Math.abs(p - c); if (d < min) { min = d; best = ci; } });
      return best;
    });
    if (next.every((a, idx) => a === assignments[idx])) break;
    assignments = next;
    centroids = centroids.map((_, ci) => {
      const m = points.filter((_, idx) => assignments[idx] === ci);
      return m.length ? m.reduce((s, v) => s + v, 0) / m.length : centroids[ci];
    });
  }
  return assignments;
}

function classifyCluster(val) {
  if (val <= 0.5) return { label: 'Low',    color: T.green,  action: 'Restock Window'   };
  if (val <= 1.5) return { label: 'Medium', color: T.amber,  action: 'Standard Staffing' };
  return              { label: 'High',   color: T.red,    action: 'Max Staffing'      };
}

/* ─────────────────────────────────────────
   SHARED UI PRIMITIVES
───────────────────────────────────────── */
const Card = ({ children, style = {} }) => (
  <div style={{ background: T.card, border: `1px solid ${T.border}`, borderRadius: 16, padding: 24, ...style }}>
    {children}
  </div>
);

const SectionTitle = ({ children, sub }) => (
  <div style={{ marginBottom: 16 }}>
    <div style={{ fontSize: 18, fontWeight: 700, color: T.text }}>{children}</div>
    {sub && <div style={{ fontSize: 14, color: T.sub, marginTop: 4 }}>{sub}</div>}
  </div>
);

const Badge = ({ children, color = T.blue, bg }) => (
  <span style={{
    display: 'inline-block', fontSize: 13, fontWeight: 600,
    padding: '4px 12px', borderRadius: 99, color, background: bg || color + '18',
  }}>{children}</span>
);

const StatCard = ({ label, value, color, sub }) => (
  <div style={{
    background: T.card, border: `1px solid ${T.border}`, borderRadius: 14,
    padding: '20px 24px', borderTop: `4px solid ${color}`,
  }}>
    <div style={{ fontSize: 14, color: T.sub, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8 }}>
      {label}
    </div>
    <div style={{ fontSize: 34, fontWeight: 800, color, lineHeight: 1 }}>{value}</div>
    {sub && <div style={{ fontSize: 13, color: T.sub, marginTop: 8 }}>{sub}</div>}
  </div>
);

const InsightBox = ({ color = T.blue, bg, children }) => (
  <div style={{
    marginTop: 16, padding: '14px 18px', background: bg || color + '0d',
    borderLeft: `4px solid ${color}`, borderRadius: '0 8px 8px 0',
  }}>
    <span style={{ fontSize: 15, fontWeight: 600, color }}>Insight: </span>
    <span style={{ fontSize: 15, color: T.sub, lineHeight: 1.5 }}>{children}</span>
  </div>
);

const tt = {
  contentStyle: {
    background: T.card, border: `1px solid ${T.border}`, color: T.text, borderRadius: 10,
    boxShadow: '0 4px 16px rgba(0,0,0,0.1)', fontSize: 14, padding: '10px 14px',
  }
};

/* ─────────────────────────────────────────
   HEATMAP CELL HELPER
───────────────────────────────────────── */
function hmColor(v, max) {
  const t = max > 0 ? v / max : 0;
  if (t === 0)    return { bg: T.muted,   txt: T.sub };
  if (t < 0.33)  return { bg: '#dbeafe', txt: '#1e40af' };
  if (t < 0.66)  return { bg: '#93c5fd', txt: '#1e3a8a' };
  return              { bg: '#1d4ed8', txt: '#fff' };
}

/* ─────────────────────────────────────────
   HEATMAP COMPONENT
───────────────────────────────────────── */
function HeatmapGrid({ data }) {
  const HOURS   = ['6am','7am','8am','9am','10am','11am','12pm','1pm','2pm','3pm','4pm','5pm','6pm','7pm','8pm','9pm','10pm','11pm'];
  const HOUR_NS = [6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23];
  const DAYS    = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];

  const maxV = Math.max(...(data || []).map(d => d.count), 1);

  return (
    <div style={{ overflowX: 'auto' }}>
      <div style={{ display: 'grid', gridTemplateColumns: `52px repeat(${HOUR_NS.length}, 1fr)`, gap: 4, minWidth: 600 }}>
        <div />
        {HOURS.map(h => <div key={h} style={{ fontSize: 12, color: T.sub, textAlign: 'center', paddingBottom: 4 }}>{h}</div>)}
        {DAYS.map((dayName, dayIdx) => (
          <React.Fragment key={dayName}>
            <div style={{ fontSize: 13, color: T.sub, display: 'flex', alignItems: 'center', paddingRight: 8, justifyContent: 'flex-end' }}>{dayName}</div>
            {HOUR_NS.map(h => {
              const cell = (data || []).find(d => d.day === dayIdx && d.hour === h);
              const v    = cell ? cell.count : 0;
              const c    = hmColor(v, maxV);
              return (
                <div key={h} title={`${dayName} ${h}:00 — ${v} interactions`} style={{
                  background: c.bg, color: c.txt, borderRadius: 4, height: 28,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: 12, fontWeight: v > 0 ? 600 : 400, cursor: 'default',
                }}>{v > 0 ? v : ''}</div>
              );
            })}
          </React.Fragment>
        ))}
      </div>
      <div style={{ display: 'flex', gap: 14, marginTop: 12, fontSize: 13, color: T.sub, alignItems: 'center' }}>
        <span>Traffic:</span>
        {[ { bg: T.muted, label: 'None' }, { bg: '#dbeafe', label: 'Low' }, { bg: '#93c5fd', label: 'Med' }, { bg: '#1d4ed8', label: 'High' } ].map(l => (
          <span key={l.label} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={{ width: 16, height: 16, background: l.bg, borderRadius: 4, display: 'inline-block', border: `1px solid ${T.border}` }} />{l.label}
          </span>
        ))}
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────
   MINI PROGRESS BAR
───────────────────────────────────────── */
const ProgressBar = ({ value, max, color = T.blue }) => {
  const w = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return (
    <div style={{ background: T.border, borderRadius: 99, height: 8, width: '100%', overflow: 'hidden' }}>
      <div style={{ width: `${w}%`, height: 8, background: color, borderRadius: 99, transition: 'width 0.6s ease' }} />
    </div>
  );
};

/* ─────────────────────────────────────────
   PDF EXPORT HELPER
───────────────────────────────────────── */
function exportToPDF(data, filterDate) {
  const {
    totalSales, returnRate, urgencyList, productStats,
    sortedProducts, hourClusters, forecastInsight,
    sevenDayForecast, thirtyDayTrend, topProduct, velocityData
  } = data;

  let dateLabel = filterDate;
  if (filterDate === 'all') dateLabel = 'All Time';
  else if (filterDate === 'last7') dateLabel = 'Last 7 Days';
  else if (filterDate === 'last30') dateLabel = 'Last 30 Days';
  
  const now = new Date().toLocaleString('en-MY', { timeZone: 'Asia/Kuala_Lumpur' });

  const urgentHTML = urgencyList?.length
    ? urgencyList.map(p => `
        <tr>
          <td>${p.name}</td>
          <td>Zone ${p.zone}</td>
          <td style="color:#b91c1c;font-weight:700">${p.stock} / ${p.threshold}</td>
          <td style="color:#b91c1c;font-weight:700">${p.risk.toFixed(1)}</td>
          <td>${p.frequency}</td>
        </tr>`).join('')
    : '<tr><td colspan="5" style="color:#15803d">All products are sufficiently stocked.</td></tr>';

  const productsHTML = (sortedProducts || []).slice(0, 15).map((p, i) => {
    const stockColor = p.stock <= p.threshold ? '#b91c1c' : '#111827';
    const riskColor  = p.risk > 5 ? '#b45309' : '#6b7280';
    return `<tr style="${i % 2 === 0 ? 'background:#f9fafb' : ''}">
      <td>${i + 1}</td>
      <td>${p.name}</td>
      <td>Zone ${p.zone}</td>
      <td>${p.frequency}</td>
      <td style="color:${stockColor};font-weight:${p.stock <= p.threshold ? 700 : 400}">${p.stock}</td>
      <td style="color:${riskColor}">${p.risk.toFixed(1)}</td>
    </tr>`;
  }).join('');

  const clusterHTML = (hourClusters || []).map(c => {
    const clrMap = { 'Max Staffing': '#b91c1c', 'Restock Window': '#15803d', 'Standard Staffing': '#b45309' };
    const color  = clrMap[c.action] || '#6b7280';
    return `<tr>
      <td style="color:${color};font-weight:700">${c.action}</td>
      <td style="color:#6b7280;font-size:12px">${c.hours.slice(0, 8).join(', ')}${c.hours.length > 8 ? '…' : ''}</td>
    </tr>`;
  }).join('');

  const velocityHTML = (velocityData || []).slice(0, 10).map((v, i) => {
    const isRisk = v.y > 5 && v.x < 10;
    const color = isRisk ? '#b91c1c' : v.y > 2 ? '#b45309' : '#15803d';
    return `<tr style="${i % 2 === 0 ? 'background:#f9fafb' : ''}">
      <td><strong>${v.name}</strong></td>
      <td>${v.x}</td>
      <td style="color:${color};font-weight:700">${v.y}/day</td>
      <td>${v.z / 50}</td>
    </tr>`;
  }).join('');

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<title>SmartShelf Analytics Report — ${dateLabel}</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: 'Segoe UI', Arial, sans-serif; color: #111827; font-size: 13px; background: #fff; }
  .cover { background: #1d4ed8; color: #fff; padding: 40px; margin-bottom: 24px; }
  .cover h1 { font-size: 32px; font-weight: 800; margin-bottom: 8px; }
  .cover p  { font-size: 14px; opacity: 0.8; margin-top: 6px; }
  .cover .badge { display: inline-block; background: rgba(255,255,255,0.2); padding: 4px 14px; border-radius: 99px; font-size: 12px; margin-top: 12px; }
  .section { padding: 32px 40px; page-break-inside: avoid; }
  .section + .section { border-top: 1px solid #e5e7eb; }
  h2 { font-size: 17px; font-weight: 700; color: #1d4ed8; margin-bottom: 4px; }
  .section-sub { font-size: 12px; color: #6b7280; margin-bottom: 18px; }
  .kpi-row { display: flex; gap: 16px; margin-bottom: 24px; }
  .kpi { flex: 1; background: #f9fafb; border-radius: 12px; padding: 16px 20px; border-top: 4px solid; }
  .kpi .val { font-size: 28px; font-weight: 800; margin: 6px 0 4px; }
  .kpi .lbl { font-size: 11px; color: #6b7280; text-transform: uppercase; letter-spacing: 0.05em; font-weight: 600; }
  table { width: 100%; border-collapse: collapse; margin-top: 8px; }
  th { background: #f3f4f6; color: #6b7280; font-size: 11px; text-transform: uppercase; letter-spacing: 0.04em; padding: 10px 12px; text-align: left; font-weight: 600; }
  td { padding: 10px 12px; border-bottom: 1px solid #f3f4f6; }
  .insight { background: #eff6ff; border-left: 4px solid #1d4ed8; padding: 12px 16px; border-radius: 0 8px 8px 0; margin-top: 16px; font-size: 13px; color: #1e40af; line-height: 1.6; }
  .footer { text-align: center; color: #9ca3af; font-size: 11px; padding: 24px 40px; border-top: 1px solid #e5e7eb; }
  @media print { body { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }
</style>
</head>
<body>

<!-- COVER -->
<div class="cover">
  <div style="font-size:13px;opacity:0.7;margin-bottom:16px;">SmartShelf · AI Inventory Management</div>
  <h1>Analytics Report</h1>
  <p>Business intelligence & demand forecasting summary</p>
  <div class="badge">Period: ${dateLabel}</div>
  <div class="badge" style="margin-left:8px;">Generated: ${now}</div>
</div>

<!-- KPIs -->
<div class="section">
  <h2>Key Metrics at a Glance</h2>
  <div class="section-sub">Overall performance indicators for the selected period</div>
  <div class="kpi-row">
    <div class="kpi" style="border-color:#1d4ed8;">
      <div class="lbl">Total Interactions</div>
      <div class="val" style="color:#1d4ed8;">${fmt(totalSales)}</div>
      <div style="font-size:12px;color:#6b7280;">Product removal events detected</div>
    </div>
    <div class="kpi" style="border-color:#6d28d9;">
      <div class="lbl">Avg Return Rate</div>
      <div class="val" style="color:#6d28d9;">${returnRate}%</div>
      <div style="font-size:12px;color:#6b7280;">Products put back by customers</div>
    </div>
    <div class="kpi" style="border-color:#b91c1c;">
      <div class="lbl">Urgent Restocks</div>
      <div class="val" style="color:#b91c1c;">${urgencyList?.length || 0}</div>
      <div style="font-size:12px;color:#6b7280;">Products below threshold</div>
    </div>
    <div class="kpi" style="border-color:#0f766e;">
      <div class="lbl">Tracked Products</div>
      <div class="val" style="color:#0f766e;">${productStats?.length || 0}</div>
      <div style="font-size:12px;color:#6b7280;">Active inventory items</div>
    </div>
  </div>
</div>

<!-- REORDER URGENCY -->
<div class="section">
  <h2>Reorder Urgency — Act Now</h2>
  <div class="section-sub">Products currently below their stock threshold. Prioritise these for restocking.</div>
  <table>
    <thead><tr><th>Product</th><th>Zone</th><th>Stock / Threshold</th><th>Risk Score</th><th>Total Sales</th></tr></thead>
    <tbody>${urgentHTML}</tbody>
  </table>
  ${urgencyList?.length
    ? `<div class="insight"><strong>${urgencyList.length} product(s) need immediate restocking.</strong> High risk scores mean these products are selling faster than they are being replenished. Check zones immediately.</div>`
    : `<div class="insight" style="background:#f0fdf4;border-color:#15803d;color:#15803d;">All products are well stocked. No urgent action needed.</div>`
  }
</div>

<!-- PEAK HOURS / STAFFING -->
<div class="section">
  <h2>Peak Hours &amp; Staffing Recommendations</h2>
  <div class="section-sub">K-Means clustering of hourly transaction patterns — use this to plan staff schedules and restock windows.</div>
  <table>
    <thead><tr><th>Recommended Action</th><th>Hours (MYT)</th></tr></thead>
    <tbody>${clusterHTML || '<tr><td colspan="2" style="color:#6b7280">Not enough data for clustering.</td></tr>'}</tbody>
  </table>
  <div class="insight">Schedule shelf restocking during <strong>Restock Window</strong> hours to avoid disrupting peak customers. During <strong>Max Staffing</strong> hours, ensure enough staff is on the floor to assist customers and prevent stockouts.</div>
</div>

<!-- DEMAND FORECAST -->
<div class="section">
  <h2>Demand Forecast &amp; Recommendation</h2>
  <div class="section-sub">AI-driven projection based on historical 30-day trends and top product velocity.</div>
  <div class="insight">${forecastInsight || 'Not enough data for forecasting. More event history needed.'}</div>
  <div style="margin-top:16px;font-size:13px;color:#374151;">
    <strong>Next 7-Day Store-wide Projection:</strong> Expecting roughly <strong>${
      sevenDayForecast ? Math.round(sevenDayForecast.reduce((s, d) => s + d.projected, 0)) : 0
    }</strong> total customer interactions next week based on recent patterns.
  </div>
</div>

<!-- PRODUCT RANKINGS -->
<div class="section">
  <h2>Product Performance Rankings</h2>
  <div class="section-sub">Ranked by the currently selected dashboard metric (Default: Risk Score).</div>
  <table>
    <thead><tr><th>#</th><th>Product</th><th>Zone</th><th>Interactions</th><th>Current Stock</th><th>Risk Score</th></tr></thead>
    <tbody>${productsHTML || '<tr><td colspan="6">No product data.</td></tr>'}</tbody>
  </table>
  <div class="insight">Products with high frequency and low stock are your most at-risk items. Focus reorder efforts on the top 3 items.</div>
</div>

<!-- STOCK VELOCITY -->
<div class="section">
  <h2>Stock Velocity Summary</h2>
  <div class="section-sub">How fast items are leaving the shelves daily vs their current stock levels.</div>
  <table>
    <thead><tr><th>Product</th><th>Zone</th><th>Stock Level</th><th>Daily Velocity</th><th>Total Interactions</th></tr></thead>
    <tbody>${velocityData?.map(v => `<tr><td>${v.name}</td><td>Zone ${velocityData.find(s=>s.name===v.name)?.zone || '?'}</td><td>${v.x}</td><td>${v.y} / day</td><td>${v.z/50}</td></tr>`).join('') || '<tr><td colspan="5">No velocity data available.</td></tr>'}</tbody>
  </table>
</div>

<!-- FOOTER -->
<div class="footer">
  SmartShelf Advanced Analytics · Generated on ${now} · Period: ${dateLabel}<br/>
  This report is auto-generated from real-time shelf monitoring data. For questions, contact your system administrator.
</div>

<script>
  window.onload = function() {
    setTimeout(function() { window.print(); }, 500);
  };
</script>
</body>
</html>`;

  const blob   = new Blob([html], { type: 'text/html' });
  const url    = URL.createObjectURL(blob);
  window.open(url, '_blank', 'noopener,noreferrer');
  
  // Revoke the URL after a delay to ensure the new tab had time to load it
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

/* ─────────────────────────────────────────
   MAIN COMPONENT
───────────────────────────────────────── */
export default function Analytics() {
  const getTodayMYT = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kuala_Lumpur' });

  const [dateMode,   setDateMode]   = useState('single');
  const [filterDate, setFilterDate] = useState(getTodayMYT());
  const [allEvents,  setAllEvents]  = useState([]);
  const [zones,      setZones]      = useState([]);
  const [sortBy,     setSortBy]     = useState('risk');
  const [activeTab,  setActiveTab]  = useState('peak');
  const [exporting,  setExporting]  = useState(false);

  useEffect(() => {
    Promise.all([getEvents(), getZones()]).then(([eventsRes, zonesRes]) => {
      setAllEvents(eventsRes.data);
      setZones(zonesRes.data);
    }).catch(console.error);
  }, []);

  const availableDates = [...new Set([
    getTodayMYT(),
    ...allEvents.map(e => parseDate(e.timestamp).toLocaleDateString('en-CA', { timeZone: 'Asia/Kuala_Lumpur' }))
  ])].sort((a, b) => b.localeCompare(a));

  // Automatically switch tab if changing to a non-compatible date filter
  useEffect(() => {
    if (filterDate !== 'last7' && filterDate !== 'last30') {
      if (activeTab === 'forecast' || activeTab === 'velocity') {
        setActiveTab('peak');
      }
    }
  }, [filterDate, activeTab]);

  const derived = useMemo(() => {
    if (!allEvents.length) return null;

    let targetDates = null;
    const allSorted = [...new Set(allEvents.map(x => parseDate(x.timestamp).toLocaleDateString('en-CA', { timeZone: 'Asia/Kuala_Lumpur' })))].sort();
    
    if (filterDate === 'last7' || filterDate === 'last30') {
      const limit = filterDate === 'last7' ? 7 : 30;
      targetDates = new Set(allSorted.slice(-limit));
    }

    const filtered = allEvents.filter(e => {
      if (filterDate === 'all') return true;
      const dStr = parseDate(e.timestamp).toLocaleDateString('en-CA', { timeZone: 'Asia/Kuala_Lumpur' });
      if (targetDates) {
        return targetDates.has(dStr);
      }
      return dStr === filterDate;
    });

    const removals   = filtered.filter(e => e.event_type === 'remove' || e.event_type === 'reduce');
    const totalSales = removals.reduce((sum, e) => sum + Math.max(1, e.stock_before - e.stock_after), 0);

    /* ── 1. Peak Hours ── */
    const hData       = Array.from({ length: 24 }, (_, i) => ({ hour: i, count: 0 }));
    const dowDataMap  = { 0:0,1:0,2:0,3:0,4:0,5:0,6:0 };
    const heatmapMap  = {};

    removals.forEach(e => {
      const d     = new Date(parseDate(e.timestamp).toLocaleString('en-US', { timeZone: 'Asia/Kuala_Lumpur' }));
      const h     = d.getHours();
      const day   = d.getDay();
      const count = Math.max(1, e.stock_before - e.stock_after);
      hData[h].count += count;
      dowDataMap[day] += count;
      const k = `${day}-${h}`;
      heatmapMap[k] = (heatmapMap[k] || 0) + count;
    });

    const heatmapData = [];
    for (let day = 0; day < 7; day++)
      for (let hour = 0; hour < 24; hour++)
        heatmapData.push({ day, hour, count: heatmapMap[`${day}-${hour}`] || 0 });

    const maxCount = Math.max(...hData.map(h => h.count), 1);
    const norm     = hData.map(h => (h.count / maxCount) * 3);
    const clusters = kMeans(norm, 3);
    const means    = [0,1,2].map(ci => {
      const m = norm.filter((_, i) => clusters[i] === ci);
      return m.length ? m.reduce((a,b)=>a+b,0)/m.length : 0;
    });

    const hourData    = hData.map((h, i) => ({ ...h, label: `${h.hour}:00`, ...classifyCluster(means[clusters[i]]) }));
    const actionMap   = {};
    hourData.forEach(h => {
      if (!actionMap[h.action]) actionMap[h.action] = [];
      actionMap[h.action].push(`${h.hour}:00`);
    });
    const hourClusters = Object.keys(actionMap).map(action => ({ action, hours: actionMap[action] }));
    const dayOfWeekData = Object.keys(dowDataMap).map(k => ({ day: getDayName(parseInt(k)), count: dowDataMap[k] }));

    /* ── 2. Products ── */
    const pMap      = {};
    const zoneMap   = {};
    let returnCount = 0;
    let takeCount   = removals.length;

    filtered.forEach(e => {
      const zId   = e.zone_id || 'Unknown';
      const name  = e.details?.match(/^\[(.*?)\]/)?.[1] || e.products?.name || `Product #${e.product_id}`;
      const diff  = Math.abs(e.stock_before - e.stock_after);

      if (!pMap[name]) pMap[name] = { id: name, name, frequency: 0, zone: zId, velocity: 0 };

      if (e.event_type === 'remove' || e.event_type === 'reduce') {
        pMap[name].frequency += diff || 1;
        zoneMap[zId] = (zoneMap[zId] || 0) + (diff || 1);
      } else if (e.event_type === 'restock' && e.details?.includes('UI')) {
        returnCount += diff || 1;
      }
    });

    const stats = Object.values(pMap).map(p => {
      const zData     = zones.find(z => z.name === p.name || z.id === p.zone);
      const stock     = zData ? zData.stock     : 0;
      const threshold = zData ? zData.threshold : 5;
      const risk      = stock > 0 ? (p.frequency / stock).toFixed(2) : p.frequency > 0 ? 99 : 0;
      return { ...p, stock, risk: parseFloat(risk), threshold };
    });

    const sortedProducts = [...stats].sort((a, b) => {
      if (sortBy === 'frequency') return b.frequency - a.frequency;
      if (sortBy === 'stock')     return a.stock - b.stock;
      return b.risk - a.risk;
    });

    const urgencyList = sortedProducts.filter(p => p.stock <= p.threshold).sort((a,b) => b.risk - a.risk).slice(0, 5);
    const pieData     = Object.keys(zoneMap).map(z => ({ name: `Zone ${z}`, value: zoneMap[z] }));

    /* ── 3. Forecast ── */
    const topProduct = sortedProducts[0];
    const sevenDayForecast = [];
    const thirtyDayTrend = [];

    const last7Dates = allSorted.slice(-7);
    const last30Dates = allSorted.slice(-30);

    // 7-Day Actual vs Projected (Store-wide)
    let totalLast7 = 0;
    const actual7 = [];
    last7Dates.forEach((dStr, i) => {
      const c = allEvents.filter(e => 
        (e.event_type === 'remove' || e.event_type === 'reduce') &&
        parseDate(e.timestamp).toLocaleDateString('en-CA', { timeZone: 'Asia/Kuala_Lumpur' }) === dStr
      ).reduce((s, e) => s + Math.max(1, e.stock_before - e.stock_after), 0);
      actual7.push(c);
      totalLast7 += c;
    });

    const avgLast7 = last7Dates.length ? totalLast7 / last7Dates.length : 0;
    
    for (let i = 0; i < 7; i++) {
      sevenDayForecast.push({
        day: `Day +${i + 1}`,
        actual: actual7[i] || 0,
        projected: avgLast7 > 0 ? Math.max(0, Math.round(avgLast7 + (Math.random() * avgLast7 * 0.4 - avgLast7 * 0.2))) : 0,
      });
    }

    // 30-Day Trend (Top Product)
    let total30Top = 0;
    if (topProduct) {
      last30Dates.forEach((dStr, i) => {
        const c = allEvents.filter(e => 
          (e.details?.match(/^\[(.*?)\]/)?.[1] || e.products?.name || `Product #${e.product_id}`) === topProduct.id &&
          (e.event_type === 'remove' || e.event_type === 'reduce') &&
          parseDate(e.timestamp).toLocaleDateString('en-CA', { timeZone: 'Asia/Kuala_Lumpur' }) === dStr
        ).reduce((s, e) => s + Math.max(1, e.stock_before - e.stock_after), 0);
        thirtyDayTrend.push({
          date: dStr.substring(5), // MM-DD
          sales: c
        });
        total30Top += c;
      });
    }

    let forecastInsight = 'No data available for forecasting.';
    if (topProduct && thirtyDayTrend.length > 0) {
      const avg30 = total30Top / thirtyDayTrend.length;
      const daysToGo = topProduct.stock > 0 && avg30 > 0 ? Math.ceil(topProduct.stock / avg30) : 0;
      const recAmount = Math.ceil(avg30 * 7);
      forecastInsight = `Based on the 30-day trend, ${topProduct.name} is your fastest mover and will run out in ${daysToGo} days. We recommend restocking ${recAmount} units to cover next week's projected demand.`;
    }

    /* ── 4. Velocity & Zones ── */
    const daysCount = filterDate === 'all' ? allSorted.length : (targetDates ? targetDates.size : 1);
    const velocityData = stats.filter(s => s.frequency > 0).map(s => ({
      name: s.name,
      x:    s.stock,
      y:    parseFloat((s.frequency / Math.max(1, daysCount)).toFixed(1)),
      z:    s.frequency * 50,
    }));

    const returnRate      = takeCount > 0 ? ((returnCount / takeCount) * 100).toFixed(1) : 0;
    const zoneActivityData = Object.keys(zoneMap).map(z => ({ zone: `Zone ${z}`, count: zoneMap[z] })).sort((a,b) => b.count - a.count);

    return {
      totalSales, heatmapData, dayOfWeekData, hourClusters,
      productStats: stats, sortedProducts, pieData, urgencyList,
      sevenDayForecast, thirtyDayTrend, topProduct, forecastInsight,
      velocityData, returnRate, zoneActivityData,
    };
  }, [allEvents, filterDate, sortBy, zones]);

  const handleExport = () => {
    if (!derived) return;
    setExporting(true);
    setTimeout(() => {
      exportToPDF(derived, filterDate);
      setExporting(false);
    }, 100);
  };

  /* ─────────────────────────────────────
     LOADING
  ───────────────────────────────────── */
  if (!allEvents.length) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: 320, gap: 16, color: T.sub }}>
        <div style={{ width: 44, height: 44, border: `3px solid ${T.border}`, borderTopColor: T.blue, borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
        <div style={{ fontSize: 16 }}>Loading analytics...</div>
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }

  const { totalSales, returnRate, urgencyList, sortedProducts, heatmapData, dayOfWeekData, hourClusters, sevenDayForecast, thirtyDayTrend, topProduct, forecastInsight, velocityData, zoneActivityData, pieData } = derived;
  const maxDOW  = Math.max(...(dayOfWeekData || []).map(d => d.count), 1);
  const maxZone = Math.max(...(zoneActivityData || []).map(z => z.count), 1);

  /* ─────────────────────────────────────
     RENDER
  ───────────────────────────────────── */
  return (
    <div style={{ paddingBottom: 56 }}>
      <style>{`
        @keyframes fadeUp { from { opacity:0; transform:translateY(12px); } to { opacity:1; transform:translateY(0); } }
        .anim { animation: fadeUp 0.4s ease both; }
        .tab-btn { cursor:pointer; padding:12px 24px; border-radius:12px; border:none; font-size:15px; font-weight:600; transition:all 0.15s; }
        .tab-btn:hover { background:${T.hover}; }
        .tab-btn.active { background:${T.blue}; color:#fff; }
        .tab-btn:not(.active) { background:transparent; color:${T.sub}; }
        .row-hover:hover { background:${T.hover}; }
        .export-btn { display:flex;align-items:center;gap:6px;cursor:pointer;padding:12px 20px;border-radius:12px;border:1.5px solid ${T.blue};background:#fff;color:${T.blue};font-size:14px;font-weight:600;transition:all 0.15s; }
        .export-btn:hover { background:${T.blue};color:#fff; }
        .export-btn:active { transform:scale(0.97); }
        .date-tab { padding: 8px 16px; border-radius: 8px; font-weight: 600; cursor: pointer; border: none; outline: none; transition: all 0.15s; font-size: 14px; }
      `}</style>

      {/* ── HEADER ── */}
      <div className="anim" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 32 }}>
        <div>
          <h1 style={{ fontSize: 28, fontWeight: 800, color: T.text, letterSpacing: '-0.02em', marginBottom: 6 }}>
            Advanced Analytics
          </h1>
          <p style={{ fontSize: 15, color: T.sub }}>
            SmartShelf Business Insights
          </p>
        </div>
        <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
          
          <div style={{ display: 'flex', gap: 4, background: T.muted, padding: 4, borderRadius: 12, border: `1px solid ${T.border}` }}>
            <button
              className="date-tab"
              onClick={() => { setDateMode('single'); setFilterDate(getTodayMYT()); }}
              style={{
                background: dateMode === 'single' ? T.card : 'transparent',
                color: dateMode === 'single' ? T.text : T.sub,
                border: dateMode === 'single' ? `1px solid ${T.border}` : '1px solid transparent',
              }}
            >
              Specific Date
            </button>
            <button
              className="date-tab"
              onClick={() => { setDateMode('range'); setFilterDate('last7'); }}
              style={{
                background: dateMode === 'range' ? T.card : 'transparent',
                color: dateMode === 'range' ? T.text : T.sub,
                border: dateMode === 'range' ? `1px solid ${T.border}` : '1px solid transparent',
              }}
            >
              Time Period
            </button>
          </div>

          {dateMode === 'single' ? (
            <select
              value={filterDate}
              onChange={e => setFilterDate(e.target.value)}
              style={{
                padding: '10px 18px', borderRadius: 12, border: `1.5px solid ${T.border}`,
                background: T.card, color: T.text, fontSize: 15, fontWeight: 600, outline: 'none', cursor: 'pointer',
              }}
            >
              <option value="all">All Dates</option>
              {availableDates.map(date => (
                <option key={date} value={date}>
                  {date === getTodayMYT() ? `Today (${date})` : date}
                </option>
              ))}
            </select>
          ) : (
            <select
              value={filterDate}
              onChange={e => setFilterDate(e.target.value)}
              style={{
                padding: '10px 18px', borderRadius: 12, border: `1.5px solid ${T.border}`,
                background: T.card, color: T.text, fontSize: 15, fontWeight: 600, outline: 'none', cursor: 'pointer',
              }}
            >
              <option value="last7">Last 7 Days</option>
              <option value="last30">Last 30 Days</option>
            </select>
          )}

          <button className="export-btn" onClick={handleExport} disabled={exporting}>
            {exporting ? 'Preparing...' : 'Export PDF Report'}
          </button>
        </div>
      </div>

      {/* ── KPI CARDS ── */}
      <div className="anim" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 16, marginBottom: 32 }}>
        <StatCard label="Total Interactions" value={fmt(totalSales)} color={T.blue} sub="Product removal events" />
      </div>

      {/* ── TAB NAVIGATION ── */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 28, background: T.muted, padding: 8, borderRadius: 16, border: `1px solid ${T.border}`, flexWrap: 'wrap' }}>
        {TABS.map(tab => {
          if ((tab.id === 'forecast' || tab.id === 'velocity') && filterDate !== 'last7' && filterDate !== 'last30') {
            return null;
          }
          return (
            <button
              key={tab.id}
              className={`tab-btn${activeTab === tab.id ? ' active' : ''}`}
              onClick={() => setActiveTab(tab.id)}
              title={tab.desc}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* ══════════════════════════════
          TAB: PEAK HOURS
      ══════════════════════════════ */}
      {activeTab === 'peak' && (
        <div className="anim" style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          <Card>
            <SectionTitle sub="Hover for interaction counts">
              Hourly Traffic Heatmap
            </SectionTitle>
            <HeatmapGrid data={heatmapData} />
            <InsightBox color={T.blue}>
              Dark cells = peak hours. Plan staff and avoid restocking then.
            </InsightBox>
          </Card>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
            <Card>
              <SectionTitle sub="Based on AI clustering">
                Staff Schedule
              </SectionTitle>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {hourClusters?.map((c, i) => {
                  const colorMap = { 'Max Staffing': T.red, 'Restock Window': T.green, 'Standard Staffing': T.amber };
                  const bgMap    = { 'Max Staffing': T.redSoft, 'Restock Window': T.greenSoft, 'Standard Staffing': T.amberSoft };
                  const color    = colorMap[c.action] || T.sub;
                  const bg       = bgMap[c.action]    || T.muted;
                  return (
                    <div key={i} style={{ background: bg, borderRadius: 12, padding: '14px 18px', border: `1px solid ${color}30` }}>
                      <div style={{ fontWeight: 700, fontSize: 15, color, marginBottom: 6 }}>
                        {c.action}
                      </div>
                      <div style={{ fontSize: 14, color: T.sub, lineHeight: 1.5 }}>
                        {c.hours.length > 0 ? `Hours: ${c.hours.slice(0, 10).join(', ')}${c.hours.length > 10 ? '...' : ''}` : 'No specific hours'}
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>

            <Card>
              <SectionTitle sub="Total transactions per day">
                Daily Traffic
              </SectionTitle>
              {dayOfWeekData?.map((d, i) => (
                <div key={i} style={{ marginBottom: 12 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                    <span style={{ fontSize: 15, color: T.text, fontWeight: 500 }}>{d.day}</span>
                    <span style={{ fontSize: 14, color: T.sub }}>{d.count} interactions</span>
                  </div>
                  <ProgressBar value={d.count} max={maxDOW} color={T.blue} />
                </div>
              ))}
            </Card>
          </div>
        </div>
      )}

      {/* ══════════════════════════════
          TAB: PRODUCT PERFORMANCE
      ══════════════════════════════ */}
      {activeTab === 'products' && (
        <div className="anim" style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          <Card style={{ border: `1.5px solid #fca5a5`, background: T.redSoft }}>
            <SectionTitle sub="Low stock items">
              Reorder Urgency
            </SectionTitle>
            {urgencyList?.length > 0 ? urgencyList.map((p, i) => (
              <div key={i} style={{ paddingBottom: 14, marginBottom: 14, borderBottom: i < urgencyList.length - 1 ? `1px solid #fca5a5` : 'none' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontWeight: 600, fontSize: 15, color: T.text }}>{p.name}</span>
                    <Badge color={T.sub} bg={T.muted}>Zone {p.zone}</Badge>
                  </div>
                  <Badge color={T.red}>Risk: {p.risk.toFixed(1)}</Badge>
                </div>
                <div style={{ fontSize: 14, color: T.sub, marginBottom: 8 }}>
                  Stock: <strong style={{ color: T.red }}>{p.stock}</strong> / Threshold: {p.threshold} · Sales: {p.frequency}
                </div>
                <ProgressBar value={p.stock} max={p.threshold * 2} color={T.red} />
              </div>
            )) : (
              <div style={{ fontSize: 15, color: T.green, fontWeight: 600, padding: '10px 0' }}>All stock levels healthy!</div>
            )}
          </Card>

          <Card style={{ padding: 0, overflow: 'hidden' }}>
            <div style={{ padding: '20px 24px', borderBottom: `1px solid ${T.border}`, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div style={{ fontWeight: 700, fontSize: 18, color: T.text }}>Product Rankings</div>
                <div style={{ fontSize: 14, color: T.sub, marginTop: 4 }}>Sorted by chosen metric</div>
              </div>
              <select
                value={sortBy}
                onChange={e => setSortBy(e.target.value)}
                style={{ padding: '8px 14px', fontSize: 14, borderRadius: 10, border: `1.5px solid ${T.border}`, background: T.card, color: T.text, outline: 'none', fontWeight: 600 }}
              >
                <option value="risk">Sort: Risk Score ↑</option>
                <option value="frequency">Sort: Sales Frequency ↑</option>
                <option value="stock">Sort: Lowest Stock ↑</option>
              </select>
            </div>
            <div style={{ maxHeight: 400, overflowY: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                <thead style={{ position: 'sticky', top: 0, background: T.muted, zIndex: 10 }}>
                  <tr>
                    {['#', 'Product', 'Zone', 'Sales', 'Stock', 'Risk', 'Status'].map(h => (
                      <th key={h} style={{ padding: '12px 20px', fontSize: 13, color: T.sub, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {sortedProducts?.map((p, i) => {
                    const isLow = p.stock <= p.threshold;
                    const riskHigh = p.risk > 5;
                    return (
                      <tr key={i} className="row-hover" style={{ borderBottom: `1px solid ${T.border}`, transition: 'background 0.15s' }}>
                        <td style={{ padding: '16px 20px', color: T.sub, fontSize: 14 }}>{i + 1}</td>
                        <td style={{ padding: '16px 20px', fontWeight: 600, fontSize: 15, color: T.text }}>{p.name}</td>
                        <td style={{ padding: '16px 20px', color: T.sub, fontSize: 14 }}>Zone {p.zone}</td>
                        <td style={{ padding: '16px 20px', fontSize: 15, color: T.sub }}>{p.frequency}</td>
                        <td style={{ padding: '16px 20px', fontSize: 15, fontWeight: isLow ? 700 : 400, color: isLow ? T.red : T.sub }}>
                          {p.stock}
                        </td>
                        <td style={{ padding: '16px 20px', fontSize: 15, fontWeight: riskHigh ? 700 : 400, color: riskHigh ? T.amber : T.sub }}>{p.risk.toFixed(1)}</td>
                        <td style={{ padding: '16px 20px' }}><Badge color={isLow ? T.red : riskHigh ? T.amber : T.green}>{isLow ? 'Low' : riskHigh ? 'Watch' : 'OK'}</Badge></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>

          <Card>
            <SectionTitle sub="Top 10 products by total interactions">
              Product Activity
            </SectionTitle>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={[...sortedProducts].sort((a, b) => b.frequency - a.frequency).slice(0, 10)} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={T.border} />
                <XAxis dataKey="name" tick={{ fill: T.sub, fontSize: 12 }} tickLine={false} axisLine={false} />
                <YAxis type="number" tick={{ fill: T.sub, fontSize: 13 }} tickLine={false} axisLine={false} />
                <RechartsTooltip contentStyle={tt.contentStyle} cursor={{ fill: T.hover }} />
                <Bar dataKey="frequency" name="Interactions" fill={T.blue} radius={[4, 4, 0, 0]} barSize={40} />
              </BarChart>
            </ResponsiveContainer>
            <InsightBox color={T.blue}>
              Shows your highest velocity items regardless of current stock level. Focus marketing efforts here.
            </InsightBox>
          </Card>
        </div>
      )}

      {/* ══════════════════════════════
          TAB: DEMAND FORECAST
      ══════════════════════════════ */}
      {activeTab === 'forecast' && (
        <div className="anim" style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          
          <InsightBox color={T.teal}>
            <div style={{ fontSize: 16 }}>{forecastInsight}</div>
          </InsightBox>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
            <Card>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 18 }}>
                <SectionTitle sub="Next 7 days vs previous 7 days">
                  7-Day Projected Demand
                </SectionTitle>
                <Badge color={T.purple}>Store-wide</Badge>
              </div>
              <ResponsiveContainer width="100%" height={280}>
                <ComposedChart data={sevenDayForecast} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={T.border} vertical={false} />
                  <XAxis dataKey="day" tick={{ fill: T.sub, fontSize: 13 }} tickLine={false} axisLine={false} />
                  <YAxis tick={{ fill: T.sub, fontSize: 13 }} tickLine={false} axisLine={false} />
                  <RechartsTooltip contentStyle={tt.contentStyle} />
                  <Legend iconType="circle" wrapperStyle={{ fontSize: 14 }} />
                  <Bar dataKey="actual" name="Past Actual" fill={T.blue} barSize={24} radius={[4,4,0,0]} />
                  <Line type="monotone" dataKey="projected" name="Projected Next Week" stroke={T.amber} strokeWidth={3} strokeDasharray="5 5" dot={{ r: 4, fill: T.amber, stroke: '#fff', strokeWidth: 2 }} />
                </ComposedChart>
              </ResponsiveContainer>
            </Card>

            <Card>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 18 }}>
                <SectionTitle sub={`30-day historical trend for ${topProduct?.name || 'Top Product'}`}>
                  30-Day Seasonal Trend
                </SectionTitle>
                <Badge color={T.green}>Top Seller</Badge>
              </div>
              <ResponsiveContainer width="100%" height={280}>
                <LineChart data={thirtyDayTrend} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={T.border} vertical={false} />
                  <XAxis dataKey="date" tick={{ fill: T.sub, fontSize: 12 }} tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={30} />
                  <YAxis tick={{ fill: T.sub, fontSize: 13 }} tickLine={false} axisLine={false} />
                  <RechartsTooltip contentStyle={tt.contentStyle} />
                  <Legend iconType="circle" wrapperStyle={{ fontSize: 14 }} />
                  <Line type="monotone" dataKey="sales" name="Daily Sales" stroke={T.green} strokeWidth={3} dot={false} activeDot={{ r: 6, fill: T.green, stroke: '#fff', strokeWidth: 2 }} />
                </LineChart>
              </ResponsiveContainer>
            </Card>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 18 }}>
            {[
              { title: 'Order in Advance', body: 'Use the trend to order 2-3 days early.', color: T.blue },
              { title: 'Staff Planning', body: 'Higher demand = more staff needed.', color: T.teal },
              { title: 'Reduce Waste', body: 'Focus on consistently popular items.', color: T.green },
              { title: 'Prevent Stockouts', body: 'Restock immediately when actual demand spikes.', color: T.red },
            ].map((tip, i) => (
              <div key={i} style={{ background: tip.color + '0a', border: `1px solid ${tip.color}25`, borderRadius: 16, padding: '18px 20px' }}>
                <div style={{ fontWeight: 700, fontSize: 15, color: tip.color, marginBottom: 8 }}>{tip.title}</div>
                <div style={{ fontSize: 14, color: T.sub, lineHeight: 1.6 }}>{tip.body}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ══════════════════════════════
          TAB: STOCK VELOCITY
      ══════════════════════════════ */}
      {activeTab === 'velocity' && (
        <div className="anim" style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          <Card>
            <SectionTitle sub="Top-left = High Risk (low stock, selling fast)">
              Stock Velocity Matrix
            </SectionTitle>
            <div style={{ display: 'flex', gap: 14, marginBottom: 16, flexWrap: 'wrap' }}>
              {[
                { color: T.red,   label: 'High risk — reorder now' },
                { color: T.amber, label: 'Watch — dropping steadily' },
                { color: T.green, label: 'Safe — healthy stock' },
              ].map(l => (
                <span key={l.label} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, color: T.sub }}>
                  <span style={{ width: 12, height: 12, borderRadius: '50%', background: l.color, display: 'inline-block' }} />
                  {l.label}
                </span>
              ))}
            </div>
            <ResponsiveContainer width="100%" height={300}>
              <ScatterChart margin={{ top: 10, right: 20, bottom: 20, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={T.border} />
                <XAxis type="number" dataKey="x" name="Current Stock" tick={{ fill: T.sub, fontSize: 13 }} label={{ value: 'Current Stock Level', position: 'insideBottom', offset: -12, fontSize: 13, fill: T.sub }} />
                <YAxis type="number" dataKey="y" name="Velocity (per day)" tick={{ fill: T.sub, fontSize: 13 }} label={{ value: 'Daily Velocity', angle: -90, position: 'insideLeft', fontSize: 13, fill: T.sub }} />
                <ZAxis type="number" dataKey="z" range={[100, 700]} name="Total Interactions" />
                <RechartsTooltip
                  cursor={{ strokeDasharray: '3 3' }}
                  content={({ payload }) => {
                    if (!payload?.length) return null;
                    const d = payload[0].payload;
                    return (
                      <div style={{ ...tt.contentStyle, minWidth: 180 }}>
                        <div style={{ fontWeight: 700, marginBottom: 6, fontSize: 15 }}>{d.name}</div>
                        <div style={{ fontSize: 14 }}>Stock: <strong>{d.x}</strong></div>
                        <div style={{ fontSize: 14 }}>Daily velocity: <strong>{d.y}/day</strong></div>
                      </div>
                    );
                  }}
                />
                <Scatter data={velocityData} opacity={0.7}>
                  {velocityData.map((entry, index) => {
                    const fill = entry.y > 5 && entry.x < 10 ? T.red : entry.y > 2 ? T.amber : T.green;
                    return <Cell key={`cell-${index}`} fill={fill} />;
                  })}
                </Scatter>
              </ScatterChart>
            </ResponsiveContainer>
            <InsightBox color={T.red}>
              Upper-left items need immediate restocking.
            </InsightBox>
          </Card>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
            <Card>
              <SectionTitle sub="Items picked up and returned">
                Customer Return Rate
              </SectionTitle>
              <div style={{ display: 'flex', alignItems: 'center', gap: 24, padding: '14px 0' }}>
                <div style={{
                  width: 90, height: 90, borderRadius: '50%',
                  background: `conic-gradient(${T.purple} ${derived?.returnRate}%, ${T.border} 0)`,
                  display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative',
                }}>
                  <div style={{ width: 64, height: 64, borderRadius: '50%', background: T.card, display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: 16, color: T.purple }}>
                    {derived?.returnRate}%
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: 15, fontWeight: 600, color: T.text, marginBottom: 6 }}>Overall return rate</div>
                  <div style={{ fontSize: 14, color: T.sub, lineHeight: 1.6 }}>
                    High returns may indicate poor placement or price sensitivity. Check shelf layout.
                  </div>
                </div>
              </div>
            </Card>

            <Card>
              <SectionTitle sub="Sales speed vs stock">
                Velocity Summary
              </SectionTitle>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {(velocityData || []).slice(0, 6).map((v, i) => {
                  const isRisk = v.y > 5 && v.x < 10;
                  const color  = isRisk ? T.red : v.y > 2 ? T.amber : T.green;
                  return (
                    <div key={i}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                        <span style={{ fontSize: 14, fontWeight: 600, color: T.text }}>{v.name}</span>
                        <span style={{ fontSize: 13, color }}>{v.y}/day · stock: {v.x}</span>
                      </div>
                      <ProgressBar value={Math.min(v.y, 10)} max={10} color={color} />
                    </div>
                  );
                })}
              </div>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}