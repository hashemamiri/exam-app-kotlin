'use strict';
/* V405 — اقتصادِ پایهٔ ۱۱ (یازدهم معارف): track صریح «علوم و معارف اسلامی» در بانک g11،
   بدون عضویت انسانی در هیچ پایه؛ g10 فقط انسانی؛ کلید کش &e= نسخهٔ v2 روی هر دو پایه.
   رندر واقعی refbank.js روی ردیف‌های مصنوعیِ منطبق بر خروجی build. */
const fs=require('fs'),vm=require('vm'),assert=require('assert'),path=require('path');
const sourcePath=process.argv[2]||path.join(__dirname,'../site/src/refbank.js');
let source=fs.readFileSync(sourcePath,'utf8'),checks=0;function ok(v,m){assert(v,m);checks++;}
const start=source.indexOf('  var TRACK_ALIASES ='),end=source.indexOf('  var TYPES =',start);
ok(start>=0&&end>start,'actual helpers');
let ctx={};vm.createContext(ctx);vm.runInContext(source.slice(start,end),ctx);
const MAF='علوم و معارف اسلامی',BANK='economics-g10-1e4ac59b1902851b';
const g11={id:90001111,grade:11,track:MAF,subject:'اقتصاد',shared_bank:BANK,eligible_tracks:[MAF],chapter:'fixture',type_fa:'تستی'};
ok(ctx.rowTracks(g11).join('|')===MAF,'g11 explicit track');
for(const t of ['',MAF,'معارف','علوم و معارف'])ok(ctx.rowMatchesTrack(g11,t),'g11 matches '+t);
for(const t of ['انسانی','علوم انسانی','ادبیات و علوم انسانی','ریاضی فیزیک','علوم تجربی','هنرستان','عمومی'])ok(!ctx.rowMatchesTrack(g11,t),'g11 excluded '+t);
const g10={...g11,grade:10,track:'انسانی',eligible_tracks:['انسانی']};
ok(ctx.rowTracks(g10).join('|')==='انسانی','g10 explicit track');
for(const t of ['','انسانی','علوم انسانی','ادبیات و علوم انسانی'])ok(ctx.rowMatchesTrack(g10,t),'g10 matches '+t);
for(const t of [MAF,'معارف','علوم و معارف','ریاضی فیزیک','هنرستان'])ok(!ctx.rowMatchesTrack(g10,t),'g10 never '+t);
const legacy={...g11,track:'',eligible_tracks:['انسانی',MAF]};
for(const t of ['انسانی',MAF])ok(!ctx.rowMatchesTrack(legacy,t),'legacy marker never broadened '+t);
const legacy10={...g10,track:'',eligible_tracks:['انسانی',MAF]};
for(const t of ['انسانی',MAF])ok(!ctx.rowMatchesTrack(legacy10,t),'legacy g10 marker never broadened '+t);
/* UI: فیلتر پایه+رشته روی ردیف‌های واقعی‌شکل */
function node(){return {appendChild(){},addEventListener(){},remove(){},setAttribute(){}};}
const anchor='    load();\n  }';ok(source.split(anchor).length===2,'UI hook unique');
source=source.replace(anchor,'    root.__ui={st:st,filtered:filtered,subjectOptions:subjectOptions};\n  }');
source=source.replace('  root.RefBank = {','  root.__cacheTest={key:shardCacheKey,url:url};\n  root.RefBank = {');
let window={ExamSite:{el:node,fa:String,esc:String,toast(){}}};
vm.runInNewContext(source,{window,document:{body:node(),addEventListener(){}},console,Promise,setTimeout,clearTimeout,URL});
let id=88000000;
const g11rows=[],g10rows=[];
for(let i=0;i<100;i++)g11rows.push({...g11,id:id++});
for(let i=0;i<30;i++)g11rows.push({id:id++,grade:11,track:'ریاضی فیزیک',subject:'ریاضی',eligible_tracks:[]});
for(let i=0;i<50;i++)g10rows.push({...g10,id:id++});
for(let i=0;i<20;i++)g10rows.push({id:id++,grade:10,track:MAF,subject:'منطق دهم',eligible_tracks:[]});
window.RefBank.open({});
const ui=window.__ui;
/* load() همیشه ردیف‌های همان پایهٔ انتخاب‌شده را می‌آورد؛ filtered() پایه را دوباره نمی‌سنجد. */
ui.st.rows=g11rows;ui.st.grade=11;ui.st.track=MAF;ui.st.subject='';
ok(ui.filtered().length===100,'grade11 maf sees only g11 econ, got '+ui.filtered().length);
ok(ui.subjectOptions().includes('اقتصاد'),'economics subject under 11 maf');
ui.st.track='انسانی';ui.st.subject='';
ok(ui.filtered().length===0,'grade11 humanities sees zero');
ok(!ui.subjectOptions().includes('اقتصاد'),'no economics under 11 humanities');
ui.st.rows=g10rows;ui.st.grade=10;ui.st.track='انسانی';ui.st.subject='';
ok(ui.filtered().length===50,'grade10 humanities sees g10 econ, got '+ui.filtered().length);
ok(ui.subjectOptions().includes('اقتصاد'),'economics subject under 10 humanities');
ui.st.track=MAF;ui.st.subject='';
ok(ui.filtered().length===20&&ui.filtered().every(r=>r.subject!=='اقتصاد'),'grade10 maf keeps other subjects but zero economics, got '+ui.filtered().length);
ok(!ui.subjectOptions().includes('اقتصاد'),'no economics under 10 maf');
ui.st.track='';ui.st.subject='';
ok(ui.filtered().length===70,'grade10 all-tracks sees everything, got '+ui.filtered().length);
/* کلید کش: g11 &e=v2 بدون پارامترهای g10؛ g10 &e=v2؛ پایه‌های دیگر دست‌نخورده */
const kt=window.__cacheTest;
for(const p of ['catalog/g11-s1.json','questions/g11.json','questions/g11.idx.json','questions/g11.p1.json','questions/g11.p110.json']){
  const k=kt.key(p);
  ok(k.includes('&e=economics-g10-1e4ac59b1902851b-v2'),'g11 econ revision '+p);
  ok(!k.includes('&m=')&&!k.includes('&h=')&&!k.includes('&n='),'g11 keeps only econ params '+p);
  ok(kt.url(p).endsWith(k),'cache and network agree '+p);
}
for(const p of ['catalog/g10.json','catalog/g10-s13.json','questions/g10.idx.json']){
  const k=kt.key(p);
  ok(k.includes('&e=economics-g10-1e4ac59b1902851b-v2'),'g10 econ v2 '+p);
  ok(k.includes('&h=humanities-2d54f212b684d5c3-v1'),'g10 keeps humanities '+p);
}
for(const p of ['catalog/g1.json','catalog/g9.json','questions/g100.json','images/g10.webp'])
  ok(!kt.key(p).includes('&e='),'other grades untouched '+p);
console.log(JSON.stringify({status:'PASS',checks,g11_rows:100,g10_rows:50,grade11_maf_only:true,network_calls:0}));
