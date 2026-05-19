// src/pages/Inventory.jsx
import { useEffect, useState } from 'react';
import { getProducts, restockProduct, updateProductStock, togglePauseZone as togglePauseZoneAPI } from '../api/api';

/* ─── Premium Solid Minimalist Theme (Darker Accents) ─── */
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

// ─── Helper Components ────────────────────────────────────────────────
const Badge = ({ color, children }) => (
  <span style={{
    background: color + '15',
    color: color,
    borderRadius: 6,
    padding: '4px 10px',
    fontSize: 11,
    fontWeight: 700,
    letterSpacing: 0.5,
  }}>
    {children}
  </span>
);

const Btn = ({ children, color = T.blue, onClick, small, outline, disabled }) => (
  <button
    onClick={onClick}
    disabled={disabled}
    style={{
      background: outline ? '#ffffff' : color + '15',
      border: outline ? `1px solid ${T.border}` : `1px solid transparent`,
      color: outline ? T.text : color,
      borderRadius: 8,
      padding: small ? '6px 14px' : '10px 20px',
      fontSize: small ? 12 : 13,
      fontWeight: 600,
      cursor: disabled ? 'not-allowed' : 'pointer',
      fontFamily: 'Plus Jakarta Sans, sans-serif',
      transition: 'all 0.2s ease',
      opacity: disabled ? 0.5 : 1,
      boxShadow: outline ? '0 1px 2px rgba(0,0,0,0.02)' : 'none',
    }}
    onMouseEnter={e => { 
      if (!disabled) {
        e.currentTarget.style.background = outline ? T.muted : color + '25'; 
      }
    }}
    onMouseLeave={e => { 
      if (!disabled) {
        e.currentTarget.style.background = outline ? '#ffffff' : color + '15'; 
      }
    }}
  >
    {children}
  </button>
);

// ─── Restock Form Modal ──────────────────────────────────────────────
const RestockFormModal = ({ product, onSave, onCancel }) => {
  const [qty, setQty] = useState('');

  const handleAdd = () => {
    if (qty && parseInt(qty) > 0) {
      onSave(product.id, parseInt(qty), 'add');
    }
  };

  const handleReduce = () => {
    if (qty && parseInt(qty) > 0) {
      onSave(product.id, parseInt(qty), 'reduce');
    }
  };

  return (
    <div style={{
      position: 'fixed',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      background: 'rgba(15, 23, 42, 0.4)',
      backdropFilter: 'blur(4px)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 1000,
      animation: 'fadeIn 0.3s ease',
    }}>
      <div style={{
        background: '#ffffff',
        border: `1px solid ${T.border}`,
        borderRadius: 20,
        padding: '28px 32px',
        width: 400,
        maxWidth: '90%',
        boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)',
      }}>
        <h3 style={{ fontSize: 20, fontWeight: 700, color: T.text, marginBottom: 8 }}>
          Restock: {product.name}
        </h3>
        <p style={{ fontSize: 13, color: T.sub, marginBottom: 24 }}>
          Current stock: <strong style={{ color: T.text }}>{product.current_stock}</strong> units
        </p>

        <div style={{ marginBottom: 24 }}>
          <label style={{ fontSize: 13, fontWeight: 600, color: T.sub, display: 'block', marginBottom: 8 }}>
            Quantity
          </label>
          <input
            type="number"
            min="1"
            value={qty}
            onChange={e => setQty(e.target.value)}
            placeholder="Enter quantity"
            style={{
              width: '100%',
              background: '#ffffff',
              border: `1px solid ${T.border}`,
              borderRadius: 10,
              padding: '12px 16px',
              color: T.text,
              fontSize: 14,
              fontFamily: 'JetBrains Mono, monospace',
              outline: 'none',
              transition: 'all 0.2s ease',
              boxShadow: '0 1px 2px rgba(0,0,0,0.02) inset'
            }}
            onFocus={e => e.currentTarget.style.borderColor = T.blue}
            onBlur={e => e.currentTarget.style.borderColor = T.border}
            autoFocus
          />
        </div>

        <div style={{ display: 'flex', gap: 12 }}>
          <Btn color={T.green} onClick={handleAdd} disabled={!qty || parseInt(qty) <= 0}>
            ➕ Add Stock
          </Btn>
          <Btn color={T.amber} onClick={handleReduce} disabled={!qty || parseInt(qty) <= 0 || product.current_stock - parseInt(qty) < 0}>
            ➖ Reduce Stock
          </Btn>
          <Btn color={T.sub} outline onClick={onCancel}>
            Cancel
          </Btn>
        </div>
      </div>
      <style>{`@keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }`}</style>
    </div>
  );
};

