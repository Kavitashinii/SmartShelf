import cv2
import mediapipe as mp
import numpy as np
import time
import threading
from supabase_client import SupabaseClient

# ══════════════════════════════════════════════════════
# ZONE CONFIGURATION — adjust these to fit your camera
# ══════════════════════════════════════════════════════
SHELF_X      = 80    # left edge of shelf in frame (px)
SHELF_Y_TOP  = 60    # top edge of top row (px)
SHELF_WIDTH  = 480   # total shelf width in frame (px)
ZONE_GAP     = 20    # gap between each zone horizontally (px)
ZONE_WIDTH   = 155   # width of each zone (SHELF_WIDTH / 3)
ZONE_HEIGHT  = 120   # height of each zone row (px)
GAP          = 15    # gap between top and bottom row (px)
SHELF_Y_BOT  = SHELF_Y_TOP + ZONE_HEIGHT + GAP
ROW_BOUNDARY = SHELF_Y_TOP + ZONE_HEIGHT + GAP // 2
# ══════════════════════════════════════════════════════


class SmartShelf:
    def __init__(self):
        self.mp_hands = mp.solutions.hands
        self.hands = self.mp_hands.Hands(
            static_image_mode=False,
            max_num_hands=2,
            min_detection_confidence=0.7,
            min_tracking_confidence=0.5
        )
        self.mp_draw = mp.solutions.drawing_utils
        self.backSub = cv2.createBackgroundSubtractorMOG2()
        self.db = SupabaseClient()

        z_x = [
            SHELF_X,
            SHELF_X + ZONE_WIDTH + ZONE_GAP,
            SHELF_X + (ZONE_WIDTH + ZONE_GAP) * 2
        ]

        self.zones = [
            # TOP ROW
            {"id": 1, "name": "Coca-Cola", "code": "COL", "x": z_x[0], "y": SHELF_Y_TOP, "w": ZONE_WIDTH, "h": ZONE_HEIGHT,
             "stock": 10, "threshold": 3, "db_id": 1, "row": "top"},
            {"id": 2, "name": "Pepsi",     "code": "PEP", "x": z_x[1], "y": SHELF_Y_TOP, "w": ZONE_WIDTH, "h": ZONE_HEIGHT,
             "stock": 8,  "threshold": 3, "db_id": 2, "row": "top"},
            {"id": 3, "name": "Milo",      "code": "MIL", "x": z_x[2], "y": SHELF_Y_TOP, "w": ZONE_WIDTH, "h": ZONE_HEIGHT,
             "stock": 5,  "threshold": 3, "db_id": 3, "row": "top"},

            # BOTTOM ROW
            {"id": 4, "name": "Twisties",  "code": "TWI", "x": z_x[0], "y": SHELF_Y_BOT, "w": ZONE_WIDTH, "h": ZONE_HEIGHT,
             "stock": 7,  "threshold": 2, "db_id": 7, "row": "bottom"},
            {"id": 5, "name": "Mamee",     "code": "MAM", "x": z_x[1], "y": SHELF_Y_BOT, "w": ZONE_WIDTH, "h": ZONE_HEIGHT,
             "stock": 9,  "threshold": 2, "db_id": 8, "row": "bottom"},
            {"id": 6, "name": "Gardenia",  "code": "GAR", "x": z_x[2], "y": SHELF_Y_BOT, "w": ZONE_WIDTH, "h": ZONE_HEIGHT,
             "stock": 4,  "threshold": 2, "db_id": 9, "row": "bottom"},
        ]

        self.hand_in_zone = {}
        self.zone_motion = {}
        self.pending_returns = {}
        self.zone_entry_time = {}
        self.prev_hand_positions = {}
        self.paused_zones = {}

        self.TOP_ROW_THRESHOLD    = 8
        self.BOTTOM_ROW_THRESHOLD = 10
        self.RETURN_WINDOW        = 3
        self.MIN_DWELL_TIME       = 0.45  
        self.ROW_BOUNDARY         = ROW_BOUNDARY

        self.refresh_stocks_from_db()
        self.load_paused_status()

        self.running = True
        self.refresh_thread = threading.Thread(
            target=self.auto_refresh_products, daemon=True)
        self.refresh_thread.start()

        print("\n" + "=" * 50)
        print("✅ SmartShelf initialized (Brio 100 + pause support + auto-refresh)")
        print(f"   Shelf X: {SHELF_X}  |  Width: {SHELF_WIDTH}px")
        print(f"   Zone size: {ZONE_WIDTH}x{ZONE_HEIGHT}px  |  Zone gap: {ZONE_GAP}px")
        print(f"   Top row y: {SHELF_Y_TOP}–{SHELF_Y_TOP + ZONE_HEIGHT}")
        print(f"   Bot row y: {SHELF_Y_BOT}–{SHELF_Y_BOT + ZONE_HEIGHT}")
        print(f"   Row boundary: y={self.ROW_BOUNDARY}px")
        print(f"   ⏱️ Minimum dwell time: {self.MIN_DWELL_TIME} seconds to trigger")
        print(f"   🔄 Auto-refresh: names, thresholds, stocks every 10 seconds")
        paused_count = sum(1 for paused in self.paused_zones.values() if paused)
        if paused_count > 0:
            print(f"   ⏸️ Paused zones: {paused_count}")
            for zone in self.zones:
                if self.paused_zones.get(zone['db_id'], False):
                    print(f"      - {zone['name']} (Zone {zone['id']}) is PAUSED")
        else:
            print("   ✅ All zones ACTIVE")
        print("=" * 50)

    def load_paused_status(self):
        try:
            products = self.db.get_products()
            for p in products:
                self.paused_zones[p['id']] = p.get('paused', False)
            print(f"📋 Loaded pause status for {len(self.paused_zones)} products")
        except Exception as e:
            print(f"⚠️ Error loading paused status: {e}")
            for zone in self.zones:
                self.paused_zones[zone['db_id']] = False

    def refresh_paused_status(self):
        try:
            products = self.db.get_products()
            for p in products:
                self.paused_zones[p['id']] = p.get('paused', False)
        except Exception as e:
            print(f"⚠️ Error refreshing paused status: {e}")

    def get_hand_anchor(self, hand_landmarks, frame_shape):
        h, w, _ = frame_shape
        lm = hand_landmarks.landmark[9]
        return int(lm.x * w), int(lm.y * h)

    def get_wrist_position(self, hand_landmarks, frame_shape):
        h, w, _ = frame_shape
        return int(hand_landmarks.landmark[0].x * w), int(hand_landmarks.landmark[0].y * h)

    def refresh_stocks_from_db(self):
        """Refresh stock levels, names, and thresholds from database"""
        try:
            print("\n📦 Fetching latest data from database...")
            products = self.db.get_products()
            product_dict = {p['id']: p for p in products}
            changes_made = False
            
            for zone in self.zones:
                if zone['db_id'] in product_dict:
                    db_product = product_dict[zone['db_id']]
                    
                    # Update stock
                    old_stock = zone['stock']
                    if old_stock != db_product['current_stock']:
                        zone['stock'] = db_product['current_stock']
                        print(f"   🔄 {zone['name']}: stock {old_stock} → {db_product['current_stock']}")
                        changes_made = True
                    
                    # Update name
                    old_name = zone['name']
                    new_name = db_product['name']
                    if old_name != new_name:
                        zone['name'] = new_name
                        zone['code'] = new_name[:3].upper()
                        print(f"   📝 {old_name} → {new_name} (name updated)")
                        changes_made = True
                    
                    # Update threshold
                    old_threshold = zone['threshold']
                    new_threshold = db_product['threshold']
                    if old_threshold != new_threshold:
                        zone['threshold'] = new_threshold
                        print(f"   ⚙️ {zone['name']} threshold: {old_threshold} → {new_threshold}")
                        changes_made = True
                    
                    if old_stock == db_product['current_stock'] and old_name == new_name and old_threshold == new_threshold:
                        print(f"   ✓ {zone['name']}: unchanged")
                        
                else:
                    print(f"   ⚠️ {zone['name']} (ID {zone['db_id']}) not found")
            
            if not changes_made:
                print("   ✓ No changes detected")
            print("✅ Refresh complete")
            return changes_made
            
        except Exception as e:
            print(f"⚠️ Error refreshing: {e}")
            return False

    def auto_refresh_products(self):
        while self.running:
            time.sleep(10)
            print("\n🔄 Auto-refresh triggered...")
            self.refresh_stocks_from_db()
            self.refresh_paused_status()

    def stop_refresh_thread(self):
        self.running = False

    def check_hand_in_zone(self, hand_x, hand_y, zone):
        return (zone['x'] <= hand_x <= zone['x'] + zone['w'] and
                zone['y'] <= hand_y <= zone['y'] + zone['h'])

    def detect_motion_in_zone(self, frame, zone, fgMask):
        x, y, w, h = zone['x'], zone['y'], zone['w'], zone['h']
        frame_h, frame_w = frame.shape[:2]
        x = max(0, min(x, frame_w - 1))
        y = max(0, min(y, frame_h - 1))
        w = min(w, frame_w - x)
        h = min(h, frame_h - y)
        if w <= 0 or h <= 0:
            return 0
        zone_mask = fgMask[y:y + h, x:x + w]
        if zone_mask.size == 0:
            return 0
        return (np.count_nonzero(zone_mask) / (w * h)) * 100

    def process_frame(self, frame):
        frame = cv2.flip(frame, 1)
        h, w, _ = frame.shape

        fgMask = self.backSub.apply(frame)
        cv2.imshow("MOG2 Foreground Mask", fgMask) # Added for screenshot
        rgb_frame = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        results = self.hands.process(rgb_frame)

        hand_anchors = []
        if results.multi_hand_landmarks:
            for hand_landmarks in results.multi_hand_landmarks:
                # Draw the 21-point hand skeleton for better visualisation
                self.mp_draw.draw_landmarks(
                    frame, 
                    hand_landmarks, 
                    self.mp_hands.HAND_CONNECTIONS,
                    self.mp_draw.DrawingSpec(color=(0, 255, 0), thickness=2, circle_radius=2), # Landmark dots
                    self.mp_draw.DrawingSpec(color=(0, 0, 255), thickness=2, circle_radius=2)  # Connection lines
                )
                
                ax, ay = self.get_hand_anchor(hand_landmarks, frame.shape)
                wx, wy = self.get_wrist_position(hand_landmarks, frame.shape)
                hand_anchors.append((ax, ay))
                cv2.circle(frame, (ax, ay), 8, (255, 100, 0), -1)
                cv2.circle(frame, (wx, wy), 5, (150, 150, 150), -1)
                cv2.putText(frame, "anchor", (ax + 10, ay),
                            cv2.FONT_HERSHEY_SIMPLEX, 0.35, (255, 100, 0), 1)

        def anchors_for_zone(zone):
            if zone['row'] == 'top':
                return [(x, y) for x, y in hand_anchors if y < self.ROW_BOUNDARY]
            else:
                return [(x, y) for x, y in hand_anchors if y >= self.ROW_BOUNDARY]

        cv2.line(frame, (0, self.ROW_BOUNDARY), (w, self.ROW_BOUNDARY), (80, 80, 80), 1)
        cv2.putText(frame, "TOP ROW", (SHELF_X, SHELF_Y_TOP - 5),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.5, (0, 255, 0), 1)
        cv2.putText(frame, "BOTTOM ROW", (SHELF_X, self.ROW_BOUNDARY + 20),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.5, (0, 255, 0), 1)

        for zone in self.zones:
            zone_id = zone['id']
            db_id = zone['db_id']

            is_paused = self.paused_zones.get(db_id, False)
            if is_paused:
                cv2.rectangle(frame,
                              (zone['x'], zone['y']),
                              (zone['x'] + zone['w'], zone['y'] + zone['h']),
                              (0, 100, 100), 2)
                cv2.putText(frame, "PAUSED",
                            (zone['x'] + zone['w'] - 55, zone['y'] + zone['h'] - 8),
                            cv2.FONT_HERSHEY_SIMPLEX, 0.4, (0, 100, 100), 1)
                stock_text = str(zone['stock'])
                font_scale = 1.5
                text_size = cv2.getTextSize(stock_text, cv2.FONT_HERSHEY_SIMPLEX, font_scale, 3)[0]
                text_x = zone['x'] + (zone['w'] - text_size[0]) // 2
                text_y = zone['y'] + (zone['h'] + text_size[1]) // 2
                cv2.putText(frame, stock_text, (text_x, text_y),
                            cv2.FONT_HERSHEY_SIMPLEX, font_scale, (255, 255, 255), 3)
                cv2.putText(frame, zone['code'],
                            (zone['x'] + zone['w'] - 40, zone['y'] + 20),
                            cv2.FONT_HERSHEY_SIMPLEX, 0.5, (200, 200, 200), 1)
                cv2.putText(frame, str(zone_id),
                            (zone['x'] + 5, zone['y'] + 20),
                            cv2.FONT_HERSHEY_SIMPLEX, 0.5, (150, 150, 150), 1)
                continue

            motion_pct = self.detect_motion_in_zone(frame, zone, fgMask)
            self.zone_motion[zone_id] = motion_pct

            effective_threshold = (self.BOTTOM_ROW_THRESHOLD
                                   if zone['row'] == 'bottom'
                                   else self.TOP_ROW_THRESHOLD)

            relevant_anchors = anchors_for_zone(zone)
            hand_in_zone = any(
                self.check_hand_in_zone(ax, ay, zone)
                for ax, ay in relevant_anchors
            )

            prev_state = self.hand_in_zone.get(zone_id, False)

            # Track entry time when hand enters zone
            if hand_in_zone and not prev_state:
                self.zone_entry_time[zone_id] = time.time()
                print(f"   👆 Hand entered {zone['name']} ({zone['row']} row)")

            # EXIT event - ONLY trigger if hand was inside for at least MIN_DWELL_TIME seconds
            if not hand_in_zone and prev_state:
                entry_time = self.zone_entry_time.get(zone_id, 0)
                dwell_time = time.time() - entry_time
                
                # Only trigger if dwell time >= MIN_DWELL_TIME
                if dwell_time >= self.MIN_DWELL_TIME and motion_pct > effective_threshold:
                    print(f"   👇 Hand exited {zone['name']} (dwell: {dwell_time:.2f}s, motion: {motion_pct:.1f}%)")
                    if zone['stock'] > 0:
                        self.pending_returns[zone_id] = time.time()
                        print(f"   ⏳ Waiting {self.RETURN_WINDOW}s...")
                elif dwell_time < self.MIN_DWELL_TIME:
                    print(f"   ⚡ Too short ({dwell_time:.2f}s, need {self.MIN_DWELL_TIME}s) — IGNORED")
                elif motion_pct <= effective_threshold:
                    print(f"   ⚡ Motion too low ({motion_pct:.1f}%) — IGNORED")

            # Check for returns
            if zone_id in self.pending_returns:
                if hand_in_zone and (time.time() - self.pending_returns[zone_id] < self.RETURN_WINDOW):
                    print(f"   ↩️ Product RETURNED to {zone['name']}")
                    del self.pending_returns[zone_id]
                elif time.time() - self.pending_returns[zone_id] > self.RETURN_WINDOW:
                    old_stock = zone['stock']
                    zone['stock'] = max(0, zone['stock'] - 1)
                    print(f"   📤 Updating DB: {zone['name']} {old_stock} → {zone['stock']}")
                    try:
                        result = self.db.update_product_stock(zone['db_id'], zone['stock'])
                        if result:
                            print(f"   ✅ DB updated")
                        else:
                            print(f"   ❌ DB returned no result")
                    except Exception as e:
                        print(f"   ❌ DB update FAILED: {e}")
                    del self.pending_returns[zone_id]

            self.hand_in_zone[zone_id] = hand_in_zone

            # Zone colour
            if hand_in_zone:
                color, thickness = (0, 0, 255), 3
            elif motion_pct > effective_threshold:
                color, thickness = (0, 255, 255), 2
            else:
                color, thickness = (0, 255, 0), 2

            cv2.rectangle(frame,
                          (zone['x'], zone['y']),
                          (zone['x'] + zone['w'], zone['y'] + zone['h']),
                          color, thickness)

            stock_text = str(zone['stock'])
            font_scale = 1.5
            text_size = cv2.getTextSize(stock_text, cv2.FONT_HERSHEY_SIMPLEX, font_scale, 3)[0]
            text_x = zone['x'] + (zone['w'] - text_size[0]) // 2
            text_y = zone['y'] + (zone['h'] + text_size[1]) // 2
            cv2.putText(frame, stock_text, (text_x, text_y),
                        cv2.FONT_HERSHEY_SIMPLEX, font_scale, (255, 255, 255), 3)

            cv2.putText(frame, zone['code'],
                        (zone['x'] + zone['w'] - 40, zone['y'] + 20),
                        cv2.FONT_HERSHEY_SIMPLEX, 0.5, (200, 200, 200), 1)
            cv2.putText(frame, str(zone_id),
                        (zone['x'] + 5, zone['y'] + 20),
                        cv2.FONT_HERSHEY_SIMPLEX, 0.5, (150, 150, 150), 1)
            row_label = "T" if zone['row'] == 'top' else "B"
            cv2.putText(frame, row_label,
                        (zone['x'] + zone['w'] - 12, zone['y'] + zone['h'] - 5),
                        cv2.FONT_HERSHEY_SIMPLEX, 0.4, (100, 100, 100), 1)

        cv2.putText(frame, f"q: quit | r: restock all | Need {int(self.MIN_DWELL_TIME)}s dwell",
                    (10, h - 10), cv2.FONT_HERSHEY_SIMPLEX, 0.4, (255, 255, 255), 1)
        cv2.putText(frame, f"Hands: {len(hand_anchors)}",
                    (10, self.ROW_BOUNDARY - 5), cv2.FONT_HERSHEY_SIMPLEX, 0.4, (200, 200, 200), 1)
        cv2.putText(frame,
                    f"Top:{self.TOP_ROW_THRESHOLD}% Bot:{self.BOTTOM_ROW_THRESHOLD}% y={self.ROW_BOUNDARY}",
                    (w - 260, 15), cv2.FONT_HERSHEY_SIMPLEX, 0.4, (100, 100, 100), 1)
        cv2.putText(frame, "Auto-refresh: 10s",
                    (w - 130, h - 10), cv2.FONT_HERSHEY_SIMPLEX, 0.4, (100, 100, 100), 1)

        return frame

    def restock_all(self):
        print("\n🔄 Restocking all zones to 10...")
        for zone in self.zones:
            old_stock = zone['stock']
            zone['stock'] = 10
            try:
                result = self.db.update_product_stock(zone['db_id'], 10)
                if result:
                    print(f"   ✅ {zone['name']}: {old_stock} → 10")
                else:
                    print(f"   ❌ {zone['name']} update failed")
            except Exception as e:
                print(f"   ❌ {zone['name']} error: {e}")
        print("✅ All zones restocked")


