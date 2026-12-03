'use strict';
// Actual refbank.js functions, instrumented only in this test's VM. No DOM/network package.
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert');
const root=path.resolve(__dirname,'..');let assertions=0;
function ok(x,msg){assert(x,msg);assertions++;}
function env(){
 let source=fs.readFileSync(path.join(root,'site/src/refbank.js'),'utf8');
 const anchor='    load();\n  }';ok(source.split(anchor).length===2,'unique open hook');
 source=source.replace(anchor,"    root.__ui={st:st,filtered:filtered,subjectOptions:subjectOptions,chapterOptions:chapterOptions,typeOptions:typeOptions,addRows:addRows,pickedRows:pickedRows,draw:draw,preview:preview};\n  }");
 source=source.replace('  root.RefBank = {','  if (typeof questionsFor === "function") questionsFor = root.__fetchQuestions; questions = root.__fetchQuestions;\n  root.RefBank = {');
 function node(){return {appendChild(){},addEventListener(){},remove(){},setAttribute(){}};}
 const document={body:node(),addEventListener(){}};
 const events={requests:0,added:[],toast:[]};
 const payloads={};
 const window={ExamSite:{el:node,fa:String,esc:String,toast(x){events.toast.push(x);},go(route,args){events.added.push(...args.refAdd);}},__fetchQuestions(){events.requests++;return Promise.resolve(payloads);}};
 vm.runInNewContext(source,{window,document,console,Promise,setTimeout,clearTimeout,URL});
 window.RefBank.open({});return {window,ui:window.__ui,events,payloads};
}
function question(id,grade=10){return {id,grade,track:'علوم تجربی',subject:'زیست شناسی (١)',chapter:'synthetic',text:'Synthetic test question',q_html:'<p>Synthetic test question</p>',answer_html:'<p>Synthetic answer</p>',type:'multiple',options:['a','b','c','d'],correct_index:0,option_images:[null,null,null,null],image_urls:[]};}
const tick=()=>new Promise(resolve=>setImmediate(resolve));
(async()=>{
 const {window:w,ui,events,payloads}=env();
 ok(w.RefBank.selectionPolicyVersion==='biology-g10-quarantine-v1');
 for(const grade of [10,'10',0,undefined,-1,13,'bad']){
  ok(!w.RefBank.isSelectable({id:2420582,grade}),'blocked legacy/unknown grade');
  ok(!w.RefBank.isSelectable({id:'2420582',grade}),'blocked string ID');
 }
 for(const grade of [1,9,11,12])ok(w.RefBank.isSelectable({id:2420582,grade}),'other known grade unchanged');
 ok(!w.RefBank.isSelectable({id:2420582,grade:9},10),'context10 cannot bypass');
 for(const subject of ['زیست شناسی (1)','زیست شناسی (١)','',undefined])ok(!w.RefBank.isSelectable({id:2420582,grade:10,subject}),'subject aliases/missing cannot bypass');
 for(const id of [2363860,2420581,2420583,2454367,1203312])ok(w.RefBank.isSelectable({id,grade:10}),'unrelated IDs unchanged');
 const blocked=question(2420582),allowed=question(101);
 payloads[101]=allowed;payloads[2420582]=blocked;
 ok(JSON.stringify(blocked)===JSON.stringify(question(2420582)),'test fixture stable');
 assert.throws(()=>w.RefBank.draft(blocked,true),/QUARANTINED/);assertions++;
 ui.st.grade=10;ui.st.rows=[blocked,allowed];ui.st.picked={2420582:1,101:1};
 ok(ui.filtered().length===1&&ui.filtered()[0].id===101,'warm cached row filtered');
 ok(ui.pickedRows().length===1,'stale pick excluded from count/bulk');
 ui.st.query='Synthetic';ok(ui.filtered().length===1,'search excludes');ui.st.query='';
 ui.st.rows=[{...blocked,subject:'quarantine-only-subject',chapter:'quarantine-only-chapter',type_fa:'quarantine-only-type'},allowed];
 ok(!ui.subjectOptions().includes('quarantine-only-subject'),'subject excludes');
 ui.st.subject='quarantine-only-subject';ok(ui.chapterOptions().length===0,'chapter excludes');ui.st.subject='';
 ok(!ui.typeOptions().includes('quarantine-only-type'),'data-derived type excludes');
 ui.preview(blocked);await tick();ok(events.requests===0,'stale preview blocked before read');
 ui.addRows([blocked]);await tick();ok(events.requests===0,'single block before any read');ok(events.added.length===0,'no single add');
 ui.addRows([blocked,allowed]);await tick();await tick();ok(events.added.length===1&&events.added[0].text.includes('Synthetic'),'mixed bulk adds eligible only');
 const priorAdds=events.added.length;payloads[101]=blocked;
 ui.addRows([allowed]);await tick();await tick();ok(events.added.length===priorAdds,'payload final gate blocks quarantined payload');
 const raw=JSON.stringify(blocked);ok(JSON.stringify(payloads[2420582])===raw,'raw cached record remains');
 // Offline/warm-cache injection exercises old rows with no status field; no live fetch performed.
 console.log(JSON.stringify({status:'PASS',assertions,actual_web_functions_in_vm:true,warm_legacy_rows:true,stale_picks:true,final_payload_gate:true,raw_preserved:true,network_calls:0,android_e2e:false}));
})().catch(e=>{console.error(e);process.exit(1);});
