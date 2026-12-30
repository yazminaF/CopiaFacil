const {createCanvas}=require('@napi-rs/canvas'),fs=require('fs'),assert=require('assert/strict'),aDir=__dirname+'/app/src/main/assets/',qrcode=require(aDir+'qrcode.js'),jsQR=require(aDir+'jsQR.js'),document={createElement:()=>createCanvas(1,1)}
let main=fs.readFileSync(aDir+'main.js','utf8')
const fields=JSON.parse(main.slice(main.indexOf('[',main.indexOf('fields =')),main.indexOf(']',main.indexOf('fields ='))+1).replace(/,\s*\]/,']'))
eval(fs.readFileSync(aDir+'codes.js','utf8')+`
let count=0
for(let a of [['María Ñúñez','12.345.678-5','BancoEstado','CuentaRUT','12345678','maria+1@example.com'],['Ana','11.111.111-1','Banco de Chile','Corriente','0001234567',''],['Álex Pérez','','','','','']]){
const t=a.map((x,i)=>x?fields[i]+': '+x:'').filter(Boolean).join('\\n')
const q=makeCode(t)
assert.equal(decodeCode(q,false),t)
for(let [width,angle] of [[310,0],[500,.2],[630,Math.PI/2],[380,-.08]]){
let c=createCanvas(900,1600),g=c.getContext('2d')
g.fillStyle='#fed';g.fillRect(0,0,c.width,c.height);g.translate(440,800);g.rotate(angle);g.drawImage(q,-width/2,-width/2,width,width)
assert.deepEqual(codeFields(decodeCode(c)),a);count++
}
let old='CF1:'+encodeURIComponent(JSON.stringify(a.slice(0,6)))
assert.deepEqual(codeFields(decodeCode(makeCode(old))),a.slice(0,6));count++
}
console.log(count+' pruebas QR correctas')
`)
