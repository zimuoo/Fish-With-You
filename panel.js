import { isTauri, invoke } from "@tauri-apps/api/core";
import { wallpaperPanel } from "./wallpaper.js";
import { plants, equipment, present } from "./decor.js";
import {
  Settings,
  Layers,
  Crown,
  Wallpaper,
  Wind,
  X,
  Fish,
  SlidersHorizontal,
  Sprout,
  Wheat,
  AudioLines,
  Volume2,
  VolumeX,
  Waves,
  Fan,
  Minus,
  Maximize2,
  createElement,
} from "lucide";
import {
  species,
  order,
  initialShrimp,
  dragonColors,
  dragonColor,
} from "./catalog.js";
import "./panel.css";
const key = "aquarium.stock.1";
export function readStock() {
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    return Array.isArray(saved) ? { counts: saved } : saved;
  } catch {
    return null;
  }
}
export function setupPanel(
  backWall,
  sound,
  feed,
  nav,
  school,
  selectFish,
  circulation,
  co2,
  inspectCo2,
  redraw,
  refresh,
  algae,
  changeDecor,
  syncHabitat,
  monkey,
  flyOnce,
) {
  const dock = document.createElement("div");
  dock.className = "stock-dock";
  const launch = document.createElement("button");
  launch.className = "stock";
  launch.setAttribute("aria-label", "鱼缸设置");
  launch.append(createElement(Settings));
  launch.setAttribute("aria-haspopup", "dialog");
  dock.append(launch);
  if (isTauri() && /Windows/i.test(navigator.userAgent)) {
    const minBtn = document.createElement("button");
    minBtn.className = "stock win-ctrl";
    minBtn.setAttribute("aria-label", "最小化");
    minBtn.append(createElement(Minus));
    minBtn.onclick = () => invoke("window_minimize");
    const fullBtn = document.createElement("button");
    fullBtn.className = "stock win-ctrl";
    fullBtn.setAttribute("aria-label", "全屏切换");
    fullBtn.append(createElement(Maximize2));
    fullBtn.onclick = () => invoke("toggle_fullscreen");
    const closeBtn = document.createElement("button");
    closeBtn.className = "stock win-ctrl win-close";
    closeBtn.setAttribute("aria-label", "关闭窗口");
    closeBtn.append(createElement(X));
    closeBtn.onclick = () => invoke("window_close");
    dock.append(minBtn, fullBtn, closeBtn);
  }
  document.body.append(dock);
  const IDLE_HIDE_MS = 10_000;
  let hideTimer = 0;
  let dockHovered = false;
  const clearHideTimer = () => {
    clearTimeout(hideTimer);
    hideTimer = 0;
  };
  const scheduleHide = () => {
    clearHideTimer();
    if (dockHovered || dialog.open || launch.matches(":focus-visible")) return;
    hideTimer = setTimeout(() => {
      dock.classList.add("collapsed");
    }, IDLE_HIDE_MS);
  };
  const revealDock = (autoHide = true) => {
    dock.classList.remove("collapsed");
    if (autoHide) scheduleHide();
    else clearHideTimer();
  };
  dock.addEventListener("pointerenter", (e) => {
    if (e.buttons !== 0) return;
    dockHovered = true;
    revealDock(false);
  });
  dock.addEventListener("pointerleave", () => {
    dockHovered = false;
    scheduleHide();
  });
  dock.addEventListener("pointerdown", () => {
    if (dock.classList.contains("collapsed")) revealDock(true);
  });
  launch.addEventListener("focus", () => {
    if (launch.matches(":focus-visible")) revealDock(false);
  });
  launch.addEventListener("blur", () => scheduleHide());
  const dialog = document.createElement("dialog");
  dialog.setAttribute("aria-labelledby", "stockTitle");
  const find = (selector) => dialog.querySelector(selector);
  dialog.innerHTML = `<header><div><h2 id="stockTitle">鱼缸设置</h2><small></small></div><button aria-label="关闭面板" class="close"></button></header>
  <div class="workspace"><aside aria-label="设置分类"></aside>
  <div class="pages">
  <div id="tank" class="page"><h3>缸体环境</h3><div class="environments pump" role="group" aria-label="缸体环境"></div><div class="eco-panel" hidden><div class="eco-head">生态区</div><div class="eco-zones" role="group" aria-label="生态区"></div></div><h3>观赏设置</h3><div class="controls"></div><div class="water-kit"><h3>循环泵</h3><div class="pump" role="group" aria-label="循环泵流量"></div><div class="hint">流量会影响水面波纹、枝叶与水草摆动和泵声。</div>
  <div class="gas"><strong>CO₂ 细化器</strong><button class="gas-view">细化器特写</button><button role="switch" aria-label="二氧化碳供气" class="gas-valve"></button></div></div></div>
  <div id="decor" class="page" hidden>
    <div class="decor-head"><h3>装饰</h3><button class="restore">全部恢复</button></div>
    <div class="hint">关闭即可移除，再次开启可放回原处。设置自动保存。</div>
    <h4>造景与设备</h4><div class="decor-grid gear"></div>
    <div class="hint" role="status" id="bed-note"></div>
    <div class="decor-head"><h4>水草</h4><button class="all-plants"></button></div>
    <div class="decor-grid flora"></div>
  </div>
  <div id="wallpaper" class="page" hidden>
    <div class="decor-head"><h3>壁纸</h3><button class="algae-switch" role="switch">降低后景草</button></div>
    <div class="prints"></div>
    <div class="hint" role="status"></div>
  </div>
  <div id="ornaments" class="page" hidden>
    <h3>摆件</h3>
    <div class="hero-card">
      <div class="decor-head"><strong>齐天大圣</strong><button class="algae-switch" role="switch" aria-label="齐天大圣"></button></div>
      <p>在缸底漫步，跃上莲花台打坐，偶尔腾身巡游。</p>
      <button class="fly-once">飞行一次</button>
    </div>
  </div>
  <div id="stock" class="page" hidden>
  <input type="search" placeholder="搜索鱼、虾、螺" aria-label="搜索鱼、虾、螺"><div class="filters"><button aria-pressed="true">全部鱼种</button><button aria-pressed="false">缸内已有</button></div>
  <section></section><p role="status">龙鱼、斑马鱼、天使鱼随机配色，点击鱼图看特写</p></div>
  <div id="meal" class="page" hidden>
  <h3>投喂鱼群</h3>
  <div class="shoal" aria-hidden="true">${["Neon", "Danio", "Neon"].map((id) => `<img alt="" src="${import.meta.env.BASE_URL}fish/${id}.webp">`).join("")}</div>
  <h4>每次投放</h4><div class="portions" role="group" aria-label="投喂量"></div>
  <button class="serve">投放鱼粮</button>
  <div class="hint" role="status">投喂后将回到鱼缸，自动继续播放。</div></div>
  <div id="algae" class="page" hidden>
    <div class="sound-head">
      <h3>缸壁长藻</h3>
      <button role="switch" aria-label="缸壁长藻" aria-describedby="algae-note" class="algae-switch"></button>
    </div>
    <div class="algae-card">
      <div class="algae-level">缸壁藻量 <strong></strong></div>
      <div class="algae-meter" role="meter" aria-label="缸壁藻量" aria-valuemin="0" aria-valuemax="100"><div></div></div>
      <div class="grazing">
        <div class="grazers" aria-hidden="true">
          <img alt="" src="${import.meta.env.BASE_URL}fish/Eater.webp">
          <img alt="" src="${import.meta.env.BASE_URL}fish/WildShrimp.webp">
        </div>
        <div><b>金苔鼠和黑壳虾</b><div class="grazing-state hint"></div></div>
      </div>
    </div>
    <div class="growth-period">
      <label for="period">生长周期</label><strong></strong>
      <input type="range" id="period" min="6" max="168" step="6" aria-describedby="algae-note">
      <div class="period-scale"><span>6 小时</span><span>7 天</span></div>
    </div>
    <div class="hint" id="algae-note">周期按无鱼虾啃食时估算。离线时只长藻，暂停时停止计时。关闭长藻后，鱼虾仍会清理缸壁。</div>
  </div>
  <div id="sound" class="page" hidden>
  <div class="sound-head"><h3>环境音</h3><button class="mute" aria-label="总静音"></button></div>
  <div class="tracks"></div><div class="hint" role="status"></div></div>
  </div></div>`;
  find(".close").append(createElement(X));
  const pages = [
    ["tank", "环境", SlidersHorizontal],
    ["stock", "生物", Fish],
    ["decor", "装饰", Layers],
    ["wallpaper", "壁纸", Wallpaper],
    ["ornaments", "摆件", Crown],
    ["meal", "喂食", Wheat],
    ["algae", "藻类", Sprout],
    ["sound", "声音", AudioLines],
  ];
  const menu = pages.map(([id, title, icon]) => {
    const item = document.createElement("button");
    item.setAttribute("aria-controls", id);
    item.append(createElement(icon), title);
    item.onclick = () => {
      pages.forEach(([key], i) => {
        find("#" + key).hidden = key !== id;
        menu[i].setAttribute("aria-pressed", String(key === id));
      });
      if (id === "meal")
        find("#meal .hint").textContent = "投喂后将回到鱼缸，自动继续播放。";
    };
    find("aside").append(item);
    return item;
  });
  menu[0].onclick();
  const growth = find("#algae .algae-switch");
  const period = find("#period");
  period.value = algae.hours;
  function showPeriod() {
    const h = period.valueAsNumber,
      days = Math.floor(h / 24);
    const text = [days && days + " 天", h % 24 && (h % 24) + " 小时"]
      .filter(Boolean)
      .join(" ");
    find(".growth-period strong").textContent = text;
    period.setAttribute("aria-valuetext", text);
    period.style.setProperty("--level", ((h - 6) / 162) * 100 + "%");
  }
  period.oninput = showPeriod;
  period.onchange = () => algae.setHours(period.valueAsNumber);
  showPeriod();
  function showGrowth() {
    growth.setAttribute("aria-checked", String(algae.enabled));
    growth.textContent = algae.enabled ? "已开启" : "已关闭";
  }
  growth.onclick = () => {
    algae.setEnabled(!algae.enabled);
    showGrowth();
    redraw();
  };
  showGrowth();
  const amountText = find(".algae-level strong");
  const meter = find(".algae-meter");
  const grazing = find(".grazing-state");
  algae.subscribe(({ coverage, cleaners, feeding }) => {
    if (meter.getAttribute("aria-valuenow") !== String(coverage)) {
      meter.setAttribute("aria-valuenow", String(coverage));
      amountText.textContent = coverage + "%";
      meter.style.setProperty("--coverage", coverage + "%");
    }
    const state = !cleaners
      ? "可在「生物」中添加"
      : feeding
        ? `${feeding} / ${cleaners} 只正在啃食`
        : coverage
          ? `${cleaners} 只 · 暂未啃食`
          : `${cleaners} 只 · 缸壁清澈`;
    if (grazing.textContent !== state) grazing.textContent = state;
  });
  const mute = find(".mute");
  const refreshMute = () => {
    mute.replaceChildren(
      createElement(sound.muted ? VolumeX : Volume2),
      sound.muted ? "已静音" : "静音",
    );
    mute.setAttribute("aria-pressed", String(sound.muted));
    find(".tracks").classList.toggle("silent", sound.muted);
  };
  mute.onclick = () => {
    sound.setMuted(!sound.muted);
    refreshMute();
  };
  refreshMute();
  sound.onStatus((msg) => (find("#sound .hint").textContent = msg));
  for (const [id, name, icon, tip] of [
    ["water", "水声", Waves, "水面流动与细小气泡"],
    ["pump", "循环泵", Fan, "跟随流量，停泵时静音"],
    ["glass", "金苔鼠擦玻璃", Fish, "贴壁刮食时响起"],
  ]) {
    const track = document.createElement("label");
    track.innerHTML = `<b>${name}</b><span></span><input type="range" aria-label="${name}音量" min="0" max="100" value="${sound.levels[id]}"><em>${tip}</em>`;
    track.prepend(createElement(icon));
    const range = track.querySelector("input");
    function paint() {
      track.querySelector("span").textContent = range.value + "%";
      range.style.setProperty("--level", range.value + "%");
      range.setAttribute("aria-valuetext", range.value + "%");
    }
    range.oninput = () => {
      sound.set(id, range.valueAsNumber);
      paint();
    };
    paint();
    find(".tracks").append(track);
  }
  let amount = 12;
  const choices = [6, 12, 18].map((count, i) => {
    const b = document.createElement("button");
    b.innerHTML = `${["少量", "适量", "加量"][i]}<span>${count} 粒</span>`;
    b.setAttribute("aria-pressed", String(count === amount));
    b.onclick = () => {
      amount = count;
      for (const btn of choices)
        btn.setAttribute("aria-pressed", String(btn === b));
    };
    find(".portions").append(b);
    return b;
  });
  find("#meal .serve").prepend(createElement(Wheat));
  find("#meal .serve").onclick = () => {
    if (feed(amount)) dialog.close();
    else
      find("#meal .hint").textContent = "鱼粮还在下沉，请稍后再投或减少分量。";
  };
  find(".controls").append(nav);
  const valve = find(".gas-valve");
  function showGas() {
    valve.setAttribute("aria-checked", String(co2.enabled));
    valve.textContent = co2.enabled ? "供气中" : "已关闭";
  }
  showGas();
  valve.onclick = () => {
    co2.set(!co2.enabled);
    showGas();
    redraw();
  };
  find(".gas-view").onclick = () => {
    dialog.close();
    inspectCo2();
  };
  const pumpRow = find(".water-kit .pump");
  const speeds = ["关", "柔和", "标准", "强劲"].map((name, i) => {
    const button = document.createElement("button");
    button.textContent = name;
    button.setAttribute("aria-pressed", String(circulation.setting === i));
    button.onclick = () => {
      circulation.set(i);
      speeds.forEach((b) =>
        b.setAttribute("aria-pressed", String(b === button)),
      );
      redraw();
    };
    pumpRow.append(button);
    return button;
  });

  const statueSwitch = find("#ornaments [role=switch]");
  function showStatue() {
    statueSwitch.setAttribute("aria-checked", String(monkey.enabled));
    statueSwitch.textContent = monkey.enabled ? "已放入" : "放入鱼缸";
  }
  showStatue();
  statueSwitch.onclick = () => {
    monkey.set(!monkey.enabled);
    showStatue();
    refresh();
    redraw();
  };
  find(".fly-once").prepend(createElement(Wind));
  find(".fly-once").onclick = () => {
    monkey.set(true);
    showStatue();
    dialog.close();
    flyOnce();
  };
  const toggles = new Map();
  function paintDecor() {
    for (const [id, button] of toggles) {
      button.setAttribute("aria-checked", String(present(id)));
      button.disabled = id === "moss" && !present("wood");
      if (button.disabled) button.setAttribute("aria-checked", "false");
    }
    const any = Object.keys(plants).some(
      (id) => present(id) && (id !== "moss" || present("wood")),
    );
    find(".all-plants").textContent = any ? "移除全部水草" : "恢复全部水草";
    find("#bed-note").textContent = present("soil")
      ? "移除水草泥后，缸底将露出反光玻璃。"
      : "玻璃底已露出，倒影会随视角变化。";
    speeds.forEach((b) => (b.disabled = !present("pump")));
    valve.disabled = find(".gas-view").disabled = !present("co2");
    if (!present("co2")) {
      valve.textContent = "已移除";
      valve.setAttribute("aria-checked", "false");
    } else showGas();
    find("#tank .hint").textContent = present("pump")
      ? "流量会影响水面波纹、枝叶与水草摆动和泵声。"
      : "循环泵已移除，可在「装饰」中恢复。";
  }
  function applyDecor(ids, on) {
    changeDecor(ids, on);
    paintDecor();
    redraw();
  }
  for (const [group, items] of [
    [".gear", equipment],
    [".flora", plants],
  ]) {
    for (const [id, label] of Object.entries(items)) {
      const btn = document.createElement("button");
      btn.className = "algae-switch";
      btn.setAttribute("role", "switch");
      btn.textContent = label;
      btn.onclick = () => applyDecor([id], !present(id));
      toggles.set(id, btn);
      find(group).append(btn);
    }
  }
  find(".restore").onclick = () => {
    if (changeDecor.active.hidden)
      changeDecor(changeDecor.active.hidden, false);
    applyDecor(
      [...toggles.keys()].filter(
        (id) => !changeDecor.active.hidden?.includes(id),
      ),
      true,
    );
  };
  find(".all-plants").onclick = () =>
    applyDecor(
      Object.keys(plants),
      !Object.keys(plants).some(
        (id) => present(id) && (id !== "moss" || present("wood")),
      ),
    );
  const row = find(".environments");
  const ecoPanel = find(".eco-panel");
  const ecoRow = find(".eco-zones");
  const planted =
    changeDecor.landscapes.find((p) => !p.build) ?? changeDecor.landscapes[0];
  const ecoZones = changeDecor.landscapes.filter((p) => p.build);
  let lastEcoId = changeDecor.active.build
    ? changeDecor.active.id
    : ecoZones[0]?.id;
  function selectEnvironment(id) {
    if (!id || changeDecor.active.id === id) return;
    changeDecor.select(id);
    if (changeDecor.active.build) lastEcoId = changeDecor.active.id;
    syncHabitat();
    update();
    paintEnvironment();
    redraw();
  }
  const plantedBtn = document.createElement("button");
  plantedBtn.dataset.mode = "planted";
  plantedBtn.textContent = "草缸";
  plantedBtn.onclick = () => selectEnvironment(planted.id);
  row.append(plantedBtn);
  const ecoBtn = document.createElement("button");
  ecoBtn.dataset.mode = "eco";
  ecoBtn.textContent = "生态缸";
  ecoBtn.disabled = ecoZones.length === 0;
  ecoBtn.onclick = () => selectEnvironment(lastEcoId ?? ecoZones[0]?.id);
  row.append(ecoBtn);
  for (const place of ecoZones) {
    const button = document.createElement("button");
    button.dataset.id = place.id;
    button.textContent = place.title;
    button.onclick = () => selectEnvironment(place.id);
    ecoRow.append(button);
  }
  function paintEnvironment() {
    const isEco = !!changeDecor.active.build;
    plantedBtn.setAttribute("aria-pressed", String(!isEco));
    ecoBtn.setAttribute("aria-pressed", String(isEco));
    ecoPanel.hidden = !isEco || ecoZones.length === 0;
    for (const b of ecoRow.children)
      b.setAttribute(
        "aria-pressed",
        String(b.dataset.id === changeDecor.active.id),
      );
    paintDecor();
  }
  paintEnvironment();
  document.body.append(dialog);
  nav.addEventListener("click", (e) => {
    if (e.target.closest("button")) dialog.close();
  });

  const list = dialog.querySelector("section"),
    query = dialog.querySelector("input"),
    status = dialog.querySelector("#stock p[role=status]");
  const tabs = [...dialog.querySelectorAll(".filters button")];
  let stocked = false;
  try {
    const saved = readStock()?.counts;
    if (Array.isArray(saved) && [22, 31].includes(saved.length)) {
      while (saved.length < 31) saved.push(0);
      saved.push(2, 1);
    }
    if (Array.isArray(saved) && saved.length === 33)
      saved.push(...initialShrimp);
    if (Array.isArray(saved) && saved.length === 37) saved.push(0);
    if (Array.isArray(saved) && saved.length === 38) saved.push(0);
    if (
      saved?.length === species.length &&
      Array.isArray(saved) &&
      saved.every((n) => Number.isSafeInteger(n) && n >= 0)
    ) {
      school.counts().forEach((n, i) => {
        for (let j = n; j < saved[i]; j++) school.add(i);
        for (let j = n; j > saved[i]; j--) school.remove(i);
      });
    }
  } catch {
    status.textContent = "当前浏览器无法读取上次的鱼群配置";
  }
  try {
    localStorage.setItem(key, JSON.stringify(school.snapshot()));
  } catch {
    status.textContent = "当前配色仅本次有效";
  }
  function update() {
    const counts = school.counts(),
      total = counts.reduce((a, b) => a + b, 0);
    dialog.querySelector("small").textContent =
      `缸内共 ${total} · ${counts.filter(Boolean).length} 种`;
    const focus = document.activeElement;
    for (const row of list.children) {
      const i = +row.dataset.id;
      row.hidden =
        (!counts[i] && stocked) || !species[i][1].includes(query.value.trim());
      row.querySelector("output").textContent = counts[i];
      row.querySelector(".minus").disabled = !counts[i];
    }
    if (focus?.closest("article")?.hidden) tabs[1].focus();
    else if (focus?.disabled)
      focus.closest("article")?.querySelector(".preview")?.focus();
    list.classList.toggle(
      "empty",
      !list.querySelector("article:not([hidden])"),
    );
  }
  function change(i, delta) {
    if (delta > 0) school.add(i);
    else school.remove(i);
    refresh();
    status.textContent =
      (delta > 0 ? "已添加" : "已移除") +
      (["Snail", "Turtle"].includes(species[i][0]) || species[i][4] === "Shrimp"
        ? " 1 只"
        : " 1 条") +
      species[i][1];
    try {
      const stock = school.snapshot();
      if (delta > 0 && species[i][0] === "Arowana")
        status.textContent +=
          " · " + dragonColors[dragonColor(stock.looks[i].at(-1).variant)];
      localStorage.setItem(key, JSON.stringify(stock));
    } catch {
      status.textContent += "，仅本次有效";
    }
    update();
  }
  for (const [index, i] of order.entries()) {
    const [id, name] = species[i];
    const row = document.createElement("article");
    row.dataset.id = i;
    const thumbnail =
      id === "Turtle"
        ? "Turtle-icon.png"
        : id + (id === "Arowana" ? ".png" : ".webp");
    row.innerHTML = `<button class="preview" aria-label="查看${name}特写"><img src="${import.meta.env.BASE_URL}fish/${thumbnail}" alt="">${name}</button><button class="minus" aria-label="移除${name}">−</button><output>${0}</output><button class="plus" aria-label="添加${name}">＋</button>`;
    row.querySelector(".preview").onclick = () => {
      dialog.close();
      selectFish(index);
    };
    row.querySelector(".minus").onclick = () => change(i, -1);
    row.querySelector(".plus").onclick = () => change(i, 1);
    list.append(row);
  }
  tabs.forEach(
    (tab, i) =>
      (tab.onclick = () => {
        stocked = !!i;
        tabs.forEach((btn) =>
          btn.setAttribute("aria-pressed", String(btn === tab)),
        );
        list.scrollTop = 0;
        update();
      }),
  );
  query.oninput = update;
  dialog.querySelector(".close").onclick = () => dialog.close();
  dialog.onclick = (e) => {
    if (e.target === dialog && e.clientX < dialog.getBoundingClientRect().left)
      dialog.close();
  };
  launch.onclick = () => {
    clearHideTimer();
    dock.classList.remove("collapsed");
    menu[0].onclick();
    update();
    dialog.showModal();
    launch.setAttribute("aria-expanded", "true");
    dialog.querySelector(".close").focus();
  };
  dialog.onclose = () => {
    launch.setAttribute("aria-expanded", "false");
    launch.focus({ preventScroll: true });
    dockHovered = dock.matches(":hover");
    revealDock(true);
  };
  scheduleHide();
  return wallpaperPanel(find("#wallpaper"), backWall, redraw);
}
