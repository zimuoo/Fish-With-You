const { chromium } = require("playwright");
const assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({
    channel: "chrome",
    args: ["--enable-unsafe-swiftshader"],
  });
  try {
    const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
    const errors = [];
    p.on("pageerror", (e) => {
      console.error(e);
      errors.push(e.message);
    });
    p.on("console", (m) => {
      if (m.type() === "error") {
        console.error(m.text());
        errors.push(m.text());
      }
    });
    p.setDefaultTimeout(10000);
    const snap = (name) =>
      p.screenshot({ path: "/tmp/" + name + ".jpg", quality: 95 });
    const click = (name) =>
      p.getByRole("button", { name, exact: true }).click();
    await p.goto("http://localhost:5173");
    await p.locator(".stock").waitFor({ state: "attached" });
    await p.waitForTimeout(3800);
    await snap("clear");
    await click("鱼缸设置");
    await click("暂停");
    await click("鱼缸设置");
    await p.getByRole("button", { name: "生物", exact: true }).click();
    await p.waitForTimeout(800);
    await snap("panel");
    const rows = p.locator("article");
    assert.equal(await rows.count(), 37);
    for (let j = 3; j < 31; j++) {
      const row = rows.nth(j);
      await row.locator(".plus").click();
      assert.equal(await row.locator("output").innerText(), "1");
    }
    await click("关闭面板");
    await p.waitForTimeout(700);
    await snap("school");
    const getLooks = () =>
      p.evaluate(
        () => JSON.parse(localStorage.getItem("aquarium.stock.1")).looks,
      );
    const looks = await getLooks();
    assert.equal(new Set(looks[1].map((f) => f.appearance)).size, 4);
    await p.reload();
    await click("鱼缸设置");
    await p.getByRole("button", { name: "生物", exact: true }).click();
    assert.match(await p.locator("dialog small").innerText(), /缸内共 56 /);
    assert.deepEqual(await getLooks(), looks);
    await click("缸内已有");
    await p.locator("input[type=search]").fill("泰国");
    await click("移除泰国斗鱼");
    assert.equal(await p.locator("article:visible").count(), 0);
    await click("全部鱼种");
    await click("查看泰国斗鱼特写");
    await p.waitForTimeout(700);
    await snap("betta");
    await p.setViewportSize({ width: 390, height: 844 });
    await click("鱼缸设置");
    await p.getByRole("button", { name: "生物", exact: true }).click();
    await p.waitForTimeout(700);
    await snap("mobile");
    await p.keyboard.press("Escape");
    assert.equal(await p.locator("dialog").isVisible(), false);
    assert.deepEqual(errors, []);
    console.log(
      "All species, persistence, filters, removal, preview and mobile passed",
    );
  } finally {
    await b.close();
  }
})();
