/* Reference-bank answer images: actual results/preview/appendAnswer/draft functions.
 * Node: tiny offline DOM adapter; browser harness runs the same suite on native DOM.
 * No production hooks, data mutation, fetch or external test dependencies.
 */
(function (host) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;
  const fs = node ? require('fs') : null;
  const vm = node ? require('vm') : null;
  const path = node ? require('path') : null;
  const assert = (v, message) => { if (!v) throw new Error(message); };
  class MiniNode {
    constructor(tag) { this.tagName=tag.toUpperCase();this.children=[];this.attrs={};this.style={};this.classList={add:()=>{}};this._html='';this.textContent='';this.parentNode=null; }
    appendChild(c) { this.children.push(c);c.parentNode=this;return c; }
    setAttribute(k,v) { this.attrs[k]=String(v); }
    getAttribute(k) { return this.attrs[k] === undefined ? null : this.attrs[k]; }
    addEventListener() {}
    remove() { if(this.parentNode){this.parentNode.children=this.parentNode.children.filter(c=>c!==this);this.parentNode=null;} }
    set innerHTML(s) { this._html=String(s);this.children=[]; }
    get innerHTML() { return this._html; }
    get firstChild() { return this.children[0] || null; }
    querySelectorAll(selector) {
      const out=[];
      const matches=e=>selector==='img'?e.tagName==='IMG':selector[0]==='.'?String(e.getAttribute('class')||'').split(/\s+/).includes(selector.slice(1)):e.tagName===selector.toUpperCase();
      const walk=e=>{
        if(selector==='img')for(const m of e._html.matchAll(/<img\b[^>]*\bsrc\s*=\s*(["'])(.*?)\1[^>]*>/gi)){const im=new MiniNode('img');im.setAttribute('src',m[2]);out.push(im);}
        e.children.forEach(c=>{if(matches(c))out.push(c);walk(c);});
      };
      walk(this);return out;
    }
    querySelector(s) { return this.querySelectorAll(s)[0] || null; }
  }
  function environment(source, nativeDocument) {
    const doc=nativeDocument || {body:new MiniNode('body'),addEventListener(){}};
    const el=(tag,attrs,children)=>{
      const e=nativeDocument ? doc.createElement(tag) : new MiniNode(tag);
      Object.entries(attrs||{}).forEach(([k,v])=>{if(v==null)return;if(k==='text')e.textContent=v;else if(k.startsWith('on'))e[k]=v;else e.setAttribute(k,v);});
      (children||[]).forEach(c=>e.appendChild(c));return e;
    };
    const events={errors:[],added:[],fetches:0};const payloads={};
    const win={ExamSite:{el,fa:String,esc:String,toast(x,kind){if(kind==='err')events.errors.push(x);},emptyBox(a,b){return el('p',{text:b});},go(route,args){events.added.push(...args.refAdd);}},__fixtureFetch(){events.fetches++;return Promise.resolve(payloads);}};
    const hook='    load();\n  }';assert(source.split(hook).length===2,'unique offline UI hook');
    let code=source.replace(hook,'    root.__answerTest = {st:st,appendAnswer:appendAnswer,results:results,preview:preview,addRows:addRows};\n  }');
    const anchor='  root.RefBank = {';assert(code.split(anchor).length===2,'unique public API hook');
    code=code.replace(anchor,'  questions = root.__fixtureFetch; if (typeof questionsFor === "function") questionsFor = root.__fixtureFetch;\n'+anchor);
    if(!node || nativeDocument)new Function('window','document',code)(win,doc);
    else vm.runInNewContext(code,{window:win,document:doc,console,Promise,setTimeout,clearTimeout,URL});
    win.RefBank.open({});return {win,doc,el,payloads,events,ui:win.__answerTest};
  }
  async function suite(source, nativeDocument) {
    let assertions=0,cases=0;const ok=(v,m)=>{assertions++;assert(v,m);};
    const e=environment(source,nativeDocument);
    const duplicate="      splitImages(p).answer.forEach(function (u) { ans.appendChild(el('img', {src: u, alt: 'تصویر پاسخ', loading: 'lazy'})); });";
    const marker='      /* Inline answer images are already rendered by fillHtml; do not append them again. */';
    // Reconstruct only the pre-fix rendering line to pin unchanged builder output.
    const baseline=environment(source.includes(marker)?source.replace(marker,duplicate):source,null);
    const svg=(label)=>'data:image/svg+xml;base64,'+(node?Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="96" height="64"><rect width="96" height="64" fill="#d4eee4"/><text x="16" y="38">'+label+'</text></svg>').toString('base64'):btoa('<svg xmlns="http://www.w3.org/2000/svg" width="96" height="64"><rect width="96" height="64" fill="#d4eee4"/><text x="16" y="38">'+label+'</text></svg>'));
    const a=svg('A'),b=svg('B'),q=svg('Q'),o=svg('O');
    const fixtures=[
      {name:'one inline image',html:'<p>Answer before</p><img src="'+a+'"><p>Answer after</p>',text:'Answer before Answer after',images:[a],visible:1},
      {name:'two distinct inline images',html:'<p>A</p><img src="'+a+'"><p>B</p><img src="'+b+'">',text:'A B',images:[a,b],visible:2},
      {name:'same image intentionally twice in source',html:'<img src="'+a+'"><p>Repeat is intentional</p><img src="'+a+'">',text:'Repeat is intentional',images:[a],visible:2},
      {name:'single-quoted source image',html:"<p>Answer</p><img src='"+a+"'>",text:'Answer',images:[a],visible:1},
      {name:'image-only answer',html:'<img src="'+a+'">',text:'',images:[a],visible:1},
      {name:'formula and inline image',html:'<p>\\(x^2+1\\)</p><img src="'+a+'">',text:'\\(x^2+1\\)',images:[a],visible:1},
      {name:'text-only fallback',html:'',text:'Plain answer',images:[],visible:0},
      {name:'no answer',html:'',text:'',images:[],visible:0}
    ];
    const tick=async()=>{await Promise.resolve();await Promise.resolve();await Promise.resolve();};
    for(let grade=1;grade<=12;grade++)for(const subject of ['ریاضی','علوم تجربی','فارسی','زیست شناسی (1)','فیزیک (1)'])for(const f of fixtures){
      const p={id:101,grade,track:grade>=10?'علوم تجربی':'',subject,chapter:'fixture',topic:'fixture',text:'Question',q_html:'<p>Question</p><img src="'+q+'">',answer_html:f.html,answer_text:f.text,options:['A','B','C','D'],correct_index:1,option_images:[o,null,null,null],image_urls:[q,o,...f.images],type:'multiple',type_fa:'تستی'};
      const raw=JSON.stringify(p);cases++;e.payloads[101]=p;e.ui.st.grade=grade;e.ui.st.rows=[p];e.ui.st.details={101:p};e.ui.st.includeAnswer=true;e.ui.st.includeAnswerById={};
      const panel=e.ui.results();let ans=panel.querySelector('.ref-answer-details');
      ok((ans?ans.querySelectorAll('img').length:0)===f.visible,'bank answer image count: '+grade+'/'+subject+'/'+f.name);
      ok(!!ans===!!(f.html||f.text),'answer section presence');
      const question=panel.querySelector('.ref-question-body');ok(question.querySelectorAll('img').length===1,'question image unchanged');
      e.ui.preview(p);await tick();
      const previews=e.doc.body.querySelectorAll('.refbank-preview');ok(previews.length===1,'one actual preview opened');const pc=previews[0];ans=pc.querySelector('.ref-answer-details');
      ok((ans?ans.querySelectorAll('img').length:0)===f.visible,'preview answer image count: '+f.name);
      pc.parentNode.remove();
      const before=JSON.stringify(baseline.win.RefBank.draft(p,true));const after=JSON.stringify(e.win.RefBank.draft(p,true));ok(before===after,'builder draft with answer unchanged');
      ok(JSON.stringify(baseline.win.RefBank.draft(p,false))===JSON.stringify(e.win.RefBank.draft(p,false)),'builder draft without answer unchanged');
      const draft=e.win.RefBank.draft(p,true);ok(draft.answerImages.length===f.images.length,'builder answer images remain deduplicated');ok(draft.optionImages[0]===o,'option image unchanged');
      e.ui.st.includeAnswer=false;ok(e.ui.results().querySelectorAll('.ref-answer-details').length===0,'answer hidden in bank when unchecked');
      e.ui.preview(p);await tick();const hidden=e.doc.body.querySelector('.refbank-preview');ok(hidden.querySelectorAll('.ref-answer-details').length===0,'answer hidden in preview when unchecked');hidden.parentNode.remove();
      e.ui.st.includeAnswer=true;const count=e.events.added.length;e.ui.addRows([p]);await tick();ok(e.events.added.length===count+1,'actual add-to-exam path works');ok(JSON.stringify(e.events.added[count])===after,'added exam draft unchanged');
      ok(JSON.stringify(p)===raw,'raw payload never modified');ok(e.events.errors.length===0,'no UI errors');
    }
    return {status:'PASS',cases,assertions,grades:12,subjectFixtures:5,actualBankAndPreviewFunctions:true,actualAddToExamPath:true,payloadUnchanged:true,intentionalRepeatedSourceImagesPreserved:true,nativeBrowserDOM:!!nativeDocument,liveNetworkCalls:0};
  }
  if(node){
    module.exports={suite,environment};
    if(require.main===module){const source=process.argv[2]||path.join(__dirname,'../site/src/refbank.js');suite(fs.readFileSync(source,'utf8')).then(r=>console.log(JSON.stringify(r))).catch(e=>{console.error(e.stack);process.exit(1);});}
  }else host.AnswerImageRegression={suite,environment};
})(typeof window==='undefined'?globalThis:window);
