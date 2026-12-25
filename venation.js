import * as T from "three";

let texture;
// Bake four independent vein networks once. R = veins, G = pigmentation,
// B = fine surface relief. Linear data, not display colours.
export function venation() {
  if (texture) return texture;
  let seed = 13579;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "black";
  ctx.fillRect(0, 0, 1024, 1024);
  ctx.lineCap = "round";
  function stroke(x, y, cx, cy, ex, ey, width, gain) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(cx, cy, ex, ey);
    ctx.strokeStyle = "rgba(255,0,0," + gain + ")";
    ctx.lineWidth = width;
    ctx.stroke();
  }
  for (let tile = 0; tile < 4; tile++) {
    ctx.save();
    ctx.translate(0, 128 + tile * 256);
    const mid = (x) =>
      2.3 * Math.sin(x * 0.011 + tile) + 1.1 * Math.sin(x * 0.029);
    for (const side of [-1, 1]) {
      for (let x = 37 + random() * 75; x < 950; x += 77 + random() * 84) {
        const y = mid(x),
          length = Math.min(1022 - x, 126 + random() * 129);
        const rise = side * (83 + random() * 39),
          bend = 0.28 + random() * 0.39;
        const point = (t) => [
          x + length * t * (bend + (1 - bend) * t),
          y + rise * t * (1.62 - 0.62 * t),
        ];
        let [ax, ay] = point(0);
        for (let i = 1; i <= 14; i++) {
          const t = i / 14,
            [bx, by] = point(t);
          stroke(
            ax,
            ay,
            (ax + bx) / 2 + random() * 4 - 2,
            (ay + by) / 2 + random() * 3 - 1.5,
            bx,
            by,
            2.9 - 2.1 * t,
            0.72 - 0.42 * t,
          );
          if (i % 2 === 0 && i < 13) {
            const dir = i % 4 ? 1 : -1;
            const ex = bx + dir * (20 + random() * 40),
              ey = by + side * (9 + random() * 26);
            stroke(bx, by, bx + dir * 16, by + side * 5, ex, ey, 1.2, 0.38);
            stroke(
              ex,
              ey,
              ex + dir * 6,
              ey,
              ex + dir * 19,
              ey - side * 6,
              0.85,
              0.25,
            );
          }
          ax = bx;
          ay = by;
        }
      }
    }
    for (let x = 0; x < 1024; x += 8) {
      const w = 1 - x / 1024;
      stroke(
        x,
        mid(x),
        x + 4,
        mid(x + 4),
        x + 8,
        mid(x + 8),
        1.3 + 6 * w,
        0.67 + 0.28 * w,
      );
    }
    ctx.restore();
  }
  const img = ctx.getImageData(0, 0, 1024, 1024);
  const grid = Float32Array.from({ length: 256 * 256 }, random);
  const at = (x, y) => grid[(x & 255) + 256 * (y & 255)];
  const noise = (x, y) => {
    const i = Math.floor(x),
      j = Math.floor(y);
    const a = x - i,
      b = y - j;
    return (
      (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) +
      (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b
    );
  };
  for (let y = 0; y < 1024; y++)
    for (let x = 0; x < 1024; x++) {
      const k = (y * 1024 + x) * 4;
      const grain = random();
      img.data[k + 1] =
        255 *
        (0.42 * noise(x / 83, y / 41) +
          0.28 * noise(x / 26, y / 15) +
          0.18 * noise(x / 8, y / 6) +
          0.12 * grain);
      img.data[k + 2] = 255 * (0.55 * noise(x / 6, y / 4) + 0.45 * grain);
    }
  ctx.putImageData(img, 0, 0);
  texture = new T.CanvasTexture(canvas);
  texture.flipY = false;
  texture.anisotropy = 4;
  return texture;
}
