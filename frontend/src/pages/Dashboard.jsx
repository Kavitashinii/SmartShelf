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
  @keyframes spin  { to { transform: rotate(360deg); } }
  @keyframes pulse { 0%,100% { opacity:1; transform:scale(1); } 50% { opacity:.5; transform:scale(.85); } }

  .ss-card {
    background: #ffffff;
    border: 1px solid #e6e9ef;
    border-radius: 16px;
    box-shadow: 0 1px 2px rgba(0,0,0,.04), 0 2px 8px rgba(0,0,0,.04);
    transition: box-shadow .2s ease, transform .2s ease;
  }
  .ss-card:hover {
    box-shadow: 0 2px 4px rgba(0,0,0,.06), 0 6px 20px rgba(0,0,0,.08);
    transform: translateY(-1px);
  }

  .ss-btn {
    display: inline-flex; align-items: center; gap: 6px;
    padding: 9px 18px; border-radius: 10px; border: none;
    font-family: 'Plus Jakarta Sans', sans-serif;
    font-size: 13px; font-weight: 600; cursor: pointer;
    transition: opacity .15s, transform .1s;
  }
  .ss-btn:hover  { opacity: .88; }
  .ss-btn:active { transform: scale(.97); }

  .ss-badge {
    display: inline-flex; align-items: center; gap: 4px;
    padding: 3px 10px; border-radius: 99px;
    font-size: 11px; font-weight: 700; letter-spacing: .3px;
  }

  .zone-row:nth-child(odd) { background: #f6f8fb; }
  
  .modal-overlay {
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
    background: rgba(0,0,0,0.4);
    backdrop-filter: blur(3px);
    z-index: 1000;
    display: flex;
    align-items: center;
    justify-content: center;
    animation: fadeIn 0.2s ease;
  }
  
  .modal-content {
    background: white;
    border-radius: 20px;
    max-width: 400px;
    width: 90%;
    animation: slideInDown 0.3s ease;
    box-shadow: 0 20px 35px -10px rgba(0,0,0,0.2);
  }
`;

const C = {
  page:   '#eef2f5',
  card:   '#ffffff',
  text:   '#1a2634',
  sub:    '#5b6e8c',
  border: '#e2e8f0',
  muted:  '#eef2f6',
  blue:   '#2c5f8a',   blueSoft: '#e8f0f7',
  green:  '#2b6e5c',   greenSoft:'#eaf5f2',
  red:    '#b33a3a',   redSoft:  '#fdf0f0',
  amber:  '#a4662a',   amberSoft:'#fef5e8',
  violet: '#5b4b8a',   violetSoft:'#f2eff7',
};

const dot = (color, pulse=false) => (
  <span style={{
    width:7, height:7, borderRadius:'50%',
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
   SIMPLE WELCOME MODAL - NO COMPLEX LOGIC
───────────────────────────────────────────── */
const WelcomeModal = ({ onClose, userName }) => (
  <div className="modal-overlay" onClick={onClose}>
    <div className="modal-content" onClick={(e) => e.stopPropagation()}>
      <div style={{ 
        background: `linear-gradient(135deg, ${C.blue} 0%, #1a4a6e 100%)`,
        padding: '32px 28px 24px',
        borderRadius: '20px 20px 0 0',
        color: 'white',
        textAlign: 'center'
      }}>
        <span style={{ fontSize: 48, display: 'block', marginBottom: 12 }}>👋</span>
        <h2 style={{ fontSize: 22, fontWeight: 700, marginBottom: 6 }}>
          Welcome, {userName}!
        </h2>
        <p style={{ fontSize: 13, opacity: 0.85, margin: 0 }}>
          Your SmartShelf is ready.
        </p>
      </div>

      <div style={{ padding: '24px 28px', textAlign: 'center' }}>
        <p style={{ fontSize: 14, color: C.sub, marginBottom: 24, lineHeight: 1.5 }}>
          Monitor your inventory in real-time, get low-stock alerts, and track sales analytics.
        </p>
        
        <div style={{ display: 'flex', gap: 12, justifyContent: 'center', alignItems: 'center', flexWrap: 'wrap' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
            <input 
              type="checkbox" 
              id="dontShowAgain"
              style={{ width: 16, height: 16, cursor: 'pointer' }}
            />
            <span style={{ fontSize: 12, color: C.sub }}>Don't show again</span>
          </label>
          <button
            onClick={onClose}
            className="ss-btn"
            style={{ background: C.blue, color: 'white', padding: '8px 24px' }}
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
const StatCard = ({ label, value, color, gradient, icon, delay=0 }) => (
  <div className="ss-card" style={{
    flex:1, minWidth:155,
    padding:'22px 22px 18px',
    animation:`fadeUp .4s ease ${delay}ms both`,
    position:'relative',
    overflow:'hidden',
    background: `linear-gradient(135deg, #ffffff 0%, ${gradient} 100%)`,
    borderTop: `3px solid ${color}`,
  }}>
    <div style={{ position:'relative', zIndex:2 }}>
      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', marginBottom:14 }}>
        <span style={{ fontSize:11, fontWeight:700, color:C.sub, textTransform:'uppercase', letterSpacing:1 }}>
          {label}
        </span>
        <span style={{
          width:36, height:36, borderRadius:12, background:`${color}15`,
          display:'flex', alignItems:'center', justifyContent:'center',
          fontSize:18, backdropFilter:'blur(2px)',
        }}>{icon}</span>
      </div>
      <div style={{
        fontFamily:'JetBrains Mono, monospace',
        fontSize:42, fontWeight:600, lineHeight:1,
        color:C.text, letterSpacing:-1,
      }}>
        {value ?? '—'}
      </div>
    </div>
    <div style={{
      position:'absolute', bottom:-15, right:-15,
      fontSize:80, opacity:0.06, pointerEvents:'none',
    }}>{icon}</div>
  </div>
);

/* ─────────────────────────────────────────────
   ZONE CARD
───────────────────────────────────────────── */
const ZoneCard = ({ p, delay=0 }) => {
  const isLow = p.current_stock <= p.threshold;
  const pct   = Math.min(100, (p.current_stock / Math.max(p.threshold * 3, 10)) * 100);

  return (
    <div className="ss-card" style={{
      padding:'18px 18px 16px',
      animation:`fadeUp .38s ease ${delay}ms both`,
      borderLeft:`3px solid ${isLow ? C.red : C.green}`,
    }}>
      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:10 }}>
        <span style={{ fontFamily:'JetBrains Mono, monospace', fontSize:10, fontWeight:500, color:C.sub, letterSpacing:.8 }}>
          ZONE {p.zone_id}
        </span>
        <span className="ss-badge" style={{ color: isLow?C.red:C.green, background: isLow?C.redSoft:C.greenSoft }}>
          {dot(isLow?C.red:C.green, isLow)}
          {isLow ? 'Low' : 'OK'}
        </span>
      </div>
      <div style={{ fontSize:14, fontWeight:700, color:C.text, marginBottom:14, whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis' }}>
        {p.name}
      </div>
      <div style={{ height:5, borderRadius:99, background:C.muted, marginBottom:10, overflow:'hidden' }}>
        <div style={{
          width:`${pct}%`, height:'100%', borderRadius:99,
          background: isLow ? `linear-gradient(90deg, ${C.red}, #cc6b6b)` : `linear-gradient(90deg, ${C.green}, #4c9a8a)`,
          transition:'width .55s cubic-bezier(.4,0,.2,1)',
        }} />
      </div>
      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'baseline' }}>
        <span style={{ fontSize:11, color:C.sub }}>In stock</span>
        <span style={{ fontFamily:'JetBrains Mono, monospace', fontSize:16, fontWeight:500, color:isLow?C.red:C.text }}>
          {p.current_stock}
          <span style={{ fontSize:11, color:C.sub, fontWeight:400 }}> / {p.threshold} min</span>
        </span>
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
    <div className="ss-card" style={{ padding:'18px 26px', display:'flex', alignItems:'center', gap:28, flexWrap:'wrap', animation:'fadeUp .38s ease 220ms both' }}>
      <div style={{ flex:'1 1 200px' }}>
        <div style={{ display:'flex', justifyContent:'space-between', marginBottom:7 }}>
          <span style={{ fontSize:12, fontWeight:600, color:C.sub }}>Overall Health</span>
          <span style={{ fontFamily:'JetBrains Mono, monospace', fontSize:13, fontWeight:500, color:healthy?C.green:C.red }}>{pct}%</span>
        </div>
        <div style={{ height:7, borderRadius:99, background:C.muted, overflow:'hidden' }}>
          <div style={{ width:`${pct}%`, height:'100%', borderRadius:99, background: healthy ? `linear-gradient(90deg, ${C.green}, #4c9a8a)` : `linear-gradient(90deg, ${C.red}, #cc6b6b)`, transition:'width .7s cubic-bezier(.4,0,.2,1)' }} />
        </div>
      </div>
      <div style={{ width:1, height:36, background:C.border }} />
      {[
        { label:'In Stock', n:ok, color:C.green },
        { label:'Low Stock', n:low, color:C.red },
        { label:'Zones', n:products.length, color:C.blue },
      ].map(({ label, n, color }) => (
        <div key={label} style={{ textAlign:'center', minWidth:56 }}>
          <div style={{ fontFamily:'JetBrains Mono, monospace', fontSize:26, fontWeight:500, color }}>{n}</div>
          <div style={{ fontSize:11, color:C.sub, fontWeight:600, marginTop:2, textTransform:'uppercase', letterSpacing:.6 }}>{label}</div>
        </div>
      ))}
      <div style={{ marginLeft:'auto', textAlign:'right' }}>
        <div style={{ fontSize:11, color:C.sub, fontWeight:500 }}>Last updated</div>
        <div style={{ fontFamily:'JetBrains Mono, monospace', fontSize:12, color:C.text, marginTop:1 }}>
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
}[t] ?? { label: t ?? 'Event', color:C.sub, bg:C.muted });

