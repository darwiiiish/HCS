"""Tests for the pipeline's decisions (no model, no camera, no API).

    python -m unittest vision/test_worker.py
"""
import unittest

import numpy as np

import worker
from worker import CONFIRM, VISIT_GAP, VISIT_MIN, Debounce, Visits, best_of


def boxes(*found):
    """Model output rows (x1 y1 x2 y2 score class) for each (score, class)."""
    return np.array([[0, 0, 10, 10, score, cls] for score, cls in found], np.float32).reshape(-1, 6)


class BestOfTest(unittest.TestCase):
    def test_takes_the_surest_posture_and_sees_people(self):
        posture, conf, person = best_of(boxes((0.6, 0), (0.8, 1), (0.9, worker.PERSON)))
        self.assertEqual(posture, "lying_down")
        self.assertAlmostEqual(conf, 0.8, places=5)
        self.assertTrue(person)

    def test_ignores_boxes_below_conf(self):
        low = worker.CONF / 2
        self.assertEqual(best_of(boxes((low, 0), (low, worker.PERSON))), (None, 0.0, False))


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


if __name__ == "__main__":
    unittest.main()
