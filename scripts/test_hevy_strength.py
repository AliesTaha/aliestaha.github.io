"""Exercise selection, strength estimates and migration of the private Hevy export."""
import unittest
from datetime import datetime, timezone

import export_hevy as hevy
import publish_health as publisher


def exercise(key, weight, reps=10, kind="normal"):
    return {"exercise_template_id": key, "sets": [{"type": kind, "weight_kg": weight, "reps": reps}]}


class StrengthTests(unittest.TestCase):
    def setUp(self):
        # Fake IDs for one day split across two sessions.
        self.catalog = {lift["key"]: {"title": lift["variant"],
                        "type": "reps_only" if lift["unit"] == "reps" else "weight_reps"}
                        for lift in publisher.LIFTING_STRENGTH}
        self.catalog["rope"] = {"title": "Triceps Rope Pushdown", "type": "weight_reps"}
        self.catalog["other"] = {"title": "Incline Bench Press (Barbell)", "type": "weight_reps"}
        self.catalog["machine"] = {"title": "Lat Pulldown (Machine)", "type": "weight_reps"}
        self.catalog["dumbbells"] = {"title": "Overhead Press (Dumbbell)", "type": "weight_reps"}
        self.prior = {lift["key"]: lift["key"] for lift in publisher.LIFTING_STRENGTH_EIGHT}
        self.selected = hevy.select_strength_templates(self.catalog, self.prior)
        self.workouts = [
            {"start_time": "2025-10-05T18:00:00Z", "exercises": [
                exercise("bench", 12), exercise("flatbench", 60), exercise("other", 90),
                exercise("raises", 5), exercise("raises", 10, kind="warmup"),
                exercise("pushdowns", 25), exercise("rope", 30),
                exercise("pulldowns", 40), exercise("machine", 75),
                exercise("overhead", 35), exercise("dumbbells", 50)]},
            {"start_time": "2025-10-06T01:00:00Z", "exercises": [exercise("raises", 6)]},
            {"start_time": "2025-10-06T15:00:00Z", "exercises": [exercise("raises", 0)]},
        ]

    def test_new_pins_and_separate_lifts(self):
        self.assertEqual(self.selected, {**self.prior, "pulldowns": "pulldowns", "overhead": "overhead"})
        series = {item["key"]: item["series"] for item in hevy.strength_history(self.workouts, self.selected)}
        self.assertEqual(series["pulldowns"][0]["weight_kg"], 40)
        self.assertEqual(series["overhead"][0]["weight_kg"], 35)
        self.assertEqual(series["bench"], [])  # The incline correction applies only to incline.
        self.assertEqual(series["flatbench"][0]["weight_kg"], 60)
        self.assertEqual(series["pushdowns"][0]["weight_kg"], 25)
        self.assertEqual(len(series["raises"]), 2)
        self.assertEqual(series["raises"][0], {"date": "2025-10-05", "value": 8, "weight_kg": 6, "reps": 10})
        self.assertIsNone(series["raises"][1]["value"])

    def test_new_snapshots_require_the_complete_allowlist(self):
        snapshot = hevy.normalize(self.workouts, {k: v["type"] for k, v in self.catalog.items()},
                                  datetime(2025, 10, 6, 20, tzinfo=timezone.utc), self.selected)
        with self.assertRaises(publisher.PublishError):
            publisher.validate_lifting_snapshot({**snapshot, "strength": snapshot["strength"][:5]})
        for definitions, methodology in (
                (publisher.LIFTING_STRENGTH_EIGHT, publisher.LIFTING_METHODOLOGY_V2_EIGHT),
                (publisher.LIFTING_STRENGTH_FIVE, publisher.LIFTING_METHODOLOGY_V2_FIVE),
                (publisher.LIFTING_STRENGTH_LEGACY, publisher.LIFTING_METHODOLOGY_V2_LEGACY)):
            previous = {**snapshot, "methodology": methodology,
                        "strength": [{**lift, "series": []} for lift in definitions]}
            publisher.validate_lifting_snapshot(previous)
            with self.assertRaises(publisher.PublishError):
                publisher.publish(previous, dataset="lifting")
        snapshot["strength"][-1]["series"][0]["notes"] = "private"
        with self.assertRaises(publisher.PublishError):
            publisher.validate_lifting_snapshot(snapshot)
