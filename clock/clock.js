// The part of the clock that runs in the visitor's browser.
// Everything it remembers stays in that browser. Nothing is sent to a server.

const STORE = "digital-clock"
const clocks = new WeakMap()

export default function ({ data, parentElement }) {
  // Streamlit may call this again. Start the clock only once.
  if (!clocks.has(parentElement)) clocks.set(parentElement, startClock(data, parentElement))
  return () => {
    clocks.get(parentElement)?.()
    clocks.delete(parentElement)
  }
}

// The next moment the clock reads hour:minute. Weekdays skips the weekend.
function nextTime(now, hour, minute, weekdays) {
  const moment = new Date(now)
  moment.setHours(hour, minute, 0, 0)
  while (moment <= now || (weekdays && [0, 6].includes(moment.getDay()))) {
    moment.setDate(moment.getDate() + 1)
    moment.setHours(hour, minute, 0, 0)
  }
  return moment
}

function startClock(data, root) {
  const el = (id) => root.querySelector("#" + id)
  const two = (n) => String(n).padStart(2, "0")
  const after = (list, item) => list[(list.indexOf(item) + 1) % list.length]
  const listeners = new AbortController()
  const on = (target, name, action, more = {}) =>
    target.addEventListener(name, action, { signal: listeners.signal, ...more })

  // ---- What the clock remembers ----
  const names = data.themes.map((theme) => theme.name)
  const state = { theme: names[0], use24: false, sound: data.sounds[0],
                  repeat: "once", hour: 7, minute: 0, alarm: null }
  let setting = null      // the alarm being chosen, or null
  let ringing = null      // when the ringing started, or null
  let freeLock = null

  function load() {
    let old
    try { old = JSON.parse(localStorage.getItem(STORE)) } catch { return }
    if (!old || typeof old !== "object") return
    if (names.includes(old.theme)) state.theme = old.theme
    if (data.sounds.includes(old.sound)) state.sound = old.sound
    if (data.repeats.includes(old.repeat)) state.repeat = old.repeat
    if (Number.isInteger(old.hour) && old.hour >= 0 && old.hour < 24) state.hour = old.hour
    if (Number.isInteger(old.minute) && old.minute >= 0 && old.minute < 60) state.minute = old.minute
    state.use24 = old.use24 === true
    state.alarm = Number.isFinite(old.alarm) ? old.alarm : null
    // The time passed while the page was closed: a repeating alarm moves to
    // its next time, and a one-time alarm is off.
    if (state.alarm && state.alarm <= Date.now()) state.alarm = following()
  }
  function save() {
    try { localStorage.setItem(STORE, JSON.stringify(state)) } catch { /* private mode */ }
  }
  function following() {
    if (state.repeat === "once") return null
    return nextTime(new Date(), state.hour, state.minute, state.repeat === "weekdays").getTime()
  }

  // ---- Sounds, made by the browser ----
  let audio = null, playing = null
  const soundReady = () => audio?.state === "running"
  function wakeSound() {          // browsers allow sound only after a tap or key
    const Audio = window.AudioContext || window.webkitAudioContext
    if (!Audio) return
    audio ??= new Audio()
    if (!soundReady()) audio.resume().then(draw, () => {})
  }
  function note(out, at, pitch, length, volume, shape = "sine", slideTo = pitch) {
    const wave = audio.createOscillator(), gain = audio.createGain()
    const start = audio.currentTime + at
    wave.type = shape
    wave.frequency.setValueAtTime(pitch, start)
    wave.frequency.exponentialRampToValueAtTime(slideTo, start + length)
    gain.gain.setValueAtTime(0.0001, start)
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.01)
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length)
    wave.connect(gain).connect(out)
    wave.start(start)
    wave.stop(start + length + 0.05)
  }
  const SOUNDS = {
    Bell: (o) => { note(o, 0, 880, 1.4, .5); note(o, 0, 1760, 1, .25); note(o, 0, 2637, .6, .15) },
    Chime: (o) => [659, 784, 1047].forEach((p, i) => note(o, i * .22, p, .9, .45)),
    Marimba: (o) => [523, 659, 784, 1047, 784].forEach((p, i) => note(o, i * .14, p, .3, .6, "triangle")),
    Sonar: (o) => note(o, 0, 950, 1.3, .7, "sine", 700),
    Beeps: (o) => [0, .2, .4].forEach((at) => note(o, at, 1000, .13, .3, "square")),
  }
  function stopSound() {
    playing?.disconnect()
    playing = null
  }
  function playSound(name) {
    stopSound()
    if (!soundReady()) return
    playing = audio.createGain()
    playing.connect(audio.destination)
    SOUNDS[name](playing)
  }

  // ---- Keep the screen on while an alarm is set ----
  let awake = null, asking = false
  async function keepAwake() {
    const wanted = Boolean(state.alarm || ringing) && document.visibilityState === "visible"
    if (!wanted) { awake?.release(); awake = null; return }
    if (awake || asking || !navigator.wakeLock) return
    asking = true
    try {
      awake = await navigator.wakeLock.request("screen")
      awake.addEventListener("release", () => { awake = null; draw() })
    } catch { /* not allowed, for example on low battery */ }
    asking = false
    draw()
  }

  // ---- The alarm ----
  function openAlarm() {
    setting = { hour: state.hour, minute: state.minute, repeat: state.repeat, sound: state.sound }
    draw()
    el("save").focus({ preventScroll: true })
  }
  function closeAlarm() {
    setting = null
    stopSound()
    keepAwake()
    draw()
    el("alarm").focus({ preventScroll: true })
  }
  function change(hours, minutes) {
    if (!setting) return
    setting.hour = (setting.hour + hours + 24) % 24
    setting.minute = (setting.minute + minutes + 60) % 60
    draw()
  }
  function nextRepeat() { setting.repeat = after(data.repeats, setting.repeat); draw() }
  function nextSound() {
    setting.sound = after(data.sounds, setting.sound)
    playSound(setting.sound)
    draw()
  }
  function saveAlarm() {
    Object.assign(state, setting)
    state.alarm = nextTime(new Date(), state.hour, state.minute, state.repeat === "weekdays").getTime()
    save()
    closeAlarm()
  }
  function turnOff() { state.alarm = null; save(); closeAlarm() }

  function startRinging() {
    if (ringing) return
    const ring = () => {
      ringing = Date.now()
      setting = null
      el("share-box").close()
      state.alarm = following()
      save()
      keepAwake()
      draw()
      el("snooze").focus({ preventScroll: true })
    }
    if (!navigator.locks) { ring(); return }
    // If the clock is open in two tabs, only one of them rings.
    navigator.locks.request(STORE, { ifAvailable: true }, (lock) => {
      if (!lock || ringing || !state.alarm || state.alarm > Date.now()) return
      ring()
      return new Promise((done) => { freeLock = done })
    })
  }
  function stopRinging() {
    ringing = null
    freeLock?.()
    freeLock = null
    stopSound()
    keepAwake()
    draw()
  }
  function snooze() {
    state.alarm = Date.now() + data.snoozeMinutes * 60000
    save()
    stopRinging()
  }

  // ---- Sharing ----
  function shareLink() {
    // Streamlit Cloud shows the app inside a frame with a longer address.
    const path = location.pathname.startsWith("/~/") ? "/" : location.pathname
    return location.origin + path
  }
  function openShare() {
    const link = shareLink(), title = "Digital Clock"
    const words = `Here is a colorful digital clock with an alarm. Tap the link to open it: ${link}`
    el("email").href = `mailto:?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(words)}`
    el("text").href = `sms:?&body=${encodeURIComponent(words)}`
    el("link").value = link
    el("copy").textContent = "Copy link"
    el("more").hidden = !navigator.share
    el("more").onclick = () =>
      navigator.share({ title, text: "A colorful digital clock with an alarm", url: link }).catch(() => {})
    if (["localhost", "127.0.0.1"].includes(location.hostname)) {
      el("share-help").textContent = "This is a test copy. The link works only on this computer until you publish the clock."
    }
    el("share-box").showModal()
  }
  async function copyLink() {
    try { await navigator.clipboard.writeText(shareLink()) }
    catch { el("link").select(); document.execCommand("copy") }
    el("copy").textContent = "Copied"
  }

  // ---- Drawing ----
  function clockTime(hour, minute) {
    return state.use24 ? `${two(hour)}:${two(minute)}`
      : `${hour % 12 || 12}:${two(minute)} ${hour < 12 ? "AM" : "PM"}`
  }
  function drawGroup(svg, digits, colors, unlit) {
    let dark = "", wide = "", narrow = "", bright = ""
    ;[...digits].forEach((digit, place) => {
      const move = `transform="translate(${place * 122} 0)"`
      for (const [bar, points] of Object.entries(data.shapes)) {
        const shape = `<polygon ${move} points="${points}"`
        if (!data.litBars[digit].includes(bar)) { dark += `${shape} fill="${unlit}"/>`; continue }
        const glow = `${shape} fill="none" stroke="${colors[bar]}" stroke-linejoin="round"`
        wide += `${glow} stroke-width="22" opacity=".1"/>`
        narrow += `${glow} stroke-width="10" opacity=".2"/>`
        bright += `${shape} fill="${colors[bar]}"/>`
      }
    })
    svg.innerHTML = dark + wide + narrow + bright
  }
  const words = (id, text) => { if (el(id).textContent !== text) el(id).textContent = text }
  const show = (id, yes) => { el(id).hidden = !yes }

  const calm = matchMedia("(prefers-reduced-motion: reduce)")
  const step = () => (ringing ? Math.floor((Date.now() - ringing) / 500) : -1)

  function draw() {
    const now = new Date(), index = names.indexOf(state.theme)
    const flashing = ringing && (calm.matches || step() % 2 === 0)
    const theme = (flashing ? data.flashes : data.themes)[index]
    const page = root.querySelector(".page")
    for (const name of ["bg", "text", "soft", "button", "hover", "ampm"]) {
      page.style.setProperty("--" + name, theme[name])
    }

    const hour = setting ? setting.hour : now.getHours()
    const minute = setting ? setting.minute : now.getMinutes()
    const hourText = state.use24 ? two(hour) : String(hour % 12 || 12).padStart(2, " ")
    ;[hourText, two(minute), two(now.getSeconds())].forEach((digits, i) => {
      if (i < 2 || !setting) drawGroup(el("g" + i), digits, theme.bars[i], theme.unlit)
    })

    const date = now.toLocaleDateString("en-US",
      { weekday: "long", month: "long", day: "numeric", year: "numeric" })
    const half = hour < 12 ? "AM" : "PM"
    words("date", setting ? "Set the alarm" : ringing ? "Alarm!" : date)
    words("ampm", half)
    words("half-text", half)
    show("ampm", !setting && !state.use24)
    show("choices", setting)
    show("half-group", setting && !state.use24)
    root.querySelector(".seconds").hidden = Boolean(setting)
    root.querySelector(".colon.second").style.visibility = setting ? "hidden" : ""
    root.querySelector(".colon.second").hidden = Boolean(setting && state.use24)
    for (const button of root.querySelectorAll(".step")) button.hidden = !setting

    show("marks", !setting)
    ;[...el("marks").children].forEach((mark, i) => {
      mark.style.background = i <= now.getSeconds() ? theme.marks[i] : theme.markOff
    })

    show("main-buttons", !setting && !ringing)
    show("setting-buttons", setting)
    show("ringing-buttons", ringing)
    show("off", state.alarm)
    words("theme", "Theme: " + state.theme)
    words("hours", state.use24 ? "Clock: 24 hour" : "Clock: 12 hour")
    const alarm = state.alarm && new Date(state.alarm)
    const repeat = { once: "", "every day": " daily", weekdays: " weekdays" }[state.repeat]
    words("alarm", "Alarm: " + (alarm ? clockTime(alarm.getHours(), alarm.getMinutes()) + repeat : "off"))
    if (setting) {
      words("sound", "Sound: " + setting.sound)
      words("repeat", "Rings: " + setting.repeat)
    }
    words("note", setting ? "Keep this page open so the alarm can ring."
      : ringing || !state.alarm ? (ringing && !soundReady() ? "Tap anywhere to hear the alarm." : "")
      : !soundReady() ? "Tap anywhere once so the alarm can make a sound."
      : awake ? "Keep this page open. Your screen will stay on for the alarm."
      : "Keep this page open and your screen on for the alarm.")
    // For screen readers: speak the alarm changes, not every second.
    words("reader", ringing ? "The alarm is ringing" : setting ? clockTime(setting.hour, setting.minute) : "")
  }

  // ---- Buttons ----
  const nextTheme = () => { state.theme = after(names, state.theme); save(); draw() }
  const switchHours = () => { state.use24 = !state.use24; save(); draw() }
  const actions = { theme: nextTheme, hours: switchHours, alarm: openAlarm, share: openShare,
    sound: nextSound, repeat: nextRepeat, half: () => change(12, 0), cancel: closeAlarm,
    off: turnOff, save: saveAlarm, snooze, stop: stopRinging, copy: copyLink,
    "close-share": () => el("share-box").close() }
  for (const [id, action] of Object.entries(actions)) on(el(id), "click", action)

  // The - and + buttons repeat while they are held down.
  let holding = null
  const letGo = () => { clearTimeout(holding); holding = null }
  for (const button of root.querySelectorAll(".step")) {
    const by = Number(button.dataset.by)
    const move = () => (button.dataset.unit === "h" ? change(by, 0) : change(0, by))
    on(button, "pointerdown", (event) => {
      if (event.button) return
      letGo()
      const again = (wait) => { holding = setTimeout(() => { move(); again(80) }, wait) }
      move()
      again(400)
    })
    on(button, "click", (event) => { if (event.detail === 0) move() })   // keyboard
    on(button, "contextmenu", (event) => event.preventDefault())
  }
  for (const name of ["pointerup", "pointercancel", "blur"]) on(window, name, letGo)

  // ---- Keys, the same as in the Mac version ----
  on(window, "keydown", (event) => {
    wakeSound()
    const key = event.key.toLowerCase(), onButton = event.composedPath()[0].closest?.("button, a, input")
    if (event.ctrlKey || event.metaKey || event.altKey || el("share-box").open) return
    if (["tab", "shift"].includes(key) || (onButton && ["enter", " "].includes(key))) return
    const action = ringing ? (key === "s" ? snooze : stopRinging)
      : { t: nextTheme, h: switchHours, a: setting ? null : openAlarm,
          ...(setting && { arrowup: () => change(1, 0), arrowdown: () => change(-1, 0),
            arrowright: () => change(0, 1), arrowleft: () => change(0, -1),
            r: nextRepeat, s: nextSound, enter: saveAlarm, escape: closeAlarm }) }[key]
    if (!action) return
    event.preventDefault()
    event.stopImmediatePropagation()        // Streamlit has its own R key
    action()
  }, { capture: true })
  on(window, "pointerdown", wakeSound, { capture: true })

  // ---- Keep time ----
  let last = "", lastSound = -1
  function tick() {
    const now = Date.now()
    if (state.alarm && now >= state.alarm) startRinging()
    if (ringing && now - ringing >= data.ringMinutes * 60000) stopRinging()
    const sound = ringing ? Math.floor(step() / 3) : -1
    if (ringing && sound !== lastSound && soundReady()) { playSound(state.sound); lastSound = sound }
    if (!ringing) lastSound = -1
    const moment = Math.floor(now / 1000) + "/" + step()
    if (moment !== last) { last = moment; draw() }
  }
  // Browsers slow down timers in background tabs, but not inside a worker.
  let worker = null, timer = null
  try {
    const address = URL.createObjectURL(new Blob(["setInterval(() => postMessage(0), 100)"]))
    worker = new Worker(address)
    worker.onmessage = tick
    worker.onerror = () => { timer ??= setInterval(tick, 100) }
  } catch { timer = setInterval(tick, 100) }

  on(document, "visibilitychange", () => { keepAwake(); tick() })
  // Another tab changed something: use the same settings here.
  on(window, "storage", (event) => {
    if (event.key === STORE) { load(); keepAwake(); draw() }
  })

  el("marks").innerHTML = "<i></i>".repeat(60)
  words("credit", data.credit)
  words("snooze", `Snooze ${data.snoozeMinutes} min`)
  load()
  keepAwake()
  draw()

  return () => {
    listeners.abort()
    worker?.terminate()
    clearInterval(timer)
    letGo()
    freeLock?.()
    awake?.release()
    audio?.close()
  }
}
