'use strict';
const fs=require('fs'),vm=require('vm'),assert=require('assert'),path=require('path');
let source=fs.readFileSync(path.join(__dirname,'../site/src/refbank.js'),'utf8'),checks=0;
function ok(v,m){assert(v,m);checks++;}
function node(){return {appendChild(){},addEventListener(){},remove(){},setAttribute(){}};}
source=source.replace('    load();\n  }','    root.__ui={st:st,filtered:filtered,subjectOptions:subjectOptions};\n  }');
source=source.replace('  root.RefBank = {','  root.__contract={draft:draft,matches:rowMatchesTrack,key:shardCacheKey};\n  root.RefBank = {');
let window={ExamSite:{el:node,fa:String,esc:String,toast(){}}};
vm.runInNewContext(source,{window,document:{body:node(),addEventListener(){}},console,Promise,setTimeout,clearTimeout,URL});
let c=window.__contract;
let row={id:406000001,grade:10,track:'',subject:'عربی، زبان قرآن (۱)',chapter:'درس ١',type:'multiple',type_fa:'تستی',shared_bank:'arabic-g10-e229a2fe0c5e2fb2',eligible_tracks:['ریاضی فیزیک','علوم تجربی']};
for(const t of ['','ریاضی فیزیک','علوم تجربی','تجربی'])ok(c.matches(row,t),'approved '+t);
for(const t of ['انسانی','علوم و معارف اسلامی','معارف','هنرستان','عمومی'])ok(!c.matches(row,t),'excluded '+t);
for(const bad of [{...row,grade:11},{...row,subject:'عربی'},{...row,shared_bank:''},{...row,eligible_tracks:['علوم تجربی','علوم تجربی']},{...row,eligible_tracks:['ریاضی فیزیک','علوم تجربی','انسانی']},{...row,track:'انسانی'}])ok(!c.matches(bad,'علوم تجربی')&&!c.matches(bad,'ریاضی فیزیک'),'exact marker');
for(const name of ['catalog/g10.json','catalog/g10-s14.json','questions/g10.json','questions/g10.idx.json','questions/g10.p2337.json'])ok(c.key(name).includes('&a=arabic-g10-e229a2fe0c5e2fb2-v1'),'g10 cache '+name);
for(const name of ['catalog/g9.json','catalog/g11-s1.json','questions/g11.idx.json','images/g10.webp'])ok(!c.key(name).includes('&a='),'unaffected '+name);
window.RefBank.open({});const ui=window.__ui;ui.st.grade=10;
let candidate=process.argv[2] ? JSON.parse(fs.readFileSync(process.argv[2],'utf8')) : Array.from({length:8583},(_,i)=>({...row,id:406000001+i}));
ui.st.rows=candidate;ui.st.subject=row.subject;
for(const t of ['','ریاضی فیزیک','علوم تجربی']){ui.st.track=t;ok(ui.filtered().length===8583,'UI records '+t);ok(ui.subjectOptions().includes(row.subject),'subject visible '+t);}
for(const t of ['انسانی','علوم و معارف اسلامی','هنرستان']){ui.st.track=t;ok(ui.filtered().length===0,'UI exclusion '+t);ok(!ui.subjectOptions().includes(row.subject),'subject absent '+t);}
console.log(JSON.stringify({status:'PASS',checks,records:candidate.length,network_calls:0}));
