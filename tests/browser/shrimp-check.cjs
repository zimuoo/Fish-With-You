const { chromium } = require("playwright");
const assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({
    channel: "chrome",
    args: ["--enable-unsafe-swiftshader"],
  });
  try {
    const p = await b.newPage({
      viewport: { width: 1350, height: 850 },
      reducedMotion: "reduce",
    });
    const errors = [];
    p.on("console", (m) => {
      if (m.type() === "error") {
        console.error(m.text().slice(0, 1200));
        errors.push(m.text());
      }
    });
    p.on("pageerror", (e) => {
      console.error(e);
      errors.push(e.message);
    });
    p.setDefaultTimeout(14000);
    await p.goto("http://localhost:5173");
    const snap = async (n) => {
      await p.waitForTimeout(440);
      await p.screenshot({ path: "/tmp/shrimp-" + n + ".jpg", quality: 96 });
    };
    const click = (name) =>
      p.getByRole("button", { name, exact: true }).click();
    await p.locator(".stock").waitFor();
    await snap("tank");
    for (const [name, key] of [
      ["极火虾", "red"],
      ["红琉璃虾", "rili"],
      ["香吉士虾", "orange"],
      ["黑壳虾", "wild"],
    ]) {
      await click("鱼缸设置");
      await p.getByRole("button", { name: "生物", exact: true }).click();
      await click("查看" + name + "特写");
      await snap(key);
    }
    await click("鱼缸设置");
    await click("回正");
    await click("鱼缸设置");
    await p.getByRole("button", { name: "生物", exact: true }).click();
    await p.locator("input[type=search]").fill("虾");
    assert.equal(await p.locator("article:visible").count(), 4);
    await snap("panel");
    await click("添加极火虾");
    await click("移除黑壳虾");
    await p.reload();
    await click("鱼缸设置");
    const counts = await p.locator("article output").allTextContents();
    assert.deepEqual(counts.slice(-4), ["1", "3", "1", "1"]);
    await click("继续");
    await snap("action");
    assert.deepEqual(errors, []);
    console.log(
      "Shrimp portraits, search, addition, removal and reload passed",
    );
  } finally {
    await b.close();
  }
})();
