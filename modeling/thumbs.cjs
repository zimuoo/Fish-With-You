// Bake the UI thumbnails from the same glTF meshes and shaders as the aquarium.
const { chromium } = require("playwright");
const fs = require("node:fs");
(async () => {
  const b = await chromium.launch({
    channel: "chrome",
    args: ["--enable-unsafe-swiftshader"],
  });
  try {
    const p = await b.newPage();
    p.on("console", (m) => {
      if (m.type() === "error") console.error(m.text());
    });
    await p.goto("http://localhost:5173/index.html");
    await p.waitForSelector(".stock");
    const cards = await p.evaluate(async () => {
      const { photoName } = await import("/photo.js");
      const { species } = await import("/catalog.js"),
        { specimen } = await import("/fish.js");
      const mod = await (await fetch("/main.js")).text();
      const load = async (name) =>
        import(
          [...mod.matchAll(/from "([^"]+)"/g)].find((m) =>
            m[1].includes(name),
          )[1]
        );
      const T = await load("three.js"),
        { GLTFLoader } = await load("GLTFLoader");
      const models = await Promise.all(
        [
          "/freshwater.glb",
          "/collection.glb",
          "/photo-fish.glb",
          "/snail.glb",
          "/eater.glb",
          "/shrimp.glb",
        ].map((path) => new GLTFLoader().loadAsync(path)),
      );
      const renderer = new T.WebGLRenderer({ alpha: true, antialias: true });
      renderer.setSize(288, 176);
      const scene = new T.Scene(),
        camera = new T.OrthographicCamera(-1.636, 1.636, 1, -1, 0.01, 12);
      camera.position.z = 6;
      const key = new T.DirectionalLight(0xffffff, 2.3);
      key.position.set(1, 4, 3);
      scene.add(key, new T.HemisphereLight(0xffffff, 0xc2ddea, 1.14));
      return species.map(([name], type) => {
        const fish = specimen(
          models[2].scene.getObjectByName(photoName(type)) ??
            models[3].scene.getObjectByName(name) ??
            models[4].scene.getObjectByName(name) ??
            models[5].scene.getObjectByName(species[type][4] ?? name) ??
            models[
              type < 3 || species[type][4] === "Danio" ? 0 : 1
            ].scene.getObjectByName(species[type][4] ?? name),
          { type, motion: { value: new T.Vector4(0, 0.03, 0, 0) } },
        );
        fish.position.set(0, 0, 0);
        fish.rotation.y = Math.PI;
        const bounds = new T.Box3().setFromObject(fish),
          dim = bounds.getSize(new T.Vector3());
        const k = Math.min(3.11 / dim.x, 1.91 / dim.y);
        fish.scale.setScalar(k);
        fish.position
          .copy(bounds.getCenter(new T.Vector3()))
          .multiplyScalar(-k);
        scene.add(fish);
        renderer.render(scene, camera);
        scene.remove(fish);
        return [
          name,
          renderer.domElement.toDataURL("image/webp", 0.94).split(",")[1],
        ];
      });
    });
    fs.mkdirSync("public/fish", { recursive: true });
    for (const [name, data] of cards)
      fs.writeFileSync(
        "public/fish/" + name + ".webp",
        Buffer.from(data, "base64"),
      );
    console.log(cards.length, "thumbnails");
  } finally {
    await b.close();
  }
})();
