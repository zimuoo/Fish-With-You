const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs");
(async () => {
  const browser = await chromium.launch({
    channel: "chrome",
    args: ["--enable-unsafe-swiftshader"],
  });
  try {
    const p = await browser.newPage({
      viewport: { width: 1080, height: 650 },
      reducedMotion: "no-preference",
    });
    const errors = [];
    p.on("pageerror", (e) => {
      errors.push(e.message);
      console.log(e.message);
    });
    p.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text().slice(0, 300));
    });
    await p.addInitScript(() => {
      window.hours = 0;
      Date.now = () => 1700000000000 + window.hours * 3600000;
    });
    await p.route("**/main.js*", async (route) => {
      const response = await route.fetch();
      const src = (await response.text()).replace(
        "renderer.setAnimationLoop((now) => {",
        `
 let frame=0;
 window.advanceTank=(end)=>{
 while(frame<end){
 const t=++frame/20;
 time.value=t;
 const flow=circulation.tick(t);
 wake.circulate(flow,t);
 animateFish(t);
 co2.tick(t,flow);
 air(t,true,flow);
 }
 updateGlassLight();
 surface.update(time.value,circulation.tick(time.value),1);
 renderer.render(scene,camera);
 return renderer.domElement.toDataURL("image/jpeg",.94);
 };
 renderer.setAnimationLoop((now) => {if(true)return;`,
      );
      await route.fulfill({ response, body: src });
    });
    await p.goto("http://localhost:5173");
    const click = (name) =>
      p.getByRole("button", { name, exact: true }).click({ timeout: 10000 });
    const valve = p.getByRole("switch", { name: "缸壁长藻" });
    await click("鱼缸设置");
    await click("藻类");
    const slider = p.getByRole("slider", { name: "生长周期" });
    assert.equal(await slider.inputValue(), "72");
    await slider.press("End");
    assert.equal(await slider.getAttribute("aria-valuetext"), "7 天");
    await slider.press("Home");
    await valve.click();
    await p.reload();
    await click("鱼缸设置");
    await click("藻类");
    assert.equal(await valve.getAttribute("aria-checked"), "true");
    assert.equal(await slider.inputValue(), "6");
    const snap = async (name, hours, t = 0) => {
      const url = await p.evaluate(
        ([h, t]) => {
          window.hours = h;
          return window.advanceTank(t);
        },
        [hours, t],
      );
      fs.writeFileSync(
        "/tmp/bio-" + name + ".jpg",
        Buffer.from(url.split(",")[1], "base64"),
      );
      console.log(name, await p.locator(".algae-level strong").innerText());
      assert.deepEqual(errors, []);
    };
    await snap("early", 0.05, 1);
    await snap("mid", 3, 9);
    await snap("full", 6, 18);
    await slider.press("End");
    await p.screenshot({ path: "/tmp/bio-panel.jpg" });
    await valve.click();
    await snap("eating", 6, 650);
    await p.setViewportSize({ width: 375, height: 740 });
    await p.screenshot({ path: "/tmp/bio-mobile.jpg" });
  } finally {
    await browser.close();
  }
})();
