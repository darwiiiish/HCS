"""Tests for the pipeline's decisions (no model, no camera, no API).

    cd vision && python -m unittest test_worker
"""
import http.client
import json
import shutil
import subprocess
import tempfile
import time
import unittest
from pathlib import Path
from unittest import mock

import numpy as np

import worker
from worker import (AWAY_AFTER, AWAY_CLIP, CLIP_AFTER, CONFIRM, MOVE_GAP, MOVE_MIN, MOVE_STEP, VISIT_GAP, VISIT_MIN, ZONE_GAP, Away,
                    Debounce, Moving, Sight, Visits, Watcher, Zones, best_of)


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

    def test_keeps_every_box_clamped_to_the_frame(self):
        sight = best_of(boxes((0.9, 0, (-0.1, 0.2, 0.5, 1.2)), (0.7, worker.HEAD, (0.2, 0.2, 0.3, 0.3))))
        self.assertEqual([(b[0], tuple(round(v, 4) for v in b[2])) for b in sight.boxes],
                         [("standing", (0.0, 0.2, 0.5, 1.0)), ("head", (0.2, 0.2, 0.3, 0.3))])

    def test_ignores_boxes_below_conf(self):
        low = worker.CONF / 2
        sight = best_of(boxes((low, 0), (low, worker.PERSON), (low, worker.HEAD)))
        self.assertEqual((sight.posture, sight.person, sight.heads), (None, False, []))


