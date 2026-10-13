"""Tests for the pipeline's decisions (no model, no camera, no API).

    cd vision && python -m unittest test_worker
"""
import unittest

import numpy as np

import worker
from worker import (AWAY_AFTER, CONFIRM, VISIT_GAP, VISIT_MIN, ZONE_GAP, Away, Debounce, Sight, Visits, Watcher,
                    Zones, best_of)


def boxes(*found):
    """Model output rows for each (score, class), or (score, class, (x1, y1, x2, y2))."""
    rows = [[*(f[2] if len(f) > 2 else (0, 0, 10, 10)), f[0], f[1]] for f in found]
    return np.array(rows, np.float32).reshape(-1, 6)


class BestOfTest(unittest.TestCase):
    def test_takes_the_surest_posture_and_sees_people_and_heads(self):
        sight = best_of(boxes((0.6, 0), (0.8, 1), (0.9, worker.PERSON), (0.7, worker.HEAD, (0.2, 0.2, 0.4, 0.6))))
        self.assertEqual(sight.posture, "lying_down")
        self.assertAlmostEqual(sight.conf, 0.8, places=5)
        self.assertTrue(sight.person and sight.horse)
        self.assertEqual(len(sight.heads), 1)
        self.assertAlmostEqual(sight.heads[0][0], 0.3, places=5)
        self.assertAlmostEqual(sight.heads[0][1], 0.4, places=5)

    def test_ignores_boxes_below_conf(self):
        low = worker.CONF / 2
        sight = best_of(boxes((low, 0), (low, worker.PERSON), (low, worker.HEAD)))
        self.assertEqual((sight.posture, sight.person, sight.heads), (None, False, []))


class DebounceTest(unittest.TestCase):
    def test_believes_a_posture_after_confirm_samples(self):
        d = Debounce()
        changes = [d.update(t, "standing", 0.9) for t in range(CONFIRM)]
        self.assertEqual(changes[:-1], [None] * (CONFIRM - 1))
        self.assertEqual(changes[-1][:2], ("standing", 0))
        self.assertEqual(d.current, "standing")

    def test_unseen_horse_is_no_evidence(self):
        d = Debounce()
        for t in range(CONFIRM):
            d.update(t, "standing", 0.9)
        for t in range(CONFIRM, CONFIRM * 3):
            self.assertIsNone(d.update(t, None, 0))
        self.assertEqual(d.current, "standing")


