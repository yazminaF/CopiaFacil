// Localizar una hoja clara y separar sus renglones sin subir la foto.
function bands(values, min, gap = 1) {
  let out = [],
    last = -100;
  values.forEach((n, i) => {
    if (n < min) return;
    if (i - last > gap + 1) out.push([i, i]);
    else out.at(-1)[1] = i;
    last = i;
  });
  return out;
}
function preparePaper(canvas, level = 0.7) {
  const w = canvas.width,
    h = canvas.height,
    pixels = canvas.getContext("2d").getImageData(0, 0, w, h).data;
  const g = new Uint8Array(w * h),
    hist = new Uint32Array(256);
  for (let i = 0; i < g.length; i++) {
    g[i] = (pixels[i * 4] * 3 + pixels[i * 4 + 1] * 6 + pixels[i * 4 + 2]) / 10;
    hist[g[i]]++;
  }
  let q = 255,
    n = 0;
  while (q > 0 && (n += hist[q]) < w * h * 0.15) q--;
  const rows = new Uint32Array(h),
    cols = new Uint32Array(w),
    cut = q * 0.77;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (g[y * w + x] > cut) {
        rows[y]++;
        cols[x]++;
      }
  let largest = (v) =>
    bands(v, 0.32 * (v === rows ? w : h), 3).sort(
      (a, b) => b[1] - b[0] - a[1] + a[0],
    )[0];
  let [top, bottom] = largest(rows) || [0, h - 1];
  if (bottom - top < h * 0.25) {
    top = 0;
    bottom = h - 1;
  }
  const ink = new Uint8Array(w * h),
    density = new Uint32Array(h);
  for (let y = top; y <= bottom; y++) {
    let l = 0,
      r = w - 1;
    if (bottom - top < h * 0.96) {
      while (l < w && g[y * w + l] < cut) l++;
      while (r > l && g[y * w + r] < cut) r--;
      l += 8;
      r -= 8;
    }
    for (let x = l; x <= r; x++)
      if (g[y * w + x] < q * level) {
        ink[y * w + x] = 1;
        density[y]++;
      }
  }
  const lines = bands(density, Math.max(3, w * 0.003), 4)
    .filter(([a, b]) => b - a > 8 && b - a < h * 0.2)
    .map(([a, b]) => {
      let counts = new Uint16Array(w);
      for (let y = a; y <= b; y++)
        for (let x = 0; x < w; x++) counts[x] += ink[y * w + x];
      let groups = bands(counts, 1, 0)
        .map(([l, r]) => {
          let t = b,
            u = a;
          for (let y = a; y <= b; y++)
            for (let x = l; x <= r; x++)
              if (ink[y * w + x]) {
                t = Math.min(t, y);
                u = Math.max(u, y);
              }
          return { l, r, t, u, width: r - l + 1, height: u - t + 1 };
        })
        .filter((o) => o.height >= 3 && o.width >= 2);
      return { a, b, groups };
    })
    .filter((o) => o.groups.length);
  let clean = document.createElement("canvas");
  clean.width = w;
  clean.height = bottom - top + 1;
  let ctx = clean.getContext("2d"),
    im = ctx.createImageData(w, clean.height);
  for (let i = 0; i < im.data.length; i += 4) {
    im.data[i] =
      im.data[i + 1] =
      im.data[i + 2] =
        ink[top * w + i / 4] ? 0 : 255;
    im.data[i + 3] = 255;
  }
  ctx.putImageData(im, 0, 0);
  return { lines, ink, w, h, clean, top, bottom };
}
function predict(input) {
  let off = 0;
  for (let size of [128, 64, 10]) {
    let out = new Float32Array(size);
    for (let x of input) {
      if (x) for (let j = 0; j < size; j++) out[j] += x * digitWeights[off + j];
      off += size;
    }
    for (let j = 0; j < size; j++) {
      out[j] += digitWeights[off++];
      if (size !== 10) out[j] = Math.max(0, out[j]);
    }
    input = out;
  }
  let mx = Math.max(...input),
    probs = input.map((x) => Math.exp(x - mx)),
    sum = probs.reduce((a, b) => a + b, 0);
  return probs.map((x) => x / sum);
}
function readDigit({ ink, w }, o) {
  let sums = Array(10).fill(0);
  for (let skew of [-0.13, 0, 0.13])
    for (let scale of [18, 21]) {
      let s = scale / Math.max(o.width, o.height),
        cx = 0,
        cy = 0,
        pts = [];
      for (let y = o.t; y <= o.u; y++)
        for (let x = o.l; x <= o.r; x++)
          if (ink[y * w + x]) {
            cx += x;
            cy += y;
            pts.push([x, y]);
          }
      cx /= pts.length;
      cy /= pts.length;
      let input = new Float32Array(784);
      for (let [x, y] of pts) {
        let dx = (x - cx + (y - cy) * skew) * s + 13.5,
          dy = (y - cy) * s + 13.5;
        for (let i = Math.floor(dx) - 1; i <= dx + 2; i++)
          for (let j = Math.floor(dy) - 1; j <= dy + 2; j++)
            if (i >= 0 && j >= 0 && i < 28 && j < 28)
              input[j * 28 + i] +=
                s *
                s *
                0.68 *
                Math.exp(-((i - dx) ** 2 + (j - dy) ** 2) * 0.85);
      }
      let p = predict(input.map((x) => Math.min(1, x * 1.6)));
      p.forEach((x, i) => (sums[i] += x / 6));
    }
  return sums.map((p, d) => ({ p, d })).sort((a, b) => b.p - a.p);
}
// Se exige la estructura con dos puntos y guion. No completar cifras ausentes.
function readPaperRut(p) {
  const found = new Set();
  for (let { groups } of p.lines) {
    if (groups.length < 11 || groups.length > 20) continue;
    for (let size of [11, 12]) {
      let seq = groups.slice(-size);
      if (seq.length !== size) continue;
      const mid = seq.map((o) => o.height).sort((a, b) => a - b)[
        Math.floor(size / 2)
      ];
      if (mid < 16) continue;
      let digits = [],
        ok = true;
      for (let i = 0; i < size; i++) {
        let o = seq[i];
        if ([size - 10, size - 6, size - 2].includes(i)) {
          if (o.height > mid * 0.46 || o.width > mid * 0.85) ok = false;
        } else {
          if (
            o.height < mid * 0.53 ||
            o.height > mid * 1.85 ||
            o.width > mid * 1.35
          )
            ok = false;
          digits.push(o);
        }
      }
      if (!ok) continue;
      let predictions = digits.map((o) => readDigit(p, o));
      if (predictions.some((v) => v[0].p < 0.36)) continue;
      let body = predictions
        .slice(0, -1)
        .map((v) => v[0].d)
        .join("");
      let last = predictions.at(-1);
      // Solo considerar alternativas del verificador visibles en la propia imagen.
      for (let choice of last.slice(0, 2)) {
        if (choice.p < 0.32) continue;
        let rut = body + "-" + choice.d;
        if (validRut(rut)) found.add(rut);
      }
    }
  }
  return [...found];
}
function scanNumbers(canvas, paper) {
  const votes = new Map();
  for (let threshold of [0.7, 0.66, 0.73, 0.68, 0.75]) {
    let results = readPaperRut(
      threshold === 0.7 ? paper : preparePaper(canvas, threshold),
    );
    if (results.length > 1) return "";
    for (let r of results) votes.set(r, (votes.get(r) || 0) + 1);
  }
  let [first] = votes;
  return votes.size === 1 && first[1] >= 2 ? first[0] : "";
}
function compactRut(s) {
  return s.replace(/[^0-9kK]/g, "").toUpperCase();
}
function rutAccount(s) {
  return compactRut(s).slice(0, -1);
}
function checkAccount(a) {
  return (
    /^(cuenta|cta)\.?\s*rut$/i.test(a[3].trim()) &&
    validRut(a[1]) &&
    a[4] &&
    a[4].replace(/[.\s-]/g, "") !== rutAccount(a[1])
  );
}
function suggestAccount() {
  let s = $("#f1").value;
  if (!validRut(s)) return toast("Primero revisa el RUT");
  if ($("#f2").value && !/^banco\s*estado$/i.test($("#f2").value.trim()))
    return toast("Revisa el banco antes de continuar");
  if ($("#f3").value && !/^(cuenta|cta)\.?\s*rut$/i.test($("#f3").value.trim()))
    return toast("Revisa el tipo de cuenta");
  if ($("#f4").value && $("#f4").value.replace(/[.\s-]/g, "") !== rutAccount(s))
    return toast("El número leído es distinto. Revísalo primero.");
  $("#f2").value = "BancoEstado";
  $("#f3").value = "CuentaRUT";
  $("#f4").value = rutAccount(s);
  toast("Número obtenido del RUT. Compruébalo con la foto.");
}
