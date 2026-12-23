'use strict';
/* No network. Exact production scope/cache/draft functions and local filter metadata (V428, grade 12).
   node scripts/check_g12_shared_tracks.js            → committed sample rows
   node scripts/check_g12_shared_tracks.js <outDir>   → every row written by convert_reference_bank_g12.py */
const fs=require('fs'),vm=require('vm'),path=require('path'),assert=require('assert');
const R=path.join(__dirname,'..'),read=p=>fs.readFileSync(path.join(R,p),'utf8');let checks=0;
const ok=(v,m)=>{assert(v,m);checks++;};let src=read('site/src/refbank.js');
const hook='    load();\n  }';ok(src.split(hook).length===2,'unique UI hook');
src=src.replace(hook,'    root.__qaUI={st:st,filtered:filtered,subjectOptions:subjectOptions,chapterOptions:chapterOptions};\n  }').replace('  root.RefBank = {','  root.__qa={matches:rowMatchesTrack,key:shardCacheKey,draft:draft};\n  root.RefBank = {');
const node=()=>({appendChild(){},addEventListener(){},setAttribute(){},style:{}}),window={ExamSite:{el:node,fa:String,esc:String,toast(){}}};let network=0;
const ctx={window,document:{body:node(),addEventListener(){}},console,Promise,setTimeout,clearTimeout,URL,fetch(){network++;throw Error('NETWORK_FORBIDDEN');}};
vm.runInNewContext(read('site/src/bankfacets.js'),ctx);vm.runInNewContext(src,ctx);const c=window.__qa;

const R4=['ریاضی فیزیک','علوم تجربی','انسانی','علوم و معارف اسلامی'],SCI=R4.slice(0,2),HUM=R4.slice(2);
const shared=[
 ['فارسی (۳)','farsi3-g12-5be1fc240ec99d99',R4],
 ['انگلیسی (۳)','english3-g12-0f8218bce31c7b6f',R4],
 ['سلامت و بهداشت','health-g12-b8c292674c44a981',R4],
 ['دین و زندگی (۳)','dini3-g12-788bdf95d11a680c',SCI],
 ['عربی، زبان قرآن (۳)','arabic3-g12-bb5b087c9fdd0f6d',SCI],
 ['هویت اجتماعی','identity-g12-1b501778dfbd5059',SCI],
 ['فلسفه (۲)','philosophy2-g12-024c9962c67fbfa7',HUM],
 ['ریاضی و آمار (۳)','mathstats3-g12-21ad13ddc958c8ce',HUM],
 ['علوم و فنون ادبی (۳)','literary3-g12-0f39af01bbde013d',HUM]
];
const wanted=['ریاضی فیزیک','علوم تجربی','تجربی','انسانی','معارف','علوم و معارف اسلامی','هنرستان','عمومی','ناشناخته'];
const key=t=>({'معارف':'علوم و معارف اسلامی','تجربی':'علوم تجربی'}[t]||t);
for(const [subject,bank,tracks] of shared){
 const row={id:428000001,grade:12,track:'',subject,shared_bank:bank,eligible_tracks:tracks};
 for(const t of wanted)ok(c.matches(row,t)===tracks.includes(key(t)),'scope '+bank+' '+t);
 for(const patch of [{grade:10},{grade:11},{subject:'نمونه'},{shared_bank:'wrong'},{eligible_tracks:[]},{eligible_tracks:tracks.slice(0,-1)},{eligible_tracks:[...tracks,'هنرستان']},{eligible_tracks:[...tracks,...tracks]},{eligible_tracks:undefined}])
  for(const t of R4)ok(!c.matches({...row,...patch},t),'malformed marker excluded '+bank);
 ok(c.matches({...row,track:'هنرستان'},'هنرستان'),'explicit track behaviour retained');
}
for(const p of ['catalog/g12-s1.json','catalog/g12-s17.json','questions/g12.idx.json','questions/g12.p1859.json'])ok(c.key(p).endsWith('&v428=grade12-v428-v1'),'new cache '+p);
for(const p of ['catalog/g10-s1.json','catalog/g11-s25.json','questions/g11.idx.json','questions/g120.json','images/g12.png'])ok(!c.key(p).includes('&v428='),'unrelated cache unchanged '+p);

