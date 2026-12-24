const { chromium } = require("playwright");
const assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({
    channel: "chrome",
    args: ["--enable-unsafe-swiftshader"],
  });
  try {
    const p = await browser.newPage({ viewport: { width: 1120, height: 720 } });
    p.setDefaultTimeout(14000);
    const errors = [];
    p.on("pageerror", (e) => {
      console.error(e.message);
      errors.push(e.message);
    });
    await p.addInitScript(() => {
      window.gains = [];
      window.sources = [];
      for (const [name, list] of [
        ["createGain", gains],
        ["createBufferSource", sources],
      ]) {
        const original = AudioContext.prototype[name];
        AudioContext.prototype[name] = function () {
          const n = original.call(this);
          list.push(n);
          return n;
        };
      }
    });
    await p.goto("http://localhost:5173");
    const click = (name) =>
      p.getByRole("button", { name, exact: true }).click();
    const snap = async (name) => {
      await p.waitForTimeout(680);
      await p.screenshot({ path: "/tmp/" + name + ".jpg", quality: 94 });
    };
    await click("鱼缸设置");
    await snap("tank-settings");
    await click("声音");
    await snap("sound-settings");
    await p.waitForFunction(
      () =>
        sources.length > 3 &&
        sources[3].buffer === sources[2].buffer &&
        !sources[3].loop &&
        sources.every((n) => n.buffer && n.context.state === "running"),
    );
    await p.getByRole("slider", { name: "水声音量" }).press("End");
    await p.waitForFunction(
      () =>
        gains[1].gain.value > 0.97 &&
        gains[2].gain.value > 0 &&
        gains[3].gain.value > 0,
    );
    const glass = p.getByRole("slider", { name: "金苔鼠擦玻璃音量" });
    await glass.press("Home");
    await p.waitForFunction(() => gains[3].gain.value < 0.005);
    const before = await p.evaluate(() => sources.length);
    await glass.press("End");
    await p.waitForFunction(
      (n) => sources.length > n && gains[3].gain.value > 0.97,
      before,
    );
    assert(
      await p.evaluate(
        () => Math.abs(sources[2].buffer.duration - 1.44) < 0.02,
      ),
    );
    await click("总静音");
    await p.waitForFunction(() => gains[0].gain.value < 0.01);
    await click("总静音");
    await click("环境");
    await click("关");
    await p.waitForFunction(() => gains[2].gain.value < 0.005);
    await click("标准");
    await click("暂停");
    await p.waitForFunction(() => gains[0].gain.value < 0.01);
    await click("鱼缸设置");
    await click("喂食");
    await snap("feed-settings");
    await click("投放鱼粮");
    await p.waitForFunction(() => gains[0].gain.value > 0.5);
    await snap("feed-active");
    await p.reload();
    await click("鱼缸设置");
    await click("声音");
    assert.equal(
      await p.getByRole("slider", { name: "水声音量" }).inputValue(),
      "100",
    );
    await p.setViewportSize({ width: 375, height: 800 });
    await snap("mobile-sound");
    for (const page of ["生物", "喂食", "声音", "环境"]) {
      await click(page);
      assert(
        await p
          .locator(".page:visible")
          .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
      );
      if (page === "生物") await snap("mobile-stock");
    }
    assert.deepEqual(errors, []);
    console.log("Audio and feeding UI passed");
  } finally {
    await browser.close();
  }
})();
