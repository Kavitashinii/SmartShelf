// backend/server.js
const express = require('express');
const cors = require('cors');
const supabase = require('./supabase');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());

// ========== AUTHENTICATION MIDDLEWARE ==========

const verifyToken = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader) {
      return res.status(401).json({ error: 'No token provided' });
    }

    const token = authHeader.split(' ')[1];
    const { data: { user }, error } = await supabase.auth.getUser(token);

    if (error || !user) {
      return res.status(401).json({ error: 'Invalid token' });
    }

    req.user = user;
    next();
  } catch (error) {
    console.error('Token verification error:', error);
    res.status(401).json({ error: 'Unauthorized' });
  }
};

// ========== AUTHENTICATION ROUTES ==========

// Test route (public)
app.get('/api/test', (req, res) => {
  res.json({ message: 'SmartShelf API is running!' });
});

// SIGN UP ROUTE
app.post('/api/auth/signup', async (req, res) => {
  console.log('📝 Signup request received:', req.body);
  
  try {
    const { email, password, full_name, role } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password required' });
    }

    // Create user in Supabase Auth
    const { data, error } = await supabase.auth.admin.createUser({
      email: email,
      password: password,
      email_confirm: true,
      user_metadata: {
        full_name: full_name || email.split('@')[0],
        role: role || 'staff'
      }
    });

    if (error) {
      console.error('Supabase create user error:', error);
      return res.status(400).json({ error: error.message });
    }

    console.log('✅ User created:', data.user.id);
    
    res.json({ 
      success: true, 
      message: 'User created successfully',
      user: data.user
    });

  } catch (error) {
    console.error('Signup error:', error);
    res.status(500).json({ error: error.message });
  }
});

// LOGIN ROUTE
app.post('/api/auth/login', async (req, res) => {
  console.log('🔐 Login request received:', req.body.email);
  
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password required' });
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email: email,
      password: password
    });

    if (error) {
      console.error('Login error:', error);
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Get user profile
    const { data: profile } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', data.user.id)
      .single();

    console.log('✅ User logged in:', data.user.email);
    
    res.json({ 
      success: true, 
      session: data.session,
      user: data.user,
      profile: profile
    });

  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: error.message });
  }
});

// LOGOUT ROUTE
app.post('/api/auth/logout', async (req, res) => {
  try {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
    res.json({ success: true, message: 'Logged out successfully' });
  } catch (error) {
    console.error('Logout error:', error);
    res.status(500).json({ error: error.message });
  }
});

// GET CURRENT USER
app.get('/api/auth/me', verifyToken, async (req, res) => {
  try {
    const { data: profile } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', req.user.id)
      .single();

    res.json({ 
      user: req.user,
      profile: profile
    });
  } catch (error) {
    console.error('Get user error:', error);
    res.status(500).json({ error: error.message });
  }
});

// UPDATE PROFILE (Full Name only)
app.patch('/api/auth/profile', verifyToken, async (req, res) => {
  try {
    const { full_name } = req.body;
    if (!full_name || full_name.trim() === '') {
      return res.status(400).json({ error: 'Full name is required' });
    }

    // 1. Update auth.users (user_metadata)
    const { data: userData, error: authError } = await supabase.auth.admin.updateUserById(req.user.id, {
      user_metadata: { ...req.user.user_metadata, full_name: full_name }
    });
    if (authError) throw authError;

    // 2. Update profiles table
    const { error: profileError } = await supabase
      .from('profiles')
      .update({ full_name: full_name })
      .eq('id', req.user.id);
    if (profileError) throw profileError;

    res.json({ success: true, user: userData.user, message: 'Profile updated successfully' });
  } catch (error) {
    console.error('Update profile error:', error);
    res.status(500).json({ error: error.message });
  }
});

// ========== USER MANAGEMENT (OWNER ONLY) ==========

// GET all users
app.get('/api/users', verifyToken, async (req, res) => {
  try {
    if (req.user.user_metadata?.role !== 'owner') {
      return res.status(403).json({ error: 'Forbidden: Store Owners only' });
    }
    const { data, error } = await supabase.auth.admin.listUsers();
    if (error) throw error;
    res.json(data.users);
  } catch (error) {
    console.error('Error fetching users:', error);
    res.status(500).json({ error: error.message });
  }
});

