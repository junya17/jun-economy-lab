import { assets } from './assets.js';
const headers={'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'};
const reply=(obj,status=200)=>new Response(JSON.stringify(obj),{status,headers});
const dateOk=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d;
const str=(v,n)=>typeof v==='string'&&v.trim().length>0&&v.length<=n;
function safeURL(u){try{const v=new URL(u);return v.protocol==='https:'&&!v.username&&!v.password}catch{return false}}
async function cleanEdition(input){
 if(!input||!dateOk(input.date)||!Array.isArray(input.articles)||input.articles.length>5||input.articles.length===0)throw Error('date (YYYY-MM-DD) and 1–5 articles are required');
 let seen=new Set(),articles=[];
 for(const a of input.articles){
  if(!a||!['title','ja','category','region','date','body','translation','grammar','impact','source','url'].every(k=>str(a[k],k==='body'||k==='translation'?6000:1500))||!dateOk(a.date)||!safeURL(a.url)||!Array.isArray(a.vocab)||!a.vocab.length||a.vocab.length>12||!a.vocab.every(v=>Array.isArray(v)&&v.length===3&&v.every(t=>str(t,500))))throw Error('Invalid article: include title, ja, category, region, date, body, translation, grammar, impact, source, https url, vocab triples');
  const u=new URL(a.url);u.hash='';const normalizedTitle=a.title.trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ');
  if(seen.has(normalizedTitle))continue;seen.add(normalizedTitle);
  const identity=a.date+'|'+normalizedTitle;
  const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(identity)))).slice(0,12).map(x=>x.toString(16).padStart(2,'0')).join('');
  articles.push({...Object.fromEntries(['title','ja','category','region','date','body','translation','grammar','impact','source','vocab'].map(k=>[k,a[k]])),url:u.href,id:'daily-'+digest,minutes:Math.max(2,Math.ceil(a.body.split(/\s+/).length/120)+2),daily:true,edition:input.date});
 }
 return {date:input.date,articles};
}
async function readEditions(bucket,limit=14){
 const list=await bucket.list({prefix:'edition/',limit:1000});const keys=list.objects.map(x=>x.key).filter(x=>/^edition\/\d{4}-\d{2}-\d{2}\.json$/.test(x)).sort().reverse().slice(0,limit);
 let editions=[];for(let k of keys){const obj=await bucket.get(k);if(obj)editions.push(await obj.json())}return editions;
}
async function writeEdition(bucket,input){const ed=await cleanEdition(input);const key='edition/'+ed.date+'.json';await bucket.put(key,JSON.stringify(ed),{httpMetadata:{contentType:'application/json'}});const saved=await bucket.get(key);const verified=await saved.json();return {date:ed.date,count:verified.articles.length,ids:verified.articles.map(a=>a.id)}}
async function checkWriter(bucket){const key='system/writer-health.json';const probe={health:'ok',checkedAt:new Date().toISOString(),nonce:crypto.randomUUID()};await bucket.put(key,JSON.stringify(probe));const obj=await bucket.get(key);const actual=await obj.json();if(actual.nonce!==probe.nonce)throw Error('Writer readback mismatch');return {ok:true,checkedAt:actual.checkedAt};}
const articleSchema={type:'object',required:['title','ja','category','region','date','body','translation','grammar','impact','source','url','vocab'],properties:Object.fromEntries(['title','ja','category','region','date','body','translation','grammar','impact','source','url'].map(k=>[k,{type:'string'}]).concat([['vocab',{type:'array',items:{type:'array',items:{type:'string'},minItems:3,maxItems:3}}]]))};
const toolList=[{name:'list_economy_editions',description:'Read recent published economic English news editions with article sources.',inputSchema:{type:'object',properties:{limit:{type:'integer',minimum:1,maximum:30}}}},{name:'publish_economy_edition',description:'Validate and save a dated curated world economy English news edition, replacing that date atomically. Read back the stored articles. Only publish researched, sourced content.',inputSchema:{type:'object',required:['date','articles'],properties:{date:{type:'string'},articles:{type:'array',minItems:1,maxItems:5,items:articleSchema}}}},{name:'verify_economy_writer',description:'Persist and read back a separate health-check record without adding news.',inputSchema:{type:'object',properties:{}}}];
async function mcp(request,env){let req;try{req=await request.json()}catch{return reply({jsonrpc:'2.0',id:null,error:{code:-32700,message:'Parse error'}},400)}
 const ok=result=>reply({jsonrpc:'2.0',id:req.id??null,result});
 const fail=(code,message)=>reply({jsonrpc:'2.0',id:req.id??null,error:{code,message}});
 if(req.method==='server/discover')return ok({supportedVersions:['2026-07-28'],capabilities:{tools:{}}});
 if(req.method==='initialize')return ok({protocolVersion:req.params?.protocolVersion||'2025-03-26',capabilities:{tools:{}},serverInfo:{name:'jun-economy-lab',version:'2.0.0'}});
 if(req.method==='notifications/initialized')return new Response(null,{status:202});
 if(req.method==='tools/list')return ok({tools:toolList});
 if(req.method==='tools/call'){try{let data;const a=req.params?.arguments||{};switch(req.params?.name){case 'list_economy_editions':data=await readEditions(env.BUCKET,Math.min(30,Math.max(1,Number(a.limit)||14)));break;case 'publish_economy_edition':data=await writeEdition(env.BUCKET,a);break;case 'verify_economy_writer':data=await checkWriter(env.BUCKET);break;default:return fail(-32601,'Unknown tool')}return ok({content:[{type:'text',text:JSON.stringify(data)}]});}catch(e){return ok({content:[{type:'text',text:String(e.message)}],isError:true})}}
 return fail(-32601,'Method not found');}
export default {async fetch(request,env){
 const url=new URL(request.url),p=url.pathname;
 try{
  if(p==='/mcp'&&request.method==='POST')return mcp(request,env);
  if(p==='/api/editions'&&request.method==='GET')return reply({editions:await readEditions(env.BUCKET)});
  if(p==='/api/editions'&&request.method==='POST'){if(!request.headers.get('content-type')?.includes('application/json'))return reply({error:'JSON required'},415);let raw=await request.text();if(raw.length>220000)return reply({error:'Request too large'},413);return reply(await writeEdition(env.BUCKET,JSON.parse(raw)))}
  if(p==='/api/verify-writer'&&request.method==='POST'){if(!request.headers.get('content-type')?.includes('application/json'))return reply({error:'JSON required'},415);return reply(await checkWriter(env.BUCKET))}
  if(request.method!=='GET'&&request.method!=='HEAD')return reply({error:'Method not allowed'},405);
  const asset=assets[p==='/'?'/index.html':p];if(!asset)return new Response('Not found',{status:404});
  return new Response(request.method==='HEAD'?null:asset[1],{headers:{'content-type':asset[0],'cache-control':'no-cache','x-content-type-options':'nosniff','content-security-policy':"default-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'self'; form-action 'self'"}});
 }catch(e){return reply({error:request.method==='POST'?String(e.message):'Data unavailable'},request.method==='POST'?400:503)}
}};
