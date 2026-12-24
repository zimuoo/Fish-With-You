// Render selected instants through the aquarium renderer with a fixed macro camera.
const { chromium } = require("playwright");
const fs = require("node:fs");
(async () => {
  const b = await chromium.launch({
    channel: "chrome",
    args: ["--enable-unsafe-swiftshader"],
  });
  try {
    const p = await b.newPage({
      viewport: { width: 1120, height: 700 },
      reducedMotion: "reduce",
    });
    const errors = [];
    p.on("console", (m) => {
      if (m.type() === "error") {
        console.error(m.text().slice(0, 1300));
        errors.push(m.text());
      }
    });
    p.on("pageerror", (e) => {
      console.error(e);
      errors.push(e.message);
    });
    await p.route("**/main.js*", async (route) => {
      const response = await route.fetch();
      const src = (await response.text()).replace(
        "renderer.setAnimationLoop((now) => {",
        `
window.showPump=(t,control)=>{
time.value=t;
if(!control){
 const flow=circulation.tick(t);
 wake.circulate(flow,t);
 animateFish(t);
 air(t,true,flow);
 surface.update(t,flow,transmission.value);
}
if(t<4){
 camera.position.set(0,1.33,10.47);
 camera.lookAt(0,0,0);
}else{
 camera.position.set(1.55,1.37,6.85);
 camera.lookAt(1.55,.76,0);
}
renderer.render(scene,camera);
return renderer.domElement.toDataURL("image/jpeg",.96);
};
renderer.setAnimationLoop((now) => {`,
      );
      await route.fulfill({ response, body: src });
    });
    await p.goto("http://localhost:5173");
    await p.waitForFunction(() => window.showPump !== undefined, null, {
      timeout: 12000,
    });
    fs.mkdirSync("/tmp/pumpframes", { recursive: true });
    const capture = async (name, ...args) => {
      const data = await p.evaluate((a) => window.showPump(...a), args);
      if (errors.length) throw Error("Render failed");
      fs.writeFileSync(
        "/tmp/pumpframes/" + name + ".jpg",
        Buffer.from(data.split(",")[1], "base64"),
      );
    };
    const click = (name) =>
      p.getByRole("button", { name, exact: true }).click();
    const assert = require("node:assert/strict");
    await click("鱼缸设置");
    for (const level of ["关", "柔和", "强劲"]) {
      await click(level);
      assert.equal(
        await p
          .getByRole("button", { name: level, exact: true })
          .getAttribute("aria-pressed"),
        "true",
      );
    }
    await p.reload();
    await click("鱼缸设置");
    assert.equal(
      await p
        .getByRole("button", { name: "强劲" })
        .getAttribute("aria-pressed"),
      "true",
    );
    await click("标准");
    await p.waitForTimeout(730);
    await p.screenshot({ path: "/tmp/pump-panel.jpg", quality: 95 });
    await click("关闭面板");
    for (let j = 0; j < 192; j++) await capture(j, j / 24, false);
    console.log("Pump settings, persistence and video passed");
  } finally {
    await b.close();
  }
})();
