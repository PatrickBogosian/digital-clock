"""The clock's design: colors, digit shapes and words.

The colors and shapes are the same as in the Mac version (digital_clock.py).
"""

CREDIT = "Design and coding by Patrick Bogosian"
RING_MINUTES = 5
SNOOZE_MINUTES = 5
SOUNDS = ["Bell", "Chime", "Marimba", "Sonar", "Beeps"]     # made in clock.js
REPEATS = ["once", "every day", "weekdays"]

# Each theme has a background, a text color, and one (top, bottom) color pair
# for the hours, the minutes and the seconds.
THEMES = [
    {"name": "Sunset", "bg": "#1b1030", "text": "#e9dcf5",
     "digits": [("#ffd166", "#ff8c42"), ("#ff7a59", "#f7437a"), ("#f957b0", "#a45cff")]},
    {"name": "Ocean", "bg": "#06202b", "text": "#d5eef2",
     "digits": [("#b8f56a", "#3ddc97"), ("#3fe0c5", "#1fb0e0"), ("#54b8ff", "#6f7dff")]},
    {"name": "Fruit", "bg": "#132417", "text": "#e6f2dc",
     "digits": [("#ffe14d", "#ffae1f"), ("#ff8a5c", "#ff4d5e"), ("#c8f04b", "#55c74a")]},
    {"name": "Daylight", "bg": "#f4f8ff", "text": "#33415c",
     "digits": [("#ff8a1f", "#f0433a"), ("#e0338f", "#8a3ffc"), ("#2f7bff", "#00a3a3")]},
]

# Which of the 7 bars light up for each digit:   aaa
#                                               f   b
#                                                ggg
#                                               e   c
#                                                ddd
LIT_BARS = {
    "0": "abcdef", "1": "bc", "2": "abged", "3": "abgcd", "4": "fgbc",
    "5": "afgcd", "6": "afgedc", "7": "abc", "8": "abcdefg", "9": "abcdfg",
    " ": "",
}
DIGIT_W, DIGIT_H, BAR = 100, 180, 20


def bar_shapes():
    """Return the corner points of each bar, measured from the digit's corner."""
    half, gap = BAR / 2, 2.5
    left, right = half, DIGIT_W - half
    top, middle, bottom = half, DIGIT_H / 2, DIGIT_H - half

    def across(y):
        a, b = left + gap, right - gap
        return [(a, y), (a + half, y - half), (b - half, y - half),
                (b, y), (b - half, y + half), (a + half, y + half)]

    def down(x, y1, y2):
        a, b = y1 + gap, y2 - gap
        return [(x, a), (x + half, a + half), (x + half, b - half),
                (x, b), (x - half, b - half), (x - half, a + half)]

    return {
        "a": across(top), "g": across(middle), "d": across(bottom),
        "f": down(left, top, middle), "b": down(right, top, middle),
        "e": down(left, middle, bottom), "c": down(right, middle, bottom),
    }


def mix(color1, color2, amount):
    """Blend two "#rrggbb" colors. 0 gives color1 and 1 gives color2."""
    channels = []
    for i in (1, 3, 5):
        c1, c2 = int(color1[i:i + 2], 16), int(color2[i:i + 2], 16)
        channels.append(round(c1 + (c2 - c1) * amount))
    return "#{:02x}{:02x}{:02x}".format(*channels)


def paint(theme):
    """Work out every color the browser needs for one theme."""
    bg, text, digits = theme["bg"], theme["text"], theme["digits"]
    marks = []
    for i in range(60):
        part = i / 59 * 2                   # 0 to 2, across the three colors
        first = min(int(part), 1)
        marks.append(mix(digits[first][0], digits[first + 1][0], part - first))
    return {
        "name": theme["name"], "bg": bg, "text": text,
        "soft": mix(bg, text, 0.8), "unlit": mix(bg, text, 0.07),
        "button": mix(bg, text, 0.12), "hover": mix(bg, text, 0.22),
        "markOff": mix(bg, text, 0.14), "marks": marks, "ampm": digits[2][0],
        # Bars change color from top to bottom.
        "bars": [{bar: mix(top, bottom, sum(y for _, y in points) / 6 / DIGIT_H)
                  for bar, points in bar_shapes().items()}
                 for top, bottom in digits],
    }


def flash(theme):
    """The bright version of a theme that flashes when the alarm rings."""
    dark = theme["bg"]
    return {"name": theme["name"], "bg": theme["digits"][0][0], "text": dark,
            "digits": [(dark, dark)] * 3}


def for_browser():
    return {
        "credit": CREDIT, "sounds": SOUNDS, "repeats": REPEATS,
        "ringMinutes": RING_MINUTES, "snoozeMinutes": SNOOZE_MINUTES,
        "themes": [paint(theme) for theme in THEMES],
        "flashes": [paint(flash(theme)) for theme in THEMES],
        "litBars": LIT_BARS,
        "shapes": {bar: " ".join(f"{x:g},{y:g}" for x, y in points)
                   for bar, points in bar_shapes().items()},
    }
