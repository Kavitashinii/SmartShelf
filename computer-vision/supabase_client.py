"""
SmartShelf - Supabase Database Client
Matches your class diagram: Product, InventoryEvent, Notification
"""

import os
from supabase import create_client, Client
from dotenv import load_dotenv
from datetime import datetime

# Load environment variables
load_dotenv()

class SupabaseClient:
    def __init__(self):
        self.url = os.getenv("SUPABASE_URL")
        self.key = os.getenv("SUPABASE_KEY")
        
        print("\n" + "=" * 50)
        print("🔌 INITIALIZING SUPABASE CLIENT")
        print("=" * 50)
        
        if not self.url or not self.key:
            raise ValueError("❌ Missing SUPABASE_URL or SUPABASE_KEY in .env file")
        
        print(f"📡 Connecting to: {self.url[:30]}...")
        print(f"🔑 Using key: {self.key[:15]}...")
        
        self.supabase: Client = create_client(self.url, self.key)
        print("✅ Connected to Supabase database")
        
        # Quick test connection
        try:
            test = self.supabase.table('products').select('*').limit(1).execute()
            print("✅ Successfully queried products table")
        except Exception as e:
            print(f"❌ Error querying products table: {e}")
        
        print("=" * 50)
    
    # ========== PRODUCT CLASS METHODS ==========
    def get_products(self):
        """Get all products (matches Product class)"""
        print("\n📡 Fetching ALL products from Supabase...")
        try:
            response = self.supabase.table('products').select('*').order('zone_id').execute()
            print(f"✅ Found {len(response.data)} products:")
            
            for p in response.data:
                stock_str = f"{p['current_stock']:2d}"
                print(f"   📦 ID {p['id']:2d} | Zone {p['zone_id']}: {p['name']:12} | Stock: {stock_str} | Threshold: {p['threshold']}")
            
            return response.data
        except Exception as e:
            print(f"❌ Error fetching products: {e}")
            return []
    
    def get_product(self, product_id):
        """Get a specific product by ID"""
        print(f"🔍 Fetching product ID: {product_id}")
        try:
            response = self.supabase.table('products')\
                .select('*')\
                .eq('id', product_id)\
                .execute()
            
            if response.data:
                p = response.data[0]
                print(f"✅ Found: {p['name']} (Zone: {p['zone_id']}, Stock: {p['current_stock']})")
                return p
            else:
                print(f"❌ Product {product_id} not found")
                return None
        except Exception as e:
            print(f"❌ Error fetching product {product_id}: {e}")
            return None
    
    def update_product_stock(self, product_id, new_stock):
        """Update product stock (matches Product.updateStock())"""
        print(f"\n🔄 Updating product {product_id} to stock: {new_stock}")
        
        try:
            # First get current stock for logging
            product = self.get_product(product_id)
            if not product:
                print(f"❌ Cannot update: Product {product_id} not found")
                return None
            
            old_stock = product['current_stock']
            zone_id = product['zone_id']
            product_name = product['name']
            threshold = product['threshold']
            
            print(f"   📦 Product: {product_name}")
            print(f"   🎯 Zone ID: {zone_id}")
            print(f"   📊 Stock: {old_stock} → {new_stock}")
            
            # Update stock
            response = self.supabase.table('products')\
                .update({'current_stock': new_stock})\
                .eq('id', product_id)\
                .execute()
            
            if response.data:
                print(f"✅ Stock updated successfully!")
                
                # Determine event type
                if new_stock < old_stock:
                    event_type = 'remove'
                elif new_stock > old_stock:
                    event_type = 'add'
                else:
                    event_type = 'restock'
                
                # Log event
                log_result = self.log_event(
                    product_id=product_id,
                    zone_id=zone_id,
                    event_type=event_type,
                    stock_before=old_stock,
                    stock_after=new_stock,
                    details=f"[{product_name}] Stock updated from {old_stock} to {new_stock}"
                )
                
                if log_result:
                    print(f"   ✅ Event logged for zone {zone_id}")
                else:
                    print(f"   ⚠️ Event logging failed")
                
                # Check for low stock - REPLACE existing alert with latest
                if new_stock <= threshold:
                    print(f"⚠️ Low stock detected! Updating alert for {product_name} at stock level {new_stock}")
                    self.update_or_create_alert(
                        product_id=product_id,
                        message=f"Low stock: {product_name} only {new_stock} left!",
                        stock_level=new_stock
                    )
                else:
                    # Stock is above threshold - resolve any existing alerts
                    print(f"✅ Stock back to normal, resolving alerts for {product_name}")
                    self.resolve_alerts_by_product(product_id)
                
                return response.data
            else:
                print(f"❌ No data returned from update")
                return None
            
        except Exception as e:
            print(f"❌ Error updating stock: {e}")
            return None
    
    # ========== INVENTORY EVENT CLASS METHODS ==========
    def log_event(self, product_id, zone_id, event_type, stock_before, stock_after, details=""):
        """Log an inventory event (matches InventoryEvent.logEvent())"""
        print(f"📝 Logging event: {event_type} for product {product_id} in zone {zone_id}")
        
        data = {
            'product_id': product_id,
            'zone_id': zone_id,
            'event_type': event_type,
            'stock_before': stock_before,
            'stock_after': stock_after,
            'details': details,
            'timestamp': datetime.utcnow().isoformat() + 'Z'
        }
        
        try:
            response = self.supabase.table('inventory_events')\
                .insert(data)\
                .execute()
            print(f"✅ Event logged successfully for zone {zone_id}")
            return response.data
        except Exception as e:
            print(f"❌ Error logging event: {e}")
            return None
    
    def get_recent_events(self, limit=10):
        """Get recent inventory events"""
        print(f"📋 Fetching recent {limit} events...")
        try:
            response = self.supabase.table('inventory_events')\
                .select('*, products(name)')\
                .order('timestamp', desc=True)\
                .limit(limit)\
                .execute()
            print(f"✅ Found {len(response.data)} events")
            return response.data
        except Exception as e:
            print(f"❌ Error fetching events: {e}")
            return []
    
    # ========== NOTIFICATION CLASS METHODS ==========
    def update_or_create_alert(self, product_id, message, stock_level=None):
        """
        Update existing active alert with new message, or create new one.
        Only ONE active alert per product at a time.
        """
        print(f"🔔 Updating/Creating alert for product {product_id}: {message}")
        
        try:
            # Check if there's already an active alert for this product
            existing = self.supabase.table('alerts')\
                .select('*')\
                .eq('product_id', product_id)\
                .eq('status', 'active')\
                .execute()
            
            if existing.data:
                # Update existing alert with new message
                alert_id = existing.data[0]['id']
                response = self.supabase.table('alerts')\
                    .update({
                        'message': message,
                        'created_at': datetime.utcnow().isoformat() + 'Z'
                    })\
                    .eq('id', alert_id)\
                    .execute()
                print(f"✅ Alert updated! (was ID {alert_id})")
                return response.data
            else:
                # Create new alert
                data = {
                    'product_id': product_id,
                    'message': message,
                    'status': 'active',
                    'created_at': datetime.utcnow().isoformat() + 'Z'
                }
                response = self.supabase.table('alerts')\
                    .insert(data)\
                    .execute()
                print(f"✅ New alert created!")
                return response.data
            
        except Exception as e:
            print(f"❌ Error updating/creating alert: {e}")
            return None
    
    def get_active_alerts(self):
        """Get all active alerts (only one per product)"""
        print("🔔 Fetching active alerts...")
        try:
            response = self.supabase.table('alerts')\
                .select('*, products(name, current_stock, threshold, zone_id)')\
                .eq('status', 'active')\
                .order('created_at', desc=True)\
                .execute()
            print(f"✅ Found {len(response.data)} active alerts")
            
            for alert in response.data:
                print(f"   Alert {alert['id']}: {alert['message']}")
            
            return response.data
        except Exception as e:
            print(f"❌ Error fetching alerts: {e}")
            return []
    
    def get_alerts_by_product(self, product_id):
        """Get all alerts for a specific product"""
        print(f"🔔 Fetching alerts for product {product_id}...")
        try:
            response = self.supabase.table('alerts')\
                .select('*, products(name, current_stock)')\
                .eq('product_id', product_id)\
                .order('created_at', desc=True)\
                .execute()
            print(f"✅ Found {len(response.data)} alerts for product {product_id}")
            return response.data
        except Exception as e:
            print(f"❌ Error fetching alerts: {e}")
            return []
    
    def resolve_alert(self, alert_id):
        """Mark alert as resolved"""
        print(f"✅ Resolving alert {alert_id}...")
        try:
            data = {
                'status': 'resolved',
                'resolved_at': datetime.utcnow().isoformat() + 'Z'
            }
            response = self.supabase.table('alerts')\
                .update(data)\
                .eq('id', alert_id)\
                .execute()
            print(f"✅ Alert resolved successfully")
            return response.data
        except Exception as e:
            print(f"❌ Error resolving alert: {e}")
            return None
    
    def resolve_alerts_by_product(self, product_id):
        """Resolve all active alerts for a specific product"""
        print(f"✅ Resolving all active alerts for product {product_id}...")
        try:
            response = self.supabase.table('alerts')\
                .update({'status': 'resolved', 'resolved_at': datetime.utcnow().isoformat() + 'Z'})\
                .eq('product_id', product_id)\
                .eq('status', 'active')\
                .execute()
            print(f"✅ Resolved {len(response.data)} alerts for product {product_id}")
            return response.data
        except Exception as e:
            print(f"❌ Error resolving alerts: {e}")
            return None
    
    def resolve_all_alerts(self, product_id=None):
        """Resolve all alerts for a product or all products"""
        print(f"✅ Resolving all alerts" + (f" for product {product_id}" if product_id else ""))
        try:
            query = self.supabase.table('alerts')\
                .update({'status': 'resolved', 'resolved_at': datetime.utcnow().isoformat() + 'Z'})\
                .eq('status', 'active')
            
            if product_id:
                query = query.eq('product_id', product_id)
            
            response = query.execute()
            print(f"✅ Alerts resolved successfully")
            return response.data
        except Exception as e:
            print(f"❌ Error resolving alerts: {e}")
            return None