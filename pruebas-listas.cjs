const fs = require("fs"),
  { JSDOM } = require("jsdom"),
  assert = require("assert/strict"),
  vm = require("vm");
const base = __dirname + "/app/src/main/assets/";
let d = new JSDOM(fs.readFileSync(base + "index.html", "utf8"), {
  runScripts: "outside-only",
  url: "https://appassets.androidplatform.net/index.html",
});
let w = d.window;
Object.assign(w, {
  TextEncoder,
  TextDecoder,
  scrollTo: () => {},
  structuredClone,
  URL,
  Blob,
});
for (let s of w.document.scripts)
  vm.runInContext(
    fs.readFileSync(base + s.src.split("/").pop(), "utf8"),
    d.getInternalVMContext(),
  );
let $ = (n) => w.document.querySelector(n);
function select(i, q, name) {
  let field = $("#f" + i);
  field.focus();
  field.value = q;
  field.dispatchEvent(new w.Event("input", { bubbles: true }));
  let option = [...$("#choices" + i).children].find(
    (b) => b.textContent === name,
  );
  assert(option, name);
  option.click();
  assert.equal(field.value, name);
  assert($("#choices" + i).hidden);
}
w.readMenu();
w.editNew();
select(2, "ita", "Banco Itaú");
select(3, "rut", "CuentaRUT");
assert.equal($("#f2").value, "Banco Itaú");
select(3, "cte", "Cuenta Corriente");
select(3, "vis", "Cuenta Vista");
select(2, "estado", "BancoEstado");
select(2, "chile", "Banco de Chile");
w.editNew([], "Texto", {
  photo: w.document.createElement("canvas"),
  note: "Revisar",
});
select(3, "cuenta rut", "CuentaRUT");
assert.equal($("#f2").value, "BancoEstado");
assert.equal($("#f4").value, "");
$("#f2").value = "Otro banco";
$("#f2").dispatchEvent(new w.Event("input", { bubbles: true }));
assert($("#choices2").hidden);
assert.equal($("#f2").value, "Otro banco");
w.close();
console.log("Pruebas de listas correctas");