const RecentActivity = ({ events }) => (
  <div className="ss-card" style={{ padding:24, animation:'fadeUp .38s ease 280ms both' }}>
    <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:20 }}>
      <div><h3 style={{ fontSize:15, fontWeight:700, color:C.text }}>Recent Activity</h3><p style={{ fontSize:12, color:C.sub, marginTop:2 }}>Latest inventory changes</p></div>
      <span className="ss-badge" style={{ color:C.violet, background:C.violetSoft }}>{events.length} events</span>
    </div>
    <div style={{ display:'flex', flexDirection:'column' }}>
      {events.length === 0 ? <p style={{ color:C.sub, fontSize:13, textAlign:'center', padding:'28px 0' }}>No recent events</p>
        : events.slice(0,8).map((e, i) => {
          const m = eventMeta(e.event_type);
          return (
            <div key={i} className="zone-row" style={{ display:'flex', alignItems:'center', gap:12, padding:'9px 10px', borderRadius:8 }}>
              <span style={{ fontFamily:'JetBrains Mono, monospace', fontSize:11, color:C.sub, minWidth:44, flexShrink:0 }}>
                {e.timestamp ? parseDate(e.timestamp).toLocaleTimeString('en-MY', { timeZone: 'Asia/Kuala_Lumpur', hour:'2-digit', minute:'2-digit' }) : '--:--'}
              </span>
              <span className="ss-badge" style={{ color:m.color, background:m.bg, flexShrink:0 }}>{m.label}</span>
              <span style={{ fontSize:13, color:C.text, fontWeight:500, flex:1, overflow:'hidden', whiteSpace:'nowrap', textOverflow:'ellipsis' }}>
                {e.products?.name ?? `Product ${e.product_id}`}
              </span>
              <span style={{ fontFamily:'JetBrains Mono, monospace', fontSize:11, color:C.sub, flexShrink:0 }}>
                {e.stock_before} → {e.stock_after}
              </span>
            </div>
          );
        })
      }
    </div>
  </div>
);

