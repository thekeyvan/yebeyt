"""Run: python3 -m unittest tools/ganjoor/test_fal.py (the readings of the fal, fal.json)"""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import fal

GHAZAL = "/hafez/ghazal/sh1"


def couplets(first_meaning):
    first = {"m1": "الف", "m2": "ب"}
    if first_meaning is not None:
        first["meaning"] = first_meaning
    return [first, {"m1": "پ", "m2": "ت", "meaning": "معنی دوم"}]


class Readings(unittest.TestCase):
    def test_the_meaning_of_the_first_couplet_is_the_reading(self):
        self.assertEqual(fal.readings({GHAZAL: couplets("معنی اول")}, {}), {GHAZAL: "معنی اول"})

    def test_whitespace_is_collapsed_and_trimmed(self):
        got = fal.readings({GHAZAL: couplets("  معنی\n  اول \r\n دوم ")}, {})
        self.assertEqual(got[GHAZAL], "معنی اول دوم")

    def test_a_curation_text_wins(self):
        got = fal.readings({GHAZAL: couplets("معنی اول")}, {GHAZAL: "  متن\nنوشته‌شده "})
        self.assertEqual(got, {GHAZAL: "متن نوشته‌شده"})

    def test_a_blank_curation_text_falls_back_to_the_meaning(self):
        self.assertEqual(fal.readings({GHAZAL: couplets("معنی اول")}, {GHAZAL: "  "}), {GHAZAL: "معنی اول"})

    def test_a_ghazal_with_neither_has_no_entry(self):
        self.assertEqual(fal.readings({GHAZAL: couplets(None)}, {}), {})
        self.assertEqual(fal.readings({GHAZAL: couplets("  ")}, {}), {})

    def test_the_second_couplets_meaning_is_never_used(self):
        self.assertNotIn(GHAZAL, fal.readings({GHAZAL: [{"m1": "الف", "m2": "ب"}, {"m1": "پ", "m2": "ت", "meaning": "دوم"}]}, {}))

    def test_only_the_ghazals_of_hafez_are_listed(self):
        poems = {GHAZAL: couplets("الف"), "/khayyam/robaee/sh1": couplets("ب"), "/hafez/other/sh1": couplets("پ")}
        self.assertEqual(list(fal.readings(poems, {})), [GHAZAL])

    def test_entries_are_sorted_by_path(self):
        poems = {"/hafez/ghazal/sh2": couplets("ب"), GHAZAL: couplets("الف")}
        self.assertEqual(list(fal.readings(poems, {})), [GHAZAL, "/hafez/ghazal/sh2"])

    def test_a_curation_text_for_a_poem_that_is_not_a_ghazal_is_an_error(self):
        with self.assertRaises(ValueError):
            fal.readings({GHAZAL: couplets("الف")}, {"/hafez/ghazal/sh999": "متن"})


if __name__ == "__main__":
    unittest.main()
