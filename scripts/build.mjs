import fs from 'node:fs';
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8'};
fs.rmSync('dist',{recursive:true,force:true});fs.mkdirSync('dist/server',{recursive:true});fs.mkdirSync('dist/.openai',{recursive:true});
let assets={};for(const n of fs.readdirSync('public')){const ext=n.slice(n.lastIndexOf('.'));if(types[ext])assets['/'+n]=[types[ext],fs.readFileSync('public/'+n,'utf8')]}
let source=fs.readFileSync('worker/index.js','utf8').replace("import { assets } from './assets.js';",'const assets = '+JSON.stringify(assets)+';');
fs.writeFileSync('dist/server/index.js',source);fs.copyFileSync(fs.existsSync('.openai/hosting.json') ? '.openai/hosting.json' : 'hosting.example.json','dist/.openai/hosting.json');