const imgs=h=>Array.from(new Set(Array.from((h||'').matchAll(/<img[^>]+src="([^"]+)"/g),m=>m[1])));
let records=0,mc=0,manual=0,review=0,unanswered=0;const tracksSeen=new Set();
function check(p){
 records++;const d=c.draft(p,true),no=c.draft(p,false),id=p.id;
 ok(p.grade===12,'grade '+id);ok(p.track||shared.some(s=>s[1]===p.shared_bank&&s[0]===p.subject),'known bank '+id);
 ok(d.correctIndex===p.correct_index,'key '+id);ok(d.options.length===p.options.length,'choices '+id);
 ok(d.images.join('|')===imgs(p.q_html).join('|'),'question images '+id);
 ok(d.answerImages.join('|')===imgs(p.answer_html).slice(0,12).join('|'),'answer images '+id);
 ok(!no.answerExplanation&&!no.answerImages.length,'answer suppression '+id);
 ok(!/\\\(|\\\[/.test(d.text+d.options.join('')+d.answerExplanation),'formula conversion '+id);
 ok(d.text.trim()||d.images.length,'stem '+id);
 if(p.type==='multiple'){mc++;ok(d.type==='multiple'&&d.options.length>1&&d.correctIndex>=0&&d.correctIndex<d.options.length,'valid MC '+id);
  ok(d.options[d.correctIndex].trim()||d.optionImages[d.correctIndex],'keyed choice present '+id);}
 else{manual++;ok(p.type==='essay'&&d.type==='essay'&&d.correctIndex===null&&!d.options.length&&!d.expectedText,'manual, no inferred answer '+id);}
 if(p.type_fa==='نیازمند بازبینی منبع'){review++;ok(p.type==='essay'&&p.source_review_required&&p.automatic_grading_disabled,'review flags '+id);}
 else if(p.type==='essay'&&!p.answer_text&&!imgs(p.answer_html).length&&!p.educational_note){unanswered++;
  ok(p.source_review_required&&p.automatic_grading_disabled&&d.text.startsWith('پاسخ در منبع ثبت نشده؛ نیازمند بررسی دستی'),'unanswered is visible '+id);}
}
const dir=process.argv[2];
if(dir){
 const idx=JSON.parse(fs.readFileSync(path.join(dir,'questions/g12.idx.json'),'utf8'));
 for(let n=1;n<=idx.parts;n++)Object.values(JSON.parse(fs.readFileSync(path.join(dir,'questions/g12.p'+n+'.json'),'utf8'))).forEach(check);
 let rows=0;
 for(const f of fs.readdirSync(path.join(dir,'catalog')).filter(f=>/^g12-s\d+\.json$/.test(f)))
  for(const row of JSON.parse(fs.readFileSync(path.join(dir,'catalog',f),'utf8'))){rows++;ok(R4.some(t=>c.matches(row,t)),'row reachable '+row.id);R4.forEach(t=>{if(c.matches(row,t))tracksSeen.add(t);});}
 ok(records===idx.count&&rows===idx.count&&tracksSeen.size===4,'complete bank');
 ok(unanswered>0,'unanswered coverage');
}else{
 Object.values(JSON.parse(read('app/src/test/resources/v428_grade12_payloads.json'))).forEach(check);
}
ok(mc>0&&manual>0&&review>0,'coverage');

window.RefBank.open({});const ui=window.__qaUI;ui.st.grade=12;ok(ui.st.rows.length===0,'cold filters have no questions');
const common=['فارسی (۳)','انگلیسی (۳)','سلامت و بهداشت'],sci=common.concat(['دین و زندگی (۳)','عربی، زبان قرآن (۳)','هویت اجتماعی']),hum=common.concat(['فلسفه (۲)','ریاضی و آمار (۳)','علوم و فنون ادبی (۳)']);
const expected={'ریاضی فیزیک':sci,'علوم تجربی':sci.concat(['ریاضی (۳)','زیست‌شناسی (۳)','فیزیک (۳)']),'انسانی':hum.concat(['دین و زندگی (۳)','عربی، زبان قرآن (۳)','تاریخ (۳)','جامعه‌شناسی (۳)','جغرافیا (۳)']),'معارف':hum};
for(const [t,subjects] of Object.entries(expected)){
 ui.st.track=t;ui.st.subject='';
 ok(Array.from(ui.subjectOptions()).sort().join('|')===subjects.slice().sort().join('|'),'cold subjects '+t);
 for(const s of subjects){ui.st.subject=s;ok(ui.chapterOptions().length>0,'cold chapters '+t+' '+s);}
}
ok(network===0,'no network calls');
console.log(JSON.stringify({status:'PASS_V428_SCOPE_CACHE_DRAFT_COLD_FILTERS',records,mc,manual,review,unanswered,checks,network_calls:network}));
