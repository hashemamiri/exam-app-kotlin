/* V139 — فاز ۲ سایت: سازندهٔ آزمون (آنلاین + چاپی)
   قرارداد ذخیره عیناً SupabaseExamBuilderRepository.save → native_save_exam_v2(p_payload) و
   کدگذاری سؤال‌ها عیناً ExamQuestionCodec.encode (کلیدهای عمومی + answer_key جداگانه).
   آزمون چاپی (بدون سرور، مثل PrintExamStore اندروید) در localStorage همین مرورگر ذخیره می‌شود. */
(function () {
  'use strict';
  var S = window.ExamSite;
  var el = S.el, esc = S.esc, fa = S.fa, en = S.en, toast = S.toast, errMsg = S.errMsg, uuid = S.uuid;
  var LS_PRINT = 'examsite.printexams.v1';
  var LS_DRAFT = 'examsite.builderdraft.v1';
  /* V325 — میان‌برهای صفحه‌کلید: هر بار که صفحهٔ سازنده باز می‌شود، عمل‌های داخلی خودش
     (ذخیره/سؤال تازه/پیش‌نمایش) این‌جا ثبت می‌شوند تا app.js بتواند صدا بزند. */
  var SC = {};
  /* V205 — آیکن‌های نوار ابزار سؤال عیناً از اپ (QuestionToolIcons.kt: مسیرهای برداری ۲۴×۲۴؛ Mic/PhotoCamera/MusicNote متریال outlined در QuestionMediaEditor) */
  function toolSvg(kind) {
    var S_ = 'fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"';
    var body = {
      fx: '<path ' + S_.replace('1.8', '1.95') + ' d="M3.4 11.2 6.1 18.6 10.4 4.6h10.2"/>',
      fig: '<rect ' + S_ + ' x="2.6" y="12.2" width="8.2" height="8.2" rx="1.3"/><circle ' + S_ + ' cx="16.8" cy="16.3" r="4.15"/><path ' + S_ + ' d="M12 2.8 7.35 11.1h9.3z"/>',
      graph: '<path ' + S_ + ' d="M4.2 19.4V5.2M4.2 19.4h15.6"/><path fill="currentColor" d="M6.4 11.2h3v6.4h-3zM10.8 7.4h3v10.2h-3zM15.2 9.4h3v8.2h-3z"/>',
      axis: '<path ' + S_ + ' d="M3 17h18M18.5 14.5 21 17l-2.5 2.5M7 21V3M4.5 5.5 7 3l2.5 2.5M11 15.8v2.4M15 15.8v2.4M5.8 13h2.4M5.8 9h2.4"/>',
      math: '<path ' + S_ + ' d="M4 4v16h16zM8 20v-3M12 20v-4M16 20v-2"/>', /* V310 — گونیای مدرّج */
      table: '<path ' + S_ + ' d="M3.4 4.2h17.2v15.6H3.4zM3.4 9.2h17.2M3.4 14.2h17.2M10 4.2v15.6"/>',
      gallery: '<path ' + S_ + ' d="M3.5 5.5h17v13h-17zM3.5 16.5 9 11l4 4 2.5-2.5 5 5"/><circle ' + S_ + ' cx="16" cy="9" r="1.6"/>',
      periodic: '<path fill="currentColor" d="' + [[2,2.2],[18.9,2.2],[2,6],[5.4,6],[15.5,6],[18.9,6],[2,9.8],[5.4,9.8],[8.8,9.8],[12.2,9.8],[15.5,9.8],[18.9,9.8],[2,13.6],[5.4,13.6],[8.8,13.6],[12.2,13.6],[15.5,13.6],[18.9,13.6]].map(function (c) { return 'M' + c[0] + ' ' + c[1] + 'h3.1v3.1h-3.1z'; }).join('') + 'M8.8 18.4h13.2v2.4H8.8z"/>',
      img: '<path fill="currentColor" d="M20 5h-3.17L15 3H9L7.17 5H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm0 14H4V7h4.05l1.83-2h4.24l1.83 2H20v12zM12 8c-2.76 0-5 2.24-5 5s2.24 5 5 5 5-2.24 5-5-2.24-5-5-5zm0 8c-1.65 0-3-1.35-3-3s1.35-3 3-3 3 1.35 3 3-1.35 3-3 3z"/>',
      mic: '<path fill="currentColor" d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3zm-1-9c0-.55.45-1 1-1s1 .45 1 1v6c0 .55-.45 1-1 1s-1-.45-1-1V5zm6 6c0 2.76-2.24 5-5 5s-5-2.24-5-5H5c0 3.53 2.61 6.43 6 6.92V21h2v-3.08c3.39-.49 6-3.39 6-6.92h-2z"/>',
      board: '<path fill="currentColor" d="M18.85 10.39l1.06-1.06c.78-.78.78-2.05 0-2.83L18.5 5.09c-.78-.78-2.05-.78-2.83 0l-1.06 1.06 4.24 4.24zm-4.24 1.42L7.41 19H6v-1.41l7.19-7.19 1.42 1.41zm-1.42-4.25L4 16.76V21h4.24l9.19-9.19-4.24-4.25zM19 17.5c0 2.19-2.54 3.5-5 3.5-.55 0-1-.45-1-1s.45-1 1-1c1.54 0 3-.73 3-1.5 0-.47-.48-.87-1.23-1.2l1.48-1.48c1.07.63 1.75 1.47 1.75 2.68zM4.58 13.35C3.61 12.79 3 12.06 3 11c0-1.8 1.89-2.63 3.56-3.36C7.59 7.18 9 6.56 9 6c0-.41-.78-1-2-1-1.26 0-1.8.61-1.83.64-.35.41-.98.46-1.4.12-.41-.34-.49-.95-.15-1.38C3.73 4.24 4.76 3 7 3c2.24 0 4 1.32 4 3 0 1.87-1.93 2.72-3.64 3.47C6.42 9.88 5 10.5 5 11c0 .31.43.6 1.07.86l-1.49 1.49z"/>',
      code: '<path ' + S_ + ' d="M8.6 8.2 4.4 12l4.2 3.8M15.4 8.2 19.6 12l-4.2 3.8M13.4 5.6l-2.8 12.8"/>',
      audio: '<path fill="currentColor" d="M12 3v10.55c-.59-.34-1.27-.55-2-.55-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4V7h4V3h-6zm-2 16c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2z"/>'
    }[kind] || '';
    return '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">' + body + '</svg>';
  }
  var TYPES = [['multiple', 'چندگزینه‌ای', '◉'], ['truefalse', 'صحیح / غلط', '✓'], ['fill', 'جای‌خالی', '▁'], ['numeric', 'عددی', '#'], ['matching', 'جورکردنی', '⇄'], ['essay', 'تشریحی', '✎']];
  var TYPE_LABEL = {}; TYPES.forEach(function (t) { TYPE_LABEL[t[0]] = t[1]; });

  /* ================================================================ مدل سؤال (آینهٔ QuestionDraft) */
  /* V305 — ابتدایی: آستانهٔ کارنامهٔ ۴ سطحی، بُرخوردن موارد عمومی، پاسخ مرتب‌سازی، حرف ناحیه‌ها (همان فهرست اپ) */
  var PRI_LETTERS = ['الف', 'ب', 'ج', 'د', 'ه', 'و', 'ز', 'ح'];
  function priLetter(i) { return PRI_LETTERS[i] || String(i + 1); }
  function parseLevelsText(text) {
    var parts = String(text || '').replace(/،/g, ',').replace(/٫/g, '.').split(',').map(function (x) { return x.trim(); }).filter(Boolean);
    if (parts.length !== 3) return null;
    var nums = parts.map(function (p) { return parseFloat(en(p)); });
    if (nums.some(function (n) { return !isFinite(n) || n <= 0 || n > 100; })) return null;
    if (!(nums[0] > nums[1] && nums[1] > nums[2])) return null;
    if (nums[0] === 85 && nums[1] === 70 && nums[2] === 50) return null;
    return nums;
  }
  function examOptionsPayload(state) {
    var o = {primary: !!state.primaryMode, sectionDurations: {}};
    Object.keys(state.sectionDurations || {}).forEach(function (k) { var n = Number(state.sectionDurations[k]); if (n > 0 && n <= 1440) o.sectionDurations[k] = Math.floor(n); });
    var lv = state.primaryMode ? parseLevelsText(state.levelThresholds) : null;
    if (lv) o.levels = lv;
    return o;
  }
  function shuffledPublicOrder(items) {
    var clean = (items || []).map(function (x) { return String(x).trim(); }).filter(Boolean);
    if (clean.length < 2) return clean;
    for (var t = 0; t < 20; t++) {
      var out = clean.slice();
      for (var i = out.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var tmp = out[i]; out[i] = out[j]; out[j] = tmp; }
      if (out.join('\u0001') !== clean.join('\u0001')) return out;
    }
    return clean.slice(1).concat(clean.slice(0, 1));
  }
  function orderAnswerText(items) { return (items || []).map(function (x) { return String(x).trim().replace(/،/g, ','); }).filter(Boolean).join(','); }

  /* V307 / ۱۲ — بانک آمادهٔ ابتدایی (فقط خواندنی؛ داده هنگام ساخت سایت از app/src/main/assets/primary_bank.json تزریق می‌شود) */
  var PRIMARY_BANK = /*__PRIMARY_BANK__*/null;
  var PRI_LETTERS_BANK = ['الف', 'ب', 'ج', 'د', 'ه', 'و'];
  /* V310.9 — دروس هر پایهٔ ابتدایی (فهرست رسمی). «همه پایه‌ها» و «بدون پایه» همهٔ دروس را نشان می‌دهند. */
  var PRI_GRADE_SUBJECTS = {
    1: ['آموزش قرآن', 'فارسی', 'نگارش فارسی', 'ریاضی', 'علوم تجربی'],
    2: ['آموزش قرآن', 'هدیه‌های آسمان', 'فارسی', 'نگارش فارسی', 'ریاضی', 'علوم تجربی'],
    3: ['آموزش قرآن', 'هدیه‌های آسمان', 'فارسی', 'نگارش فارسی', 'ریاضی', 'علوم تجربی', 'مطالعات اجتماعی'],
    4: ['آموزش قرآن', 'هدیه‌های آسمان', 'فارسی', 'نگارش فارسی', 'ریاضی', 'علوم تجربی', 'مطالعات اجتماعی'],
    5: ['آموزش قرآن', 'هدیه‌های آسمان', 'فارسی', 'نگارش فارسی', 'ریاضی', 'علوم تجربی', 'مطالعات اجتماعی'],
    6: ['آموزش قرآن', 'هدیه‌های آسمان', 'فارسی', 'نگارش فارسی', 'ریاضی', 'علوم تجربی', 'مطالعات اجتماعی', 'تفکر و پژوهش', 'کار و فناوری']
  };
  var PRI_SUBJECTS = ['آموزش قرآن', 'هدیه‌های آسمان', 'فارسی', 'نگارش فارسی', 'ریاضی', 'علوم تجربی', 'مطالعات اجتماعی', 'تفکر و پژوهش', 'کار و فناوری']; /* V310.9 — همهٔ دروس */
  function priSubjectsFor(g) { return (g >= 1 && g <= 6 && PRI_GRADE_SUBJECTS[g]) ? PRI_GRADE_SUBJECTS[g] : PRI_SUBJECTS; } /* V310.9 */
  function primaryBankDraft(item) {
    if (['multiple', 'fill', 'numeric', 'truefalse'].indexOf(item.type) < 0) return null;
    if (item.type === 'multiple' && (!item.options || item.options.length < 2 || item.correct == null || item.correct < 0 || item.correct >= item.options.length)) return null;
    if (item.type !== 'multiple' && !item.answer) return null;
    var q = newQuestion(item.type);
    q.text = item.text;
    q.grade = item.grade; q.subject = item.subject; /* V308 */
    if (item.type === 'multiple') {
      q.options = item.options.slice();
      q.optionImages = q.options.map(function () { return null; });
      q.correctIndex = item.correct;
    } else if (item.type === 'numeric') {
      q.expectedNumber = item.answer;
    } else {
      q.expectedText = item.answer;
    }
    return q;
  }
  function openPrimaryBank() {
    var grade = 0, subject = '', query = '';
    var allBankItems = ((PRIMARY_BANK && PRIMARY_BANK.items) || []).concat((PRIMARY_BANK && PRIMARY_BANK.extra_items) || []);
    var modal = el('div', {class: 'modal-bg', onclick: function (e) { if (e.target === modal) modal.remove(); }});
    var card = el('div', {class: 'card', style: 'max-width:720px;width:94vw;max-height:88vh;overflow:auto'});
    modal.appendChild(card);
    function paint() {
      card.innerHTML = '';
      var subjects = priSubjectsFor(grade); if (subject && subjects.indexOf(subject) < 0) subject = ''; /* V310.9 */
      var filtered = allBankItems.filter(function (it) {
        var qOk = !query.trim() || String(it.text || '').indexOf(query.trim()) >= 0 || String(it.subject || '').indexOf(query.trim()) >= 0;
        return (!grade || it.grade === grade) && (!subject || it.subject === subject) && qOk;
      });
      card.appendChild(el('div', {class: 'row', style: 'gap:8px;align-items:center'}, [
        el('b', {class: 'grow', text: '🏫 بانک آمادهٔ ابتدایی (' + fa(filtered.length) + ' سؤال)'}),
        filtered.length ? el('button', {class: 'btn soft sm', text: '➕ افزودن همه (' + fa(filtered.length) + ')', onclick: function () {
          var addedCnt = 0;
          filtered.forEach(function (it) { var q = primaryBankDraft(it); if (q) { state.questions.push(q); addedCnt++; } });
          if (addedCnt) { state.selected = state.questions.length - 1; mark(); drawList(); drawEditor(); toast(fa(addedCnt) + ' سؤال به آزمون افزوده شد.'); }
        }}) : null,
        el('button', {class: 'btn light sm', text: 'بستن', onclick: function () { modal.remove(); }})
      ]));
      var qIn = el('input', {type: 'search', placeholder: 'جستجو در متن سؤال یا درس...', value: query, style: 'width:100%;margin-top:8px'});
      qIn.addEventListener('input', function () { query = qIn.value; paint(); qIn = card.querySelector('input[type=search]'); if (qIn) { qIn.focus(); qIn.setSelectionRange(query.length, query.length); } });
      card.appendChild(qIn);
      var chips = el('div', {class: 'row', style: 'gap:6px;flex-wrap:wrap;margin:8px 0'});
      chips.appendChild(el('button', {class: 'btn sm ' + (grade === 0 ? '' : 'light'), text: 'همه پایه‌ها', onclick: function () { grade = 0; paint(); }}));
      for (var g = 1; g <= 6; g++) {
        (function (gg) { chips.appendChild(el('button', {class: 'btn sm ' + (grade === gg ? '' : 'light'), text: 'پایهٔ ' + fa(gg), onclick: function () { grade = gg; paint(); }})); })(g);
      }
      card.appendChild(chips);
      var sc = el('div', {class: 'row', style: 'gap:6px;flex-wrap:wrap;margin-bottom:8px'});
      sc.appendChild(el('button', {class: 'btn sm ' + (subject === '' ? '' : 'light'), text: 'همه درس‌ها', onclick: function () { subject = ''; paint(); }}));
      subjects.forEach(function (s) { sc.appendChild(el('button', {class: 'btn sm ' + (subject === s ? '' : 'light'), text: s, onclick: function () { subject = s; paint(); }})); });
      card.appendChild(sc);
      filtered.forEach(function (it) {
        card.appendChild(el('div', {class: 'card', style: 'margin:8px 0;padding:10px'}, [
          el('div', {class: 'muted', style: 'font-size:12px', text: it.subject + ' · پایهٔ ' + fa(it.grade)}),
          el('div', {style: 'margin:4px 0', text: it.text}),
          (it.options && it.options.length) ? el('div', {class: 'muted', style: 'font-size:13px', text: it.options.map(function (o, i) { return (PRI_LETTERS_BANK[i] || String(i + 1)) + ') ' + o; }).join('   ')}) : null,
          el('button', {class: 'btn soft sm', text: '➕ افزودن به آزمون', onclick: function () {
            var q = primaryBankDraft(it);
            if (!q) { toast('این سؤال قابل افزودن نیست.', 'err'); return; }
            state.questions.push(q); state.selected = state.questions.length - 1; mark(); drawList(); drawEditor();
            toast('سؤال به آزمون افزوده شد.');
          }})
        ]));
      });
    }
    document.body.appendChild(modal);
    paint();
  }

  function newQuestion(type) {
    var q = {id: uuid(), type: type || 'multiple', text: '', grade: 0, subject: '', score: 1, options: ['', '', '', ''], optionImages: [null, null, null, null], correctIndex: null, expectedText: '', expectedNumber: '', tolerance: '0', caseSensitive: false,
      matchingLeft: ['', ''], matchingRight: ['', ''], matchingPairs: {}, images: [], answerImageMode: 'no', allowAnswerGraph: false, maxAnswerImages: 1,
      textAlign: 'right', imagePosition: 'below', fontFamily: 'default', fontSizeSp: 16, bold: false, italic: false, answerLines: type === 'essay' ? 5 : 2, answerLineStyle: 'lined', optionsLayout: '', answerLineSpacingCm: 1.0, spans: [], alignSpans: [], raw: {}, rawKey: {}, mode: '', orderItems: [], hotspots: [], sectionTitle: '', topic: '', difficulty: 0, learningObjective: '', passage: '', rubric: '', solutionSteps: [], answerExplanation: '', answerImages: [], assessmentParts: [], constructionPrompt: '', constructionTargets: [], constructionConstraints: [], constructionAngleLabels: [], proofAssumptions: '', proofGoal: ''};
    if (type === 'truefalse') { q.options = []; q.optionImages = []; q.expectedText = 'true'; }
    if (type === 'fill' || type === 'numeric' || type === 'essay') { q.options = []; q.optionImages = []; }
    return q;
  }
  /* decode: همان ExamQuestionCodec.decode */
  function decodeQuestion(obj, key) {
    obj = obj || {}; key = key || {};
    var type = S.qType(obj.type); if (type === 'long') type = 'essay';
    var q = newQuestion(type);
    q.id = obj.id || q.id; q.text = obj.text || ''; q.score = Number(obj.score) || 1; q.sectionTitle = obj.sectionTitle || ''; q.topic = obj.topic || ''; q.difficulty = Math.max(0,Math.min(4,Number(obj.difficulty)||0)); q.learningObjective = obj.learningObjective || ''; q.passage = obj.passage || ''; q.rubric = key.rubric || ''; q.answerExplanation = String(key.answerExplanation || obj.answerExplanation || ''); q.answerImages = Array.isArray(key.answerImages) ? key.answerImages.map(String).slice(0, 8) : (Array.isArray(obj.answerImages) ? obj.answerImages.map(String).slice(0, 8) : []); q.solutionSteps = Array.isArray(obj.solutionSteps) ? obj.solutionSteps.map(String) : []; q.assessmentParts = Array.isArray(obj.assessmentParts) ? obj.assessmentParts.map(function(p,i){p=p||{};return {id:String(p.id||q.id+'-part-'+i),label:String(p.label||''),prompt:String(p.prompt||''),score:Number(p.score)||0,carriesForward:p.carriesForward===true,reasonPrompt:String(p.reasonPrompt||''),requiresReason:p.requiresReason===true,rubric:String((key.partRubrics||[])[i]||'')};}) : []; q.proofAssumptions=String(obj.proofAssumptions||'');q.proofGoal=String(obj.proofGoal||''); q.constructionPrompt=String(obj.constructionPrompt||''); q.constructionAngleLabels=Array.isArray(obj.constructionAngleLabels)?obj.constructionAngleLabels.map(String).filter(Boolean).slice(0,8):[]; q.constructionTargets=Array.isArray(key.constructionTargets)?key.constructionTargets.map(function(t,i){t=t||{};return {id:String(t.id||q.id+'-target-'+i),label:String(t.label||String.fromCharCode(65+i)),x:Number(t.x)||0,y:Number(t.y)||0,tolerance:Number(t.tolerance)||0.5,score:Number(t.score)||0};}):[]; q.constructionConstraints=Array.isArray(key.constructionConstraints)?key.constructionConstraints.map(function(c,i){c=c||{};var ct=String(c.type||'distance'),cv=Number(c.value!=null?c.value:c.targetValue)||0;return {id:String(c.id||q.id+'-constraint-'+i),type:ct,points:Array.isArray(c.points)?c.points.map(String).filter(Boolean):[],value:cv,targetValue:cv,tolerance:Math.max(0.05,Number(c.tolerance)||(ct==='distance'||ct==='equal_length'||ct==='midpoint'?0.5:5)),score:Math.max(0,Number(c.score)||0),label:String(c.label||'')};}):[];
    q.options = (obj.options || []).map(function (x) { return x == null ? '' : String(x); });
    q.optionImages = q.options.map(function (_, i) { var v = (obj.optionImages || [])[i]; return v ? String(v) : null; });
    q.optionStyles = obj.optionStyles || null; q.leftStyles = obj.leftStyles || null; q.rightStyles = obj.rightStyles || null;
    q.spans = obj.spans || []; q.alignSpans = obj.alignSpans || [];
    /* V305 / V314.0 — حالت ابتدایی سؤال: ترتیب درست فقط در کلید (accept[0]) است */
    q.mode = (obj.mode === 'order' && type === 'fill') || (obj.mode === 'syllable' && type === 'fill') || (obj.mode === 'bucket' && type === 'fill') || (obj.mode === 'hotspot' && type === 'multiple') || (obj.mode === 'draw' && type === 'essay') || (obj.mode === 'voice' && type === 'essay') || (obj.mode === 'code' && type === 'essay') || (['steps','proof','construct'].indexOf(obj.mode) >= 0 && type === 'essay') || (obj.mode === 'dictation' && type === 'fill') ? obj.mode : '';
    /* V348 — پاسخ کدنویسی: زبان و کد آغازین */
    q.codeLang = obj.code_lang ? String(obj.code_lang) : '';
    q.codeStarter = obj.code_starter ? String(obj.code_starter) : '';
    q.codeWithText = obj.answer_form === 'both'; /* V349 */
    q.orderItems = q.mode === 'order' ? ((key.accept && key.accept[0]) ? String(key.accept[0]).split(',').map(function (x) { return x.trim(); }).filter(Boolean) : (obj.items || []).map(String)) : [];
    q.hotspots = q.mode === 'hotspot' ? (Array.isArray(obj.hotspots) ? obj.hotspots.map(function (h) { return {x: Number(h.x) || 0, y: Number(h.y) || 0, w: Number(h.w) || 0, h: Number(h.h) || 0}; }) : []) : [];
    q.correctIndex = key.correctOption != null ? Number(key.correctOption) : (obj.correctIndex != null ? Number(obj.correctIndex) : null);
    if (type === 'truefalse') q.expectedText = String(key.correctAnswer === true || key.correctAnswer === 'true');
    else if (type === 'fill') q.expectedText = (key.accept || []).join('|');
    else q.expectedText = key.correctAnswer != null ? String(key.correctAnswer) : (obj.expectedText || '');
    q.expectedNumber = key.answer != null ? String(key.answer) : (obj.expectedNumber || '');
    q.tolerance = key.tolerance != null ? String(key.tolerance) : (obj.tolerance != null ? String(obj.tolerance) : '0');
    q.caseSensitive = key.caseSensitive === true || obj.caseSensitive === true;
    q.matchingLeft = (obj.leftItems || []).map(String); q.matchingRight = (obj.rightItems || []).map(String);
    q.matchingLeftImages = obj.leftImages || []; q.matchingRightImages = obj.rightImages || [];
    q.matchingPairs = {}; if (key.matchAnswer && typeof key.matchAnswer === 'object') Object.keys(key.matchAnswer).forEach(function (k) { q.matchingPairs[k] = Number(key.matchAnswer[k]); });
    q.answerImageMode = obj.allowImages || 'no'; q.allowAnswerGraph = obj.allowAnswerGraph === true; q.maxAnswerImages = Number(obj.maxImages) || 0;
    var imgs = (obj.images || []).filter(Boolean).map(String); if (obj.image && imgs.indexOf(obj.image) < 0) imgs.unshift(obj.image);
    var pos = obj.imgFreePositions || [];
    q.images = imgs.map(function (u, i) { var p = pos[i] || {}; return {uri: u, xMm: p.x != null ? p.x : 20, yMm: p.y != null ? p.y : 30, widthMm: p.w != null ? p.w : 55}; });
    q.textAlign = obj.align || 'right'; q.imagePosition = obj.imgPos || 'below'; q.fontFamily = obj.font || 'default'; q.fontSizeSp = Number(obj.fontSize) || 16; q.bold = obj.bold === true; q.italic = obj.italic === true;
    q.answerLines = obj.answerLines != null ? Number(obj.answerLines) : (type === 'essay' ? 5 : 2);
    q.answerLineStyle = ['lined', 'blank', 'grid'].indexOf(obj.answerLineStyle) >= 0 ? obj.answerLineStyle : 'lined';
    q.answerLineSpacingCm = obj.answerLineSpacingCm != null ? Number(obj.answerLineSpacingCm) : 1.0;
    q.optionsLayout = ['1row', '2rows', '4rows'].indexOf(obj.optionsLayout) >= 0 ? obj.optionsLayout : ''; /* V208 */
    q.grade = Math.max(0, Math.min(12, Number(obj.grade) || 0)); q.subject = obj.subject ? String(obj.subject) : ''; /* V308 */
    q.audio = obj.audio || null; q.audioBytes = obj.audioBytes; q.audioMs = obj.audioMs;
    q.voiceMaxSeconds = Number(obj.voice_max_seconds) || 0; /* V309 */
    q.raw = obj; q.rawKey = key;
    return q;
  }
  var ANSWER_FIELDS = ['correctOption', 'correctAnswer', 'accept', 'answer', 'tolerance', 'caseSensitive', 'matchAnswer', 'pairs', 'rubric', 'constructionTargets', 'partRubrics'].concat(['constructionConstraints', 'answerExplanation', 'answerImages']);
  /* encode: همان ExamQuestionCodec.encode */
  function encodeQuestions(list) {
    var pub = [], keys = [];
    list.forEach(function (q, index) {
      var v = {}; Object.keys(q.raw || {}).forEach(function (k) { v[k] = q.raw[k]; });
      ANSWER_FIELDS.forEach(function (k) { delete v[k]; });
      var derivedLabels = [];
      (q.constructionTargets || []).forEach(function (t) { var lb = String(t.label || '').trim(); if (lb && derivedLabels.indexOf(lb) < 0) derivedLabels.push(lb); });
      (q.constructionConstraints || []).forEach(function (c) { (c.points || []).forEach(function (p) { var lb = String(p || '').trim(); if (lb && derivedLabels.indexOf(lb) < 0) derivedLabels.push(lb); }); });
      var derivedAngles = [];
      (q.constructionAngleLabels || []).forEach(function (a) { var lb = String(a || '').replace(/^∠/, '').trim(); if (lb.length >= 3 && derivedAngles.indexOf(lb) < 0) derivedAngles.push(lb); });
      (q.constructionConstraints || []).forEach(function (c) { if (c.type === 'angle' && Array.isArray(c.points) && c.points.length >= 3) { var lb = String(c.points[0] || '').trim() + String(c.points[1] || '').trim() + String(c.points[2] || '').trim(); if (lb.length >= 3 && derivedAngles.indexOf(lb) < 0) derivedAngles.push(lb); } });
      v.id = q.id; v.type = q.type; v.text = q.text.trim(); v.score = Number(q.score) || 0; v.sectionTitle = q.sectionTitle || ''; v.topic = q.topic || ''; if (q.difficulty) v.difficulty = q.difficulty; else delete v.difficulty; v.learningObjective = q.learningObjective || ''; v.passage = q.passage || ''; if (q.solutionSteps && q.solutionSteps.length) v.solutionSteps = q.solutionSteps; else delete v.solutionSteps; if (q.assessmentParts && q.assessmentParts.length) v.assessmentParts=q.assessmentParts.map(function(p){return {id:p.id,label:p.label,prompt:p.prompt,score:Number(p.score)||0,carriesForward:!!p.carriesForward,reasonPrompt:p.reasonPrompt||'',requiresReason:!!p.requiresReason};}); else delete v.assessmentParts; v.proofAssumptions=q.proofAssumptions||'';v.proofGoal=q.proofGoal||'';v.constructionPrompt=q.constructionPrompt||''; if(derivedLabels.length)v.constructionLabels=derivedLabels.slice(0,12);else delete v.constructionLabels; if(derivedAngles.length)v.constructionAngleLabels=derivedAngles.slice(0,8);else delete v.constructionAngleLabels; delete v.rubric; delete v.constructionTargets; delete v.constructionConstraints;
      v.images = q.images.map(function (m) { return m.uri; }); v.image = q.images.length ? q.images[0].uri : null;
      v.imgFreePositions = q.images.map(function (m) { return {x: m.xMm, y: m.yMm, w: m.widthMm}; });
      if (q.audio) { v.audio = q.audio; v.audioBytes = q.audioBytes || 0; v.audioMs = q.audioMs || 0; } else { delete v.audio; delete v.audioBytes; delete v.audioMs; }
      v.allowImages = q.answerImageMode; v.allowAnswerGraph = !!q.allowAnswerGraph; v.maxImages = q.answerImageMode === 'no' ? 0 : Math.max(1, Math.min(10, Number(q.maxAnswerImages) || 1));
      v.align = q.textAlign; v.imgPos = q.imagePosition; v.font = q.fontFamily; v.fontSize = Math.max(8, Math.min(40, Number(q.fontSizeSp) || 16)); v.bold = !!q.bold; v.italic = !!q.italic;
      v.answerLines = Math.max(0, Math.min(12, Number(q.answerLines) || 0)); v.answerLineStyle = q.answerLineStyle; v.answerLineSpacingCm = Math.max(0.5, Math.min(2, Number(q.answerLineSpacingCm) || 1));
      if (q.optionsLayout) v.optionsLayout = q.optionsLayout; else delete v.optionsLayout; /* V208 — خالی = پیش‌فرض آزمون */
      if (q.grade >= 1 && q.grade <= 12) v.grade = q.grade; else delete v.grade; if (q.subject) v.subject = q.subject; else delete v.subject; /* V308 */
      if (q.spans && q.spans.length) v.spans = q.spans; else delete v.spans;
      if (q.alignSpans && q.alignSpans.length) v.alignSpans = q.alignSpans; else delete v.alignSpans;
      /* V305 — امنیت: موارد عمومی بُرخورده‌اند (ترتیب درست فقط در کلید) */
      var isOrd = q.type === 'fill' && q.mode === 'order', isHot = q.type === 'multiple' && q.mode === 'hotspot';
      if (isOrd) { v.mode = 'order'; v.items = shuffledPublicOrder(q.orderItems); } else { delete v.items; }
      if (isHot) { v.mode = 'hotspot'; v.hotspots = q.options.map(function (_, i) { var z = (q.hotspots || [])[i] || {}; return {x: Number(z.x) || 0, y: Number(z.y) || 0, w: Number(z.w) || 0, h: Number(z.h) || 0}; }); } else { delete v.hotspots; }
      /* V306 — پاسخ با تخته و املا: متن املا (speak) فقط وقتی صدای معلم نیست */
      var isDraw = q.type === 'essay' && q.mode === 'draw', isDict = q.type === 'fill' && q.mode === 'dictation';
      if (q.type === 'essay' && ['steps','proof','construct'].indexOf(q.mode) >= 0) v.mode = q.mode;
      var isSyl = q.type === 'fill' && q.mode === 'syllable', isBkt = q.type === 'fill' && q.mode === 'bucket';
      if (isDraw) v.mode = 'draw';
      /* V309 — پاسخ صوتی: حالت و سقف ضبط */
      if (q.type === 'essay' && q.mode === 'voice') { v.mode = 'voice'; v.voice_max_seconds = Math.max(10, Math.min(300, Number(q.voiceMaxSeconds) || 60)); } else delete v.voice_max_seconds;
      /* V348 — پاسخ کدنویسی: حالت، زبان و کد آغازین (اختیاری) */
      if (q.type === 'essay' && q.mode === 'code') {
        v.mode = 'code';
        if (q.codeLang) v.code_lang = String(q.codeLang); else delete v.code_lang;
        if (q.codeStarter) v.code_starter = String(q.codeStarter); else delete v.code_starter;
        if (q.codeWithText) v.answer_form = 'both'; else delete v.answer_form; /* V349 — هر دو شکل پاسخ */
      } else { delete v.code_lang; delete v.code_starter; delete v.answer_form; }
      if (isDict) { v.mode = 'dictation'; if (!q.audio) v.speak = String(q.expectedText || '').split('|')[0].trim(); else delete v.speak; } else delete v.speak;
      if (isSyl) {
        v.mode = 'syllable';
        v.syllableCount = Math.max(2, Math.min(10, String(q.expectedText || '').split('|')[0].split('-').map(function (x) { return x.trim(); }).filter(Boolean).length || 2));
      } else delete v.syllableCount;
      if (isBkt) {
        var bp = String(q.expectedText || '').split('|').map(function (seg) {
          var ci = seg.indexOf(':'); if (ci <= 0) return null;
          var bn = seg.slice(0, ci).trim(), bi = seg.slice(ci + 1).split(/[,،+]/).map(function (x) { return x.trim(); }).filter(Boolean);
          return (bn && bi.length) ? {name: bn, items: bi} : null;
        }).filter(Boolean);
        if (bp.length) {
          v.mode = 'bucket';
          v.buckets = bp.map(function (b) { return b.name; });
          var allBi = []; bp.forEach(function (b) { allBi = allBi.concat(b.items); });
          v.items = shuffledPublicOrder(allBi);
        }
      } else delete v.buckets;
      if (!isOrd && !isHot && !isDraw && !isDict && !isSyl && !isBkt && !(q.type === 'essay' && ['voice','steps','proof','construct','code'].indexOf(q.mode) >= 0)) delete v.mode; /* V348 — code */
      if (q.type === 'multiple') { v.options = q.options.slice(); v.optionImages = q.options.map(function (_, i) { return q.optionImages[i] || ''; }); if (q.optionStyles) v.optionStyles = q.optionStyles; }
      if (q.type === 'matching') {
        v.leftItems = q.matchingLeft.slice(); v.rightItems = q.matchingRight.slice();
        if (q.leftStyles) v.leftStyles = q.leftStyles; if (q.rightStyles) v.rightStyles = q.rightStyles;
        v.leftImages = q.matchingLeft.map(function (_, i) { return (q.matchingLeftImages || [])[i] || ''; }); v.rightImages = q.matchingRight.map(function (_, i) { return (q.matchingRightImages || [])[i] || ''; });
      }
      pub.push(v);
      var k = {}; Object.keys(q.rawKey || {}).forEach(function (x) { k[x] = q.rawKey[x]; }); k.i = index; if (q.rubric) k.rubric = q.rubric; else delete k.rubric; if (q.answerExplanation) k.answerExplanation = String(q.answerExplanation); else delete k.answerExplanation; if (q.answerImages && q.answerImages.length) k.answerImages = q.answerImages.slice(0, 8); else delete k.answerImages; if (q.assessmentParts && q.assessmentParts.length) k.partRubrics=q.assessmentParts.map(function(p){return p.rubric||'';}); else delete k.partRubrics; if(q.constructionTargets&&q.constructionTargets.length)k.constructionTargets=q.constructionTargets.map(function(t){return {id:t.id,label:t.label,x:Number(t.x)||0,y:Number(t.y)||0,tolerance:Number(t.tolerance)||0.5,score:Number(t.score)||0};});else delete k.constructionTargets; if(q.constructionConstraints&&q.constructionConstraints.length)k.constructionConstraints=q.constructionConstraints.map(function(c){var cv=Number(c.targetValue!=null?c.targetValue:c.value)||0;return {id:c.id||uuid(),type:String(c.type||'distance'),points:(c.points||[]).map(function(p){return String(p||'').trim();}).filter(Boolean),value:cv,targetValue:cv,tolerance:Math.max(0.05,Number(c.tolerance)||0.5),score:Math.max(0,Number(c.score)||0),label:String(c.label||'')};});else delete k.constructionConstraints;
      if (q.type === 'multiple') k.correctOption = q.correctIndex != null ? q.correctIndex : 0;
      else if (q.type === 'truefalse') k.correctAnswer = q.expectedText === 'true';
      else if (q.type === 'fill' && q.mode === 'order') k.accept = [orderAnswerText(q.orderItems)];
      else if (q.type === 'fill' && q.mode === 'syllable') k.accept = String(q.expectedText || '').split('|').map(function (vr) { return vr.split('-').map(function (x) { return x.trim(); }).filter(Boolean).join('-'); }).filter(Boolean);
      else if (q.type === 'fill' && q.mode === 'bucket') {
        var bcanon = String(q.expectedText || '').split('|').map(function (seg) {
          var ci = seg.indexOf(':'); if (ci <= 0) return '';
          var bn = seg.slice(0, ci).trim(), bi = seg.slice(ci + 1).split(/[,،+]/).map(function (x) { return x.trim(); }).filter(Boolean).sort();
          return (bn && bi.length) ? (bn + ':' + bi.join('+')) : '';
        }).filter(Boolean).join('|');
        k.accept = [bcanon || String(q.expectedText || '').trim()];
      }
      else if (q.type === 'fill') { k.accept = q.expectedText.split('|').map(function (x) { return x.trim(); }).filter(Boolean); k.caseSensitive = !!q.caseSensitive; }
      else if (q.type === 'numeric') { var n = parseFloat(en(q.expectedNumber)); k.answer = isFinite(n) ? n : null; var t = parseFloat(en(q.tolerance)); k.tolerance = isFinite(t) ? t : 0; }
      else if (q.type === 'matching') { k.matchAnswer = {}; Object.keys(q.matchingPairs).forEach(function (l) { k.matchAnswer[String(l)] = q.matchingPairs[l]; }); }
      keys.push(k);
    });
    return {publicQuestions: pub, answerKey: keys};
  }
  /* ================================================================ V335.51 — پیش‌نمایش دقیق صورت‌حساب ذخیرهٔ آزمون
     قاعدهٔ سرور (native_save_exam_v1 + native_question_media_cost_v135):
       • هر سؤال «تازه یا تغییرکرده» ۱٬۰۰۰ تومان؛ تغییر = تفاوت اثرانگشت (کل آبجکت سؤال + کلید پاسخ بدون i)
       • تصویر هر سؤال مشمول ۱٬۰۰۰ تومان (متن سؤال + گزینه‌ها + جورکردنی)
       • صوت هر سؤال مشمول: تا ۱MB ۲٬۰۰۰ / تا ۲MB ۴٬۰۰۰ / تا ۳MB ۶٬۰۰۰ تومان
     همین محاسبه این‌جا محلی انجام می‌شود تا پنجرهٔ تأیید، مبلغ و موجودی را قبل از کسر نشان دهد. */
  function canonJson(v) {
    if (v === null || typeof v !== 'object') return JSON.stringify(v === undefined ? null : v);
    if (Array.isArray(v)) return '[' + v.map(canonJson).join(',') + ']';
    return '{' + Object.keys(v).sort().map(function (k) { return JSON.stringify(k) + ':' + canonJson(v[k]); }).join(',') + '}';
  }
  function fp32(str) {
    var h = 0x811c9dc5;
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = (h + ((h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24))) >>> 0; }
    return h.toString(36);
  }
  /* کلید سؤال = شناسه، یا «@شماره» برای سؤال بی‌شناسه (مثل native_question_fingerprints) */
  function questionKeys(questions) {
    return (questions || []).map(function (q, i) { return String((q && q.id) || '').trim() || ('@' + (i + 1)); });
  }
  function fingerprintMap(questions, keys) {
    var out = {}, ks = questionKeys(questions);
    (questions || []).forEach(function (q, i) {
      var key = {}; Object.keys(keys && keys[i] ? keys[i] : {}).forEach(function (k) { if (k !== 'i') key[k] = keys[i][k]; });
      out[ks[i]] = fp32(canonJson(Object.assign({}, q, key)));
    });
    return out;
  }
  function countMedia(arr) {
    if (!Array.isArray(arr)) return 0;
    return arr.filter(function (x) { return String(x == null ? '' : x).trim() !== ''; }).length;
  }
  function mediaCostOf(q) {
    var imgs = countMedia(q.images) + countMedia(q.optionImages) + countMedia(q.leftImages) + countMedia(q.rightImages);
    var audioCost = 0, bytes = Number(q.audioBytes) || 0;
    if (q.audio) audioCost = bytes <= 1048576 ? 2000 : bytes <= 2097152 ? 4000 : 6000;
    return {images: imgs, imageCost: imgs * 1000, audioCost: audioCost, bytes: q.audio ? bytes : 0};
  }
  /* برآورد صورت‌حساب: exact=false یعنی آزمون از سرور/پیش‌نویس قدیمی آمده و مبنای «قبلاً پرداخت‌شده» نداریم → سقف حساب می‌شود */
  function saveCostPreview(st) {
    var enc = encodeQuestions(st.questions || []);
    var now = fingerprintMap(enc.publicQuestions, enc.answerKey);
    var base = (st.baseFp && typeof st.baseFp === 'object') ? st.baseFp : null;
    var isNew = !st.examId;
    var exact = isNew || !!base;
    var billKeys = {}, questions = 0, images = 0, audioCount = 0, audioCost = 0;
    Object.keys(now).forEach(function (k) {
      var changed = isNew || !base || !(k in base) || base[k] !== now[k];
      if (changed) { billKeys[k] = true; questions++; }
    });
    var ks = questionKeys(enc.publicQuestions);
    enc.publicQuestions.forEach(function (q, i) {
      if (!billKeys[ks[i]]) return;
      var m = mediaCostOf(q);
      images += m.images; if (m.audioCost) { audioCost += m.audioCost; audioCount++; }
    });
    return {questions: questions, images: images, audioCount: audioCount, audioCost: audioCost,
      questionCost: questions * 1000, imageCost: images * 1000,
      total: questions * 1000 + images * 1000 + audioCost, count: ks.length, exact: exact};
  }
  /* متن پنجرهٔ تأیید: ریز هزینه + مبلغ + موجودی + باقی‌مانده (V335.51) */
  function saveCostText(st, pv, balance) {
    var lines = ['آزمون «' + esc(st.title || '') + '» با ' + fa((st.questions || []).length) + ' سؤال ذخیره می‌شود.'];
    if (pv.total > 0) {
      lines.push('سؤال جدید/تغییرکرده: ' + fa(pv.questions) + ' × ' + fa('1,000') + ' = ' + S.money(pv.questionCost));
      if (pv.images > 0) lines.push('تصویر: ' + fa(pv.images) + ' × ' + fa('1,000') + ' = ' + S.money(pv.imageCost));
      if (pv.audioCount > 0) lines.push('صوت: ' + fa(pv.audioCount) + ' فایل = ' + S.money(pv.audioCost));
      lines.push('<b>مبلغ قابل کسر: ' + S.money(pv.total) + '</b>');
    } else {
      lines.push('این ذخیره هزینه‌ای ندارد؛ سؤال‌های این آزمون قبلاً پرداخت شده‌اند.');
    }
    if (balance != null) {
      lines.push('موجودی کیف پول: ' + S.money(balance));
      if (pv.total > 0) {
        if (balance >= pv.total) lines.push('باقی‌مانده پس از ذخیره: <b>' + S.money(balance - pv.total) + '</b>');
        else lines.push('<b class="danger">موجودی کافی نیست؛ ' + S.money(pv.total - balance) + ' کم است.</b>');
      }
    }
    if (!pv.exact) lines.push('<small>این آزمون از پیش‌نویس بازیابی شده؛ مبلغ بالا سقف حساب است و اگر سؤال‌ها قبلاً پرداخت شده باشند کمتر می‌شود.</small>');
    return lines.join('<br>');
  }
  function toServerExam(state) {
    var enc = encodeQuestions(state.questions);
    return {id: state.examId || uuid(), title: state.title, subject: state.subject, duration: Number(state.duration) || 0, total_score: state.questions.reduce(function (s, q) { return s + (Number(q.score) || 0); }, 0), questions: enc.publicQuestions, __answers: enc.answerKey};
  }

  /* ================================================================ آپلود تصویر (Storage exam-images، مسیر مثل SupabaseQuestionImageUploader) */
  function downscale(file, maxDim) {
    return new Promise(function (resolve, reject) {
      var img = new Image(); var url = URL.createObjectURL(file);
      img.onload = function () {
        URL.revokeObjectURL(url);
        var w = img.naturalWidth, h = img.naturalHeight, k = Math.min(1, maxDim / Math.max(w, h));
        var cv = document.createElement('canvas'); cv.width = Math.max(1, Math.round(w * k)); cv.height = Math.max(1, Math.round(h * k));
        var ctx = cv.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height); ctx.drawImage(img, 0, 0, cv.width, cv.height);
        cv.toBlob(function (b) { b ? resolve(b) : reject(new Error('فشرده‌سازی تصویر ناموفق بود.')); }, 'image/webp', 0.9);
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('تصویر انتخاب‌شده قابل خواندن نیست.')); };
      img.src = url;
    });
  }
  async function uploadImage(file, folder, examId) {
    var blob = await downscale(file, 2200);
    if (blob.size > 8 * 1024 * 1024) throw new Error('حجم تصویر پس از فشرده‌سازی بیش از ۸ مگابایت است.');
    return S.uploadMedia(blob, 'image', folder, examId, 'webp', 'image/webp');
  }
  function pickFile(accept) {
    return new Promise(function (resolve) { var i = el('input', {type: 'file', accept: accept || 'image/*', style: 'display:none'}); i.addEventListener('change', function () { resolve(i.files && i.files[0] ? i.files[0] : null); i.remove(); }); document.body.appendChild(i); i.click(); });
  }
  function fileToDataUrl(file) { return new Promise(function (res, rej) { var r = new FileReader(); r.onload = function () { res(r.result); }; r.onerror = rej; r.readAsDataURL(file); }); }

  /* ================================================================ V163 — آزمون‌های چاپی روی سرور (print_exams، جدا از exams)
     قبلاً فقط در localStorage همین مرورگر بودند؛ حالا در جدول print_exams تا اپ/دسکتاپ/گوشی یکی باشند.
     رکورد سرور: {id,title,subject,duration,questions:[public+key ادغام‌شده],source_exam_id,saved_at}. V199: ذخیره رایگان؛ هزینه فقط هنگام چاپ (native_print_pay_v199). */
  var LS_PRINT_MIGRATED = 'examsite.printexams.migrated.v163';
  function combinedQuestions(list) { var enc = encodeQuestions(list); return enc.publicQuestions.map(function (q, i) { var c = Object.assign({}, q, enc.answerKey[i] || {}); delete c.i; return c; }); }
  function draftsFromCombined(arr) { return (Array.isArray(arr) ? arr : []).map(function (q) { return decodeQuestion(q, q); }); }
  async function printExamsList() { var r = await S.rpcObj('native_print_exams_list_v163', {}); if (r && r.error) throw new Error(String(r.error)); return Array.isArray(r) ? r : []; }
  async function printExamGet(id) { var r = await S.rpcObj('native_print_exam_get_v163', {p_id: id}); if (!r || r.error) throw new Error(r && r.error ? String(r.error) : 'آزمون چاپی پیدا نشد.'); return r; }
  /* تصاویر data: باید قبل از ذخیرهٔ سرور آپلود شوند (مثل مسیر آنلاین) */
  async function uploadPrintImages(questions, printId) {
    var dataBlob = function (u) { return S.dataUrlBlob ? S.dataUrlBlob(u) : (async function () { return await (await fetch(u)).blob(); })(); };
    for (var i = 0; i < questions.length; i++) {
      var q = questions[i];
      for (var k = 0; k < (q.images || []).length; k++) if (/^data:/.test(q.images[k].uri)) q.images[k].uri = await uploadImage(await dataBlob(q.images[k].uri), 'questions', printId);
      for (var o = 0; o < (q.optionImages || []).length; o++) if (q.optionImages[o] && /^data:/.test(q.optionImages[o])) q.optionImages[o] = await uploadImage(await dataBlob(q.optionImages[o]), 'option_images', printId);
      var ml = q.matchingLeftImages || [], mr = q.matchingRightImages || [];
      for (var a = 0; a < ml.length; a++) if (ml[a] && /^data:/.test(ml[a])) ml[a] = await uploadImage(await dataBlob(ml[a]), 'matching_images', printId);
      for (var b = 0; b < mr.length; b++) if (mr[b] && /^data:/.test(mr[b])) mr[b] = await uploadImage(await dataBlob(mr[b]), 'matching_images', printId);
    }
  }
  function countNewImages(questions) { var n = 0; questions.forEach(function (q) { (q.images || []).forEach(function (m) { if (/^data:/.test(m.uri)) n++; }); ['optionImages', 'matchingLeftImages', 'matchingRightImages'].forEach(function (k) { (q[k] || []).forEach(function (u) { if (u && /^data:/.test(u)) n++; }); }); }); return n; }
  async function printExamSave(rec, opts) {
    opts = opts || {};
    var newImgs = countNewImages(rec.questions);
    /* V199 — ذخیرهٔ آزمون چاپی رایگان است (سرور هم هزینهٔ تصویر را کسر نمی‌کند)؛ هزینه فقط هنگام چاپ */
    void newImgs;
    await uploadPrintImages(rec.questions, rec.id);
    var payload = {id: rec.id, operation_id: S.uuid(), title: rec.title || '', subject: rec.subject || '', duration: parseInt(rec.duration, 10) || 0, questions: combinedQuestions(rec.questions), source_exam_id: rec.sourceExamId || null};
    var raw = await S.rpcObj('native_print_exam_save_v163', {p_payload: payload});
    if (raw && raw.error) { var m = String(raw.error); if (raw.balance != null && raw.required != null) m += '؛ موجودی ' + fa(raw.balance) + ' تومان و مبلغ لازم ' + fa(raw.required) + ' تومان است.'; throw new Error(m); }
    return raw;
  }
  async function printExamDelete(id) { var r = await S.rpcObj('native_print_exam_delete_v163', {p_id: id}); if (r && r.error) throw new Error(String(r.error)); }
  /* انتقال یک‌بارهٔ آزمون‌های چاپی قدیمیِ این مرورگر به سرور (بدون پرسش هزینه: تصاویر قدیمی data: آپلود و شمرده می‌شوند) */
  async function migrateLocalPrintExams() {
    var list = []; try { list = JSON.parse(localStorage.getItem(LS_PRINT) || '[]') || []; } catch (e) {}
    if (!list.length) { try { localStorage.setItem(LS_PRINT_MIGRATED, '1'); } catch (e) {} return 0; }
    if (localStorage.getItem(LS_PRINT_MIGRATED)) return 0;
    var n = 0;
    for (var i = 0; i < list.length; i++) { try { await printExamSave({id: list[i].id, title: list[i].title, subject: list[i].subject, duration: list[i].duration, questions: list[i].questions || [], sourceExamId: list[i].sourceExamId}, {silent: true}); n++; } catch (e) { console.warn('print migrate', e); return n; } }
    try { localStorage.setItem(LS_PRINT_MIGRATED, '1'); localStorage.removeItem(LS_PRINT); } catch (e) {}
    if (n) toast(fa(n) + ' آزمون چاپی این مرورگر به سرور منتقل شد.', 'ok');
    return n;
  }
  /* V199 — آیکون‌های خطی کارت آزمون چاپی (کیف پول = پرداخت، چاپگر = قرمز/سبز) */
  var PAY_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7.5A2.5 2.5 0 0 1 6.5 5H18a1 1 0 0 1 1 1v2"/><path d="M4 7.5V17a2 2 0 0 0 2 2h13a1 1 0 0 0 1-1v-7a1 1 0 0 0-1-1H6.5A2.5 2.5 0 0 1 4 7.5z"/><circle cx="16" cy="14.5" r="1.2" fill="currentColor" stroke="none"/></svg>';
  var PRINT_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 8V4.5h10V8"/><rect x="4" y="8" width="16" height="8" rx="2"/><path d="M7 13.5h10V20H7z" fill="#fff"/><path d="M9.5 16.2h5M9.5 18.2h3.5"/><circle cx="17" cy="11" r=".9" fill="currentColor" stroke="none"/></svg>';
  /* V223.2 — آیکون‌های برداری هم‌اندازه با PAY/PRINT تا ردیف عملیات هم‌راستا باشد (قبلاً ایموجی ✎/🗑) */
  var WORD_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M8 12l1.3 6 1.7-4.5 1.7 4.5 1.3-6"/></svg>'; /* V286 */
  var EDIT_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4l10.5-10.5a2.1 2.1 0 0 0-3-3L5 17v3z"/><path d="M13.5 6.5l3 3"/></svg>';
  var TRASH_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13"/><path d="M10 11v6M14 11v6"/></svg>';
  function printExamsSection(refresh, opts) {
    opts = opts || {};
    /* V223 — opts.noNewButton: در «چاپ آزمون» دکمهٔ «آزمون چاپی جدید» بالای صفحه هست؛ داخل کارت تکرار نمی‌شود */
    var card = el('div', {class: 'card', style: 'margin-top:20px'}, [el('div', {class: 'row'}, [el('h3', {class: 'grow', text: '🖨 آزمون‌های چاپی'}), opts.noNewButton ? null : el('button', {class: 'btn soft sm', text: '➕ آزمون چاپی جدید', onclick: function () { S.go('builder', {mode: 'print'}); }})])]);
    var body = el('div'); card.appendChild(body); S.loading(body);
    (async function () {
      try {
        await migrateLocalPrintExams();
        var list = await printExamsList();
        /* V199 — وضعیت پرداخت چاپ هر آزمون برای سربرگ فعلی: چاپگر قرمز (بدهی دارد) / سبز (پرداخت‌شده)؛ آیکون کیف پول = پرداخت همین آزمون */
        var payMap = {};
        try { var stl = await S.api.printPayStatus(S.printHeaderFp()); if (Array.isArray(stl)) stl.forEach(function (x) { payMap[x.id] = x; }); } catch (e) {}
        body.innerHTML = '';
        if (!list.length) { body.appendChild(S.emptyBox('🖨', 'آزمون چاپی ذخیره نشده است. آزمون چاپی بدون کد و بدون مخاطب است و برای چاپ برگه ساخته می‌شود؛ روی سرور ذخیره می‌شود و در اپ و سایت یکی است.')); return; }
        body.appendChild(el('table', {class: 'tbl'}, [
          el('thead', {}, [el('tr', {}, ['عنوان', 'درس', 'سؤال', 'ذخیره', ''].map(function (h) { return el('th', {text: h}); }))]),
          el('tbody', {}, list.map(function (r) {
            return el('tr', {}, [el('td', {html: '<b>' + esc(r.title || 'بدون عنوان') + '</b>'}), el('td', {text: r.subject || '—'}), el('td', {text: fa(r.question_count || 0)}), el('td', {class: 'muted', style: 'font-size:12px', text: S.fmtDate(new Date(r.saved_at || Date.now()).toISOString())}),
              el('td', {}, [el('div', {class: 'acts'}, [
                el('button', {class: 'icon-btn', title: 'ویرایش', html: EDIT_ICON, onclick: function () { S.go('builder', {mode: 'print', printId: r.id}); }}),
                el('button', {class: 'icon-btn', title: 'فایل Word (هزینهٔ جداگانه)', html: WORD_ICON, onclick: function () { S.wordExam({examRef: r.id, title: r.title, payload: async function () { var full = await printExamGet(r.id); var st = {title: full.title, subject: full.subject, duration: full.duration, questions: draftsFromCombined(full.questions)}; return S.buildPrintPayload(toServerExam(st)); }}); }}), /* V286 */
                el('button', {class: 'icon-btn pay-btn', title: 'پرداخت هزینهٔ چاپ این آزمون', html: PAY_ICON, onclick: async function () { try { var res = await S.ensurePrintPaid(r.id, S.printHeaderFp(), r.title); if (res.paid) { if (!res.cost) toast('هزینهٔ چاپ این آزمون قبلاً پرداخت شده است.', 'ok'); refresh(); } } catch (e) { toast(S.errMsg(e), 'err'); } }}),
                el('button', {class: 'icon-btn print-btn ' + (payMap[r.id] ? (payMap[r.id].paid ? 'paid' : 'unpaid') : ''), title: payMap[r.id] ? (payMap[r.id].paid ? 'پرداخت‌شده — پیش‌نمایش و چاپ' : 'پرداخت‌نشده (' + S.money(payMap[r.id].due) + ') — پیش‌نمایش و چاپ') : 'پیش‌نمایش و چاپ', html: PRINT_ICON, onclick: async function () { try { var full = await printExamGet(r.id); var st = {title: full.title, subject: full.subject, duration: full.duration, questions: draftsFromCombined(full.questions)}; S.openPrintPreview(S.buildPrintPayload(toServerExam(st)), {title: full.title, examId: r.id, printExam: r.id}); } catch (e) { toast(errMsg(e), 'err'); } }}),
                el('button', {class: 'icon-btn danger', title: 'حذف', html: TRASH_ICON, onclick: async function () { if (!(await S.confirmDlg('حذف آزمون چاپی', 'آزمون «' + esc(r.title) + '» برای همیشه حذف شود؟ این کار برگشت‌پذیر نیست.', 'حذف', true))) return; try { var recM = null; try { recM = await printExamGet(r.id); } catch (e0) {} await printExamDelete(r.id); toast('حذف شد.', 'ok'); refresh(); if (recM && S.deleteMedia && S.mediaUrlsIn) S.deleteMedia(S.mediaUrlsIn(recM.questions || [])); } catch (e) { toast(errMsg(e), 'err'); } }})
              ])])]);
          }))
        ]));
      } catch (e) { S.showErr(body, e); }
    })();
    return card;
  }

  var state = null;
  /* V360.3 — افزودن گروهی سؤالهای بانک مرجع به آزمون جاری، بدون ساختن آزمون تازه. */
  var UI_APPEND_REF = null;
  /* V301 — پایه‌های ابتدایی */
  var PRIMARY_GRADES = ['پیش‌دبستانی', 'اول', 'دوم', 'سوم', 'چهارم', 'پنجم', 'ششم'];
  function isPrimaryGrade(g) { g = String(g || '').trim().replace(/ي/g, 'ی').replace(/ك/g, 'ک'); if (!g) return false; return PRIMARY_GRADES.some(function (p) { return g === p || g.indexOf(p + ' ') === 0; }) || g.indexOf('ابتدایی') >= 0 || g.indexOf('دبستان') >= 0; }
  function blankState(mode) {
    return {mode: mode || 'online', examId: null, code: null, title: '', subject: '', duration: '', opensAt: '', closesAt: '', questions: [], shuffleQuestions: false, shuffleOptions: false, negativeMarking: '', teacherMessage: '', attemptsAllowed: 1, attemptOnTimeout: false, gradePolicy: 'last', attemptCooldown: '', primaryMode: false, /* V301 */
      audienceMode: 'all', audienceClasses: [], audienceStudents: [], audienceSchools: [], availableClasses: [], availableStudents: [], availableSchools: [], selected: 0, dirty: false, printId: null, bankEdit: null};
  }
  function isoToLocal(iso) { if (!iso) return ''; try { var d = new Date(iso); var p = function (n) { return (n < 10 ? '0' : '') + n; }; return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + 'T' + p(d.getHours()) + ':' + p(d.getMinutes()); } catch (e) { return ''; } }
  function localToIso(v) { if (!v) return null; var d = new Date(v); return isNaN(d.getTime()) ? null : d.toISOString(); }
  function saveDraft() { if (!state || state.bankEdit) return; try { localStorage.setItem(LS_DRAFT, JSON.stringify(state)); } catch (e) {} }

  /* V335.48 — درسِ میدانی «کارت سؤال نصفه دیده می‌شود»: در اپ، باز‌کردن/افزودن کارت با
     scrollQuestionToHeader همان کارت را درست زیر نوار بالا می‌آورد؛ سایت این را نداشت و کارت
     بازشده پایینِ صفحه می‌ماند (نیمهٔ بالایی بیرون از دید). این‌جا همان رفتار برای پوستهٔ گوشی. */
  function mScrollToQuestion(i) {
    try {
      if (!document.getElementById('m-shell')) return;
      var head = document.querySelector('.m-head');
      var off = (head ? Math.round(head.getBoundingClientRect().height) : 56) + 6;
      /* دو فریم صبر می‌کنیم تا کارت بازشده و ویرایشگرش چیده شوند؛ اسکرول «نرم» با
         بازرسمِ هم‌زمان لغو می‌شد و صفحه به بالا می‌پرید، پس مستقیم می‌رویم. */
      requestAnimationFrame(function () {
        requestAnimationFrame(function () {
          try {
            var row = document.querySelectorAll('.m-builder .b-q')[i];
            if (!row) return;
            var y = Math.round(row.getBoundingClientRect().top + (window.pageYOffset || document.documentElement.scrollTop || 0) - off);
            window.scrollTo(0, Math.max(0, y));
          } catch (e) {}
        });
      });
    } catch (e) {}
  }
  async function page(c, arg) {
    arg = arg || {};
    S.loading(c);
    try {
      var draft = null; try { draft = JSON.parse(localStorage.getItem(LS_DRAFT) || 'null'); } catch (e) {}
      if (arg.importPkg) { var pk = arg.importPkg; state = blankState('online'); state.title = pk.title; state.subject = pk.subject; state.duration = pk.duration ? String(pk.duration) : ''; state.negativeMarking = pk.negativeMarking ? String(pk.negativeMarking) : ''; state.attemptCooldown = pk.attemptCooldown ? String(pk.attemptCooldown) : ''; state.shuffleQuestions = pk.shuffleQuestions; state.shuffleOptions = pk.shuffleOptions; state.teacherMessage = pk.teacherMessage; state.attemptsAllowed = pk.attemptsAllowed; state.attemptOnTimeout = pk.attemptOnTimeout; state.gradePolicy = pk.gradePolicy; state.pickCount = pk.pickCount ? String(pk.pickCount) : ''; state.pickRules = (pk.pickRules && typeof pk.pickRules === 'object') ? Object.assign({}, pk.pickRules) : {}; state.sectionDurations = (pk.sectionDurations && typeof pk.sectionDurations === 'object') ? Object.assign({}, pk.sectionDurations) : {}; state.opensAt = isoToLocal(pk.opensAtIso); state.closesAt = isoToLocal(pk.closesAtIso); state.questions = pk.questions.map(function (q) { var d = decodeQuestion(q, q); d.id = uuid(); return d; }); state.selected = 0; state.dirty = true; }
      else if (arg.bankEdit) { state = blankState('online'); state.bankEdit = {id: arg.bankEdit.id, cats: arg.bankEdit.cats || []}; state.subject = arg.bankEdit.subject || ''; state.title = 'سؤال بانک'; if (arg.bankEdit.question) state.questions = [decodeQuestion(arg.bankEdit.question, arg.bankEdit.question)]; else state.questions = [newQuestion('multiple')]; state.selected = 0; }
      /* V360 — افزودن سؤالهای بانک مرجع: کپی به پیشنویس تازه، هیچ پیوندی به سرور مرجع نمیماند. */
      else if (arg.refAdd && Array.isArray(arg.refAdd) && arg.refAdd.length) { state = blankState('online'); state.title = 'آزمون از بانک مرجع'; state.questions = arg.refAdd.map(function (it) { var d = decodeQuestion(it, it); d.id = uuid(); return d; }); if (!state.questions.length) state.questions = [newQuestion('multiple')]; state.subject = state.questions[0].subject || ''; state.selected = 0; state.dirty = true; }
      else if (arg.examId) state = await loadOnline(arg.examId);
      /* V223.1 — مثل اپ (V113.2 onOpenPrintExam): آزمون چاپی در سازندهٔ *آنلاین* به‌صورت پیش‌نویس تازه باز می‌شود؛ رکورد چاپی دست‌نخورده می‌ماند */
      else if (arg.fromPrintId) { var prec = await printExamGet(arg.fromPrintId); state = blankState('online'); state.title = prec.title || ''; state.subject = prec.subject || ''; state.duration = prec.duration ? String(prec.duration) : ''; state.questions = draftsFromCombined(prec.questions).map(function (d) { d.id = uuid(); return d; }); if (!state.questions.length) state.questions = [newQuestion('multiple')]; state.selected = 0; state.dirty = true; }
      else if (arg.printId) { var rec = await printExamGet(arg.printId); state = blankState('print'); state.printId = rec.id; state.sourceExamId = rec.source_exam_id || null; state.title = rec.title || ''; state.subject = rec.subject || ''; state.duration = rec.duration ? String(rec.duration) : ''; state.questions = draftsFromCombined(rec.questions); }
      else if (arg.mode === 'print') state = blankState('print');
      /* V158.1 — پیش‌نویس فقط وقتی برمی‌گردد که همان مسیر (آنلاین) باشد؛ پیش‌نویس چاپی نباید «آزمون جدید» آنلاین را به سازندهٔ چاپی ببرد (ExamApp.createExam: builderCameFromPrint=false) */
      else if (draft && draft.dirty && draft.mode !== 'print' && !draft.bankEdit && !arg.fresh && (await S.confirmDlg('پیش‌نویس ذخیره‌نشده', 'یک پیش‌نویس آزمون از قبل در این مرورگر مانده است («' + esc(draft.title || 'بدون عنوان') + '»، ' + fa((draft.questions || []).length) + ' سؤال). ادامه می‌دهید؟', 'ادامهٔ پیش‌نویس'))) state = draft;
      else state = blankState('online');
      if (state.mode === 'online' && !state.availableClasses.length) await loadOptions(state);
      /* V221 — عکس لحظهٔ بارگذاری از آدرس‌های رسانه برای تشخیص فایل‌های حذف‌شده هنگام ذخیره */
      state.persistedMedia = (state.examId || state.printId) && S.mediaUrlsIn ? S.mediaUrlsIn(state.questions) : [];
      c.innerHTML = ''; c.appendChild(buildUI(c));
    } catch (e) { S.showErr(c, e); }
  }
  async function loadOptions(st) {
    var r = await Promise.all([S.rpc('my_classes', {}).catch(function () { return []; }), S.rpc('my_students_for_pick', {}).catch(function () { return []; }), S.rpcObj('native_teacher_schools_v61', {}).catch(function () { return {items: []}; })]);
    st.availableClasses = (r[0] || []).map(function (k) { return {id: k.id, name: k.name, grade: k.grade || ''}; }); /* V301 — پایه برای پیش‌فرض ابتدایی */
    st.availableStudents = (r[1] || []).map(function (s) { return {id: s.id, name: s.full_name, classNames: s.class_names}; });
    st.availableSchools = (r[2].items || []).map(function (s) { return {id: s.id, name: s.name, city: s.city}; });
  }
  async function loadOnline(examId) {
    var st = blankState('online');
    var exam = await S.api.examDetail(examId);
    var keys = {}; (Array.isArray(exam.__answers) ? exam.__answers : []).forEach(function (k, i) { if (k && typeof k === 'object') keys[k.i != null ? k.i : i] = k; });
    st.examId = exam.id; st.code = exam.code; st.title = exam.title || ''; st.subject = exam.subject || ''; st.duration = exam.duration != null ? String(exam.duration) : ''; st.opensAt = isoToLocal(exam.opens_at); st.closesAt = isoToLocal(exam.closes_at);
    st.questions = (Array.isArray(exam.questions) ? exam.questions : []).map(function (q, i) { return decodeQuestion(q, keys[i]); });
    /* V335.51 — مبنای «قبلاً پرداخت‌شده» برای نمایش ریز هزینهٔ ذخیرهٔ بعدی */
    st.baseFp = fingerprintMap(Array.isArray(exam.questions) ? exam.questions : [], Array.isArray(exam.__answers) ? exam.__answers : []);
    st.shuffleQuestions = !!exam.shuffle_q; st.shuffleOptions = !!exam.shuffle_opt; st.primaryMode = !!(exam.options && exam.options.primary); /* V301 */ st.levelThresholds = (exam.options && Array.isArray(exam.options.levels)) ? exam.options.levels.join(',') : ''; /* V305 */ st.negativeMarking = exam.neg_marking ? String(exam.neg_marking) : ''; st.teacherMessage = exam.teacher_message || '';
    st.attemptsAllowed = Math.max(1, Math.min(5, Number(exam.attempts_allowed) || 1)); st.attemptOnTimeout = !!exam.attempt_on_timeout; st.gradePolicy = exam.grade_policy || 'last'; st.attemptCooldown = exam.attempt_cooldown ? String(exam.attempt_cooldown) : ''; st.pickCount = exam.pick_count ? String(exam.pick_count) : ''; st.pickRules = (exam.pick_rules && typeof exam.pick_rules === 'object') ? Object.assign({}, exam.pick_rules) : {}; st.sectionDurations = (exam.options && exam.options.sectionDurations && typeof exam.options.sectionDurations === 'object') ? Object.assign({}, exam.options.sectionDurations) : {}; /* V272 */ /* V255 */
    await loadOptions(st);
    try { var a = await S.rpcObj('get_exam_audience', {p_exam: examId}); st.audienceMode = a.mode || 'all'; st.audienceClasses = a.classes || []; st.audienceStudents = a.students || []; } catch (e) {}
    try { var sc = await S.rpcObj('native_exam_audience_schools_v61', {p_exam: examId}); if (sc.schools && sc.schools.length) { st.audienceMode = 'schools'; st.audienceSchools = sc.schools; st.audienceStudents = []; } } catch (e) {}
    return st;
  }


  /* ================================================================ نمایش توکن‌ها در کادر متن (آینهٔ FigTokenVisuals اپ)
     مقدار واقعی textarea همان متن خام است؛ لایهٔ روکش، %%FIG:{…}%% را «⟦نوع⟧» و $…$ را «⟦فرمول⟧» نشان می‌دهد
     و پیش‌نمایش واقعی زیر کادر رندر می‌شود. */
  var FIG_RE = /%%FIG:(\{[\s\S]*?\})%%/g, TEX_RE = /\$([^$]+)\$/g;
  function figChipLabel(json) {
    var spec = null; try { spec = JSON.parse(json); } catch (e) { return 'شکل'; }
    var k = spec && spec.k, X = (spec && spec.X) || {};
    if (k === 't') return 'جدول'; if (k === 'p') return 'جدول تناوبی'; if (k === 'a') return spec.t === 'photo' ? 'تصویر' : 'آناتومی'; if (k === 's') return 'فیزیک/شیمی';
    return (X.title && String(X.title).trim()) || 'شکل/نمودار';
  }
  var previewFrame = null, previewReady = null;
  function ensurePreviewFrame() {
    if (previewReady) return previewReady;
    previewReady = new Promise(function (resolve) {
      var f = el('iframe', {style: 'position:fixed;width:0;height:0;border:0;opacity:0;pointer-events:none', title: 'builder-math'});
      document.body.appendChild(f); previewFrame = f;
      f.addEventListener('load', function () { var w = f.contentWindow, tries = 0; (function go() { tries++; if (w.renderRichText && w.GeoFig && typeof w.__hostDelimHtml === 'function') return resolve(w); /* V303.1 */ if (tries < 200) setTimeout(go, 50); else resolve(null); })(); });
      S.engineHtml('print').then(function (h) { if (h) f.srcdoc = h; else resolve(null); });
    });
    return previewReady;
  }
  /* V218 — علامت √ موتور چاپ یک svg با اندازهٔ صفر است که فقط با mbFitSurd (fitMathStretchers) پس از درج در DOM اندازه می‌گیرد؛
     بدون این فراخوانی رادیکال در جعبهٔ سؤال دسکتاپ دیده نمی‌شد. گره باید داخل DOM باشد (getBoundingClientRect). */
  function fitMath(w, root) {
    if (!w || !root) return;
    try { if (typeof w.fitMathStretchers === 'function') w.fitMathStretchers(root); } catch (e) {}
  }
  function previewCss() {
    if (document.getElementById('bMathCss')) return;
    ensurePreviewFrame().then(function (w) {
      if (!w) return; var out = [];
      var keep = /\.(mathx|mfrac|mnum|mden|msqrt|mroot|msup|msub|mrow|mtable|mtr|mtd|mover|munder|mo|mi|mn|msurd|surd-svg|root-line|mrad|mrad-empty|mrootidx|msym|mvar|mfun|mtext|mgrp|msfrac|mslash|mbrk|mbrk-[a-z]+|mbigop|mbigsym|mdelim|mdelim-glyph|mmatrix|mmatrix-[lr]|mmixed|mword|mparbox|mpar-body|moverset|moverset-t|mhspace|mubrace|mubrace-[a-z]+|mb-delim-svg|mbb|mcal|mm-w|math-[a-z-]+|qmf-fig|fig-[a-z-]+|interactive-figure|vt-[a-z-]+|tf-[a-z-]+|gf-svg|pt-[a-z-]+|msubsup|msubsup-[a-z]+|ss-base|tbx|tbx-[a-z0-9-]+|qmf-tab|tb-[a-z-]+)\b/; /* V288.2 — ظرف توان+اندیس هم‌زمان (.msubsup/.ss-base) هم منتقل می‌شود؛ قبلاً d²ₚ در سایت زیر هم می‌شکست */ /* V259 — جدول (tbx-*) هم منتقل می‌شود؛ پیش‌تر جدول‌ها در سایت بدون استایل بودند */
      Array.prototype.forEach.call(w.document.styleSheets, function (sh) {
        var rules; try { rules = sh.cssRules; } catch (e) { return; }
        Array.prototype.forEach.call(rules, function (r) {
          if (r.type === 1 && r.selectorText && keep.test(r.selectorText) && !/^(html|body|\*)/.test(r.selectorText)) out.push(r.selectorText.split(',').map(function (x) { return '.b-live ' + x.trim() + ',.b-sp-card ' + x.trim() + ',.b-rich ' + x.trim(); }).join(',') + '{' + r.style.cssText + '}');
          else if (r.type === 5 && /math|mfrac|frac/i.test(r.cssText)) out.push(r.cssText);
        });
      });
      /* V218.2 — همان قواعد .qmf-atom موتور چاپ (tools_styles.css): خط کسر به عرض کامل صورت/مخرج و رادیکال کشیده؛ بیرون از .qmf-atom اعمال نمی‌شدند */
      out.push('.b-rich .mathx .mfrac{align-items:stretch !important}.b-rich .mathx .mfrac>.mnum,.b-rich .mathx .mfrac>.mden{width:100%;box-sizing:border-box;text-align:center}.b-rich .msqrt{overflow:visible;align-items:stretch}');
      var st = document.createElement('style'); st.id = 'bMathCss'; st.textContent = out.join('\n'); document.head.appendChild(st);
    });
  }
  /* V191/V192 — شکل‌های تصویری موتور (آناتومی/فیزیک/شیمی/تصویر) → SiteStudent.simplifyFigs (مشترک با صفحهٔ آزمون) */
  function simplifyFigs(root) { if (window.SiteStudent && window.SiteStudent.simplifyFigs) window.SiteStudent.simplifyFigs(root); }
  var previewTimer = null;
  function livePreview(box, text) {
    clearTimeout(previewTimer);
    var C = window.SiteCode;
    var hasCode = !!(C && C.hasFence(text));
    /* V348 — بلوک کد هم مثل فرمول/شکل باعث نمایش پیش‌نمایش می‌شود */
    if (!hasCode && !/\$[^$]+\$|%%FIG:/.test(text)) { box.style.display = 'none'; box.innerHTML = ''; return; }
    box.style.display = '';
    previewTimer = setTimeout(async function () {
      if (hasCode && window.SiteStudent && window.SiteStudent.richHtml) {
        try { box.innerHTML = await window.SiteStudent.richHtml(String(text)); simplifyFigs(box); return; } catch (e) {}
      }
      var w = await ensurePreviewFrame(); if (!w) { box.style.display = 'none'; return; }
      try { box.innerHTML = w.renderRichText(String(text), null); simplifyFigs(box); fitMath(w, box); } catch (e) { box.style.display = 'none'; }
    }, 200);
  }
  /* ویرایشگر تراشه‌ای (همیشه، حتی حین تایپ، توکن‌ها تراشه‌اند — مثل VisualTransformation اپ).
     textarea مخفی منبع حقیقت و نقطهٔ اتصال ابزارها (selectionStart/End) می‌ماند؛ div contenteditable «نما» است. */
  function tokenTextarea(ta, opts) {
    opts = opts || {};
    var wrap = el('div', {class: 'b-ta-wrap' + (opts.small ? ' sm' : '')});
    var rich = el('div', {class: 'b-rich', contenteditable: 'true', dir: 'rtl', spellcheck: 'false', 'data-ph': ta.placeholder || ''});
    var live = el('div', {class: 'b-live', style: 'display:none'});
    previewCss();
    ta.style.display = 'none';
    /* V350 — کد هم یک شیء داخل متن است: اول کد، بعد شکل، بعد فرمول */
    var TOKEN_RE = /```([A-Za-z0-9_+#.\-]*)[ \t]*\r?\n([\s\S]*?)```|%%FIG:(\{[\s\S]*?\})%%|\$([^$]+)\$/g;
    function codeChipLabel(langId) {
      return '</> ' + (window.SiteCode ? window.SiteCode.lang(langId).name : (langId || FA.lang));
    }
    /* V189 — WYSIWYG: تراشه همان فرمول/شکل رندرشده را نشان می‌دهد (موتور چاپ)؛ تا آماده شدن، برچسب موقت */
    var WYSIWYG = document.body.classList.contains('dk');
    function chip(tok, label, cls) {
      var c = el('span', {class: 'b-chip ' + cls + (WYSIWYG ? ' live' : ''), contenteditable: 'false', title: cls === 'tex' ? tok.slice(1, -1) : label, text: '⟦' + label + '⟧'});
      c.setAttribute('data-tok', tok);
      if (cls === 'code') {
        /* V350 — کادر کد داخل متن سؤال/گزینه، مثل شکل و فرمول */
        if (WYSIWYG && window.SiteCode) {
          var pp = window.SiteCode.parseFence(tok);
          if (pp) {
            c.classList.add('code-live');
            c.innerHTML = window.SiteCode.blockHtml(pp.code, pp.lang);
            c.setAttribute('title', 'کد ' + window.SiteCode.lang(pp.lang).name + ' — یک کلیک: انتخاب و حذف، دو کلیک: ویرایش');
          }
        }
      } else if (WYSIWYG) ensurePreviewFrame().then(function (w) { if (!w) return; try { var h = w.renderRichText(tok, null); if (h) { c.innerHTML = h; simplifyFigs(c); fitMath(w, c); } } catch (e) {} });
      return c;
    }
    function render(raw) {
      rich.innerHTML = ''; var last = 0, m; TOKEN_RE.lastIndex = 0;
      while ((m = TOKEN_RE.exec(raw))) {
        if (m.index > last) rich.appendChild(document.createTextNode(raw.slice(last, m.index)));
        rich.appendChild(m[1] != null ? chip(m[0], codeChipLabel(m[1]), 'code')
          : m[3] != null ? chip(m[0], figChipLabel(m[3]), 'fig') : chip(m[0], 'فرمول', 'tex'));
        last = m.index + m[0].length;
      }
      if (last < raw.length) rich.appendChild(document.createTextNode(raw.slice(last)));
    }
    function serialize(node) {
      var out = '';
      Array.prototype.forEach.call(node.childNodes, function (n) {
        if (n.nodeType === 3) out += n.nodeValue;
        else if (n.nodeType === 1) {
          if (n.getAttribute && n.getAttribute('data-tok')) out += n.getAttribute('data-tok');
          else if (n.tagName === 'BR') out += '\n';
          else { var block = /^(DIV|P)$/.test(n.tagName); if (block && out && !/\n$/.test(out)) out += '\n'; out += serialize(n); }
        }
      });
      return out;
    }
    /* موقعیت مکان‌نما بر حسب متن خام → روی textarea مخفی می‌نشیند تا ابزارها همان‌جا درج کنند */
    function caretToRaw() {
      var sel = document.getSelection(); if (!sel || !sel.rangeCount || !rich.contains(sel.anchorNode)) return;
      function off(node, o) { var r = document.createRange(); r.setStart(rich, 0); r.setEnd(node, o); var f = r.cloneContents(); var d = document.createElement('div'); d.appendChild(f); return serialize(d).length; }
      try { var a = off(sel.anchorNode, sel.anchorOffset), b = off(sel.focusNode, sel.focusOffset); ta.selectionStart = Math.min(a, b); ta.selectionEnd = Math.max(a, b); } catch (e) {}
    }
    function placeCaret(rawPos) {
      /* مکان‌نما را در نما روی موقعیت خام می‌گذارد (بعد از درج ابزار) */
      var pos = 0, sel = document.getSelection(), r = document.createRange(); var done = false;
      function walk(n) {
        if (done) return;
        if (n.nodeType === 3) { var len = n.nodeValue.length; if (pos + len >= rawPos) { r.setStart(n, Math.max(0, rawPos - pos)); done = true; return; } pos += len; }
        else if (n.nodeType === 1 && n.getAttribute && n.getAttribute('data-tok')) { var l2 = n.getAttribute('data-tok').length; if (pos + l2 >= rawPos) { r.setStartAfter(n); done = true; return; } pos += l2; }
        else if (n.nodeType === 1 && n.tagName === 'BR') { pos += 1; if (pos >= rawPos) { r.setStartAfter(n); done = true; return; } }
        else Array.prototype.forEach.call(n.childNodes, walk);
      }
      walk(rich);
      if (!done) { r.selectNodeContents(rich); r.collapse(false); } else r.collapse(true);
      try { sel.removeAllRanges(); sel.addRange(r); } catch (e) {}
    }
    var fromRich = false;
    rich.addEventListener('input', function () {
      var raw = serialize(rich);
      /* اگر کاربر خودش $…$ یا %%FIG…%% کامل تایپ کرد، به تراشه تبدیل شود */
      var hasNewTok = false; TOKEN_RE.lastIndex = 0; var m; while ((m = TOKEN_RE.exec(raw))) { hasNewTok = true; break; }
      var chipCount = rich.querySelectorAll('[data-tok]').length, tokCount = (raw.match(TOKEN_RE) || []).length;
      fromRich = true; ta.value = raw; ta.dispatchEvent(new Event('input')); fromRich = false;
      if (hasNewTok && tokCount !== chipCount) { caretToRaw(); var p = ta.selectionStart; render(raw); placeCaret(p); }
      livePreview(live, raw);
    });
    ['keyup', 'mouseup', 'focus'].forEach(function (ev) { rich.addEventListener(ev, caretToRaw); });
    /* V181 — یک شنوندهٔ سراسری به‌جای یکی برای هر بار رندر ویرایشگر (نشت: با هر جابه‌جایی سؤال یکی اضافه می‌شد و تایپ کند می‌شد) */
    if (!window.__bRichSel) { window.__bRichSel = function () { var a = document.activeElement; if (a && a.__caretToRaw && a.classList.contains('b-rich')) a.__caretToRaw(); }; document.addEventListener('selectionchange', window.__bRichSel); }
    rich.__caretToRaw = caretToRaw;
    rich.addEventListener('paste', function (e) { e.preventDefault(); var t = (e.clipboardData || window.clipboardData).getData('text/plain'); if (opts.small) t = t.replace(/\s*\n+\s*/g, ' '); document.execCommand('insertText', false, t); });
    /* V258 — کادر تک‌خطی (گزینه/جورکردنی): Enter خط جدید نمی‌سازد */
    if (opts.small) rich.addEventListener('keydown', function (e) { if (e.key === 'Enter') e.preventDefault(); });
    /* کلیک روی تراشهٔ فرمول → ویرایش همان فرمول */
    /* V191 — مثل اپ: کلیک اول = انتخاب شیء (با دستگیره‌نما)، کلیک دوم (یا دوبار کلیک) = ویرایشگر همان شیء (فرمول/شکل/جدول/…) */
    function openTokEditor(c) {
      var tok = c.getAttribute('data-tok'); var raw = ta.value; var idx = raw.indexOf(tok); if (idx < 0) return;
      if (c.classList.contains('tex')) { S.openFormulaEditor(raw, idx, idx + tok.length).then(function (t) { if (t != null && t !== ta.value) { ta.value = t; ta.selectionStart = ta.selectionEnd = idx; ta.dispatchEvent(new Event('input')); } }); }
      else if (c.classList.contains('code') && window.SiteCode) {
        /* V350 — ویرایش همان کد، در همان جای متن */
        var p0 = window.SiteCode.parseFence(tok) || {lang: '', code: ''};
        window.SiteCode.open({lang: p0.lang, code: p0.code, title: 'ویرایش کد', doneLabel: 'ذخیرهٔ کد',
          onDone: function (r) {
            var next = window.SiteCode.fence(r.code, r.lang);
            ta.value = raw.slice(0, idx) + next + raw.slice(idx + tok.length);
            ta.selectionStart = ta.selectionEnd = idx;
            ta.dispatchEvent(new Event('input'));
          }});
      }
      else if (typeof editFigure === 'function') editFigure(ta, tok);
    }
    function deleteTok(c) {
      var tok = c.getAttribute('data-tok'); var raw = ta.value; var idx = raw.indexOf(tok); if (idx < 0) return;
      var end = idx + tok.length; if (raw.charAt(end) === '\n') end++; /* خط اضافهٔ بعد از توکن شکل هم برداشته شود */
      ta.value = raw.slice(0, idx) + raw.slice(end); ta.selectionStart = ta.selectionEnd = idx; ta.dispatchEvent(new Event('input'));
    }
    function selectChip(c) {
      Array.prototype.forEach.call(rich.querySelectorAll('.b-chip.sel'), function (x) { if (x !== c) { x.classList.remove('sel'); var ox = x.querySelector('.b-chip-x'); if (ox) ox.remove(); } });
      c.classList.add('sel');
      /* V195 — ضربدر حذف روی شیء انتخاب‌شده (دسکتاپ) */
      /* V350 — تراشهٔ کد روی گوشی هم ضربدر حذف بگیرد (بقیه مثل قبل) */
      if ((WYSIWYG || c.classList.contains('code')) && !c.querySelector('.b-chip-x')) c.appendChild(el('button', {type: 'button', class: 'b-chip-x', title: 'حذف این شیء', 'aria-label': 'حذف', text: '✕'}));
      var r = document.createRange(); r.selectNode(c); var sel = document.getSelection(); sel.removeAllRanges(); sel.addRange(r); caretToRaw();
    }
    rich.addEventListener('click', function (e) {
      /* V352.3 — تصمیم کاربر: دکمهٔ «کپی» داخل کادر کد فقط کپی کند. پیش‌تر کلیک روی آن
         «کلیک روی تراشه» شمرده می‌شد: بار اول تراشه را انتخاب می‌کرد و بار دوم پنجرهٔ
         ویرایش را باز می‌کرد. حالا رویداد به هندلر سراسری code.js می‌رسد و بس. */
      if (e.target && e.target.closest && e.target.closest('[data-cx-copy]')) return;
      var xb = e.target.closest && e.target.closest('.b-chip-x');
      if (xb) { e.preventDefault(); e.stopPropagation(); deleteTok(xb.closest('[data-tok]')); return; }
      var c = e.target.closest && e.target.closest('[data-tok]');
      if (!c) { Array.prototype.forEach.call(rich.querySelectorAll('.b-chip.sel'), function (x) { x.classList.remove('sel'); var ox = x.querySelector('.b-chip-x'); if (ox) ox.remove(); }); return; }
      e.preventDefault();
      if (c.classList.contains('sel')) { c.classList.remove('sel'); var ox2 = c.querySelector('.b-chip-x'); if (ox2) ox2.remove(); openTokEditor(c); } else selectChip(c);
    });
    rich.addEventListener('dblclick', function (e) { var c = e.target.closest && e.target.closest('[data-tok]'); if (!c) return; e.preventDefault(); c.classList.remove('sel'); openTokEditor(c); });
    /* V352.3 — تصمیم کاربر: داخل سازنده «قالب اصلی» کپی شود، نه متنِ رندرشده.
       پیش‌تر انتخاب تراشه، کرومِ کادر را هم می‌گرفت و کلیپ‌بورد می‌شد
       «Rb / روبی / ۵ خط / کپی / …». اینجا همان ماشین serialize که نما را به متن خام
       برمی‌گرداند دوباره استفاده می‌شود: تراشه → data-tok خودش (قالب کد، $…$، %%FIG:…%%).
       اگر انتخاب هیچ تراشه‌ای را نگرفته باشد دست نمی‌زنیم. */
    rich.addEventListener('copy', function (e) {
      var sel = document.getSelection();
      if (!sel || !sel.rangeCount || sel.isCollapsed) return;
      var r = sel.getRangeAt(0);
      if (!rich.contains(r.startContainer) || !rich.contains(r.endContainer)) return;
      var box;
      try {
        box = document.createElement('div');
        box.appendChild(r.cloneContents());
      } catch (x) { return; }
      if (!box.querySelector('[data-tok]')) return;
      var raw = serialize(box);
      if (!raw || !e.clipboardData) return;
      e.preventDefault();
      e.clipboardData.setData('text/plain', raw);
    });
    /* تغییر برنامه‌ای متن (ابزارها) → بازسازی نما */
    ta.addEventListener('input', function () { if (fromRich) return; var p = ta.selectionStart; render(ta.value); rich.focus(); placeCaret(p == null ? ta.value.length : p); livePreview(live, ta.value); });
    render(ta.value); livePreview(live, ta.value);
    wrap.appendChild(ta); wrap.appendChild(rich);
    /* V194 — دستگیرهٔ کشیدن سفارشی (به‌جای resizer مرورگر که در RTL شکل خوبی ندارد): نوار باریک زیر کادر، کشیدن = تغییر ارتفاع */
    if (WYSIWYG && !opts.small) {
      var grip = el('div', {class: 'b-grip', title: 'برای تغییر ارتفاع بکشید', html: '<i></i>'});
      grip.addEventListener('pointerdown', function (e) {
        e.preventDefault(); grip.setPointerCapture(e.pointerId);
        var y0 = e.clientY, h0 = rich.getBoundingClientRect().height, minH = parseFloat(getComputedStyle(rich).minHeight) || 120;
        function mv(ev) { rich.style.height = Math.max(minH, h0 + (ev.clientY - y0)) + 'px'; }
        function up() { grip.removeEventListener('pointermove', mv); grip.removeEventListener('pointerup', up); grip.removeEventListener('pointercancel', up); }
        grip.addEventListener('pointermove', mv); grip.addEventListener('pointerup', up); grip.addEventListener('pointercancel', up);
      });
      wrap.appendChild(grip);
    }
    return {wrap: wrap, live: live, sync: function () { render(ta.value); }};
  }
  function buildUI(container) {
    var wrap = el('div', {class: 'builder'});
    var msg = el('div');
    /* V201 — printDirty: تغییر محتوایی (سؤال/متن/تصویر) که چاپ آزمون چاپی را تا ذخیرهٔ بعدی می‌بندد؛ چیدمان/قالب‌بندی پیش‌نمایش آن را نمی‌بندد */
    function mark() { state.dirty = true; state.printDirty = true; saveDraft(); }
    /* --- نوار بالا --- */
    var top = el('div', {class: 'card b-top'});
    var dkSubjInp = null;
    var title = inp('عنوان آزمون', state.title, function (v) { state.title = v; mark(); });
    var subject = inp('درس', state.subject, function (v) { state.subject = v; if (dkSubjInp && dkSubjInp.value !== v) dkSubjInp.value = v; mark(); });
    var duration = inp('مدت (دقیقه)', state.duration, function (v) { state.duration = en(v); mark(); }, 'number');
    top.appendChild(el('div', {class: 'row', style: 'margin-bottom:8px'}, [
      el('span', {class: 'chip brand', text: state.bankEdit ? (state.bankEdit.id ? '🏦 ویرایش سؤال بانک' : '🏦 سؤال جدید بانک') : state.mode === 'print' ? '🖨 آزمون چاپی (محلی)' : (state.examId ? '✎ ویرایش آزمون آنلاین' : '➕ آزمون آنلاین جدید')}),
      state.code ? el('span', {class: 'code', text: state.code}) : null,
      el('span', {class: 'grow'}),
      state.mode === 'online' && !state.bankEdit ? el('button', {class: 'btn light sm', text: '⚙ مشخصات آزمون', onclick: openSettings}) : null,
      state.mode === 'online' && !state.bankEdit ? el('button', {class: 'btn light sm', text: '🏛 بانک مرجع', title: 'فیلتر مرحلهای و افزودن گروهی', onclick: function () { if (window.RefBank) window.RefBank.open({append: true}); else toast('بانک مرجع بارگذاری نشده است.', 'err'); }}) : null,
      /* V157 — مسیر چاپ مثل ExamBuilderScreen(printMode): «تنظیمات سربرگ» به‌جای «مشخصات آزمون» */
      state.mode === 'print' && !state.bankEdit ? el('button', {class: 'btn light sm', text: '🏷 تنظیمات سربرگ', onclick: function () { S.openHeaderSettings(); }}) : null,
      state.bankEdit ? el('button', {class: 'btn light sm', text: '↩ بازگشت به بانک', onclick: function () { S.go('bank'); }}) : null,
      el('button', {class: 'btn soft sm', text: '👁 پیش‌نمایش / چاپ', onclick: function () { preview(); }}),
      el('button', {class: 'btn sm', text: state.bankEdit ? '🏦 ذخیره در بانک' : state.mode === 'print' ? '☁ ذخیره آزمون چاپی' : '☁ ذخیره در سرور', onclick: save})
    ]));
    /* V159 — مثل ExamBuilderScreen: آنلاین → عنوان/درس/مدت داخل «مشخصات آزمون» (ExamSettingsCard)؛ چاپی → بدون این فیلدها (نام هنگام ذخیره پرسیده می‌شود) */
    if (state.bankEdit) top.appendChild(el('div', {class: 'grid3'}, [subject]));
    else if (state.mode === 'online') top.appendChild(el('div', {class: 'b-meta muted', text: [state.title, state.subject, state.duration ? fa(state.duration) + ' دقیقه' : ''].filter(Boolean).join(' · ') || 'عنوان، درس و مدت را در «مشخصات آزمون» وارد کنید.'}));
    top.appendChild(msg);
    wrap.appendChild(top);

    /* --- بدنه: فهرست سؤال‌ها + ویرایشگر --- */
    var body = el('div', {class: 'b-body' + (state.bankEdit || state.mode === 'online' || (state.mode === 'print' && S.headerSettingsForm) ? ' has-settings' : '')});
    var list = el('div', {class: 'b-list card'});
    var editor = el('div', {class: 'b-editor card'});
    /* V166 — دسکتاپ (body.dk): ستون راست «مشخصات آزمون» همیشه باز + ریل چپ (افزودن/بعدی/ذخیره/چاپ/پیش‌نمایش + شمارهٔ سؤال‌ها)؛ فهرست b-list فقط در گوشی/تبلت */
    var settings = null;
    if (state.bankEdit) {
      /* V335.1 — در حالت ساخت/ویرایش تک‌سؤال بانک، ستون راست دسکتاپ «مشخصات سؤال بانک» (درس، دسته‌ها و بازگشت) را نمایش می‌دهد */
      var dkSubj = inp('درس', state.subject, function (v) { state.subject = v; var si = subject.querySelector('input'); if (si && si.value !== v) si.value = v; mark(); });
      dkSubjInp = dkSubj.querySelector('input');
      var catHolder = el('div', {class: 'muted', style: 'font-size:13px;margin-top:4px', text: 'در حال بارگذاری دسته‌ها…'});
      settings = el('aside', {class: 'b-settings card'}, [
        el('h3', {text: state.bankEdit.id ? 'مشخصات سؤال بانک' : 'سؤال جدید در بانک'}),
        dkSubj,
        el('div', {class: 'field', style: 'margin-top:10px'}, [el('label', {text: 'دسته‌های بانک سؤال'}), catHolder]),
        el('button', {class: 'btn light sm', style: 'width:100%;margin-top:12px', text: '↩ بازگشت به بانک سؤال', onclick: function () { S.go('bank'); }})
      ]);
      S.rpcObj('native_bank_snapshot_v1', {}).then(function (raw) {
        var cats = (raw && raw.categories) || [];
        catHolder.innerHTML = '';
        catHolder.className = '';
        if (!cats.length) { catHolder.appendChild(el('span', {class: 'muted', style: 'font-size:12px', text: 'هنوز دسته‌ای در بانک نساخته‌اید.'})); return; }
        var box = el('div', {class: 'g-list', style: 'max-height:220px'});
        cats.forEach(function (k) {
          var cb = el('input', {type: 'checkbox', style: 'width:auto;flex:0 0 auto'});
          cb.checked = (state.bankEdit.cats || []).indexOf(k.id) >= 0;
          cb.addEventListener('change', function () {
            var cur = (state.bankEdit.cats || []).filter(function (x) { return x !== k.id; });
            if (cb.checked) cur.push(k.id);
            state.bankEdit.cats = cur;
            mark();
          });
          box.appendChild(el('label', {class: 'g-item', style: 'cursor:pointer'}, [cb, el('span', {text: k.name})]));
        });
        catHolder.appendChild(box);
      }).catch(function () { catHolder.textContent = 'دسته‌ای یافت نشد.'; });
    }
    else if (state.mode === 'online' && !state.bankEdit) { settings = el('aside', {class: 'b-settings card'}, [el('h3', {text: 'مشخصات آزمون'})]); settingsForm(settings); settings.addEventListener('input', syncMeta); }
    /* V173 — سازندهٔ چاپی دسکتاپ مثل آنلاین: ستون راست = «تنظیمات سربرگ» (ExamBuilderScreen printMode) با ذخیرهٔ خودکار */
    else if (state.mode === 'print' && !state.bankEdit && S.headerSettingsForm) { settings = el('aside', {class: 'b-settings b-hdr card'}, [el('h3', {text: 'تنظیمات سربرگ'})]); S.headerSettingsForm(settings, {autosave: true}); }
    var rail = el('nav', {class: 'b-rail', 'aria-label': 'ابزار سازنده'});
    if (settings) body.appendChild(settings);
    body.appendChild(list); body.appendChild(editor); wrap.appendChild(body); wrap.appendChild(rail);
    function addMenu(anchor) {
      /* V178 — دسکتاپ: همان منوی شعاعی اپ (BuilderRadialMenuOverlay) به‌جای فهرست کوچک */
      if (window.SiteMobile && window.SiteMobile.radialMenu) {
        if (document.querySelector('.m-radial-bg')) { document.querySelector('.m-radial-bg').remove(); return; }
        window.SiteMobile.radialMenu(function (key) {
          if (key === 'import') { if (window.SiteExtras) window.SiteExtras.importExam(); return; }
          if (key === 'bank') { if (bankAllowed()) openBank(); else toast('بانک سؤال فقط در آزمون آنلاین در دسترس است.', 'err'); return; }
          state.questions.push(newQuestion(key)); state.selected = state.questions.length - 1; mark(); drawList(); drawEditor();
        }, null, {cls: 'dk-radial', emoji: true});
        return;
      }
      var old = document.getElementById('b-addmenu'); if (old) { old.remove(); return; }
      var menu = el('div', {class: 'b-addmenu card', id: 'b-addmenu'}, TYPES.map(function (t) { return el('button', {class: 'btn light sm', text: t[2] + ' ' + t[1], onclick: function () { menu.remove(); state.questions.push(newQuestion(t[0])); state.selected = state.questions.length - 1; mark(); drawList(); drawEditor(); mScrollToQuestion(state.selected); }}); })
        .concat(bankAllowed() ? [el('button', {class: 'btn soft sm', text: '🏦 از بانک سؤال', onclick: function () { menu.remove(); openBank(); }})] : []));
      var r = anchor.getBoundingClientRect(); menu.style.top = r.top + 'px'; menu.style.left = (r.right + 10) + 'px';
      document.body.appendChild(menu);
      setTimeout(function () { document.addEventListener('click', function h(e) { if (!menu.contains(e.target) && e.target !== anchor) { menu.remove(); document.removeEventListener('click', h); } }); }, 0);
    }
    /* V173 — منوی دکمهٔ چاپ ریل (V97 اپ: «چاپ آزمون (دانش‌آموز)» / «چاپ با کلید (پاسخ‌نامه)») */
    function printMenu(anchor) {
      var old = document.getElementById('b-addmenu'); if (old) { old.remove(); return; }
      var menu = el('div', {class: 'b-addmenu card', id: 'b-addmenu'}, [
        el('button', {class: 'btn light sm', text: '🖨 چاپ آزمون (دانش‌آموز)', onclick: function () { menu.remove(); preview('student'); }}),
        el('button', {class: 'btn light sm', text: '✅ چاپ با کلید (پاسخ‌نامه)', onclick: function () { menu.remove(); preview('teacher'); }})
      ]);
      var r = anchor.getBoundingClientRect(); menu.style.top = r.top + 'px'; menu.style.left = (r.right + 10) + 'px';
      document.body.appendChild(menu);
      setTimeout(function () { document.addEventListener('click', function h(e) { if (!menu.contains(e.target) && e.target !== anchor) { menu.remove(); document.removeEventListener('click', h); } }); }, 0);
    }
    /* V173 — پیش‌نمایش دانش‌آموزی سؤال جاری (StudentQuestionPreviewDialog اپ): فقط نمایشی و غیرفعال */
    function studentPreview() {
      var q = state.questions[state.selected]; if (!q) return toast('ابتدا یک سؤال اضافه کنید.', 'err');
      var n = state.selected + 1;
      var bg = el('div', {class: 'modal-bg', onclick: function (e) { if (e.target === bg) bg.remove(); }});
      var card = el('div', {class: 'card b-sp-card'}); previewCss();
      card.appendChild(el('div', {class: 'b-sp-num', text: 'سؤال ' + fa(n) + ' (' + fa(S.fmtScore(q.score)) + ' نمره)'}));
      var txt = el('div', {class: 'b-sp-text', html: esc(q.text || 'متن سؤال').replace(/\n/g, '<br>')}); card.appendChild(txt);
      if (window.SiteStudent && window.SiteStudent.richHtml) window.SiteStudent.richHtml(q.text || 'متن سؤال').then(function (h) { txt.innerHTML = h; if (window.SiteStudent.fitMath) window.SiteStudent.fitMath(txt); });
      /* V188 — تصاویر سؤال شیء {uri,…} هستند (پیش‌تر [object Object] می‌شد) */
      /* V269 — صوت سؤال هم مثل صفحهٔ آزمون دانش‌آموز (student.js) در پیش‌نمایش پخش می‌شود */
      if (q.audio) card.appendChild(el('audio', {controls: 'controls', src: q.audio, style: 'width:100%;margin:8px 0'}));
      (q.images || []).forEach(function (u) { var src = u && typeof u === 'object' ? u.uri : u; if (src) card.appendChild(el('img', {src: src, alt: 'تصویر سؤال', class: 'b-sp-img'})); });
      var AB = ['الف', 'ب', 'ج', 'د', 'ه', 'و', 'ز', 'ح'];
      /* V258.1 — گزینه‌ها و موارد جورکردنی هم مثل متن سؤال با موتور رندر (فرمول/شکل = نماد، نه کد) — همان مسیر صفحهٔ آزمون دانش‌آموز */
      function rich(span, raw, prefix) { if (raw && window.SiteStudent && window.SiteStudent.richHtml) window.SiteStudent.richHtml(raw).then(function (h) { span.innerHTML = (prefix || '') + h; if (window.SiteStudent.fitMath) window.SiteStudent.fitMath(span); }); return span; }
      if (q.type === 'multiple') (q.options || []).forEach(function (o, i) { card.appendChild(el('label', {class: 'st-opt'}, [el('input', {type: 'radio', disabled: 'disabled'}), el('span', {class: 'st-optlabel', text: (AB[i] || fa(i + 1)) + ')'}), rich(el('span', {class: 'grow', text: o || ('گزینه ' + fa(i + 1))}), o), q.optionImages && q.optionImages[i] ? el('img', {src: q.optionImages[i], class: 'thumb'}) : null])); });
      else if (q.type === 'truefalse') card.appendChild(el('div', {class: 'row'}, [el('button', {class: 'btn light', text: '✓ صحیح', disabled: 'disabled'}), el('button', {class: 'btn light', text: '✗ غلط', disabled: 'disabled'})]));
      else if (q.type === 'fill' || q.type === 'numeric') card.appendChild(el('input', {type: 'text', class: 'st-input', disabled: 'disabled', placeholder: q.type === 'numeric' ? 'پاسخ عددی' : 'پاسخ جای خالی'}));
      else if (q.type === 'matching') {
        /* V259.5 — مثل صفحهٔ آزمون دانش‌آموز: ابتدا فهرست موارد ستون راست (الف، ب…) سپس هر مورد ستون چپ با چیپ‌های حرفی برای انتخاب جفت */
        card.appendChild(el('div', {class: 'st-match-right'}, (q.matchingRight || []).map(function (r, ri) { return el('div', {class: 'st-mr'}, [el('b', {text: (AB[ri] || fa(ri + 1)) + ') '}), rich(el('span', {text: r || ('مورد ' + (AB[ri] || fa(ri + 1)))}), r), q.matchingRightImages && q.matchingRightImages[ri] ? el('img', {src: q.matchingRightImages[ri], class: 'thumb'}) : null]); })));
        (q.matchingLeft || []).forEach(function (l, li) { card.appendChild(el('div', {class: 'st-ml'}, [rich(el('span', {class: 'grow', text: fa(li + 1) + '. ' + (l || 'مورد ' + fa(li + 1))}), l, '<b>' + fa(li + 1) + '.</b> '), q.matchingLeftImages && q.matchingLeftImages[li] ? el('img', {src: q.matchingLeftImages[li], class: 'thumb'}) : null, el('div', {class: 'st-chips'}, (q.matchingRight || []).map(function (_, ri) { return el('button', {class: 'chip', text: AB[ri] || fa(ri + 1), disabled: 'disabled'}); }))])); });
      } else card.appendChild(el('textarea', {class: 'st-input', rows: 5, disabled: 'disabled', placeholder: 'پاسخ تشریحی'}));
      var box = el('div', {class: 'modal b-sp-modal'}, [
        /* V259.2 — دسکتاپ: سربرگ ثابت (عنوان + ✗ قرمز هم‌ردیف)، بدنهٔ اسکرول‌شونده بدون نوار، بدون دکمهٔ «بستن» پایین */
        el('div', {class: 'row b-sp-head', style: 'margin-bottom:8px'}, [el('h2', {class: 'grow', text: 'پیش‌نمایش دانش‌آموز', style: 'margin:0'}), el('button', {class: 'x b-sp-x', text: '✕', 'aria-label': 'بستن', onclick: function () { bg.remove(); }})]),
        el('div', {class: 'b-sp-body'}, [card]),
        el('div', {class: 'row b-sp-foot', style: 'margin-top:10px;justify-content:flex-start'}, [el('button', {class: 'btn light', text: 'بستن', onclick: function () { bg.remove(); }})])
      ]);
      bg.appendChild(box); document.body.appendChild(bg);
    }
    /* V254 — آیکون‌های برداری سربرگ سؤال (هم‌خانوادهٔ ریل) */
    var QI = {
      plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14M5 12h14"/></svg>',
      up: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M5 12l7-7 7 7"/></svg>',
      down: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14M5 12l7 7 7-7"/></svg>',
      copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/></svg>',
      bank: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10l9-6 9 6"/><path d="M5 10v9M10 10v9M14 10v9M19 10v9"/><path d="M3 19h18"/><path d="M12 13v4M10 15h4"/></svg>',
      trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/></svg>'
    };
    async function addToBank(q0) {
      if (!q0) return;
      if (!(await S.confirmDlg('افزودن به بانک سؤال', 'سؤال ' + fa(state.questions.indexOf(q0) + 1) + ' در بانک سؤال شما ذخیره شود؟', 'افزودن'))) return;
      try { var enc = encodeQuestions([q0]); var comb = Object.assign({}, enc.publicQuestions[0], enc.answerKey[0]); delete comb.i; comb.examTitle = (state.title || '').trim(); /* V259 — عنوان آزمون مبدأ روی کارت بانک */ var r = await S.rpcObj('native_bank_add_v2', {p_question: comb, p_subject: (state.subject || '').trim(), p_cats: []}); if (r && r.error) throw new Error(r.error); toast('در بانک سؤال ذخیره شد.', 'ok'); } catch (e) { toast(errMsg(e), 'err'); }
    }
    function totalScore() { return state.questions.reduce(function (s, q) { return s + (Number(q.score) || 0); }, 0); }
    function drawRail() {
      var prevNums = rail.querySelector('.b-rail-nums'), prevScroll = prevNums ? prevNums.scrollTop : 0; /* V286.4 — اسکرول ریل شماره‌ها با هر بازرسم از دست نرود */
      rail.innerHTML = '';
      if (typeof refreshPickRules === 'function') refreshPickRules(); /* V275 */
      /* V259.2 — زیر هر دکمهٔ ریل نامش نوشته می‌شود (برچسب کوتاه)؛ زیر چشم، کارت «بارم» = جمع بارم آزمون */
      function rb(icon, label, on, cls, short) { var b = el('button', {class: 'b-rail-btn ' + (cls || ''), title: label, 'aria-label': label, html: icon, onclick: on}); b.appendChild(el('span', {class: 'b-rail-lbl', text: short || label})); return b; }
      var EYE = '<svg viewBox="0 0 24 24"><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
      /* V335.1 — در حالت تک‌سؤال بانک، دکمهٔ «افزودن سؤال جدید به آزمون» و شماره‌های چندسؤالی نمایش داده نمی‌شوند تا سؤال دوم به صورت خاموش حذف نشود */
      if (state.bankEdit) {
        rail.appendChild(rb('<svg viewBox="0 0 24 24"><path d="M5 12l5 5L20 7"/></svg>', 'ذخیره در بانک', save, 'ok', 'ذخیره'));
        rail.appendChild(rb(EYE, 'پیش‌نمایش دانش‌آموز', function () { studentPreview(); }, '', 'پیش‌نمایش'));
        rail.appendChild(rb('<svg viewBox="0 0 24 24"><path d="M9 14l-4-4 4-4"/><path d="M5 10h11a4 4 0 0 1 0 8h-1"/></svg>', 'بازگشت به بانک سؤال', function () { S.go('bank'); }, '', 'بازگشت'));
        return;
      }
      rail.appendChild(rb('<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>', 'افزودن سؤال', function (e) { addMenu(e.currentTarget); }, 'add', 'افزودن'));
      /* V173 — مثل FABهای ExamBuilderScreen: آنلاین = ذخیره + چشم (پیش‌نمایش دانش‌آموزی سؤال، V62.7)؛ چاپی = ذخیره + چشم (پیش‌نمایش برگه) + چاپ (منوی چاپ آزمون/چاپ با کلید) */
      rail.appendChild(rb('<svg viewBox="0 0 24 24"><path d="M5 12l5 5L20 7"/></svg>', state.bankEdit ? 'ذخیره در بانک' : 'ذخیره', save, 'ok', 'ذخیره'));
      if (state.mode === 'print') {
        rail.appendChild(rb(EYE, 'پیش‌نمایش آزمون', function () { preview(); }, '', 'پیش‌نمایش'));
        rail.appendChild(rb('<svg viewBox="0 0 24 24"><path d="M7 8V4h10v4M5 8h14a2 2 0 0 1 2 2v6h-4v4H7v-4H3v-6a2 2 0 0 1 2-2z"/></svg>', 'چاپ آزمون', function (e) { printMenu(e.currentTarget); }, '', 'چاپ'));
      } else {
        rail.appendChild(rb(EYE, 'پیش‌نمایش دانش‌آموز', function () { studentPreview(); }, '', 'پیش‌نمایش'));
      }
      rail.appendChild(el('div', {class: 'b-rail-score', title: 'جمع بارم آزمون'}, [el('b', {class: 'b-rail-score-v', text: fa(S.fmtScore(totalScore()))}), el('span', {class: 'b-rail-lbl', text: 'بارم'})]));
      rail.appendChild(el('span', {class: 'b-rail-sep'}));
      var nums = el('div', {class: 'b-rail-nums'});
      /* V257 — هر شماره در یک ردیف با دستگیرهٔ جابه‌جایی (کلیک و نگه‌داشتن ≈۲۲۰ms، سپس کشیدن بالا/پایین) */
      var GRIP = '<svg viewBox="0 0 24 24"><circle cx="9" cy="6" r="1.4"/><circle cx="15" cy="6" r="1.4"/><circle cx="9" cy="12" r="1.4"/><circle cx="15" cy="12" r="1.4"/><circle cx="9" cy="18" r="1.4"/><circle cx="15" cy="18" r="1.4"/></svg>';
      state.questions.forEach(function (q, i) {
        var grip = el('button', {class: 'b-rail-grip', type: 'button', title: 'نگه دارید و بکشید: جابه‌جایی — Ctrl+کلیک: انتخاب چند سؤال برای جابه‌جایی با هم', 'aria-label': 'جابه‌جایی سؤال ' + fa(i + 1), html: GRIP});
        var row = el('div', {class: 'b-rail-row' + (i === state.selected ? ' active' : '') + (railPicked[i] ? ' picked' : ''), 'data-k': String(i)}, [grip,
          el('button', {class: 'b-rail-num' + (i === state.selected ? ' active' : ''), title: 'سؤال ' + fa(i + 1) + ' — ' + TYPE_LABEL[q.type], text: fa(i + 1), onclick: function (ev) { if (ev && (ev.ctrlKey || ev.metaKey || ev.shiftKey)) { railPick(i, ev.shiftKey); return; } railClearPicks(); state.selected = i; drawList(); drawEditor(); }})]);
        railDrag(grip, row, nums, i);
        nums.appendChild(row);
      });
      rail.appendChild(nums);
      /* V286.4 — اسکرول خودکار: شمارهٔ سؤالِ در حال ویرایش همیشه در ریل دیده شود (فقط دسکتاپ؛ ریل فقط آنجا هست) */
      nums.scrollTop = prevScroll;
      railRevealActive(nums);
    }
    function railRevealActive(nums) {
      var act = nums.querySelector('.b-rail-row.active'); if (!act) return;
      var fix = function () {
        var nr = nums.getBoundingClientRect(), ar = act.getBoundingClientRect(); if (!nr.height) return;
        var top = ar.top - nr.top, bottom = top + ar.height;
        if (top < 0 || bottom > nr.height) nums.scrollTop += top - (nr.height - ar.height) / 2;
      };
      fix(); if (window.requestAnimationFrame) window.requestAnimationFrame(fix);
    }

    function drawList() {
      list.innerHTML = '';
      list.appendChild(el('div', {class: 'row', style: 'margin-bottom:10px'}, [el('b', {class: 'grow', text: 'سؤال‌ها (' + fa(state.questions.length) + ')'}), el('span', {class: 'muted', style: 'font-size:12px', text: 'جمع بارم: ' + fa(S.fmtScore(state.questions.reduce(function (s, q) { return s + (Number(q.score) || 0); }, 0)))})]));
      var addRow = el('div', {class: 'b-add'});
      TYPES.forEach(function (t) { addRow.appendChild(el('button', {class: 'btn light sm', title: t[1], text: t[2] + ' ' + t[1], onclick: function () { state.questions.push(newQuestion(t[0])); state.selected = state.questions.length - 1; mark(); drawList(); drawEditor(); mScrollToQuestion(state.selected); }})); });
      /* V325 — ثبت میان‌برهای همین صفحه: Ctrl+Enter سؤال تازه (فقط در آزمون چندسؤالی)، Ctrl+S ذخیره */
      SC.addq = state.bankEdit ? null : function () { state.questions.push(newQuestion('multiple')); state.selected = state.questions.length - 1; mark(); drawList(); drawEditor(); mScrollToQuestion(state.selected); };
      try { SC.save = save; } catch (e) {}
      list.appendChild(addRow);
      if (bankAllowed()) list.appendChild(el('button', {class: 'btn soft sm', style: 'width:100%;margin-top:8px', text: '🏦 از بانک سؤال', onclick: openBank}));
      if (bankAllowed()) list.appendChild(el('button', {class: 'btn soft sm', style: 'width:100%;margin-top:8px', text: '🏛 بانک مرجع', onclick: function () { if (window.RefBank) window.RefBank.open({append: true}); else toast('بانک مرجع بارگذاری نشده است.', 'err'); }}));
      if (bankAllowed() && state.primaryMode && !state.bankEdit) list.appendChild(el('button', {class: 'btn soft sm', style: 'width:100%;margin-top:8px', text: '🏫 بانک آمادهٔ ابتدایی', onclick: openPrimaryBank}));
      var ul = el('div', {class: 'b-qs'});
      state.questions.forEach(function (q, i) {
        var row = el('div', {class: 'b-q' + (i === state.selected ? ' on' : ''), onclick: function () { state.selected = i; drawList(); drawEditor(); mScrollToQuestion(i); }}, [
          el('span', {class: 'n', text: fa(i + 1)}),
          el('span', {class: 'grow t', text: (q.text || '').replace(/%%FIG:[\s\S]*?%%/g, '[شکل]').replace(/\$[^$]*\$/g, '[فرمول]').slice(0, 60) || '— بدون متن —'}),
          el('span', {class: 'chip', text: TYPE_LABEL[q.type]}),
          el('span', {class: 'chip brand', text: fa(S.fmtScore(q.score))})
        ]);
        ul.appendChild(row);
      });
      if (!state.questions.length) ul.appendChild(el('div', {class: 'empty', style: 'padding:20px', text: (document.getElementById('m-shell') ? 'با دکمهٔ + سؤال اضافه کنید.' : 'با دکمه‌های بالا سؤال اضافه کنید.')}));
      list.appendChild(ul);
      drawRail();
    }
    function drawEditor() {
      editor.innerHTML = '';
      var q = state.questions[state.selected];
      if (!q) { editor.appendChild(el('div', {class: 'empty'}, [el('div', {class: 'big', text: '✎'}), el('div', {text: 'سؤالی انتخاب نشده است. با دکمهٔ + سؤال اضافه کنید.'})])); return; }
      var i = state.selected;
      var scoreInp = el('input', {type: 'number', step: '0.25', min: '0', value: String(q.score), 'aria-label': 'بارم'});
      scoreInp.addEventListener('input', function () {
        q.score = parseFloat(en(scoreInp.value)) || 0;
        mark(); drawListSoft();
        var rs = rail.querySelector('.b-rail-score-v');
        if (rs) rs.textContent = fa(S.fmtScore(totalScore()));
      });
      var bankTypeSel = null;
      if (state.bankEdit) {
        bankTypeSel = el('select', {'aria-label': 'نوع سؤال', style: 'border:1px solid var(--line);border-radius:10px;padding:6px 10px;font-size:13px'});
        TYPES.forEach(function (t) { var op = el('option', {value: t[0], text: t[2] + ' ' + t[1]}); if (t[0] === q.type) op.selected = true; bankTypeSel.appendChild(op); });
        bankTypeSel.addEventListener('change', function () {
          var fresh = newQuestion(bankTypeSel.value);
          fresh.text = q.text; fresh.score = q.score; fresh.images = q.images || []; fresh.audio = q.audio || ''; fresh.audioBytes = q.audioBytes || 0;
          state.questions[i] = fresh; mark(); drawListSoft(); drawEditor();
        });
      }
      editor.appendChild(el('div', {class: 'row b-qhead', style: 'margin-bottom:10px;flex-wrap:wrap'}, [
        el('h3', {class: 'grow', text: state.bankEdit ? ((state.bankEdit.id ? 'ویرایش سؤال بانک — ' : 'سؤال جدید بانک — ') + TYPE_LABEL[q.type]) : ('سؤال ' + fa(i + 1) + ' — ' + TYPE_LABEL[q.type])}),
        bankTypeSel,
        el('div', {class: 'field b-qscore', title: 'بارم این سؤال'}, [el('label', {text: 'بارم'}), scoreInp]),
        state.bankEdit ? null : el('button', {class: 'icon-btn', title: 'بالا', html: QI.up, onclick: function () { if (i > 0) { swap(i, i - 1); } }}),
        state.bankEdit ? null : el('button', {class: 'icon-btn', title: 'پایین', html: QI.down, onclick: function () { if (i < state.questions.length - 1) swap(i, i + 1); }}),
        state.bankEdit ? null : el('button', {class: 'icon-btn', title: 'کپی', html: QI.copy, onclick: function () { var cp = JSON.parse(JSON.stringify(q)); cp.id = uuid(); state.questions.splice(i + 1, 0, cp); state.selected = i + 1; mark(); drawList(); drawEditor(); }}),
        state.bankEdit ? null : el('button', {class: 'icon-btn', title: 'افزودن به بانک سؤال', html: QI.bank, onclick: function () { addToBank(q); }}),
        state.bankEdit ? null : el('button', {class: 'icon-btn danger', title: 'حذف', html: QI.trash, onclick: async function () { if (!(await S.confirmDlg('حذف سؤال', 'سؤال ' + fa(i + 1) + ' حذف شود؟', 'حذف', true))) return; state.questions.splice(i, 1); state.selected = Math.max(0, Math.min(i, state.questions.length - 1)); mark(); drawList(); drawEditor(); }})
      ]));
      /* متن سؤال + ابزار درج */
      var ta = el('textarea', {rows: 4, style: 'width:100%;border:1px solid var(--line);border-radius:10px;padding:10px;font-size:15px', placeholder: 'متن سؤال را بنویسید؛'});
      ta.value = q.text;
      ta.addEventListener('input', function () { q.text = ta.value; mark(); drawListSoft(); });
      var tools = el('div', {class: 'b-tools'}, [
        el('button', {class: 'tool-btn is-fx', title: 'فرمول', 'aria-label': 'فرمول', html: toolSvg('fx'), onclick: function () { var s = ta.selectionStart, e = ta.selectionEnd; S.openFormulaEditor(ta.value, s, e).then(function (t) { if (t != null && t !== ta.value) { ta.value = t; ta.dispatchEvent(new Event('input')); } }); }}),
        el('button', {class: 'tool-btn is-fig', title: 'شکل هندسی', 'aria-label': 'شکل هندسی', html: toolSvg('fig'), onclick: function () { insertFigure('geo', ta, q); }}),
        el('button', {class: 'tool-btn is-gra', title: 'نمودار', 'aria-label': 'نمودار', html: toolSvg('graph'), onclick: function () { insertFigure('graph', ta, q); }}),
        /* V206 — آیکن محور کنار نمودار (مثل اپ، V136): ویرایشگر نمودار در حالت «درج محور» با ۶ محور پایه */
        el('button', {class: 'tool-btn is-axis', title: 'محور', 'aria-label': 'محور', html: toolSvg('axis'), onclick: function () { insertFigure('axis', ta, q); }}),
        /* V310 — آیکن جدا «ابزار ریاضی» (جدا از محور)؛ V320 — پنجره دو مرحله‌ای: اول دسته، بعد ابزار */
        el('button', {class: 'tool-btn is-math', title: 'ابزار ریاضی (دبستان تا دانشگاه)', 'aria-label': 'ابزار ریاضی (دبستان تا دانشگاه)', html: toolSvg('math'), onclick: function (e) { mathMenu(e.currentTarget, ta, q); }}),
        el('button', {class: 'tool-btn is-tab', title: 'جدول', 'aria-label': 'جدول', html: toolSvg('table'), onclick: function () { insertFigure('table', ta, q); }}),
        el('button', {class: 'tool-btn is-pt', title: 'جدول تناوبی', 'aria-label': 'جدول تناوبی', html: toolSvg('periodic'), onclick: function () { insertFigure('periodic', ta, q); }}),
        el('button', {class: 'tool-btn is-ana', title: 'اطلس تصویری: آناتومی، فیزیک، شیمی، تصویر خودم با فلش‌گذاری', 'aria-label': 'اطلس تصویری', html: toolSvg('gallery'), onclick: function (e) { atlasMenu(e.currentTarget, ta, q); }}),
        /* V159 — استودیوی ویرایش و تصویر (ExamImageStudioDialog)؛ dataURL برمی‌گرداند؛ در مسیر آنلاین هنگام ذخیره آپلود می‌شود */
        el('button', {class: 'tool-btn is-img', title: 'استودیوی ویرایش و تصویر', 'aria-label': 'استودیوی ویرایش و تصویر', html: toolSvg('img'), onclick: function () {
          var addImg = function (u) { return {uri: u, xMm: 20, yMm: 30, widthMm: 55}; };
          window.SiteStudio.open({existing: q.images,
            onInsert: function (u) { q.images.push(addImg(u)); mark(); drawEditor(); toast('تصویر افزوده شد.', 'ok'); },
            onReplace: function (k, u) { if (q.images[k]) q.images[k].uri = u; mark(); drawEditor(); toast('تصویر جایگزین شد.', 'ok'); },
            onDelete: function (k) { q.images.splice(k, 1); mark(); drawEditor(); },
            onSplitToSame: function (urls) { urls.forEach(function (u) { q.images.push(addImg(u)); }); mark(); drawEditor(); toast(fa(urls.length) + ' تصویر افزوده شد.', 'ok'); },
            onSplitToQuestions: function (urls) { urls.forEach(function (u, j) { if (j === 0) { q.images.push(addImg(u)); return; } var nq = newQuestion(q.type); nq.images.push(addImg(u)); state.questions.splice(i + j, 0, nq); }); mark(); drawList(); drawEditor(); toast(fa(urls.length) + ' سؤال ساخته شد.', 'ok'); }});
        }}),
        /* V206 — تختهٔ سفید معلم (مثل اپ: Icons.Outlined.Draw در QuestionMediaEditor → StudentWhiteboardDialog با teacherMode)؛ صفحه‌ها به تصاویر سؤال اضافه می‌شوند */
        el('button', {class: 'tool-btn is-board', title: 'تختهٔ سفید: کشیدن شکل برای سؤال', 'aria-label': 'تختهٔ سفید', html: toolSvg('board'), onclick: function () {
          if (!window.SiteStudent || !window.SiteStudent.openWhiteboard) return toast('تخته در دسترس نیست.', 'err');
          window.SiteStudent.openWhiteboard(q, function (pages, photos) {
            pages.forEach(function (u) { q.images.push({uri: u, xMm: 20, yMm: 30, widthMm: 55}); });
            /* V335.60 — عکس‌های داخل تخته، طبق تعرفهٔ موجود هر کدام یک تصویر سؤال (۱٬۰۰۰ تومان هنگام ذخیره). */
            var extra = (photos || []).filter(function (u) { return !!u && q.images.length < 10; });
            extra = extra.slice(0, Math.max(0, 10 - q.images.length));
            extra.forEach(function (u) { q.images.push({uri: u, xMm: 20, yMm: 30, widthMm: 55}); });
            mark(); drawEditor();
            toast(fa(pages.length) + ' تصویر تخته' + (extra.length ? ' و ' + fa(extra.length) + ' عکس گالری' : '') + ' به سؤال افزوده شد.', 'ok');
          }, {title: 'تختهٔ سفید — سؤال ' + fa(i + 1), doneLabel: 'افزودن تصویر تخته به سؤال', prev: [], billSources: true});
        }}),
        /* V348 — ابزار کدنویسی: انتخاب زبان، سپس محیط نوشتن کد؛ بلوک کد در متن سؤال درج می‌شود */
        el('button', {class: 'tool-btn is-code', title: 'کد برنامه‌نویسی (انتخاب زبان)', 'aria-label': 'کد برنامه‌نویسی', html: toolSvg('code'), onclick: function () {
          insertCode(ta, {title: 'کد در متن سؤال', doneLabel: 'افزودن کد به سؤال', toast: 'بلوک کد به سؤال افزوده شد.'});
        }}),
        el('button', {class: 'tool-btn is-mic', title: 'گفتار به متن', 'aria-label': 'گفتار به متن', html: toolSvg('mic'), onclick: function () { dictate(ta, q); }}),
        /* V334.3 — مثل اپ اندروید (V135): صوت سؤال فقط در آزمون آنلاین نمایش داده می‌شود (کاغذ صدا ندارد) */
        state.mode !== 'print' && window.SiteExtras ? el('button', {class: 'tool-btn' + (q.audio ? ' on' : ''), title: q.audio ? 'صوت سؤال (دارد)' : 'صوت سؤال', 'aria-label': 'صوت سؤال', html: toolSvg('audio'), onclick: function () { window.SiteExtras.audioDlg(q, state.examId || (state.examId = uuid()), false, function () { mark(); drawEditor(); }); }}) : null
      ]);
      var tt = tokenTextarea(ta);
      editor.appendChild(el('div', {class: 'field'}, [el('label', {text: 'متن سؤال'}), tt.wrap, tools, tt.live]));
      /* V166 — تغییر نوع سؤال با تراشه‌ها (مثل QuestionTypeChips اپ)؛ V211: در دسکتاپ نمایش داده نمی‌شود */
      editor.appendChild(el('div', {class: 'b-types'}, TYPES.map(function (t) { return el('button', {class: 'chip' + (q.type === t[0] ? ' on' : ''), text: t[1], onclick: function () { if (q.type === t[0]) return; changeType(q, t[0]); mark(); drawList(); drawEditor(); }}); })));
      if (q.images.length) {
        var ig = el('div', {class: 'b-imgs'});
        q.images.forEach(function (m, k) { ig.appendChild(el('div', {class: 'b-img'}, [el('img', {src: m.uri}), el('button', {class: 'x', text: '✕', onclick: function () { q.images.splice(k, 1); mark(); drawEditor(); }})])); });
        editor.appendChild(ig);
      }
      /* V334.1 — بخش اختصاصی هر نوع سؤال بلافاصله زیر نوار ابزارها (گزینه‌ها، ستون جورکردنی، درست/نادرست، پاسخ کوتاه/عددی و ...) */
      editor.appendChild(typeSection(q));
      /* V259.1 — دسکتاپ: هر گروه تنظیمات در یک «بخش» مرتب (عنوان + شبکهٔ هم‌ارتفاع)؛ گوشی بدون تغییر ظاهری */
      function sec(title, children, cls) { return el('div', {class: 'b-sec' + (cls ? ' ' + cls : '')}, [title ? el('h4', {class: 'b-sec-t', text: title, style: 'margin-top:14px'}) : null].concat(children)); }
      /* V360.3 — «بخش پاسخ»: متن و تصویر پاسخ بانک مرجع فقط اینجا نمایش داده میشوند. */
      if ((q.answerExplanation && q.answerExplanation.length) || (q.answerImages || []).length) {
        var ansKids = [];
        var ansTa = el('textarea', {rows: 2, style: 'width:100%', placeholder: 'توضیح پاسخ / راهنمای معلم'});
        ansTa.value = q.answerExplanation || '';
        var ansTokenEditor = tokenTextarea(ansTa, {small: true});
        ansTa.addEventListener('input', function () { q.answerExplanation = ansTa.value; mark(); });
        ansKids.push(ansTokenEditor.wrap);
        ansKids.push(ansTokenEditor.live);
        (q.answerImages || []).slice(0, 8).forEach(function (u, k) {
          ansKids.push(el('div', {class: 'row', style: 'gap:6px;align-items:center;margin-top:6px;flex-wrap:wrap'}, [
            el('img', {src: u, alt: 'تصویر پاسخ', loading: 'lazy', style: 'max-width:100%;max-height:200px;border-radius:8px'}),
            el('button', {class: 'btn light sm', text: '✕ حذف تصویر پاسخ', onclick: function () { q.answerImages.splice(k, 1); mark(); drawEditor(); }})
          ]));
        });
        editor.appendChild(sec('پاسخ / پاسخنامه — توضیح پاسخ / راهنمای معلم', ansKids));
      }
      /* V334.3 — تفکیک کامل آزمون چاپی و آنلاین: «قالب متن سؤال» و «فضای پاسخ در برگهٔ چاپی» منحصراً مخصوص بخش چاپی هستند */
      if (state.mode === 'print') {
        var fmt = el('div', {class: 'grid3'}, [
          sel('تراز متن', q.textAlign, [['right', 'راست'], ['center', 'وسط'], ['left', 'چپ'], ['justify', 'دوطرفه']], function (v) { q.textAlign = v; mark(); }),
          sel('فونت', q.fontFamily, [['default', 'پیش‌فرض'], ['Vazirmatn', 'وزیرمتن'], ['Shabnam', 'شبنم'], ['Sahel', 'ساحل'], ['BNazanin', 'ب نازنین'], ['Tahoma', 'تاهوما']], function (v) { q.fontFamily = v; mark(); }),
          inp('اندازهٔ فونت', String(q.fontSizeSp), function (v) { q.fontSizeSp = Math.max(8, Math.min(40, parseFloat(en(v)) || 16)); mark(); }, 'number')
        ]);
        editor.appendChild(sec(document.body.classList.contains('dk') ? 'قالب متن سؤال' : '', [fmt, el('div', {class: 'row b-sec-chips', style: 'margin:-6px 0 12px'}, [chk('ضخیم', q.bold, function (v) { q.bold = v; mark(); }), chk('مورب', q.italic, function (v) { q.italic = v; mark(); })])], 'b-sec-fmt'));
        if (q.type === 'essay' || q.type === 'fill' || q.type === 'numeric') {
          editor.appendChild(sec('فضای پاسخ در برگهٔ چاپی', [el('div', {class: 'grid3'}, [
            inp('تعداد خط', String(q.answerLines), function (v) { q.answerLines = Math.max(0, Math.min(12, parseInt(en(v), 10) || 0)); mark(); }, 'number'),
            sel('نوع خط', q.answerLineStyle, [['lined', 'خط‌دار'], ['blank', 'ساده'], ['grid', 'شطرنجی']], function (v) { q.answerLineStyle = v; mark(); }),
            inp('فاصلهٔ خط (cm)', String(q.answerLineSpacingCm), function (v) { q.answerLineSpacingCm = Math.max(0.5, Math.min(2, parseFloat(en(v)) || 1)); mark(); }, 'number')
          ])]));
        }
        /* V208 — چیدمان گزینه‌های چندگزینه‌ای در برگهٔ چاپی (پیش‌فرض آزمون در «تنظیمات صفحه»ی پیش‌نمایش) */
        if (q.type === 'multiple') {
          editor.appendChild(sec('چیدمان گزینه‌ها در برگهٔ چاپی', [el('div', {class: 'grid3'}, [
            sel('چیدمان', q.optionsLayout || '', [['', 'پیش‌فرض آزمون'], ['1row', 'همه در یک ردیف'], ['2rows', 'دو ردیف'], ['4rows', 'هر گزینه یک ردیف']], function (v) { q.optionsLayout = v; mark(); })
          ])]));
        }
      }
      /* پاسخ تصویری (آنلاین) */
      if (state.mode === 'online' && (q.type === 'essay' || q.type === 'numeric' || q.type === 'fill')) {
        editor.appendChild(sec('پاسخ تصویری / تختهٔ دانش‌آموز', [el('div', {class: 'grid3'}, [
          sel('ارسال تصویر پاسخ', q.answerImageMode, [['no', 'غیرفعال'], ['optional', 'اختیاری'], ['required', 'اجباری']], function (v) { q.answerImageMode = v; mark(); drawEditor(); }),
          q.answerImageMode !== 'no' ? inp('حداکثر تصویر', String(q.maxAnswerImages || 1), function (v) { q.maxAnswerImages = Math.max(1, Math.min(10, parseInt(en(v), 10) || 1)); mark(); }, 'number') : el('div'),
          el('div', {class: 'field b-sec-chkfield'}, [el('label', {text: document.body.classList.contains('dk') ? 'رسم نمودار/تخته' : ' '}), chk('اجازهٔ رسم نمودار/تخته', q.allowAnswerGraph, function (v) { q.allowAnswerGraph = v; mark(); })])
        ])]));
      }
      function drawListSoft() { var rows = list.querySelectorAll('.b-q'); var r = rows[state.selected]; if (r) { r.querySelector('.t').textContent = (q.text || '').replace(/%%FIG:[\s\S]*?%%/g, '[شکل]').replace(/\$[^$]*\$/g, '[فرمول]').slice(0, 60) || '— بدون متن —'; r.querySelector('.chip.brand').textContent = fa(S.fmtScore(q.score)); } }
    }
    /* V166 — تغییر نوع بدون از دست رفتن متن/بارم/تصاویر؛ فیلدهای نوع مثل newQuestion */
    function changeType(q, t) {
      var fresh = newQuestion(t);
      q.type = t; q.options = fresh.options; q.optionImages = fresh.optionImages; q.correctIndex = null; q.expectedText = fresh.expectedText; q.expectedNumber = ''; q.matchingPairs = {};
      if (t === 'matching' && (!q.matchingLeft || q.matchingLeft.length < 2)) { q.matchingLeft = ['', '']; q.matchingRight = ['', '']; }
      if (t === 'essay' && !(q.answerLines > 2)) q.answerLines = 5;
    }
    /* V257.1 — جابه‌جایی گروهی و روان در ریل:
       • کلیک کوتاه روی دستگیره = انتخاب/لغو انتخاب سؤال برای گروه (Shift = بازهٔ پیوسته)؛
       • نگه‌داشتن (۱۸۰ms) و کشیدن = جابه‌جایی؛ اگر ردیفِ گرفته‌شده عضو گروه باشد، همهٔ انتخاب‌شده‌ها با هم (با همان ترتیب) منتقل می‌شوند؛
       • یک «شبح» شناور دنبال نشانگر می‌رود و ردیف‌های دیگر با انیمیشن FLIP جابه‌جا می‌شوند. */
    var railPicked = {};
    var railLastPick = null;
    function railPick(index, range) {
      if (range && railLastPick != null) { var lo = Math.min(railLastPick, index), hi = Math.max(railLastPick, index); for (var k = lo; k <= hi; k++) railPicked[k] = true; }
      else if (railPicked[index]) delete railPicked[index]; else railPicked[index] = true;
      railLastPick = index; drawRail();
    }
    function railClearPicks(redraw) { if (!Object.keys(railPicked).length) return; railPicked = {}; railLastPick = null; if (redraw) drawRail(); }
    /* V258.2 — Esc یا کلیک بیرون ریل = لغو انتخاب‌های گروهی (تا هیچ سؤالی «انتخاب‌شده» نماند) */
    window.__railClearPicks = railClearPicks; /* سازندهٔ جاری؛ شنونده‌ها فقط یک بار ثبت می‌شوند (درس V181: نشت شنونده) */
    if (!window.__railPickListeners) {
      window.__railPickListeners = true;
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !document.body.classList.contains('rail-dragging') && window.__railClearPicks) window.__railClearPicks(true); });
      document.addEventListener('pointerdown', function (e) { if (window.__railClearPicks && !(e.target.closest && e.target.closest('.b-rail'))) window.__railClearPicks(true); }, true);
    }
    function railDrag(grip, row, nums, index) {
      if (railPicked[index]) { row.classList.add('picked'); grip.title = 'انتخاب‌شده برای جابه‌جایی گروهی — Ctrl+کلیک: لغو؛ Esc: لغو همه؛ نگه‌دارید و بکشید: جابه‌جایی گروه'; }
      grip.addEventListener('pointerdown', function (ev) {
        if (ev.button != null && ev.button !== 0) return;
        ev.preventDefault();
        var moved = false, sx = ev.clientX, sy = ev.clientY, started = false;
        var timer = setTimeout(function () { timer = null; start(ev); }, 180);
        function pre(e) { if (!started && (Math.abs(e.clientX - sx) > 4 || Math.abs(e.clientY - sy) > 4)) { if (timer) { clearTimeout(timer); timer = null; } start(e); } }
        function cancel() {
          grip.removeEventListener('pointermove', pre); grip.removeEventListener('pointerup', cancel); grip.removeEventListener('pointercancel', cancel);
          if (timer) { clearTimeout(timer); timer = null; if (!started) togglePick(ev); }
        }
        grip.addEventListener('pointermove', pre); grip.addEventListener('pointerup', cancel); grip.addEventListener('pointercancel', cancel);
        function togglePick(e) {
          /* V258.2 — کلیک ساده روی دستگیره = فقط انتخاب همان سؤال برای ویرایش (و پاک‌شدن انتخاب‌های گروهی)؛
             Ctrl/⌘+کلیک = افزودن/حذف از گروه؛ Shift+کلیک = بازه. پیش‌تر کلیک ساده سؤال را «انتخاب‌شده» می‌کرد و همان‌طور می‌ماند. */
          if (e && (e.ctrlKey || e.metaKey || e.shiftKey)) { railPick(index, e.shiftKey); return; }
          railClearPicks(); state.selected = index; drawList(); drawEditor();
        }
        function start(e0) {
          started = true;
          grip.removeEventListener('pointermove', pre); grip.removeEventListener('pointerup', cancel); grip.removeEventListener('pointercancel', cancel);
          /* V257.2 — رویدادها روی window شنیده می‌شوند تا خروج نشانگر از ریل (یا شکست pointer capture) کشیدن را خراب نکند */
          try { grip.setPointerCapture(e0.pointerId); } catch (x) {}
          var group = railPicked[index] ? Object.keys(railPicked).map(Number).filter(function (k) { return k < state.questions.length; }).sort(function (a, b) { return a - b; }) : [index];
          var rowsAll = Array.prototype.slice.call(nums.children);
          var hidden = group.filter(function (k) { return k !== index; }).map(function (k) { return rowsAll[k]; });
          /* شبح: پشته‌ای از شماره‌های گروه که دنبال نشانگر می‌رود */
          var ghost = el('div', {class: 'b-rail-ghost'}, group.slice(0, 5).map(function (k, j) { return el('span', {class: 'b-rail-ghost-n', style: 'transform:translate(' + (j * 3) + 'px,' + (j * 3) + 'px)', text: fa(k + 1)}); }).concat(group.length > 1 ? [el('span', {class: 'b-rail-ghost-badge', text: fa(group.length)})] : []));
          document.body.appendChild(ghost);
          var r0 = row.getBoundingClientRect(), offX = e0.clientX - r0.left, offY = e0.clientY - r0.top;
          function placeGhost(e) { ghost.style.transform = 'translate(' + Math.round(e.clientX - offX) + 'px,' + Math.round(e.clientY - offY) + 'px)'; }
          placeGhost(e0);
          row.classList.add('dragging'); nums.classList.add('reordering'); document.body.classList.add('rail-dragging');
          hidden.forEach(function (h) { h.classList.add('drag-hidden'); });
          function visibleRows() { return Array.prototype.slice.call(nums.children).filter(function (r) { return !r.classList.contains('drag-hidden'); }); }
          /* جای ردیف‌ها از offsetTop (چیدمان واقعی، مستقل از transform انیمیشن) خوانده می‌شود تا هنگام انیمیشن لرزش/جابه‌جایی اشتباه پیش نیاید */
          function flip(doMove) {
            var list = visibleRows(), before = {}; list.forEach(function (r) { before[r.dataset.k] = r.offsetTop; });
            doMove();
            visibleRows().forEach(function (r) { if (r === row) return; var dy = (before[r.dataset.k] || 0) - r.offsetTop; if (!dy) return; r.style.transition = 'none'; r.style.transform = 'translateY(' + dy + 'px)'; r.getBoundingClientRect(); r.style.transition = 'transform .16s ease'; r.style.transform = ''; });
          }
          var raf = null, last = e0, done = false;
          function onMove(e) {
            if (done) return;
            last = e; placeGhost(e);
            if (raf) return;
            raf = requestAnimationFrame(function () {
              raf = null; if (done) return;
              var nr = nums.getBoundingClientRect();
              var py = last.clientY - nr.top - nums.clientTop + nums.scrollTop; /* مختصات چیدمان درون ریل */
              var list = visibleRows(), cur = list.indexOf(row), target = cur;
              for (var j = 0; j < list.length; j++) { var mid = list[j].offsetTop + list[j].offsetHeight / 2; if (j < cur && py < mid) { target = j; break; } if (j > cur && py > mid) target = j; }
              if (target !== cur) flip(function () { if (target > cur) nums.insertBefore(row, list[target].nextSibling); else nums.insertBefore(row, list[target]); });
              if (last.clientY < nr.top + 30) nums.scrollTop -= 10; else if (last.clientY > nr.bottom - 30) nums.scrollTop += 10;
            });
          }
          function onKey(e) { if (e.key === 'Escape') finish(true); }
          function finish(abort) {
            if (done) return; done = true;
            window.removeEventListener('pointermove', onMove, true); window.removeEventListener('pointerup', finish, true); window.removeEventListener('pointercancel', finish, true);
            window.removeEventListener('blur', finish); document.removeEventListener('keydown', onKey, true);
            try { grip.releasePointerCapture(e0.pointerId); } catch (x) {}
            if (raf) { cancelAnimationFrame(raf); raf = null; }
            ghost.remove(); document.body.classList.remove('rail-dragging');
            /* ترتیب تازه: ردیف‌های غیرگروهی به ترتیب DOM؛ گروه (با ترتیب اصلی) در جای ردیفِ کشیده‌شده */
            var order = [];
            Array.prototype.slice.call(nums.children).forEach(function (r) { var k = Number(r.dataset.k); if (r === row) order = order.concat(group); else if (group.indexOf(k) < 0) order.push(k); });
            var changed = abort === true ? false : order.some(function (k, i) { return k !== i; });
            if (changed) { var qs = order.map(function (k) { return state.questions[k]; }); state.questions = qs; state.selected = order.indexOf(state.selected) >= 0 ? order.indexOf(state.selected) : 0; mark(); }
            railPicked = {}; railLastPick = null;
            drawList(); drawEditor();
          }
          window.addEventListener('pointermove', onMove, true); window.addEventListener('pointerup', finish, true); window.addEventListener('pointercancel', finish, true);
          window.addEventListener('blur', finish); document.addEventListener('keydown', onKey, true);
        }
      });
    }
    function swap(a, b) { var t = state.questions[a]; state.questions[a] = state.questions[b]; state.questions[b] = t; state.selected = b; mark(); drawList(); drawEditor(); }
    /* V305 — ابتدایی: چیپ نوع ویژهٔ سؤال */
    /* V309 — پاسخ صوتی: سقف مدت ضبط (ثانیه) برای این سؤال */
    function voiceSecondsEditor(q, redraw) {
      var box = el('div', {class: 'field', style: 'margin-top:8px'});
      box.appendChild(el('div', {class: 'muted', style: 'font-size:13px', text: 'سقف ضبط پاسخ صوتی'}));
      var row = el('div', {class: 'row', style: 'gap:6px;flex-wrap:wrap;margin:6px 0'});
      [30, 60, 90, 120, 180].forEach(function (sec) {
        row.appendChild(el('button', {class: 'btn sm ' + ((Number(q.voiceMaxSeconds) || 60) === sec ? '' : 'light'), text: fa(sec) + ' ثانیه', onclick: function () { q.voiceMaxSeconds = sec; mark(); redraw(); }}));
      });
      box.appendChild(row);
      return box;
    }
    /* V308 / ۱۴ — برچسب پایه و درس سؤال؛ فیلتر بانک حالت ابتدایی از همین برچسب‌ها استفاده می‌کند */
    function primaryTagEditor(q, redraw) {
      var box = el('div', {class: 'field', style: 'margin-top:8px'});
      box.appendChild(el('div', {class: 'muted', style: 'font-size:13px', text: 'برچسب ابتدایی (برای فیلتر بانک سوال)'}));
      var g = el('div', {class: 'row', style: 'gap:6px;flex-wrap:wrap;margin:6px 0'});
      g.appendChild(el('button', {class: 'btn sm ' + (!q.grade ? '' : 'light'), text: 'بدون پایه', onclick: function () { q.grade = 0; mark(); redraw(); }}));
      for (var gi = 1; gi <= 12; gi++) (function (n) { g.appendChild(el('button', {class: 'btn sm ' + (q.grade === n ? '' : 'light'), text: 'پایهٔ ' + fa(n), onclick: function () { q.grade = n; if (q.subject && priSubjectsFor(n).indexOf(q.subject) < 0) q.subject = ''; mark(); redraw(); }})); })(gi);
      var sj = el('div', {class: 'row', style: 'gap:6px;flex-wrap:wrap'});
      sj.appendChild(el('button', {class: 'btn sm ' + (!q.subject ? '' : 'light'), text: 'بدون درس', onclick: function () { q.subject = ''; mark(); redraw(); }}));
      priSubjectsFor(q.grade).forEach(function (sb) { sj.appendChild(el('button', {class: 'btn sm ' + (q.subject === sb ? '' : 'light'), text: sb, onclick: function () { q.subject = sb; mark(); redraw(); }})); });
      box.appendChild(g); box.appendChild(sj);
      return box;
    }
    function primaryModeChooser(q, redraw) {
      var choices = q.type === 'fill' ? [['', 'جای خالی معمولی'], ['order', 'مرتب‌سازی با کشیدن'], ['dictation', 'املا (گوش بده و بنویس)'], ['syllable', 'بخش‌کردن و صداکشی'], ['bucket', 'دسته‌بندی در سبد']] : q.type === 'essay' ? [['', 'پاسخ متنی'], ['draw', 'پاسخ با نقاشی (تخته بزرگ)'], ['voice', 'پاسخ صوتی (ضبط)']] : [['', 'گزینه‌ای معمولی'], ['hotspot', 'انتخاب روی تصویر']];
      return el('div', {class: 'row', style: 'gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:8px'}, [el('b', {text: 'نوع ابتدایی:'})].concat(choices.map(function (c) {
        return el('button', {type: 'button', class: 'btn sm ' + (q.mode === c[0] ? '' : 'light'), text: c[1], onclick: function () {
          q.mode = c[0];
          if (c[0] === 'order' && q.orderItems.length < 2) q.orderItems = ['', '', ''];
          if (c[0] === 'hotspot' && q.hotspots.length !== q.options.length) q.hotspots = q.options.map(function () { return {x: 0, y: 0, w: 0, h: 0}; });
          mark(); redraw();
        }});
      })));
    }
    /* V305 — مرتب‌سازی: موارد به ترتیب درست نوشته می‌شوند؛ در آزمون به‌هم‌ریخته نشان داده می‌شوند */
    function orderEditor(q, redraw) {
      var box = el('div', {class: 'b-order'});
      box.appendChild(el('div', {class: 'muted', style: 'font-size:12px;margin-bottom:6px', text: 'موارد را به ترتیب درست بنویسید (ویرگول مجاز نیست). در آزمون، ترتیب به‌هم‌ریخته نمایش داده می‌شود.'}));
      q.orderItems.forEach(function (item, i) {
        var inpt = el('input', {type: 'text', value: item, placeholder: 'مورد ' + fa(i + 1)});
        inpt.addEventListener('input', function () { q.orderItems[i] = inpt.value.replace(/[,،]/g, ' '); inpt.value = q.orderItems[i]; mark(); });
        var rm = el('button', {type: 'button', class: 'btn light sm', text: '✕', onclick: function () { q.orderItems.splice(i, 1); mark(); redraw(); }});
        if (q.orderItems.length <= 2) rm.disabled = true;
        box.appendChild(el('div', {class: 'row', style: 'gap:8px;align-items:center;flex-wrap:nowrap;margin-bottom:8px'}, [el('span', {text: fa(i + 1) + '.'}), el('div', {class: 'field', style: 'flex:1;min-width:0;margin:0'}, [inpt]), rm]));
      });
      var add = el('button', {type: 'button', class: 'btn light sm', text: '➕ مورد', onclick: function () { q.orderItems.push(''); mark(); redraw(); }});
      if (q.orderItems.length >= 10) add.disabled = true;
      box.appendChild(add);
      return box;
    }
    /* V305 — انتخاب روی تصویر: گزینهٔ هدف را انتخاب و روی تصویر بزنید؛ ناحیهٔ ۱۸٪ ساخته می‌شود */
    function hotspotEditor(q, redraw) {
      var img = q.images && q.images[0] && q.images[0].uri;
      if (!img) return el('div', {class: 'muted', style: 'color:#b00020;font-size:13px', text: 'برای انتخاب روی تصویر، ابتدا تصویر این سؤال را از بخش تصاویر اضافه کنید.'});
      if (!q.hotspots || q.hotspots.length !== q.options.length) q.hotspots = q.options.map(function () { return {x: 0, y: 0, w: 0, h: 0}; });
      var target = q.hsTarget || 0;
      var box = el('div', {class: 'b-hot', style: 'margin-top:10px'});
      box.appendChild(el('div', {class: 'muted', style: 'font-size:12px;margin-bottom:6px', text: '۱) گزینهٔ هدف را انتخاب کنید  ۲) روی محل درست تصویر بزنید.'}));
      box.appendChild(el('div', {class: 'row', style: 'gap:6px;flex-wrap:wrap;margin-bottom:8px'}, q.options.map(function (_, i) {
        var has = q.hotspots[i].w > 0 && q.hotspots[i].h > 0;
        return el('button', {type: 'button', class: 'btn sm ' + (target === i ? '' : 'light'), text: priLetter(i) + (has ? ' ✓' : ''), onclick: function () { q.hsTarget = i; redraw(); }});
      })));
      var wrap = el('div', {style: 'position:relative;display:inline-block;max-width:100%;cursor:crosshair;user-select:none'});
      wrap.appendChild(el('img', {src: img, alt: 'تصویر سؤال', draggable: 'false', style: 'display:block;max-width:100%;height:auto'}));
      q.hotspots.forEach(function (z, i) {
        if (!(z.w > 0 && z.h > 0)) return;
        wrap.appendChild(el('div', {style: 'position:absolute;pointer-events:none;border:' + (target === i ? '4px' : '2px') + ' solid #0a7a50;border-radius:8px;left:' + z.x + '%;top:' + z.y + '%;width:' + z.w + '%;height:' + z.h + '%;color:#fff;font-weight:800;background:rgba(0,0,0,.2)', text: priLetter(i)}));
      });
      wrap.addEventListener('click', function (e) {
        var r = wrap.getBoundingClientRect();
        if (!r.width || !r.height) return;
        var w = 18, h = 18;
        var cx = (e.clientX - r.left) / r.width * 100, cy = (e.clientY - r.top) / r.height * 100;
        var x = Math.max(0, Math.min(100 - w, cx - w / 2)), y = Math.max(0, Math.min(100 - h, cy - h / 2));
        q.hotspots[target] = {x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10, w: w, h: h};
        mark(); redraw();
      });
      box.appendChild(wrap);
      box.appendChild(el('button', {type: 'button', class: 'btn light sm', style: 'margin-top:6px', text: 'حذف ناحیهٔ گزینهٔ انتخاب‌شده', onclick: function () { q.hotspots[target] = {x: 0, y: 0, w: 0, h: 0}; mark(); redraw(); }}));
      return box;
    }

    /* V348 — پاسخ کدنویسی: در هر آزمونی در دسترس است (نه فقط حالت ابتدایی) */
    function codeModeSection(q, redraw) {
      var on = q.mode === 'code';
      /* V349 — «متنی» و «کدنویسی» هرکدام جدا روشن/خاموش می‌شوند؛ می‌توان هر دو را با هم خواست */
      var textOn = !on || !!q.codeWithText;
      function setForms(wantText, wantCode) {
        if (!wantText && !wantCode) return; /* دست‌کم یکی باید بماند */
        if (wantCode) { q.mode = 'code'; q.codeWithText = !!wantText; }
        else { q.mode = ''; q.codeWithText = false; }
        mark(); redraw();
      }
      var C = window.SiteCode;
      var row = el('div', {class: 'row', style: 'gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:8px'}, [
        el('b', {text: 'شکل پاسخ:'}),
        el('button', {type: 'button', class: 'btn sm ' + (textOn ? '' : 'light'), text: 'متنی',
          title: 'کادر توضیح متنی', onclick: function () { setForms(!textOn, on); }}),
        el('button', {type: 'button', class: 'btn sm ' + (on ? '' : 'light'), text: '</> کدنویسی',
          title: 'محیط کدنویسی', onclick: function () { setForms(textOn, !on); }}),
        (on && textOn) ? el('span', {class: 'cx-form-hint', text: 'هر دو: دانش‌آموز هم توضیح می‌نویسد و هم کد.'}) : null
      ]);
      if (!on) return row;
      var wrap = el('div', {class: 'card', style: 'padding:10px;margin-bottom:8px;background:var(--soft)'});
      wrap.appendChild(row);
      if (!C) { wrap.appendChild(el('p', {class: 'muted', text: 'ابزار کد در دسترس نیست.'})); return wrap; }
      var L = q.codeLang ? C.lang(q.codeLang) : null;
      wrap.appendChild(el('div', {class: 'row', style: 'gap:8px;align-items:center;flex-wrap:wrap'}, [
        el('span', {class: 'muted', style: 'font-size:13px', text: 'زبان دانش‌آموز:'}),
        el('button', {type: 'button', class: 'btn light sm', text: L ? (L.name + ' (ثابت)') : 'آزاد — دانش‌آموز خودش انتخاب می‌کند', onclick: function () {
          C.pickLanguage(function (id) { q.codeLang = id; mark(); redraw(); }, {title: 'زبان پاسخ را تعیین کنید'});
        }}),
        L ? el('button', {type: 'button', class: 'btn light sm', text: 'برداشتن تعیین زبان', onclick: function () { q.codeLang = ''; mark(); redraw(); }}) : null,
        el('span', {class: 'grow'}),
        el('button', {type: 'button', class: 'btn soft sm', text: q.codeStarter ? 'ویرایش کد آغازین' : 'کد آغازین (اختیاری)', onclick: function () {
          C.open({lang: q.codeLang || 'python', code: q.codeStarter || '', blank: !q.codeStarter, title: 'کد آغازین برای دانش‌آموز',
            doneLabel: 'ذخیرهٔ کد آغازین', onDone: function (r) { q.codeStarter = r.code; if (!q.codeLang) q.codeLang = r.lang; mark(); redraw(); }});
        }}),
        q.codeStarter ? el('button', {type: 'button', class: 'btn light sm', text: 'حذف کد آغازین', onclick: function () { q.codeStarter = ''; mark(); redraw(); }}) : null
      ]));
      wrap.appendChild(el('p', {class: 'muted', style: 'font-size:12px;margin-top:6px', text: 'دانش‌آموز در محیط کدنویسی پاسخ می‌نویسد و کد در پاسخ او ذخیره می‌شود. کد اجرا نمی‌شود؛ تصحیح مثل سؤال تشریحی دستی است.'}));
      return wrap;
    }

    function typeSection(q) {      var box = el('div', {class: 'b-type'});
      function redraw() { var n = typeSection(q); box.replaceWith(n); return n; }
      /* V305 — ابتدایی: نوع ویژهٔ سؤال (فقط وقتی حالت ابتدایی آزمون روشن است) */
      if (state.primaryMode && (q.type === 'essay' || q.type === 'fill' || q.type === 'multiple')) box.appendChild(primaryModeChooser(q, redraw));
      if (state.primaryMode && q.type === 'essay' && q.mode === 'voice') box.appendChild(voiceSecondsEditor(q, redraw)); /* V309 */
      if (q.type === 'essay') box.appendChild(codeModeSection(q, redraw)); /* V348 */
      if (state.primaryMode) box.appendChild(primaryTagEditor(q, redraw)); /* V308 / ۱۴ */
      if (state.primaryMode && q.type === 'fill' && q.mode === 'dictation') box.appendChild(el('p', {class: 'muted', style: 'font-size:13px', text: 'متن املا همان «پاسخ درست» است. اگر صدای معلم نباشد، دستگاه همین متن را می‌خواند و متن در داده‌های عمومی سؤال قرار می‌گیرد.'}));
      if (state.primaryMode && q.type === 'fill' && q.mode === 'syllable') box.appendChild(el('p', {class: 'muted', style: 'font-size:13px', text: 'بخش‌ها یا صداهای کلمه را در «پاسخ‌های قابل‌قبول» با خط تیره (-) جدا کنید؛ مثلاً: ما-در یا د-ر-خ-ت. به تعداد بخش‌ها کادر رنگی به دانش‌آموز نمایش داده می‌شود.'}));
      if (state.primaryMode && q.type === 'fill' && q.mode === 'bucket') box.appendChild(el('p', {class: 'muted', style: 'font-size:13px', text: 'سبدها را در «پاسخ‌های قابل‌قبول» با فرمت «نام سبد ۱: مورد الف، مورد ب | نام سبد ۲: مورد ج، مورد د» بنویسید تا خودکار تصحیح شود.'}));
      if (state.primaryMode && q.type === 'fill' && q.mode === 'order') { box.appendChild(orderEditor(q, redraw)); return box; }
      if (q.type === 'multiple') {
        box.appendChild(el('h4', {text: 'گزینه‌ها (پاسخ درست را علامت بزنید)'}));
        q.options.forEach(function (o, k) {
          var r = el('input', {type: 'radio', name: 'correct_' + q.id}); r.checked = q.correctIndex === k; r.addEventListener('change', function () { q.correctIndex = k; mark(); });
          /* V258 — متن گزینه در کادر تراشه‌ای: فرمول/شکل به‌صورت نماد (نه کد LaTeX)؛ textarea مخفی منبع حقیقت و نقطهٔ اتصال ابزارها */
          var t = el('textarea', {rows: 1, placeholder: 'گزینهٔ ' + fa(k + 1)}); t.value = o; t.addEventListener('input', function () { q.options[k] = t.value; mark(); });
          var tt = tokenTextarea(t, {small: true}); tt.wrap.style.flex = '1';
          var img = q.optionImages[k];
          var pickImg = function () { if (img) { q.optionImages[k] = null; mark(); redraw(); return; } window.SiteStudio.open({onInsert: function (u) { q.optionImages[k] = u; mark(); redraw(); }}); };
          box.appendChild(el('div', {class: 'b-opt'}, [r, tt.wrap,
            img ? el('img', {src: img, class: 'thumb', title: 'تصویر گزینه — برای حذف کلیک کنید', onclick: pickImg}) : null,
            /* V258 — دسکتاپ مثل اپ (OptionInsertButton): یک دکمهٔ + که منوی ابزارهای درج همان گزینه را باز می‌کند */
            /* V274 — گوشی هم مثل اپ (OptionInsertButton): همان دکمهٔ + با منوی فرمول/شکل/نمودار/محور/جدول/جدول تناوبی/گالری/تصویر (پیش‌تر فقط 🖼 و ∑ داشت) */
            el('button', {class: 'icon-btn b-opt-plus', title: 'درج در گزینهٔ ' + fa(k + 1), 'aria-label': 'درج در گزینهٔ ' + fa(k + 1), html: QI.plus, onclick: function (e) { insertMenu(e.currentTarget, t, q, {label: 'گزینهٔ ' + fa(k + 1), image: pickImg, hasImage: !!img}); }}),
            el('button', {class: 'icon-btn danger', html: '✕', title: 'حذف گزینه', onclick: function () { if (q.options.length <= 2) return toast('حداقل دو گزینه لازم است.', 'err'); q.options.splice(k, 1); q.optionImages.splice(k, 1); if (q.correctIndex === k) q.correctIndex = null; else if (q.correctIndex > k) q.correctIndex--; mark(); redraw(); }})
          ]));
        });
        box.appendChild(el('button', {class: 'btn light sm', text: '➕ گزینه', onclick: function () { if (q.options.length >= 8) return; q.options.push(''); q.optionImages.push(null); mark(); redraw(); }}));
      } else if (q.type === 'truefalse') {
        box.appendChild(el('h4', {text: 'پاسخ درست'}));
        box.appendChild(el('div', {class: 'row'}, [['true', 'صحیح'], ['false', 'غلط']].map(function (o) { var r = el('input', {type: 'radio', name: 'tf_' + q.id}); r.checked = q.expectedText === o[0]; r.addEventListener('change', function () { q.expectedText = o[0]; mark(); }); return el('label', {class: 'row', style: 'gap:6px'}, [r, o[1]]); })));
      } else if (q.type === 'fill') {
        box.appendChild(el('h4', {text: 'پاسخ‌های قابل‌قبول'}));
        var answers = String(q.expectedText || '').split('|');
        if (!answers.length) answers = [''];
        var wrap = el('div', {class: 'b-fill-answers'});
        answers.forEach(function (ans, idx) {
          var ai = el('input', {type: 'text', placeholder: 'پاسخ ' + fa(idx + 1), value: ans});
          ai.addEventListener('input', function () {
            answers[idx] = ai.value;
            q.expectedText = answers.join('|');
            mark();
          });
          var delBtn = (answers.length > 1) ? el('button', {type: 'button', class: 'icon-btn danger', html: '✕', title: 'حذف پاسخ', onclick: function () {
            answers.splice(idx, 1);
            q.expectedText = answers.join('|');
            mark();
            redraw();
          }}) : null;
          wrap.appendChild(el('div', {class: 'b-fill-row'}, [el('div', {class: 'field'}, [ai]), delBtn].filter(Boolean)));
        });
        box.appendChild(wrap);
        box.appendChild(el('div', {class: 'row', style: 'gap:8px'}, [
          el('button', {type: 'button', class: 'btn light sm', text: '➕ افزودن پاسخ دیگر', onclick: function () {
            answers.push('');
            q.expectedText = answers.join('|');
            mark();
            var n = redraw();
            var inps = n.querySelectorAll('.b-fill-answers input[type=text]');
            if (inps.length) inps[inps.length - 1].focus();
          }}),
          chk('حساس به بزرگی/کوچکی حروف', q.caseSensitive, function (v) { q.caseSensitive = v; mark(); })
        ]));
      } else if (q.type === 'numeric') {
        box.appendChild(el('div', {class: 'grid2'}, [inp('پاسخ عددی', q.expectedNumber, function (v) { q.expectedNumber = en(v); mark(); }), inp('خطای مجاز (±)', q.tolerance, function (v) { q.tolerance = en(v); mark(); })]));
      } else if (q.type === 'matching') {
        box.appendChild(el('h4', {text: 'ستون راست ← ستون چپ (پاسخ درست را از فهرست انتخاب کنید)'}));
        if (!q.matchingLeftImages) q.matchingLeftImages = [];
        if (!q.matchingRightImages) q.matchingRightImages = [];
        var n = Math.max(q.matchingLeft.length, q.matchingRight.length);
        for (var k = 0; k < n; k++) (function (k) {
          /* V258 — جورکردنی هم مثل اپ: کادر تراشه‌ای (فرمول = نماد) + دکمهٔ + در دسکتاپ */
          var l = el('textarea', {rows: 1, placeholder: 'راست ' + fa(k + 1)}); l.value = q.matchingLeft[k] || ''; l.addEventListener('input', function () { q.matchingLeft[k] = l.value; mark(); });
          var r = el('textarea', {rows: 1, placeholder: 'چپ ' + fa(k + 1)}); r.value = q.matchingRight[k] || ''; r.addEventListener('input', function () { q.matchingRight[k] = r.value; mark(); });
          var lt = tokenTextarea(l, {small: true}), rt = tokenTextarea(r, {small: true}); lt.wrap.style.flex = '1'; rt.wrap.style.flex = '1';
          var lImg = q.matchingLeftImages[k] || null;
          var pickLImg = function () {
            if (lImg) { q.matchingLeftImages[k] = null; mark(); redraw(); return; }
            window.SiteStudio.open({onInsert: function (u) { if (!q.matchingLeftImages) q.matchingLeftImages = []; q.matchingLeftImages[k] = u; mark(); redraw(); }});
          };
          var rImg = q.matchingRightImages[k] || null;
          var pickRImg = function () {
            if (rImg) { q.matchingRightImages[k] = null; mark(); redraw(); return; }
            window.SiteStudio.open({onInsert: function (u) { if (!q.matchingRightImages) q.matchingRightImages = []; q.matchingRightImages[k] = u; mark(); redraw(); }});
          };
          /* V274 — دکمهٔ + درج برای موردهای جورکردنی روی گوشی هم (مثل اپ) */
          var lp = el('button', {class: 'icon-btn b-opt-plus', title: 'درج در مورد راست ' + fa(k + 1), 'aria-label': 'درج در مورد راست ' + fa(k + 1), html: QI.plus, onclick: function (e) { insertMenu(e.currentTarget, l, q, {label: 'مورد راست ' + fa(k + 1), image: pickLImg, hasImage: !!lImg}); }});
          var rp = el('button', {class: 'icon-btn b-opt-plus', title: 'درج در مورد چپ ' + fa(k + 1), 'aria-label': 'درج در مورد چپ ' + fa(k + 1), html: QI.plus, onclick: function (e) { insertMenu(e.currentTarget, r, q, {label: 'مورد چپ ' + fa(k + 1), image: pickRImg, hasImage: !!rImg}); }});
          var s = el('select'); s.appendChild(el('option', {value: '', text: '— جفت —'}));
          q.matchingRight.forEach(function (_, j) { var o = el('option', {value: String(j), text: 'چپ ' + fa(j + 1)}); if (q.matchingPairs[k] === j) o.selected = true; s.appendChild(o); });
          s.addEventListener('change', function () { if (s.value === '') delete q.matchingPairs[k]; else q.matchingPairs[k] = Number(s.value); mark(); });
          box.appendChild(el('div', {class: 'b-opt'}, [
            lt.wrap,
            lImg ? el('img', {src: lImg, class: 'thumb', title: 'تصویر مورد راست — برای حذف کلیک کنید', onclick: pickLImg}) : null,
            lp,
            s,
            rt.wrap,
            rImg ? el('img', {src: rImg, class: 'thumb', title: 'تصویر مورد چپ — برای حذف کلیک کنید', onclick: pickRImg}) : null,
            rp,
            el('button', {class: 'icon-btn danger', html: '✕', title: 'حذف ردیف', onclick: function () {
              if (n <= 2) return;
              q.matchingLeft.splice(k, 1);
              q.matchingRight.splice(k, 1);
              if (q.matchingLeftImages) q.matchingLeftImages.splice(k, 1);
              if (q.matchingRightImages) q.matchingRightImages.splice(k, 1);
              q.matchingPairs = {};
              mark();
              redraw();
            }})
          ]));
        })(k);
        box.appendChild(el('button', {class: 'btn light sm', text: '➕ ردیف', onclick: function () {
          q.matchingLeft.push('');
          q.matchingRight.push('');
          if (!q.matchingLeftImages) q.matchingLeftImages = [];
          if (!q.matchingRightImages) q.matchingRightImages = [];
          q.matchingLeftImages.push(null);
          q.matchingRightImages.push(null);
          mark();
          redraw();
        }}));
      } else if (state.mode !== 'print') {
        /* V334.3 — توضیح تصحیح دستی مخصوص آزمون آنلاین است؛ در آزمون چاپی نمایش داده نمی‌شود */
        box.appendChild(el('p', {class: 'muted', style: 'font-size:13px', text: 'سؤال تشریحی به‌صورت دستی تصحیح می‌شود.'}));
      }
      /* V305 — ابتدایی: ویرایش ناحیه‌های انتخاب روی تصویر (بعد از گزینه‌ها) */
      if (state.primaryMode && q.type === 'multiple' && q.mode === 'hotspot') box.appendChild(hotspotEditor(q, redraw));
      if (!box.childNodes.length) box.style.display = 'none';
      return box;
    }
    /* --- مشخصات آزمون (آنلاین) --- */
    /* V166 — فرم «مشخصات آزمون» مشترک: پنجرهٔ بازشو (گوشی/تبلت) و ستون راست سازندهٔ دسکتاپ */
    function pickHint(st) {
      var t = st.questions.length, rules = pickRulesClean(st), cnt = typeCounts(st);
      var keys = Object.keys(rules);
      if (keys.length) {
        var shown = 0, parts = [];
        TYPES.forEach(function (tp) { var c = cnt[tp[0]] || 0; if (!c) return; var n = rules[tp[0]] != null ? Math.min(rules[tp[0]], c) : c; shown += n; parts.push(fa(n) + ' از ' + fa(c) + ' ' + tp[1]); });
        return 'هر دانش‌آموز ' + fa(shown) + ' سؤال از ' + fa(t) + ' می‌بیند (' + parts.join('، ') + ')؛ نمره از جمع بارم همان سؤال‌ها.';
      }
      var n = parseInt(st.pickCount, 10) || 0; return (n > 0 && n < t) ? 'هر دانش‌آموز ' + fa(n) + ' سؤال از ' + fa(t) + ' سؤال می‌بیند؛ نمره از جمع بارم همان ' + fa(n) + ' سؤال.' : 'همهٔ ' + fa(t) + ' سؤال نمایش داده می‌شود.';
    }
    function typeCounts(st) { var c = {}; st.questions.forEach(function (q) { var k = q.type === 'long' ? 'essay' : q.type; c[k] = (c[k] || 0) + 1; }); return c; }
    function pickRulesClean(st) { var out = {}, r = st.pickRules || {}; Object.keys(r).forEach(function (k) { var n = parseInt(r[k], 10); if (n > 0) out[k] = n; }); return out; }
    /* V272 — شمارش بر اساس نوع سؤال */
    function pickRulesBox(st) {
      var cnt = typeCounts(st), box = el('div', {class: 'field'}, [el('label', {text: 'انتخاب تصادفی بر اساس نوع سؤال (خالی = همهٔ آن نوع)'})]);
      var grid = el('div', {class: 'b-pick-rules', style: 'display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px'});
      var any = false, hintEl;
      function field(key, label, c) {
        if (!c) return;
        any = true;
        var v = (st.pickRules || {})[key], i = el('input', {type: 'number', min: '1', max: String(c), placeholder: 'همه', value: v != null && v !== '' ? String(v) : '', style: 'width:100%', 'aria-label': label});
        i.addEventListener('input', function () { st.pickRules = st.pickRules || {}; var n = en(i.value).replace(/[^0-9]/g, ''); if (n === '') delete st.pickRules[key]; else st.pickRules[key] = Math.max(1, Math.min(c, parseInt(n, 10))); mark(); hintEl.textContent = pickHint(st); });
        grid.appendChild(el('div', {}, [el('div', {class: 'muted', style: 'font-size:12px;margin-bottom:4px', text: label + ' (' + fa(c) + ' سؤال)'}), i]));
      }
      TYPES.forEach(function (tp) { field(tp[0], tp[1], cnt[tp[0]] || 0); });
      if (!any) return null;
      box.appendChild(grid);
      hintEl = el('div', {class: 'muted', style: 'font-size:12px;margin-top:6px', text: pickHint(st)});
      box.appendChild(hintEl);
      return box;
    }
    /* V275 — پنل «مشخصات آزمون» دسکتاپ یک بار ساخته می‌شود؛ فیلدهای «انتخاب تصادفی بر اساس نوع» باید زنده تازه شوند */
    function refreshPickRules() {
      document.querySelectorAll('.b-pr-wrap').forEach(function (w) { w.innerHTML = ''; var b = pickRulesBox(state); if (b) w.appendChild(b); });
    }
    function settingsForm(m_) {
      function redrawSettings() { var y = m_.scrollTop; m_.innerHTML = ''; settingsForm(m_); m_.scrollTop = y; }
      /* V228 — قالب‌های تنظیمات آزمون (مدت، نمرهٔ منفی، دفعات، سیاست نمره، فاصله، به‌هم‌ریختن، ثبت خودکار، پیام معلم) در همین مرورگر ذخیره می‌شوند */
      var TPL_KEY = 'examsite.examTemplates.v1', TPL_FIELDS = ['duration', 'negativeMarking', 'attemptsAllowed', 'gradePolicy', 'attemptCooldown', 'shuffleQuestions', 'shuffleOptions', 'attemptOnTimeout', 'teacherMessage'];
      function tplLoad() { try { var l = JSON.parse(localStorage.getItem(TPL_KEY) || '[]'); return Array.isArray(l) ? l : []; } catch (e) { return []; } }
      function tplSave(l) { try { localStorage.setItem(TPL_KEY, JSON.stringify(l)); } catch (e) {} }
      var tpls = tplLoad(), tsel = el('select'); tsel.appendChild(el('option', {value: '', text: tpls.length ? '— انتخاب قالب —' : 'هنوز قالبی ذخیره نکرده‌اید'}));
      tpls.forEach(function (t, i) { tsel.appendChild(el('option', {value: String(i), text: t.name})); });
      var tplRow = el('div', {class: 'b-tpl'}, [
        el('div', {class: 'field grow'}, [el('label', {text: 'قالب تنظیمات'}), tsel]),
        el('button', {class: 'btn light sm', text: 'اعمال قالب', onclick: function () {
          var t = tpls[Number(tsel.value)]; if (!t) { S.toast('ابتدا یک قالب انتخاب کنید.', 'err'); return; }
          TPL_FIELDS.forEach(function (k) { if (k in t.v) state[k] = t.v[k]; }); mark(); redrawSettings(); S.toast('قالب «' + t.name + '» اعمال شد.');
        }}),
        el('button', {class: 'btn light sm', text: 'ذخیره به‌عنوان قالب', onclick: async function () {
          var name = await S.promptDlg('ذخیرهٔ قالب تنظیمات', 'مدت، نمرهٔ منفی، دفعات مجاز، سیاست نمره، به‌هم‌ریختن و پیام معلم با این نام ذخیره می‌شوند (فقط در همین مرورگر).', 'نام قالب', state.subject || '', 'ذخیره');
          if (!name || !name.trim()) return;
          var v = {}; TPL_FIELDS.forEach(function (k) { v[k] = state[k]; });
          var list = tplLoad().filter(function (t) { return t.name !== name.trim(); }); list.unshift({name: name.trim(), v: v}); tplSave(list.slice(0, 20)); redrawSettings(); S.toast('قالب ذخیره شد.');
        }}),
        tpls.length ? el('button', {class: 'btn light sm danger', text: 'حذف قالب', onclick: async function () {
          var t = tpls[Number(tsel.value)]; if (!t) { S.toast('ابتدا یک قالب انتخاب کنید.', 'err'); return; }
          if (!(await S.confirmDlg('حذف قالب', 'قالب «' + S.esc(t.name) + '» حذف شود؟', 'حذف', true))) return;
          tplSave(tplLoad().filter(function (x) { return x.name !== t.name; })); redrawSettings();
        }}) : null
      ]);
      m_.appendChild(tplRow);
      m_.appendChild(el('div', {class: 'grid3'}, [
        inp('عنوان آزمون', state.title, function (v) { state.title = v; mark(); }),
        inp('درس', state.subject, function (v) { state.subject = v; mark(); }),
        inp('مدت (دقیقه)', state.duration, function (v) { state.duration = en(v); mark(); }, 'number')
      ]));
      m_.appendChild(el('div', {class: 'grid2'}, [
        jdt('زمان شروع (اختیاری)', function () { return state.opensAt; }, function (v) { state.opensAt = v; if (v && state.closesAt && new Date(state.closesAt) < new Date(v)) { state.closesAt = ''; toast('زمان پایان چون قبل از شروع جدید بود پاک شد.', 'err'); } mark(); redrawSettings(); }),
        jdt('زمان پایان (اختیاری)', function () { return state.closesAt; }, function (v) { state.closesAt = v; mark(); redrawSettings(); }, function () { return state.opensAt; }),
        inp('نمرهٔ منفی (۰ تا ۱)', state.negativeMarking, function (v) { state.negativeMarking = en(v); mark(); }, 'number'),
        sel('تعداد دفعات مجاز', String(state.attemptsAllowed), [['1', '۱'], ['2', '۲'], ['3', '۳'], ['4', '۴'], ['5', '۵']], function (v) { state.attemptsAllowed = Number(v); mark(); }),
        sel('نمرهٔ نهایی', state.gradePolicy, [['last', 'آخرین تلاش'], ['best', 'بهترین تلاش'], ['all', 'همهٔ تلاش‌ها']], function (v) { state.gradePolicy = v; mark(); }),
        inp('فاصلهٔ بین تلاش‌ها (دقیقه)', state.attemptCooldown, function (v) { state.attemptCooldown = en(v); mark(); }, 'number'),
        /* V255 — پیک تصادفی: هر دانش‌آموز N سؤال از کل می‌بیند؛ نمره از جمع بارم همان N سؤال. خالی/۰ = همه. */
        inp('نمایش تصادفی چند سؤال از کل؟ (خالی = همه)', state.pickCount || '', function (v) { state.pickCount = en(v).replace(/[^0-9]/g, ''); mark(); }, 'number'),
        el('div', {class: 'muted', style: 'font-size:12px', text: pickHint(state)})
      ]));
      var prw = el('div', {class: 'b-pr-wrap'}); var prb = pickRulesBox(state); if (prb) prw.appendChild(prb); m_.appendChild(prw); /* V272 — V275 */
      m_.appendChild(el('div', {class: 'row', style: 'margin-bottom:12px'}, [chk('به‌هم‌ریختن سؤال‌ها', state.shuffleQuestions, function (v) { state.shuffleQuestions = v; mark(); }), chk('به‌هم‌ریختن گزینه‌ها', state.shuffleOptions, function (v) { state.shuffleOptions = v; mark(); }), chk('ثبت خودکار با پایان زمان', state.attemptOnTimeout, function (v) { state.attemptOnTimeout = v; mark(); })]));
      /* V301 — حالت ابتدایی (اول تا ششم): با انتخاب کلاس ابتدایی خودکار روشن می‌شود؛ معلم می‌تواند تغییر دهد. */
      m_.appendChild(el('div', {class: 'row', style: 'margin-bottom:12px;flex-wrap:wrap;gap:8px'}, [chk('حالت ابتدایی (اول تا ششم)', state.primaryMode, function (v) { state.primaryMode = v; mark(); if (typeof drawList === 'function') drawList(); if (typeof drawEditor === 'function') drawEditor(); }), el('span', {class: 'muted', style: 'font-size:12px', text: 'متن درشت، گزینه‌های بزرگ و لمسی، یک سؤال در هر صفحه، زمان‌سنج کم‌رنگ و پایان دوستانه.'})]));
      if (state.primaryMode) m_.appendChild(el('div', {class: 'field'}, [el('label', {text: 'آستانهٔ سطح‌ها (٪): خیلی خوب، خوب، قابل قبول'}), (function () { var ti = el('input', {type: 'text', value: state.levelThresholds || '', placeholder: '85,70,50'}); ti.addEventListener('input', function () { state.levelThresholds = ti.value; mark(); }); return ti; })(), el('span', {class: 'muted', style: 'font-size:12px', text: 'زیر آخرین عدد: نیاز به تلاش بیشتر. خالی = ۸۵، ۷۰، ۵۰.'})])); /* V305 */
      var tm = el('textarea', {rows: 2, style: 'width:100%;border:1px solid var(--line);border-radius:10px;padding:8px'}); tm.value = state.teacherMessage; tm.addEventListener('input', function () { state.teacherMessage = tm.value; mark(); });
      m_.appendChild(el('div', {class: 'field'}, [el('label', {text: 'پیام معلم به دانش‌آموز (اختیاری)'}), tm]));
      /* مخاطبان */
      m_.appendChild(el('h3', {text: '👥 مخاطبان آزمون'}));
      var aud = el('div');
      function drawAud() {
        aud.innerHTML = '';
        /* V310 — مثل اپ (AudienceCard): فقط سه گزینه «همه / مدارس / کلاس‌ها». آزمون قدیمی با مخاطب «دانش‌آموزان» فهرست ندارد (مثل اپ) ولی ذخیره‌اش دست‌نخورده می‌ماند. */
        aud.appendChild(el('div', {class: 'tabs'}, [['all', 'همه'], ['schools', 'مدارس'], ['classes', 'کلاس‌ها']].map(function (o) { return el('button', {class: state.audienceMode === o[0] ? 'on' : '', text: o[1], onclick: function () { state.audienceMode = o[0]; mark(); drawAud(); }}); })));
        var src = state.audienceMode === 'classes' ? state.availableClasses : state.audienceMode === 'schools' ? state.availableSchools : null;
        var sel_ = state.audienceMode === 'classes' ? state.audienceClasses : state.audienceSchools;
        if (!src) return;
        if (!src.length) { aud.appendChild(el('div', {class: 'alert warn', text: 'موردی برای انتخاب وجود ندارد.'})); return; }
        var box = el('div', {class: 'b-aud'});
        src.forEach(function (o) { var c = el('input', {type: 'checkbox'}); c.checked = sel_.indexOf(o.id) >= 0; c.addEventListener('change', function () { var ix = sel_.indexOf(o.id); if (c.checked && ix < 0) { sel_.push(o.id); if (state.audienceMode === 'classes' && isPrimaryGrade(o.grade) && !state.primaryMode) { state.primaryMode = true; } } if (!c.checked && ix >= 0) sel_.splice(ix, 1); mark(); }); box.appendChild(el('label', {class: 'row', style: 'gap:6px'}, [c, o.name + (o.classNames ? ' (' + o.classNames + ')' : '') + (o.city ? ' — ' + o.city : '')])); });
        aud.appendChild(box);
      }
      drawAud(); m_.appendChild(aud);
    }
    function openSettings() {
      var bg = el('div', {class: 'modal-bg b-exam-settings-bg'});
      var m = el('div', {class: 'modal wide b-exam-settings'});
      m.appendChild(el('button', {class: 'x', text: '✕', onclick: function () { bg.remove(); syncMeta(); }}));
      m.appendChild(el('h2', {text: '⚙ مشخصات آزمون'}));
      settingsForm(m);
      m.appendChild(el('div', {class: 'row', style: 'margin-top:14px'}, [el('button', {class: 'btn', text: 'بستن', onclick: function () { bg.remove(); syncMeta(); }})]));
      bg.appendChild(m); document.body.appendChild(bg);
    }
    function syncMeta() { var meta = top.querySelector('.b-meta'); if (meta) meta.textContent = [state.title, state.subject, state.duration ? fa(state.duration) + ' دقیقه' : ''].filter(Boolean).join(' · ') || 'عنوان، درس و مدت را در «مشخصات آزمون» وارد کنید.'; }
    /* --- بانک سؤال --- */
    /* V259.3 — بانک سؤال در دسکتاپ برای آزمون چاپی هم در دسترس است (گوشی: فقط آنلاین، مثل قبل) */
    function bankAllowed() { return true; } /* V274 — بانک سؤال برای آزمون چاپی روی گوشی هم (مثل منوی شعاعی اپ: onBank در هر دو حالت) */
    /* V358 — نقشهٔ آزمون: «از کدام دسته، با کدام دشواری، چندتا».
     * انتخاب با بذر انجام می‌شود تا با «قرعهٔ تازه» بتوان گزینش دیگری
     * گرفت، ولی همان بذر همیشه همان نتیجه را بدهد. */
    function blueprintDialog(items, cats, addItems) {
      var BP = window.BankPicker;
      var bg = el('div', {class: 'modal-bg'});
      var m = el('div', {class: 'modal wide'});
      var ta = el('textarea', {rows: 6, style: 'width:100%;font-family:inherit;border:1px solid var(--line);border-radius:10px;padding:10px',
        placeholder: 'فصل ' + fa(1) + ' | آسان | ' + fa(5) + '\nفصل ' + fa(2) + ' | متوسط | ' + fa(5) + '\nهمه | دشوار | ' + fa(2)});
      var seed = Math.floor(Math.random() * 1000000) + 1;
      var out = el('div');
      var addBtn = el('button', {class: 'btn', text: 'افزودن به آزمون', disabled: true});
      var last = null;
      function run() {
        var parsed = BP.parseBlueprint(ta.value, cats);
        out.innerHTML = '';
        if (parsed.errors.length) {
          out.appendChild(el('div', {class: 'alert warn'}, parsed.errors.map(function (x) { return el('div', {text: x}); })));
        }
        if (!parsed.rules.length) { addBtn.disabled = true; addBtn.textContent = 'افزودن به آزمون'; last = null; return; }
        var res = BP.pick(items, cats, parsed.rules, seed);
        last = res;
        out.appendChild(el('p', {class: 'muted', text: BP.summary(res)}));
        out.appendChild(el('table', {class: 'tbl'}, [
          el('thead', {}, [el('tr', {}, ['دسته', 'سطح', 'خواسته', 'یافت‌شده'].map(function (h) { return el('th', {text: h}); }))]),
          el('tbody', {}, res.perRule.map(function (r) {
            return el('tr', {}, [el('td', {text: r.category}),
              el('td', {text: r.difficulty < 0 ? 'هر' : BP.DIFFICULTY_LABELS[r.difficulty]}),
              el('td', {text: fa(r.wanted)}),
              el('td', {}, [el('span', {class: 'chip ' + (r.shortage ? 'warn' : 'ok'), text: fa(r.got) + (r.shortage ? ' (' + fa(r.shortage) + ' کمبود)' : '')})])]);
          }))
        ]));
        addBtn.disabled = !res.picked.length;
        addBtn.textContent = res.picked.length ? 'افزودن ' + fa(res.picked.length) + ' سؤال به آزمون' : 'افزودن به آزمون';
      }
      ta.addEventListener('input', run);
      addBtn.addEventListener('click', function () { if (last && last.picked.length) { addItems(last.picked.slice()); bg.remove(); } });
      m.appendChild(el('button', {class: 'x', text: '✕', onclick: function () { bg.remove(); }}));
      m.appendChild(el('h2', {text: '🎯 انتخاب خودکار از بانک'}));
      m.appendChild(el('p', {class: 'muted', text: 'هر خط: «دسته | دشواری | تعداد». برای همهٔ دسته‌ها بنویسید «همه» و برای هر سطحی «هر». رقم فارسی هم پذیرفته می‌شود.'}));
      m.appendChild(ta);
      m.appendChild(el('div', {class: 'row', style: 'margin-top:8px;gap:8px'}, [
        el('button', {class: 'btn light sm', text: '🎲 قرعهٔ تازه', onclick: function () { seed = Math.floor(Math.random() * 1000000) + 1; run(); }}),
        el('span', {class: 'grow'}), addBtn]));
      m.appendChild(out);
      bg.appendChild(m); document.body.appendChild(bg); run();
    }
    function openBank() {
      var bg = el('div', {class: 'modal-bg'});
      var m = el('div', {class: 'modal b-bank-source', role: 'dialog', 'aria-label': 'انتخاب بانک سؤال'}, [
        el('button', {class: 'x', text: '✕', onclick: function () { bg.remove(); }}),
        el('h2', {text: 'انتخاب بانک سؤال'})
      ]);
      [['🏛 بانک مرجع', function () { if (window.RefBank) window.RefBank.open({append: true}); else toast('بانک مرجع بارگذاری نشده است.', 'err'); }],
       ['🏫 بانک مدرسه', openSchoolBank], ['👤 بانک شخصی', openPersonalBank]].forEach(function (choice) {
        m.appendChild(el('button', {class: 'btn light', style: 'display:block;width:100%;margin-top:12px', text: choice[0], onclick: function () { bg.remove(); choice[1](); }}));
      });
      bg.addEventListener('click', function (e) { if (e.target === bg) bg.remove(); });
      bg.appendChild(m); document.body.appendChild(bg);
    }
    async function openSchoolBank() {
      var bg = el('div', {class: 'modal-bg'}), body = el('div');
      var m = el('div', {class: 'modal wide b-bank-modal', role: 'dialog', 'aria-label': 'بانک مدرسه'}, [
        el('button', {class: 'x', text: '✕', onclick: function () { bg.remove(); }}), el('h2', {text: '🏫 بانک مدرسه'}),
        el('p', {class: 'muted', text: 'سؤال‌های اشتراکی همکاران مدرسه؛ افزودن، نسخه‌ای مستقل در همین آزمون می‌سازد.'}), body]);
      bg.appendChild(m); document.body.appendChild(bg);
      bg.addEventListener('click', function (e) { if (e.target === bg) bg.remove(); });
      async function loadSchool() {
        body.innerHTML = ''; S.loading(body);
        try {
          var raw = await S.rpcObj('native_school_bank_v1', {});
          if (raw && raw.error) throw new Error(String(raw.error));
          if (!bg.isConnected) return;
          var items = raw.items || [], picked = [], list = el('div', {class: 'bank-grid'});
          var q = el('input', {type: 'search', placeholder: 'جست‌وجو در بانک مدرسه…', 'aria-label': 'جست‌وجو در بانک مدرسه'});
          function add(arr) {
            if (!arr.length) return;
            arr.forEach(function (it) { var d = decodeQuestion(it.question || {}, it.question || {}); d.id = uuid(); state.questions.push(d); });
            state.selected = state.questions.length - 1; mark(); drawList(); drawEditor();
            toast(fa(arr.length) + ' سؤال به آزمون افزوده شد.', 'ok'); bg.remove();
          }
          var addSel = el('button', {class: 'btn', text: 'افزودن انتخاب‌شده‌ها', onclick: function () { add(picked.slice()); }});
          function drawSchool() {
            list.innerHTML = ''; var text = q.value.trim().toLowerCase();
            var visible = items.filter(function (it) { return !text || [it.subject, it.teacher, (it.question || {}).text].join(' ').toLowerCase().indexOf(text) >= 0; });
            if (!visible.length) list.appendChild(S.emptyBox('🏫', items.length ? 'موردی پیدا نشد.' : 'سؤال اشتراکی در مدرسهٔ شما وجود ندارد.'));
            visible.forEach(function (it) {
              var cb = el('input', {type: 'checkbox', 'aria-label': 'انتخاب سؤال مدرسه'}); cb.checked = picked.indexOf(it) >= 0;
              cb.addEventListener('change', function () { if (cb.checked) { if (picked.indexOf(it) < 0) picked.push(it); } else picked = picked.filter(function (x) { return x !== it; }); sync(); });
              list.appendChild(el('div', {class: 'bank-card compact'}, [el('label', {}, [cb, el('span', {text: String((it.question || {}).text || '').slice(0, 180)})]),
                el('div', {class: 'muted', text: [it.subject, it.teacher].filter(Boolean).join(' · ')}),
                el('button', {class: 'btn light sm', text: 'پیش‌نمایش', onclick: function () { if (window.SiteSchool && window.SiteSchool.bankQuestionModal) window.SiteSchool.bankQuestionModal(it); }}),
                el('button', {class: 'btn sm', text: 'افزودن به آزمون', onclick: function () { add([it]); }})]));
            }); sync();
          }
          function sync() { addSel.disabled = !picked.length; addSel.textContent = 'افزودن انتخاب‌شده‌ها (' + fa(picked.length) + ')'; }
          q.addEventListener('input', drawSchool); body.innerHTML = ''; body.appendChild(q); body.appendChild(list); body.appendChild(addSel); drawSchool();
        } catch (e) {
          if (!bg.isConnected) return;
          body.innerHTML = ''; S.showErr(body, e); body.appendChild(el('button', {class: 'btn light', text: 'تلاش دوباره', onclick: loadSchool}));
        }
      }
      loadSchool();
    }
    async function openPersonalBank() {
      var bg = el('div', {class: 'modal-bg'});
      var m = el('div', {class: 'modal wide b-bank-modal'}, [el('button', {class: 'x', text: '✕', onclick: function () { bg.remove(); }}), el('h2', {text: '👤 بانک شخصی'})]);
      var body = el('div'); S.loading(body); m.appendChild(body); bg.appendChild(m); document.body.appendChild(bg);
      try {
        var raw = await S.rpcObj('native_bank_snapshot_v1', {});
        var items = raw.items || [], cats = raw.categories || [];
        var q = el('input', {type: 'search', placeholder: 'جست‌وجو…', style: 'border:1px solid var(--line);border-radius:10px;padding:8px 12px;flex:1'});
        /* V358 — درختواره و پالایش دشواری، با همان منطق اپ */
        var BP = window.BankPicker;
        var cs = el('select', {style: 'border:1px solid var(--line);border-radius:10px;padding:8px'}); cs.appendChild(el('option', {value: '', text: 'همهٔ دسته‌ها'}));
        cats.slice().sort(function (a, b) { return String(BP.categoryPath(cats, a.id)).localeCompare(String(BP.categoryPath(cats, b.id)), 'fa'); }).forEach(function (c) {
          var d = BP.depthOf(cats, c.id);
          cs.appendChild(el('option', {value: String(c.id), text: (d > 1 ? '‏' + '— '.repeat(d - 1) : '') + c.name + ' (' + fa(c.count || 0) + ')'}));
        });
        var ds = el('select', {title: 'پالایش دشواری', style: 'border:1px solid var(--line);border-radius:10px;padding:8px'});
        ds.appendChild(el('option', {value: '', text: 'همهٔ سطح‌ها'}));
        BP.DIFFICULTY_LABELS.forEach(function (lb, i) { ds.appendChild(el('option', {value: String(i), text: lb})); });
        var gs = el('select', {style: 'border:1px solid var(--line);border-radius:10px;padding:8px'}); gs.appendChild(el('option', {value: '', text: 'همه پایه‌ها'}));
        for (var gi = 1; gi <= 12; gi++) gs.appendChild(el('option', {value: String(gi), text: 'پایهٔ ' + fa(gi)}));
        var bankSubjects=Array.from(new Set(items.map(function(it){return String(it.subject||(it.question||{}).subject||'').trim();}).filter(Boolean))).sort();
        var ss = el('select', {style: 'border:1px solid var(--line);border-radius:10px;padding:8px'}); ss.appendChild(el('option', {value: '', text: 'همه درس‌ها'}));bankSubjects.forEach(function(sb){ss.appendChild(el('option',{value:sb,text:sb}));});
        var lst = el('div', {class: 'b-bank bank-grid b-bank-grid'});
        /* V254 — انتخاب چندتایی: تیک بزنید و «افزودن انتخاب‌شده‌ها»؛ یا دکمهٔ «افزودن» هر ردیف برای یکی */
        var picked = [];
        function addItems(arr) { if (!arr.length) return; arr.forEach(function (it) { var d = decodeQuestion(it.question || {}, it.question || {}); d.id = uuid(); state.questions.push(d); }); state.selected = state.questions.length - 1; mark(); drawList(); drawEditor(); toast(fa(arr.length) + ' سؤال به آزمون افزوده شد.', 'ok'); picked = []; syncAddBtn(); draw(); }
        var addSel = el('button', {class: 'btn sm', text: 'افزودن انتخاب‌شده‌ها', onclick: function () { addItems(picked.slice()); }});
        var selAll = el('button', {class: 'btn light sm', text: 'انتخاب همهٔ نتایج', onclick: function () { picked = lastFiltered.slice(); syncAddBtn(); draw(); }});
        var lastFiltered = [];
        function syncAddBtn() { addSel.disabled = !picked.length; addSel.textContent = picked.length ? 'افزودن ' + fa(picked.length) + ' سؤال انتخاب‌شده' : 'افزودن انتخاب‌شده‌ها'; }
        function draw() {
          lst.innerHTML = '';
          var f = BP.filterItems(items, cats, {text: q.value, categoryId: cs.value || null, difficulty: ds.value === '' ? null : Number(ds.value), subject: ss.value || '', grade: (state.primaryMode && gs.value) ? Number(gs.value) : null});
          lastFiltered = f;
          if (!f.length) { lst.appendChild(S.emptyBox('🏦', 'سؤالی پیدا نشد.')); return; }
          /* V260 — کارت‌های فشرده مثل صفحهٔ بانک: تیک انتخاب چندتایی، نوع/بارم، چشم (محتوای کامل)، عنوان آزمون/درس، دسته‌ها، دکمهٔ افزودن تکی */
          f.forEach(function (it) { var qq = it.question || {}; var cb = el('input', {type: 'checkbox', 'aria-label': 'انتخاب'}); cb.checked = picked.indexOf(it) >= 0; cb.addEventListener('change', function () { var k = picked.indexOf(it); if (cb.checked && k < 0) picked.push(it); if (!cb.checked && k >= 0) picked.splice(k, 1); card.classList.toggle('on', cb.checked); syncAddBtn(); });
            var card = el('div', {class: 'bank-card compact b-bank-pick' + (cb.checked ? ' on' : ''), onclick: function (e) { if (e.target.closest('button,input,label')) return; cb.checked = !cb.checked; cb.dispatchEvent(new Event('change')); }}, [
              el('div', {class: 'bk-head'}, [el('label', {class: 'bk-check', title: 'انتخاب'}, [cb]), el('span', {class: 'chip type', text: TYPE_LABEL[S.qType(qq.type) === 'long' ? 'essay' : S.qType(qq.type)] || 'سؤال'}), el('span', {class: 'chip', text: 'بارم ' + fa(S.fmtScore(Number(qq.score) || 1))}), el('button', {type: 'button', class: 'icon-btn bk-eye', title: 'نمایش محتوای سؤال', 'aria-label': 'نمایش محتوای سؤال', html: '👁', onclick: function () { if (window.SiteSchool && window.SiteSchool.bankQuestionModal) window.SiteSchool.bankQuestionModal(it); }})]),
              el('div', {class: 'bk-meta'}, [el('div', {}, [el('small', {text: 'عنوان آزمون'}), el('div', {class: 'v', text: qq.examTitle || '—'})]), el('div', {}, [el('small', {text: 'درس'}), el('div', {class: 'v', text: it.subject || 'بدون درس'})])]),
              (it.cat_names || []).length ? el('div', {class: 'bk-cats'}, (it.cat_names || []).slice(0, 4).map(function (n) { return el('span', {class: 'chip', text: n}); })) : null,
              el('div', {class: 'bk-foot'}, [el('button', {type: 'button', class: 'btn soft sm', text: 'افزودن', onclick: function () { addItems([it]); }})])
            ]);
            lst.appendChild(card); });
        }
        q.addEventListener('input', draw); cs.addEventListener('change', draw); gs.addEventListener('change', draw); ss.addEventListener('change', draw); ds.addEventListener('change', draw);
        var fBtn = el('button', {class: 'btn light sm', text: 'فیلترها', title: 'دسته، دشواری، پایه و درس', onclick: openFilters});
        function syncFilterBtn() {
          var n = (cs.value ? 1 : 0) + (ds.value === '' ? 0 : 1) + (ss.value ? 1 : 0) + ((state.primaryMode && gs.value) ? 1 : 0);
          fBtn.textContent = n ? 'فیلترها (' + fa(n) + ')' : 'فیلترها';
          fBtn.classList.toggle('on', n > 0);
        }
        /* V431 — پالایه‌های بانک شخصی داخل یک پنجرهٔ پاپ‌آپ (مثل صفحهٔ بانک و اپ). */
        function openFilters() {
          var fbg = el('div', {class: 'modal-bg'});
          var fm = el('div', {class: 'modal', role: 'dialog', 'aria-label': 'فیلتر بانک شخصی'});
          var body2 = el('div', {class: 'g-list'});
          body2.appendChild(el('div', {class: 'g-item'}, [el('span', {class: 'grow', text: 'دسته'}), cs]));
          body2.appendChild(el('div', {class: 'g-item'}, [el('span', {class: 'grow', text: 'سطح دشواری'}), ds]));
          if (state.primaryMode) body2.appendChild(el('div', {class: 'g-item'}, [el('span', {class: 'grow', text: 'پایه'}), gs]));
          body2.appendChild(el('div', {class: 'g-item'}, [el('span', {class: 'grow', text: 'درس'}), ss]));
          var clear = el('button', {class: 'btn light sm', text: 'پاک‌کردن فیلترها', onclick: function () { cs.value = ''; ds.value = ''; ss.value = ''; if (gs) gs.value = ''; draw(); syncFilterBtn(); }});
          fm.appendChild(el('button', {class: 'x', text: '✕', 'aria-label': 'بستن', onclick: function () { fbg.remove(); }}));
          fm.appendChild(el('h2', {text: 'فیلتر بانک شخصی'}));
          fm.appendChild(body2);
          fm.appendChild(el('div', {class: 'row', style: 'margin-top:10px;gap:8px'}, [clear, el('span', {class: 'grow'}), el('button', {class: 'btn', text: 'بستن', onclick: function () { fbg.remove(); }})]));
          fbg.addEventListener('click', function (e) { if (e.target === fbg) fbg.remove(); });
          fbg.appendChild(fm); document.body.appendChild(fbg);
        }
        body.innerHTML = ''; body.appendChild(el('div', {class: 'row', style: 'margin-bottom:8px;flex-wrap:wrap'}, [q, fBtn])); body.appendChild(lst); draw(); syncFilterBtn();
        var cur = state.questions[state.selected];
        body.appendChild(el('div', {class: 'row', style: 'margin-top:12px;gap:8px;flex-wrap:wrap'}, [addSel, selAll,
          el('button', {class: 'btn sm', text: '🎯 انتخاب خودکار', onclick: function () { blueprintDialog(items, cats, addItems); }}),
          el('span', {class: 'grow'}), cur ? el('button', {class: 'btn light sm', text: 'ذخیرهٔ سؤال جاری در بانک', onclick: function () { addToBank(cur); }}) : null].filter(Boolean)));
        syncAddBtn();
      } catch (e) { S.showErr(body, e); }
    }
    /* --- پیش‌نمایش --- */
    function preview(printMode) {
      if (!state.questions.length) return toast('حداقل یک سؤال اضافه کنید.', 'err');
      var payload = S.buildPrintPayload(toServerExam(state));
      /* V156 — printMode: 'student' | 'teacher' (FAB چاپ در گوشی، مثل منوی «چاپ آزمون/چاپ با کلید» اپ) */
      /* V199 — آزمون چاپی: پرداخت سؤال/تصویر روی سرور؛ بدون ذخیره (printId) یا با تغییرات ذخیره‌نشده چاپ نمی‌شود */
      S.openPrintPreview(payload, {title: state.title || 'آزمون', examId: state.mode === 'online' ? ((state.dirty || !state.examId) ? 'local' : state.examId) : (state.printId || 'local'), printExam: state.mode === 'print' ? (state.printId || '') : undefined, printDirty: state.mode === 'print' && !!state.printDirty, printMode: typeof printMode === 'string' ? printMode : '', onSnapshot: function (snap) { applySnapshot(snap); }});
    }
    window.__builderPreview = preview;
    window.__builderStudentPreview = studentPreview; /* V274 — FAB چشم سازندهٔ آنلاین گوشی (مثل اپ: ذخیره + چشم) */
    function applySnapshot(snap) {
      /* بازگشت چیدمان/قالب‌بندی پیش‌نمایش به سؤال‌ها (مثل ExamBuilderViewModel.applyLayoutSnapshot) */
      try {
        var obj = typeof snap === 'string' ? JSON.parse(snap) : snap;
        Object.keys(obj || {}).forEach(function (id) {
          var q = state.questions[Number(id) - 1]; if (!q) return; var e = obj[id];
          q.spans = (e.spans || []).map(function (x) { var o = {s: x.start, e: x.end}; if (x.bold) o.b = true; if (x.italic) o.i = true; if (x.underline) o.u = true; if (x.color) o.c = x.color; if (x.size) o.z = x.size; if (x.font) o.f = x.font; return o; });
          q.alignSpans = (e.alignSpans || []).map(function (x) { return {s: x.start, e: x.end, a: x.align}; });
          q.raw = q.raw || {}; if (e.figLayouts && Object.keys(e.figLayouts).length) q.raw.figLayouts = e.figLayouts; if (e.sepExtraPx) q.raw.sepExtraPx = e.sepExtraPx;
        });
        state.dirty = true; saveDraft(); /* V201 — فقط dirty، نه printDirty */
      } catch (e) {}
    }
    /* --- ذخیره --- */
    async function save() {
      msg.innerHTML = '';
      try {
        if (state.bankEdit) {
          var bq = state.questions[state.selected] || state.questions[0];
          if (!bq || !bq.text.trim()) throw new Error('متن سؤال را وارد کنید.');
          var benc = encodeQuestions([bq]); var comb = Object.assign({}, benc.publicQuestions[0], benc.answerKey[0]); if (state.bankEdit.question && state.bankEdit.question.examTitle) comb.examTitle = state.bankEdit.question.examTitle; /* V259 */ delete comb.i;
          var bcats = (state.bankEdit.cats || []).slice().sort(function (a, b) { return a - b; });
          var braw = state.bankEdit.id ? await S.rpcObj('native_bank_update_question_v1', {p_id: state.bankEdit.id, p_question: comb, p_subject: state.subject.trim(), p_cats: bcats}) : await S.rpcObj('native_bank_add_v2', {p_question: comb, p_subject: state.subject.trim(), p_cats: bcats});
          if (braw && braw.error) throw new Error(String(braw.error));
          state.dirty = false; saveDraft(); toast('در بانک ذخیره شد.', 'ok'); S.go('bank'); return;
        }
        if (state.mode !== 'print' && !state.title.trim()) { var te = new Error('عنوان آزمون را در «مشخصات آزمون» وارد کنید.'); te.needTitle = true; throw te; }
        if (!state.questions.length) throw new Error('حداقل یک سؤال اضافه کنید.');
        if (state.questions.some(function (q) { return !q.text.trim(); })) throw new Error('متن همه سؤال‌ها را وارد کنید.');
        if (state.mode === 'print') {
          /* V159 — مثل پنجرهٔ «ذخیره آزمون چاپی» اپ (askPrintName): نام آزمون پرسیده می‌شود */
          var suggested = (state.title || '').trim() || (state.subject || '').trim() || 'آزمون چاپی';
          var name = await S.promptDlg('ذخیره آزمون چاپی', 'این آزمون روی سرور ذخیره می‌شود و در بخش چاپ آزمونِ اپ و سایت دیده خواهد شد. ذخیره رایگان است؛ هزینه فقط هنگام چاپ (هر سؤال و هر تصویر ۱۰۰۰ تومان) کسر می‌شود.', 'نام آزمون', suggested, 'ذخیره');
          if (name == null || !name.trim()) return;
          state.title = name.trim();
          var id = state.printId || uuid(); state.printId = id;
          var pr = await printExamSave({id: id, title: state.title, subject: (state.subject || '').trim(), duration: state.duration, questions: state.questions, sourceExamId: state.sourceExamId || null});
          if (!pr) return;
          state.dirty = false; state.printDirty = false; saveDraft(); toast('آزمون «' + state.title + '» ذخیره شد ✓' + (pr.cost ? ' · هزینهٔ تصاویر: ' + S.money(pr.cost) : ''), 'ok'); return;
        }
        if (state.audienceMode === 'classes' && !state.audienceClasses.length) throw new Error('حداقل یک کلاس انتخاب کنید.');
        if (state.audienceMode === 'students' && !state.audienceStudents.length) throw new Error('حداقل یک دانش‌آموز انتخاب کنید.');
        if (state.audienceMode === 'schools' && !state.audienceSchools.length) throw new Error('حداقل یک مدرسه انتخاب کنید.');
        var opens = localToIso(state.opensAt), closes = localToIso(state.closesAt);
        if (opens && closes && new Date(closes) < new Date(opens)) throw new Error('زمان پایان نمی‌تواند قبل از زمان شروع باشد.');
        var examId = state.examId || uuid();
        /* V145 — هیچ رسانهٔ data: نباید در آزمون آنلاین ذخیره شود (برنامهٔ اندروید فقط آدرس https را باز می‌کند):
           تصاویر سؤال/گزینه/جورکردنی و صوت (اگر از حالت چاپی آمده) همه آپلود می‌شوند */
        var dataBlob = function (u) { return S.dataUrlBlob ? S.dataUrlBlob(u) : (async function () { return await (await fetch(u)).blob(); })(); };
        for (var i = 0; i < state.questions.length; i++) {
          var q = state.questions[i];
          for (var k = 0; k < q.images.length; k++) if (/^data:/.test(q.images[k].uri)) q.images[k].uri = await uploadImage(await dataBlob(q.images[k].uri), 'questions', examId);
          for (var o = 0; o < q.optionImages.length; o++) if (q.optionImages[o] && /^data:/.test(q.optionImages[o])) q.optionImages[o] = await uploadImage(await dataBlob(q.optionImages[o]), 'option_images', examId);
          var ml = q.matchingLeftImages || [], mr = q.matchingRightImages || [];
          for (var a = 0; a < ml.length; a++) if (ml[a] && /^data:/.test(ml[a])) ml[a] = await uploadImage(await dataBlob(ml[a]), 'matching_images', examId);
          for (var b = 0; b < mr.length; b++) if (mr[b] && /^data:/.test(mr[b])) mr[b] = await uploadImage(await dataBlob(mr[b]), 'matching_images', examId);
          if (q.audio && /^data:/.test(q.audio) && S.uploadAudioBlob) { var ab = await dataBlob(q.audio); q.audio = await S.uploadAudioBlob(ab, examId); q.audioBytes = ab.size; }
        }
        var enc = encodeQuestions(state.questions);
        var code = state.code || genCode();
        var payload = {operation_id: uuid(), id: examId, code: code, title: state.title.trim(), subject: state.subject.trim(), duration: Math.max(0, Math.min(1440, parseInt(state.duration, 10) || 0)), opens_at: opens, closes_at: closes,
          total_score: state.questions.reduce(function (s, q) { return s + (Number(q.score) || 0); }, 0), shuffle_q: !!state.shuffleQuestions, shuffle_opt: !!state.shuffleOptions, options: examOptionsPayload(state), /* V301 + V305 (levels) */ neg_marking: parseFloat(state.negativeMarking) || 0,
          teacher_message: state.teacherMessage.trim() || null, attempts_allowed: Math.max(1, Math.min(5, state.attemptsAllowed)), attempt_on_timeout: !!state.attemptOnTimeout, grade_policy: state.gradePolicy, attempt_cooldown: Math.max(0, Math.min(1440, parseInt(state.attemptCooldown, 10) || 0)), pick_count: Math.max(0, Math.min(9999, parseInt(state.pickCount, 10) || 0)), pick_rules: pickRulesClean(state), /* V272 */
          questions: enc.publicQuestions, answer_key: enc.answerKey, audience: state.audienceMode, classes: state.audienceClasses.slice().sort(), students: state.audienceStudents.slice().sort(), schools: state.audienceSchools.slice().sort()};
        var n = state.questions.length;
        /* V335.51 — پیش از کسر: ریز هزینه + مبلغ نهایی + موجودی کیف پول (خواستهٔ گزارش بازبینی) */
        var pv = saveCostPreview(state), bal = null;
        try { var w = await S.api.wallet(); if (w && w.balance != null) bal = Number(w.balance) || 0; } catch (e) {}
        if (!(await S.confirmDlg('ذخیرهٔ آزمون', saveCostText(state, pv, bal), 'ذخیره'))) return;
        var wasNew = !state.examId; /* V275 */
        var raw = await S.rpc('native_save_exam_v2', {p_payload: payload});
        if (raw && raw.error) { var m = String(raw.error); if (raw.balance != null && raw.required != null) m += '؛ موجودی ' + fa(raw.balance) + ' تومان و مبلغ لازم ' + fa(raw.required) + ' تومان است.'; throw new Error(m); }
        state.examId = examId; state.code = (raw && raw.code) || code; state.dirty = false;
        state.baseFp = fingerprintMap(enc.publicQuestions, enc.answerKey); /* V335.51 — هزینهٔ دوباره فقط برای تغییرهای بعدی */
        saveDraft();
        /* V221 — فایل‌هایی که در نسخهٔ ذخیره‌شدهٔ قبلی بودند و اکنون نیستند، از فضای ابری پاک می‌شوند */
        try { var nowUrls = S.mediaUrlsIn ? S.mediaUrlsIn(state.questions) : []; var gone = (state.persistedMedia || []).filter(function (u) { return nowUrls.indexOf(u) < 0; }); state.persistedMedia = nowUrls; if (gone.length && S.deleteMedia) S.deleteMedia(gone); } catch (eM) {}
        msg.appendChild(el('div', {class: 'alert ok', html: '✅ ذخیره شد. کد آزمون: <b class="code">' + esc(state.code) + '</b>' + (raw && raw.cost ? ' · هزینه: ' + S.money(raw.cost) : '') + (raw && raw.balance != null ? ' · موجودی: ' + S.money(raw.balance) : '')}));
        /* V202 — پیام کسر وسط صفحه، فقط با «تأیید» بسته می‌شود */
        /* V275 — یافتهٔ تست پرسونا: آزمون تازه «بسته» ساخته می‌شود و دانش‌آموز با پیام «این آزمون بسته است» برمی‌گردد؛ همین‌جا به معلم گفته می‌شود */
        await S.costDoneDlg((raw && raw.cost) || 0, raw ? raw.balance : null, 'آزمون ذخیره شد. کد آزمون: <b class="code">' + esc(state.code) + '</b>' + (wasNew ? '<br><small>آزمون فعلاً <b>بسته</b> است؛ در صفحهٔ «آزمون‌ها» قفل آن را باز کنید تا دانش‌آموزان بتوانند با این کد وارد شوند.</small>' : ''));
      } catch (e) {
        msg.appendChild(el('div', {class: 'alert error', text: errMsg(e)}));
        /* V290 — در دسکتاپ نوار بالا (و msg) دیده نمی‌شود؛ خطا همیشه به‌صورت toast هم بیاید و اگر عنوان خالی است، کادر عنوان نشان داده و فوکوس شود */
        toast(errMsg(e), 'err');
        if (e && e.needTitle) focusTitleField();
      }
    }
    function focusTitleField() {
      function focusIn(root) {
        if (!root) return false;
        var lab = Array.prototype.find.call(root.querySelectorAll('.field > label'), function (l) { return l.textContent === 'عنوان آزمون'; });
        var i = lab && lab.parentNode ? lab.parentNode.querySelector('input') : null;
        if (!i) return false;
        try { i.scrollIntoView({block: 'center', behavior: 'smooth'}); } catch (err) {}
        i.focus(); i.classList.add('need-title');
        i.addEventListener('input', function h() { i.classList.remove('need-title'); i.removeEventListener('input', h); });
        return true;
      }
      if (focusIn(settings)) return; /* دسکتاپ: ستون «مشخصات آزمون» همیشه باز است */
      if (state.mode === 'online' && !state.bankEdit) { openSettings(); setTimeout(function () { focusIn(document.querySelector('.modal.wide')); }, 50); }
    }
    UI_APPEND_REF = function (list) {
      if (!state || state.bankEdit || !Array.isArray(list) || !list.length) return 0;
      var added = 0;
      list.forEach(function (it) { var d = decodeQuestion(it, it); d.id = uuid(); state.questions.push(d); added++; });
      state.selected = Math.max(0, state.questions.length - 1);
      state.dirty = true; saveDraft(); drawList(); drawEditor();
      return added;
    };
    drawList(); drawEditor();
    return wrap;
  }
  function genCode() { var ch = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', s = ''; for (var i = 0; i < 6; i++) s += ch[Math.floor(Math.random() * ch.length)]; return s; }

  /* ================================================================ درج شکل با ویرایشگرهای وب (داخل iframe موتور چاپ) */
  var figFrame = null;
  /* V194 — مثل اپ: یک دکمهٔ «اطلس» با سه گزینه؛ «تصویر خودم» = انتخاب فایل → data-URL فشرده → ویرایشگر آناتومی با t='photo' (فلش‌گذاری و جای نام) */
  /* V258 — منوی ابزارهای درج برای گزینه/جورکردنی (مثل OptionInsertToolsDialog اپ): فرمول، شکل، نمودار، محور، جدول، جدول تناوبی، گالری (+ تصویر گزینه) */
  /* V350 — درج کد در هر کادر متنی: متن سؤال، گزینه‌ها و جفت‌های جورکردنی.
     یک پیاده‌سازی مشترک تا رفتار همه‌جا یکسان بماند (مثل بقیهٔ ابزارها). */
  function insertCode(ta, o) {
    o = o || {};
    if (!window.SiteCode) return toast('ابزار کد در دسترس نیست.', 'err');
    var at = ta.selectionStart == null ? ta.value.length : ta.selectionStart;
    window.SiteCode.openWithPicker({title: o.title || 'کد در متن سؤال', doneLabel: o.doneLabel || 'افزودن کد', onDone: function (r) {
      var block = window.SiteCode.fence(r.code, r.lang);
      var v = ta.value;
      var pre = v.slice(0, at), post = v.slice(at);
      var lead = pre && !/\n\n$/.test(pre) ? (/\n$/.test(pre) ? '\n' : '\n\n') : '';
      var tail = post && !/^\n/.test(post) ? '\n' : '';
      ta.value = pre + lead + block + tail + post;
      ta.dispatchEvent(new Event('input'));
      toast(o.toast || 'بلوک کد افزوده شد.', 'ok');
    }});
  }
  function insertMenu(anchor, ta, q, o) {
    o = o || {};
    /* توجه: به insertFigure «q» داده نمی‌شود، چون آن تابع q.text (متن سؤال) را با مقدار کادر بازنویسی می‌کند؛ اینجا کادر = گزینه است */
    var old = document.querySelector('.b-ins-menu'); if (old) old.remove(); var oldA = document.querySelector('.b-atlas-menu'); if (oldA) oldA.remove();
    function item(kind, title, cls, fn) { return el('button', {type: 'button', class: 'tool-btn ' + cls, title: title, 'aria-label': title, html: toolSvg(kind) + '<small>' + S.esc(title) + '</small>', onclick: function () { m.remove(); fn(); }}); }
    var items = [
      item('code', 'کد', 'is-code', function () { insertCode(ta, {title: 'کد در ' + (o.label || 'این کادر')}); }),
      item('fx', 'فرمول', 'is-fx', function () { var s0 = ta.selectionStart, e0 = ta.selectionEnd; S.openFormulaEditor(ta.value, s0, e0).then(function (t) { if (t != null && t !== ta.value) { ta.value = t; ta.dispatchEvent(new Event('input')); } }); }),
      item('fig', 'شکل', 'is-fig', function () { insertFigure('geo', ta, null); }),
      item('graph', 'نمودار', 'is-gra', function () { insertFigure('graph', ta, null); }),
      item('axis', 'محور', 'is-axis', function () { insertFigure('axis', ta, null); }),
      item('math', 'ابزار ریاضی', 'is-math', function () { mathMenu(anchor, ta, null); }),
      item('table', 'جدول', 'is-tab', function () { insertFigure('table', ta, null); }),
      item('periodic', 'جدول تناوبی', 'is-pt', function () { insertFigure('periodic', ta, null); }),
      item('gallery', 'گالری', 'is-ana', function () { atlasMenu(anchor, ta, null); }),
      o.image ? item('img', o.hasImage ? 'حذف تصویر' : 'تصویر', 'is-img', o.image) : null
    ];
    var m = el('div', {class: 'b-ins-menu'}, [el('div', {class: 'b-ins-title', text: 'درج در ' + (o.label || 'این کادر')}), el('div', {class: 'b-ins-grid'}, items)]);
    document.body.appendChild(m);
    var r = anchor.getBoundingClientRect(), mw = m.offsetWidth, mh = m.offsetHeight;
    var top = r.bottom + 6; if (top + mh > window.innerHeight - 8) top = Math.max(8, r.top - mh - 6);
    var left = Math.min(Math.max(8, r.right - mw), window.innerWidth - mw - 8);
    m.style.top = (top + window.scrollY) + 'px'; m.style.left = (left + window.scrollX) + 'px';
    setTimeout(function () { document.addEventListener('pointerdown', function h(e) { if (!m.contains(e.target)) { m.remove(); document.removeEventListener('pointerdown', h); } }); }, 0);
  }
  function atlasMenu(anchor, ta, q) {
    var old = document.querySelector('.b-atlas-menu'); if (old) old.remove();
    var m = el('div', {class: 'b-atlas-menu'}, [
      el('button', {type: 'button', html: '<b>🫀</b><span>آناتومی</span><small>بدن، اندام‌ها، سلول، سه‌بعدی</small>', onclick: function () { m.remove(); insertFigure('anatomy', ta, q); }}),
      el('button', {type: 'button', html: '<b>⚡</b><span>فیزیک</span><small>مدار، نور، مکانیک، الکتریسیته</small>', onclick: function () { m.remove(); insertFigure('physics', ta, q); }}),
      el('button', {type: 'button', html: '<b>🧪</b><span>شیمی</span><small>آزمایشگاه، مولکول‌ها، واکنش‌ها</small>', onclick: function () { m.remove(); insertFigure('chemistry', ta, q); }}),
      el('button', {type: 'button', html: '<b>🖼</b><span>تصویر خودم + فلش‌گذاری</span><small>عکس دلخواه؛ روی آن شماره بگذارید تا دانش‌آموز نام‌گذاری کند</small>', onclick: function () { m.remove(); pickPhotoForAtlas(ta, q); }})
    ]);
    /* V259.5 — منو همیشه کامل در دید باشد: اگر پایین جا نشد بالای دکمه، و در هر حال داخل صفحه نگه داشته می‌شود */
    var r = anchor.getBoundingClientRect(); document.body.appendChild(m);
    var mh = m.offsetHeight, mw = m.offsetWidth, vh = window.innerHeight, vw = document.documentElement.clientWidth;
    var top = r.bottom + 6; if (top + mh > vh - 8) top = Math.max(8, Math.min(r.top - mh - 6, vh - mh - 8));
    var right = Math.max(8, Math.min(vw - r.right, vw - mw - 8));
    m.style.top = (top + window.scrollY) + 'px'; m.style.right = (right + window.scrollX) + 'px';
    setTimeout(function () { document.addEventListener('pointerdown', function h(e) { if (!m.contains(e.target)) { m.remove(); document.removeEventListener('pointerdown', h); } }); }, 0);
  }
  /* V323 — «ابزار ریاضی» هم مثل منوی اطلس: یک منوی کوچک چهارگزینه‌ای (دبستان/متوسطهٔ اول/متوسطهٔ دوم و کنکور/انسانی و دانشگاه)
     و بعد پنجرهٔ همان دسته باز می‌شود؛ پیش‌تر پنجرهٔ بزرگ با چهار کارت باز می‌شد. */
  var MATH_MENU = [
    ['elementary', '🧮', 'دبستان', 'پایهٔ اول تا ششم — شمارش، جمع و تفریق، ضرب، شکل و اندازه'],
    ['middle', '📐', 'متوسطهٔ اول', 'پایهٔ هفتم تا نهم — جبر، هندسه، اندازه‌گیری و آمار مقدماتی'],
    ['high', '🧪', 'متوسطهٔ دوم و کنکور', 'ریاضی، فیزیک، شیمی و زیست — از تابع و مثلثات تا مدار و ژنتیک'],
    ['university', '🎓', 'انسانی و دانشگاه', 'انسانی، هنر، فنی و دانشگاه — از عروض و حسابداری تا منطق دیجیتال و الگوریتم']
  ];
  function mathMenu(anchor, ta, q) {
    var oldM = document.querySelector('.b-math-menu'); if (oldM) oldM.remove();
    var oldA = document.querySelector('.b-atlas-menu'); if (oldA) oldA.remove();
    var oldI = document.querySelector('.b-ins-menu'); if (oldI) oldI.remove();
    var m = el('div', {class: 'b-atlas-menu b-math-menu'}, MATH_MENU.map(function (c) {
      return el('button', {type: 'button', html: '<b>' + c[1] + '</b><span>' + S.esc(c[2]) + '</span><small>' + S.esc(c[3]) + '</small>',
        onclick: function () { m.remove(); insertFigure('math:' + c[0], ta, q); }});
    }).concat([
      /* V323 / V335.11 — همان پنجرهٔ قبلی با فهرست کامل (برای وقتی کاربر نمی‌خواهد اول دسته را انتخاب کند) */
      el('button', {type: 'button', html: '<b>🗂</b><span>همهٔ ابزارها</span><small>فهرست هر ۹۷ ابزار با انتخاب دسته در همان پنجره</small>',
        onclick: function () { m.remove(); insertFigure('math', ta, q); }})
    ]));
    placeFloat(m, anchor);
  }
  /* V323 — جای‌گذاری یکسان منوهای شناور (اطلس و ابزار ریاضی): پایین دکمه، و اگر جا نبود بالای آن، همیشه داخل صفحه. */
  function placeFloat(m, anchor) {
    var r = anchor.getBoundingClientRect(); document.body.appendChild(m);
    var mh = m.offsetHeight, mw = m.offsetWidth, vh = window.innerHeight, vw = document.documentElement.clientWidth;
    var top = r.bottom + 6; if (top + mh > vh - 8) top = Math.max(8, Math.min(r.top - mh - 6, vh - mh - 8));
    var right = Math.max(8, Math.min(vw - r.right, vw - mw - 8));
    m.style.top = (top + window.scrollY) + 'px'; m.style.right = (right + window.scrollX) + 'px';
    setTimeout(function () { document.addEventListener('pointerdown', function h(e) { if (!m.contains(e.target)) { m.remove(); document.removeEventListener('pointerdown', h); } }); }, 0);
  }
  function pickPhotoForAtlas(ta, q) {
    var inp = el('input', {type: 'file', accept: 'image/*', style: 'display:none'});
    inp.addEventListener('change', function () {
      var f = inp.files && inp.files[0]; inp.remove(); if (!f) return;
      var url = URL.createObjectURL(f), im = new Image();
      im.onload = function () {
        URL.revokeObjectURL(url);
        var MAX = 1400, s = Math.min(1, MAX / Math.max(im.naturalWidth, im.naturalHeight));
        var c = document.createElement('canvas'); c.width = Math.max(1, Math.round(im.naturalWidth * s)); c.height = Math.max(1, Math.round(im.naturalHeight * s));
        var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height);
        var data = c.toDataURL('image/jpeg', 0.86);
        if (data.length > 900000) { data = c.toDataURL('image/jpeg', 0.7); }
        insertFigure('anatomy', ta, q, null, {k: 'a', t: 'photo', X: {img: data, title: '', lab: '1', marks: [], blank: '1', mkName: '0'}});
      };
      im.onerror = function () { URL.revokeObjectURL(url); toast('این فایل تصویر خوانا نیست.', 'err'); };
      im.src = url;
    });
    document.body.appendChild(inp); inp.click();
  }
  /* V191 — ویرایش شیء موجود: همان ویرایشگر موتور با openFromEl (GeoFig بر اساس k به نمودار/جدول/تناوبی/آناتومی/علوم می‌فرستد) */
  function editFigure(ta, tok) {
    var m = /^%%FIG:(\{[\s\S]*\})%%$/.exec(tok); if (!m) return;
    var spec = null; try { spec = JSON.parse(m[1]); } catch (e) { return toast('مشخصات شکل خوانا نیست.', 'err'); }
    var kind = {g: 'graph', t: 'table', p: 'periodic', a: 'anatomy', s: 'science', c: 'science'}[spec.k] || 'geo';
    insertFigure(kind, ta, null, tok);
  }
  function insertFigure(kind, ta, q, editTok, presetSpec) {
    var overlay = el('div', {class: 'engine-bg'});
    var iframe = el('iframe');
    document.body.appendChild(overlay);
    document.body.style.overflow = 'hidden';
    function close() { overlay.remove(); document.body.style.overflow = ''; }
    overlay.__close = close;
    iframe.addEventListener('load', function () {
      var w = iframe.contentWindow, d = iframe.contentDocument, tries = 0;
      (function go() {
        tries++;
        /* V323 — kind می‌تواند «math:<دسته>» باشد (منوی دسکتاپ): دسته جدا می‌شود و kind مثل قبل «math» می‌ماند. */
        var mathCatReq = '';
        if (String(kind).indexOf('math:') === 0) { mathCatReq = String(kind).slice(5); kind = 'math'; }
        var api = {geo: w.GeoFig, graph: w.GraphFig, axis: w.GraphFig, math: w.GraphFig, table: w.TableFig, periodic: w.PeriodicFig, anatomy: w.AnatomyFig, science: w.ScienceFig, physics: w.ScienceFig, chemistry: w.ScienceFig}[kind];
        var sciDom = kind === 'physics' ? 'phys' : kind === 'chemistry' ? 'chem' : null; /* V195 — ScienceFig.open(spec, el, dom) */
        if (!api || typeof api.open !== 'function' || !w.renderPreview) { if (tries < 100) return setTimeout(go, 60); toast('ویرایشگر شکل آماده نشد.', 'err'); return close(); }
        /* textarea هدفِ ویرایشگرهای وب: یک textarea مخفی که متنِ سؤال ما را دارد */
        var hidden = d.createElement('textarea'); hidden.id = 'qTxt_main'; hidden.style.cssText = 'position:fixed;opacity:0;pointer-events:none;width:1px;height:1px';
        hidden.value = ta.value; d.body.appendChild(hidden);
        try { hidden.setSelectionRange(ta.selectionStart, ta.selectionEnd); } catch (e) {}
        w.__qmfActiveField = hidden;
        hidden.addEventListener('input', function () { ta.value = hidden.value; if (q) q.text = hidden.value; ta.dispatchEvent(new Event('input')); setTimeout(close, 150); });
        /* استایل: روکش‌ها باید روی زمینهٔ خالی دیده شوند */
        var st = d.createElement('style'); st.textContent = 'body{background:#eef1f6}#printContent,#previewArea{display:none}'; d.head.appendChild(st);
        if (editTok) {
          /* عنصر شکل ساختگی با data-fig؛ ویرایشگر با «اعمال تغییرات» data-fig آن را عوض می‌کند → توکن در متن جایگزین می‌شود */
          var fig = d.createElement('span'); fig.className = 'qmf-fig'; fig.style.cssText = 'position:fixed;opacity:0;pointer-events:none';
          var json = editTok.slice(6, -2); fig.setAttribute('data-fig', json); fig.dataset.fig = json; d.body.appendChild(fig);
          new w.MutationObserver(function () {
            var nj = fig.getAttribute('data-fig'); if (!nj || nj === json) return;
            var idx = ta.value.indexOf(editTok); if (idx < 0) return close();
            var nt = '%%FIG:' + nj + '%%'; ta.value = ta.value.slice(0, idx) + nt + ta.value.slice(idx + editTok.length);
            ta.selectionStart = ta.selectionEnd = idx + nt.length; ta.dispatchEvent(new Event('input')); setTimeout(close, 150);
          }).observe(fig, {attributes: true, attributeFilter: ['data-fig']});
          if (!w.GeoFig.openFromEl(fig)) { toast('ویرایشگر این شیء در دسترس نیست.', 'err'); return close(); }
        } else if (presetSpec) {
          /* حالت تصویر خودم: فهرست شکل‌های آناتومی پنهان؛ فقط پیش‌نمایش (فلش‌گذاری)، عنوان، جای خالی */
          var st2 = d.createElement('style'); st2.textContent = '#anCats,#anShapes,.an-split>.gf-types{display:none!important}'; d.head.appendChild(st2);
          api.open(presetSpec, null);
          var h3 = d.querySelector('#anOverlay h3'); if (h3) h3.textContent = 'تصویر خودم — فلش‌گذاری برای نام‌گذاری';
        } else { try { w.__mathCatReq = mathCatReq || null; } catch (e) {} api.open(null, null, kind === 'math' ? 'math' : kind === 'axis' ? 'axis' : sciDom); } /* V206 — 'axis' → GraphFig در حالت محور؛ V310 — 'math' → ابزار ریاضی؛ V323 — دسته از __mathCatReq */
        if (editTok && /"t":"photo"/.test(editTok)) { var st3 = d.createElement('style'); st3.textContent = '#anCats,#anShapes,.an-split>.gf-types{display:none!important}'; d.head.appendChild(st3); }
        Array.prototype.forEach.call(d.querySelectorAll('.gf-x, [id$="Close"], [id$="Cancel"]'), function (b) {
          b.addEventListener('click', function () { setTimeout(function () { var anyOpen = Array.prototype.some.call(d.querySelectorAll('[id$="Overlay"], .gf-overlay'), function (o) { return o.classList.contains('open'); }); if (!anyOpen && document.body.contains(overlay)) close(); }, 20); });
        });
        /* بستن روکش وب بدون درج → بستن ما */
        var ovId = {geo: 'gfOverlay', graph: 'grOverlay', axis: 'grOverlay', math: 'grOverlay', table: 'tbOverlay'}[kind];
        var poll = setInterval(function () { var anyOpen = Array.prototype.some.call(d.querySelectorAll('[id$="Overlay"], .gf-overlay'), function (o) { return o.classList.contains('open'); }); if (!anyOpen && tries > 1) { clearInterval(poll); if (document.body.contains(overlay)) close(); } tries++; }, 180);
      })();
    });
    S.engineHtml('print').then(function (h) { if (h) { iframe.srcdoc = h; overlay.appendChild(iframe); } else close(); });
  }

  /* ================================================================ گفتار به متن (Web Speech، فارسی/انگلیسی) */
  function dictate(ta, q) {
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return toast('مرورگر شما تبدیل گفتار به متن را پشتیبانی نمی‌کند (Chrome/Edge).', 'err');
    var bg = el('div', {class: 'modal-bg'});
    var lang = 'fa-IR', rec = null, live = el('div', {class: 'alert info', text: '…'}), acc = '';
    var m = el('div', {class: 'modal'}, [el('h2', {text: '🎤 گفتار به متن'}), el('div', {class: 'tabs'}, [el('button', {class: 'on', text: 'فارسی', onclick: function (e) { lang = 'fa-IR'; setTab(e.target); restart(); }}), el('button', {text: 'English', onclick: function (e) { lang = 'en-US'; setTab(e.target); restart(); }})]), live,
      el('div', {class: 'row'}, [el('button', {class: 'btn', text: 'درج و بستن', onclick: function () { stop(); var t = (acc).trim(); if (t) { var s = ta.selectionStart, e2 = ta.selectionEnd; ta.value = ta.value.slice(0, s) + t + ta.value.slice(e2); q.text = ta.value; ta.dispatchEvent(new Event('input')); } bg.remove(); }}), el('button', {class: 'btn light', text: 'انصراف', onclick: function () { stop(); bg.remove(); }})])]);
    function setTab(b) { Array.prototype.forEach.call(m.querySelectorAll('.tabs button'), function (x) { x.classList.toggle('on', x === b); }); }
    function stop() { try { if (rec) { rec.onend = null; rec.stop(); } } catch (e) {} }
    function restart() { stop(); start(); }
    function start() {
      rec = new SR(); rec.lang = lang; rec.continuous = true; rec.interimResults = true;
      rec.onresult = function (ev) { var interim = ''; for (var i = ev.resultIndex; i < ev.results.length; i++) { if (ev.results[i].isFinal) acc += ev.results[i][0].transcript + ' '; else interim += ev.results[i][0].transcript; } live.textContent = acc + interim || '…'; };
      rec.onerror = function (ev) { if (ev.error !== 'no-speech' && ev.error !== 'aborted') live.textContent = 'خطا: ' + ev.error; };
      rec.onend = function () { try { rec.start(); } catch (e) {} }; /* V109 — پنجره هرگز خودش بسته نمی‌شود */
      try { rec.start(); } catch (e) {}
    }
    bg.appendChild(m); document.body.appendChild(bg); start();
  }

  /* ================================================================ ابزارهای فرم */
  /* V196 — فیلد تاریخ/ساعت شمسی (معادل JalaliDateTimeField اپ): دکمه با نمایش شمسی؛ کلیک → تقویم شمسی؛ minGet = حداقل مجاز (پایان ≥ شروع) */
  function localStr(d) { var p = function (n) { return (n < 10 ? '0' : '') + n; }; return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + 'T' + p(d.getHours()) + ':' + p(d.getMinutes()); }
  function jdt(label, get, on, minGet) {
    var cur = get() ? new Date(get()) : null, has = cur && !isNaN(cur);
    var b = el('button', {type: 'button', class: 'jdt-btn' + (has ? ' set' : ''), html: '<b>' + (has ? S.jalaliDisplay(cur) : 'تعیین نشده') + '</b><small>' + (has ? 'برای تغییر کلیک کنید' : 'برای انتخاب کلیک کنید') + '</small>'});
    b.addEventListener('click', function () {
      var mn = minGet && minGet() ? new Date(minGet()) : null;
      S.jalaliPicker({mode: 'datetime', title: label.replace(/\s*\(اختیاری\)/, ''), value: has ? cur : null, min: mn && !isNaN(mn) ? mn : null, canClear: !!has}).then(function (r) { if (r === null) return; on(r === '' ? '' : localStr(r)); });
    });
    return el('div', {class: 'field'}, [el('label', {text: label}), b]);
  }
  function inp(label, val, on, type) { var i = el('input', {type: type || 'text', value: val == null ? '' : val}); i.addEventListener('input', function () { on(i.value); }); return el('div', {class: 'field'}, [el('label', {text: label}), i]); }
  function sel(label, val, opts, on) { var s = el('select'); opts.forEach(function (o) { var op = el('option', {value: o[0], text: o[1]}); if (o[0] === val) op.selected = true; s.appendChild(op); }); s.addEventListener('change', function () { on(s.value); }); return el('div', {class: 'field'}, [el('label', {text: label}), s]); }
  function chk(label, val, on) { var c = el('input', {type: 'checkbox'}); c.checked = !!val; c.addEventListener('change', function () { on(c.checked); }); return el('label', {class: 'row', style: 'gap:6px;font-size:14px'}, [c, label]); }

  window.SiteBuilder = {shortcut: function (kind) { var f = SC[kind]; if (typeof f === 'function') { try { f(); return true; } catch (e) { return false; } } return false; }, page: page, printExamsSection: printExamsSection, printExamsList: printExamsList, printExamGet: printExamGet, printExamSave: printExamSave, printExamDelete: printExamDelete, draftsFromCombined: draftsFromCombined, migrateLocalPrintExams: migrateLocalPrintExams, encodeQuestions: encodeQuestions, decodeQuestion: decodeQuestion, newQuestion: newQuestion, toServerExam: toServerExam, saveCostPreview: saveCostPreview, saveCostText: saveCostText, fingerprintMap: fingerprintMap, mediaCostOf: mediaCostOf, addRefDrafts: function (list) { return UI_APPEND_REF ? UI_APPEND_REF(list) : 0; }}; /* V335.51 — هوک تست */
})();
