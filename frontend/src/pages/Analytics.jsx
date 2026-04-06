// src/pages/Analytics.jsx
import { useEffect, useState } from 'react';
import { getEvents } from '../api/api';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip,
  ResponsiveContainer, CartesianGrid, Cell
} from 'recharts';

/* ─── Design Tokens (same system) ─── */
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

/* ─── Helpers ─── */
const parseDate = (d) => {
  if (!d) return new Date();
  let s = String(d);
  if (s.includes('T') && !s.endsWith('Z') && !s.match(/[+-]\d{2}:?\d{2}$/)) {
    s += 'Z';
  }
  return new Date(s);
};

// ─── K-Means ───
function kMeans(points, k = 3, maxIter = 100) {
  if (!points.length) return [];

  let centroids = Array.from({ length: k }, (_, i) =>
    points[Math.floor((i * points.length) / k)]
  );

  let assignments = new Array(points.length).fill(0);

  for (let i = 0; i < maxIter; i++) {
    const newAssignments = points.map(p => {
      let min = Infinity, best = 0;
      centroids.forEach((c, ci) => {
        const d = Math.abs(p - c);
        if (d < min) { min = d; best = ci; }
      });
      return best;
    });

    if (newAssignments.every((a, i) => a === assignments[i])) break;
    assignments = newAssignments;

    centroids = centroids.map((_, ci) => {
      const members = points.filter((_, i) => assignments[i] === ci);
      return members.length
        ? members.reduce((s, v) => s + v, 0) / members.length
        : centroids[ci];
    });
  }

  return assignments;
}

function classifyCluster(val) {
  if (val <= 1.2) return { label: 'Low', color: T.green };
  if (val <= 2.2) return { label: 'Medium', color: T.amber };
  return { label: 'High', color: T.red };
}

