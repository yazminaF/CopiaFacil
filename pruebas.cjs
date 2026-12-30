const fs = require("fs"),
  assert = require("node:assert/strict");
const read = (n) =>
  fs.readFileSync(__dirname + "/app/src/main/assets/" + n + ".js", "utf8");
let src = read("main"),
  values,
  editNew = (a) => (values = a),
  fields = [
    "Nombre",
    "RUT",
    "Banco",
    "Tipo de cuenta",
    "N.º de cuenta",
    "Correo",
    "Dirección de despacho",
    "Datos de facturación",
  ],
  list = [];
eval(
  read("screen") +
    "\n" +
    read("suggestions") +
    "\n" +
    read("scan") +
    src.slice(src.indexOf("function validRut"), src.indexOf("function edit(")) +
    src.slice(
      src.indexOf("function parseText"),
      src.indexOf("function pick("),
    ) +
    `
assert(validRut('12.345.678-5'))
assert(!validRut('12.345.678-0'))
parseText('CopiaFacil_0.4.apk\\nAPK 13 MB\\nNombre: Ana Soto\\nRUT: 12.345.678-5\\nBanco: BancoEstado\\n_Vipode cuenta: CuentaRUT |\\nM2 de cuenta: 12345678 GS E\\nCopiaFacil_0.5.apk',{hand:true})
assert.deepEqual(values.slice(0,6),['Ana Soto','12.345.678-5','BancoEstado','CuentaRUT','12345678',''])
parseText('Nombre: Ana Soto\\nRUT: 12.345.678-5\\nBanco: BancoEstado\\nRUT: 11.111.111-1')
assert(!values.some(Boolean))
parseText('Ana Soto\\n12.345.678-5\\nBancoEstado\\nCuentaRUT\\n12345678\\nana@example.com')
assert.deepEqual(values.slice(0,6),['Ana Soto','12.345.678-5','BancoEstado','CuentaRUT','12345678','ana@example.com'])
assert(!checkAccount(values))
values[4]='00001234'
assert(checkAccount(values))
parseText('Cuenta RUT\\n12345678')
assert.equal(values[1],'')
assert.equal(values[4],'12345678')
parseText('RUT: 12.345.678-5',{rut:'11111111-1',hand:true})
assert.equal(values[1],'')
assert.equal(values[4],'')
parseText('RUT: 12.345.678-5',{multiple:true,hand:true})
assert.equal(values[1],'')
console.log("Pruebas correctas")
`,
);
