const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({
    channel: "chrome",
    args: ["--enable-unsafe-swiftshader"],
  });
  try {
    const p = await b.newPage({
      viewport: { width: 1380, height: 860 },
      reducedMotion: "reduce",
    });
    const errors = [];
    p.on("pageerror", (e) => {
      console.error(e);
      errors.push(e.message);
    });
    p.on("console", (e) => {
      if (e.type() === "error") {
        console.error(e.text().slice(0, 900));
        errors.push(e.text());
      }
    });
    await p.goto("http://localhost:5173");
    const click = (name) =>
      p.getByRole("button", { name, exact: true }).click({ timeout: 12000 });
    const snap = async (name) => {
      await p.waitForTimeout(650);
      await p.screenshot({ path: "/tmp/g-" + name + ".jpg", quality: 95 });
    };
    await p.locator(".stock").waitFor({ timeout: 12000 });
    await snap("front");
    for (const [name, file] of [
      ["苹果螺", "snail"],
      ["金苔鼠", "eater"],
    ]) {
      await click("鱼缸设置");
      await p.getByRole("button", { name: "生物", exact: true }).click();
      await click("查看" + name + "特写");
      await snap(file);
    }
    await click("鱼缸设置");
    await click("回正");
    await p.mouse.move(680, 435);
    await p.mouse.down();
    await p.mouse.move(798, 447);
    await p.mouse.up();
    await snap("side");
    await click("鱼缸设置");
    await p.getByRole("button", { name: "生物", exact: true }).click();
    for (const [name, n] of [
      ["苹果螺", 2],
      ["金苔鼠", 1],
    ]) {
      const row = p.locator("article").filter({ hasText: name });
      assert.equal(await row.locator("output").innerText(), String(n));
      await click("添加" + name);
      assert.equal(await row.locator("output").innerText(), String(n + 1));
      await click("移除" + name);
    }
    await click("环境");
    await click("继续");
    await snap("live");
    const old = [2, 5, 9, ...Array(28).fill(0)];
    await p.evaluate(
      (counts) =>
        localStorage.setItem("aquarium.stock.1", JSON.stringify({ counts })),
      old,
    );
    await p.reload();
    await p.locator(".stock").waitFor({ timeout: 12000 });
    assert.deepEqual(
      await p.evaluate(
        () => JSON.parse(localStorage.getItem("aquarium.stock.1")).counts,
      ),
      [...old, 2, 1, 2, 2, 1, 1],
    );
    assert.deepEqual(errors, []);
    console.log("grazer views, add/remove and resume passed");
  } finally {
    await b.close();
  }
})();