/* ─── MAIN ─── */
export default function Analytics() {
  const getTodayMYT = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kuala_Lumpur' });
  const [filterDate, setFilterDate] = useState(getTodayMYT());
  const [allEvents, setAllEvents] = useState([]);

  const [hourData, setHourData] = useState([]);
  const [productData, setProductData] = useState([]);
  const [totalSales, setTotalSales] = useState(0);

  useEffect(() => {
    getEvents().then(res => {
      setAllEvents(res.data);
    }).catch(console.error);
  }, []);

  const availableDates = [...new Set([
    getTodayMYT(),
    ...allEvents.map(e => parseDate(e.timestamp).toLocaleDateString('en-CA', { timeZone: 'Asia/Kuala_Lumpur' }))
  ])].sort((a, b) => b.localeCompare(a));

  useEffect(() => {
    if (!allEvents.length) return;

    const filteredEvents = allEvents.filter(e => {
      if (filterDate === 'all') return true;
      return parseDate(e.timestamp).toLocaleDateString('en-CA', { timeZone: 'Asia/Kuala_Lumpur' }) === filterDate;
    });

    // A sale is technically a "remove" or "reduce" event
    const removeEvents = filteredEvents.filter(e => e.event_type === 'remove' || e.event_type === 'reduce');

    setTotalSales(removeEvents.length);

    /* ── Hourly ── */
    const hours = Array.from({ length: 24 }, (_, i) => ({
      hour: `${i}:00`,
      count: 0,
    }));

    removeEvents.forEach(e => {
      const mytDate = new Date(parseDate(e.timestamp).toLocaleString('en-US', { timeZone: 'Asia/Kuala_Lumpur' }));
      const h = mytDate.getHours();
      hours[h].count++;
    });

    const max = Math.max(...hours.map(h => h.count), 1);
    const norm = hours.map(h => (h.count / max) * 3);
    const clusters = kMeans(norm, 3);

    const means = [0,1,2].map(ci => {
      const m = norm.filter((_, i) => clusters[i] === ci);
      return m.length ? m.reduce((a,b)=>a+b,0)/m.length : 0;
    });

    const tagged = hours.map((h,i)=>({
      ...h,
      ...classifyCluster(means[clusters[i]])
    }));

    setHourData(tagged);

    /* ── Products ── */
    const map = {};
    removeEvents.forEach(e => {
      const name = e.products?.name ?? `Product #${e.product_id}`;
      // calculate total items removed rather than just event count, if details has info? Wait, events usually have 'stock_before' and 'stock_after'. Let's sum up absolute differences.
      const diff = Math.max(1, e.stock_before - e.stock_after);
      map[name] = (map[name] || 0) + diff;
    });

    const sorted = Object.entries(map)
      .map(([name,count])=>({name,count}))
      .sort((a,b)=>b.count-a.count);

    setProductData(sorted);
  }, [allEvents, filterDate]);

  const card = {
    background: T.card,
    border: `1px solid ${T.border}`,
    borderRadius: 16,
    padding: 24,
    boxShadow: '0 1px 2px rgba(0,0,0,.04)',
    marginBottom: 24,
  };

  const tooltipStyle = {
    contentStyle: {
      background: T.card,
      border: `1px solid ${T.border}`,
      color: T.text,
    }
  };

  return (
    <div>

      {/* Header */}
      <div style={{ marginBottom: 28, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <h1 style={{ fontSize: 26, fontWeight: 800, color: T.text, marginBottom: 6 }}>
            Analytics
          </h1>
          <p style={{ color: T.sub, fontSize: 13 }}>
            Sales patterns and peak hours
          </p>
        </div>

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
            <option key={date} value={date}>{date === getTodayMYT() ? `Today (${date})` : date}</option>
          ))}
        </select>
      </div>

      {/* Stats */}
      <div style={{ display: 'flex', gap: 16, marginBottom: 24 }}>
        <div style={{
          flex: 1,
          background: T.card,
          border: `1px solid ${T.border}`,
          borderRadius: 16,
          padding: 20,
          borderLeft: `4px solid ${T.blue}`
        }}>
          <div style={{ fontSize: 12, color: T.sub, marginBottom: 6, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.5 }}>
            {filterDate === 'all' ? 'Total Sales (All Time)' : filterDate === getTodayMYT() ? 'Total Sales for Today' : `Total Sales for ${filterDate}`}
          </div>
          <div style={{
            fontSize: 34,
            fontWeight: 800,
            color: T.blue,
            fontFamily: 'JetBrains Mono, monospace'
          }}>
            {totalSales} <span style={{ fontSize: 14, color: T.sub, fontWeight: 500, fontFamily: 'Inter, sans-serif' }}>items</span>
          </div>
        </div>
      </div>

      {/* Hour Chart */}
      <div style={card}>
        <h3 style={{ fontSize: 14, fontWeight: 700, marginBottom: 16 }}>
          Peak Hours
        </h3>

        <ResponsiveContainer width="100%" height={260}>
          <BarChart data={hourData}>
            <CartesianGrid strokeDasharray="3 3" stroke={T.border} />
            <XAxis dataKey="hour" tick={{ fill: T.sub, fontSize: 10 }} />
            <YAxis tick={{ fill: T.sub, fontSize: 10 }} />
            <Tooltip {...tooltipStyle} />
            <Bar dataKey="count" radius={[6,6,0,0]}>
              {hourData.map((e,i)=>(
                <Cell key={i} fill={e.color} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Product Chart */}
      <div style={card}>
        <h3 style={{ fontSize: 14, fontWeight: 700, marginBottom: 16 }}>
          Top Products
        </h3>

        <ResponsiveContainer width="100%" height={Math.max(200, productData.length * 40)}>
          <BarChart data={productData} layout="vertical">
            <CartesianGrid strokeDasharray="3 3" stroke={T.border} />
            <XAxis type="number" tick={{ fill: T.sub }} />
            <YAxis type="category" dataKey="name" width={110} tick={{ fill: T.text, fontSize: 11 }} />
            <Tooltip {...tooltipStyle} />
            <Bar dataKey="count" fill={T.blue} radius={[0,6,6,0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>

    </div>
  );
}