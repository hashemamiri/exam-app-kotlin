'use strict';
/* V386 — نگبان درس فیزیک (1) تجربی پایه دهم:
   رشتهٔ «تجربی» با فیلتر «علوم تجربی» میآید، شمارشها درست است،
   option_html فقط رندر میشود و به صورت سؤال نشت نمیکند، و کش g10 تازه میشود. */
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

/* جهان مصنوعی: بانک منتشرشدهٔ ۵۰٬۴۶۳ تایی + ۱۴٬۸۴۹ سؤال تازهٔ تجربی. */
let rows=[],id=90000000;
for(const [subject,count] of [['هندسه (1)',6073],['فیزیک (1)',11130]])for(let i=0;i<count;i++)rows.push({id:id++,grade:10,track:'ریاضی فیزیک',subject,chapter:'fixture'});
const shared=['ریاضی فیزیک','علوم تجربی','انسانی','علوم و معارف اسلامی'];
for(const [subject,shared_bank,count] of [['فارسی (1)','persian-g10-6aa123f7d2a886de',2601],['انگلیسی (1)','english-g10-6aa123f7d2a886de',4541]])for(let i=0;i<count;i++)rows.push({id:id++,grade:10,track:'',subject,shared_bank,eligible_tracks:shared});
for(const [subject,shared_bank,count] of [['جامعه شناسی (1)','sociology-g10-45a1a56211a75e93',4194],['ریاضی و آمار (1)','math-statistics-g10-45a1a56211a75e93',5963],['علوم و فنون ادبی (1)','literary-sciences-g10-45a1a56211a75e93',5597]])for(let i=0;i<count;i++)rows.push({id:id++,grade:10,track:'',subject,shared_bank,eligible_tracks:['انسانی','علوم و معارف اسلامی']});
for(let i=0;i<5468;i++)rows.push({id:id++,grade:10,track:'',subject:'اقتصاد',shared_bank:'economics-g10-1e4ac59b1902851b',eligible_tracks:['انسانی','علوم و معارف اسلامی']});
for(let i=0;i<10364;i++)rows.push({id:id++,grade:10,track:'علوم تجربی',subject:'زیست شناسی (1)'});
for(let i=0;i<14849;i++)rows.push({id:id++,grade:10,track:'تجربی',subject:'فیزیک (1)',chapter:'fixture-exp'});

window.RefBank.open({});const ui=window.__ui;ui.st.grade=10;ui.st.rows=rows;
for(const [track,count] of [['',70780],['ریاضی فیزیک',24345],['علوم تجربی',32355],['انسانی',28364],['علوم و معارف اسلامی',28364],['هنرستان',0]]){
  ui.st.track=track;ui.st.subject='';ok(ui.filtered().length===count,'actual UI additive count '+track);
}
ui.st.track='علوم تجربی';ok(ui.subjectOptions().includes('فیزیک (1)'),'experimental physics visible under science');
ok(!ui.subjectOptions().includes('هندسه (1)'),'geometry never under science');
ui.st.subject='فیزیک (1)';ok(ui.filtered().length===14849,'all experimental rows under their subject');ui.st.subject='';
ui.st.track='ریاضی فیزیک';ok(ui.subjectOptions().includes('فیزیک (1)'),'shared subject still on math');
ui.st.subject='هندسه (1)';ok(ui.filtered().length===6073,'geometry untouched');ui.st.subject='';
const expRow={id:1,grade:10,track:'تجربی',subject:'فیزیک (1)'};
ok(c.matches(expRow,'علوم تجربی'),'تجربی alias matches science');
ok(c.matches(expRow,''),'everyone sees all');
for(const t of ['ریاضی فیزیک','انسانی','هنرستان','معارف','عمومی'])ok(!c.matches(expRow,t),'excluded '+t);

/* option_html: رندر، تراز و عدم نشت به صورت سؤال. */
const q='https://fixture.invalid/q.webp',o1='https://fixture.invalid/o1.webp',o2='https://fixture.invalid/o2.webp',o3='https://fixture.invalid/o3.webp';
const p={id:2416733,grade:10,track:'تجربی',subject:'فیزیک (1)',type:'multiple',text:'سؤال',q_html:'<img src="'+q+'">',
  options:['۱','۲'],correct_index:0,option_images:[o1,null],
  option_html:['متن<img src="'+o1+'"><img src="'+o2+'">','متن<img src="'+o3+'">'],
  image_urls:[q,o1,o2,o3],answer_text:'پاسخ'};
const before=JSON.stringify(p),d=c.draft(p,true);
ok(before===JSON.stringify(p),'payload immutable');
ok(d.type==='multiple'&&d.options.length===2&&d.correctIndex===0,'options and key survive');
ok(d.optionImages.length===2&&d.optionImages[0]===o1&&d.optionImages[1]===null,'legacy first-image alignment');
ok(d.images.length===1&&d.images[0]===q,'no option image leaks into question');
ok(!d.images.includes(o2)&&!d.images.includes(o3),'second/third option images stay out');
const legacy={...p};delete legacy.option_html;legacy.image_urls=[q,o1];
const dl=c.draft(legacy,true);
ok(dl.images.length===1&&dl.images[0]===q,'legacy-shaped payload without option_html unchanged');
ok(dl.optionImages[0]===o1&&dl.optionImages[1]===null,'legacy option images unchanged');
ok(JSON.stringify(p)===before,'payload still immutable after legacy draft');

/* کش: فقط g10 تازه میشود. */
for(const name of ['catalog/g10.json','catalog/g10-s4.json','questions/g10.idx.json','questions/g10.p668.json','questions/g10.p1012.json']){
  const key=c.key(name);
  ok(key.includes('&m=math1-g10-6d8216b2f527b521-v1'),'experimental G10 refresh');
  ok(key.includes('&h=humanities-2d54f212b684d5c3-v1'),'old humanities kept');
  ok(key.includes('&r=languages-6aa123f7d2a886de-v1'),'old language kept');
}
for(const name of ['catalog/g1.json','questions/g11.json','images/g10.png'])ok(!c.key(name).includes('&m='),'other grade untouched');
console.log(JSON.stringify({status:'PASS',checks,experimental_rows:14849,prospective_total:70780,option_html_payload:true,network_calls:0}));
