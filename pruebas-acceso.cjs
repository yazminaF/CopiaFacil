const fs = require("fs"),
  { JSDOM } = require("jsdom"),
  assert = require("assert/strict"),
  vm = require("vm"),
  { indexedDB } = require("fake-indexeddb");
const base = __dirname + "/app/src/main/assets/";
const d = new JSDOM(fs.readFileSync(base + "index.html", "utf8"), {
    runScripts: "outside-only",
    url: "https://appassets.androidplatform.net/index.html",
  }),
  w = d.window;
Object.assign(w, {
  TextEncoder,
  TextDecoder,
  scrollTo: () => {},
  structuredClone,
  URL,
  Blob,
  indexedDB,
});
Object.defineProperty(w, "crypto", { value: require("crypto").webcrypto });
for (const s of w.document.scripts)
  vm.runInContext(
    fs.readFileSync(base + s.src.split("/").pop(), "utf8"),
    d.getInternalVMContext(),
  );
const $ = (n) => w.document.querySelector(n);
const submit = async () => await $("form").onsubmit({ preventDefault() {} });
(async () => {
  assert(!$("form"));
  w.book(true);
  w.editNew();
  assert(!$("#f6") && !$("#f7"));
  $("#f0").value = "Ana Prueba";
  await submit();
  await w.saveRow();
  assert(!w.localStorage.vault.includes("Ana Prueba"));
  assert.equal(JSON.parse(w.localStorage.vault).mode, "device");
  await w.startAccess();
  w.book(true);
  assert($("main").textContent.includes("Ana Prueba"));
  w.settings();
  assert($("main").textContent.includes("Activar PIN"));
  w.pinForm("set");
  $("#pin").value = "0123";
  $("#again").value = "1234";
  await submit();
  assert($("#error").textContent);
  $("#again").value = "0123";
  await submit();
  assert(w.protectedMode());
  w.lock();
  $("#old").value = "1111";
  await submit();
  assert($("#error").textContent.includes("incorrecto"));
  $("#old").value = "0123";
  await submit();
  w.book(true);
  assert($("main").textContent.includes("Ana Prueba"));
  w.pinForm("change");
  $("#old").value = "0123";
  $("#pin").value = $("#again").value = "4321";
  await submit();
  w.lock();
  $("#old").value = "4321";
  await submit();
  assert(!$("#old"));
  w.pinForm("remove");
  $("#old").value = "1111";
  await submit();
  assert(w.protectedMode());
  $("#old").value = "4321";
  await submit();
  assert(!w.protectedMode());
  await w.startAccess();
  w.book(true);
  assert($("main").textContent.includes("Ana Prueba"));
  w.editNew(["Ana", "", "", "", "", "", "old", "obsolete"], "Texto", {
    photo: w.document.createElement("canvas"),
    note: "Revisar",
  });
  assert($("#f5") && !$("#f6"));
  assert(!$("main").textContent.includes("facturación"));
  console.log(
    "Acceso libre, PIN, error, desbloqueo, cambio, desactivación, persistencia y formulario OK",
  );
  w.close();
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
  w.close();
});
