# posture4-person-edits (YOLO26s, OpenVINO FP32)

- Trained 2026-10-09 in hcs-yolo (`runs/posture4-person-edits-yolo26s-20261009/weights/best.pt`),
  from stock `yolo26s.pt`, on the posture4 overhead set with corrected person boxes.
  Same views as posture4-overhead: overhead stall-corner cameras like Camera 01.
- Classes: 0 `standing`, 1 `lying`, 2 `person`, 3 `head` (same as posture4-overhead).
- Exported 2026-10-22 at a fixed input of 384×640 (h×w), NMS-free (end2end).
  Output `(1, 300, 6)`: x1 y1 x2 y2 score class, in input pixels.
  Input: RGB, 0–1, letterboxed with grey (114).
- Checked against `best.pt` through `worker.PostureModel`: same posture on all
  200 pictures of the hcs-yolo locked test set (100 real, 100 synthetic).
- Locked test set vs posture4-overhead: posture right 97.7% vs 79.5% on real
  pictures (posture4-overhead called a standing horse seen rump-first at night
  "lying"); empty synthetic stalls taken for a horse 15.8% vs 36.8%.

Known limits: no lying event has been filmed on our own camera view yet, so
lying is tested only on other footage. A big horse right under the camera, cut
off by the frame edge, gets the wrong posture in about half of the synthetic
tests; a dark rug or bag on the straw is sometimes taken for a lying horse.
