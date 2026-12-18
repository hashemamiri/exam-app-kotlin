'use strict';
/* No network. Exact production scope/cache/draft functions and local filter metadata. */
const fs=require('fs'),vm=require('vm'),path=require('path'),assert=require('assert');
const R=path.join(__dirname,'..'),read=p=>fs.readFileSync(path.join(R,p),'utf8');let checks=0;
const ok=(v,m)=>{assert(v,m);checks++;};let src=read('site/src/refbank.js');
const hook='    load();\n  }';ok(src.split(hook).length===2,'unique UI hook');
src=src.replace(hook,'    root.__qaUI={st:st,filtered:filtered,subjectOptions:subjectOptions,chapterOptions:chapterOptions};\n  }').replace('  root.RefBank = {','  root.__qa={matches:rowMatchesTrack,key:shardCacheKey,draft:draft};\n  root.RefBank = {');
const node=()=>({appendChild(){},addEventListener(){},setAttribute(){},style:{}}),window={ExamSite:{el:node,fa:String,esc:String,toast(){}}};let network=0;
const ctx={window,document:{body:node(),addEventListener(){}},console,Promise,setTimeout,clearTimeout,URL,fetch(){network++;throw Error('NETWORK_FORBIDDEN');}};
vm.runInNewContext(read('site/src/bankfacets.js'),ctx);vm.runInNewContext(src,ctx);const c=window.__qa;
const psy='psychology-shared-g11-e8e69ae013f00a12',ahkam='ahkam2-maaref-g11-733bf835f86e36f1';
for(const [subject,bank,tracks] of [['روان‌شناسی',psy,['انسانی','معارف']],['احکام (۲)',ahkam,['معارف']]]){
 const row={id:427000001,grade:11,track:'',subject,shared_bank:bank,eligible_tracks:tracks};
 for(const t of ['انسانی','معارف','علوم و معارف اسلامی','ریاضی فیزیک','علوم تجربی','تجربی','هنرستان','عمومی','ناشناخته'])ok(c.matches(row,t)===(['معارف','علوم و معارف اسلامی'].includes(t)||(bank===psy&&t==='انسانی')),'scope '+bank+' '+t);
 for(const patch of [{grade:10},{grade:12},{subject:'اصول عقاید (۲)'},{shared_bank:'wrong'},{eligible_tracks:[]},{eligible_tracks:[...tracks,'هنرستان']},{eligible_tracks:[...tracks,...tracks]},{eligible_tracks:undefined}])for(const t of ['انسانی','معارف','علوم و معارف اسلامی'])ok(!c.matches({...row,...patch},t),'malformed marker excluded');
 ok(c.matches({...row,track:'هنرستان'},'هنرستان'),'explicit old track behavior retained');
}
for(const p of ['catalog/g11.json','catalog/g11-s24.json','catalog/g11-s25.json','questions/g11.idx.json','questions/g11.p4200.json']){const url=c.key(p);ok(url.includes('&v427=psychology-ahkam2-g11-v427-v1'),'new cache');ok(url.includes('&v421=humanities-only-g11-v421-v1'),'historical cache retained');}
for(const p of ['catalog/g10.json','questions/g12.idx.json','questions/g110.json','images/g11.png'])ok(!c.key(p).includes('&v427='),'unrelated cache unchanged');
const file=process.argv[2]||path.join(R,'app/src/test/resources/v427_psychology_ahkam2_payloads.json'),qs=JSON.parse(fs.readFileSync(file,'utf8'));
const imgs=h=>Array.from(new Set(Array.from((h||'').matchAll(/<img[^>]+src="([^"]+)"/g),m=>m[1])));let mc=0,manual=0,warnings=0,two=0;
for(const p of Object.values(qs)){
 const d=c.draft(p,true),no=c.draft(p,false);ok(d.correctIndex===p.correct_index,'key '+p.id);ok(d.options.length===p.options.length,'choices '+p.id);ok(d.images.join('|')===imgs(p.q_html).join('|'),'question images '+p.id);ok(d.answerImages.join('|')===imgs(p.answer_html).join('|'),'answer images '+p.id);ok(!no.answerExplanation&&!no.answerImages.length,'answer suppression '+p.id);ok(!/\\\(|\\\[/.test(d.text+d.options.join('')+d.answerExplanation),'formula conversion '+p.id);
 if(p.type==='multiple'){mc++;ok(d.type==='multiple'&&[2,4].includes(d.options.length)&&d.correctIndex>=0&&d.correctIndex<d.options.length,'valid MC');if(d.options.length===2){two++;ok(p.source_id===2070758&&d.correctIndex===1,'approved source two choices');}}
 else{manual++;ok(d.type==='essay'&&d.correctIndex===null&&!d.options.length&&!d.expectedText,'manual no inferred answer');}
 if(p.type_fa==='صحیح / غلط'){warnings++;ok(p.source_review_required&&p.automatic_grading_disabled,'exact source flags');ok(d.text.startsWith('پاسخ در منبع ثبت نشده؛ نیازمند بررسی دستی'),'visible warning');ok(!d.answerExplanation&&d.correctIndex===null,'no fabricated answer');}
}
ok(two===1&&mc>0&&manual>0&&warnings>0,'fixture coverage');
window.RefBank.open({});const ui=window.__qaUI;ui.st.grade=11;ok(ui.st.rows.length===0,'cold filters have no questions');
for(const t of ['انسانی','معارف','علوم و معارف اسلامی','ریاضی فیزیک','علوم تجربی','هنرستان']){ui.st.track=t;const subjects=ui.subjectOptions();ok(subjects.includes('روان‌شناسی')===['انسانی','معارف','علوم و معارف اسلامی'].includes(t),'cold psychology '+t);ok(subjects.includes('احکام (۲)')===['معارف','علوم و معارف اسلامی'].includes(t),'cold ahkam '+t);ok(!subjects.includes('اصول عقاید (۲)'),'excluded usul');}
ui.st.track='انسانی';ui.st.subject='روان‌شناسی';ok(ui.chapterOptions().length>0,'cold psychology chapters');ui.st.track='معارف';ui.st.subject='احکام (۲)';ok(ui.chapterOptions().length>0,'cold ahkam chapters');
ok(network===0,'no network calls');
if(process.argv[2])ok(Object.keys(qs).length===8729&&mc===7319&&manual===1410&&warnings===412,'all actual rows');
console.log(JSON.stringify({status:'PASS_V427_SCOPE_CACHE_DRAFT_COLD_FILTERS',records:Object.keys(qs).length,mc,manual,warnings,two,checks,network_calls:network}));
