const { chromium } = require("playwright");
const assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({
    channel: "chrome",
    args: ["--enable-unsafe-swiftshader"],
  });
  try {
    const p = await b.newPage({ viewport: { width: 1200, height: 740 } });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    await p.goto("http://localhost:5173");
    await p.waitForTimeout(3600);
    assert.deepEqual(errors, []);
    const snap = async (name) =>
      p.screenshot({ path: "/tmp/tank-" + name + ".jpg" });
    await snap("day");
    const click = async (name) => {
      await p.locator(".stock").click();
      await p
        .locator("nav")
        .getByRole("button", { name })
        .click({ timeout: 6000 });
    };
    await click("暂停");
    for (const [name, file] of [
      ["单鱼特写", "neon"],
      ["红绿灯鱼", "danio"],
      ["斑马鱼", "angel"],
    ]) {
      await click(name);
      await p.waitForTimeout(550);
      await snap(file);
    }
    for (const [name, file] of [
      ["红衣天使", "red"],
      ["蓝斑马鱼", "blue"],
    ]) {
      await p.locator(".stock").click();
      await p.getByRole("button", { name: "生物", exact: true }).click();
      await p.getByRole("button", { name: "查看" + name + "特写" }).click();
      await p.waitForTimeout(400);
      await snap(file);
    }
    await click("回正");
    await p.mouse.move(600, 370);
    await p.mouse.wheel(0, -690);
    await p.waitForTimeout(600);
    await snap("macro");
    await click("全缸");
    await p.waitForTimeout(600);
    await snap("wide");
    await p.mouse.move(560, 350);
    await p.mouse.down();
    await p.mouse.move(690, 340, { steps: 6 });
    await p.mouse.up();
    await p.waitForTimeout(400);
    await snap("angle");
    await click("灯光 · 日间");
    await click("近景");
    await p.waitForTimeout(600);
    await snap("night");
    await click("继续");
    assert.deepEqual(errors, []);
    console.log("Day, pause, overview, night, close-up and resume passed");
  } finally {
    await b.close();
  }
})();
