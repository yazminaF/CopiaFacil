// Detectar renglones pequeños sobre fondos con iluminación desigual o tramas de monitor.
function screenBands(c) {
  const w = c.width,
    h = c.height,
    px = c.getContext("2d").getImageData(0, 0, w, h),
    d = px.data,
    sw = w + 1;
  const sum = new Uint32Array(sw * (h + 1)),
    ink = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    let n = 0;
    for (let x = 0; x < w; x++) {
      let i = 4 * (y * w + x);
      n += (d[i] * 2 + d[i + 1] + d[i + 2]) >> 2;
      sum[(y + 1) * sw + x + 1] = sum[y * sw + x + 1] + n;
    }
  }
  const avg = (x, y, r) => {
    let l = Math.max(x - r, 0),
      u = Math.max(y - r, 0),
      b = Math.min(y + r + 1, h),
      v = Math.min(w, x + r + 1);
    return (
      (sum[b * sw + v] - sum[b * sw + l] - sum[u * sw + v] + sum[u * sw + l]) /
      ((b - u) * (v - l))
    );
  };
  let rows = new Uint32Array(h),
    rad = Math.max(6, Math.round(w / 60));
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let j = y * w + x,
        bg = avg(x, y, rad),
        v = avg(x, y, w > 720 ? 1 : 0),
        a = bg - v;
      if (bg > 55 && a > Math.max(17, bg * 0.145)) {
        rows[y]++;
        ink[j] = 1;
      }
      d[4 * j] = d[4 * j + 1] = d[4 * j + 2] = 255 - 4.4 * Math.max(0, a - 7);
    }
  const out = document.createElement("canvas");
  out.width = w;
  out.height = h;
  out.getContext("2d").putImageData(px, 0, 0);
  const lines = [];
  for (let [a, b] of bands(rows, Math.max(4, w * 0.018), 2)) {
    const ht = b - a + 1;
    if (ht < 9 || ht > h * 0.125) continue;
    let cols = new Uint16Array(w);
    for (let y = a; y <= b; y++)
      for (let x = 0; x < w; x++) cols[x] += ink[y * w + x];
    let groups = bands(
      cols,
      Math.max(2, Math.round(ht * 0.07)),
      Math.round(ht * 0.7),
    ).filter(([l, r]) => r - l > ht * 0.6);
    if (!groups.length) continue;
    let best = groups.sort((s, t) => t[1] - t[0] - s[1] + s[0])[0],
      l = best[0],
      r = best[1];
    for (let [left, right] of groups)
      if (left < r + ht * 1.55 && right > l - ht * 1.55) {
        l = Math.min(l, left);
        r = Math.max(r, right);
      }
    if (r - l > ht * 3 && r - l > w * 0.15)
      lines.push({ a, b, groups: [{ l, r }] });
  }
  return { lines, out };
}
// Solo se admiten etiquetas de una ficha. Los nombres de archivo y la hora quedan fuera.
function printedValue(line) {
  let s = line
    .trim()
    .replace(/^[^\p{L}\d]+/u, "")
    .replace(/\s+/g, " ");
  if (!s || /\.(apk|pdf|zip|jpe?g|png|webp)\b|https?:|^www\./i.test(s))
    return null;
  let m = s.match(
    /^(?:nombre(?: completo)?|titular)\s*[:.-]\s*([\p{L}][\p{L} '’-]{1,75})$/iu,
  );
  if (m) return [0, m[1].trim()];
  m = s.match(
    /^(?:r\.?u\.?[tn]\.?)\s*[:.]?\s*(\d{1,2}[. ]?\d{3}[. ]?\d{3})\s*[-–]?\s*([\dkK])$/i,
  );
  if (m && validRut(m[1] + m[2]))
    return [1, m[1].replace(/\D/g, "") + "-" + m[2].toUpperCase()];
  m = s.match(/^(?:banco|entidad)\s*[:.-]\s*(.+)$/i);
  if (m) {
    let b = catalogoCF[2].find(
      ([n]) =>
        claveCF(n) === claveCF(m[1]) || claveCF(n) === claveCF("banco" + m[1]),
    );
    if (b) return [2, b[0]];
    if (/^[\p{L}][\p{L} .-]{2,40}$/u.test(m[1])) return [2, m[1]];
  }
  m = s.match(
    /^(?:(?:[tv]ipo\s*(?:de\s*)?(?:cuenta|cta)|tipo)\s*[:.-]?\s*)?(?:cuenta|cta\.?)?\s*(rut|vista|corriente|cte|(?:de )?ahorros?)\s*[|!]?$/i,
  );
  if (m)
    return [
      3,
      /rut/i.test(m[1])
        ? "CuentaRUT"
        : /vista/i.test(m[1])
          ? "Cuenta Vista"
          : /ahorro/i.test(m[1])
            ? "Cuenta de Ahorro"
            : "Cuenta Corriente",
    ];
  m = s.match(
    /^(?:(?:(?:n[úu]mero|nro\.?|[mn]\.?(?:[oº°2])?)(?:\s*de)?\s*)?(?:cuenta|cta\.?))\s*[:#-]?\s*(\d[\d. -]{3,24}\d)(?:\s+[A-Za-z|]{1,3}){0,2}$/i,
  );
  if (m) {
    let value = m[1].replace(/\D/g, "");
    if (value.length >= 5 && value.length <= 22) return [4, value];
  }
  m = s.match(
    /^(?:(?:correo(?: electr[oó]nico)?|e-?mail)\s*[:.]?\s*)?([\w.+-]+@[\w.-]+\.[a-z]{2,})(?:\s+\d{1,2}:\d{2}.*)?$/i,
  );
  if (m) return [5, m[1]];
  return null;
}
function printedBlock(rows) {
  const slots = Array.from({ length: 6 }, () => new Map());
  for (const row of rows) {
    const candidates = new Map();
    for (const reading of row) {
      const v = printedValue(reading.text);
      if (!v || reading.score < 0.68) continue;
      const [i, text] = v,
        id = i + "|" + text.toLowerCase();
      let group = candidates.get(id) || { i, text, count: 0, total: 0 };
      group.count++;
      group.total += reading.score;
      candidates.set(id, group);
    }
    for (const { i, text, count, total } of candidates.values()) {
      if (count < 2 || total / count < [0.81, 0.83, 0.8, 0.8, 0.86, 0.92][i])
        continue;
      slots[i].set(text.toLowerCase(), text);
    }
  }
  const a = slots
    .map((s) => (s.size === 1 ? [...s.values()][0] : ""))
    .concat("", "");
  if (
    slots.filter((s) => s.size).length < 3 ||
    (!a[1] && !a[2] && !slots[1].size)
  )
    return null;
  if (slots.some((s) => s.size > 1))
    return {
      a: fields.map(() => ""),
      t: "Varias fichas o lecturas diferentes. Elige una sola ficha.",
      multiple: true,
    };
  if (checkAccount(a)) a[4] = "";
  return {
    a,
    t: a
      .map((v, i) => (v ? fields[i] + ": " + v : ""))
      .filter(Boolean)
      .join("\n"),
    multiple: false,
    printed: true,
  };
}
async function readScreen(canvas, active, progress) {
  const { lines, out } = screenBands(canvas);
  if (lines.length < 3 || lines.length > 28) return null;
  const session = await loadLatin(),
    rows = [];
  for (let [i, l] of lines.entries()) {
    if (!active()) return null;
    progress(i + 1, lines.length);
    let one = await infer(session, canvas, l, 0, 0.13, 1);
    let two = await infer(session, out, l, 0, 0.2, 1.25);
    let row = [one, two];
    if (
      printedValue(one.text) ||
      printedValue(two.text) ||
      /correo|cuenta|rut|banco|nombre|@/i.test(one.text + two.text)
    ) {
      if (!active()) return null;
      row.push(await infer(session, canvas, l, 0, 0.2, 1.25));
      if (!printedValue(one.text) || !printedValue(two.text))
        row.push(await infer(session, out, l, 0, 0.13, 1));
    }
    rows.push(row);
  }
  return printedBlock(rows);
}
