"""Connects the files in clock/ to Streamlit.

This is a separate file so the clock is set up once, not again for each visitor.
"""

from pathlib import Path

import streamlit as st

FOLDER = Path(__file__).parent / "clock"

show_clock = st.components.v2.component(
    "digital_clock",
    html=(FOLDER / "clock.html").read_text(encoding="utf-8"),
    css=(FOLDER / "clock.css").read_text(encoding="utf-8"),
    js=(FOLDER / "clock.js").read_text(encoding="utf-8"),
)