class StillnessTest(unittest.TestCase):
    """Whether a frame is worth running the model on."""

    def frame(self, value=100):
        return np.full((360, 640, 3), value, np.uint8)

    def test_the_first_frame_always_runs(self):
        self.assertTrue(worker.Stillness().changed(self.frame(), 0))

    def test_a_still_picture_runs_only_every_still_max(self):
        s = worker.Stillness()
        s.changed(self.frame(), 0)
        self.assertFalse(s.changed(self.frame(), 1))
        self.assertFalse(s.changed(self.frame(), worker.STILL_MAX - 0.5))
        self.assertTrue(s.changed(self.frame(), worker.STILL_MAX))

    def test_a_person_detection_requires_a_fresh_check_in_a_still_picture(self):
        s = worker.Stillness()
        frame = self.frame()
        self.assertTrue(s.changed(frame, 0))
        self.assertTrue(s.changed(frame, 1, person_seen=True))
        self.assertFalse(s.changed(frame, 2, person_seen=False))

    def test_something_moving_runs_at_once(self):
        s = worker.Stillness()
        s.changed(self.frame(), 0)
        moved = self.frame()
        moved[100:200, 200:320] = 220  # a horse's head swinging into an empty patch of straw
        self.assertTrue(s.changed(moved, 1))

    def test_noise_is_not_movement(self):
        s = worker.Stillness()
        s.changed(self.frame(), 0)
        noisy = (self.frame().astype(np.int16) + np.random.default_rng(1).integers(-6, 7, (360, 640, 3))).astype(np.uint8)
        self.assertFalse(s.changed(noisy, 1))

    def test_motion_zero_always_runs(self):
        with mock.patch.object(worker, "MOTION", 0.0):
            s = worker.Stillness()
            s.changed(self.frame(), 0)
            self.assertTrue(s.changed(self.frame(), 1))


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
        _, ended = self.run_visit(int(VISIT_MIN))  # seen VISIT_MIN samples: start to last is one short
        self.assertEqual(ended, [])

    def test_a_flicker_never_starts_a_visit(self):
        v = Visits()
        for t in range(0, 200, 2):  # seen every other sample: never CONFIRM in a row
            v.update(t, True)
            v.update(t + 1, False)
        self.assertFalse(v.present)

    def test_a_groom_seen_in_only_some_frames_still_makes_a_visit(self):
        v, ended, t = Visits(), [], 0
        for t in range(int(VISIT_MIN) + 30):
            ended.append(v.update(t, t % 5 in (0, 1, 3, 4) and t % 10 != 4))  # never 5 in a row
        for t in range(t + 1, t + 2 + int(VISIT_GAP)):
            ended.append(v.update(t, False))
        self.assertEqual(len([e for e in ended if e]), 1)

    def test_short_gaps_do_not_split_a_visit(self):
        v, t = Visits(), 0
        for t in range(int(VISIT_MIN)):
            v.update(t, True)
        self.assertTrue(v.present)
        for t in range(t + 1, t + 1 + int(VISIT_GAP) // 2):
            self.assertIsNone(v.update(t, False))
        self.assertTrue(v.present)


def standing_at(x: float) -> Sight:
    return Sight(posture="standing", conf=0.9, box=(x, 0.3, x + 0.3, 0.6))


class MovingTest(unittest.TestCase):
    def test_keeps_the_posture_box(self):
        sight = best_of(boxes((0.9, 0, (0.1, 0.2, 0.5, 0.6))))
        self.assertEqual(sight.box, (0.1, 0.2, 0.5, 0.6))

    def test_walking_about_the_stall_is_activity(self):
        w, events, x, t = Watcher("cam"), [], 0.1, 0
        for t in range(int(MOVE_MIN) + 10):  # back and forth across the stall
            x += MOVE_STEP * 1.5 * (1 if (t // 8) % 2 == 0 else -1)
            events += w.see(t, standing_at(x))
        for t in range(t + 1, t + 2 + int(MOVE_GAP)):
            events += w.see(t, standing_at(x))
        walks = [e for e in events if e["kind"] == "activity"]
        self.assertEqual(len(walks), 1)
        self.assertEqual(walks[0]["data"], {"name": "Stall Movement", "place": "stall"})

    def test_standing_still_or_lying_is_not(self):
        m = Moving()
        for t in range(100):
            self.assertFalse(m.moved(t, standing_at(0.2 + MOVE_STEP * 0.3 * (t % 2))))
        m.moved(100, standing_at(0.1))
        self.assertFalse(m.moved(101, Sight(posture="lying_down", conf=0.9, box=(0.5, 0.3, 0.8, 0.6))))

    def test_a_long_lost_frame_is_no_step(self):
        m = Moving()
        m.moved(0, standing_at(0.1))
        self.assertFalse(m.moved(10, standing_at(0.6)))
        self.assertTrue(m.moved(11, standing_at(0.7)))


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
            ended += z.update(t, [(0.1, 0.1)])[1]
        for t in range(120, 120 + int(ZONE_GAP) + 2):
            ended += z.update(t, [])[1]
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


class FakeClipper:
    """Notes what the Watcher asks for, in order."""

    def __init__(self):
        self.calls = []

    def begin(self, external_id, start, most=worker.CLIP_MAX):
        self.calls.append(("begin", external_id, start) if most == worker.CLIP_MAX
                          else ("begin", external_id, start, most))

    def hold(self, external_id, start, end):
        self.calls.append(("hold", external_id, start, end))

    def finish(self, external_id, end):
        self.calls.append(("finish", external_id, end))

    def moment(self, external_id, at, after, slot="clip"):
        self.calls.append(("moment", external_id, at) if slot == "clip" else ("moment", external_id, at, after, slot))


class WatcherTest(unittest.TestCase):
    def test_a_visit_gets_a_clip_from_start_to_end(self):
        clips = FakeClipper()
        w, events = Watcher("cam", clips), []
        horse = Sight(posture="standing", conf=0.9)
        for t in range(int(VISIT_MIN) + 10):
            events += w.see(t, Sight(posture="standing", conf=0.9, person=True))
        for t in range(int(VISIT_MIN) + 10, int(VISIT_MIN) + 12 + int(VISIT_GAP)):
            events += w.see(t, horse)
        care = [e for e in events if e["kind"] == "care"]
        # Posted once it counts, while it runs, then again with its real end.
        self.assertEqual([e["externalId"] for e in care], ["cam-0-care", "cam-0-care"])
        self.assertEqual(care[0]["endedAt"], worker.utc_iso(VISIT_MIN))
        self.assertEqual(care[1]["endedAt"], worker.utc_iso(VISIT_MIN + 9))
        visit = [c for c in clips.calls if c[1] == care[0]["externalId"]]
        self.assertEqual(visit, [("begin", "cam-0-care", 0, worker.CARE_CLIP_MAX),
                                 ("finish", "cam-0-care", VISIT_MIN + 9)])

    def test_a_short_visit_throws_its_clip_away(self):
        clips = FakeClipper()
        w = Watcher("cam", clips)
        events = []
        for t in range(int(VISIT_MIN)):
            events += w.see(t, Sight(person=True))
        for t in range(int(VISIT_MIN), int(VISIT_MIN) + 2 + int(VISIT_GAP)):
            events += w.see(t, Sight())
        self.assertIn(("finish", "cam-0-care", None), clips.calls)
        self.assertEqual([e for e in events if e["kind"] == "care"], [])

    def test_a_drink_and_a_posture_get_clips(self):
        clips = FakeClipper()
        w, events = Watcher("cam", clips), []
        w.zones.set(ZONES)
        for t in range(60):
            events += w.see(t, Sight(posture="standing", conf=0.9, heads=[(0.1, 0.1)]))
        for t in range(60, 60 + int(ZONE_GAP) + 2):
            events += w.see(t, Sight(posture="standing", conf=0.9))
        drink, = [e for e in events if e["kind"] == "drink"]
        posture, = [e for e in events if e["kind"] == "posture"]
        self.assertIn(("begin", drink["externalId"], 0), clips.calls)
        self.assertIn(("finish", drink["externalId"], 59), clips.calls)
        self.assertIn(("moment", posture["externalId"], 0), clips.calls)

    def test_an_outing_gets_a_clip_of_leaving_and_one_of_coming_back(self):
        clips = FakeClipper()
        w, events = Watcher("cam", clips), []
        horse = Sight(posture="standing", conf=0.9)
        for t in range(10):
            events += w.see(t, horse)
        back = 10 + int(AWAY_AFTER) + 300
        for t in range(10, back):
            events += w.see(t, Sight())
        for t in range(back, back + 30):
            events += w.see(t, horse)
        away, = [e for e in events if e["kind"] == "away"]
        self.assertEqual(away["externalId"], "cam-10-away")
        self.assertEqual([c for c in clips.calls if c[1] == "cam-10-away"], [
            ("hold", "cam-10-away", 10 - AWAY_CLIP, 10 + CLIP_AFTER),
            ("finish", "cam-10-away", back - 1),
            ("moment", "cam-10-away", back - 1, AWAY_CLIP, "returnClip"),
        ])

    def test_kinds_left_out_of_clip_kinds_get_none(self):
        clips = FakeClipper()
        w = Watcher("cam", clips)
        kinds = worker.CLIP_KINDS
        worker.CLIP_KINDS = {"care"}
        try:
            for t in range(CONFIRM):
                w.see(t, Sight(posture="standing", conf=0.9))
        finally:
            worker.CLIP_KINDS = kinds
        self.assertEqual(clips.calls, [])

    def test_a_person_coming_in_is_posted_at_once(self):
        w, events = Watcher("cam"), []
        for t in range(int(VISIT_MIN) + 1):
            events += w.see(t, Sight(posture="standing", conf=0.9, person=True))
        care = [e for e in events if e["kind"] == "care"]
        self.assertEqual(len(care), 1)
        self.assertEqual(care[0]["startedAt"], worker.utc_iso(0))
        for t in range(int(VISIT_MIN) + 1, int(VISIT_MIN) + 20):  # still there: not posted again
            self.assertEqual([e for e in w.see(t, Sight(person=True)) if e["kind"] == "care"], [])

    def test_a_sight_has_every_box_and_since_when_the_posture_holds(self):
        w = Watcher("cam")
        for t in range(10, 10 + CONFIRM):
            w.see(t, best_of(boxes((0.9, 0, (0.1, 0.2, 0.5, 0.8)), (0.8, worker.PERSON, (0.6, 0.1, 0.9, 0.9)))))
        sight = w.sight(10 + CONFIRM - 1)
        self.assertEqual(sight["posture"], "standing")
        self.assertEqual(sight["postureSince"], worker.utc_iso(10))
        self.assertTrue(sight["person"])
        self.assertEqual([b["label"] for b in sight["boxes"]], ["standing", "person"])
        self.assertEqual(sight["boxes"][0]["box"], [0.1, 0.2, 0.5, 0.8])
        json.dumps(sight)  # posted as is

    def test_status_says_when_the_horse_is_out(self):
        w = Watcher("cam")
        for t in range(CONFIRM):
            w.see(t, Sight(posture="standing", conf=0.9))
        self.assertEqual(w.status()["posture"], "standing")
        self.assertIsNone(w.status()["outSince"])
        for t in range(CONFIRM, CONFIRM + int(AWAY_AFTER) + 1):
            w.see(t, Sight())
        # Out since the first moment it was missed, not since it was believed gone.
        self.assertEqual(w.status(), {"posture": None, "confidence": None, "person": False, "horse": False,
                                      "doing": None, "outSince": worker.utc_iso(CONFIRM)})

    def test_status_says_when_the_horse_is_drinking(self):
        w = Watcher("cam")
        w.zones.set(ZONES)
        for t in range(5):
            w.see(t, Sight(posture="standing", conf=0.9, heads=[(0.1, 0.1)]))
        self.assertEqual(w.status()["doing"], "drinking")


class FakeBuffer:
    def __init__(self, ready=True):
        self.ready, self.cuts = ready, []

    def cut(self, start, end, out):
        if not self.ready:
            return None
        self.cuts.append((start, end, out.name))
        return True


class FakeApi:
    def __init__(self, missing=()):
        self.missing, self.attached = set(missing), []

    def attach(self, clips):
        self.attached += clips
        return {"attached": [c["externalId"] for c in clips if c["externalId"] not in self.missing],
                "missing": [c["externalId"] for c in clips if c["externalId"] in self.missing]}


class ClipperTest(unittest.TestCase):
    def round(self, clipper, now=None):
        clipper.step(time.time() if now is None else now)

    def test_a_long_spell_keeps_its_start_and_waits_to_be_closed(self):
        buffer, api = FakeBuffer(), FakeApi()
        c = worker.Clipper("cam", buffer, api)
        c.begin("cam-0-away", 0)
        self.round(c, now=60)
        self.assertEqual(buffer.cuts, [])
        self.round(c, now=worker.CLIP_MAX + 60)
        self.assertEqual(buffer.cuts, [(-worker.CLIP_BEFORE, worker.CLIP_MAX + worker.CLIP_AFTER, "cam-0-away.mp4")])
        self.assertEqual(api.attached, [])  # still out: not posted yet
        c.finish("cam-0-away", 5000)
        self.round(c, now=5010)
        self.assertEqual(len(buffer.cuts), 1)
        self.assertEqual(api.attached, [{"externalId": "cam-0-away", "clip": "cam-0-away.mp4"}])

    def test_cuts_a_finished_spell_with_margins_and_attaches_it(self):
        buffer, api = FakeBuffer(), FakeApi()
        c = worker.Clipper("cam", buffer, api)
        c.begin("cam-100-w1", 100)
        c.finish("cam-100-w1", 160)
        self.round(c)
        self.assertEqual(buffer.cuts, [(100 - worker.CLIP_BEFORE, 160 + worker.CLIP_AFTER, "cam-100-w1.mp4")])
        self.assertEqual(api.attached, [{"externalId": "cam-100-w1", "clip": "cam-100-w1.mp4"}])
        self.assertEqual(c.clips, {})

    def test_an_outing_keeps_only_its_leaving_and_its_coming_back(self):
        buffer, api = FakeBuffer(), FakeApi()
        c = worker.Clipper("cam", buffer, api)
        c.hold("cam-0-away", -15, 5)
        self.round(c, now=200)
        self.assertEqual(buffer.cuts, [(-15, 5, "cam-0-away.mp4")])  # cut while the video is still there
        self.assertEqual(api.attached, [])  # still out: not posted yet
        c.finish("cam-0-away", 5000)
        c.moment("cam-0-away", 5000, 15, slot="returnClip")
        self.round(c, now=5100)
        self.assertEqual(buffer.cuts[1:], [(5000 - worker.CLIP_BEFORE, 5015, "cam-0-away-returnClip.mp4")])
        self.assertEqual(api.attached, [
            {"externalId": "cam-0-away", "clip": "cam-0-away.mp4"},
            {"externalId": "cam-0-away", "clip": "cam-0-away-returnClip.mp4", "slot": "returnClip"},
        ])
        self.assertEqual(c.clips, {})

    def test_a_groom_visit_is_kept_whole_past_the_usual_longest_clip(self):
        buffer, api = FakeBuffer(), FakeApi()
        c = worker.Clipper("cam", buffer, api)
        c.begin("cam-0-care", 0, most=worker.CARE_CLIP_MAX)
        c.begin("cam-0-w1", 0)
        end = worker.CLIP_MAX + 900  # a visit 25 minutes long
        c.finish("cam-0-care", end)
        c.finish("cam-0-w1", end)
        self.round(c, now=end + 60)
        self.assertIn((-worker.CLIP_BEFORE, end + worker.CLIP_AFTER, "cam-0-care.mp4"), buffer.cuts)
        self.assertIn((-worker.CLIP_BEFORE, worker.CLIP_MAX + worker.CLIP_AFTER, "cam-0-w1.mp4"), buffer.cuts)

    def test_waits_for_the_video(self):
        buffer, api = FakeBuffer(ready=False), FakeApi()
        c = worker.Clipper("cam", buffer, api)
        c.moment("cam-5-standing", 5, 30)
        self.round(c)
        self.assertEqual(api.attached, [])
        self.assertIn("cam-5-standing", c.clips)

    def test_gives_up_on_a_detection_the_api_never_stored(self):
        c = worker.Clipper("cam", FakeBuffer(), FakeApi(missing={"cam-5-lying_down"}))
        c.moment("cam-5-lying_down", 5, 30)
        for _ in range(worker.Clipper.ATTACH_TRIES):
            self.round(c)
        self.assertEqual(c.clips, {})

    def test_a_detection_the_api_turned_down_is_never_cut(self):
        buffer = FakeBuffer()
        c = worker.Clipper("cam", buffer, FakeApi())
        c.moment("cam-5-lying_down", 5, 30)
        c.forget("cam-5-lying_down")
        self.round(c)
        self.assertEqual((c.clips, buffer.cuts), ({}, []))

    def test_a_dropped_spell_leaves_nothing(self):
        c = worker.Clipper("cam", FakeBuffer(), FakeApi())
        c.begin("cam-1-care", 1)
        c.finish("cam-1-care", None)
        self.assertEqual(c.clips, {})


@unittest.skipUnless(shutil.which("ffmpeg"), "needs ffmpeg")
class BufferTest(unittest.TestCase):
    """Cuts a clip out of real pieces, as the camera's buffer writes them."""

    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp())
        self.recordings, worker.RECORDINGS = worker.RECORDINGS, self.tmp
        self.buffer = worker.Buffer("cam 1", "unused")
        self.buffer.dir.mkdir(parents=True)
        # Three 10 s pieces starting at 1000, 1010, 1020, keyframe every second.
        for start in (1000, 1010, 1020):
            subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-f", "lavfi", "-i",
                            "testsrc=size=320x240:rate=10", "-t", "10", "-c:v", "libx264", "-g", "10",
                            "-f", "mpegts", str(self.buffer.dir / f"{start}.ts")], check=True)

    def tearDown(self):
        worker.RECORDINGS = self.recordings
        shutil.rmtree(self.tmp, ignore_errors=True)

    def test_cuts_across_pieces(self):
        out = self.tmp / "clip.mp4"
        self.assertTrue(self.buffer.cut(1005, 1015, out))
        length = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of",
                                       "csv=p=0", str(out)], capture_output=True, text=True).stdout)
        self.assertAlmostEqual(length, 10, delta=1.5)

    def test_a_cut_clip_gets_a_thumbnail_and_a_dropped_one_loses_it(self):
        out = self.tmp / "cam-1005-w1.mp4"
        self.assertTrue(self.buffer.cut(1005, 1015, out))
        self.assertTrue(worker.make_thumbnail(out, 5))
        self.assertGreater(out.with_suffix(".jpg").stat().st_size, 0)
        self.assertEqual(worker.thumbnail_all(), 0)  # it already has one
        out.with_suffix(".jpg").unlink()
        self.assertEqual(worker.thumbnail_all(), 1)  # an earlier clip gets one
        clipper = worker.Clipper("cam", self.buffer, FakeApi())
        clipper._drop(worker.Clip("cam-1005-w1", 0))
        self.assertFalse(out.exists() or out.with_suffix(".jpg").exists())

    def test_waits_until_the_end_is_written(self):
        self.assertIsNone(self.buffer.cut(1015, 1025, self.tmp / "clip.mp4"))


