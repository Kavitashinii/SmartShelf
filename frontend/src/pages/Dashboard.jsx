// src/pages/Dashboard.jsx
import { useEffect, useState } from 'react';
import { getStats, getProducts, getAlerts, getEvents } from '../api/api';

/* ─────────────────────────────────────────────
   GLOBAL STYLES
───────────────────────────────────────────── */
const G = `
  @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;500&display=swap');

  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

  @keyframes fadeUp {
    from { opacity: 0; transform: translateY(12px); }
    to   { opacity: 1; transform: translateY(0); }
  }
  @keyframes fadeIn {
    from { opacity: 0; }
    to   { opacity: 1; }
  }
  @keyframes slideInDown {
    from { opacity: 0; transform: translateY(-30px); }
    to   { opacity: 1; transform: translateY(0); }
  }
  @keyframes pulse { 0%,100% { opacity:1; transform:scale(1); } 50% { opacity:.5; transform:scale(.85); } }

  .ss-card {
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 16px;
    box-shadow: 0 1px 3px rgba(0,0,0,0.04), 0 10px 15px -5px rgba(0,0,0,0.02);
    transition: box-shadow .2s ease, transform .2s ease, border-color .2s ease;
  }
  .ss-card:hover {
    box-shadow: 0 4px 6px -1px rgba(0,0,0,0.05), 0 20px 25px -5px rgba(0,0,0,0.05);
    transform: translateY(-2px);
  }
  
  .zone-card:hover {
    border-color: #cbd5e1;
  }

  .ss-btn {
    display: inline-flex; align-items: center; gap: 6px;
    padding: 9px 18px; border-radius: 10px; border: 1px solid #e2e8f0;
    font-family: 'Plus Jakarta Sans', sans-serif;
    font-size: 13px; font-weight: 600; cursor: pointer;
    background: #ffffff; color: #0f172a;
    transition: all .2s ease;
    box-shadow: 0 1px 2px rgba(0,0,0,0.05);
  }
  .ss-btn:hover  { background: #f8fafc; border-color: #cbd5e1; }
  .ss-btn:active { transform: scale(.97); }

  .ss-badge {
    display: inline-flex; align-items: center; gap: 6px;
    padding: 4px 10px; border-radius: 6px;
    font-size: 11px; font-weight: 700; letter-spacing: .3px;
  }

  .zone-row { transition: background 0.2s; }
  .zone-row:nth-child(odd) { background: #f8fafc; }
  .zone-row:hover { background: #f1f5f9; }
  
  .modal-overlay {
    position: fixed;
    top: 0; left: 0; right: 0; bottom: 0;
    background: rgba(15, 23, 42, 0.4);
    backdrop-filter: blur(4px);
    z-index: 1000;
    display: flex; align-items: center; justify-content: center;
    animation: fadeIn 0.3s ease;
  }
  
  .modal-content {
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 20px;
    max-width: 400px; width: 90%;
    animation: slideInDown 0.4s cubic-bezier(0.16, 1, 0.3, 1);
    box-shadow: 0 25px 50px -12px rgba(0,0,0,0.25);
  }
`;

const C = {
  card:   '#ffffff',
  text:   '#0f172a',
  sub:    '#475569',
  border: '#e2e8f0',
  muted:  '#f1f5f9',
  blue:   '#1d4ed8',   blueSoft: '#eff6ff',
  green:  '#047857',   greenSoft:'#ecfdf5',
  red:    '#b91c1c',   redSoft:  '#fef2f2',
  amber:  '#b45309',   amberSoft:'#fffbeb',
  violet: '#6d28d9',   violetSoft:'#f5f3ff',
};

const dot = (color, pulse=false) => (
  <span style={{
    width:8, height:8, borderRadius:'50%',
    background: color, display:'inline-block', flexShrink:0,
    animation: pulse ? 'pulse 1.8s infinite' : 'none',
  }} />
);

