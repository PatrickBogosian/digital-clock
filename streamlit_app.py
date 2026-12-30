"""Digital Clock: the website. Run it with:  streamlit run streamlit_app.py

Python prepares the design: colors, digit shapes and words (see design.py).
The files in clock/ run in the visitor's browser. That way the clock shows the
visitor's own local time, not the time where the Streamlit computer is.
"""

import streamlit as st

import design
from clock_component import show_clock

st.set_page_config(page_title="Digital Clock", page_icon=":material/schedule:",
                   layout="wide")

# Let the clock's own background color show behind Streamlit's top bar.
st.html("<style>.stAppHeader { background: transparent; }</style>")

show_clock(data=design.for_browser(), key="clock")
