#!/usr/bin/env node
/* Dependency-free cold/offline + deferred-fetch + stale-result regression tests. No network. */
'use strict';
const fs=require('fs'),vm=require('vm'),assert=require('assert'),path=require('path');
const R=path.join(__dirname,'..'),read=p=>fs.readFileSync(path.join(R,p),'utf8');let checks=0;
const ok=(v,m)=>{assert(v,m);checks++;};
class Node {
 constructor(tag,props={},children=[]){this.tagName=tag.toUpperCase();this.props=props;this.children=[];this.events={};this.style={};this.classList={add(){},toggle(){},remove(){}};this.value=props.value||'';this.textContent=props.text||'';this.isConnected=true;Object.assign(this,props);this.append(...children);}
 append(...xs){xs.filter(x=>x!=null).forEach(x=>this.appendChild(x));}
 appendChild(x){this.children.push(x);return x;}
 addEventListener(k,f){this.events[k]=f;}
 setAttribute(k,v){this.props[k]=v;}
 getAttribute(k){return this.props[k];}
 set innerHTML(x){this.children=[];this.html=x;}
 get innerHTML(){return this.html||'';}
 querySelectorAll(){return [];}
 remove(){this.isConnected=false;}
 fire(k){if(this.events[k])this.events[k]({target:this});if(k==='click'&&this.onclick)this.onclick({target:this});}
}
function tree(n){return [n,...n.children.flatMap(c=>c instanceof Node?tree(c):[])];}
function setup(responder){
 const body=new Node('body'),requests=[];const el=(tag,p,c)=>new Node(tag,p||{},c||[]);
 const window={ExamSite:{el,fa:String,esc:String,toast(){},emptyBox:(a,b)=>el('p',{text:b}),loading(n){n.appendChild(el('p',{text:'loading'}));},showErr(n,e){n.appendChild(el('p',{text:String(e.message)}));},rpcObj:async()=>({items:[],categories:[]})},requestIdleCallback:fn=>fn()};
 const ctx={window,document:{body,addEventListener(){},createElement:tag=>el(tag)},console,Promise,setTimeout,clearTimeout,URL,fetch:(url)=>{requests.push(url);return responder?responder(url):Promise.reject(new Error('OFFLINE'));}};
 vm.createContext(ctx);vm.runInContext(read('site/src/bankfacets.js'),ctx);
 let src=read('site/src/refbank.js');const hook='    load();\n  }';ok(src.split(hook).length===2,'unique test hook');
 src=src.replace(hook,'    load(); root.__bankUI={st:st,subjectOptions:subjectOptions,trackOptions:trackOptions,chapterOptions:chapterOptions,draw:draw,load:load,close:closeBank};\n  }').replace('  root.RefBank = {','  root.__matches=rowMatchesTrack;\n  root.RefBank = {');vm.runInContext(src,ctx);
 const select=(title,value)=>{const s=tree(body).filter(n=>n.tagName==='SELECT'&&n.title===title).at(-1);ok(!!s,'select '+title);s.value=value;s.fire('change');};
 const click=text=>{const b=tree(body).filter(n=>n.tagName==='BUTTON'&&n.textContent===text).at(-1);ok(!!b,'button '+text);b.fire('click');};
 return {window,body,ctx,requests,select,click,el};
}
const tick=()=>new Promise(resolve=>setTimeout(resolve,0));
function response(data,status=200){return {ok:status===200,status,text:async()=>JSON.stringify(data)};}
(async()=>{
 const x=setup();x.window.RefBank.open({append:true});ok(x.requests.length===0,'opening never downloads');
 for(let g=1;g<=12;g++){
  x.select('پایه',String(g));const u=x.window.__bankUI;
  ok(u.st.grade===g,'grade selected');ok(u.st.rows.length===0,'metadata never populate question results');
  ok(g===12?u.subjectOptions().length===0:u.subjectOptions().length>0,'cold subjects grade '+g);
  if(g>=10){for(const t of u.trackOptions()){
   x.select('رشته',t);const expected=x.window.BankFilterFacets.rows.filter(r=>r.grade===g&&x.window.__matches(r,t));
   ok(JSON.stringify([...u.subjectOptions()].sort())===JSON.stringify([...new Set(expected.map(r=>r.subject).filter(Boolean))].sort()),'exact track scope '+g+' '+t);
   for(const subject of u.subjectOptions()){
    x.select('درس',subject);ok(u.chapterOptions().every(c=>expected.some(r=>r.subject===subject&&r.chapter===c)),'chapter scoped '+subject);
   }
  }}
 }
 ok(x.requests.length===0,'all grades/tracks/subjects/chapters edited with zero requests');
 x.select('پایه','11');x.select('رشته','علوم و معارف اسلامی');ok(!x.window.__bankUI.subjectOptions().includes('تاریخ (۲)'),'Humanities-only does not leak to Maaref');
 x.select('رشته','انسانی');ok(x.window.__bankUI.subjectOptions().includes('تاریخ (۲)'),'Humanities history available offline');
 x.click('تأیید');await tick();await tick();ok(x.requests.length>0,'confirmation starts downloads');ok(!!x.window.__bankUI.st.error,'offline error shown after confirm');x.click('تلاش دوباره');await tick();ok(x.requests.length>32,'retry supported');x.window.__bankUI.close();
 let release;const slow=setup(url=>new Promise(resolve=>{release=()=>resolve(response([]));}));slow.window.RefBank.open({});slow.select('پایه','1');slow.click('تأیید');await tick();ok(slow.requests.length===1,'one grade catalog only');slow.click('☷');slow.select('پایه','11');slow.select('رشته','انسانی');release();await tick();await tick();ok(slow.window.__bankUI.st.grade===11&&slow.window.__bankUI.st.rows.length===0&&slow.window.__bankUI.st.filterOpen,'late response cannot overwrite new filter');slow.window.__bankUI.close();
 const rows=[{id:1,grade:1,subject:'ریاضی',chapter:'فصل ۱',type_fa:'تستی',type:'multiple',text:'Synthetic catalog'}];
 const success=setup(url=>Promise.resolve(response(url.includes('catalog/')?rows:url.includes('.idx.')?{}:{'1':{id:1,grade:1,subject:'ریاضی',q_html:'<p>Synthetic only</p>',options:['A','B','C'],correct_index:1,type:'multiple'}})));
 success.window.RefBank.open({});success.select('پایه','1');success.click('تأیید');for(let i=0;i<8;i++)await tick();
 ok(success.window.__bankUI.st.rows.length===1,'selected catalog loaded');ok(success.requests.some(u=>u.includes('questions/')),'first page details start after catalog');ok(!!success.window.__bankUI.st.details[1],'question details visible');const before=success.requests.length;success.click('☷');success.select('نوع سؤال','تستی');ok(success.requests.length===before,'reopening/filter edits no downloads');success.click('تأیید');await tick();ok(success.requests.length===before,'same-grade cached catalog/details reused');success.window.__bankUI.close();
 // Run exact production chooser and school functions in their normal closure dependencies.
 const b=setup();let src=read('site/src/builder.js');let functions=src.slice(src.indexOf('    function openBank()'),src.indexOf('    /* --- پیش‌نمایش --- */',src.indexOf('    function openBank()')));
 let rpcs=[],added=0;b.window.ExamSite.rpcObj=async(name)=>{rpcs.push(name);if(name==='native_school_bank_v1')return {items:[{id:7,subject:'درس',teacher:'همکار',question:{text:'Fixture',options:['A','B','C'],correctIndex:2}}]};return {items:[],categories:[]};};b.window.BankPicker={DIFFICULTY_LABELS:[],filterItems:x=>x};
 Object.assign(b.ctx,{S:b.window.ExamSite,el:b.el,fa:String,toast(){},uuid:()=> 'new-copy',state:{questions:[],selected:0},decodeQuestion:q=>JSON.parse(JSON.stringify(q)),mark:()=>added++,drawList(){},drawEditor(){}});
 vm.runInContext(functions+';window.openBank=openBank;',b.ctx);b.window.openBank();ok(rpcs.length===0,'chooser makes no RPC');const labels=tree(b.body).filter(n=>n.tagName==='BUTTON').map(n=>n.textContent);for(const v of ['🏛 بانک مرجع','🏫 بانک مدرسه','👤 بانک شخصی'])ok(labels.includes(v),'choice '+v);
 b.click('🏫 بانک مدرسه');await tick();ok(rpcs.join()==='native_school_bank_v1','school uses authorized read RPC only');b.click('افزودن به آزمون');ok(b.ctx.state.questions.length===1&&added===1,'school adds independent draft');ok(b.ctx.state.questions[0].id==='new-copy'&&b.ctx.state.questions[0].correctIndex===2&&b.ctx.state.questions[0].options.length===3,'key/choice count preserved with fresh draft ID');
 b.window.openBank();b.click('👤 بانک شخصی');await tick();ok(rpcs.at(-1)==='native_bank_snapshot_v1','personal source uses existing snapshot');
 console.log(JSON.stringify({status:'PASS_BANK_ENTRY_FILTERS',checks,external_network_requests:0,cold_filter_downloads:0,all_metadata_grades:12,school_remote_writes:0}));
})().catch(e=>{console.error(e);process.exit(1);});
