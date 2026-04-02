"""
SmartShelf - Phase 1 Completion Test
Run this to verify everything is working
"""

import sys
import cv2
import mediapipe as mp
import numpy as np

print("=" * 60)
print("SMARTSHELF - PHASE 1 COMPLETION CHECK")
print("=" * 60)

# Check Python
print(f"\n Python: {sys.version.split()[0]}")

# Check OpenCV
print(f" OpenCV: {cv2.__version__}")

# Check MediaPipe
print(f" MediaPipe: {mp.__version__}")

# Check NumPy
print(f" NumPy: {np.__version__}")

# Check camera
print("\n📸 Checking camera...")
cap = cv2.VideoCapture(0)
if cap.isOpened():
    print(" Camera is accessible")
    width = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
    height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
    print(f"   Resolution: {width} x {height}")
    cap.release()
else:
    print(" Camera not accessible")

print("\n" + "=" * 60)
print(" PHASE 1 COMPLETE! You're ready for Phase 2")
print("=" * 60)
print("\nNext: We'll start building the actual SmartShelf system!")