def probe(clip: Path) -> dict:
    """The first video stream's height and frame rate, and the clip's length."""
    out = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries",
                          "stream=codec_name,height,r_frame_rate:format=duration", "-of", "json", str(clip)],
                         capture_output=True, text=True).stdout
    info = json.loads(out)
    stream = info["streams"][0]
    num, den = stream["r_frame_rate"].split("/")
    return {"codec": stream["codec_name"], "height": stream["height"],
            "fps": float(num) / float(den), "length": float(info["format"]["duration"])}


@unittest.skipUnless(shutil.which("ffmpeg"), "needs ffmpeg")
class SmallClipsTest(unittest.TestCase):
    """A clip is written smaller than the camera's stream, so hundreds of horses fit."""

    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp())
        self.recordings, worker.RECORDINGS = worker.RECORDINGS, self.tmp
        self.buffer = worker.Buffer("cam 1", "unused")
        self.buffer.dir.mkdir(parents=True)
        # A 720p, 20 frames a second camera, noisy as a real picture is: three 10 s pieces.
        for start in (1000, 1010, 1020):
            subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-f", "lavfi", "-i",
                            "testsrc2=size=1280x720:rate=20,noise=alls=20:allf=t", "-t", "10", "-c:v", "libx264",
                            "-b:v", "1200k", "-g", "20", "-f", "mpegts", str(self.buffer.dir / f"{start}.ts")],
                           check=True)

    def tearDown(self):
        worker.RECORDINGS = self.recordings
        shutil.rmtree(self.tmp, ignore_errors=True)

    def test_a_clip_is_480p_at_12_frames_a_second_and_smaller(self):
        small, copied = self.tmp / "small.mp4", self.tmp / "copied.mp4"
        self.assertTrue(self.buffer.cut(1005, 1015, small))
        keep, worker.RECORD_HEIGHT = worker.RECORD_HEIGHT, 0
        try:
            self.assertTrue(self.buffer.cut(1005, 1015, copied))
        finally:
            worker.RECORD_HEIGHT = keep
        info = probe(small)
        self.assertEqual(info["codec"], "h264")
        self.assertEqual(info["height"], 480)
        self.assertLessEqual(info["fps"], 12)
        self.assertAlmostEqual(info["length"], 10, delta=1.5)
        # Pure noise, which compresses worst: real footage is ~13 times smaller.
        self.assertLess(small.stat().st_size * 2, copied.stat().st_size)

    def test_height_0_keeps_the_cameras_own_stream(self):
        keep, worker.RECORD_HEIGHT = worker.RECORD_HEIGHT, 0
        try:
            out = self.tmp / "copied.mp4"
            self.assertTrue(self.buffer.cut(1005, 1015, out))
        finally:
            worker.RECORD_HEIGHT = keep
        info = probe(out)
        self.assertEqual((info["height"], info["fps"]), (720, 20))

    def test_a_smaller_picture_is_never_enlarged_nor_a_slower_camera_sped_up(self):
        for start in (1000, 1010, 1020):  # replace the pieces with a 240p, 10 frames a second camera
            subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-f", "lavfi", "-i",
                            "testsrc=size=320x240:rate=10", "-t", "10", "-c:v", "libx264", "-g", "10",
                            "-f", "mpegts", str(self.buffer.dir / f"{start}.ts")], check=True)
        out = self.tmp / "clip.mp4"
        self.assertTrue(self.buffer.cut(1005, 1015, out))
        info = probe(out)
        self.assertEqual((info["height"], info["fps"]), (240, 10))

    def test_the_encoding_options(self):
        keep, worker.RECORD_HEIGHT = worker.RECORD_HEIGHT, 0
        try:
            self.assertEqual(worker.clip_encoding(), ["-c", "copy"])
        finally:
            worker.RECORD_HEIGHT = keep
        self.assertIn("libx264", worker.clip_encoding())


