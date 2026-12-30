// Texto UTF-8 legible para lectores externos y compatible con los campos de CopiaFácil.
function makeCode(text) {
  qrcode.stringToBytes = qrcode.stringToBytesFuncs["UTF-8"];
  const q = qrcode(0, "M");
  q.addData(text, "Byte");
  q.make();
  const margin = 5,
    mod = q.getModuleCount(),
    size = mod + margin * 2,
    unit = Math.max(5, Math.floor(1080 / size));
  const image = document.createElement("canvas");
  image.width = image.height = unit * size;
  const ctx = image.getContext("2d");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, image.width, image.height);
  ctx.fillStyle = "#000";
  for (let y = 0; y < mod; y++)
    for (let x = 0; x < mod; x++)
      if (q.isDark(y, x))
        ctx.fillRect((x + margin) * unit, (y + margin) * unit, unit, unit);
  return image;
}
function decodeCode(canvas, full = true) {
  const w = canvas.width,
    h = canvas.height;
  for (const [limit, crop] of full
    ? [
        [950, 1],
        [1550, 1],
        [900, 0.62],
        [2000, 1],
      ]
    : [
        [900, 1],
        [1600, 1],
      ]) {
    let c = document.createElement("canvas"),
      scale = Math.min(1.5, limit / (Math.max(w, h) * crop));
    c.width = Math.round(w * crop * scale);
    c.height = Math.round(h * crop * scale);
    let ctx = c.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(
      canvas,
      (w * (1 - crop)) / 2,
      (h * (1 - crop)) / 2,
      w * crop,
      h * crop,
      0,
      0,
      c.width,
      c.height,
    );
    const im = ctx.getImageData(0, 0, c.width, c.height);
    const result = jsQR(im.data, c.width, c.height, {
      inversionAttempts: "attemptBoth",
    });
    if (result) return result.data;
  }
  return "";
}
function codeFields(data) {
  if (data.startsWith("CF1:")) {
    try {
      let a = JSON.parse(decodeURIComponent(data.slice(4)));
      if (
        Array.isArray(a) &&
        a.length &&
        a.length <= 8 &&
        a.every(
          (x) => typeof x === "string" && x.length <= 240 && !/[\r\n]/.test(x),
        )
      )
        return fields.map((_, i) => a[i] || "");
    } catch {}
    return null;
  }
  const lines = data.trim().split(/\r?\n/),
    a = fields.map(() => ""),
    used = new Set();
  for (let line of lines) {
    let i = fields.findIndex((f) => line.startsWith(f + ": "));
    if (i < 0 || used.has(i)) return null;
    used.add(i);
    a[i] = line.slice(fields[i].length + 2).trim();
    if (!a[i] || a[i].length > 240) return null;
  }
  return a;
}
function openCode(data) {
  const a = codeFields(data);
  if (a) return editNew(a, data.startsWith("CF1:") ? a.join("\n") : data);
  if (
    !data.startsWith("CF1:") &&
    !/https?:|www\.|^000201|BEGIN:VCARD/i.test(data) &&
    /\d{6}|\d{3}\.\d{3}|banco/i.test(data) &&
    data.includes("\n")
  )
    return parseText(data);
  draw(
    "QR sin ficha",
    "<p>El código se leyó, pero no contiene una ficha compatible de transferencia. Los QR de pago y enlaces no se abren automáticamente.</p>" +
      btn("Volver a leer", "scan-line", "readMenu(own)", "primary"),
    () => readMenu(own),
  );
}
function qr() {
  let image,
    t = message();
  try {
    image = makeCode(t);
    if (decodeCode(image, false) !== t) throw Error();
  } catch {
    return toast("No se pudo verificar el QR. Usa Compartir.");
  }
  draw(
    "Compartir por QR",
    '<p>El código muestra tus datos en texto. Compártelo solo con quien corresponda.</p><div id="qr"></div><p>Acerca la otra cámara hasta que se vea el cuadrado completo con su borde blanco.</p>' +
      btn("Cerrar", "x", "details()"),
    details,
  );
  image.style.cssText =
    "width:100%;height:auto;display:block;image-rendering:pixelated";
  image.setAttribute("aria-label", "Código QR con datos de transferencia");
  $("#qr").appendChild(image);
}