def find_working_camera():
    """Auto-detect working camera (prioritizes external USB)"""
    print("\n🔍 Scanning for cameras...")
    print("=" * 40)
    
    working_cameras = []
    
    for i in range(5):
        cap = cv2.VideoCapture(i, cv2.CAP_DSHOW)
        if cap.isOpened():
            ret, frame = cap.read()
            if ret:
                width = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
                height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
                fps = cap.get(cv2.CAP_PROP_FPS)
                print(f"   ✅ Camera {i}: WORKING - {width}x{height} @ {fps}fps")
                working_cameras.append(i)
            else:
                print(f"   ⚠️ Camera {i}: OPENED but no frame")
            cap.release()
        else:
            print(f"   ❌ Camera {i}: NOT AVAILABLE")
    
    print("=" * 40)
    
    if not working_cameras:
        return None
    
    # Prefer external camera (index 1 or 2 over index 0)
    for idx in [1, 2, 0, 3, 4]:
        if idx in working_cameras:
            print(f"📹 Selected camera index: {idx}")
            return idx
    
    return working_cameras[0]


def main():
    print("=" * 60)
    print("SMARTSHELF — BRIO 100 + AUTO-REFRESH (Names, Thresholds, Stocks)")
    print("=" * 60)
    print("\n📋 FEATURES:")
    print("   • Auto-refresh every 10 seconds (stock, name, threshold)")
    print("   • Hand must stay in zone to trigger stock decrease")
    print("   • Prevents false triggers from passing through zones")
    print(f"   • SHELF_X={SHELF_X}  SHELF_WIDTH={SHELF_WIDTH}")
    print(f"   • ZONE_WIDTH={ZONE_WIDTH}  ZONE_HEIGHT={ZONE_HEIGHT}")
    print(f"   • ZONE_GAP={ZONE_GAP}  ROW_GAP={GAP}")

    # Find working camera
    camera_index = find_working_camera()
    if camera_index is None:
        print("\n❌ No working camera found!")
        print("\n🔧 Troubleshooting:")
        print("   1. Is your Brio 100 plugged into USB port?")
        print("   2. Did you disable laptop camera? Try re-enabling it.")
        print("   3. Check Windows Camera Privacy Settings")
        return
    
    print(f"\n📹 Opening camera index: {camera_index}")
    cap = cv2.VideoCapture(camera_index, cv2.CAP_DSHOW)
    
    if not cap.isOpened():
        print(f"❌ Cannot open camera {camera_index}!")
        return

    cap.set(cv2.CAP_PROP_FRAME_WIDTH, 640)
    cap.set(cv2.CAP_PROP_FRAME_HEIGHT, 480)
    cap.set(cv2.CAP_PROP_FPS, 30)
    cap.set(cv2.CAP_PROP_AUTOFOCUS, 1)
    cap.set(cv2.CAP_PROP_AUTO_WB, 1)
    
    width = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
    height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
    fps = cap.get(cv2.CAP_PROP_FPS)
    print(f"📸 Camera resolution: {width} x {height} @ {fps}fps")
    
    # Test camera frames
    print("🔍 Testing camera feed...")
    for i in range(3):
        ret, frame = cap.read()
        if not ret:
            print("❌ Camera test failed!")
            cap.release()
            return
    print("✅ Camera feed confirmed")

    shelf = SmartShelf()
    print("\n✅ Starting monitoring...")
    print("   • Press 'r' to restock all products")
    print("   • Press 'q' to quit")
    print(f"   • ⏱️ Hand must stay in zone for {shelf.MIN_DWELL_TIME} seconds to trigger")
    print("   • 🔄 Zone names and thresholds auto-refresh every 10 seconds\n")

    cv2.namedWindow('SmartShelf', cv2.WINDOW_NORMAL)
    cv2.resizeWindow('SmartShelf', 800, 600)

    try:
        while True:
            ret, frame = cap.read()
            if not ret:
                break
            processed = shelf.process_frame(frame)
            cv2.imshow('SmartShelf', processed)
            key = cv2.waitKey(1) & 0xFF
            if key == ord('q'):
                print("\n👋 Quitting...")
                break
            elif key == ord('r'):
                shelf.restock_all()
    finally:
        shelf.stop_refresh_thread()
        cap.release()
        cv2.destroyAllWindows()
        print("\n✅ Cleanup complete")


if __name__ == "__main__":
    main()