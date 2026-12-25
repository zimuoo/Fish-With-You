const key = "aquarium.audio.1";
export function aquariumAudio() {
  const levels = { water: 48, pump: 25, glass: 36 };
  let muted = false,
    context,
    master,
    flow = 0,
    scrape = 0,
    paused = false;
  const nodes = {};
  let lastSwipe = -1,
    variant = 0,
    loading = null;
  const hasSound = () => !muted && Object.values(levels).some((v) => v > 0);
  function swipe() {
    const track = nodes.glass;
    if (
      !track?.source.buffer ||
      paused ||
      muted ||
      !levels.glass ||
      context.currentTime - lastSwipe < 0.29
    )
      return;
    const player = context.createBufferSource();
    player.buffer = track.source.buffer;
    player.playbackRate.value = 1.01 + Math.random() * 0.055;
    player.connect(track.gain);
    // One high/low pair per pull, with a short silent guard between pairs.
    player.start(0, variant * 0.36, 0.35);
    variant = (variant + 1 + Math.floor(Math.random() * 3)) % 4;
    lastSwipe = context.currentTime;
  }
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    muted = saved?.muted === true;
    for (const id in levels)
      if (Number.isInteger(saved?.[id]) && saved[id] >= 0 && saved[id] <= 100)
        levels[id] = saved[id];
  } catch {}
  function smooth(param, value, time = 0.045) {
    if (Math.abs(param.targetValue - value) < 0.002 && value !== 0) return;
    if (param.targetValue === value) return;
    param.targetValue = value;
    param.setTargetAtTime(value, context.currentTime, time);
  }
  function mix() {
    if (!master) return;
    smooth(master.gain, paused || !hasSound() ? 0 : 0.72);
    const weight = {
      water: 1,
      pump: flow < 0.01 ? 0 : Math.sqrt(flow) * 0.76,
      glass: 1,
    };
    for (const id in nodes) {
      const { gain, source } = nodes[id];
      smooth(
        gain.gain,
        (levels[id] / 100) * weight[id],
        id === "glass" ? 0.065 : 0.045,
      );
      if (id === "pump") smooth(source.playbackRate, 0.84 + flow * 0.16, 0.12);
    }
  }
  const unlockEvents = ["pointerdown", "click", "keydown"];
  function clearUnlock() {
    for (const event of unlockEvents) window.removeEventListener(event, start);
  }
  async function start() {
    if (!hasSound()) return;
    try {
      if (!context) {
        context = new AudioContext();
        master = context.createGain();
        master.gain.value = 0;
        master.connect(context.destination);
      }
      if (context.state !== "running") {
        await context.resume().catch(() => {});
      }
      if (!loading) {
        loading = Promise.all(
          Object.keys(levels).map(async (id) => {
            if (id in nodes) return;
            const gain = context.createGain(),
              source = context.createBufferSource();
            nodes[id] = { gain, source };
            gain.gain.value = 0;
            try {
              const res = await fetch(
                import.meta.env.BASE_URL +
                  "sounds/" +
                  id +
                  ".mp3" +
                  (id === "glass" ? "?v=2" : ""),
              );
              if (!res.ok) throw Error(id);
              source.buffer = await context.decodeAudioData(
                await res.arrayBuffer(),
              );
              gain.connect(master);
              if (id !== "glass") {
                source.loop = true;
                source.connect(gain);
                source.start();
              }
              mix();
            } catch (e) {
              delete nodes[id];
              throw e;
            }
          }),
        ).finally(() => {
          loading = null;
        });
      }
      await loading;
      mix();
      if (
        context.state === "running" &&
        Object.keys(levels).every((id) => nodes[id]?.source.buffer)
      ) {
        clearUnlock();
        notify("");
      }
    } catch {
      notify("声音加载失败，点击重试");
    }
  }
  let notify = () => {};
  for (const event of unlockEvents) window.addEventListener(event, start);
  document.addEventListener("visibilitychange", () => {
    if (hasSound() && !paused && context?.state === "suspended")
      context.resume().catch(() => {});
    mix();
  });
  function save() {
    try {
      localStorage.setItem(key, JSON.stringify({ ...levels, muted }));
    } catch {}
    mix();
  }
  if (hasSound()) start();
  return {
    levels,
    get muted() {
      return muted;
    },
    setMuted(value) {
      muted = value;
      save();
      if (hasSound()) start();
    },
    set(id, value) {
      levels[id] = value;
      save();
      if (value > 0 && hasSound()) start();
    },
    onStatus(fn) {
      notify = fn;
    },
    update(power, stroke, stop) {
      flow = power;
      paused = stop;
      if (stroke > 0.16 && scrape <= 0.16) swipe();
      scrape = stroke;
      mix();
    },
  };
}
