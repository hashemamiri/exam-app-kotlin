'use strict';
/* V388 — نگبان درس شیمی (1) پایه دهم (دو رشته: ریاضی-فیزیک و تجربی):
   بانک مشترک فقط با نشان دقیق معلوم میشود، شمارشها درست است،
   گزینهٔ درس در هر دو رشته دیده میشود و کش g10 با پین تازه تازه میشود. */
const fs=require('fs'),vm=require('vm'),assert=require('assert'),path=require('path');
let source=fs.readFileSync(process.argv[2]||path.join(__dirname,'../site/src/refbank.js'),'utf8'),checks=0;
function ok(v,m){assert(v,m);checks++;}
function node(){return {appendChild(){},addEventListener(){},remove(){},setAttribute(){}};}
const anchor='    load();\n  }';ok(source.split(anchor).length===2,'UI hook exact');
source=source.replace(anchor,'    root.__ui={st:st,filtered:filtered,subjectOptions:subjectOptions,chapterOptions:chapterOptions,trackOptions:typeof trackOptions === "function" ? trackOptions : function(){return TRACKS;}};\n  }');
source=source.replace('  root.RefBank = {','  root.__contract={draft:draft,matches:rowMatchesTrack,key:shardCacheKey};\n  root.RefBank = {');
let window={ExamSite:{el:node,fa:String,esc:String,toast(){}}};
vm.runInNewContext(source,{window,document:{body:node(),addEventListener(){}},console,Promise,setTimeout,clearTimeout,URL});
let c=window.__contract;

/* جهان مصنوعی: بانک منتشرشدهٔ ۵۰٬۴۶۳ تایی + ۱۴٬۸۴۹ فیزیک تجربی + ۱۲٬۰۰۰ ریاضی (1) مشترک. */
let rows=[],id=90000000;
for(const [subject,count] of [['هندسه (1)',6073],['فیزیک (1)',11130]])for(let i=0;i<count;i++)rows.push({id:id++,grade:10,track:'ریاضی فیزیک',subject,chapter:'fixture'});
const lang4=['ریاضی فیزیک','علوم تجربی','انسانی','علوم و معارف اسلامی'];
for(const [subject,shared_bank,count] of [['فارسی (1)','persian-g10-6aa123f7d2a886de',2601],['انگلیسی (1)','english-g10-6aa123f7d2a886de',4541]])for(let i=0;i<count;i++)rows.push({id:id++,grade:10,track:'',subject,shared_bank,eligible_tracks:lang4});
for(const [subject,shared_bank,count] of [['جامعه شناسی (1)','sociology-g10-45a1a56211a75e93',4194],['ریاضی و آمار (1)','math-statistics-g10-45a1a56211a75e93',5963],['علوم و فنون ادبی (1)','literary-sciences-g10-45a1a56211a75e93',5597]])for(let i=0;i<count;i++)rows.push({id:id++,grade:10,track:'',subject,shared_bank,eligible_tracks:['انسانی','علوم و معارف اسلامی']});
for(let i=0;i<5468;i++)rows.push({id:id++,grade:10,track:'',subject:'اقتصاد',shared_bank:'economics-g10-1e4ac59b1902851b',eligible_tracks:['انسانی','علوم و معارف اسلامی']});
for(let i=0;i<10364;i++)rows.push({id:id++,grade:10,track:'علوم تجربی',subject:'زیست شناسی (1)'});
for(let i=0;i<14849;i++)rows.push({id:id++,grade:10,track:'تجربی',subject:'فیزیک (1)',chapter:'fixture-exp'});
const math1Shared=['ریاضی فیزیک','علوم تجربی'];
for(let i=0;i<12000;i++)rows.push({id:id++,grade:10,track:'',subject:'ریاضی (1)',shared_bank:'math1-g10-6d8216b2f527b521',eligible_tracks:math1Shared});
const chem1Shared=['ریاضی فیزیک','علوم تجربی'];
for(let i=0;i<13937;i++)rows.push({id:id++,grade:10,track:'',subject:'شیمی (1)',shared_bank:'chem1-g10-bf6df238de00adf7',eligible_tracks:chem1Shared});

