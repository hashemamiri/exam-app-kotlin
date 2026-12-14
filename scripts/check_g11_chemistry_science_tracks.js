'use strict';
const fs=require('fs'),vm=require('vm'),assert=require('assert'),path=require('path');
let src=fs.readFileSync(path.join(__dirname,'../site/src/refbank.js'),'utf8'),checks=0;
const ok=(v,m)=>{assert(v,m);checks++;};
const node=()=>({appendChild(){},addEventListener(){},remove(){},setAttribute(){}});
const anchor='    load();\n  }';ok(src.split(anchor).length===2,'unique UI hook');
src=src.replace(anchor,'    root.__statisticsUI={st:st,filtered:filtered,subjectOptions:subjectOptions};\n  }');
src=src.replace('  root.RefBank = {','  root.__statisticsContract={key:shardCacheKey,matches:rowMatchesTrack,draft:draft};\n  root.RefBank = {');
const window={ExamSite:{el:node,fa:String,esc:String,toast(){}}};
vm.runInNewContext(src,{window,document:{body:node(),addEventListener(){}},console,Promise,setTimeout,clearTimeout,URL});
const c=window.__statisticsContract;
const row={id:414000001,grade:11,track:'علوم تجربی',subject:'شیمی (۲)',shared_bank:'chemistry-science-g11-d26bc2ea1fc73ebb',eligible_tracks:['علوم تجربی'],type:'multiple',type_fa:'تستی',chapter:'fixture'};
for(const t of ['','علوم تجربی','تجربی'])ok(c.matches(row,t),'science '+t);
for(const t of ['ریاضی فیزیک','انسانی','علوم و معارف اسلامی','معارف','هنرستان','عمومی'])ok(!c.matches(row,t),'excluded '+t);
for(const p of ['catalog/g11.json','catalog/g11-s6.json','questions/g11.json','questions/g11.idx.json','questions/g11.p1255.json','questions/g11.p1639.json']){const k=c.key(p);for(const x of ['&k=chemistry-science-g11-d26bc2ea1fc73ebb-v1','&y=biology-science-g11-e95aeee5ca1c6e1d-v1','&u=math-science-g11-578deb98d4cfef4b-v1','&b=physics-science-g11-e353d351b2c51fcb-v1','&z=statistics-g11-602a47045cd439b0-v1','&p=physics-g11-8a603abd1dc64308-v1','&j=geometry-g11-75b086057db46e22-v1','&s=calculus-g11-9db169923c1bc3ab-v1','&e=economics-g10-1e4ac59b1902851b-v2'])ok(k.includes(x),'revision preserved '+x);}
for(const p of ['catalog/g10.json','questions/g10.idx.json','catalog/g9.json','questions/g110.json','images/g11.png'])ok(!c.key(p).includes('&k=chemistry-science-g11-d26bc2ea1fc73ebb-v1'),'no other grade cache change');
window.RefBank.open({});const ui=window.__statisticsUI;
const rows=process.argv[2]?JSON.parse(fs.readFileSync(process.argv[2],'utf8')):Array.from({length:12026},(_,i)=>({...row,id:414000001+i}));
const fixture=(n,id,subject,track,bank)=>Array.from({length:n},(_,i)=>({...row,id:id+i,subject,track,eligible_tracks:[track],shared_bank:bank}));
ui.st.rows=rows.concat(fixture(11187,413000001,'زیست‌شناسی (۲)','علوم تجربی','biology-science-g11-e95aeee5ca1c6e1d'),fixture(20426,412000001,'ریاضی (۲)','علوم تجربی','math-science-g11-578deb98d4cfef4b'),fixture(19241,411000001,'فیزیک (۲)','علوم تجربی','physics-science-g11-e353d351b2c51fcb'),fixture(24059,407000001,'حسابان (۱)','ریاضی فیزیک','calculus-g11-9db169923c1bc3ab'),fixture(4943,408000001,'هندسه (۲)','ریاضی فیزیک','geometry-g11-75b086057db46e22'),fixture(19900,409000001,'فیزیک (۲)','ریاضی فیزیک','physics-g11-8a603abd1dc64308'),fixture(8206,410000001,'آمار و احتمال','ریاضی فیزیک','statistics-g11-602a47045cd439b0'),fixture(5468,90000001,'اقتصاد','علوم و معارف اسلامی','economics-g10-1e4ac59b1902851b'));
ui.st.grade=11;ui.st.subject='';ui.st.track='';ok(ui.filtered().length===125456,'all grade11 total');
for(const t of ['علوم تجربی','تجربی']){ui.st.track=t;ok(ui.filtered().length===62880,'science count');ok(ui.subjectOptions().includes('فیزیک (۲)')&&ui.subjectOptions().includes('ریاضی (۲)')&&ui.subjectOptions().includes('شیمی (۲)'),'all science subjects');ok(!ui.subjectOptions().includes('آمار و احتمال'),'no math statistics under science');}
ui.st.track='ریاضی فیزیک';ok(ui.filtered().length===57108,'math unchanged');ui.st.subject='فیزیک (۲)';ok(ui.filtered().length===19900,'math physics unchanged');ui.st.subject='';
ui.st.track='علوم و معارف اسلامی';ok(ui.filtered().length===5468,'economics unchanged');
for(const t of ['انسانی','هنرستان']){ui.st.track=t;ok(ui.filtered().length===0,'excluded '+t);}
console.log(JSON.stringify({status:'PASS',kind:'cache_and_track_ui',checks,science:62880,synthetic_previous:113430,network_calls:0}));
const file=process.argv[3]||path.join(__dirname,'../app/src/test/resources/v414_chemistry_science_payloads.json');
const qs=JSON.parse(fs.readFileSync(file,'utf8')),uniq=a=>Array.from(new Set(a)),imgs=h=>Array.from((h||'').matchAll(/<img[^>]+src="([^"]+)"/g),m=>m[1]);
let notes=0,mc=0,shapes={},types={};
for(const p of Object.values(qs)){
 const d=c.draft(p,true),excluded=c.draft(p,false);
 ok(d.correctIndex===p.correct_index,'key '+p.id);ok(d.options.length===p.options.length,'choices '+p.id);
 ok(d.images.join('|')===uniq(imgs(p.q_html)).join('|'),'all question images '+p.id);ok(d.answerImages.join('|')===uniq(imgs(p.answer_html)).join('|'),'all answer images '+p.id);
 ok(d.optionImages.join('|')===(p.type==='multiple'?p.option_images:[]).join('|'),'option images '+p.id);
 ok(!excluded.answerExplanation&&excluded.answerImages.length===0,'exclude answer '+p.id);
 ok(!/\\\(|\\\[/.test(d.text+d.options.join('')+d.answerExplanation),'formula tokens '+p.id);
 types[p.type_fa]=(types[p.type_fa]||0)+1;
 if(p.type==='multiple'){mc++;shapes[p.options.length]=(shapes[p.options.length]||0)+1;ok(p.correct_index>=0&&p.correct_index<p.options.length,'key range');}
 else ok(d.type==='essay'&&d.correctIndex===null&&!d.expectedText,'manual no auto key');
 if(p.type_fa==='درسنامه'){notes++;ok(!d.answerExplanation&&d.correctIndex===null,'note no answer/key');}
}
ok(notes>0&&shapes[4]>0&&Object.keys(shapes).length===1,'real fixture coverage');
if(process.argv[3]){ok(mc===10696&&notes===313,'actual totals');ok(shapes[4]===10696&&Object.keys(shapes).length===1,'actual shapes');}
console.log(JSON.stringify({status:'PASS',kind:'actual_source_to_exam_draft',records:Object.keys(qs).length,mc,notes,shapes,types,checks,network_calls:0}));

const review=Object.values(qs).filter(p=>p.source_review_required);ok(review.length===3,'three reviewed source warnings');for(const p of review){const d=c.draft(p,true);ok(d.type==='essay'&&d.correctIndex===null&&d.options.length===0,'review source manual no key');ok(d.text.includes('نیازمند بازبینی منبع'),'review warning preserved in actual draft');}
console.log(JSON.stringify({status:'PASS',kind:'approved_source_review_manual_draft',records:review.length,checks,network_calls:0}));