class VisitsTest(unittest.TestCase):
    def run_visit(self, seconds_with_person):
        v, ended = Visits(), []
        t = 0
        for t in range(seconds_with_person):
            ended.append(v.update(t, True))
        for t in range(t + 1, t + 1 + int(VISIT_GAP) + 2):
            ended.append(v.update(t, False))
        return v, [e for e in ended if e]

    def test_a_long_visit_counts_once_the_person_leaves(self):
        v, ended = self.run_visit(int(VISIT_MIN) + 30)
        self.assertEqual(ended, [(0, VISIT_MIN + 29)])
        self.assertFalse(v.present)

    def test_someone_passing_the_door_does_not(self):
        _, ended = self.run_visit(CONFIRM + 2)
        self.assertEqual(ended, [])

    def test_a_flicker_never_starts_a_visit(self):
        v = Visits()
        for t in range(0, 200, 2):  # seen every other sample: never CONFIRM in a row
            v.update(t, True)
            v.update(t + 1, False)
        self.assertFalse(v.present)

    def test_short_gaps_do_not_split_a_visit(self):
        v, t = Visits(), 0
        for t in range(int(VISIT_MIN)):
            v.update(t, True)
        self.assertTrue(v.present)
        for t in range(t + 1, t + 1 + int(VISIT_GAP) // 2):
            self.assertIsNone(v.update(t, False))
        self.assertTrue(v.present)


class AwayTest(unittest.TestCase):
    def test_out_of_the_stall_from_when_it_left_until_it_came_back(self):
        a, ended = Away(), []
        gone = int(AWAY_AFTER) + 300
        for t in range(gone):
            ended.append(a.update(t, True))   # no horse in view
        self.assertTrue(a.present)
        for t in range(gone, gone + 30):
            ended.append(a.update(t, False))  # back
        self.assertEqual([e for e in ended if e], [(0, gone - 1)])

    def test_hidden_for_a_moment_is_not_out(self):
        a = Away()
        for t in range(int(AWAY_AFTER) // 2):
            a.update(t, True)
        self.assertFalse(a.present)


ZONES = [{"id": "w1", "kind": "water", "label": "Waterer", "x": 0.0, "y": 0.0, "w": 0.2, "h": 0.2, "rate": 6},
         {"id": "f1", "kind": "feed", "label": "Hay net", "x": 0.5, "y": 0.5, "w": 0.5, "h": 0.5, "rate": 0.05}]


class ZonesTest(unittest.TestCase):
    def test_head_at_the_waterer_for_two_minutes_is_a_drink(self):
        z, ended = Zones(), []
        z.set(ZONES)
        for t in range(120):
            ended += z.update(t, [(0.1, 0.1)])
        for t in range(120, 120 + int(ZONE_GAP) + 2):
            ended += z.update(t, [])
        (zone, start, end), = ended
        event = zone.event("cam", start, end)
        self.assertEqual(event["kind"], "drink")
        self.assertAlmostEqual(event["data"]["litres"], 119 / 60 * 6, places=1)

    def test_feed_uses_the_area_name(self):
        z = Zones()
        z.set(ZONES)
        zone = z.zones["f1"][0]
        self.assertEqual(zone.event("cam", 0, 600)["data"], {"name": "Hay net", "kilograms": 0.5})

    def test_unchanged_zones_keep_their_spell(self):
        z = Zones()
        z.set(ZONES)
        for t in range(10):
            z.update(t, [(0.1, 0.1)])
        z.set(ZONES)
        self.assertTrue(z.zones["w1"][1].present)
        z.set([{**ZONES[0], "x": 0.3}])
        self.assertFalse(z.zones["w1"][1].present)


class FakeRecorder:
    def __init__(self):
        self.started, self.stopped = [], []

    def start(self, ts):
        self.started.append(ts)

    def stop(self, keep):
        self.stopped.append(keep)
        return "cam-0.mp4" if keep else None


class WatcherTest(unittest.TestCase):
    def test_records_a_visit_and_attaches_the_recording(self):
        rec = FakeRecorder()
        w, events = Watcher("cam", rec), []
        horse = Sight(posture="standing", conf=0.9)
        for t in range(int(VISIT_MIN) + 10):
            events += w.see(t, Sight(posture="standing", conf=0.9, person=True))
        self.assertEqual(rec.started, [0])
        for t in range(int(VISIT_MIN) + 10, int(VISIT_MIN) + 12 + int(VISIT_GAP)):
            events += w.see(t, horse)
        care = [e for e in events if e["kind"] == "care"]
        self.assertEqual(len(care), 1)
        self.assertEqual(care[0]["data"]["clip"], "cam-0.mp4")
        self.assertEqual(rec.stopped, [True])

    def test_a_short_visit_throws_its_recording_away(self):
        rec = FakeRecorder()
        w = Watcher("cam", rec)
        for t in range(CONFIRM + 2):
            w.see(t, Sight(person=True))
        for t in range(CONFIRM + 2, CONFIRM + 4 + int(VISIT_GAP)):
            w.see(t, Sight())
        self.assertEqual(rec.stopped, [False])

    def test_status_says_when_the_horse_is_out(self):
        w = Watcher("cam")
        for t in range(CONFIRM):
            w.see(t, Sight(posture="standing", conf=0.9))
        self.assertEqual(w.status()["posture"], "standing")
        for t in range(CONFIRM, CONFIRM + int(AWAY_AFTER) + 1):
            w.see(t, Sight())
        self.assertEqual(w.status(), {"posture": None, "confidence": None, "person": False, "horse": False,
                                      "doing": None})

    def test_status_says_when_the_horse_is_drinking(self):
        w = Watcher("cam")
        w.zones.set(ZONES)
        for t in range(5):
            w.see(t, Sight(posture="standing", conf=0.9, heads=[(0.1, 0.1)]))
        self.assertEqual(w.status()["doing"], "drinking")


if __name__ == "__main__":
    unittest.main()
