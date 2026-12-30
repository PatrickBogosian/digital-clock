# Digital Clock

A colorful clock with an alarm that opens in any web browser, on a phone or a computer.

- Hours, minutes and seconds in your own local time
- Four color themes, and 12 or 24 hour time
- An alarm that rings once, every day or on weekdays, with snooze and five sounds
- A Share button for sending the link by email or text message

There is no sign-in. Your alarm and other choices stay in your own browser.

Design and coding by Patrick Bogosian

## Good to know about the alarm

- Keep the page open and the screen on. A web page can't ring when it is closed or the phone is locked.
- Tap the page once after opening it. Browsers don't allow sound before that.
- On an iPhone, turn off silent mode.

## Publish it on Streamlit Community Cloud

1. Put this folder in a public GitHub repository.
2. Open https://share.streamlit.io and sign in with GitHub.
3. Click **Create app**, then choose to deploy a public app from GitHub.
4. Choose the repository, branch `main` and main file `streamlit_app.py`.
5. In **App URL**, type a short name, such as `digital-clock-patrick`.
6. Click **Deploy** and wait a few minutes.

When a change is pushed to GitHub, the website updates by itself.

## Send it to someone

Open the website, click **Share**, then choose **Email**, **Text message** or **Copy link**.

If nobody has visited for a while, Streamlit puts the website to sleep. The next visitor clicks a button to wake it up and waits about a minute.

## Files

| File | What it is |
| --- | --- |
| `streamlit_app.py` | The main file for Streamlit |
| `clock_component.py` | Connects the browser files to Streamlit |
| `design.py` | Colors, digit shapes, sound names and the credit line |
| `clock/` | The part that runs in the browser: layout, style and alarm |
| `requirements.txt` | What Streamlit must install |
| `.streamlit/config.toml` | Page settings |
| `test_app.py` | Automatic checks. Run them with `python -m unittest` |

## Run it on your own computer

```bash
pip install -r requirements.txt
```

```bash
streamlit run streamlit_app.py
```
