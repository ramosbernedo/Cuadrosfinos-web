/* Genera la vista previa de cada mapa listo (mapas/indice.json) con el mismo
   diseño «Tu ciudad» de personaliza.js, para las páginas /mapa/<lugar>/.
   No necesita servidor:  node tools/mapas-previa.js
   Crea img/mapas/<slug>.webp (480 × 624) y luego: python3 tools/build.py */
const { chromium } = require("playwright");
const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const ROOT = path.join(__dirname, "..");
const OUT = path.join(ROOT, "img", "mapas");
const W = 480, H = 624;

// personaliza.js en un contexto aislado; fetch lee los mapas del disco
const local = u => { const f = path.join(ROOT, decodeURIComponent(u.split("?")[0])); return { ok: fs.existsSync(f), json: async () => JSON.parse(fs.readFileSync(f, "utf8")) }; };
const ctx = { window: {}, fetch: async u => { if (!u.startsWith("/mapas/")) throw new Error("sin red"); return local(u); }, AbortController, setTimeout, clearTimeout };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT, "personaliza.js"), "utf8"), ctx);
const CF = ctx.window.CFPersonal;

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const indice = JSON.parse(fs.readFileSync(path.join(ROOT, "mapas", "indice.json"), "utf8"));
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  const pngs = [];
  for (const m of indice) {
    await CF.cargar("tu-ciudad", [m.n]);
    const svg = CF.svg("tu-ciudad", [m.n]);
    if (!/OpenStreetMap/.test(svg)) { console.log("sin mapa", m.s); continue; }
    await p.setContent(`<style>html,body{margin:0;background:#0b0b0b}svg{display:block;width:${W}px;height:${H}px}</style>${svg}`);
    const png = path.join(OUT, m.s + ".png");
    await p.screenshot({ path: png, clip: { x: 0, y: 0, width: W, height: H } });
    pngs.push(png);
  }
  await b.close();
  execFileSync("python3", ["-c", `import sys,os
from PIL import Image
for f in sys.argv[1:]:
    Image.open(f).convert("RGB").save(f[:-4] + ".webp", "WEBP", quality=82, method=6); os.remove(f)`, ...pngs]);
  console.log("listo:", pngs.length, "mapas");
})();
