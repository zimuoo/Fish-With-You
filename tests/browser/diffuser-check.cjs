const { chromium } = require("playwright");
const assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({
    channel: "chrome",
    args: ["--enable-unsafe-swiftshader"],
  });
  try {
    const p = await browser.newPage({ viewport: { width: 1360, height: 780 } });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text().slice(0, 500));
    });
    await p.goto("http://localhost:5173");
    const click = (name) =>
      p.getByRole("button", { name, exact: true }).click({ timeout: 10000 });
    const snap = async (name) => {
      await p.waitForTimeout(1150);
      await p.screenshot({ path: "/tmp/co2-" + name + ".jpg", quality: 96 });
      assert.deepEqual(errors, []);
    };
    await p.locator(".stock").waitFor();
    await snap("full");
    await click("鱼缸设置");
    await snap("panel");
    await click("细化器特写");
    await snap("detail");
    await click("鱼缸设置");
    const valve = p.getByRole("switch", { name: "二氧化碳供气" });
    await valve.click();
    await p.reload();
    await click("鱼缸设置");
    assert.equal(await valve.getAttribute("aria-checked"), "false");
    await click("细化器特写");
    await snap("off");
    await click("鱼缸设置");
    await valve.click();
    await click("回正");
    await snap("reset");
    console.log("Diffuser views, switch, persistence and reset passed");
  } finally {
    await browser.close();
  }
})();