class ClipsKeepGoingTest(unittest.TestCase):
    """The clip thread must outlive anything that goes wrong: with it dead, detections go on
    without any clip and nothing looks wrong (4 days of drinks and feeds went without clips)."""

    def test_a_round_that_raises_is_logged_and_the_next_one_still_runs(self):
        class Breaks(FakeBuffer):
            def cut(self, start, end, out):
                raise ValueError("max() arg is an empty sequence")

        c = worker.Clipper("cam", Breaks(), FakeApi())
        c.begin("cam-0-drink", 0)
        c.finish("cam-0-drink", 40)
        with self.assertLogs(worker.log, level="ERROR"):
            c.round(1000)  # does not raise
        with self.assertLogs(worker.log, level="ERROR"):
            c.round(1015)

    def test_a_clip_that_cannot_be_made_is_given_up_without_holding_up_the_others(self):
        class BreaksFirst(FakeBuffer):
            def cut(self, start, end, out):
                if out.name == "cam-0-drink.mp4":
                    raise ValueError("bad clip")
                return super().cut(start, end, out)

        buffer, api = BreaksFirst(), FakeApi()
        c = worker.Clipper("cam", buffer, api)
        for name in ("cam-0-drink", "cam-1-feed"):
            c.begin(name, 0)
            c.finish(name, 40)
        with self.assertLogs(worker.log, level="ERROR"):
            for _ in range(worker.Clipper.MAX_ERRORS):
                c.step(1000)
        self.assertEqual([a["externalId"] for a in api.attached], ["cam-1-feed"])  # the good one went through
        self.assertNotIn("cam-0-drink", c.clips)  # and the bad one is dropped, not retried for ever

    def test_a_clip_whose_video_is_older_than_the_buffer_is_given_up_not_raised(self):
        class Gone(FakeBuffer):
            def cut(self, start, end, out):
                return False  # what Buffer.cut says when no piece covers it any more

        c = worker.Clipper("cam", Gone(), FakeApi())
        c.begin("cam-0-drink", 0)
        c.finish("cam-0-drink", 40)
        c.step(1000)
        self.assertNotIn("cam-0-drink", c.clips)