// ─── Pause Toggle Component ──────────────────────────────────────────
const PauseToggle = ({ product, isPaused, onToggle }) => (
  <div style={{
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    background: isPaused ? T.red + '10' : T.green + '10',
    borderRadius: 6,
    padding: '4px 10px',
  }}>
    <span style={{
      width: 8,
      height: 8,
      borderRadius: '50%',
      background: isPaused ? T.red : T.green,
      display: 'inline-block',
    }} />
    <span style={{ fontSize: 11, fontWeight: 700, color: isPaused ? T.red : T.green }}>
      {isPaused ? 'PAUSED' : 'ACTIVE'}
    </span>
    <button
      onClick={(e) => {
        e.stopPropagation();
        onToggle(product.id, product);
      }}
      style={{
        background: 'none',
        border: 'none',
        fontSize: 12,
        color: T.sub,
        cursor: 'pointer',
        padding: '2px 4px',
        fontWeight: 500,
        marginLeft: 4
      }}
    >
      {isPaused ? '▶ Resume' : '⏸ Pause'}
    </button>
  </div>
);

// ─── Filter Bar ──────────────────────────────────────────────────────
const FilterBar = ({ search, setSearch, filter, setFilter }) => (
  <div style={{ display: 'flex', gap: 12, marginBottom: 24, flexWrap: 'wrap' }}>
    <input
      placeholder="Search products..."
      value={search}
      onChange={e => setSearch(e.target.value)}
      style={{
        flex: 1,
        minWidth: 200,
        background: '#ffffff',
        border: `1px solid ${T.border}`,
        borderRadius: 10,
        padding: '10px 16px',
        color: T.text,
        fontSize: 14,
        outline: 'none',
        fontFamily: 'Plus Jakarta Sans, sans-serif',
        transition: 'all 0.2s ease',
        boxShadow: '0 1px 2px rgba(0,0,0,0.02)'
      }}
      onFocus={e => { e.currentTarget.style.borderColor = T.blue; e.currentTarget.style.boxShadow = '0 0 0 3px rgba(29, 78, 216, 0.15)'; }}
      onBlur={e => { e.currentTarget.style.borderColor = T.border; e.currentTarget.style.boxShadow = '0 1px 2px rgba(0,0,0,0.02)'; }}
    />
    {['All', 'In Stock', 'Low Stock'].map(f => (
      <button
        key={f}
        onClick={() => setFilter(f)}
        style={{
          background: filter === f ? T.blue + '10' : '#ffffff',
          border: `1px solid ${filter === f ? T.blue : T.border}`,
          color: filter === f ? T.blue : T.sub,
          borderRadius: 10,
          padding: '8px 16px',
          cursor: 'pointer',
          fontSize: 13,
          fontWeight: filter === f ? 700 : 600,
          transition: 'all 0.2s ease',
          boxShadow: filter === f ? 'none' : '0 1px 2px rgba(0,0,0,0.02)'
        }}
      >
        {f}
      </button>
    ))}
  </div>
);

