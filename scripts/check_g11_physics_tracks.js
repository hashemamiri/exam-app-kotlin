'use strict';
const fs=require('fs'),vm=require('vm'),assert=require('assert'),path=require('path');
let src=fs.readFileSync(path.join(__dirname,'../site/src/refbank.js'),'utf8'),checks=0;
const ok=(v,m)=>{assert(v,m);checks++;};
const node=()=>({appendChild(){},addEventListener(){},remove(){},setAttribute(){}});
const anchor='    load();\n  }';ok(src.split(anchor).length===2,'unique UI hook');
src=src.replace(anchor,'    root.__physicsUI={st:st,filtered:filtered,subjectOptions:subjectOptions};\n  }');
src=src.replace('  root.RefBank = {','  root.__physicsContract={key:shardCacheKey,matches:rowMatchesTrack,draft:draft};\n  root.RefBank = {');
const window={ExamSite:{el:node,fa:String,esc:String,toast(){}}};
vm.runInNewContext(src,{window,document:{body:node(),addEventListener(){}},console,Promise,setTimeout,clearTimeout,URL});
const c=window.__physicsContract;
const row={id:409000001,grade:11,track:'ریاضی فیزیک',subject:'فیزیک (۲)',shared_bank:'physics-g11-8a603abd1dc64308',eligible_tracks:['ریاضی فیزیک'],type:'multiple',type_fa:'تستی',chapter:'fixture'};
for(const t of ['','ریاضی فیزیک'])ok(c.matches(row,t),'math '+t);
for(const t of ['علوم تجربی','تجربی','انسانی','علوم و معارف اسلامی','معارف','هنرستان','عمومی'])ok(!c.matches(row,t),'excluded '+t);
for(const p of ['catalog/g11.json','catalog/g11-s1.json','catalog/g11-s2.json','catalog/g11-s3.json','questions/g11.json','questions/g11.idx.json','questions/g11.p692.json','questions/g11.p1089.json']){
 const k=c.key(p);ok(k.includes('&p=physics-g11-8a603abd1dc64308-v1'),'new revision');ok(k.includes('&j=geometry-g11-75b086057db46e22-v1'),'geometry revision preserved');ok(k.includes('&s=calculus-g11-9db169923c1bc3ab-v1'),'calculus revision preserved');ok(k.includes('&e=economics-g10-1e4ac59b1902851b-v2'),'economics revision preserved');
}
for(const p of ['catalog/g10.json','questions/g10.idx.json','catalog/g9.json','questions/g110.json','images/g11.png'])ok(!c.key(p).includes('&p='),'no other grade cache change');
window.RefBank.open({});const ui=window.__physicsUI;
const rows=process.argv[2]?JSON.parse(fs.readFileSync(process.argv[2],'utf8')):Array.from({length:19900},(_,i)=>({...row,id:409000001+i}));
const calc=Array.from({length:24059},(_,i)=>({...row,id:407000001+i,subject:'حسابان (۱)',shared_bank:'calculus-g11-9db169923c1bc3ab'}));
const econ=Array.from({length:5468},(_,i)=>({id:90000000+i,grade:11,track:'علوم و معارف اسلامی',subject:'اقتصاد',eligible_tracks:['علوم و معارف اسلامی'],type_fa:'تستی',chapter:'fixture'}));
const geometry=Array.from({length:4943},(_,i)=>({...row,id:408000001+i,subject:'هندسه (۲)',shared_bank:'geometry-g11-75b086057db46e22'}));
ui.st.rows=rows.concat(calc,econ,geometry);ui.st.grade=11;ui.st.track='';ui.st.subject='';ok(ui.filtered().length===54370,'new g11 total');
ui.st.track='ریاضی فیزیک';ok(ui.filtered().length===48902,'math includes calculus+geometry');
for(const sub of ['فیزیک (۲)','حسابان (۱)','هندسه (۲)'])ok(ui.subjectOptions().includes(sub),'math subject '+sub);
ok(!ui.subjectOptions().includes('اقتصاد'),'economics not under math');
ui.st.subject='فیزیک (۲)';ok(ui.filtered().length===19900,'geometry subject count');ui.st.subject='حسابان (۱)';ok(ui.filtered().length===24059,'calculus subject unchanged');ui.st.subject='';
ui.st.track='علوم و معارف اسلامی';ok(ui.filtered().length===5468,'economics count unchanged');ok(!ui.subjectOptions().includes('فیزیک (۲)'),'no geometry under maf');
for(const t of ['علوم تجربی','انسانی','هنرستان']){ui.st.track=t;ok(ui.filtered().length===0,'excluded '+t);}
console.log(JSON.stringify({status:'PASS',kind:'cache_and_track_ui',checks,physics:19900,existing_calculus:24059,existing_economics:5468,network_calls:0}));
const file=process.argv[3]||path.join(__dirname,'../app/src/test/resources/v409_physics_payloads.json');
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
ok(notes>0&&shapes[3]>0&&shapes[4]>0&&shapes[5]>0,'real fixture coverage');
if(process.argv[3]){ok(mc===16907&&notes===130,'actual totals');ok(shapes[3]===13&&shapes[4]===16878&&shapes[5]===16,'actual shapes');}
console.log(JSON.stringify({status:'PASS',kind:'actual_source_to_exam_draft',records:Object.keys(qs).length,mc,notes,shapes,types,checks,network_calls:0}));
