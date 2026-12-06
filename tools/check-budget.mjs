// The texture budget (Service.qml: fitRender): the render size never asks for
// more than this screen's share, keeps the screen's shape, leaves ordinary
// setups untouched, and pixel art keeps whole art pixels.  node tools/check-budget.mjs
import { readFileSync } from "node:fs";
const src = readFileSync(new URL("../Service.qml", import.meta.url), "utf8");
const m = src.match(/function fitRender\(([^)]*)\) \{([\s\S]*?)\n  \}/);
if (!m) throw new Error("fitRender not found in Service.qml");
const fitRender = new Function(...m[1].split(",").map(s => s.trim()), m[2]);
const per = Number(src.match(/texturesPerScreen: (\d+)/)[1]);
const limit = (mib, screens) => mib * 1048576 / (4 * (per + 1 / 3) * screens);
let fails = 0, n = 0;
const ok = (c, msg) => { n++; if (!c) { fails++; console.log("FAIL", msg); } };
const screens = [[1920, 1080], [2560, 1440], [3440, 1440], [3840, 2160], [5120, 1440], [7680, 4320], [1080, 1920]];
for (const [sw, sh] of screens) for (const count of [1, 2, 3, 4]) for (const mib of [64, 256, 1024, 4096]) {
  const lim = limit(mib, count);
  for (const want of [0, 1920, 6144, 16384]) {
    const [w, h, p] = fitRender(sw, sh, want, 0, lim);
    const tag = `${sw}x${sh} x${count} ${mib}MiB want ${want}`;
    ok(p === 0 && w >= 2 && h >= 2 && Number.isInteger(w) && Number.isInteger(h), tag + " integers");
    ok(w * h <= lim * 1.002 + 4, tag + ` within the limit (${w}x${h} > ${Math.round(lim)})`);
    ok(w <= 16384 && h <= 16384, tag + " within 16384 a side");
    ok(Math.abs(w / h - sw / sh) < 0.01 * sw / sh + 2 / h, tag + " keeps the screen's shape");
    const askedW = want > 0 ? want : sw, askedH = Math.round(askedW * sh / sw);
    if (askedW * askedH <= lim && askedH <= 16384) ok(w === askedW && h === askedH, tag + " untouched when it fits");
    else ok(w < askedW, tag + " reduced when it does not fit");
    ok(per * w * h * 4 * count <= mib * 1048576, tag + " seven textures on every screen fit the budget");
  }
  for (const art of [1, 2, 3, 5, 8]) {
    const [w, h, p] = fitRender(sw, sh, 0, art, lim);
    const tag = `${sw}x${sh} x${count} ${mib}MiB art ${art}`;
    ok(Number.isInteger(p) && p >= art, tag + " whole art pixel, never smaller than asked");
    ok(w === Math.max(2, Math.ceil(sw / p)) && h === Math.max(2, Math.ceil(sh / p)), tag + " covers the screen in art pixels");
    ok(w * h <= lim || p >= art + 63, tag + " within the limit");
    if (Math.ceil(sw / art) * Math.ceil(sh / art) <= lim) ok(p === art, tag + " untouched when it fits");
  }
}
// the cases the defaults must leave exactly as they were
for (const [sw, sh, want] of [[3440, 1440, 0], [3440, 1440, 6144], [3840, 2160, 0], [2560, 1440, 0]]) {
  const [w, h] = fitRender(sw, sh, want, 0, limit(1024, 1));
  ok(w === (want || sw) && h === Math.round((want || sw) * sh / sw), `default budget leaves ${sw}x${sh} want ${want} alone (${w}x${h})`);
}
console.log(`${n - fails}/${n} budget checks passed`);
process.exit(fails ? 1 : 0);