// DELETE a user
app.delete('/api/users/:id', verifyToken, async (req, res) => {
  try {
    if (req.user.user_metadata?.role !== 'owner') {
      return res.status(403).json({ error: 'Forbidden: Store Owners only' });
    }
    const { id } = req.params;
    
    // Prevent owner from deleting themselves
    if (req.user.id === id) {
      return res.status(400).json({ error: 'Cannot delete your own account' });
    }

    // Supabase often throws a foreign key constraint error if we don't delete the profile first (if no CASCADE)
    const { error: profileError } = await supabase.from('profiles').delete().eq('id', id);
    if (profileError) {
      console.error('Warning: Error deleting from profiles table:', profileError);
    }

    const { data, error } = await supabase.auth.admin.deleteUser(id);
    if (error) throw error;
    res.json({ success: true, message: 'User deleted successfully' });
  } catch (error) {
    console.error('Error deleting user:', error);
    res.status(500).json({ error: error.message });
  }
});

// ========== PROTECTED ROUTES ==========

// GET all products
app.get('/api/products', verifyToken, async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('products')
      .select('*')
      .order('zone_id');
    
    if (error) throw error;
    res.json(data);
  } catch (error) {
    console.error('Error fetching products:', error);
    res.status(500).json({ error: error.message });
  }
});

// TOGGLE PAUSE MONITORING FOR A PRODUCT
app.patch('/api/products/:id/pause', verifyToken, async (req, res) => {
  try {
    const { id } = req.params;
    const { paused } = req.body;

    if (paused === undefined) {
      return res.status(400).json({ error: 'Paused status required' });
    }

    const { data, error } = await supabase
      .from('products')
      .update({ paused: paused })
      .eq('id', id)
      .select();

    if (error) throw error;

    console.log(`🟡 Product ${id} pause status: ${paused ? 'PAUSED' : 'ACTIVE'}`);
    res.json({ success: true, paused: paused });

  } catch (error) {
    console.error('Error toggling pause:', error);
    res.status(500).json({ error: error.message });
  }
});

// ========== ZONE CONFIGURATION ENDPOINTS ==========

// UPDATE product name
app.patch('/api/products/:id/name', verifyToken, async (req, res) => {
  try {
    const { id } = req.params;
    const { name } = req.body;

    if (!name || name.trim() === '') {
      return res.status(400).json({ error: 'Product name is required' });
    }

    const { data, error } = await supabase
      .from('products')
      .update({ name: name })
      .eq('id', id)
      .select();

    if (error) throw error;

    console.log(`📝 Product ${id} renamed to: ${name}`);

    res.json({ success: true, name: name });

  } catch (error) {
    console.error('Error updating product name:', error);
    res.status(500).json({ error: error.message });
  }
});

// UPDATE product threshold
app.patch('/api/products/:id/threshold', verifyToken, async (req, res) => {
  try {
    const { id } = req.params;
    const { threshold } = req.body;

    if (!threshold || threshold < 1) {
      return res.status(400).json({ error: 'Threshold must be at least 1' });
    }

    const { data: product, error: fetchError } = await supabase
      .from('products')
      .select('*')
      .eq('id', id)
      .single();

    if (fetchError) throw fetchError;
    if (!product) return res.status(404).json({ error: 'Product not found' });

    const { data, error } = await supabase
      .from('products')
      .update({ threshold: threshold })
      .eq('id', id)
      .select();

    if (error) throw error;

    console.log(`⚙️ Product ${id} threshold updated to: ${threshold}`);

    // Check if stock is already below new threshold
    if (product.current_stock <= threshold) {
      const { data: existingAlert } = await supabase
        .from('alerts')
        .select('*')
        .eq('product_id', id)
        .eq('status', 'active')
        .maybeSingle();

      if (!existingAlert) {
        await supabase.from('alerts').insert({
          product_id: id,
          message: `Low stock: ${product.name} only ${product.current_stock} left!`,
          status: 'active',
          created_at: new Date()
        });
        console.log(`⚠️ Alert created for ${product.name} after threshold change`);
      }
    } else {
      // Stock is above new threshold, resolve any active alerts
      await supabase
        .from('alerts')
        .update({ status: 'resolved', resolved_at: new Date() })
        .eq('product_id', id)
        .eq('status', 'active');
    }

    res.json({ success: true, threshold: threshold });

  } catch (error) {
    console.error('Error updating threshold:', error);
    res.status(500).json({ error: error.message });
  }
});

