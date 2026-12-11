'use strict';
// Execute actual renderer/filter helpers. Metadata-only fixtures; no question bank in Git.
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert');
const root=path.resolve(__dirname,'..');const sourcePath=process.argv[2]||path.join(root,'site/src/refbank.js');let source=fs.readFileSync(sourcePath,'utf8'),checks=0;
function ok(v,msg){assert(v,msg);checks++;}
const start=source.indexOf('  var TRACK_ALIASES ='),end=source.indexOf('  var TYPES =',start);ok(start>=0&&end>start,'actual track helpers');
const ctx={};vm.createContext(ctx);vm.runInContext(source.slice(start,end),ctx);
const tracks=['ریاضی فیزیک','علوم تجربی','انسانی','علوم و معارف اسلامی'];
const subjects={'فارسی (1)':'persian-g10-6aa123f7d2a886de','انگلیسی (1)':'english-g10-6aa123f7d2a886de'};
let rows=[],id=90000000;
for(const [subject,shared_bank] of Object.entries(subjects)){
 const row={id:id++,grade:10,track:'',subject,shared_bank,eligible_tracks:tracks.slice(),chapter:'synthetic-chapter',type_fa:'تستی'};
 for(const track of ['',...tracks,'معارف','علوم انسانی','ادبیات و علوم انسانی'])ok(ctx.rowMatchesTrack(row,track),'language shared match '+track);
 for(const track of ['هنرستان','عمومی','ساختگی'])ok(!ctx.rowMatchesTrack(row,track),'other tracks excluded '+track);
 ok(new Set(ctx.rowTracks(row)).size===4,'exact four distinct memberships');
 for(let g=1;g<=12;g++)if(g!==10)for(const track of tracks)ok(!ctx.rowMatchesTrack({...row,grade:g},track),'other grade excluded');
 for(const change of [{grade:'10'},{subject:'زیست شناسی (1)'},{subject:'فیزیک (1)'},{shared_bank:''},{shared_bank:'wrong-marker'},{eligible_tracks:[]},{eligible_tracks:[...tracks,tracks[0]]},{eligible_tracks:[...tracks.slice(0,3),tracks[0]]},{eligible_tracks:tracks.slice(0,3)},{eligible_tracks:[...tracks.slice(0,3),'هنرستان']}])for(const track of tracks)ok(!ctx.rowMatchesTrack({...row,...change},track),'malformed metadata not broadened');
 for(const track of tracks)ok(ctx.rowMatchesTrack({...row,eligible_tracks:tracks.slice().reverse()},track),'membership order irrelevant');
 ok(ctx.rowMatchesTrack({...row,track:'علوم تجربی'},'علوم تجربی'),'legacy track kept');ok(!ctx.rowMatchesTrack({...row,track:'علوم تجربی'},'انسانی'),'nonblank legacy not shared');
 const count=subject==='فارسی (1)'?2601:4543;for(let i=0;i<count;i++)rows.push({...row,id:id++});
}
// V402: جغرافیای ایران — بانک مشترک چهار رشته‌ای (بدون دست‌زدن به شمارش‌های بالا).
const geoRow={id:id++,grade:10,track:'',subject:'جغرافیای ایران',shared_bank:'geography-g10-5ef2981d5ec6c254',eligible_tracks:tracks.slice(),chapter:'synthetic-chapter',type_fa:'تستی'};
for(const track of ['',...tracks,'معارف','علوم انسانی','ادبیات و علوم انسانی'])ok(ctx.rowMatchesTrack(geoRow,track),'geography shared match '+track);
for(const track of ['هنرستان','عمومی','ساختگی'])ok(!ctx.rowMatchesTrack(geoRow,track),'geography excluded '+track);
ok(new Set(ctx.rowTracks(geoRow)).size===4,'geography exact four memberships');
ok(!ctx.rowMatchesTrack({...geoRow,shared_bank:'wrong-marker'},'انسانی'),'geography wrong marker not broadened');
ok(!ctx.rowMatchesTrack({...geoRow,eligible_tracks:tracks.slice(0,3)},'انسانی'),'geography three tracks not broadened');
ok(!ctx.rowMatchesTrack({...geoRow,grade:11},'انسانی'),'geography other grade excluded');
// V403: نگارش (١) — بانک مشترک چهار رشته‌ای (بدون دست‌زدن به شمارش‌های بالا).
const negarehRow={id:id++,grade:10,track:'',subject:'نگارش (١)',shared_bank:'writing-g10-0ea587836fba1934',eligible_tracks:tracks.slice(),chapter:'synthetic-chapter',type_fa:'تستی'};
for(const track of ['',...tracks,'معارف','علوم انسانی','ادبیات و علوم انسانی'])ok(ctx.rowMatchesTrack(negarehRow,track),'negareh shared match '+track);
for(const track of ['هنرستان','عمومی','ساختگی'])ok(!ctx.rowMatchesTrack(negarehRow,track),'negareh excluded '+track);
ok(new Set(ctx.rowTracks(negarehRow)).size===4,'negareh exact four memberships');
ok(!ctx.rowMatchesTrack({...negarehRow,shared_bank:'wrong-marker'},'انسانی'),'negareh wrong marker not broadened');
ok(!ctx.rowMatchesTrack({...negarehRow,eligible_tracks:tracks.slice(0,3)},'انسانی'),'negareh three tracks not broadened');
ok(!ctx.rowMatchesTrack({...negarehRow,grade:11},'انسانی'),'negareh other grade excluded');
const original=JSON.stringify(rows);for(const track of ['',...tracks]){const filtered=rows.filter(r=>ctx.rowMatchesTrack(r,track));ok(filtered.length===7144,'all source metadata rows match once');ok(new Set(filtered.map(r=>r.id)).size===7144,'no duplicate IDs');}
ok(JSON.stringify(rows)===original,'source metadata immutable');
// Exercise the actual UI subject/chapter/results paths with no network or drawing.
const anchor='    load();\n  }';ok(source.split(anchor).length===2,'UI test hook unique');
source=source.replace(anchor,'    root.__ui={st:st,filtered:filtered,subjectOptions:subjectOptions,chapterOptions:chapterOptions};\n  }');
function node(){return {appendChild(){},addEventListener(){},remove(){},setAttribute(){}};}
source=source.replace('  root.RefBank = {','  root.__cacheTest={key:shardCacheKey,url:url};\n  root.RefBank = {');
const window={ExamSite:{el:node,fa:String,esc:String,toast(){}}};const document={body:node(),addEventListener(){}};
vm.runInNewContext(source,{window,document,console,Promise,setTimeout,clearTimeout,URL});
for(const p of ['catalog/g10.json','catalog/g10-s1.json','catalog/g10-s2.json','questions/g10.json','questions/g10.idx.json','questions/g10.p209.json']){ok(window.__cacheTest.key(p).includes('&r=languages-6aa123f7d2a886de-v1')&&window.__cacheTest.key(p).includes('&t=tarih-g10-6d7e302c6a7caec-v1')&&window.__cacheTest.key(p).includes('&g=geography-g10-5ef2981d5ec6c254-v1')&&window.__cacheTest.key(p).includes('&n=writing-g10-0ea587836fba1934-v1'),'new G10 cache key with tarih+geography+negareh revisions');ok(window.__cacheTest.url(p).endsWith(window.__cacheTest.key(p)),'network and IDB keys consistent');}
for(const p of ['catalog/g1.json','catalog/g11.json','questions/g9.json','questions/g100.json','images/g10.webp'])ok(!window.__cacheTest.key(p).includes('&r='),'other grade cache keys unchanged');
if(source.includes('var IDB_NAME'))ok(source.includes('var key = shardCacheKey(path);'),'IDB must use the new key without cache deletion');
window.RefBank.open({});let ui=window.__ui;
ui.st.grade=10;ui.st.rows=rows;
for(const track of ['',...tracks,'معارف','علوم انسانی']){
 ui.st.track=track;ui.st.subject='';ok(ui.filtered().length===7144,'actual results contain both banks once');const options=ui.subjectOptions();for(const subject of Object.keys(subjects)){ok(options.includes(subject),'actual subject filter retains '+subject);ui.st.subject=subject;ok(ui.filtered().length===(subject==='فارسی (1)'?2601:4543),'actual subject result count');ok(ui.chapterOptions().includes('synthetic-chapter'),'actual chapters retained');}ui.st.subject='';
}
ui.st.track='هنرستان';ui.st.subject='';ok(ui.filtered().length===0,'actual results exclude vocational');for(const subject of Object.keys(subjects))ok(!ui.subjectOptions().includes(subject),'shared labels not leaked');
const legacy={id:42,grade:10,track:'علوم تجربی',subject:'زیست شناسی (1)'};ok(ctx.rowMatchesTrack(legacy,'علوم تجربی'),'biology stays science only');ok(!ctx.rowMatchesTrack(legacy,'انسانی'),'biology not shared');ok(!ctx.rowMatchesTrack({id:43,grade:10,track:''},'علوم تجربی'),'unmarked blank legacy not promoted');
console.log(JSON.stringify({status:'PASS',checks,metadata_rows:rows.length,actual_helpers_and_ui:true,network_calls:0,content_in_git:false}));
