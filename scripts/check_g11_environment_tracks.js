'use strict';
const fs=require('fs'),vm=require('vm'),assert=require('assert'),path=require('path');
let src=fs.readFileSync(path.join(__dirname,'../site/src/refbank.js'),'utf8'),checks=0;const ok=(v,m)=>{assert(v,m);checks++;};
const node=()=>({appendChild(){},addEventListener(){},remove(){},setAttribute(){}});
const anchor='    load();\n  }';ok(src.split(anchor).length===2,'unique UI hook');src=src.replace(anchor,'    root.__environmentUI={st:st,filtered:filtered,subjectOptions:subjectOptions};\n  }').replace('  root.RefBank = {','  root.__environmentContract={key:shardCacheKey,matches:rowMatchesTrack,draft:draft};\n  root.RefBank = {');
const window={ExamSite:{el:node,fa:String,esc:String,toast(){}}};vm.runInNewContext(src,{window,document:{body:node(),addEventListener(){}},console,Promise,setTimeout,clearTimeout,URL});const c=window.__environmentContract;
const bank='environment-g11-1516495c4f1dec2a',tracks=['ریاضی فیزیک','علوم تجربی','انسانی','علوم و معارف اسلامی'];
const row={id:415000001,grade:11,track:'',subject:'انسان و محیط زیست',shared_bank:bank,eligible_tracks:tracks,type:'essay',type_fa:'تشریحی',chapter:'fixture'};
for(const t of ['',...tracks,'تجربی','علوم انسانی','ادبیات و علوم انسانی','معارف','علوم و معارف'])ok(c.matches(row,t),'approved '+t);
for(const t of ['هنرستان','عمومی','ناشناخته'])ok(!c.matches(row,t),'excluded '+t);
for(const patch of [{grade:10},{subject:'زیست‌شناسی (۲)'},{shared_bank:'wrong'},{eligible_tracks:tracks.slice(1)},{eligible_tracks:[...tracks,'هنرستان']},{eligible_tracks:[tracks[0],tracks[1],tracks[2],tracks[2]]},{eligible_tracks:undefined},{track:'انسانی'}]){
 const changed={...row,...patch};for(const t of tracks)ok(c.matches(changed,t)===(patch.track===t),'no widening '+JSON.stringify(patch)+' '+t);
}
const rev='&v415='+bank+'-v1';for(const p of ['catalog/g11.json','catalog/g11-s10.json','questions/g11.json','questions/g11.idx.json','questions/g11.p2526.json']){
 const k=c.key(p);ok(k.includes(rev),'g11 cache');for(const x of ['&k=chemistry-science-g11-d26bc2ea1fc73ebb-v1','&y=biology-science-g11-e95aeee5ca1c6e1d-v1','&u=math-science-g11-578deb98d4cfef4b-v1','&b=physics-science-g11-e353d351b2c51fcb-v1','&z=statistics-g11-602a47045cd439b0-v1','&p=physics-g11-8a603abd1dc64308-v1','&j=geometry-g11-75b086057db46e22-v1','&s=calculus-g11-9db169923c1bc3ab-v1','&e=economics-g10-1e4ac59b1902851b-v2'])ok(k.includes(x),'old revision '+x);
}
for(const p of ['catalog/g10.json','questions/g10.idx.json','catalog/g9.json','questions/g110.json','images/g11.png'])ok(!c.key(p).includes(rev),'no other grade cache change');
window.RefBank.open({});const ui=window.__environmentUI;const rows=process.argv[2]?JSON.parse(fs.readFileSync(process.argv[2],'utf8')):Array.from({length:621},(_,i)=>({...row,id:415000001+i}));ok(rows.length===621,'single copy source');
const fixture=(n,id,subject,track,bank)=>Array.from({length:n},(_,i)=>({...row,id:id+i,subject,track,eligible_tracks:[track],shared_bank:bank}));
ui.st.rows=rows.concat(fixture(12026,414000001,'شیمی (۲)','علوم تجربی','chemistry-science-g11-d26bc2ea1fc73ebb'),fixture(11187,413000001,'زیست‌شناسی (۲)','علوم تجربی','biology-science-g11-e95aeee5ca1c6e1d'),fixture(20426,412000001,'ریاضی (۲)','علوم تجربی','math-science-g11-578deb98d4cfef4b'),fixture(19241,411000001,'فیزیک (۲)','علوم تجربی','physics-science-g11-e353d351b2c51fcb'),fixture(24059,407000001,'حسابان (۱)','ریاضی فیزیک','calculus-g11-9db169923c1bc3ab'),fixture(4943,408000001,'هندسه (۲)','ریاضی فیزیک','geometry-g11-75b086057db46e22'),fixture(19900,409000001,'فیزیک (۲)','ریاضی فیزیک','physics-g11-8a603abd1dc64308'),fixture(8206,410000001,'آمار و احتمال','ریاضی فیزیک','statistics-g11-602a47045cd439b0'),fixture(5468,90000001,'اقتصاد','علوم و معارف اسلامی','economics-g10-1e4ac59b1902851b'));
ui.st.grade=11;ui.st.subject='';ui.st.track='';ok(ui.filtered().length===126077,'total once not4copies');
for(const [t,n] of [['علوم تجربی',63501],['ریاضی فیزیک',57729],['انسانی',621],['علوم و معارف اسلامی',6089]]){ui.st.track=t;ok(ui.filtered().length===n,'track total '+t);ok(ui.subjectOptions().includes('انسان و محیط زیست'),'subject under '+t);ui.st.subject='انسان و محیط زیست';ok(ui.filtered().length===621,'shared count '+t);ui.st.subject='';}
ui.st.track='هنرستان';ok(ui.filtered().length===0,'no vocational');
const file=process.argv[3]||path.join(__dirname,'../app/src/test/resources/v415_environment_payloads.json'),qs=JSON.parse(fs.readFileSync(file,'utf8')),uniq=a=>Array.from(new Set(a)),imgs=h=>Array.from((h||'').matchAll(/<img[^>]+src="([^"]+)"/g),m=>m[1]);let mc=0,manual=0,types={};
for(const p of Object.values(qs)){
 const d=c.draft(p,true),excluded=c.draft(p,false);ok(d.correctIndex===p.correct_index,'key '+p.id);ok(d.options.length===p.options.length,'choices '+p.id);ok(d.images.join('|')===uniq(imgs(p.q_html)).join('|'),'question images '+p.id);ok(d.answerImages.join('|')===uniq(imgs(p.answer_html)).join('|'),'answer images '+p.id);ok(d.optionImages.join('|')===(p.type==='multiple'?p.option_images:[]).join('|'),'option images '+p.id);ok(!excluded.answerExplanation&&!excluded.answerImages.length,'exclude answer '+p.id);ok(!/\\\(|\\\[/.test(d.text+d.options.join('')+d.answerExplanation),'formula tokens '+p.id);
 if(p.type==='multiple'){mc++;ok(p.options.length===4&&p.correct_index>=0&&p.correct_index<4,'4 real options');}else{manual++;ok(d.type==='essay'&&d.correctIndex===null&&!d.expectedText&&!d.options.length,'manual no automatic key');}types[p.type_fa]=(types[p.type_fa]||0)+1;
}
ok(Object.keys(qs).length===621&&mc===53&&manual===568,'all621actual payloads');console.log(JSON.stringify({status:'PASS',kind:'V415_FULL_SOURCE_DRAFT_SHARED_FOUR_TRACK_UI_CACHE',records:621,mc,manual,checks,types,previous_rows_synthetic:125456,network_calls:0}));
