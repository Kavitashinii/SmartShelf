import cv2
import mediapipe as mp
import numpy as np
import time
import threading
from supabase_client import SupabaseClient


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

        self.zones = [
            # TOP ROW (y: 30 → 200, height 170)
            {"id": 1, "name": "Coca-Cola", "code": "COL", "x": 10,  "y": 30, "w": 180, "h": 170,
             "stock": 10, "threshold": 3, "db_id": 1, "row": "top"},
            {"id": 2, "name": "Pepsi",     "code": "PEP", "x": 210, "y": 30, "w": 180, "h": 170,
             "stock": 8,  "threshold": 3, "db_id": 2, "row": "top"},
            {"id": 3, "name": "Milo",      "code": "MIL", "x": 410, "y": 30, "w": 180, "h": 170,
             "stock": 5,  "threshold": 3, "db_id": 3, "row": "top"},

            # BOTTOM ROW (y: 260 → 440, height 170)
            {"id": 4, "name": "Twisties",  "code": "TWI", "x": 10,  "y": 260, "w": 180, "h": 170,
             "stock": 7,  "threshold": 2, "db_id": 7, "row": "bottom"},
            {"id": 5, "name": "Mamee",     "code": "MAM", "x": 210, "y": 260, "w": 180, "h": 170,
             "stock": 9,  "threshold": 2, "db_id": 8, "row": "bottom"},
            {"id": 6, "name": "Gardenia",  "code": "GAR", "x": 410, "y": 260, "w": 180, "h": 170,
             "stock": 4,  "threshold": 2, "db_id": 9, "row": "bottom"},
        ]

        self.hand_in_zone = {}
        self.zone_motion = {}
        self.pending_returns = {}
        self.zone_entry_time = {}
        self.prev_hand_positions = {}
        self.paused_zones = {}  # ← ADDED: db_id -> paused status

        self.TOP_ROW_THRESHOLD    = 8
        self.BOTTOM_ROW_THRESHOLD = 10
        self.RETURN_WINDOW        = 3
        self.MIN_DWELL_TIME       = 0.2
        self.ROW_BOUNDARY         = 230

        self.refresh_stocks_from_db()
        self.load_paused_status()  # ← ADDED

        self.running = True
        self.refresh_thread = threading.Thread(
            target=self.auto_refresh_products, daemon=True)
        self.refresh_thread.start()

        print("\n" + "=" * 50)
        print("✅ SmartShelf initialized (cross-row fix + pause support)")
        print(f"   Row boundary: y={self.ROW_BOUNDARY}px")
        print(f"   Top zones:    y=30–200  |  Bottom zones: y=260–440")
        print(f"   Gap:          60px  (was 20px)")
        paused_count = sum(1 for paused in self.paused_zones.values() if paused)
        if paused_count > 0:
            print(f"   ⏸️ Paused zones: {paused_count}")
            for zone in self.zones:
                if self.paused_zones.get(zone['db_id'], False):
                    print(f"      - {zone['name']} (Zone {zone['id']}) is PAUSED")
        else:
            print("   ✅ All zones ACTIVE")
        print("=" * 50)

    # ── ADDED: Pause support methods ─────────────────────────────────────────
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
    # ─────────────────────────────────────────────────────────────────────────

    def get_hand_anchor(self, hand_landmarks, frame_shape):
        h, w, _ = frame_shape
        lm = hand_landmarks.landmark[9]
        return int(lm.x * w), int(lm.y * h)

    def get_wrist_position(self, hand_landmarks, frame_shape):
        h, w, _ = frame_shape
        return int(hand_landmarks.landmark[0].x * w), int(hand_landmarks.landmark[0].y * h)

    def refresh_stocks_from_db(self):
        try:
            print("\n📦 Fetching latest stock from database...")
            products = self.db.get_products()
            product_dict = {p['id']: p for p in products}
            changes_made = False
            for zone in self.zones:
                if zone['db_id'] in product_dict:
                    db_product = product_dict[zone['db_id']]
                    old_stock = zone['stock']
                    if old_stock != db_product['current_stock']:
                        zone['stock'] = db_product['current_stock']
                        print(f"   🔄 {zone['name']}: {old_stock} → {db_product['current_stock']}")
                        changes_made = True
                    else:
                        print(f"   ✓ {zone['name']}: unchanged ({zone['stock']})")
                else:
                    print(f"   ⚠️ {zone['name']} (ID {zone['db_id']}) not found")
            if not changes_made:
                print("   ✓ No stock changes detected")
            print("✅ Stocks refreshed")
            return changes_made
        except Exception as e:
            print(f"⚠️ Error refreshing stocks: {e}")
            return False

    def auto_refresh_products(self):
        while self.running:
            time.sleep(30)
            print("\n🔄 Auto-refresh triggered...")
            self.refresh_stocks_from_db()
            self.refresh_paused_status()  # ← ADDED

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
        rgb_frame = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        results = self.hands.process(rgb_frame)

        hand_anchors = []
        if results.multi_hand_landmarks:
            for hand_landmarks in results.multi_hand_landmarks:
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
        cv2.putText(frame, "TOP ROW", (10, 25),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.5, (0, 255, 0), 1)
        cv2.putText(frame, "BOTTOM ROW", (10, self.ROW_BOUNDARY + 20),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.5, (0, 255, 0), 1)

        for zone in self.zones:
            zone_id = zone['id']
            db_id = zone['db_id']

            # ── ADDED: Skip detection and draw paused style if paused ────────
            is_paused = self.paused_zones.get(db_id, False)
            if is_paused:
                cv2.rectangle(frame,
                              (zone['x'], zone['y']),
                              (zone['x'] + zone['w'], zone['y'] + zone['h']),
                              (0, 100, 100), 2)
                cv2.putText(frame, "PAUSED",
                            (zone['x'] + zone['w'] - 50, zone['y'] + zone['h'] - 10),
                            cv2.FONT_HERSHEY_SIMPLEX, 0.5, (0, 100, 100), 1)
                stock_text = str(zone['stock'])
                font_scale = 1.8
                text_size = cv2.getTextSize(stock_text, cv2.FONT_HERSHEY_SIMPLEX, font_scale, 3)[0]
                text_x = zone['x'] + (zone['w'] - text_size[0]) // 2
                text_y = zone['y'] + (zone['h'] + text_size[1]) // 2
                cv2.putText(frame, stock_text, (text_x, text_y),
                            cv2.FONT_HERSHEY_SIMPLEX, font_scale, (255, 255, 255), 3)
                cv2.putText(frame, zone['code'],
                            (zone['x'] + zone['w'] - 40, zone['y'] + 30),
                            cv2.FONT_HERSHEY_SIMPLEX, 0.6, (200, 200, 200), 1)
                cv2.putText(frame, str(zone_id),
                            (zone['x'] + 10, zone['y'] + 30),
                            cv2.FONT_HERSHEY_SIMPLEX, 0.6, (150, 150, 150), 1)
                continue  # skip hand detection for this zone
            # ─────────────────────────────────────────────────────────────────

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

            if hand_in_zone and not prev_state:
                self.zone_entry_time[zone_id] = time.time()
                print(f"   👆 Hand entered {zone['name']} ({zone['row']} row)")

            if not hand_in_zone and prev_state:
                entry_time = self.zone_entry_time.get(zone_id, 0)
                dwell_time = time.time() - entry_time
                if dwell_time > self.MIN_DWELL_TIME and motion_pct > effective_threshold:
                    print(f"   👇 Hand exited {zone['name']} (dwell: {dwell_time:.2f}s, motion: {motion_pct:.1f}%)")
                    if zone['stock'] > 0:
                        self.pending_returns[zone_id] = time.time()
                        print(f"   ⏳ Waiting {self.RETURN_WINDOW}s...")
                elif dwell_time <= self.MIN_DWELL_TIME:
                    print(f"   ⚡ Too fast ({dwell_time:.2f}s) — ignored")
                else:
                    print(f"   ⚡ Motion too low ({motion_pct:.1f}%) — ignored")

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
            font_scale = 1.8
            text_size = cv2.getTextSize(stock_text, cv2.FONT_HERSHEY_SIMPLEX, font_scale, 3)[0]
            text_x = zone['x'] + (zone['w'] - text_size[0]) // 2
            text_y = zone['y'] + (zone['h'] + text_size[1]) // 2
            cv2.putText(frame, stock_text, (text_x, text_y),
                        cv2.FONT_HERSHEY_SIMPLEX, font_scale, (255, 255, 255), 3)

            cv2.putText(frame, zone['code'],
                        (zone['x'] + zone['w'] - 40, zone['y'] + 30),
                        cv2.FONT_HERSHEY_SIMPLEX, 0.6, (200, 200, 200), 1)
            cv2.putText(frame, str(zone_id),
                        (zone['x'] + 10, zone['y'] + 30),
                        cv2.FONT_HERSHEY_SIMPLEX, 0.6, (150, 150, 150), 1)
            row_label = "T" if zone['row'] == 'top' else "B"
            cv2.putText(frame, row_label,
                        (zone['x'] + zone['w'] - 15, zone['y'] + zone['h'] - 10),
                        cv2.FONT_HERSHEY_SIMPLEX, 0.4, (100, 100, 100), 1)

        cv2.putText(frame, "q: quit | r: restock all",
                    (10, h - 30), cv2.FONT_HERSHEY_SIMPLEX, 0.6, (255, 255, 255), 1)
        cv2.putText(frame, f"Hands: {len(hand_anchors)}",
                    (10, 50), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (200, 200, 200), 1)
        cv2.putText(frame,
                    f"Top: {self.TOP_ROW_THRESHOLD}% | Bottom: {self.BOTTOM_ROW_THRESHOLD}% | Boundary: y={self.ROW_BOUNDARY}",
                    (w - 340, 25), cv2.FONT_HERSHEY_SIMPLEX, 0.4, (100, 100, 100), 1)
        cv2.putText(frame, "Auto-refresh every 30s",
                    (w - 150, h - 15), cv2.FONT_HERSHEY_SIMPLEX, 0.4, (100, 100, 100), 1)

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


