// /cuadro/<slug>/ — páginas de cuadros creados o cambiados en el panel (ficha en lienzo: tools/ficha.html + pdp.js).
// Si el cuadro no tiene cambios, se sirve la página estática tal cual.
import { SLUG_RE, catalogoBase } from "../_lib/productos.js";

const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
class Attr { constructor(attr, val) { this.attr = attr; this.val = val; } element(e) { e.setAttribute(this.attr, this.val); } }
class Texto { constructor(t) { this.t = t; } element(e) { e.setInnerContent(this.t); } }
class Quitar { element(e) { e.remove(); } }

export async function onRequestGet(ctx) {
  const { request, env, params } = ctx;
  const slug = (params.ruta || [])[0];
  if (!env.DB || !slug || !SLUG_RE.test(slug)) return ctx.next();
  let row;
  try { row = await env.DB.prepare("SELECT datos, estado, base FROM productos WHERE slug = ?1 AND estado IN ('publicado','oculto')").bind(slug).first(); } catch { return ctx.next(); }
  if (!row) return ctx.next();
  const url = new URL(request.url);
  if (!url.pathname.endsWith("/")) return Response.redirect(url.origin + `/cuadro/${slug}/`, 301);
  if (row.estado === "oculto") {
    const nf = await env.ASSETS.fetch(new URL("/404.html", url));
    return new Response(nf.body, { status: 404, headers: { "content-type": "text/html; charset=utf-8" } });
  }
  const cat = await catalogoBase(env, request);
  const base = cat.productos.find(x => x.s === slug) || {};
  const x = { ...base, ...JSON.parse(row.datos), s: slug };
  const col = cat.colecciones.find(c => c.id === x.c) || cat.colecciones[0];
  const P = cat.config.precio, sitio = cat.config.sitio.replace(/\/$/, "");
  const piezas = x.o === "triptico" ? 3 : x.o === "diptico" ? 2 : 1;
  // Medidas y precios en lienzo: misma regla que tools/build.py (config.lienzo)
  const LZ = cat.config.lienzo || { tamanos: [], personalizar: 0 };
  const hz = x.o === "horizontal" || x.o === "panoramico", k = piezas === 3 ? "triptico" : piezas === 2 ? "diptico" : "precio", extra = x.p ? (LZ.personalizar || 0) : 0;
  const tamanos = LZ.tamanos.map(z => { const ancho = hz ? z.largo : z.corto, alto = hz ? z.corto : z.largo, precio = Math.round((z[k] + extra) * 100) / 100;
    return { id: `${ancho}x${alto}`, nombre: z.nombre, ancho, alto, precio, antes: k === "precio" ? z.antes + extra * 2 : Math.round(precio * 2), popular: !!z.popular }; });
  const t0 = tamanos.find(t => t.popular) || tamanos[0];
  const soles = n => `S/ ${Number.isInteger(n) ? n : n.toFixed(2)}`, med = t => `${t.ancho} x ${t.alto} cm`;
  const nombre = `${piezas === 3 ? "TRÍPTICO" : piezas === 2 ? "DÍPTICO" : "CUADRO"} ${String(x.n).replace(/^(tríptico|díptico)\s+/i, "").toUpperCase()} EN LIENZO`;
  const desde = tamanos.length ? soles(tamanos[0].precio) : "";
  const desc = x.d || `${x.f || ""} De la colección ${col.nombre}. Impreso en lienzo canvas de algodón y montado en bastidor de madera.`.trim();
  const titulo = `${piezas > 1 ? "" : "Cuadro "}${x.n} en lienzo – ${cat.config.marca}`;
  const meta = `${x.n}: ${x.f ? x.f + " " : ""}En lienzo desde ${desde}, medidas ${tamanos.map(med).join(", ")} (ancho x alto). Envío gratis a todo el Perú y en Lima pagas al recibir.`.slice(0, 165);
  const canon = `${sitio}/cuadro/${slug}/`;
  const v = x.m ? `?v=${encodeURIComponent(x.m)}` : "";
  const nuevo = !row.base || !cat.productos.some(y => y.s === slug);
  const og = x.m ? `${sitio}/media/${slug}/og.jpg${v}` : `${sitio}/img/og/${slug}.jpg`;
  const obra = x.m ? `/media/${slug}/obra.webp${v}` : `/img/cuadros/${slug}.webp`;
  const pdp = { slug, nombre, titulo: x.n, frase: x.f || "", corto: nombre.replace(" EN LIENZO", ""), obra, thumb: x.m ? obra : `/img/cuadros/t/${slug}.webp`,
    detalle: "40% 30%", o: x.o, c: x.c, u: x.u || "", a: x.a || [], tamanos, stock: LZ.stock || "", oferta: LZ.oferta || [], img: {}, fotos: [] };
  if (piezas > 1 && !x.m) pdp.obras = Array.from({ length: piezas }, (_, i) => `/img/cuadros/${slug}-${i + 1}.webp`);
  if (x.p && x.k) pdp.campos = x.k;
  const ld = [{ "@context": "https://schema.org", "@type": "Product", name: `${x.n} en lienzo`, description: `${x.f || ""} ${desc}`.trim(), sku: slug, url: canon, image: [sitio + obra, og],
      category: `Cuadros decorativos > ${col.nombre}`, brand: { "@type": "Brand", name: cat.config.marca }, material: "Lienzo canvas de algodón con bastidor de madera", size: tamanos.map(med).join(", "),
      offers: tamanos.map(t => ({ "@type": "Offer", name: med(t), sku: `${slug}-${t.id}`, url: canon, priceCurrency: "PEN", price: String(t.precio), availability: "https://schema.org/InStock", itemCondition: "https://schema.org/NewCondition" })) },
    { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: "Inicio", item: sitio + "/" }, { "@type": "ListItem", position: 2, name: col.nombre, item: `${sitio}/${col.url}/` },
      { "@type": "ListItem", position: 3, name: x.n, item: canon }] }];
  const json = o => JSON.stringify(o).replace(/</g, "\\u003c");

  const origen = await env.ASSETS.fetch(new URL(nuevo ? "/cuadro/_plantilla/" : `/cuadro/${slug}/`, url));
  const rw = new HTMLRewriter()
    .on("title", new Texto(titulo))
    .on('meta[name="description"]', new Attr("content", meta))
    .on('meta[name="robots"]', new Attr("content", "index,follow,max-image-preview:large"))
    .on('link[rel="canonical"]', new Attr("href", canon))
    .on('link[rel="alternate"]', new Attr("href", canon))
    .on('meta[property="og:title"]', new Attr("content", nombre))
    .on('meta[property="og:description"]', new Attr("content", meta))
    .on('meta[property="og:url"]', new Attr("content", canon))
    .on('meta[property="og:image"]', new Attr("content", og))
    .on('script[type="application/ld+json"]', new Quitar())
    .on('link[rel="preload"][as="image"]', new Attr("href", obra))
    .on("head", { element(e) { e.append(ld.map(o => `<script type="application/ld+json">${json(o)}</script>`).join(""), { html: true }); } })
    .on("body", new Attr("data-slug", slug))
    .on("#title", new Texto(x.n))
    .on("#frase", new Texto(x.f || ""))
    .on(".proof", new Texto(`Colección ${col.nombre} · Lienzo`))
    .on(".cap", new Texto(desc))
    .on("#pdpData", { element(e) { e.setInnerContent(`window.PDP=${json(pdp)};`, { html: true }); } });
  if (t0) rw.on("#pNow", new Texto(soles(t0.precio))).on("#pWas", new Texto(soles(t0.antes)))
    .on("#cpbPrice", new Texto("· " + soles(t0.precio))).on("#stPrice", new Texto("· " + soles(t0.precio)));
  // La primera foto de la plantilla es la de otro cuadro: pdp.js la dibuja con la obra de este
  if (nuevo) rw.on("#track", new Texto(""));
  const res = rw.transform(origen);
  return new Response(res.body, { status: 200, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=60" } });
}