@unittest.skipUnless(shutil.which("ffmpeg"), "needs ffmpeg")
class BufferGapTest(unittest.TestCase):
    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp())
        self.recordings, worker.RECORDINGS = worker.RECORDINGS, self.tmp
        self.buffer = worker.Buffer("cam 1", "unused")
        self.buffer.dir.mkdir(parents=True)
        for start in (1000, 1010, 1020):
            subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-f", "lavfi", "-i",
                            "testsrc=size=320x240:rate=10", "-t", "10", "-c:v", "libx264", "-g", "10",
                            "-f", "mpegts", str(self.buffer.dir / f"{start}.ts")], check=True)

    def tearDown(self):
        worker.RECORDINGS = self.recordings
        shutil.rmtree(self.tmp, ignore_errors=True)

    def test_a_clip_ending_before_the_oldest_piece_cannot_be_cut_and_does_not_raise(self):
        self.assertFalse(self.buffer.cut(500, 510, self.tmp / "old.mp4"))
        self.assertFalse((self.tmp / "old.mp4").exists())


class ApiFailuresTest(unittest.TestCase):
    """Every way a call can fail ends in 'try again later', never in an exception."""

    def api(self):
        a = worker.Api("cam", "key")
        a.add({"kind": "drink", "externalId": "x"})
        return a

    def failing(self, error):
        def urlopen(req, timeout=None):
            raise error
        return mock.patch.object(worker.urllib.request, "urlopen", urlopen)

    def test_a_reply_cut_short_by_an_api_restart(self):
        for error in (http.client.IncompleteRead(b"{"), http.client.BadStatusLine(""),
                      ConnectionResetError(), TimeoutError(), ValueError("not json")):
            with self.failing(error), self.assertLogs(worker.log, level="WARNING"):
                a = self.api()
                self.assertIsNone(a.attach([{"externalId": "x", "clip": "x.mp4"}]))
                a.flush()
                self.assertEqual(len(a.queue), 1)  # kept for the next try
                a.heartbeat({})

    def test_a_reply_that_is_not_json(self):
        class Html:
            def __enter__(self): return self
            def __exit__(self, *a): return False
            def read(self): return b"<html>Bad gateway</html>"

        with mock.patch.object(worker.urllib.request, "urlopen", lambda req, timeout=None: Html()),                 self.assertLogs(worker.log, level="WARNING"):
            self.assertIsNone(self.api().attach([]))


