let intro = document.querySelector("#intro");
const still = matchMedia("(prefers-reduced-motion: reduce)");

if (!still.matches) {
  const lights = intro.querySelector(".plankton");
  for (let i = 0; i < 48; i++) {
    const dot = document.createElement("i");
    const seconds = 5 + Math.random() * 8;
    dot.style.width = dot.style.height = 1 + 2.5 * Math.random() + "px";
    dot.style.left = Math.random() * 100 + "%";
    dot.style.top = Math.random() * 130 + "%";
    dot.style.setProperty("--sway", Math.random() * 10 - 5 + "vw");
    dot.style.animationDuration = seconds + "s";
    dot.style.animationDelay = -Math.random() * seconds + "s";
    lights.append(dot);
  }
  const group = document.createElement("div");
  group.className = "intro-shoal";
  group.setAttribute("aria-hidden", "true");
  for (const [x, y, w] of [
    [0, 61, 10],
    [17, 36, 11],
    [32, 73, 14],
    [41, 0, 10],
    [50, 34, 16],
    [67, 60, 10],
    [77, 13, 17],
  ]) {
    const fry = document.createElement("i");
    fry.style.left = x + "%";
    fry.style.top = y + "%";
    fry.style.width = w + "%";
    fry.style.opacity = w / 17;
    fry.style.animationDelay = -x / 19 + "s";
    group.append(fry);
  }
  intro.append(group);
}

let percent = 0;
export function progress(value, stage) {
  if (!intro || intro.classList.contains("failed")) return;
  if (stage) intro.querySelector("[role=status]").textContent = stage;
  const next = Math.floor(value);
  if (next <= percent) return;
  percent = next;
  intro.style.setProperty("--progress", percent / 100);
  intro.querySelector(".tide").setAttribute("aria-valuenow", percent);
  intro.querySelector(".percent").textContent = percent + "%";
}

// Give the browser a paint opportunity before synchronous scene work.
export function paint() {
  return new Promise((resolve) =>
    requestAnimationFrame(() => requestAnimationFrame(resolve)),
  );
}

export async function enter() {
  progress(100, "水景就绪");
  await paint();
  if (!still.matches) {
    await intro.animate([{ opacity: 1 }, { opacity: 0 }], {
      delay: 360,
      duration: 620,
      easing: "ease-in-out",
      fill: "forwards",
    }).finished;
  }
  intro.remove();
  intro = null;
  document.body.classList.remove("starting");
}

export function fail(error) {
  console.error(error);
  intro.classList.add("failed");
  intro.querySelector("[role=status]").textContent = /WebGL/i.test(
    error.message,
  )
    ? "无法启动三维画面，请检查浏览器的硬件加速设置"
    : "水景加载失败，请检查网络后重试";
  const retry = intro.querySelector("button");
  retry.hidden = false;
  retry.onclick = () => location.reload();
  retry.focus({ preventScroll: true });
}
