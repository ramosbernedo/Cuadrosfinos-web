"""Páginas legales: política de privacidad y Libro de Reclamaciones virtual.

El texto describe lo que el sitio guarda de verdad (ver functions/api/pedido.js y ev.js).
Si cambia lo que se guarda, actualiza este texto y ACTUALIZADO.
"""
import datetime

B = None
ACTUALIZADO = "13 de diciembre de 2026"


def e(s): return B.e(s)


def correo(): return B.C.get("correo", "")


def pagina(path, title, desc, body, robots="index,follow"):
    nombre = title.split(" · ")[0]
    ld = [B.crumbs_ld([("Inicio", "/"), (nombre, path)]),
          {"@context": "https://schema.org", "@type": "WebPage", "name": nombre, "url": B.h(path), "description": desc, "inLanguage": "es-PE",
           "isPartOf": {"@id": B.h("/#web")}, "publisher": {"@id": B.h("/#tienda")}}]
    B.write(path + "index.html", B.head(title, desc, path, ld=ld, robots=robots) + B.header({"tipo": "legal"}) + body + B.footer() + B.overlays())
    return path


def privacidad():
    path = "/privacidad/"
    crumbs = [("Inicio", "/"), ("Política de privacidad", path)]
    m = correo(); marca = B.C["marca"]
    secs = [
        ("Quién es responsable", f"{marca} es una tienda de cuadros en lienzo, hechos a pedido en Lima, Perú. Somos responsables de los datos que nos das a través de esta web y de WhatsApp. Para cualquier tema de privacidad escríbenos a <a class=\"u\" href=\"mailto:{m}\">{m}</a>."),
        ("Qué datos guardamos", "<b>Cuando haces un pedido.</b> Al tocar «Enviar pedido por WhatsApp» guardamos los cuadros que elegiste, el precio, los datos de personalización que escribiste (por ejemplo, un apellido o una fecha), el distrito o ciudad de entrega, la forma de pago y si es para regalo, si los llenaste. Después, por WhatsApp, te pedimos tu nombre, teléfono y dirección para enviarte el pedido.</p>"
         "<p><b>Cuando navegas.</b> Medimos de forma propia qué páginas y cuadros se ven, qué se busca y qué se agrega a la selección, para saber qué funciona. <b>No usamos cookies para esto ni guardamos tu dirección IP.</b> Registramos el tipo de dispositivo (celular o computadora), la ciudad aproximada, de qué campaña o sitio llegaste y un identificador al azar que dura mientras tengas la pestaña abierta.</p>"
         "<p><b>En tu propio navegador.</b> Tu selección, los cuadros que viste y los datos de entrega se guardan solo en tu equipo para que no los pierdas. No nos llegan salvo cuando envías el pedido.</p>"
         "<p><b>Si presentas un reclamo.</b> Los datos que escribas en el Libro de Reclamaciones, para poder responderte."),
        ("Para qué los usamos", "Para preparar, cobrar y enviar tu pedido; para responder tus consultas, reclamos y garantías; y para mejorar la tienda con estadísticas de conjunto. <b>No vendemos ni alquilamos tus datos</b> y no te enviaremos publicidad sin tu permiso."),
        ("Con quién los compartimos", "Solo con quienes necesitamos para atenderte: Cloudflare (aloja esta web y nuestra base de datos), WhatsApp de Meta (donde conversamos contigo), la agencia de transporte que lleva tu pedido y el medio de pago que elijas (Yape, Plin, banco o tarjeta). Algunos de estos servicios guardan la información fuera del Perú."),
        ("Cookies", "Usamos cookies de Google Analytics y del píxel de Meta (Facebook e Instagram) para medir qué visitas llegan desde nuestros anuncios, qué cuadros interesan y si terminan en un pedido, y para mostrarte nuestras ofertas en esas redes. Se activan al entrar y te lo avisamos con un cartel en la parte de abajo de la página. <b>Puedes desactivarlas cuando quieras</b>: toca «No acepto» en ese cartel o el botón de aquí abajo; dejamos de usarlas en ese navegador y no se vuelven a cargar.</p>"
         "<p>Estado en este navegador: <b data-cookies-estado>Activadas</b>. <button type=\"button\" class=\"btn btn--sm btn--line\" data-cookies=\"no\">Desactivar cookies</button>"),
        ("Cuánto tiempo los guardamos", "Los datos de tus pedidos, mientras sean necesarios para entregarlos, atender la garantía y cumplir obligaciones contables y legales. Las estadísticas de navegación se usan de forma agrupada."),
        ("Tus derechos", f"Puedes pedirnos en cualquier momento ver, corregir o eliminar tus datos, u oponerte a que los usemos (derechos ARCO de la Ley N.° 29733 de Protección de Datos Personales). Escríbenos a <a class=\"u\" href=\"mailto:{m}\">{m}</a> y te respondemos en los plazos de la ley. Si no quedas conforme, puedes acudir a la Autoridad Nacional de Protección de Datos Personales del Ministerio de Justicia y Derechos Humanos."),
        ("Menores de edad", "La tienda está pensada para mayores de edad. Si eres menor, pide a tu padre, madre o apoderado que haga el pedido."),
        ("Cambios", f"Si cambiamos esta política, publicaremos aquí la nueva versión. Última actualización: {ACTUALIZADO}."),
    ]
    ids = {"Cookies": ' id="cookies"'}
    txt = "".join(f'<h2{ids.get(t, "")}>{e(t)}</h2><p>{p}</p>' for t, p in secs)
    body = f'''
  <main id="main">
    {B.crumbs_html(crumbs)}
    <article class="sec guia legal"><div class="wrap guia__in">
      <p class="kicker">Legal</p>
      <h1>Política de privacidad</h1>
      <p class="guia__resumen">En corto: usamos tus datos solo para hacerte llegar tus cuadros y mejorar la tienda. Usamos cookies de Google y Meta para medir nuestros anuncios (puedes desactivarlas), no guardamos tu IP y no vendemos tus datos.</p>
      <div class="guia__txt">{txt}</div>
    </div></article>
  </main>'''
    return pagina(path, f"Política de privacidad · {marca}", f"Qué datos guarda {marca}, para qué los usa y cómo pedir que los corrijas o elimines.", body)


