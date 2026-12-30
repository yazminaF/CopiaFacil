// Segunda segmentación. Estimar la iluminación local y no usar un umbral global para toda la nota.
function lightPaper(src, paper) {
  const w = src.width,
    h = src.height,
    stride = w + 1;
  const out = document.createElement("canvas");
  out.width = w;
  out.height = h;
  const ctx = out.getContext("2d");
  const im = src.getContext("2d").getImageData(0, 0, w, h),
    d = im.data;
  const sum = new Uint32Array(stride * (h + 1)),
    gray = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    let row = 0;
    for (let x = 0; x < w; x++) {
      const i = y * w + x,
        k = i * 4;
      gray[i] = (d[k] + 2 * d[k + 1] + d[k + 2]) >> 2;
      row += gray[i];
      sum[(y + 1) * stride + x + 1] = row + sum[y * stride + x + 1];
    }
  }
  const radius = Math.max(10, Math.round(w * 0.015));
  for (let y = 0; y < h; y++) {
    const u = Math.max(0, y - radius),
      v = Math.min(h, y + radius + 1);
    let left = 0,
      right = w - 1;
    const onPaper = paper.bottom - paper.top < h * 0.95;
    if (onPaper) {
      let sample = [];
      for (let x = w >> 2; x < 0.75 * w; x += 10) sample.push(gray[y * w + x]);
      const border = sample.sort((a, b) => a - b)[sample.length >> 1] * 0.76;
      while (left < w && gray[y * w + left] < border) left++;
      while (right > left && gray[y * w + right] < border) right--;
      left += radius;
      right -= radius;
      const dark = border * 0.78;
      for (let x = right; x > w * 0.64; x--)
        if (
          gray[y * w + x] < dark &&
          gray[y * w + x - 5] < dark &&
          gray[y * w + x - 10] < dark &&
          gray[y * w + x - 15] < dark &&
          gray[y * w + x - 20] < dark
        ) {
          right = x - 20;
          break;
        }
    }
    for (let x = 0; x < w; x++) {
      const i = y * w + x,
        k = i * 4,
        l = Math.max(0, x - radius),
        r = Math.min(w, x + radius + 1);
      const avg =
        (sum[v * stride + r] -
          sum[v * stride + l] -
          sum[u * stride + r] +
          sum[u * stride + l]) /
        ((v - u) * (r - l));
      let val = 255;
      if (
        y >= paper.top + 2 &&
        y <= paper.bottom - 2 &&
        x >= left &&
        x <= right &&
        avg > 50
      )
        val = 255 - 5 * Math.max(0, avg - gray[i] - 7);
      d[k] = d[k + 1] = d[k + 2] = val;
    }
  }
  ctx.putImageData(im, 0, 0);
  return out;
}
function levelAngle(c) {
  const w = c.width,
    h = c.height,
    im = c.getContext("2d").getImageData(0, 0, w, h).data;
  const pts = [];
  for (let y = 0; y < h; y += 3)
    for (let x = Math.round(w * 0.09); x < w * 0.89; x += 3)
      if (im[(y * w + x) * 4] < 140) pts.push(x - w / 2, y);
  let best = 0,
    angle = 0;
  for (let step = -8; step <= 8; step++) {
    const k = step * 0.02,
      rows = new Uint32Array(h + w);
    for (let i = 0; i < pts.length; i += 2)
      rows[Math.round(pts[i + 1] + w / 2 + pts[i] * k)]++;
    let score = 0;
    for (let i = 2; i < rows.length; i++) {
      let v = rows[i] + rows[i - 1] + rows[i - 2];
      score += v * v;
    }
    if (score > best) {
      best = score;
      angle = k;
    }
  }
  return angle;
}
function rotatePaper(src, angle) {
  const c = document.createElement("canvas");
  c.width = src.width;
  c.height = src.height;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.translate(c.width / 2, c.height / 2);
  ctx.rotate(angle);
  ctx.drawImage(src, -c.width / 2, -c.height / 2);
  return c;
}
function titleName(t) {
  return t
    .toLocaleLowerCase("es")
    .replace(/(^|[ '-])\p{L}/gu, (x) => x.toUpperCase());
}
function nameOptions(items) {
  const choices = new Map();
  for (let x of items) {
    const name = titleName(
      x.text.trim().replace(/^(nombre|titular)\s*:\s*/i, ""),
    );
    if (
      x.total / x.votes < 0.7 ||
      !/^\p{L}{2,}(?:[ '-]\p{L}{2,}){0,4}$/u.test(name) ||
      /(banco|transfer|cuenta|correo|datos|depósito|titular|comprobante|hola|gracias|pago|n[uú]mero|saldo|tipo de|fecha|destinatario|contacto)/i.test(
        name,
      )
    )
      continue;
    choices.set(name, (choices.get(name) || 0) + x.total);
  }
  return [...choices]
    .sort((a, b) => b[1] - a[1])
    .map((x) => x[0])
    .slice(0, 3);
}
async function secondLook(canvas, paper, recognized, active) {
  const lit = lightPaper(canvas, paper),
    angle = levelAngle(lit);
  let src = rotatePaper(canvas, angle),
    mask = rotatePaper(lit, angle);
  let lines = preparePaper(mask).lines.filter(
    (l) => l.b - l.a > 12 && l.groups.length > 1,
  );
  if (lines.length > 20 || !lines.length) return recognized;
  const session = await loadLatin(),
    rows = [],
    extra = [];
  for (let l of lines) {
    if (!active()) return recognized;
    const groups = l.groups.filter((g) => g.height > (l.b - l.a) * 0.21);
    if (!groups.length || groups.at(-1).r - groups[0].l < 30) continue;
    while (
      groups.length > 2 &&
      groups[1].l - groups[0].r > (l.b - l.a) * 0.4 &&
      groups[0].width < (l.b - l.a) * 0.09
    )
      groups.shift();
    l = { ...l, groups };
    let items = [];
    for (let [pad, s] of [
      [0.1, 1],
      [0.04, 1.15],
      [0.2, 1.2],
    ]) {
      if (!active()) return recognized;
      items.push(await infer(session, src, l, 0, pad, s));
    }
    if (rows.length === 0) {
      items.push(await infer(session, mask, l, 0, 0.1, 1));
      // Leer por separado palabras con espacio claro para recuperar el apellido.
      let gaps = groups.slice(1).map((x, i) => x.l - groups[i].r);
      let max = Math.max(...gaps),
        ix = gaps.indexOf(max) + 1;
      if (max > 0.28 * (l.b - l.a) && ix >= 2 && groups.length - ix >= 2) {
        for (let [pad, scale] of [
          [0.04, 1.15],
          [0.1, 1],
        ]) {
          const pair = [];
          for (let sub of [groups.slice(0, ix), groups.slice(ix)])
            pair.push(
              await infer(session, src, { ...l, groups: sub }, 0, pad, scale),
            );
          if (pair.every((x) => x.score > 0.7 && /^\p{L}{2,}$/u.test(x.text)))
            extra.push({
              text: pair.map((x) => x.text).join(" "),
              score: Math.min(...pair.map((x) => x.score)),
            });
        }
      }
    }
    rows.push(rankLines(items));
  }
  let next = interpretLines(rows);
  if (!recognized) recognized = next;
  const a = recognized.a,
    b = next.a;
  let conflict = recognized.multiple || next.multiple;
  for (let i of [1, 2, 4])
    if (a[i] && b[i] && a[i].toLowerCase() !== b[i].toLowerCase())
      conflict = true;
  if (conflict) return { a: fields.map(() => ""), multiple: true, t: next.t };
  for (let i of [1, 2, 3, 4, 5]) a[i] ||= b[i];
  const names = nameOptions([
    ...(rows[0] || []),
    ...rankLines(extra),
    ...(recognized.first || []),
  ]);
  if (a[0]) names.unshift(a[0]);
  const unique = [...new Set(names)];
  if (
    !a[0] &&
    unique.length === 1 &&
    unique[0].includes(" ") &&
    b[0] === unique[0]
  )
    a[0] = unique[0];
  if (!a[0] || unique.length > 1) recognized.names = unique.slice(0, 2);
  if (next.t.split("\n").length > recognized.t.split("\n").length)
    recognized.t = next.t;
  return recognized;
}
// Segunda lectura guiada. El usuario elige una zona y confirma antes de modificar la ficha.
function chooseArea(photo, field) {
  const dialog = document.createElement("dialog");
  dialog.style.cssText =
    "width:min(96vw,540px);max-height:95dvh;border:none;border-radius:20px;padding:14px;background:var(--card);color:var(--fg)";
  dialog.innerHTML =
    "<strong>" +
    esc(fields[field]) +
    '</strong><p role="status">Toca la esquina superior izquierda del dato, justo antes del texto.</p><div style="position:relative"><canvas style="width:100%;display:block"></canvas><div style="position:absolute;pointer-events:none;border:2px solid #ed7400;background:#ff99001c" hidden></div></div><section></section><button type="button">Cancelar</button>';
  document.querySelector("main").appendChild(dialog);
  const preview = dialog.querySelector("canvas"),
    mark = dialog.querySelector("div div"),
    hint = dialog.querySelector("p"),
    area = dialog.querySelector("section");
  preview.width = photo.width;
  preview.height = photo.height;
  preview.getContext("2d").drawImage(photo, 0, 0);
  dialog.onclose = () => dialog.remove();
  dialog.querySelector("button").onclick = () => dialog.close();
  dialog.showModal();
  let start = null,
    busy = false;
  preview.onclick = async (e) => {
    if (busy) return;
    const r = preview.getBoundingClientRect(),
      x = (e.clientX - r.left) / r.width,
      y = (e.clientY - r.top) / r.height;
    if (!start) {
      area.replaceChildren();
      start = { x, y };
      hint.textContent =
        "Ahora toca la esquina inferior derecha del mismo dato.";
      mark.hidden = false;
      Object.assign(mark.style, {
        left: x * 100 + "%",
        top: y * 100 + "%",
        width: "10px",
        height: "10px",
      });
      return;
    }
    const a = start;
    start = null;
    if (x - a.x < 0.04 || y - a.y < 0.009) {
      mark.hidden = true;
      hint.textContent = "Vuelve a empezar por la esquina superior izquierda.";
      return;
    }
    mark.style.width = (x - a.x) * 100 + "%";
    mark.style.height = (y - a.y) * 100 + "%";
    busy = true;
    hint.textContent = "Leyendo la selección…";
    try {
      const session = await loadLatin(),
        line = {
          a: a.y * photo.height,
          b: y * photo.height,
          groups: [{ l: a.x * photo.width, r: x * photo.width }],
        };
      const choices = new Set();
      for (let scale of [1, 1.15, 0.9]) {
        if (!dialog.isConnected) return;
        const v = await infer(session, photo, line, 0, 0, scale);
        let t = v.text.trim();
        if (v.score < 0.58 || !t) continue;
        if (field === 0) {
          if (!/^[\p{L} '-]+$/u.test(t)) continue;
          t = titleName(t);
        }
        if (field === 1 && !validRut(t)) continue;
        if (field === 4 && !/^\d{4,22}$/.test(t)) continue;
        if (field === 5 && !/^[\w.+-]+@[\w.-]+\.[a-z]{2,}$/i.test(t)) continue;
        choices.add(t);
      }
      hint.textContent = choices.size
        ? "Elige solo si coincide. Puedes seleccionar otra vez."
        : "Sin lectura clara. Vuelve a seleccionar o escribe el dato.";
      for (const t of choices) {
        let b = document.createElement("button");
        b.type = "button";
        b.textContent = t;
        b.className = "soft";
        b.onclick = () => {
          if (!dialog.isConnected) return;
          dialog.close();
          $("#f" + field).value = t;
          $("#f" + field).focus();
          const check = $("form input[type=checkbox]");
          if (check) check.checked = false;
        };
        area.appendChild(b);
      }
    } catch {
      hint.textContent = "No pude leer esta zona. Puedes escribir el dato.";
    } finally {
      busy = false;
    }
  };
}