// GET stats
app.get('/api/stats', verifyToken, async (req, res) => {
  try {
    const { data: products, error: productsError } = await supabase
      .from('products')
      .select('*');
    
    if (productsError) throw productsError;
    
    const lowStock = products.filter(p => p.current_stock <= p.threshold).length;
    
    const today = new Date().toISOString().split('T')[0];
    const { data: events, error: eventsError } = await supabase
      .from('inventory_events')
      .select('*')
      .gte('timestamp', today);
    
    if (eventsError) throw eventsError;
    
    const { data: alerts, error: alertsError } = await supabase
      .from('alerts')
      .select('*')
      .eq('status', 'active');
    
    if (alertsError) throw alertsError;
    
    res.json({
      total_products: products.length,
      low_stock_count: lowStock,
      today_events: events.length,
      active_alerts: alerts.length,
      total_stock: products.reduce((sum, p) => sum + p.current_stock, 0)
    });
  } catch (error) {
    console.error('Error fetching stats:', error);
    res.status(500).json({ error: error.message });
  }
});

// GET events
app.get('/api/events', verifyToken, async (req, res) => {
  try {
    const limit = req.query.limit || 500;
    
    const { data, error } = await supabase
      .from('inventory_events')
      .select(`
        *,
        products:product_id (name)
      `)
      .order('timestamp', { ascending: false })
      .limit(limit);
    
    if (error) throw error;
    res.json(data);
  } catch (error) {
    console.error('Error fetching events:', error);
    res.status(500).json({ error: error.message });
  }
});

// GET alerts
app.get('/api/alerts', verifyToken, async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('alerts')
      .select(`
        *,
        products:product_id (
          name,
          current_stock,
          threshold,
          zone_id
        )
      `)
      .order('created_at', { ascending: false })
      .limit(100);
    
    if (error) throw error;
    res.json(data);
  } catch (error) {
    console.error('Error fetching alerts:', error);
    res.status(500).json({ error: error.message });
  }
});

// GET zones
app.get('/api/zones', verifyToken, async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('products')
      .select('zone_id, name, current_stock, threshold, zone_x, zone_y, zone_width, zone_height')
      .order('zone_id');
    
    if (error) throw error;
    
    const zones = data.map(p => ({
      id: p.zone_id,
      name: p.name,
      stock: p.current_stock,
      threshold: p.threshold,
      position: {
        x: p.zone_x,
        y: p.zone_y,
        width: p.zone_width,
        height: p.zone_height
      }
    }));
    
    res.json(zones);
  } catch (error) {
    console.error('Error fetching zones:', error);
    res.status(500).json({ error: error.message });
  }
});

// RESTOCK product
app.post('/api/products/:id/restock', verifyToken, async (req, res) => {
  try {
    const { id } = req.params;
    const { quantity } = req.body;

    if (!quantity || quantity <= 0) {
      return res.status(400).json({ error: 'Invalid quantity' });
    }

    const { data: product, error: fetchError } = await supabase
      .from('products')
      .select('*')
      .eq('id', id)
      .single();

    if (fetchError) throw fetchError;
    if (!product) return res.status(404).json({ error: 'Product not found' });

    const newStock = product.current_stock + quantity;

    await supabase
      .from('products')
      .update({ current_stock: newStock })
      .eq('id', id);

    await supabase.from('inventory_events').insert({
      product_id: parseInt(id),
      zone_id: product.zone_id,
      event_type: 'restock',
      stock_before: product.current_stock,
      stock_after: newStock,
      details: `[${product.name}] Restocked ${quantity} units`
    });

    await supabase
      .from('alerts')
      .update({ status: 'resolved', resolved_at: new Date() })
      .eq('product_id', id)
      .eq('status', 'active');

    res.json({ 
      success: true, 
      new_stock: newStock,
      message: `Restocked ${quantity} units`
    });

  } catch (error) {
    console.error('Restock error:', error);
    res.status(500).json({ error: error.message });
  }
});