LIBRO_JS = r"""
<script>
(() => {
  const f = document.getElementById("lrForm"), out = document.getElementById("lrOut"), MAIL = f.dataset.mail;
  const hoy = new Date(), dd = hoy.toLocaleDateString("es-PE", { day: "2-digit", month: "2-digit", year: "numeric" });
  document.getElementById("lrFecha").textContent = dd;
  const menor = document.getElementById("lrMenor"), tutor = document.getElementById("lrTutor");
  menor.addEventListener("change", () => { tutor.hidden = !menor.checked; tutor.querySelectorAll("input").forEach(i => i.required = menor.checked); });
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  f.addEventListener("submit", ev => {
    ev.preventDefault();
    if (!f.reportValidity()) return;
    const v = Object.fromEntries(new FormData(f));
    const A = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"; let r = ""; for (let i = 0; i < 4; i++) r += A[Math.floor(Math.random() * A.length)];
    const cod = "LR-" + hoy.toISOString().slice(0, 10).replace(/-/g, "") + "-" + r;
    const filas = [
      ["Hoja N.°", cod], ["Fecha", dd], ["Proveedor", f.dataset.marca + " · " + MAIL],
      ["— 1. Consumidor", ""], ["Nombre", v.nombre], ["Documento", v.doc_tipo + " " + v.doc], ["Domicilio", v.domicilio], ["Teléfono", v.telefono], ["Correo", v.correo],
      ...(menor.checked ? [["Padre, madre o apoderado", v.tutor_nombre + " · " + v.tutor_doc]] : []),
      ["— 2. Bien contratado", ""], ["Tipo", v.bien], ["N.° de pedido", v.pedido || "—"], ["Monto reclamado", v.monto ? "S/ " + v.monto : "—"], ["Descripción", v.descripcion],
      ["— 3. Detalle", ""], ["Tipo", v.tipo === "queja" ? "Queja" : "Reclamo"], ["Detalle", v.detalle], ["Pedido del consumidor", v.solicitud],
    ];
    const texto = "LIBRO DE RECLAMACIONES — " + f.dataset.marca + "\n\n" + filas.map(([k, x]) => x === "" ? "\n" + k.replace("— ", "") : k + ": " + x).join("\n") +
      "\n\nEl proveedor debe responder en un plazo no mayor a 15 días hábiles.";
    const mailto = "mailto:" + MAIL + "?subject=" + encodeURIComponent("Libro de Reclamaciones " + cod + " (" + (v.tipo === "queja" ? "Queja" : "Reclamo") + ")") + "&body=" + encodeURIComponent(texto);
    out.innerHTML = '<div class="lr__ok"><p class="kicker">Hoja ' + esc(cod) + '</p><h2>Último paso: envíanos tu ' + (v.tipo === "queja" ? "queja" : "reclamo") + '</h2>' +
      '<p>Toca «Enviar por correo»: se abre tu correo con todo llenado hacia <b>' + esc(MAIL) + '</b>. Solo dale enviar. Te queda una copia en tus enviados y puedes guardar esta hoja.</p>' +
      '<div class="lr__acts"><a class="btn btn--light" id="lrMail" href="' + mailto + '">Enviar por correo</a><button class="btn btn--line" type="button" id="lrPrint">Guardar o imprimir</button><button class="btn btn--line" type="button" id="lrCopy">Copiar texto</button></div>' +
      '<dl class="lr__hoja">' + filas.map(([k, x]) => x === "" ? '<dt class="lr__sec">' + esc(k.replace("— ", "")) + '</dt>' : '<dt>' + esc(k) + '</dt><dd>' + esc(x) + '</dd>').join("") + '</dl>' +
      '<p class="muted small">Si no se abre tu correo, copia el texto y envíalo a ' + esc(MAIL) + '.</p></div>';
    f.hidden = true; out.hidden = false; out.scrollIntoView({ behavior: "smooth", block: "start" });
    document.getElementById("lrPrint").onclick = () => print();
    document.getElementById("lrCopy").onclick = e => { navigator.clipboard && navigator.clipboard.writeText(texto).then(() => { e.target.textContent = "Copiado"; }); };
    try { window.CFTrack && CFTrack.track("libro_reclamaciones", { tipo: v.tipo }); } catch {}
  });
})();
</script>"""


