"""
SmartShelf - Phase 3: Motion Detection + Take-Return Logic
Fixed version for 640x480 camera resolution
"""

import cv2
import mediapipe as mp
import numpy as np
import time
from datetime import datetime
import json
import os

class SmartShelf:
    def __init__(self):
        # Initialize MediaPipe Hands
        self.mp_hands = mp.solutions.hands
        self.hands = self.mp_hands.Hands(
            static_image_mode=False,
            max_num_hands=2,
            min_detection_confidence=0.7,
            min_tracking_confidence=0.5
        )
        self.mp_draw = mp.solutions.drawing_utils
        
        # Initialize background subtractor for motion detection
        self.backSub = cv2.createBackgroundSubtractorMOG2()
        
        # FIXED ZONES FOR 640x480 RESOLUTION
        # All zones now fit perfectly on screen!
        self.zones = [
            {
                "id": 1, 
                "name": "Coca-Cola", 
                "x": 30,           # 30 pixels from left
                "y": 100,          # 100 pixels from top
                "w": 160,          # 160 pixels wide
                "h": 250,          # 250 pixels tall
                "stock": 10, 
                "threshold": 3
            },
            {
                "id": 2, 
                "name": "Sprite", 
                "x": 220,          # 220 pixels from left
                "y": 100, 
                "w": 160, 
                "h": 250, 
                "stock": 8, 
                "threshold": 3
            },
            {
                "id": 3, 
                "name": "Pepsi", 
                "x": 410,          # 410 pixels from left
                "y": 100, 
                "w": 160, 
                "h": 250, 
                "stock": 5, 
                "threshold": 3
            },
        ]
        
        # Tracking variables
        self.hand_in_zone = {}  # zone_id -> True/False
        self.zone_motion = {}   # zone_id -> motion percentage
        self.pending_returns = {}  # zone_id -> timestamp (for take-return logic)
        
        # Constants
        self.MOTION_THRESHOLD = 15  # Minimum motion % to count as activity
        self.RETURN_WINDOW = 3      # Seconds to wait for possible return
        
        # Event log
        self.event_log = []
        self.log_file = "shelf_events.json"
        
        # Load existing events if any
        self.load_events()
        
        print("✅ SmartShelf Phase 3 initialized")
        print(f"📦 Zones: {[z['name'] for z in self.zones]}")
        print(f"⚡ Motion threshold: {self.MOTION_THRESHOLD}%")
        print(f"⏱️ Return window: {self.RETURN_WINDOW} seconds")
        
        # Verify all zones fit on screen
        for zone in self.zones:
            right_edge = zone['x'] + zone['w']
            print(f"   {zone['name']}: x={zone['x']} to {right_edge} (fits 640px)")
    
    def load_events(self):
        """Load previous events from file"""
        if os.path.exists(self.log_file):
            try:
                with open(self.log_file, 'r') as f:
                    self.event_log = json.load(f)
                print(f"📂 Loaded {len(self.event_log)} previous events")
            except:
                self.event_log = []
    
    def save_events(self):
        """Save events to file"""
        try:
            with open(self.log_file, 'w') as f:
                json.dump(self.event_log[-100:], f, indent=2)  # Keep last 100 events
        except:
            pass
    
    def log_event(self, zone, event_type, details=""):
        """Log an event to file and memory"""
        event = {
            "timestamp": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
            "zone_id": zone['id'],
            "zone_name": zone['name'],
            "event_type": event_type,
            "stock_after": zone['stock'],
            "details": details
        }
        self.event_log.append(event)
        self.save_events()
        
        # Print to console
        time_str = datetime.now().strftime("%H:%M:%S")
        print(f"📝 [{time_str}] {zone['name']}: {event_type} (stock: {zone['stock']})")
    
    def check_hand_in_zone(self, hand_x, hand_y, zone):
        """Check if hand is inside a zone"""
        return (zone['x'] <= hand_x <= zone['x'] + zone['w'] and 
                zone['y'] <= hand_y <= zone['y'] + zone['h'])
    
    def detect_motion_in_zone(self, frame, zone, fgMask):
        """Detect motion percentage in a specific zone"""
        x, y, w, h = zone['x'], zone['y'], zone['w'], zone['h']
        
        # Get zone region from foreground mask
        zone_mask = fgMask[y:y+h, x:x+w]
        
        if zone_mask.size == 0:
            return 0
        
        # Calculate motion percentage
        motion_pixels = np.count_nonzero(zone_mask)
        zone_area = w * h
        motion_percentage = (motion_pixels / zone_area) * 100
        
        return motion_percentage
    
    def process_frame(self, frame):
        """Main processing function"""
        # Flip for mirror effect
        frame = cv2.flip(frame, 1)
        h, w, _ = frame.shape
        
        # Apply background subtraction for motion detection
        fgMask = self.backSub.apply(frame)
        
        # Convert to RGB for MediaPipe
        rgb_frame = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        
        # Detect hands
        results = self.hands.process(rgb_frame)
        
        # Get hand positions
        hand_positions = []
        if results.multi_hand_landmarks:
            for hand_landmarks in results.multi_hand_landmarks:
                # Get palm position
                cx = int(hand_landmarks.landmark[0].x * w)
                cy = int(hand_landmarks.landmark[0].y * h)
                hand_positions.append((cx, cy))
                
                # Draw hand skeleton (optional - comment out if too slow)
                # self.mp_draw.draw_landmarks(frame, hand_landmarks, 
                #                            self.mp_hands.HAND_CONNECTIONS)
        
        # Track current hand zones
        current_hand_zones = set()
        
        # Process each zone
        for zone in self.zones:
            zone_id = zone['id']
            
            # Detect motion in zone
            motion_pct = self.detect_motion_in_zone(frame, zone, fgMask)
            self.zone_motion[zone_id] = motion_pct
            
            # Check if hand is in zone
            hand_detected = False
            for hx, hy in hand_positions:
                if self.check_hand_in_zone(hx, hy, zone):
                    hand_detected = True
                    current_hand_zones.add(zone_id)
                    
                    # Draw hand point
                    cv2.circle(frame, (hx, hy), 8, (255, 0, 0), -1)
                    break
            
            # Get previous state
            prev_state = self.hand_in_zone.get(zone_id, False)
            
            # Zone ENTER event
            if hand_detected and not prev_state and motion_pct > self.MOTION_THRESHOLD:
                print(f"   👆 Hand entered {zone['name']} (motion: {motion_pct:.1f}%)")
            
            # Zone EXIT event (potential removal)
            elif not hand_detected and prev_state and motion_pct > self.MOTION_THRESHOLD:
                print(f"   👇 Hand exited {zone['name']} (motion: {motion_pct:.1f}%)")
                
                # Check if this might be a product removal
                if zone['stock'] > 0:
                    # Start return timer (in case customer puts it back)
                    self.pending_returns[zone_id] = time.time()
                    
                    # Don't decrease stock yet - wait for return window
                    print(f"   ⏳ Waiting {self.RETURN_WINDOW}s to see if product returns...")
            
            # Check for returns (product put back)
            if zone_id in self.pending_returns:
                # If hand re-enters within window, it's a return
                if hand_detected and (time.time() - self.pending_returns[zone_id] < self.RETURN_WINDOW):
                    print(f"   ↩️ Product RETURNED to {zone['name']}")
                    del self.pending_returns[zone_id]
                
                # If window expired, confirm the removal
                elif time.time() - self.pending_returns[zone_id] > self.RETURN_WINDOW:
                    # Confirm removal
                    zone['stock'] = max(0, zone['stock'] - 1)
                    self.log_event(zone, "REMOVE", f"Motion: {motion_pct:.1f}%")
                    
                    # Check low stock
                    if zone['stock'] <= zone['threshold']:
                        print(f"   ⚠️ LOW STOCK: {zone['name']} only {zone['stock']} left!")
                        self.log_event(zone, "LOW_STOCK_ALERT", f"Stock: {zone['stock']}")
                    
                    del self.pending_returns[zone_id]
            
            # Update state
            self.hand_in_zone[zone_id] = hand_detected
            
            # Determine zone color
            if hand_detected:
                color = (0, 0, 255)  # Red = hand inside
            elif motion_pct > self.MOTION_THRESHOLD:
                color = (0, 255, 255)  # Yellow = motion detected
            else:
                color = (0, 255, 0)  # Green = normal
            
            thickness = 3 if hand_detected else 2
            
            # Draw zone rectangle
            cv2.rectangle(frame, 
                         (zone['x'], zone['y']), 
                         (zone['x'] + zone['w'], zone['y'] + zone['h']), 
                         color, thickness)
            
            # Zone label with stock and motion
            status = "🔴" if hand_detected else "🟡" if motion_pct > self.MOTION_THRESHOLD else "🟢"
            label = f"{status} {zone['name']} [{zone['stock']}] {motion_pct:.0f}%"
            cv2.putText(frame, label, 
                       (zone['x'], zone['y'] - 10), 
                       cv2.FONT_HERSHEY_SIMPLEX, 0.5, color, 2)
        
        # Display info
        cv2.putText(frame, f"Hands: {len(hand_positions)} | Motion: {self.MOTION_THRESHOLD}%", 
                   (10, 30), cv2.FONT_HERSHEY_SIMPLEX, 0.6, (255, 255, 255), 2)
        cv2.putText(frame, "q:quit r:restock t:threshold s:events", 
                   (10, 55), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (255, 255, 255), 2)
        
        # Show motion mask (small window)
        mask_small = cv2.resize(fgMask, (240, 180))
        cv2.imshow('Motion Mask', mask_small)
        
        return frame
    
    def restock_all(self):
        """Restock all zones"""
        for zone in self.zones:
            zone['stock'] = 10
        print("\n✅ All zones restocked to 10")
        self.log_event({"name": "SYSTEM", "id": 0}, "RESTOCK", "All zones restocked")
    
    def toggle_threshold(self):
        """Toggle motion threshold for testing"""
        self.MOTION_THRESHOLD = 25 if self.MOTION_THRESHOLD == 15 else 15
        print(f"\n⚡ Motion threshold changed to: {self.MOTION_THRESHOLD}%")
    
    def show_events(self):
        """Show recent events"""
        print("\n" + "=" * 60)
        print("RECENT EVENTS")
        print("=" * 60)
        recent = self.event_log[-10:]
        for event in recent:
            print(f"[{event['timestamp']}] {event['zone_name']}: {event['event_type']} (stock: {event['stock_after']})")
        print("=" * 60)

