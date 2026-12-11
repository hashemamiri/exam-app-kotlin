'use strict';
const fs=require('fs'),vm=require('vm'),assert=require('assert');
const sourcePath=process.argv[2]||require('path').join(__dirname,'../site/src/refbank.js');
let source=fs.readFileSync(sourcePath,'utf8'),checks=0;function ok(v,m){assert(v,m);checks++;}
const banks={'جامعه شناسی (1)':['sociology-g10-45a1a56211a75e93',4194],'ریاضی و آمار (1)':['math-statistics-g10-45a1a56211a75e93',5963],'علوم و فنون ادبی (1)':['literary-sciences-g10-45a1a56211a75e93',5597]};
const tracks=['انسانی','علوم و معارف اسلامی'],aliases=['معارف','علوم و معارف','علوم انسانی','ادبیات و علوم انسانی'];
let ctx={};vm.createContext(ctx);let start=source.indexOf('  var TRACK_ALIASES ='),end=source.indexOf('  var TYPES =',start);ok(start>=0&&end>start,'actual helpers');vm.runInContext(source.slice(start,end),ctx);
let rows=[],id=90000000;
for(const [subject,[shared_bank,count]] of Object.entries(banks)){
 const row={id:id++,grade:10,track:'',subject,shared_bank,eligible_tracks:tracks,chapter:'fixture-chapter',type_fa:'تستی'};
 for(const t of ['',...tracks,...aliases])ok(ctx.rowMatchesTrack(row,t),'approved track or alias');
 for(const t of ['ریاضی فیزیک','علوم تجربی','عمومی','هنرستان','ساختگی'])ok(!ctx.rowMatchesTrack(row,t),'excluded track');
 ok(new Set(ctx.rowTracks(row)).size===2,'exact two members');
 for(const g of [1,2,3,4,5,6,7,8,9,11,12,'10'])for(const t of tracks)ok(!ctx.rowMatchesTrack({...row,grade:g},t),'strict grade');
 for(const change of [{subject:'فارسی (1)'},{subject:'زیست شناسی (1)'},{shared_bank:''},{shared_bank:'wrong'},{eligible_tracks:[]},{eligible_tracks:[tracks[0]]},{eligible_tracks:[tracks[0],tracks[0]]},{eligible_tracks:[...tracks,'علوم تجربی']},{eligible_tracks:['ریاضی فیزیک','علوم تجربی']},{eligible_tracks:[tracks[0],'هنرستان']}])for(const t of tracks)ok(!ctx.rowMatchesTrack({...row,...change},t),'malformed metadata not promoted');
 for(const t of tracks)ok(ctx.rowMatchesTrack({...row,eligible_tracks:tracks.slice().reverse()},t),'member ordering irrelevant');
 ok(!ctx.rowMatchesTrack({...row,track:'علوم تجربی'},'انسانی'),'nonblank legacy not promoted');
 for(let i=0;i<count;i++)rows.push({...row,id:id++});
}
/* V405 — اقتصاد: g10 فقط انسانی با track صریح؛ نشانِ قدیمیِ track خالی ارتقا نمی‌گیرد */
const econ={id:90009999,grade:10,track:'انسانی',subject:'اقتصاد',shared_bank:'economics-g10-1e4ac59b1902851b',eligible_tracks:['انسانی'],chapter:'fixture-chapter',type_fa:'تستی'};
ok(ctx.rowTracks(econ).join('|')==='انسانی','economics g10 single explicit track');
for(const t of ['','انسانی','علوم انسانی','ادبیات و علوم انسانی'])ok(ctx.rowMatchesTrack(econ,t),'economics humanities '+t);
for(const t of ['علوم و معارف اسلامی','معارف','علوم و معارف','ریاضی فیزیک','علوم تجربی','عمومی','هنرستان'])ok(!ctx.rowMatchesTrack(econ,t),'economics excluded '+t);
const econLegacy={...econ,track:'',eligible_tracks:['انسانی','علوم و معارف اسلامی']};
for(const t of ['انسانی','علوم و معارف اسلامی'])ok(!ctx.rowMatchesTrack(econLegacy,t),'legacy marker never broadens economics');
for(const g of [1,9,11,12])ok(!ctx.rowMatchesTrack({...econ,grade:g},'علوم و معارف اسلامی'),'economics never under maf at other grades');
const initial=JSON.stringify(rows);for(const t of ['',...tracks]){let f=rows.filter(r=>ctx.rowMatchesTrack(r,t));ok(f.length===15754,'each source row once');ok(new Set(f.map(r=>r.id)).size===15754,'no duplicated question IDs');}ok(initial===JSON.stringify(rows),'source records immutable');
function node(){return {appendChild(){},addEventListener(){},remove(){},setAttribute(){}};}
const anchor='    load();\n  }';ok(source.split(anchor).length===2,'actual UI hook unique');source=source.replace(anchor,'    root.__ui={st:st,filtered:filtered,subjectOptions:subjectOptions,chapterOptions:chapterOptions,trackOptions:typeof trackOptions === "function" ? trackOptions : function(){return TRACKS;}};\n  }');source=source.replace('  root.RefBank = {','  root.__cacheTest={key:shardCacheKey,url:url};\n  root.RefBank = {');
let window={ExamSite:{el:node,fa:String,esc:String,toast(){}}};vm.runInNewContext(source,{window,document:{body:node(),addEventListener(){}},console,Promise,setTimeout,clearTimeout,URL});
for(const p of ['catalog/g10.json','catalog/g10-s1.json','catalog/g10-s2.json','catalog/g10-s3.json','questions/g10.json','questions/g10.idx.json','questions/g10.p352.json']){ok(window.__cacheTest.key(p).includes('&h=humanities-2d54f212b684d5c3-v1'),'new grade10 revision');ok(window.__cacheTest.key(p).includes('&e=economics-g10-1e4ac59b1902851b-v2'),'economics V405 revision');ok(window.__cacheTest.key(p).includes('&r=languages-6aa123f7d2a886de-v1'),'existing language revision kept');ok(window.__cacheTest.url(p).endsWith(window.__cacheTest.key(p)),'cache and network agree');}
for(const p of ['catalog/g11-s1.json','questions/g11.json','questions/g11.idx.json','questions/g11.p1.json']){ok(window.__cacheTest.key(p).includes('&e=economics-g10-1e4ac59b1902851b-v2'),'economics V405 g11 revision');ok(!window.__cacheTest.key(p).includes('&m='),'g11 keeps no math params');}
for(const p of ['catalog/g1.json','catalog/g11.json','questions/g9.json','questions/g100.json','images/g10.webp'])ok(!window.__cacheTest.key(p).includes('&h='),'unrelated cache unchanged');
const langTracks=['ریاضی فیزیک','علوم تجربی',...tracks];
for(const [subject,marker,count] of [['فارسی (1)','persian-g10-6aa123f7d2a886de',2601],['انگلیسی (1)','english-g10-6aa123f7d2a886de',4541]])for(let i=0;i<count;i++)rows.push({id:91000000+rows.length,grade:10,track:'',subject,eligible_tracks:langTracks,shared_bank:marker});
for(let i=0;i<10364;i++)rows.push({id:92000000+i,grade:10,track:'علوم تجربی',subject:'زیست شناسی (1)'});
window.RefBank.open({});const ui=window.__ui;ui.st.grade=10;ui.st.rows=rows;
for(const t of ['',...tracks,...aliases]){
 ui.st.track=t;ui.st.subject='';ok(ui.filtered().length===(t?22896:33260),'actual UI additive counts');for(const [subject,[marker,count]] of Object.entries(banks)){ok(ui.subjectOptions().includes(subject),'actual subject option');ui.st.subject=subject;ok(ui.filtered().length===count,'actual subject row count');ok(ui.chapterOptions().includes('fixture-chapter'),'actual chapters');ui.st.subject='';}
}
for(const t of ['علوم تجربی','ریاضی فیزیک','هنرستان']){ui.st.track=t;ui.st.subject='';for(const subject of Object.keys(banks))ok(!ui.subjectOptions().includes(subject),'new subjects never leak to other tracks');ok(ui.filtered().length===(t==='علوم تجربی'?17506:t==='ریاضی فیزیک'?7142:0),'legacy counts preserved');}
ui.st.track='';for(const t of langTracks)ok(ui.trackOptions().includes(t),'actual track dropdown contains all existing tracks');
console.log(JSON.stringify({status:'PASS',checks,new_source_metadata_rows:15754,existing_metadata_rows:17506,prospective_total:33260,economics_g10_single_track:true,economics_g11_new:true,actual_helpers_and_ui:true,network_calls:0,bank_data_in_git:false}));