def libro():
    path = "/libro-de-reclamaciones/"
    crumbs = [("Inicio", "/"), ("Libro de Reclamaciones", path)]
    m = correo(); marca = B.C["marca"]
    campo = lambda n, lbl, t="text", req=True, extra="": f'<label class="field"><span>{lbl}{"" if req else " (opcional)"}</span><input name="{n}" type="{t}"{" required" if req else ""} {extra}></label>'
    body = f'''
  <main id="main">
    {B.crumbs_html(crumbs)}
    <section class="sec guia legal lr"><div class="wrap guia__in">
      <p class="kicker">Legal</p>
      <h1>Libro de Reclamaciones</h1>
      <p class="guia__resumen">Conforme al Código de Protección y Defensa del Consumidor (Ley N.° 29571), {marca} pone a tu disposición este Libro de Reclamaciones virtual. Te respondemos en un plazo no mayor a <b>15 días hábiles</b>.</p>
      <dl class="lr__prov"><dt>Proveedor</dt><dd>{e(marca)}</dd><dt>Correo</dt><dd><a class="u" href="mailto:{m}">{m}</a></dd><dt>Ubicación</dt><dd>Lima, Perú</dd><dt>Fecha</dt><dd id="lrFecha"></dd></dl>
      <form class="lr__form" id="lrForm" data-mail="{m}" data-marca="{e(marca)}" novalidate>
        <fieldset><legend>1. Tus datos</legend>
          {campo("nombre", "Nombre y apellidos", extra='autocomplete="name"')}
          <div class="lr__2"><label class="field"><span>Documento</span><select name="doc_tipo"><option>DNI</option><option>Carné de extranjería</option><option>Pasaporte</option></select></label>{campo("doc", "Número de documento", extra='inputmode="numeric"')}</div>
          {campo("domicilio", "Domicilio", extra='autocomplete="street-address"')}
          <div class="lr__2">{campo("telefono", "Teléfono", "tel", extra='autocomplete="tel"')}{campo("correo", "Correo", "email", extra='autocomplete="email"')}</div>
          <label class="check"><input type="checkbox" id="lrMenor"> <span>Soy menor de edad</span></label>
          <div id="lrTutor" hidden><div class="lr__2">{campo("tutor_nombre", "Nombre del padre, madre o apoderado", req=False)}{campo("tutor_doc", "Su documento", req=False)}</div></div>
        </fieldset>
        <fieldset><legend>2. Qué compraste</legend>
          <div class="lr__2"><label class="field"><span>Tipo</span><select name="bien"><option>Producto</option><option>Servicio</option></select></label>{campo("pedido", "N.° de pedido (ej. CF-AB12)", req=False)}</div>
          <div class="lr__2">{campo("monto", "Monto reclamado en S/", "number", req=False, extra='min="0" step="0.01" inputmode="decimal"')}<span></span></div>
          <label class="field"><span>Descripción del producto</span><input name="descripcion" required placeholder="Ej.: Tríptico Fuerza · Visión · Lealtad"></label>
        </fieldset>
        <fieldset><legend>3. Tu reclamo o queja</legend>
          <div class="lr__tipo">
            <label class="lr__opt"><input type="radio" name="tipo" value="reclamo" required checked><span><b>Reclamo</b>No estoy conforme con el producto o servicio.</span></label>
            <label class="lr__opt"><input type="radio" name="tipo" value="queja"><span><b>Queja</b>No estoy conforme con la atención u otro tema que no es el producto.</span></label>
          </div>
          <label class="field"><span>Detalle</span><textarea name="detalle" rows="5" maxlength="1500" required placeholder="Cuéntanos qué pasó"></textarea></label>
          <label class="field"><span>¿Qué solución pides?</span><textarea name="solicitud" rows="3" maxlength="600" required placeholder="Ej.: cambio del cuadro, devolución del dinero"></textarea></label>
        </fieldset>
        <label class="check"><input type="checkbox" required> <span>Acepto que {e(marca)} use estos datos para atender mi reclamo, según su <a class="u" href="/privacidad/">política de privacidad</a>.</span></label>
        <button class="btn btn--light btn--block" type="submit">Continuar</button>
        <p class="muted small">Presentar un reclamo no te impide acudir a otras vías de solución de controversias ni es requisito previo para presentar una denuncia ante el INDECOPI. La respuesta te llegará al correo que indiques.</p>
      </form>
      <div id="lrOut" hidden></div>
    </div></section>
  </main>{LIBRO_JS}'''
    return pagina(path, f"Libro de Reclamaciones · {marca}", f"Libro de Reclamaciones virtual de {marca}. Presenta tu reclamo o queja; respondemos en un plazo no mayor a 15 días hábiles.", body)


def run(build):
    global B
    B = build
    return [privacidad(), libro()]