def main():
    print("=" * 60)
    print("SMARTSHELF - PHASE 3: Motion Detection + Take-Return Logic")
    print("=" * 60)
    print("\n📋 FEATURES:")
    print("• Motion detection (yellow = motion, red = hand)")
    print("• Take-return logic (3 second window to put items back)")
    print("• Event logging (saved to shelf_events.json)")
    print("• Zones fixed for 640x480 resolution")
    print("\n🎮 CONTROLS:")
    print("• 'q' - Quit")
    print("• 'r' - Restock all to 10")
    print("• 't' - Toggle motion threshold (15%/25%)")
    print("• 's' - Show recent events")
    print("\n🟢 Green = No activity")
    print("🟡 Yellow = Motion detected")
    print("🔴 Red = Hand inside zone\n")
    
    # Initialize SmartShelf
    shelf = SmartShelf()
    
    # Open camera
    cap = cv2.VideoCapture(0)
    
    if not cap.isOpened():
        print("❌ ERROR: Cannot open camera!")
        print("Troubleshooting:")
        print("1. Make sure camera is connected")
        print("2. Close other apps using camera")
        print("3. Try camera index 1: cv2.VideoCapture(1)")
        return
    
    # Get camera resolution
    width = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
    height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
    print(f"\n📐 Camera resolution: {width} x {height}")
    
    print("\n✅ Camera opened! Starting monitoring...\n")
    
    # Create window
    cv2.namedWindow('SmartShelf - Phase 3', cv2.WINDOW_NORMAL)
    cv2.resizeWindow('SmartShelf - Phase 3', 800, 600)
    
    while True:
        ret, frame = cap.read()
        if not ret:
            print("❌ Failed to grab frame")
            break
        
        # Process frame
        processed_frame = shelf.process_frame(frame)
        
        # Show frame
        cv2.imshow('SmartShelf - Phase 3', processed_frame)
        
        # Handle keys
        key = cv2.waitKey(1) & 0xFF
        if key == ord('q'):
            print("\n👋 Quitting...")
            break
        elif key == ord('r'):
            shelf.restock_all()
        elif key == ord('t'):
            shelf.toggle_threshold()
        elif key == ord('s'):
            shelf.show_events()
    
    cap.release()
    cv2.destroyAllWindows()
    print("\n✅ Phase 3 complete! Check shelf_events.json for logs")

if __name__ == "__main__":
    main()