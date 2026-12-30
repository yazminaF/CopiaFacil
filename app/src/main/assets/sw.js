const cache = "cf-7",
  files =
    "index.html icon.png access.js codes.js screen.js suggestions.js retry.js latin.js latin.onnx ort.wasm.min.js ort-wasm-simd-threaded.mjs ort-wasm-simd-threaded.wasm digits.js scan.js main.js lucide.min.js qrcode.js jsQR.js tesseract.min.js worker.min.js core.js spa.traineddata pdf.min.mjs pdf.worker.min.mjs manifest.webmanifest".split(
      " ",
    );
self.oninstall = (e) =>
  e.waitUntil(caches.open(cache).then((c) => c.addAll(files)));
self.onfetch = (e) => {
  let u = new URL(e.request.url);
  if (
    u.origin === location.origin &&
    e.request.method === "GET" &&
    (u.pathname === "/" || files.includes(u.pathname.slice(1)))
  )
    e.respondWith(
      caches
        .match(u.pathname === "/" ? "index.html" : e.request)
        .then((r) => r || fetch(e.request)),
    );
};
