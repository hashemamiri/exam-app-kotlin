'use strict';
const fs=require('fs'),vm=require('vm'),assert=require('assert'),path=require('path');
let source=fs.readFileSync(path.join(__dirname,'../site/src/refbank.js'),'utf8'),checks=0;
const ok=(v,m)=>{assert(v,m);checks++;};
const node=()=>({appendChild(){},addEventListener(){},remove(){},setAttribute(){}});
source=source.replace('    load();\n  }','    root.__ui={st:st,filtered:filtered,subjectOptions:subjectOptions};\n  }');
source=source.replace('  root.RefBank = {','  root.__contract={draft:draft,matches:rowMatchesTrack,key:shardCacheKey};\n  root.RefBank = {');
let window={ExamSite:{el:node,fa:String,esc:String,toast(){}}};
vm.runInNewContext(source,{window,document:{body:node(),addEventListener(){}},console,Promise,setTimeout,clearTimeout,URL});
const c=window.__contract,row={id:407000001,grade:11,track:'ریاضی فیزیک',subject:'حسابان (۱)',shared_bank:'calculus-g11-9db169923c1bc3ab',eligible_tracks:['ریاضی فیزیک'],chapter:'fixture',type:'multiple',type_fa:'تستی'};
for(const t of ['','ریاضی فیزیک'])ok(c.matches(row,t),'math '+t);
for(const t of ['انسانی','علوم تجربی','تجربی','علوم و معارف اسلامی','معارف','هنرستان'])ok(!c.matches(row,t),'excluded '+t);
for(const p of ['catalog/g11.json','catalog/g11-s1.json','catalog/g11-s2.json','questions/g11.json','questions/g11.idx.json','questions/g11.p111.json','questions/g11.p592.json']){ok(c.key(p).includes('&s=calculus-g11-9db169923c1bc3ab-v1'),'g11 new key');ok(c.key(p).includes('&e=economics-g10-1e4ac59b1902851b-v2'),'econ retained');}
for(const p of ['catalog/g10.json','questions/g10.idx.json','catalog/g9.json','questions/g110.json','images/g11.png'])ok(!c.key(p).includes('&s='),'other grades unchanged');
window.RefBank.open({});const ui=window.__ui;
const rows=process.argv[2]?JSON.parse(fs.readFileSync(process.argv[2],'utf8')):Array.from({length:24059},(_,i)=>({...row,id:407000001+i}));
const econ=Array.from({length:5468},(_,i)=>({id:90000000+i,grade:11,track:'علوم و معارف اسلامی',subject:'اقتصاد',eligible_tracks:['علوم و معارف اسلامی'],type_fa:'تستی',chapter:'econ'}));
ui.st.rows=rows.concat(econ);ui.st.grade=11;ui.st.track='';ui.st.subject='';ok(ui.filtered().length===29527,'g11 total incl notes');
ui.st.track='ریاضی فیزیک';ok(ui.filtered().length===24059,'math count');ok(ui.subjectOptions().includes('حسابان (۱)'),'calculus visible');ok(!ui.subjectOptions().includes('اقتصاد'),'economics not under math');
ui.st.track='علوم و معارف اسلامی';ok(ui.filtered().length===5468,'economics preserved');ok(ui.subjectOptions().includes('اقتصاد'),'econ visible');ok(!ui.subjectOptions().includes('حسابان (۱)'),'no calculus in Islamic studies');
for(const t of ['علوم تجربی','انسانی','هنرستان']){ui.st.track=t;ok(ui.filtered().length===0,'other track zero '+t);}
console.log(JSON.stringify({status:'PASS',checks,records:rows.length,existing_economics:econ.length,network_calls:0}));
{
 const payloadFile=process.argv[3]||path.join(__dirname,'../app/src/test/resources/v407_calculus_payloads.json');
 const qs=JSON.parse(fs.readFileSync(payloadFile,'utf8'));let mc=0,notes=0,shapes={},manualTypes={};
 for(const p of Object.values(qs)){
  const d=c.draft(p,true),noAnswer=c.draft(p,false);
  ok(d.options.length===p.options.length,'option count '+p.id);
  ok(d.correctIndex===p.correct_index,'key '+p.id);
  ok(d.images.length<=8&&d.answerImages.length<=12,'image caps '+p.id);
  const imgs=h=>Array.from((h||'').matchAll(/<img[^>]+src="([^"]+)"/g),m=>m[1]);
  const uniq=a=>Array.from(new Set(a));
  ok(d.images.join('|')===uniq(imgs(p.q_html)).join('|'),'all stem images '+p.id);
  ok(d.answerImages.join('|')===uniq(imgs(p.answer_html)).join('|'),'all answer images '+p.id);
  ok(d.optionImages.join('|')===(p.type==='multiple'?p.option_images:[]).join('|'),'option role '+p.id);
  ok(noAnswer.answerImages.length===0&&!noAnswer.answerExplanation,'exclude answer '+p.id);
  ok(!/\\\(|\\\[/.test(d.text+d.options.join('')+d.answerExplanation),'formula token conversion '+p.id);
  if(p.type==='multiple'){mc++;shapes[p.options.length]=(shapes[p.options.length]||0)+1;ok(d.correctIndex>=0&&d.correctIndex<d.options.length,'valid key');}
  else {ok(d.type==='essay'&&d.correctIndex===null&&!d.expectedText,'manual no invented key');manualTypes[p.type_fa]=(manualTypes[p.type_fa]||0)+1;}
  if(p.type_fa==='درسنامه'){notes++;ok(!d.answerExplanation&&d.correctIndex===null,'notes no auto answer');}
 }
 ok(notes>0&&shapes[3]>0&&shapes[4]>0&&shapes[5]>0,'real-source fixtures cover notes and 3/4/5 choices');
 if(process.argv[3]){ok(mc===20343&&notes===82,'source totals');ok(shapes[3]===2&&shapes[4]===20254&&shapes[5]===87,'3/4/5 choices preserved');}
 console.log(JSON.stringify({status:'PASS',kind:'actual_source_to_exam_draft',records:Object.keys(qs).length,checks,mc,notes,shapes,manualTypes,network_calls:0}));
}