/* ─── Helpers ─── */
const parseDate = (d) => {
  if (!d) return new Date();
  let s = String(d);
  if (s.includes('T') && !s.endsWith('Z') && !s.match(/[+-]\d{2}:?\d{2}$/)) {
    s += 'Z';
  }
  return new Date(s);
};

/* ─────────────────────────────────────────────
   SIMPLE WELCOME MODAL
───────────────────────────────────────────── */
const WelcomeModal = ({ onClose, userName }) => (
  <div className="modal-overlay" onClick={onClose}>
    <div className="modal-content" onClick={(e) => e.stopPropagation()}>
      <div style={{ 
        background: `linear-gradient(135deg, ${C.blue} 0%, #1e3a8a 100%)`,
        padding: '32px 28px 24px',
        borderRadius: '20px 20px 0 0',
        color: 'white',
        textAlign: 'center'
      }}>
        <span style={{ fontSize: 48, display: 'block', marginBottom: 12 }}>👋</span>
        <h2 style={{ fontSize: 22, fontWeight: 700, marginBottom: 6 }}>
          Welcome, {userName}!
        </h2>
        <p style={{ fontSize: 13, opacity: 0.9, margin: 0 }}>
          Your SmartShelf dashboard is ready.
        </p>
      </div>

      <div style={{ padding: '28px 28px', textAlign: 'center' }}>
        <p style={{ fontSize: 14, color: C.sub, marginBottom: 28, lineHeight: 1.6 }}>
          Monitor your inventory in real-time, get low-stock alerts, and track sales analytics.
        </p>
        
        <div style={{ display: 'flex', gap: 16, justifyContent: 'center', alignItems: 'center', flexWrap: 'wrap' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
            <input 
              type="checkbox" 
              id="dontShowAgain"
              style={{ width: 16, height: 16, cursor: 'pointer', accentColor: C.blue }}
            />
            <span style={{ fontSize: 13, color: C.sub, fontWeight: 500 }}>Don't show again</span>
          </label>
          <button
            onClick={onClose}
            style={{ 
              background: C.blue, color: 'white', padding: '10px 24px', 
              borderRadius: '10px', border: 'none', fontWeight: 600, 
              fontSize: '14px', cursor: 'pointer', fontFamily: 'Plus Jakarta Sans, sans-serif',
              boxShadow: '0 4px 12px rgba(29, 78, 216, 0.3)'
            }}
          >
            Get Started →
          </button>
        </div>
      </div>
    </div>
  </div>
);

/* ─────────────────────────────────────────────
   STAT CARD
───────────────────────────────────────────── */
const StatCard = ({ label, value, color, icon, delay=0 }) => (
  <div className="ss-card" style={{
    flex:1, minWidth:200,
    padding:'24px',
    animation:`fadeUp .4s ease ${delay}ms both`,
    position:'relative',
    overflow:'hidden',
    borderTop: `4px solid ${color}`,
  }}>
    <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', marginBottom:16 }}>
      <div>
        <span style={{ fontSize:12, fontWeight:700, color:C.sub, textTransform:'uppercase', letterSpacing:1.2 }}>
          {label}
        </span>
        <div style={{
          fontFamily:'JetBrains Mono, monospace',
          fontSize:42, fontWeight:700, lineHeight:1.1,
          color:C.text, letterSpacing:-1.5, marginTop: 8
        }}>
          {value ?? '—'}
        </div>
      </div>
      <div style={{
        width:48, height:48, borderRadius:14, background:`${color}15`,
        display:'flex', alignItems:'center', justifyContent:'center',
        fontSize:24, color: color
      }}>{icon}</div>
    </div>
  </div>
);

/* ─────────────────────────────────────────────
   ZONE CARD (Grid Layout)
───────────────────────────────────────────── */
const ZoneCard = ({ p, delay=0 }) => {
  const isLow = p.current_stock <= p.threshold;
  const pct   = Math.min(100, (p.current_stock / Math.max(p.threshold * 3, 10)) * 100);
  const color = isLow ? C.red : C.green;

  return (
    <div style={{
      background: C.card,
      border: `1px solid ${C.border}`,
      borderLeft: `4px solid ${color}`,
      borderRadius: 16,
      padding: 24,
      boxShadow: '0 1px 3px rgba(0,0,0,0.04), 0 10px 15px -5px rgba(0,0,0,0.02)',
      transition: 'transform 0.2s, box-shadow 0.2s',
      animation:`fadeUp .38s ease ${delay}ms both`,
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
          <div style={{ fontSize: 15, fontWeight: 700, color: C.text, marginBottom: 4 }}>
            {p.name}
          </div>
          <div style={{ fontSize: 13, color: C.sub, fontWeight: 500 }}>
            Zone {p.zone_id}
          </div>
        </div>
        <span style={{
          fontSize: 11, fontWeight: 700, padding: '4px 10px', borderRadius: 6,
          background: color + '15', color: color, letterSpacing: 0.5,
        }}>
          {isLow ? 'ACTION REQUIRED' : 'OPTIMAL'}
        </span>
      </div>

      {/* Progress */}
      <div style={{ marginBottom: 4 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 8, fontWeight: 600 }}>
          <span style={{ color: C.sub }}>Stock Level</span>
          <span style={{ color: isLow ? C.red : C.text }}>
            {p.current_stock} <span style={{ color: C.sub, fontWeight: 500 }}>/ {p.threshold} min</span>
          </span>
        </div>

        <div style={{ height: 6, borderRadius: 99, background: C.muted, overflow: 'hidden' }}>
          <div style={{
            width: `${pct}%`, height: '100%', background: color,
            transition: 'width 0.6s ease'
          }} />
        </div>
      </div>
    </div>
  );
};

/* ─────────────────────────────────────────────
   HEALTH BAR
───────────────────────────────────────────── */
const HealthBar = ({ products }) => {
  const low = products.filter(p => p.current_stock <= p.threshold).length;
  const ok = products.length - low;
  const pct = products.length ? Math.round((ok / products.length) * 100) : 100;
  const healthy = pct >= 70;

  return (
    <div className="ss-card" style={{ padding:'24px', display:'flex', alignItems:'center', gap:32, flexWrap:'wrap', animation:'fadeUp .38s ease 220ms both' }}>
      <div style={{ flex:'1 1 240px' }}>
        <div style={{ display:'flex', justifyContent:'space-between', marginBottom:10 }}>
          <span style={{ fontSize:13, fontWeight:700, color:C.sub }}>System Health</span>
          <span style={{ fontFamily:'JetBrains Mono, monospace', fontSize:14, fontWeight:700, color:healthy?C.green:C.red }}>{pct}%</span>
        </div>
        <div style={{ height:8, borderRadius:99, background:C.muted, overflow:'hidden' }}>
          <div style={{ width:`${pct}%`, height:'100%', borderRadius:99, background: healthy ? C.green : C.red, transition:'width .7s cubic-bezier(.4,0,.2,1)' }} />
        </div>
      </div>
      <div style={{ width:1, height:48, background:C.border }} />
      {[
        { label:'Healthy', n:ok, color:C.green },
        { label:'Low Stock', n:low, color:C.red },
        { label:'Total Zones', n:products.length, color:C.blue },
      ].map(({ label, n, color }) => (
        <div key={label} style={{ textAlign:'center', minWidth:64 }}>
          <div style={{ fontFamily:'JetBrains Mono, monospace', fontSize:28, fontWeight:700, color }}>{n}</div>
          <div style={{ fontSize:11, color:C.sub, fontWeight:700, marginTop:4, textTransform:'uppercase', letterSpacing:.6 }}>{label}</div>
        </div>
      ))}
      <div style={{ marginLeft:'auto', textAlign:'right' }}>
        <div style={{ fontSize:12, color:C.sub, fontWeight:600 }}>Last updated</div>
        <div style={{ fontFamily:'JetBrains Mono, monospace', fontSize:14, fontWeight:600, color:C.text, marginTop:4 }}>
          {new Date().toLocaleTimeString('en-MY', { timeZone: 'Asia/Kuala_Lumpur', hour:'2-digit', minute:'2-digit', second:'2-digit' })}
        </div>
      </div>
    </div>
  );
};

/* ─────────────────────────────────────────────
   RECENT ACTIVITY
───────────────────────────────────────────── */
const eventMeta = t => ({
  remove:  { label:'Removed', color:C.red, bg:C.redSoft },
  add:     { label:'Added', color:C.green, bg:C.greenSoft },
  restock: { label:'Restocked', color:C.blue, bg:C.blueSoft },
}[t] ?? { label: t ?? 'Event', color:C.text, bg:C.muted });

const RecentActivity = ({ events }) => (
  <div className="ss-card" style={{ padding:0, animation:'fadeUp .38s ease 280ms both', overflow:'hidden' }}>
    <div style={{ padding: '24px 24px 16px', borderBottom: `1px solid ${C.border}`, display:'flex', justifyContent:'space-between', alignItems:'center' }}>
      <div>
        <h3 style={{ fontSize:16, fontWeight:700, color:C.text }}>Recent Activity</h3>
        <p style={{ fontSize:13, color:C.sub, marginTop:4, fontWeight: 500 }}>Latest inventory changes</p>
      </div>
      <span className="ss-badge" style={{ color:C.sub, background:C.muted, fontSize: 12 }}>{events.length} events</span>
    </div>
    <div style={{ display:'flex', flexDirection:'column' }}>
      {events.length === 0 ? <p style={{ color:C.sub, fontSize:14, textAlign:'center', padding:'40px 0', fontWeight: 500 }}>No recent events</p>
        : events.slice(0,8).map((e, i) => {
          const m = eventMeta(e.event_type);
          return (
            <div key={i} className="zone-row" style={{ display:'flex', alignItems:'center', gap:16, padding:'14px 24px', borderBottom: i === 7 ? 'none' : `1px solid ${C.border}` }}>
              <span style={{ fontFamily:'JetBrains Mono, monospace', fontSize:12, color:C.sub, minWidth:52, flexShrink:0 }}>
                {e.timestamp ? parseDate(e.timestamp).toLocaleTimeString('en-MY', { timeZone: 'Asia/Kuala_Lumpur', hour:'2-digit', minute:'2-digit' }) : '--:--'}
              </span>
              <span className="ss-badge" style={{ color:m.color, background:m.bg, flexShrink:0, width: 80, justifyContent: 'center' }}>{m.label}</span>
              <span style={{ fontSize:14, color:C.text, fontWeight:600, flex:1, overflow:'hidden', whiteSpace:'nowrap', textOverflow:'ellipsis' }}>
                {e.products?.name ?? `Product ${e.product_id}`}
              </span>
              <span style={{ fontFamily:'JetBrains Mono, monospace', fontSize:13, fontWeight:600, color:C.sub, flexShrink:0 }}>
                {e.stock_before} <span style={{color: '#cbd5e1'}}>→</span> {e.stock_after}
              </span>
            </div>
          );
        })
      }
    </div>
  </div>
);

/* ─────────────────────────────────────────────
   MAIN DASHBOARD
───────────────────────────────────────────── */
export default function Dashboard() {
  const [stats, setStats] = useState(null);
  const [products, setProducts] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showWelcome, setShowWelcome] = useState(false);
  const [userName, setUserName] = useState('Store Owner');

  useEffect(() => {
    const storedUser = localStorage.getItem('smartShelfUser');
    if (storedUser) {
      try {
        const user = JSON.parse(storedUser);
        if (user?.user_metadata?.full_name) {
          setUserName(user.user_metadata.full_name.split(' ')[0]);
        } else if (user?.email) {
          setUserName(user.email.split('@')[0]);
        }
      } catch (e) {}
    }
    
    const dontShow = localStorage.getItem('smartShelfWelcomeDontShow');
    if (!dontShow) {
      const timer = setTimeout(() => setShowWelcome(true), 1000);
      return () => clearTimeout(timer);
    }
  }, []);

  const handleCloseWelcome = () => {
    const dontShowAgain = document.getElementById('dontShowAgain')?.checked;
    if (dontShowAgain) {
      localStorage.setItem('smartShelfWelcomeDontShow', 'true');
    }
    setShowWelcome(false);
  };

  const load = async () => {
    try {
      const [sR, pR, aR, eR] = await Promise.all([getStats(), getProducts(), getAlerts(), getEvents()]);
      setStats(sR.data);
      setProducts(pR.data);
      setAlerts(aR.data);
      setEvents(eR.data);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  useEffect(() => {
    load();
    const id = setInterval(load, 30000);
    return () => clearInterval(id);
  }, []);

  if (loading) {
    return (
      <>
        <style>{G}</style>
        <div style={{ display:'flex', justifyContent:'center', alignItems:'center', height:'80vh' }}>
          <div style={{ textAlign:'center' }}>
            <div style={{ width:32, height:32, margin:'0 auto 16px', border:`3px solid ${C.border}`, borderTop:`3px solid ${C.blue}`, borderRadius:'50%', animation:'spin 1s linear infinite' }} />
            <p style={{ fontSize:14, fontWeight: 500, color:C.sub }}>Loading Dashboard...</p>
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      <style>{G}</style>
      
      {showWelcome && <WelcomeModal onClose={handleCloseWelcome} userName={userName} />}
      
      <div style={{ fontFamily:'Plus Jakarta Sans, sans-serif', display:'flex', flexDirection:'column', gap:24, paddingBottom: 24 }}>
        {/* Header */}
        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', flexWrap:'wrap', gap:16 }}>
          <div>
            <h1 style={{ fontSize:32, fontWeight:800, color:C.text, letterSpacing:'-0.5px', lineHeight:1 }}>Dashboard</h1>
            <p style={{ fontSize:14, color:C.sub, marginTop:8, fontWeight:500 }}>Real-time monitoring across all shelf zones</p>
          </div>
          <div style={{ display:'flex', alignItems:'center', gap:12 }}>
            <div style={{ display:'flex', alignItems:'center', gap:8, padding:'8px 14px', background:C.card, border:`1px solid ${C.border}`, borderRadius:99, boxShadow: '0 1px 2px rgba(0,0,0,0.02)' }}>
              {dot(C.green, true)}
              <span style={{ fontSize:13, fontWeight:700, color:C.text, letterSpacing:.5 }}>LIVE STATUS</span>
            </div>
            <button className="ss-btn" onClick={load}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/></svg>
              Refresh
            </button>
          </div>
        </div>

        {stats && (
          <div style={{ display:'flex', gap:20, flexWrap:'wrap' }}>
            <StatCard label="Total Products" value={stats.total_products} color={C.blue} icon="📦" delay={0} />
            <StatCard label="Low Stock" value={stats.low_stock_count} color={C.red} icon="⚠️" delay={60} />
          </div>
        )}

        {/* Shelf Zones (Grid Layout) */}
        <div>
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-end', marginBottom:16 }}>
            <div>
              <h3 style={{ fontSize:16, fontWeight:700, color:C.text }}>Shelf Zones</h3>
              <p style={{ fontSize:13, color:C.sub, marginTop:4, fontWeight: 500 }}>Live stock levels by location</p>
            </div>
            <span className="ss-badge" style={{ background: C.muted, color: C.text, fontSize: 12 }}>{products.length} active zones</span>
          </div>
          <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill, minmax(320px, 1fr))', gap:20 }}>
            {[...products].sort((a,b)=>a.zone_id-b.zone_id).map((p,i)=>(
              <ZoneCard key={p.id} p={p} delay={180+i*40} />
            ))}
          </div>
        </div>

        {/* Health Bar */}
        <HealthBar products={products} />

        {/* Recent Activity */}
        <RecentActivity events={events} />
      </div>
    </>
  );
}