"""
SmartShelf - Camera Test
This tests if your camera works with OpenCV
"""

import cv2

print("=" * 50)
print("SMARTSHELF - CAMERA TEST")
print("=" * 50)
print("\n📸 Testing your camera...")
print("Press 'q' to quit the camera window")
print("Press ESC if stuck\n")

# Try to open camera
cap = cv2.VideoCapture(0)

if not cap.isOpened():
    print(" ERROR: Cannot open camera!")
    print("\nTroubleshooting:")
    print("1. Make sure your camera is not in use by another app")
    print("2. Try closing Zoom/Teams/Browser")
    print("3. Try camera index 1 instead of 0")
    print("\nLet's try camera index 1...")
    
    # Try second camera
    cap = cv2.VideoCapture(1)
    
    if not cap.isOpened():
        print(" Still cannot open camera")
        print("Please close this and tell me the error")
        exit()

print(" Camera opened successfully!")

# Get camera info
width = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
fps = cap.get(cv2.CAP_PROP_FPS)

print(f"Resolution: {width} x {height}")
print(f"Frame rate: {fps} fps")
print("\nShowing camera feed... wave your hand!\n")

while True:
    # Read frame
    ret, frame = cap.read()
    
    if not ret:
        print("Failed to grab frame")
        break
    
    # Flip horizontally (like a mirror)
    frame = cv2.flip(frame, 1)
    
    # Add text
    cv2.putText(frame, "SmartShelf - Camera Test", (10, 30),
                cv2.FONT_HERSHEY_SIMPLEX, 1, (0, 255, 0), 2)
    cv2.putText(frame, "Press 'q' to quit", (10, 60),
                cv2.FONT_HERSHEY_SIMPLEX, 0.7, (0, 255, 0), 2)
    
    # Show frame
    cv2.imshow('SmartShelf Camera Test', frame)
    
    # Press 'q' to quit
    if cv2.waitKey(1) & 0xFF == ord('q'):
        break

# Cleanup
cap.release()
cv2.destroyAllWindows()
print("\n Camera test completed!")