class BufferWatchdogTest(unittest.TestCase):
    @unittest.skipUnless(shutil.which("sleep"), "needs sleep")
    def test_a_capture_that_goes_quiet_is_killed_so_it_can_start_again(self):
        tmp = Path(tempfile.mkdtemp())
        recordings, worker.RECORDINGS = worker.RECORDINGS, tmp
        stall, worker.STALL = worker.STALL, 1.0
        try:
            buffer = worker.Buffer("cam", "unused")
            buffer.dir.mkdir(parents=True)
            buffer._command = lambda: ["sleep", "60"]  # alive, but writing nothing
            started = time.time()
            with self.assertLogs(worker.log, level="WARNING") as logs:
                buffer._capture()
            self.assertLess(time.time() - started, 15)
            self.assertTrue(any("nothing written" in line for line in logs.output))
        finally:
            worker.STALL, worker.RECORDINGS = stall, recordings
            shutil.rmtree(tmp, ignore_errors=True)


class CamerasTest(unittest.TestCase):
    """Which cameras are watched: those in CAMERAS, and every camera with a key in the admin website."""

    def cameras(self, static=()):
        started = []
        return worker.Cameras(list(static), started.append), started

    def test_a_camera_given_a_key_is_watched_at_once(self):
        cams, started = self.cameras()
        cams.sync([])
        self.assertEqual(started, [])
        cams.sync([{"name": "a-01-82fcc3", "camera_id": "c1", "key": "k1"}])
        self.assertEqual([(f.name, f.key, f.live) for f in started], [("a-01-82fcc3", "k1", True)])
        self.assertEqual(started[0].url, worker.RELAY_RTSP.format(key="k1", camera_id="c1"))

    def test_a_new_key_is_used_by_the_running_camera(self):
        cams, started = self.cameras()
        cams.sync([{"name": "a", "camera_id": "c1", "key": "k1"}])
        feed = started[0]
        feed.api = worker.Api("a", "k1")
        cams.sync([{"name": "a", "camera_id": "c1", "key": "k2"}])
        self.assertEqual(len(started), 1)  # the same threads, not a second set
        self.assertEqual((feed.key, feed.api.key), ("k2", "k2"))
        self.assertIn("yolo:k2@", feed.url)

    def test_a_revoked_key_stops_the_camera_and_a_new_one_brings_it_back(self):
        cams, started = self.cameras()
        cams.sync([{"name": "a", "camera_id": "c1", "key": "k1"}])
        cams.sync([])
        self.assertFalse(started[0].live)
        self.assertEqual(cams.live(), 0)
        cams.sync([{"name": "a", "camera_id": "c1", "key": "k2"}])
        self.assertEqual((len(started), started[0].live, started[0].key), (1, True, "k2"))

    def test_cameras_in_CAMERAS_are_always_watched_and_keep_their_name(self):
        cams, started = self.cameras([{"name": "stall-1", "camera_id": "c1", "key": "old"},
                                      {"name": "door", "rtsp": "rtsp://cam/door", "key": "k9"}])
        cams.sync([{"name": "t1-2bb24c", "camera_id": "c1", "key": "new"}])
        self.assertEqual([(f.name, f.key) for f in started], [("stall-1", "new"), ("door", "k9")])
        self.assertEqual(started[1].url, "rtsp://cam/door")
        cams.sync([])  # not listed by the API (an old key): still watched
        self.assertTrue(all(f.live for f in started))

    def test_when_the_api_cannot_say_nothing_changes(self):
        cams, started = self.cameras([{"name": "stall-1", "camera_id": "c1", "key": "old"}])
        cams.sync([{"name": "x", "camera_id": "c1", "key": "new"}, {"name": "b", "camera_id": "c2", "key": "kb"}])
        cams.sync(None)
        self.assertEqual([(f.key, f.live) for f in started], [("new", True), ("kb", True)])

    def test_reads_the_cameras_from_the_api_with_the_token(self):
        class Reply:
            def __enter__(self): return self
            def __exit__(self, *a): return False
            def read(self): return json.dumps([{"cameraId": "82fcc3ce-7782", "stall": "A 01", "name": "A-01 cam",
                                                "key": "hcs_x"}]).encode()
        asked = []

        def urlopen(req, timeout=None):
            asked.append((req.full_url, req.get_header("X-vision-token")))
            return Reply()

        with mock.patch.object(worker, "VISION_TOKEN", "tok"), \
                mock.patch.object(worker.urllib.request, "urlopen", urlopen):
            self.assertEqual(worker.listed_cameras(),
                             [{"name": "a-01-82fcc3", "camera_id": "82fcc3ce-7782", "key": "hcs_x"}])
        self.assertEqual(asked, [(f"{worker.API_URL}/vision/cameras", "tok")])

    def test_without_a_token_or_an_api_there_is_no_list(self):
        with mock.patch.object(worker, "VISION_TOKEN", ""):
            self.assertIsNone(worker.listed_cameras())

        def down(req, timeout=None):
            raise ConnectionRefusedError()
        with mock.patch.object(worker, "VISION_TOKEN", "tok"), \
                mock.patch.object(worker.urllib.request, "urlopen", down), \
                self.assertLogs(worker.log, level="WARNING"):
            self.assertIsNone(worker.listed_cameras())


if __name__ == "__main__":
    unittest.main()