/* ─────────────────────────────────────────────
   MAIN DASHBOARD - SUPER SIMPLE WELCOME LOGIC
───────────────────────────────────────────── */
export default function Dashboard() {
  const [stats, setStats] = useState(null);
  const [products, setProducts] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showWelcome, setShowWelcome] = useState(false);
  const [userName, setUserName] = useState('Store Owner');

  // SIMPLE: Show welcome modal when component mounts (after login)
  useEffect(() => {
    // Get user name from localStorage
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
    
    // Check if user has clicked "Don't show again" before
    const dontShow = localStorage.getItem('smartShelfWelcomeDontShow');
    if (!dontShow) {
      // Show modal after 1 second
      const timer = setTimeout(() => {
        setShowWelcome(true);
      }, 1000);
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
            <div style={{ width:28, height:28, margin:'0 auto 12px', border:`2px solid ${C.border}`, borderTop:`2px solid ${C.blue}`, borderRadius:'50%', animation:'spin 1s linear infinite' }} />
            <p style={{ fontSize:13, color:C.sub }}>Loading SmartShelf...</p>
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      <style>{G}</style>
      
      {/* Welcome Modal - SIMPLE */}
      {showWelcome && <WelcomeModal onClose={handleCloseWelcome} userName={userName} />}
      
      <div style={{ fontFamily:'Plus Jakarta Sans, sans-serif', display:'flex', flexDirection:'column', gap:20 }}>
        {/* Header */}
        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', flexWrap:'wrap', gap:14 }}>
          <div>
            <div style={{ display:'flex', alignItems:'center', gap:8, marginBottom:6 }}>
              <span style={{ fontSize:11, fontWeight:700, color:C.sub, textTransform:'uppercase', letterSpacing:1.2 }}>SmartShelf</span>
              <span style={{ width:1, height:12, background:C.border, display:'inline-block' }} />
              <span style={{ fontSize:11, fontWeight:700, color:C.sub, textTransform:'uppercase', letterSpacing:1.2 }}>Inventory</span>
            </div>
            <h1 style={{ fontSize:30, fontWeight:800, color:C.text, letterSpacing:'-.6px', lineHeight:1 }}>Dashboard</h1>
            <p style={{ fontSize:13, color:C.sub, marginTop:5, fontWeight:500 }}>Real-time monitoring across all shelf zones</p>
          </div>
          <div style={{ display:'flex', alignItems:'center', gap:12 }}>
            <div style={{ display:'flex', alignItems:'center', gap:6, padding:'6px 12px', background:'#fff', border:`1px solid ${C.border}`, borderRadius:99 }}>
              {dot(C.green, true)}
              <span style={{ fontSize:12, fontWeight:700, color:C.green, letterSpacing:.5 }}>LIVE</span>
            </div>
            <button className="ss-btn" onClick={load} style={{ background:C.blue, color:'#fff', boxShadow:`0 2px 8px ${C.blue}33` }}>↻ Refresh</button>
          </div>
        </div>

        {stats && (
          <div style={{ display:'flex', gap:14, flexWrap:'wrap' }}>
            <StatCard label="Total Products" value={stats.total_products} color={C.blue} gradient="#f0f6ff" icon="📦" delay={0} />
            <StatCard label="Low Stock" value={stats.low_stock_count} color={C.red} gradient="#fff5f5" icon="⚠️" delay={60} />
          </div>
        )}

        {/* Shelf Zones */}
        <div className="ss-card" style={{ padding:24, animation:'fadeUp .38s ease 160ms both' }}>
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:20 }}>
            <div><h3 style={{ fontSize:15, fontWeight:700, color:C.text }}>Shelf Zones</h3><p style={{ fontSize:12, color:C.sub, marginTop:2 }}>Live stock levels by location</p></div>
            <span style={{ fontFamily:'JetBrains Mono, monospace', fontSize:11, color:C.sub }}>{products.length} zones active</span>
          </div>
          <div style={{ display:'grid', gridTemplateColumns:'repeat(3, 1fr)', gap:14 }}>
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