window.RefBank.open({});const ui=window.__ui;ui.st.grade=10;ui.st.rows=rows;
for(const [track,count] of [['',96717],['ریاضی فیزیک',50282],['علوم تجربی',58292],['انسانی',28364],['علوم و معارف اسلامی',28364],['هنرستان',0]]){
  ui.st.track=track;ui.st.subject='';ok(ui.filtered().length===count,'actual UI additive count '+track);
}
ui.st.track='علوم تجربی';
ok(ui.subjectOptions().includes('ریاضی (1)'),'shared math1 visible under science');
ok(ui.subjectOptions().includes('شیمی (1)'),'shared chem1 visible under science');
ok(ui.subjectOptions().includes('فیزیک (1)'),'experimental physics still under science');
ok(!ui.subjectOptions().includes('هندسه (1)'),'geometry never under science');
ui.st.subject='ریاضی (1)';ok(ui.filtered().length===12000,'all math1 rows under their subject (science)');ui.st.subject='';
ui.st.subject='شیمی (1)';ok(ui.filtered().length===13937,'all chem1 rows under their subject (science)');ui.st.subject='';
ui.st.subject='فیزیک (1)';ok(ui.filtered().length===14849,'physics exp untouched');ui.st.subject='';
ui.st.track='ریاضی فیزیک';
ok(ui.subjectOptions().includes('ریاضی (1)'),'shared math1 visible on math track');
ok(ui.subjectOptions().includes('شیمی (1)'),'shared chem1 visible on math track');
ok(ui.subjectOptions().includes('هندسه (1)'),'geometry still on math');
ui.st.subject='ریاضی (1)';ok(ui.filtered().length===12000,'all math1 rows under their subject (math)');ui.st.subject='';
ui.st.subject='شیمی (1)';ok(ui.filtered().length===13937,'all chem1 rows under their subject (math)');ui.st.subject='';
ui.st.subject='هندسه (1)';ok(ui.filtered().length===6073,'geometry untouched');ui.st.subject='';
ui.st.track='انسانی';
ok(!ui.subjectOptions().includes('ریاضی (1)'),'math1 never under humanities');
ok(!ui.subjectOptions().includes('شیمی (1)'),'chem1 never under humanities');
ok(ui.subjectOptions().includes('فارسی (1)'),'language shared still under humanities');

/* قرارداد تک‌ردیفی: عضویت دقیق + نشان نامعتبر = بدون اشتراک. */
const math1Row={id:1,grade:10,track:'',subject:'ریاضی (1)',shared_bank:'math1-g10-6d8216b2f527b521',eligible_tracks:['ریاضی فیزیک','علوم تجربی']};
const chem1Row={id:2,grade:10,track:'',subject:'شیمی (1)',shared_bank:'chem1-g10-bf6df238de00adf7',eligible_tracks:['ریاضی فیزیک','علوم تجربی']};
ok(c.matches(chem1Row,'ریاضی فیزیک'),'chem1 on math track');
ok(c.matches(chem1Row,'علوم تجربی'),'chem1 on science track');
ok(c.matches(chem1Row,''),'chem1 for everyone');
ok(c.matches(chem1Row,'تجربی'),'تجربی alias sees chem1');
for(const t of ['انسانی','علوم و معارف اسلامی','هنرستان','معارف','عمومی'])ok(!c.matches(chem1Row,t),'chem1 excluded '+t);
for(const bad of [{...chem1Row,subject:'ریاضی (1)'},{...chem1Row,shared_bank:''},{...chem1Row,eligible_tracks:['علوم تجربی']},{...chem1Row,track:'انسانی'},{...chem1Row,grade:11}]) {
  ok(!c.matches(bad,'ریاضی فیزیک')&&!c.matches(bad,'علوم تجربی'),'chem1 marker mismatch exclusive: '+JSON.stringify(bad.subject||bad.track||bad.grade));
}
ok(c.matches(math1Row,'ریاضی فیزیک'),'math1 on math track');
ok(c.matches(math1Row,'علوم تجربی'),'math1 on science track');
ok(c.matches(math1Row,''),'math1 for everyone');
ok(c.matches(math1Row,'تجربی'),'تجربی alias sees math1');
for(const t of ['انسانی','علوم و معارف اسلامی','هنرستان','معارف','عمومی'])ok(!c.matches(math1Row,t),'excluded '+t);
for(const bad of [{...math1Row,subject:'هندسه (1)'},{...math1Row,shared_bank:''},{...math1Row,eligible_tracks:['علوم تجربی']},{...math1Row,track:'انسانی'},{...math1Row,grade:11}]){
  ok(!c.matches(bad,'ریاضی فیزیک')&&!c.matches(bad,'علوم تجربی'),'marker mismatch stays exclusive: '+JSON.stringify(bad.subject||bad.track||bad.grade));
}
const expRow={id:2,grade:10,track:'تجربی',subject:'فیزیک (1)'};
ok(c.matches(expRow,'علوم تجربی'),'تجربی alias still matches science');
ok(!c.matches(expRow,'ریاضی فیزیک'),'physics exp still not on math track');
const mathOnly={id:3,grade:10,track:'ریاضی فیزیک',subject:'هندسه (1)'};
ok(c.matches(mathOnly,'ریاضی فیزیک')&&!c.matches(mathOnly,'علوم تجربی'),'legacy math-only unchanged');

/* کش: g10 با پین تازه؛ بقیه دست‌نخورده. */
for(const name of ['catalog/g10.json','catalog/g10-s4.json','catalog/g10-s7.json','questions/g10.idx.json','questions/g10.p668.json','questions/g10.p1309.json']){
  const key=c.key(name);
  ok(key.includes('&m=math1-g10-6d8216b2f527b521-v1'),'math1 G10 refresh');
  ok(key.includes('&h=humanities-2d54f212b684d5c3-v1'),'old humanities kept');
  ok(key.includes('&c=chem1-g10-bf6df238de00adf7-v1'),'chem1 G10 refresh');
  ok(key.includes('&r=languages-6aa123f7d2a886de-v1'),'old language kept');
}
for(const name of ['catalog/g1.json','questions/g11.json','images/g10.png'])ok(!c.key(name).includes('&m='),'other grade untouched');
console.log(JSON.stringify({status:'PASS',checks,chem1_rows:13937,prospective_total:96717,shared_bank:'chem1-g10-bf6df238de00adf7',network_calls:0}));
