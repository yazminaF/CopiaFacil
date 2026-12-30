"use strict";
const $ = (s) => document.querySelector(s),
  esc = (s) =>
    String(s ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;"),
  icon = (n) => '<i data-lucide="' + n + '"></i>';
const btn = (t, i, a, c = "") =>
  '<button type="button" class="' +
  c +
  '" aria-label="' +
  esc(t) +
  '" onclick="' +
  a +
  '">' +
  (i ? icon(i) : "") +
  (c.includes("mini") ? "" : "<span>" + esc(t) + "</span>") +
  (c.includes("nav") ? icon("chevron-right") : "") +
  "</button>";
const nav = (...a) => btn(...a, "nav"),
  fields = [
    "Nombre",
    "RUT",
    "Banco",
    "Tipo de cuenta",
    "N.º de cuenta",
    "Correo",
  ],
  prefs = JSON.parse(localStorage.prefs || "{}"),
  native = window.Copia;
let list = [],
  key,
  salt,
  current,
  index,
  own,
  done,
  back,
  timeout,
  locked = false,
  job = 0,
  hiddenAt = 0;
function toast(t) {
  clearTimeout(timeout);
  $("#toast").textContent = t;
  $("#toast").hidden = false;
  timeout = setTimeout(() => ($("#toast").hidden = true), 3100);
  if (prefs.vibrate) navigator.vibrate?.(50);
  if (prefs.voice) speak(t);
}
function speak(t) {
  if (native) return native.say(t);
  if (!window.speechSynthesis) return;
  let u = new SpeechSynthesisUtterance(t);
  u.lang = "es-CL";
  speechSynthesis.cancel();
  speechSynthesis.speak(u);
}
function theme() {
  document.documentElement.className =
    (prefs.dark ? "dark " : "") + (prefs.contrast ? "contrast" : "");
  document.documentElement.style.fontSize = (prefs.size || 17) + "px";
  localStorage.prefs = JSON.stringify(prefs);
}
function draw(title, body, prev = home) {
  job++;
  back = prev;
  $("#toast").hidden = true;
  $("header").innerHTML = title
    ? btn("Volver", "arrow-left", "back()", "mini") +
      "<b>" +
      esc(title) +
      "</b>"
    : '<img src="icon.png" width="45" alt=""><b class="brand">CopiaFácil</b>' +
      btn("Ajustes", "settings", "settings()", "mini");
  $("main").innerHTML = body;
  lucide.createIcons();
  scrollTo(0, 0);
  if (prefs.voice)
    speak(
      title || "¿Qué quieres hacer? Comparte tus datos o lee los recibidos.",
    );
}
function home() {
  current = null;
  draw(
    "",
    '<h1>¿Qué quieres hacer?</h1><button class="hero primary" onclick="book(true)"><span>Compartir mis datos</span>' +
      icon("wallet-cards") +
      '</button><button class="hero peach" onclick="readMenu()"><span>Leer datos recibidos</span>' +
      icon("camera") +
      "</button>" +
      btn("Mis contactos", "users", "book(false)", "nav soft") +
      (protectedMode() ? btn("Bloquear", "lock", "lock()") : ""),
    null,
  );
}
function toggle(k, v) {
  prefs[k] = v;
  theme();
}
function settings() {
  draw(
    "Ajustes",
    accessOptions() +
      (native
        ? '<label class="item"><span class="grow">Pedir biometría al abrir</span><input type="checkbox" ' +
          (native.bioOn() ? "checked" : "") +
          ' onchange="native.bio(this.checked)"></label>'
        : "") +
      "<h2>Accesibilidad</h2>" +
      [
        ["voice", "Indicaciones por voz"],
        ["vibrate", "Vibración si está disponible"],
        ["contrast", "Alto contraste"],
        ["dark", "Modo oscuro"],
      ]
        .map(
          ([k, t]) =>
            '<label class="item"><span class="grow">' +
            t +
            '</span><input type="checkbox" ' +
            (prefs[k] ? "checked" : "") +
            " onchange=\"toggle('" +
            k +
            "',this.checked)\"></label>",
        )
        .join("") +
      '<div class="item"><div>Tamaño de letra</div>' +
      btn("Reducir", "minus", "resizeText(-2)", "mini") +
      btn("Aumentar", "plus", "resizeText(2)", "mini") +
      "</div><h2>Privacidad</h2><p>Las fichas se guardan en este dispositivo. Si borras la aplicación, perderás los datos.</p>" +
      "<p>El portapapeles, las imágenes originales y lo que compartas quedan fuera de la protección de CopiaFácil. No ingreses claves bancarias.</p>",
  );
}
function resizeText(n) {
  prefs.size = Math.min(25, Math.max(17, (prefs.size || 17) + n));
  theme();
}
const random = (n) => crypto.getRandomValues(new Uint8Array(n)),
  enc = new TextEncoder();
function book(m) {
  own = m;
  let rows = list
    .map((x, i) => ({ ...x, i }))
    .filter((x) => x.m === m)
    .sort((a, b) => +b.star - +a.star);
  draw(
    m ? "Mis cuentas" : "Mis contactos",
    (rows.length
      ? '<input id="find" placeholder="Buscar" aria-label="Buscar" oninput="filterRows(this.value)">' +
        rows
          .map(
            (x) =>
              '<div class="item entry"><button class="grow nav" onclick="openRow(' +
              x.i +
              ')"><span>' +
              esc(x.alias || x.a[0]) +
              "<br><small>" +
              esc(
                [x.a[2], x.a[3], x.a[4]?.slice(-4)].filter(Boolean).join(" · "),
              ) +
              "</small></span></button>" +
              btn(
                x.star ? "Quitar favorito" : "Marcar favorito",
                x.star ? "star" : "star",
                "favorite(" + x.i + ")",
                "mini " + (x.star ? "peach" : ""),
              ) +
              "</div>",
          )
          .join("")
      : "<p>" +
        (m
          ? "Agrega tu primera cuenta para compartirla cuando quieras."
          : "Guarda aquí a quienes transfieres con frecuencia.") +
        "</p>") +
      btn(
        m ? "Agregar cuenta" : "Agregar contacto",
        "plus",
        "editNew()",
        "primary",
      ) +
      btn("Leer datos", "scan-line", "readMenu(" + m + ")", "soft"),
  );
}
function filterRows(q) {
  document
    .querySelectorAll(".entry")
    .forEach(
      (e) =>
        (e.style.display = e.textContent.toLowerCase().includes(q.toLowerCase())
          ? "flex"
          : "none"),
    );
}
async function favorite(i) {
  list[i].star = !list[i].star;
  await persist();
  book(own);
}
function openRow(i) {
  index = i;
  current = structuredClone(list[i]);
  own = current.m;
  done = new Set();
  details();
}
function editNew(a = [], raw = "", scan = null) {
  current = { m: own, a: a.slice(0, 6), alias: "", star: false };
  index = -1;
  done = new Set();
  edit(raw, scan);
}
function validRut(s) {
  let r = s.toUpperCase().replace(/[.\s-]/g, "");
  if (!/^\d{6,8}[0-9K]$/.test(r)) return false;
  let sum = 0;
  [...r.slice(0, -1)].reverse().forEach((n, i) => (sum += +n * (2 + (i % 6))));
  return "0123456789K"[(11 - (sum % 11)) % 11] === r.at(-1);
}
function edit(raw = "", scan = null) {
  draw(
    "Revisar datos",
    (scan
      ? '<div id="original" style="max-height:55vh;overflow:auto;background:var(--bg);border-radius:14px"></div>' +
        btn("Ampliar o reducir foto", "zoom-in", "zoomPhoto()", "soft") +
        '<div class="notice">' +
        esc(scan.note) +
        "</div>"
      : "") +
      (raw
        ? (scan
            ? ""
            : '<div class="notice">Compara cada cifra con el original. La lectura puede equivocarse.</div>') +
          '<details><summary>Ver texto leído</summary><p style="white-space:pre-wrap;overflow-wrap:anywhere">' +
          esc(raw) +
          "</p></details>"
        : "") +
      '<form autocomplete="off"><label>Alias (opcional)<input id="alias" maxlength="60" placeholder="Ej. Cuenta principal" value="' +
      esc(current.alias) +
      '"></label>' +
      fields
        .map(
          (f, i) =>
            "<label>" +
            f +
            '<input id="f' +
            i +
            '" maxlength="240" ' +
            (i === 4 ? 'inputmode="numeric"' : i === 5 ? 'type="email"' : "") +
            ' value="' +
            esc(current.a[i]) +
            '"></label>' +
            (i === 1
              ? btn(
                  "Es CuentaRUT · completar desde el RUT",
                  "landmark",
                  "suggestAccount()",
                  "soft",
                )
              : ""),
        )
        .join("") +
      (scan
        ? '<label class="item"><input type="checkbox" required>Comparé los datos con la imagen</label>'
        : "") +
      '<button class="primary">Revisar y copiar</button></form>',
    index < 0 ? () => book(own) : () => openRow(index),
  );
  if (scan) {
    scan.photo.style.cssText = "width:100%;max-height:46vh;object-fit:contain";
    scan.photo.style.display = "block";
    $("#original").appendChild(scan.photo);
    $("form").insertBefore(
      $("#alias").parentElement,
      $("form input[type=checkbox]").parentElement,
    );
    if (scan.names?.length) {
      const options = document.createElement("div");
      const title = document.createElement("strong");
      title.textContent = "¿Qué nombre aparece en la foto?";
      options.appendChild(title);
      for (const name of scan.names) {
        const b = document.createElement("button");
        b.type = "button";
        b.textContent = name;
        b.className = "soft";
        b.onclick = () => {
          $("#f0").value = name;
          $("#f0").focus();
          $("form input[type=checkbox]").checked = false;
        };
        options.appendChild(b);
      }
      $("#f0").parentElement.before(options);
    }
    for (let i of [0, 1, 2, 3, 4, 5]) {
      if (current.a[i] && i !== 0) continue;
      let b = document.createElement("button");
      b.type = "button";
      b.textContent = "Leer solo " + fields[i].toLowerCase() + " en la foto";
      b.className = "muted";
      b.onclick = () => chooseArea(scan.photo, i);
      $("#f" + i).parentElement.after(b);
    }
    $("form").addEventListener("input", (e) => {
      if (e.target.type !== "checkbox")
        $("form input[type=checkbox]").checked = false;
    });
    if (scan.match) {
      let b = document.createElement("button");
      b.type = "button";
      b.textContent = "Usar nombre y correo guardados";
      b.onclick = () => {
        for (const i of [0, 5])
          if (!$("#f" + i).value) $("#f" + i).value = scan.match[i] || "";
        b.remove();
        toast("Datos de tu agenda. Verifica que sigan vigentes.");
      };
      $("#f0").parentElement.before(b);
    }
    if (!scan.photo.width) toast("La foto no está disponible");
    fields.slice(0, 6).forEach((f, i) => {
      if (!current.a[i])
        $("#f" + i).placeholder = "Sin confirmar · escribir aquí";
    });
  }
  activarSugerencias(2);
  activarSugerencias(3);
  $("form").onsubmit = (e) => {
    e.preventDefault();
    let a = fields.map((_, i) => $("#f" + i).value.trim());
    if (!a.some(Boolean)) return toast("Completa al menos un dato");
    if (a[1] && !validRut(a[1])) {
      $("#f1").focus();
      return toast("Revisa el RUT. El dígito verificador no coincide.");
    }
    if (
      /^(cuenta|cta)\.?\s*rut$/i.test(a[3]) &&
      a[2] &&
      claveCF(a[2]) !== "bancoestado"
    ) {
      $("#f2").focus();
      return toast(
        "CuentaRUT corresponde a BancoEstado. Revisa el banco o el tipo de cuenta.",
      );
    }
    if (checkAccount(a)) {
      $("#f4").focus();
      return toast("La CuentaRUT y el RUT no coinciden. Revisa las cifras.");
    }
    current.a = a;
    current.alias = $("#alias").value.trim();
    done = new Set();
    details();
  };
}
function shared() {
  return current.a.slice(0, 6);
}
function message() {
  return shared()
    .map((x, i) => (x ? fields[i] + ": " + x : ""))
    .filter(Boolean)
    .join("\n");
}
function warning() {
  let a = current.a,
    match = list.find(
      (x, i) =>
        i !== index &&
        a[1] &&
        x.a[1].replace(/\W/g, "") === a[1].replace(/\W/g, ""),
    );
  return (
    (match
      ? match.a[4] !== a[4] || match.a[2] !== a[2]
        ? "Ya tienes este RUT con otra cuenta. Confirma el cambio directamente con la persona."
        : "Este RUT y cuenta ya están guardados."
      : "") +
    (![0, 1, 2, 3, 4].every((i) => a[i])
      ? " Faltan datos para una transferencia."
      : "")
  );
}
function details() {
  let w = warning();
  draw(
    own ? "Mis datos" : "Copia paso a paso",
    (w ? '<div class="notice">' + w + "</div>" : "") +
      "<p>Verifica los datos antes de compartirlos.</p>" +
      current.a
        .map((x, i) =>
          x
            ? '<div class="item ' +
              (done.has(i) ? "done" : "") +
              '"><div><small>' +
              fields[i] +
              (done.has(i) ? " · ✓ Copiado" : "") +
              "</small><strong>" +
              esc(x) +
              "</strong></div>" +
              btn(
                "Copiar " + fields[i],
                done.has(i) ? "check" : "copy",
                "copyField(" + i + ")",
                "mini soft",
              ) +
              "</div>"
            : "",
        )
        .join("") +
      btn("Copiar todo", "copy", "copyField(-1)", "primary") +
      '<div class="row">' +
      btn("Compartir", "share-2", "share()", "soft") +
      btn("Ver QR", "qr-code", "qr()") +
      "</div>" +
      btn(
        index < 0
          ? own
            ? "Guardar cuenta"
            : "Guardar contacto"
          : "Guardar cambios",
        "save",
        "saveRow()",
        "primary",
      ) +
      btn("Editar datos", "pencil", "edit()") +
      (index >= 0 ? btn("Eliminar", "trash-2", "removeRow()", "danger") : "") +
      btn("Inicio", "house", "home()"),
    () => book(own),
  );
}
async function saveRow() {
  if (locked) return;
  if (
    index < 0 &&
    list.some(
      (x) => x.m === own && JSON.stringify(x.a) === JSON.stringify(current.a),
    )
  )
    return toast("Ya guardaste esta ficha");
  if (index < 0) index = list.length;
  list[index] = current;
  try {
    await persist();
    book(own);
    toast("Datos guardados");
  } catch {
    toast("No se pudo guardar");
  }
}
function removeRow() {
  draw(
    "Eliminar ficha",
    "<p>¿Eliminar esta ficha de tu dispositivo?</p>" +
      btn("Sí, eliminar", "trash-2", "erase()", "danger") +
      btn("Cancelar", "arrow-left", "details()"),
    details,
  );
}
async function erase() {
  list.splice(index, 1);
  await persist();
  book(own);
}
async function copyField(i) {
  let t = i < 0 ? message() : current.a[i];
  try {
    if (native) native.copy(t);
    else await navigator.clipboard.writeText(t);
    if (i < 0) shared().forEach((v, n) => v && done.add(n));
    else done.add(i);
    details();
    toast(i < 0 ? "Datos copiados" : fields[i] + " copiado");
  } catch {
    toast("Permite el acceso al portapapeles");
  }
}
async function share() {
  try {
    if (native) native.send(message());
    else if (navigator.share) await navigator.share({ text: message() });
    else await copyField(-1);
  } catch {}
}
function readMenu(m = false) {
  own = m;
  draw(
    "Leer datos",
    nav("Tomar foto", "camera", "pick('photo')") +
      nav("Elegir imagen", "image", "pick('gallery')") +
      nav("Pegar mensaje", "clipboard", "paste()") +
      nav("Abrir PDF", "file-text", "pick('pdf')") +
      nav("Fotografiar QR", "qr-code", "pick('photo',true)") +
      nav("QR de la galería", "scan-line", "pick('gallery',true)") +
      nav("Escribir a mano", "pencil", "editNew()") +
      "<p>Si recibiste un mensaje, usa Pegar mensaje o elige una captura directa. Si tomas una foto, encuadra solo los datos de una persona.</p>",
  );
}
function paste() {
  draw(
    "Pegar mensaje",
    '<textarea aria-label="Mensaje" placeholder="Mantén presionado aquí y elige Pegar"></textarea>' +
      btn(
        "Separar datos",
        "scan-text",
        "parseText(document.querySelector('textarea').value)",
        "primary",
      ),
    () => readMenu(own),
  );
}
function zoomPhoto() {
  const c = $("#original canvas");
  const zoom = c.style.width === "100%";
  c.style.width = zoom ? "210%" : "100%";
  c.style.maxHeight = zoom ? "none" : "46vh";
}
function parseText(t, scan = null) {
  t = t.trim().slice(0, 12000);
  if (!t && !scan) return toast("No se encontró texto");
  if (t.startsWith("CF1:")) return openCode(t);
  let a = fields.map(() => ""),
    lines = t
      .split(/[\n;]+/)
      .map((l) => l.trim())
      .filter(Boolean);
  for (let l of lines) {
    let i = fields.findIndex((f) =>
      l.toLowerCase().startsWith(f.toLowerCase() + ":"),
    );
    if (i >= 0) a[i] = l.slice(l.indexOf(":") + 1).trim();
  }
  const marked = lines.map(printedValue).filter(Boolean);
  const kinds = new Set(marked.map((x) => x[0]));
  if (kinds.size >= 3) {
    const clean = fields.map(() => "");
    let mixed = false;
    for (const [i, v] of marked) {
      if (clean[i] && clean[i] !== v) mixed = true;
      clean[i] = v;
    }
    if (mixed) {
      if (scan)
        scan.note = "Hay datos de más de una cuenta. Revisa el original.";
      return editNew(
        fields.map(() => ""),
        "Se detectaron datos incompatibles. Usa una sola ficha.",
        scan,
      );
    }
    if (clean[1])
      clean[1] = clean[1].replace(/(\d{1,2})(\d{3})(\d{3})-/, "$1.$2.$3-");

    if (checkAccount(clean)) clean[4] = "";
    if (scan && !clean[5])
      scan.note = "Revisa los datos. No se pudo confirmar el correo.";
    return editNew(
      clean,
      clean
        .map((v, i) => (v ? fields[i] + ": " + v : ""))
        .filter(Boolean)
        .join("\n"),
      scan,
    );
  }
  let rut =
    t.match(/\b(?:\d{1,2}\.?\d{3}\.?\d{3})\s*-\s*[\dkK]\b/i)?.[0] ||
    t.match(/(?:^|\n)\s*rut[ \t]*:?[ \t]*(\d{7,9}[kK]?)/i)?.[1] ||
    "";
  a[1] ||= rut;
  a[5] ||= t.match(/[\w.+-]+@[\w.-]+\.\w+/)?.[0] || "";
  a[2] ||=
    t.match(
      /banco\s*(?:de\s+)?(?:estado|chile|santander|falabella|bci|itau|itaú|scotiabank|security|internacional|consorcio|ripley|bice)|mercado\s*pago|santander|scotiabank|itau|itaú|tenpo|mach|bci|coopeuch/i,
    )?.[0] || "";
  a[3] ||=
    t.match(
      /(?:cuenta|cta\.?)\s*(?:rut|vista|corriente|(?:de )?ahorro)|corriente|vista/i,
    )?.[0] || "";
  let other = t.replace(rut, "").replace(a[5], "");
  a[4] ||= (
    other.match(
      /(?:cuenta|cta\.?|n[°º]|n[uú]mero)[ \t]*:?[ \t]*([0-9][\d. -]{4,}\d)/i,
    )?.[1] ||
    other.match(/^\s*([0-9][\d. -]{4,}\d)\s*$/m)?.[1] ||
    ""
  ).replace(/[. -]/g, "");
  a[0] ||=
    lines
      .find((l) => /^(?:nombre|titular)\s*:/i.test(l))
      ?.split(":")[1]
      .trim() ||
    lines.find(
      (l) =>
        /^[\p{L} '-]{4,80}$/u.test(l) &&
        !/(banco|cuenta|transfer|correo|gracias|hola|santander|mercado pago|corriente|vista)/i.test(
          l,
        ),
    ) ||
    "";
  // No interpretar una línea suelta de RUT como número de cuenta.
  if (!a[4]) {
    const number = other.match(
      /(?:^|\n)\s*(?:cta|cuenta|n[°º]|n[uú]mero)(?:\s+de cuenta)?\.?[ \t]*:?[ \t]*([0-9][0-9. -]{3,}[0-9])(?=\s|$)/i,
    );
    if (number) a[4] = number[1].replace(/\D/g, "");
  }
  if (scan) {
    const validText = validRut(a[1]);
    const conflict =
      validText && scan.rut && compactRut(a[1]) !== compactRut(scan.rut);
    if (conflict || scan.multiple) {
      a[1] = "";
      a[4] = "";
      scan.note =
        "Hay lecturas distintas. Confirma el RUT y la cuenta en la imagen.";
    } else if (scan.rut) {
      a[1] = scan.rut.replace(/(\d{1,2})(\d{3})(\d{3})-/, "$1.$2.$3-");
      scan.note =
        "RUT sugerido por la lectura de cifras. Revisa cada número. Si es CuentaRUT, pulsa el botón debajo del RUT.";
    } else if (!validText) {
      a[1] = "";
      scan.note =
        "No pude verificar el RUT. Compruébalo en la imagen y escríbelo.";
    }
    if (scan.hand) {
      // Hacer una sugerencia, sin sustituir automáticamente el banco ni una cifra.
      const likely = t
        .split(/\n/)
        .some((line) =>
          /^\s*c[uo][a-z0-9]{1,6}\s*[rR][uU][tT+]?\s*$/i.test(line.trim()),
        );
      if (likely && a[1] && !a[2] && !a[3])
        scan.note =
          "Parece una CuentaRUT. Confirma el RUT y pulsa el botón para completar el banco y la cuenta.";
      const matches = list.filter(
        (x) => a[1] && compactRut(x.a[1]) === compactRut(a[1]),
      );
      if (matches.length === 1) scan.match = matches[0].a;
      if (!/^(nombre|titular)\s*:/im.test(t)) a[0] = "";
      if (!/^(?:n[°º]|número|cta|cuenta)[ .:]*[0-9]/im.test(t)) a[4] = "";
      if (scan.match && (!a[0] || !a[5]))
        scan.note +=
          " El mismo RUT está guardado. Puedes usar su nombre y correo.";
      else if (!a[0] || !a[5])
        scan.note += " Completa los campos que faltan a mano.";
    }
  }
  editNew(a, t, scan);
}
function pick(id, qrOnly = false) {
  let input = $("#" + id);
  input.value = "";
  input.onchange = () => {
    if (input.files[0]) processFile(input.files[0], qrOnly);
    input.value = "";
  };
  input.click();
}
async function processFile(file, qrOnly = false) {
  draw(
    "Leyendo datos",
    '<p role="status">Procesando el archivo en tu dispositivo…</p>' +
      btn("Cancelar", "x", "readMenu(own)"),
    () => readMenu(own),
  );
  let j = job,
    worker,
    doc;
  try {
    if (file.size > 25000000) throw Error("El archivo supera 25 MB.");
    let canvas = document.createElement("canvas"),
      ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (file.type === "application/pdf" || /\.pdf$/i.test(file.name)) {
      const pdf = await import("./pdf.min.mjs");
      pdf.GlobalWorkerOptions.workerSrc = new URL(
        "pdf.worker.min.mjs",
        location.href,
      ).href;
      doc = await pdf.getDocument({
        data: await file.arrayBuffer(),
        isEvalSupported: false,
      }).promise;
      let n = 1;
      if (doc.numPages > 1) {
        if (j !== job) return;
        draw(
          "Elige una página",
          "<label>Página del PDF (1 a " +
            doc.numPages +
            ')<input id="page" type="number" min="1" max="' +
            doc.numPages +
            '" value="1"></label>' +
            btn("Leer página", "scan", "void 0", "primary"),
          () => readMenu(own),
        );
        j = job;
        n = await new Promise(
          (resolve) =>
            ($(".primary").onclick = () => {
              if ($("#page").checkValidity() && +$("#page").value)
                resolve(+$("#page").value);
            }),
        );
        if (j !== job) return;
        $("main").textContent = "Leyendo página…";
      }
      let p = await doc.getPage(n),
        text = (await p.getTextContent()).items
          .map((x) => x.str + (x.hasEOL ? "\n" : " "))
          .join("");
      if (text.trim().length > 12) {
        if (j === job) parseText(text);
        return;
      }
      let v = p.getViewport({ scale: 1 }),
        viewport = p.getViewport({ scale: 1900 / Math.max(v.width, v.height) });
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      await p.render({ canvasContext: ctx, viewport }).promise;
    } else {
      let im = new Image(),
        url = URL.createObjectURL(file);
      im.src = url;
      try {
        await im.decode();
      } finally {
        URL.revokeObjectURL(url);
      }
      let ratio = Math.min(2, 2000 / Math.max(im.width, im.height));
      canvas.width = im.width * ratio;
      canvas.height = im.height * ratio;
      ctx.fillStyle = "white";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(im, 0, 0, canvas.width, canvas.height);
    }
    if (j !== job) return;
    const code = decodeCode(canvas, qrOnly);
    if (code) return openCode(code);
    if (qrOnly)
      throw Error("No se encontró el QR. Incluye todo el borde blanco.");
    const paper = preparePaper(canvas);
    const active = () => j === job;
    let recognized = null;
    try {
      recognized = await readScreen(canvas, active, (i, n) => {
        if ($("main p"))
          $("main p").textContent =
            "Buscando datos de transferencia… " + i + " de " + n;
      });
    } catch (e) {
      console.warn("No se pudo separar el texto", e.name);
    }
    if (!active()) return;
    try {
      if (!recognized) {
        const rows = await readLatin(canvas, paper, active, (n, total) => {
          if ($("main p"))
            $("main p").textContent =
              "Revisando línea " + n + " de " + total + "…";
        });
        if (rows) {
          recognized = interpretLines(rows);
          recognized.first = rows[0];
        }
        if (
          active() &&
          (!recognized ||
            !recognized.a[0] ||
            !recognized.a[1] ||
            !recognized.a[2] ||
            !recognized.a[4])
        ) {
          if ($("main p"))
            $("main p").textContent = "Revisando sombras y líneas inclinadas…";
          recognized = await secondLook(canvas, paper, recognized, active);
        }
      }
    } catch (e) {
      console.warn("Lector por líneas no disponible", e.name);
    }
    if (!active()) return;
    if (
      recognized &&
      (recognized.multiple ||
        recognized.a[1] ||
        recognized.a.filter(Boolean).length >= 2 ||
        recognized.names?.length)
    ) {
      let { a, t, multiple } = recognized;
      if (a[1]) a[1] = a[1].replace(/(\d{1,2})(\d{3})(\d{3})-/, "$1.$2.$3-");
      let matches = list.filter(
        (x) => a[1] && compactRut(x.a[1]) === compactRut(a[1]),
      );
      let note = multiple
        ? "Hay varias lecturas. Confirma la cuenta correcta."
        : "Revisa las cifras con la foto.";
      if (!a[3] && a[2] === "BancoEstado")
        note +=
          " Confirma el tipo. Si es CuentaRUT, toca el botón bajo el RUT.";
      if (!a[5]) note += " Correo sin confirmar.";
      if (recognized.names?.length) note += " Elige el nombre o corrígelo.";
      if (checkAccount(a)) note += " La cuenta y el RUT no coinciden.";
      return editNew(a, t, {
        photo: canvas,
        names: recognized.names,
        note,
        match: matches.length === 1 ? matches[0].a : null,
      });
    }
    let base = new URL("./", location.href).href;
    worker = await Tesseract.createWorker("spa", 1, {
      workerPath: base + "worker.min.js",
      corePath: base + "core.js",
      langPath: base,
      gzip: false,
      workerBlobURL: false,
      cacheMethod: "none",
      logger: (m) => {
        if (j === job && m.status === "recognizing text" && $("main p"))
          $("main p").textContent =
            "Leyendo imagen… " + Math.round(m.progress * 100) + " %";
      },
    });
    await worker.setParameters({ tessedit_pageseg_mode: "6" });

    if (j !== job) return;
    const numeric = scanNumbers(canvas, paper);
    const hand = !!numeric || paper.bottom - paper.top < canvas.height * 0.92;
    let t = (await worker.recognize(hand ? paper.clean : canvas)).data.text;
    if (j !== job) return;
    if (!numeric && !/\d{3}\.?\d{3}\s*-/.test(t)) {
      await worker.setParameters({ tessedit_pageseg_mode: "11" });
      const alt = (await worker.recognize(hand ? canvas : paper.clean)).data
        .text;
      const score = (v) =>
        [/cuenta|cta/i, /banco/i, /\d{3}\.?\d{3}\s*-/, /@/, /\d{7}/].filter(
          (r) => r.test(v),
        ).length;
      if (score(alt) > score(t)) t = alt;
    }
    if (j !== job) return;
    const photo = document.createElement("canvas");
    photo.width = canvas.width;
    photo.height = paper.bottom - paper.top + 1;
    photo.getContext("2d").drawImage(canvas, 0, -paper.top);
    const multiple =
      (t.match(/\b\d{1,2}\.?\d{3}\.?\d{3}\s*-\s*[0-9kK]\b/g) || []).length > 1;
    parseText(t, {
      photo: canvas,
      hand,
      rut: numeric,
      multiple,
      note: "Compara los datos con la foto antes de continuar.",
    });
  } catch (e) {
    if (j === job) {
      readMenu(own);
      toast(
        /^(El archivo|No se encontró)/.test(e.message)
          ? e.message
          : "No se pudo leer. Prueba con una captura clara.",
      );
    }
  } finally {
    native?.clearPhoto();
    worker?.terminate();
    doc?.destroy();
  }
}
window.goBack = () => {
  if (back) {
    back();
    return true;
  }
  return false;
};
theme();
startAccess();
if (!native && "serviceWorker" in navigator)
  navigator.serviceWorker.register("./sw.js").catch(() => {});
