# posture4-overhead (YOLO26s, OpenVINO FP32)

- Trained 2026-10-09 in hcs-yolo (`runs/posture4-overhead-yolo26s/weights/best.pt`),
  only on overhead stall-corner views like Camera 01.
- Classes: 0 `standing`, 1 `lying`, 2 `person`, 3 `head`.
- Exported 2026-10-10 with Ultralytics 8.4.127 at a fixed input of 384×640
  (h×w), NMS-free (end2end). Output `(1, 300, 6)`: x1 y1 x2 y2 score class,
  in input pixels. Input: RGB, 0–1, letterboxed with grey (114).
- Checked against `best.pt` on the CPU (2 threads): 78 ms vs 231 ms per
  frame. Same posture on all 400 Camera 01 frames, and 12/12 lying caught
  on val. INT8 was faster (29 ms) but missed 1 of 12 lying, so it was not used.

Known limits: no lying event has been filmed on our own camera view yet,
so lying is tested only on other footage. The model can lose the horse
while it is getting up.
