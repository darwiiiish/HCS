# posture4-goal-barred-v12 (YOLO26s, OpenVINO FP32)

- Trained 2026-10-30 in hcs-yolo (`runs/posture4-goal-barred-v12-20261030/weights/best.pt`),
  from stock `yolo26s.pt`, 100 epochs, on `dataset/master/data_goal_barred_v12_20261030.yaml`
  (the master overhead set plus the goal rounds: handlers, barred doors, bucket,
  occluded, blanket, negatives).
- Classes: 0 `standing`, 1 `lying`, 2 `person`, 3 `head` (same as posture4-person-edits).
- Exported 2026-11-02 at a fixed input of 384×640 (h×w), NMS-free (end2end).
  Output `(1, 300, 6)`: x1 y1 x2 y2 score class, in input pixels.
  Input: RGB, 0–1, letterboxed with grey (114).
- Checked against `best.pt` with the same preprocessing: same posture on 198 of the
  200 pictures of the hcs-yolo locked test set.
- Locked test set, top standing/lying box vs label (conf 0.35, worker.PostureModel):
  real 74% vs 73% for posture4-person-edits, synthetic 66% vs 63%.

Replaces posture4-person-edits (kept in `models/` for rollback: set `MODEL`).