// ─── Product Table ───────────────────────────────────────────────────
const ProductTable = ({ 
  products, 
  restockProductId, 
  pausedZones,
  setRestockProductId, 
  onRestock, 
  onTogglePause 
}) => {
  const headers = ['Product ID', 'Product Name', 'Zone', 'Status', 'Current Stock', 'Threshold', 'Actions'];

  return (
    <div style={{
      background: '#ffffff',
      border: `1px solid ${T.border}`,
      borderRadius: 16,
      overflow: 'hidden',
      boxShadow: '0 1px 3px rgba(0,0,0,0.04), 0 10px 15px -5px rgba(0,0,0,0.02)',
    }}>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
        <thead>
          <tr style={{ background: T.muted }}>
            {headers.map(h => (
              <th key={h} style={{
                padding: '16px 20px',
                textAlign: 'left',
                color: T.sub,
                fontSize: 11,
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: 0.5,
                borderBottom: `1px solid ${T.border}`,
              }}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {products.map((p) => {
            const isLow = p.current_stock <= p.threshold;
            const isPaused = pausedZones[p.id] || false;

            return (
              <tr key={p.id} style={{ borderBottom: `1px solid ${T.border}`, transition: 'background 0.2s ease' }} onMouseEnter={e => e.currentTarget.style.background=T.muted} onMouseLeave={e => e.currentTarget.style.background='#ffffff'}>
                <td style={{ padding: '16px 20px', fontFamily: 'JetBrains Mono, monospace', fontSize: 12, color: T.sub }}>
                  P{p.id.toString().padStart(3, '0')}
                </td>
                <td style={{ padding: '16px 20px', fontWeight: 600, color: T.text, fontSize: 14 }}>
                  {p.name}
                </td>
                <td style={{ padding: '16px 20px', color: T.sub, fontWeight: 500 }}>
                  Zone {p.zone_id}
                </td>
                <td style={{ padding: '16px 20px' }}>
                  <PauseToggle product={p} isPaused={isPaused} onToggle={onTogglePause} />
                </td>
                <td style={{ padding: '16px 20px', fontSize: 16, fontWeight: 700, color: isLow ? T.red : T.text }}>
                  {p.current_stock}
                </td>
                <td style={{ padding: '16px 20px', color: T.sub, fontWeight: 500 }}>
                  {p.threshold}
                </td>
                <td style={{ padding: '16px 20px' }}>
                  {restockProductId === p.id ? (
                    <div style={{ display: 'flex', gap: 8 }}>
                      <Btn small color={T.green} onClick={() => onRestock(p.id, null, null)}>
                        Save
                      </Btn>
                      <Btn small outline onClick={() => setRestockProductId(null)}>
                        Cancel
                      </Btn>
                    </div>
                  ) : (
                    <Btn small color={T.blue} outline onClick={() => setRestockProductId(p.id)}>
                      Manage Stock
                    </Btn>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <div style={{ padding: '16px 20px', borderTop: `1px solid ${T.border}`, background: '#ffffff' }}>
        <span style={{ fontSize: 13, color: T.sub, fontWeight: 500 }}>Showing {products.length} active products</span>
      </div>
    </div>
  );
};

// ─── MAIN INVENTORY PAGE ──────────────────────────────────────────────
export default function Inventory() {
  const [products, setProducts] = useState([]);
  const [filtered, setFiltered] = useState([]);
  const [loading, setLoading] = useState(true);
  const [restockProductId, setRestockProductId] = useState(null);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('All');
  const [toast, setToast] = useState(null);
  const [pausedZones, setPausedZones] = useState({});

  const loadProducts = async () => {
    try {
      const res = await getProducts();
      const sorted = res.data.sort((a, b) => a.zone_id - b.zone_id);
      setProducts(sorted);
      const pausedMap = {};
      sorted.forEach(product => { if (product.paused) pausedMap[product.id] = true; });
      setPausedZones(pausedMap);
    } catch (err) {
      console.error('Failed to load products:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadProducts(); }, []);

  useEffect(() => {
    let list = [...products];
    if (search) list = list.filter(p => p.name.toLowerCase().includes(search.toLowerCase()));
    if (filter === 'In Stock') list = list.filter(p => p.current_stock > p.threshold);
    if (filter === 'Low Stock') list = list.filter(p => p.current_stock <= p.threshold);
    setFiltered(list);
  }, [products, search, filter]);

  const handleTogglePause = async (productId, product) => {
    try {
      const newPausedState = !pausedZones[productId];
      await togglePauseZoneAPI(productId, newPausedState);
      setPausedZones(prev => ({ ...prev, [productId]: newPausedState }));
      showToast(`${product?.name} monitoring ${newPausedState ? 'paused' : 'resumed'}`, newPausedState ? T.amber : T.green);
    } catch (err) {
      showToast('Failed to update pause status', T.red);
    }
  };

  const handleRestock = async (productId, qty, action) => {
    try {
      const product = products.find(p => p.id === productId);
      
      if (action === 'add') {
        await restockProduct(productId, parseInt(qty));
        showToast(`${product.name}: +${qty} units`, T.green);
      } else if (action === 'reduce') {
        const newStock = product.current_stock - qty;
        await updateProductStock(productId, newStock);
        showToast(`${product.name}: -${qty} units`, T.amber);
      }
      
      setRestockProductId(null);
      loadProducts();
    } catch (err) {
      console.error('Restock error:', err);
      showToast('Restock failed', T.red);
    }
  };

  const showToast = (msg, color) => {
    setToast({ msg, color });
    setTimeout(() => setToast(null), 3000);
  };

  if (loading) {
    return <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '60vh', color: T.sub, fontWeight: 500 }}>Loading inventory...</div>;
  }

  const selectedProduct = products.find(p => p.id === restockProductId);

  return (
    <div>
      {toast && (
        <div style={{ position: 'fixed', top: 24, right: 24, zIndex: 999, background: '#ffffff', border: `1px solid ${T.border}`, borderRadius: 12, padding: '14px 20px', color: toast.color, boxShadow: '0 10px 25px rgba(0,0,0,0.1)', animation: 'slideInDown 0.3s ease', fontWeight: 600 }}>
          {toast.msg}
        </div>
      )}
      {restockProductId && selectedProduct && (
        <RestockFormModal product={selectedProduct} onSave={handleRestock} onCancel={() => setRestockProductId(null)} />
      )}
      <div style={{ marginBottom: 32 }}>
        <h1 style={{ fontSize: 32, fontWeight: 800, color: T.text, letterSpacing: '-0.5px' }}>Inventory Management</h1>
        <p style={{ color: T.sub, marginTop: 8, fontWeight: 500, fontSize: 14 }}>Manage products and stock levels across all zones.</p>
      </div>
      <FilterBar search={search} setSearch={setSearch} filter={filter} setFilter={setFilter} />
      <ProductTable
        products={filtered}
        restockProductId={restockProductId}
        pausedZones={pausedZones}
        setRestockProductId={setRestockProductId}
        onRestock={handleRestock}
        onTogglePause={handleTogglePause}
      />
    </div>
  );
}