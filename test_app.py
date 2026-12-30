"""Quick checks that run without a browser:  python -m unittest"""

import unittest
from pathlib import Path

from streamlit.testing.v1 import AppTest

import design


class ClockTests(unittest.TestCase):
    def test_page_opens_without_errors(self):
        app = AppTest.from_file("streamlit_app.py", default_timeout=20).run()
        self.assertEqual([e.value for e in app.exception], [])

    def test_every_digit_has_known_bars(self):
        bars = set(design.bar_shapes())
        for digit in "0123456789 ":
            self.assertLessEqual(set(design.LIT_BARS[digit]), bars)

    def test_every_sound_exists_in_the_browser_code(self):
        code = Path("clock/clock.js").read_text(encoding="utf-8")
        for sound in design.SOUNDS:
            self.assertIn(f"    {sound}: (o)", code)

    def test_every_theme_has_all_its_colors(self):
        data = design.for_browser()
        for theme in data["themes"] + data["flashes"]:
            self.assertEqual(len(theme["marks"]), 60)
            self.assertEqual([len(bars) for bars in theme["bars"]], [7, 7, 7])


if __name__ == "__main__":
    unittest.main()
