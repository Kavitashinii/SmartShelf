// src/api/api.js
import axios from 'axios';
import io from 'socket.io-client';

const BASE_URL = 'http://localhost:5000/api';
const SOCKET_URL = 'http://localhost:5000';

// ========== SOCKET.IO CONNECTION ==========

let socket = null;
let socketEventListeners = {};

// Connect to WebSocket server
export const connectSocket = () => {
  if (!socket) {
    socket = io(SOCKET_URL, {
      transports: ['websocket', 'polling'],
      withCredentials: true
    });
    
    socket.on('connect', () => {
      console.log('🔌 Socket connected:', socket.id);
      const user = getCurrentUserFromStorage();
      if (user && user.id) {
        socket.emit('register', user.id);
      }
    });
    
    socket.on('disconnect', () => {
      console.log('🔌 Socket disconnected');
    });
    
    socket.on('connect_error', (error) => {
      console.error('Socket connection error:', error);
    });
  }
  return socket;
};

// Disconnect WebSocket
export const disconnectSocket = () => {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
};

// Listen for new alerts
export const onNewAlert = (callback) => {
  const socket = connectSocket();
  if (!socketEventListeners.newAlert) {
    socket.on('new_alert', (alert) => {
      console.log('🔔 New alert received:', alert);
      callback(alert);
    });
    socketEventListeners.newAlert = true;
  }
};

// Listen for stock updates
export const onStockUpdate = (callback) => {
  const socket = connectSocket();
  if (!socketEventListeners.stockUpdate) {
    socket.on('stock_update', (product) => {
      console.log('📊 Stock update received:', product);
      callback(product);
    });
    socketEventListeners.stockUpdate = true;
  }
};

// Listen for zone configuration updates
export const onZoneConfigUpdate = (callback) => {
  const socket = connectSocket();
  if (!socketEventListeners.zoneConfigUpdate) {
    socket.on('zone_config_update', (update) => {
      console.log('📝 Zone config update received:', update);
      callback(update);
    });
    socketEventListeners.zoneConfigUpdate = true;
  }
};

// Remove all socket listeners
export const removeSocketListeners = () => {
  if (socket) {
    if (socketEventListeners.newAlert) {
      socket.off('new_alert');
      delete socketEventListeners.newAlert;
    }
    if (socketEventListeners.stockUpdate) {
      socket.off('stock_update');
      delete socketEventListeners.stockUpdate;
    }
    if (socketEventListeners.zoneConfigUpdate) {
      socket.off('zone_config_update');
      delete socketEventListeners.zoneConfigUpdate;
    }
  }
};

// Create axios instance with auth token interceptor
const api = axios.create({
  baseURL: BASE_URL,
});

// Add token to all requests automatically
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('smartShelfToken');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Handle 401 responses (unauthorized)
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      // Token expired or invalid, redirect to login
      localStorage.removeItem('smartShelfToken');
      localStorage.removeItem('smartShelfUser');
      disconnectSocket();
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

// ========== AUTHENTICATION ENDPOINTS ==========

// Sign up new user
export const signup = (email, password, full_name, role = 'staff') => 
  axios.post(`${BASE_URL}/auth/signup`, { email, password, full_name, role });

// Login user
export const login = (email, password) => 
  axios.post(`${BASE_URL}/auth/login`, { email, password });

// Get current user (with token)
export const getCurrentUser = () => api.get('/auth/me');

// Logout user
export const logout = () => {
  localStorage.removeItem('smartShelfToken');
  localStorage.removeItem('smartShelfUser');
  disconnectSocket();
  return axios.post(`${BASE_URL}/auth/logout`);
};

// ========== USER MANAGEMENT ENDPOINTS ==========

// Get all users (Owner only)
export const getUsers = () => api.get('/users');

// Delete a user (Owner only)
export const deleteUser = (id) => api.delete(`/users/${id}`);

// Update current user's profile (Any authenticated user)
export const updateProfile = (full_name) => api.patch('/auth/profile', { full_name });

// ========== HELPER FUNCTIONS ==========

// Check if user is authenticated
export const isAuthenticated = () => {
  const token = localStorage.getItem('smartShelfToken');
  return !!token;
};

// Get current user from localStorage
export const getCurrentUserFromStorage = () => {
  const user = localStorage.getItem('smartShelfUser');
  return user ? JSON.parse(user) : null;
};

// Store auth data after login
export const setAuthData = (token, user) => {
  localStorage.setItem('smartShelfToken', token);
  localStorage.setItem('smartShelfUser', JSON.stringify(user));
  connectSocket();
};

// Clear auth data on logout
export const clearAuthData = () => {
  localStorage.removeItem('smartShelfToken');
  localStorage.removeItem('smartShelfUser');
  disconnectSocket();
};

// ========== PRODUCT ENDPOINTS ==========

// Get stats
export const getStats = () => api.get('/stats');

// Get all products
export const getProducts = () => api.get('/products');

// Get single product by ID
export const getProduct = (id) => api.get(`/products/${id}`);

// Get low stock products
export const getLowStockProducts = () => api.get('/products/low-stock');

// Get events for a specific product
export const getProductEvents = (id) => api.get(`/products/${id}/events`);

// Restock a product (add quantity)
export const restockProduct = (id, quantity) => 
  api.post(`/products/${id}/restock`, { quantity });

// Update product stock directly (set exact quantity)
export const updateProductStock = (id, current_stock) => 
  api.put(`/products/${id}/stock`, { current_stock });

// Update product threshold (alias for updateThreshold)
export const updateProductThreshold = (id, threshold) => 
  api.patch(`/products/${id}/threshold`, { threshold });

// Update product threshold (original name)
export const updateThreshold = (id, threshold) => 
  api.patch(`/products/${id}/threshold`, { threshold });

// Toggle pause monitoring for a product zone
export const togglePauseZone = (id, paused) => 
  api.patch(`/products/${id}/pause`, { paused });

// ========== ZONE CONFIGURATION ENDPOINTS ==========

// Update product name
export const updateProductName = (id, name) => 
  api.patch(`/products/${id}/name`, { name });

// ========== ALERT ENDPOINTS ==========

// Get all alerts (active + resolved)
export const getAlerts = () => api.get('/alerts');

// Get only active alerts
export const getActiveAlerts = () => api.get('/alerts/active');

// Get all alerts (alias for backwards compatibility)
export const getAllAlerts = () => api.get('/alerts');

// Resolve a specific alert
export const resolveAlert = (id) => 
  api.patch(`/alerts/${id}/resolve`);

// ========== EVENT ENDPOINTS ==========

// Get recent inventory events
export const getEvents = () => api.get('/events');

// Get events for a specific product
export const getEventsByProduct = (id) => api.get(`/products/${id}/events`);

// ========== ZONE ENDPOINTS ==========

// Get zone positions
export const getZones = () => api.get('/zones');

// ========== TEST ENDPOINT ==========

// Test API connection (public, no auth)
export const testApi = () => axios.get(`${BASE_URL}/test`);

// Export the api instance for custom requests
export default api;