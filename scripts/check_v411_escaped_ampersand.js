'use strict';
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert');
const root=path.join(__dirname,'..');
function engine(src){const end=src.indexOf('   QMF — Question Math Field');assert(end>0);const ctx={window:{},document:{getElementById:()=>true},setTimeout(){},clearTimeout(){}};vm.runInNewContext(src.slice(0,src.lastIndexOf('/*',end)),ctx);return ctx.window.mathToHtml;}
const render=engine(fs.readFileSync(path.join(root,'app/src/main/assets/print/web/math_host.js'),'utf8'));
const cases=[
 String.raw`\begin{array}{c}x=(\begin{array}{c}5\\3\end{array})=10\\y=(\begin{array}{c}4\\2\end{array})=6\end{array}\Rightarrow n=16`,
 String.raw`\begin{matrix}a&\begin{matrix}b&c\\d&e\end{matrix}\\f&g\end{matrix}`,
 String.raw`\begin{cases}x=\begin{array}{c}1\\2\end{array}\\y=3\end{cases}`,
 String.raw`\begin{array}{c}1\\2\end{array}`,
 String.raw`\begin{array}{c}x \lt P \\ y \Rightarrow k\end{array}`,
 String.raw`\sqrt[{\large \text{5}}]{x}`,
 String.raw`\frac{1}{2}+\sqrt{x^2}+\lt+\gt`,
 String.raw`\begin{matrix}\begin{matrix}\begin{matrix}1\\2\end{matrix}\\3\end{matrix}\\4\end{matrix}`
];
for(const s of cases){let h=render(s);assert(!/\\(?:begin|end)\b/.test(h),s);assert(!/class="munk"/.test(h),s);assert(h.includes('mathx'),s);}
assert((render(cases[0]).match(/<table>/g)||[]).length===3,'outer array and two nested arrays');
assert((render(cases[1]).match(/<table>/g)||[]).length===2,'outer matrix and nested matrix');
assert(render(cases[0]).includes('16'),'suffix preserved');
const literal=render(String.raw`\begin{matrix}a\&b&c\\d&e\end{matrix}`);assert(!literal.includes('munk'));assert(literal.includes('&amp;'));assert((literal.match(/<td>/g)||[]).length===4);
let report={status:'PASS',kind:'ACTUAL_PRODUCTION_NESTED_ENVIRONMENT_RENDERER',regression_cases:cases.length,remote_writes:0};
if(process.argv[2]){
 const items=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));let nested=0,changed=0,unchanged=0,unknown={};
 const before=process.argv[3]?engine(fs.readFileSync(process.argv[3],'utf8')):null;
 for(const item of items){const s=item.tex,h=render(s);let begins=[...s.matchAll(/\\begin\{/g)].length;
  if(begins>1){nested++;assert(!/\\(?:begin|end)\b/.test(h),'unparsed environment '+JSON.stringify(item));}
  if(before){let old=before(s);if(old!==h){changed++;assert(/\\&/.test(s),'unrelated formula changed: '+JSON.stringify(item));}else unchanged++;}
  for(const m of h.matchAll(/class="munk">([^<]*)/g))unknown[m[1]]=(unknown[m[1]]||0)+1;
 }
 Object.assign(report,{source_formula_bodies:items.length,multi_environment_formulas:nested,changed_renderings:changed,unchanged_renderings:unchanged,unknown_command_inventory:unknown});
}
console.log(JSON.stringify(report));