def main():
    print("=" * 60)
    print("SMARTSHELF — BRIO 100 + CROSS-ROW DETECTION + PAUSE SUPPORT")
    print("=" * 60)
    print("\n📋 FIXES APPLIED:")
    print("  1. Gap between rows widened: 20px → 60px")
    print("  2. Row boundary hard cutoff at y=230 (anchors filtered per row)")
    print("  3. Landmark 9 (middle-finger MCP) used instead of wrist (landmark 0)")
    print("  4. ⏸️ Pause zone monitoring (per product)")
    print("  5. 🔄 Auto-refresh every 30 seconds")

    cap = cv2.VideoCapture(1, cv2.CAP_DSHOW)  # Brio 100 fix
    if not cap.isOpened():
        print("❌ Cannot open camera! Trying index 0...")
        cap = cv2.VideoCapture(0, cv2.CAP_DSHOW)
        if not cap.isOpened():
            print("❌ No camera found!")
            return

    cap.set(cv2.CAP_PROP_FRAME_WIDTH, 640)
    cap.set(cv2.CAP_PROP_FRAME_HEIGHT, 480)
    width  = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
    height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
    print(f"\n📸 Camera: {width} x {height}")

    shelf = SmartShelf()
    print("\n✅ Starting monitoring...")
    print("   • Press 'r' to restock all products")
    print("   • Press 'q' to quit\n")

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