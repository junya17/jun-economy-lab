const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
let nodes={};let localStorage={getItem:()=>null,setItem:()=>{}};
const context=vm.createContext({console,localStorage,window:{addEventListener(){},scrollTo(){}},location:{hash:'#overview'},document:{querySelector:s=>nodes[s]??={innerHTML:'',textContent:'',classList:{add(){},remove(){}}},addEventListener(){}},setTimeout,clearTimeout,Intl,URL,crypto:require('node:crypto').webcrypto});
vm.runInContext(fs.readFileSync('public/data.js','utf8'),context);context.LAB=context.window.LAB;
vm.runInContext(fs.readFileSync('public/app.js','utf8'),context);
for(const p of ['overview','market','news','saved','sim','learn','housing','data','article/a1']){context.location.hash='#'+p;vm.runInContext('route()',context);assert(nodes['#view'].innerHTML.length>50,p);assert(!nodes['#view'].innerHTML.includes('NaN'),p)}
for(const s of ['fx','mortgage','tariff','inflation','bond','gdp','profit','debt','population']){vm.runInContext('sim='+JSON.stringify(s)+'; page="sim";render()',context);assert(nodes['#view'].innerHTML.includes('計算結果'),s);assert(!nodes['#view'].innerHTML.includes('NaN'),s)}
assert.equal(vm.runInContext('payment(1200000,0,10)',context),10000);
assert.ok(vm.runInContext('bond(1000000,2,10,4)<bond(1000000,2,10,2)',context));
assert.equal(vm.runInContext('Math.round(bond(1000000,2,10,2))',context),1000000);
assert.ok(vm.runInContext('payment(35000000,2,35)>payment(35000000,.8,35)',context));
for (const l of ['quiz','cards','speaking']) {vm.runInContext('lesson="'+l+'";page="learn";render()',context);assert(nodes['#view'].innerHTML.length>100)}
console.log('Smoke checks passed: all pages, 9 simulations, bond/mortgage calculations, learning modes.');