// UPDATE product stock
app.put('/api/products/:id/stock', verifyToken, async (req, res) => {
  try {
    const { id } = req.params;
    const { current_stock } = req.body;

    if (current_stock === undefined || current_stock < 0) {
      return res.status(400).json({ error: 'Invalid stock value' });
    }

    const { data: product, error: fetchError } = await supabase
      .from('products')
      .select('*')
      .eq('id', id)
      .single();

    if (fetchError) throw fetchError;
    if (!product) return res.status(404).json({ error: 'Product not found' });

    const oldStock = product.current_stock;
    const eventType = current_stock < oldStock ? 'reduce' : 'restock';

    await supabase
      .from('products')
      .update({ current_stock: current_stock })
      .eq('id', id);

    await supabase.from('inventory_events').insert({
      product_id: parseInt(id),
      zone_id: product.zone_id,
      event_type: eventType,
      stock_before: oldStock,
      stock_after: current_stock,
      details: `[${product.name}] ${current_stock < oldStock ? 'Stock reduced via UI' : 'Stock added via UI'}`
    });

    if (current_stock > product.threshold) {
      await supabase
        .from('alerts')
        .update({ status: 'resolved', resolved_at: new Date() })
        .eq('product_id', id)
        .eq('status', 'active');
    } else {
      const { data: existing } = await supabase
        .from('alerts')
        .select('*')
        .eq('product_id', id)
        .eq('status', 'active');

      if (existing && existing.length > 0) {
        await supabase
          .from('alerts')
          .update({ 
            message: `Low stock: ${product.name} only ${current_stock} left!`,
            created_at: new Date()
          })
          .eq('id', existing[0].id);
      } else {
        await supabase
          .from('alerts')
          .insert({
            product_id: parseInt(id),
            message: `Low stock: ${product.name} only ${current_stock} left!`,
            status: 'active',
            created_at: new Date()
          });
      }
    }

    res.json({ success: true, new_stock: current_stock });

  } catch (error) {
    console.error('Stock update error:', error);
    res.status(500).json({ error: error.message });
  }
});

// UPDATE product threshold (already added above)
// RESOLVE alert
app.patch('/api/alerts/:id/resolve', verifyToken, async (req, res) => {
  try {
    const { id } = req.params;

    await supabase
      .from('alerts')
      .update({ status: 'resolved', resolved_at: new Date() })
      .eq('id', id);

    res.json({ success: true, message: 'Alert resolved' });

  } catch (error) {
    console.error('Resolve alert error:', error);
    res.status(500).json({ error: error.message });
  }
});

// ========== ERROR HANDLING ==========
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ error: 'Internal server error' });
});

app.use((req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

// Start server
app.listen(PORT, () => {
  console.log('='.repeat(50));
  console.log(`🚀 SmartShelf API running on http://localhost:${PORT}`);
  console.log('='.repeat(50));
  console.log(`📋 Available endpoints:`);
  console.log(`   POST /api/auth/signup (public)`);
  console.log(`   POST /api/auth/login (public)`);
  console.log(`   GET  /api/auth/me (protected)`);
  console.log(`   POST /api/auth/logout (public)`);
  console.log(`   GET  /api/test (public)`);
  console.log(`   GET  /api/products (protected)`);
  console.log(`   PATCH /api/products/:id/pause (protected)`);
  console.log(`   PATCH /api/products/:id/name (protected)`);
  console.log(`   PATCH /api/products/:id/threshold (protected)`);
  console.log(`   GET  /api/stats (protected)`);
  console.log(`   GET  /api/events (protected)`);
  console.log(`   GET  /api/alerts (protected)`);
  console.log(`   GET  /api/zones (protected)`);
  console.log(`   POST /api/products/:id/restock (protected)`);
  console.log(`   PUT  /api/products/:id/stock (protected)`);
  console.log(`   PATCH /api/alerts/:id/resolve (protected)`);
  console.log('='.repeat(50));
});