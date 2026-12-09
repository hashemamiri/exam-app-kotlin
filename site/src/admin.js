/* V141 — فاز ۴ سایت: تصحیح و بازخورد، حضور/وضعیت زنده، گزارش نظارتی، تحلیل سؤال، شارژ کیف پول،
   پنل مدیر (معلم‌ها، دعوت، انتقال اعتبار، کلاس‌های معلم، دانش‌آموزان مدرسه)، تقویم/پیام‌ها (شمسی).
   قراردادها عیناً از SupabaseGradingRepository / SupabaseBillingRepository / SupabaseManagerRepository / SupabaseCalendarRepository. */
(function () {
  'use strict';
  var S = window.ExamSite;
  var el = S.el, esc = S.esc, fa = S.fa, en = S.en, toast = S.toast, errMsg = S.errMsg, uuid = S.uuid;
  /* V309 — پاسخ صوتی دانش‌آموز با پخش‌کنندهٔ صوت؛ بقیه همان تصویر */
  function answerMedia(u) { return /\.(m4a|webm|ogg|mp3|aac|wav)(\?|$)/i.test(String(u)) ? el('audio', {src: u, controls: 'controls', preload: 'none'}) : el('img', {src: u, onclick: function () { lightbox(u); }}); }
  /* V259.5 — مورد ستون راست جورکردنی با حرف (الف، ب…) مثل صفحهٔ دانش‌آموز و اپ */
  function ABL(i) { return ['الف', 'ب', 'ج', 'د', 'ه', 'و', 'ز', 'ح', 'ط', 'ی'][i] || fa(i + 1); }
  var TYPE_LABEL = {multiple: 'چندگزینه‌ای', truefalse: 'صحیح/غلط', fill: 'جای‌خالی', numeric: 'عددی', matching: 'جورکردنی', essay: 'تشریحی', long: 'تشریحی'};
  function qt(t) { var x = S.qType(t); return x === 'long' ? 'essay' : x; }
  function num(v, d) { var n = Number(v); return isFinite(n) ? n : (d || 0); }
  function chk(raw) { if (raw && raw.error) throw new Error(String(raw.error)); return raw; }

  /* ================================================================ تصحیح */
  async function gradingPage(c, arg) {
    arg = arg || {};
    if (arg.examId) return gradingExam(c, arg.examId, arg.tab || 'grading');
    S.loading(c);
    try {
      var exams = await S.select('exams', 'select=id,title,subject,total_score,created_at,is_open&teacher_id=eq.' + encodeURIComponent(S.user().id) + '&order=created_at.desc');
      var counts = {};
      try { var ans = await S.select('answers', 'select=exam_id,graded'); (ans || []).forEach(function (a) { var k = counts[a.exam_id] || (counts[a.exam_id] = {n: 0, g: 0}); k.n++; if (a.graded) k.g++; }); } catch (e) {}
      c.innerHTML = '';
      /* V148 — فیلتر کارت‌های «مانده» (فقط آزمون‌های دارای پاسخ در انتظار) و «پاسخ» (فقط تصحیح‌شده‌ها)، مثل اپ */
      var filt = arg.filter || '', defTab = arg.tab || '';
      if (filt === 'pending') exams = exams.filter(function (x) { var k = counts[x.id]; return k && k.n > k.g; });
      if (filt === 'graded') exams = exams.filter(function (x) { var k = counts[x.id]; return k && k.g > 0; });
      var headTitle = filt === 'pending' ? '⏳ مانده (در انتظار تصحیح)' : filt === 'graded' ? '✅ پاسخ‌های تصحیح‌شده' : defTab === 'attendance' ? '👥 حضور و وضعیت زنده آزمون‌ها' : defTab === 'monitor' ? '🛡 گزارش نظارتی آزمون‌ها' : defTab === 'analysis' ? '📈 تحلیل کیفیت سؤال‌های آزمون‌ها' : defTab === 'feedback' ? '💬 بانک بازخورد معلم' : '✅ تصحیح و بازخورد';
      var card = el('div', {class: 'card'}, [el('h3', {text: headTitle})]);
      if (defTab === 'feedback') {
        var fbBody = el('div'); c.appendChild(fbBody);
        tabFeedbackBank(fbBody, {refresh: function () { gradingPage(c, arg); }});
        return;
      }
      if (!exams.length) { card.appendChild(S.emptyBox('📝', filt === 'pending' ? 'پاسخی در انتظار تصحیح نیست.' : filt === 'graded' ? 'هنوز پاسخی تصحیح نشده است.' : 'هنوز آزمونی نساخته‌اید.')); c.appendChild(card); return; }
      var mainActLabel = defTab === 'attendance' ? 'حضور و وضعیت زنده' : defTab === 'monitor' ? 'گزارش نظارتی' : defTab === 'analysis' ? 'تحلیل سؤال‌ها' : 'تصحیح';
      card.appendChild(el('table', {class: 'tbl'}, [
        el('thead', {}, [el('tr', {}, ['آزمون', 'درس', 'بارم', 'پاسخ‌ها', 'تصحیح‌شده', ''].map(function (h) { return el('th', {text: h}); }))]),
        el('tbody', {}, exams.map(function (x) { var k = counts[x.id] || {n: 0, g: 0}; var pend = k.n - k.g; return el('tr', {}, [el('td', {html: '<b>' + esc(x.title) + '</b>'}), el('td', {text: x.subject || '—'}), el('td', {text: fa(S.fmtScore(x.total_score))}), el('td', {text: fa(k.n)}),
          el('td', {}, [el('span', {class: 'chip ' + (pend ? 'warn' : 'ok'), text: fa(k.g) + ' / ' + fa(k.n) + (pend ? ' (' + fa(pend) + ' در انتظار)' : '')})]),
          el('td', {}, [el('div', {class: 'acts'}, [el('button', {class: 'btn sm', text: mainActLabel, onclick: function () { S.go('grading', {examId: x.id, tab: defTab || 'grading'}); }}), defTab !== 'attendance' ? el('button', {class: 'btn light sm', text: 'حضور', onclick: function () { S.go('grading', {examId: x.id, tab: 'attendance'}); }}) : null])])]); }))
      ]));
      c.appendChild(card);
    } catch (e) { S.showErr(c, e); }
  }
  async function gradingExam(c, examId, tab) {
    S.loading(c);
    try {
      var r = await Promise.all([S.api.examDetail(examId), S.select('answers', 'select=*&exam_id=eq.' + encodeURIComponent(examId) + '&order=submitted_at.desc')]);
      var exam = r[0], answers = r[1] || [];
      var keys = {}; (Array.isArray(exam.__answers) ? exam.__answers : []).forEach(function (k, i) { if (k && typeof k === 'object') keys[k.i != null ? k.i : i] = k; });
      var questions = (Array.isArray(exam.questions) ? exam.questions : []).map(function (q, i) { var k=keys[i]||{};var ps=Array.isArray(q.assessmentParts)?q.assessmentParts.map(function(p,pi){return Object.assign({},p,{rubric:(k.partRubrics||[])[pi]||''});}):[];return Object.assign({}, q, {rubric:q.rubric||k.rubric||'', assessmentParts:ps,__key:k, __type: qt(q.type)}); });
      c.innerHTML = '';
      var head = el('div', {class: 'row', style: 'margin-bottom:12px'}, [el('button', {class: 'btn light sm', text: '→ همهٔ آزمون‌ها', onclick: function () { S.go('grading'); }}), el('h2', {class: 'grow', style: 'margin:0;font-size:18px', text: exam.title}), el('span', {class: 'chip', text: 'بارم ' + fa(S.fmtScore(exam.total_score))}), el('span', {class: 'chip', text: fa(answers.length) + ' پاسخ'})]);
      c.appendChild(head);
      var tabs = el('div', {class: 'tabs'}, [['grading', '✅ تصحیح'], ['question', '📋 تصحیح سؤال‌به‌سؤال'], ['attendance', '👥 حضور و وضعیت زنده'], ['monitor', '🛡 گزارش نظارتی'], ['analysis', '📈 تحلیل سؤال‌ها'], ['feedback', '💬 بانک بازخورد'], ['appeals', '⚖️ اعتراض‌ها'], ['history', '🧾 تاریخچهٔ نمره'], ['similarity', '🔍 شباهت پاسخ‌ها'], ['timing', '⏱ زمان‌بندی']].map(function (t) { return el('button', {class: tab === t[0] ? 'on' : '', text: t[1], onclick: function () { S.go('grading', {examId: examId, tab: t[0]}); }}); }));
      c.appendChild(tabs);
      var body = el('div'); c.appendChild(body);
      var ctx = {exam: exam, questions: questions, answers: answers, examId: examId, refresh: function () { gradingExam(c, examId, tab); }};
      if (tab === 'grading') tabGrading(body, ctx);
      else if (tab === 'question') tabByQuestion(body, ctx);
      else if (tab === 'attendance') tabAttendance(body, ctx);
      else if (tab === 'monitor') tabMonitor(body, ctx);
      else if (tab === 'analysis') tabAnalysis(body, ctx);
      else if (tab === 'appeals') tabAppeals(body, ctx);
      else if (tab === 'history') tabHistory(body, ctx);
      else if (tab === 'similarity') tabSimilarity(body, ctx);
      else if (tab === 'timing') tabTiming(body, ctx);
      else tabFeedbackBank(body, ctx);
    } catch (e) { S.showErr(c, e); }
  }
  /* V253.6 — متن سؤال/گزینه/پاسخ در تصحیح و کارنامه با همان موتور فرمول صفحهٔ آزمون رندر می‌شود (نه متن خام $...$) */
  function richEl(tag, cls, text, style) {
    var raw = String(text || '');
    var node = el(tag, {class: (cls ? cls + ' ' : '') + 'math-rich', style: style || null, text: raw.replace(/%%FIG:[\s\S]*?%%/g, '[شکل]')});
    var ST = window.SiteStudent;
    if (ST && ST.richHtml && (/[$%]|\\/.test(raw) || (window.SiteCode && window.SiteCode.hasFence(raw)))) { /* V348 — بلوک کد */ if (ST.mathCss) ST.mathCss(); ST.richHtml(raw).then(function (h) { node.innerHTML = h; node.classList.add('rendered'); if (ST.fitMath) ST.fitMath(node); }).catch(function () {}); }
    return node;
  }
  function correctText(q) {
    var k = q.__key || {};
    switch (q.__type) {
      case 'multiple': var ci = k.correctOption != null ? k.correctOption : q.correctIndex; return ci != null && (q.options || [])[ci] != null ? (['الف', 'ب', 'ج', 'د', 'ه', 'و', 'ز', 'ح'][ci] || fa(ci + 1)) + ') ' + q.options[ci] : '—';
      case 'truefalse': return k.correctAnswer === true || k.correctAnswer === 'true' ? 'صحیح' : 'غلط';
      case 'fill': return (k.accept || []).join(' یا ') || '—';
      case 'numeric': return k.answer != null ? String(k.answer) + (k.tolerance && Number(k.tolerance) ? ' ± ' + k.tolerance : '') : '—';
      case 'matching': var m = k.matchAnswer || {}; return Object.keys(m).sort(function (a, b) { return a - b; }).map(function (l) { return fa(Number(l) + 1) + ' ← ' + ABL(Number(m[l])); }).join('، ') || '—';
      default: return null;
    }
  }
  function evaluateConstructionResponse(q, r) {
    var k = q.__key || {}, targets = Array.isArray(k.constructionTargets) ? k.constructionTargets : [], constraints = Array.isArray(k.constructionConstraints) ? k.constructionConstraints : [];
    if (!targets.length && !constraints.length) return null;
    var pts = {}, angles = [];
    try {
      var parsed = typeof r === 'string' ? JSON.parse(r || '{}') : (r || {});
      Object.keys(parsed || {}).forEach(function (key) {
        if (key === '_angles') {
          if (Array.isArray(parsed[key])) angles = parsed[key].map(String).filter(Boolean);
          else if (parsed[key] && typeof parsed[key] === 'object') angles = Object.keys(parsed[key]).filter(Boolean);
        } else if (parsed[key] && typeof parsed[key] === 'object' && isFinite(Number(parsed[key].x)) && isFinite(Number(parsed[key].y))) pts[key] = {x: Number(parsed[key].x), y: Number(parsed[key].y)};
      });
    } catch (_) {}
    var earned = 0, max = 0, items = [];
    function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
    function angDeg(a, v, c) { var ux=a.x-v.x,uy=a.y-v.y,vx=c.x-v.x,vy=c.y-v.y,nu=Math.hypot(ux,uy),nv=Math.hypot(vx,vy); if(nu<1e-6||nv<1e-6)return null; return Math.acos(Math.max(-1,Math.min(1,(ux*vx+uy*vy)/(nu*nv))))*180/Math.PI; }
    function lineAng(a,b,c,d){ var ux=b.x-a.x,uy=b.y-a.y,vx=d.x-c.x,vy=d.y-c.y,nu=Math.hypot(ux,uy),nv=Math.hypot(vx,vy); if(nu<1e-6||nv<1e-6)return null; return Math.acos(Math.min(1,Math.abs((ux*vx+uy*vy)/(nu*nv))))*180/Math.PI; }
    targets.forEach(function (t) {
      var w = Math.max(0, Number(t.score) || 0), p = pts[t.label], tol = Math.max(0, Number(t.tolerance) || 0);
      max += w;
      if (p) {
        var d = dist(p, {x: Number(t.x) || 0, y: Number(t.y) || 0}), ok = d <= tol + 1e-6;
        if (ok) earned += w;
        items.push((ok ? '✓ ' : '✕ ') + t.label + ' (' + p.x.toFixed(1) + ',' + p.y.toFixed(1) + ') [Δ=' + d.toFixed(2) + ']');
      } else items.push('✕ ' + t.label + ': ثبت‌نشده');
    });
    constraints.forEach(function (c) {
      var w = Math.max(0, Number(c.score) || 0), ps = Array.isArray(c.points) ? c.points : [], tol = Math.max(0.05, Number(c.tolerance) || 0.5), tv = Number(c.value != null ? c.value : c.targetValue) || 0, ok = false, txt = c.label || c.type;
      max += w;
      if (c.type === 'distance' && ps.length >= 2 && pts[ps[0]] && pts[ps[1]]) { var d1 = dist(pts[ps[0]], pts[ps[1]]); ok = d1 >= 0.1 && Math.abs(d1 - tv) <= tol + 1e-6; txt = (c.label || ('|' + ps[0] + ps[1] + '|=' + tv)) + ': ' + d1.toFixed(2); }
      else if (c.type === 'equal_length' && ps.length >= 4 && pts[ps[0]] && pts[ps[1]] && pts[ps[2]] && pts[ps[3]]) { var diff = Math.abs(dist(pts[ps[0]], pts[ps[1]]) - dist(pts[ps[2]], pts[ps[3]])); ok = dist(pts[ps[0]], pts[ps[1]]) >= 0.1 && diff <= tol + 1e-6; txt = (c.label || ('|' + ps[0] + ps[1] + '|=|' + ps[2] + ps[3] + '|')) + ': Δ=' + diff.toFixed(2); }
      else if (c.type === 'midpoint' && ps.length >= 3 && pts[ps[0]] && pts[ps[1]] && pts[ps[2]]) { var mErr = Math.hypot(pts[ps[0]].x - (pts[ps[1]].x + pts[ps[2]].x) / 2, pts[ps[0]].y - (pts[ps[1]].y + pts[ps[2]].y) / 2); ok = dist(pts[ps[1]], pts[ps[2]]) >= 0.1 && mErr <= tol + 1e-6; txt = (c.label || (ps[0] + ' وسط ' + ps[1] + ps[2])) + ': ' + mErr.toFixed(2); }
      else if (c.type === 'angle' && ps.length >= 3 && pts[ps[0]] && pts[ps[1]] && pts[ps[2]]) { var ag = angDeg(pts[ps[0]], pts[ps[1]], pts[ps[2]]); ok = ag != null && Math.abs(ag - tv) <= tol + 1e-6; txt = (c.label || ('∠' + ps.slice(0,3).join('') + '=' + tv + '°')) + ': ' + (ag != null ? ag.toFixed(1) + '°' : 'نامعتبر'); }
      else if (c.type === 'collinear' && ps.length >= 3 && pts[ps[0]] && pts[ps[1]] && pts[ps[2]]) { var b0 = dist(pts[ps[0]], pts[ps[1]]); if (b0 >= 0.1 && dist(pts[ps[1]], pts[ps[2]]) >= 0.1) { var hd = Math.abs((pts[ps[1]].x-pts[ps[0]].x)*(pts[ps[2]].y-pts[ps[0]].y)-(pts[ps[1]].y-pts[ps[0]].y)*(pts[ps[2]].x-pts[ps[0]].x))/b0; ok = hd <= tol + 1e-6; txt = (c.label || ('هم‌خطی ' + ps.slice(0,3).join(','))) + ': ' + hd.toFixed(2); } }
      else if (c.type === 'perpendicular' && ps.length >= 4 && pts[ps[0]] && pts[ps[1]] && pts[ps[2]] && pts[ps[3]]) { var la = lineAng(pts[ps[0]], pts[ps[1]], pts[ps[2]], pts[ps[3]]); ok = la != null && Math.abs(90 - la) <= tol + 1e-6; txt = (c.label || (ps[0]+ps[1]+'⊥'+ps[2]+ps[3])) + ': ' + (la != null ? la.toFixed(1) + '°' : 'نامعتبر'); }
      else if (c.type === 'parallel' && ps.length >= 4 && pts[ps[0]] && pts[ps[1]] && pts[ps[2]] && pts[ps[3]]) { var lp = lineAng(pts[ps[0]], pts[ps[1]], pts[ps[2]], pts[ps[3]]); ok = lp != null && lp <= tol + 1e-6; txt = (c.label || (ps[0]+ps[1]+'∥'+ps[2]+ps[3])) + ': ' + (lp != null ? lp.toFixed(1) + '°' : 'نامعتبر'); }
      if (ok) earned += w;
      items.push((ok ? '✓ ' : '✕ ') + txt);
    });
    var s = num(q.score), scaled = max > 0 ? Math.round(Math.min(s, s * earned / max) * 100) / 100 : 0;
    return {score: scaled, earnedRaw: earned, maxRaw: max, summary: items.join(' · '), angles: angles};
  }
  function responseText(q, r) {
    if (r == null || r === '') return null;
    if(q.__type==='essay'&&q.mode==='proof'&&Array.isArray(q.assessmentParts)){
      try{var proof=typeof r==='string'?JSON.parse(r):r;return q.assessmentParts.map(function(p){var v=(proof.parts||{})[p.id]||{};return (p.label||'گام')+': '+(v.answer||'')+(p.requiresReason?' — دلیل: '+(v.reason||''):'');}).join(' · ');}catch(_){return String(r);}
    }
    if (q.__type === 'essay' && (q.mode === 'construct' || (q.__key && (Array.isArray(q.__key.constructionTargets) || Array.isArray(q.__key.constructionConstraints))))) {
      try {
        var pts=typeof r==='string'?JSON.parse(r):r, labels=Array.from(new Set([].concat((q.constructionLabels||[]), ((q.__key&&q.__key.constructionTargets)||[]).map(function(t){return t.label;}), Object.keys(pts||{}).filter(function(x){return x!=='_angles';}))));
        var partsTxt=labels.map(function(lb){var p=pts[lb];return p&&isFinite(Number(p.x))&&isFinite(Number(p.y))?(lb+': ('+fa(Number(p.x).toFixed(2))+', '+fa(Number(p.y).toFixed(2))+')'):(lb+': ثبت‌نشده');});
        var angKeys=Array.isArray(pts._angles)?pts._angles:(pts._angles&&typeof pts._angles==='object'?Object.keys(pts._angles):[]);
        if(angKeys.length)partsTxt.push('زاویه‌ها: '+angKeys.map(function(a){return '∠'+a;}).join('، '));
        return partsTxt.join(' · ');
      } catch (_) { return String(r); }
    }
    switch (q.__type) {
      case 'multiple': var i = Number(r); return (q.options || [])[i] != null ? (['الف', 'ب', 'ج', 'د', 'ه', 'و', 'ز', 'ح'][i] || fa(i + 1)) + ') ' + q.options[i] : String(r);
      case 'truefalse': return r === true || r === 'true' ? 'صحیح' : 'غلط';
      case 'matching': if (typeof r !== 'object') return String(r); return Object.keys(r).sort(function (a, b) { return a - b; }).map(function (l) { return fa(Number(l) + 1) + ' ← ' + ABL(Number(r[l])); }).join('، ');
      default: return String(r);
    }
  }
  /* پیشنهاد نمرهٔ خودکار (فقط پیشنهاد؛ نمرهٔ نهایی را معلم ذخیره می‌کند — تأیید گروهی با approve_auto_grades سرور) */
  /* V335.37 — one bounded policy for suggestions and every save path. */
  function scoreFloor(q, negativeMarking) {
    if (q.assessmentParts && q.assessmentParts.length) return 0;
    return ['multiple','truefalse'].indexOf(q.__type) >= 0 ? -Math.max(0,num(negativeMarking))*Math.max(0,num(q.score)) : 0;
  }
  function validateScore(raw, q, negativeMarking) {
    var text = String(en(String(raw == null ? '' : raw))).trim().replace(/−/g,'-');
    var v = text === '' ? NaN : Number(text), lo = scoreFloor(q,negativeMarking);
    if (!isFinite(v) || v < lo - 1e-8 || v > num(q.score)) throw new Error('نمرهٔ سؤال خارج از بازهٔ مجاز است ('+lo+' تا '+q.score+').');
    return v;
  }
  function autoScore(q, r, negativeMarking) {
    var g = autoScoreBase(q,r), lo = scoreFloor(q,negativeMarking);
    if (g === 0 && lo < 0 && r != null && String(r).trim() !== '') return lo;
    return g;
  }
  function autoScoreBase(q, r) {
    var k = q.__key || {}, s = num(q.score);
    if (q.__type === 'essay' && ((Array.isArray(k.constructionTargets) && k.constructionTargets.length) || (Array.isArray(k.constructionConstraints) && k.constructionConstraints.length))) {
      if (r == null || r === '') return 0;
      var ev = evaluateConstructionResponse(q, r);
      return ev ? ev.score : 0;
    }
    if (r == null || r === '') return q.__type === 'essay' ? null : 0;
    switch (q.__type) {
      case 'multiple': var ci = k.correctOption != null ? k.correctOption : q.correctIndex; return ci != null ? (Number(r) === Number(ci) ? s : 0) : null;
      case 'truefalse': if (!Object.prototype.hasOwnProperty.call(k,'correctAnswer')) return null; return (r === true || r === 'true') === (k.correctAnswer === true || k.correctAnswer === 'true') ? s : 0;
      case 'fill': var acc = (k.accept || []).map(function (x) { return k.caseSensitive ? String(x).trim() : String(x).trim().toLowerCase(); }); var v = k.caseSensitive ? String(r).trim() : String(r).trim().toLowerCase(); return acc.length ? (acc.indexOf(v) >= 0 ? s : 0) : null;
      case 'numeric': var a = parseFloat(k.answer), t = parseFloat(k.tolerance) || 0, x = parseFloat(en(String(r))); return isFinite(a) ? (isFinite(x) && Math.abs(x - a) <= t ? s : 0) : null;
      case 'matching': var m = k.matchAnswer || {}, ks = Object.keys(m); if (!ks.length || typeof r !== 'object') return null; var ok = 0; ks.forEach(function (l) { if (Number(r[l]) === Number(m[l])) ok++; }); return Math.round(s * ok / ks.length * 100) / 100;
      default: return null;
    }
  }
  async function tabGrading(body, ctx) {
    /* V354 — تصحیح ناشناس: نام پنهان و ترتیب درهم (فقط در رابط) */
    var answers = applyBlind(ctx.answers), questions = ctx.questions;
    if (!answers.length) return body.appendChild(S.emptyBox('🗂', 'هنوز پاسخی برای این آزمون ارسال نشده است.'));
    body.appendChild(blindToggle(ctx));
    /* V355 — کلیدواژه‌های راهنمای تصحیح تشریحی (فقط پیشنهاد، نه نمرهٔ خودکار) */
    var kwByQ = {};
    async function loadKeywords() {
      try {
        var rows = chk(await S.rpcObj('native_essay_keywords_v355', {p_exam: ctx.examId})) || [];
        kwByQ = {};
        rows.forEach(function (r) {
          if (r.part_key) return;
          (kwByQ[r.question_index] = kwByQ[r.question_index] || []).push({keyword: r.keyword, weight: Number(r.weight)});
        });
      } catch (e) { kwByQ = {}; }
    }
    await loadKeywords();
    /* V356 — مشخصات و چک‌لیست تصحیح کد (فاز صفر، بدون اجرای کد) */
    var codeState = {specs: [], tests: [], checks: {}};
    async function loadCodeSpecs() {
      try {
        var d = chk(await S.rpcObj('native_code_spec_get_v356', {p_exam: ctx.examId})) || {};
        codeState.specs = d.specs || []; codeState.tests = d.tests || [];
        var rows = chk(await S.rpcObj('native_code_checks_v356', {p_exam: ctx.examId})) || [];
        codeState.checks = {};
        rows.forEach(function (r) {
          var k = r.answer_id + ':' + r.question_index;
          (codeState.checks[k] = codeState.checks[k] || {})[r.test_id] = {passed: r.passed, actual: r.actual};
        });
      } catch (e) { codeState = {specs: [], tests: [], checks: {}}; }
    }
    await loadCodeSpecs();
    body.appendChild(el('div', {class: 'row', style: 'margin-bottom:8px;gap:6px;flex-wrap:wrap'}, [
      el('button', {class: 'btn light sm', text: '🔑 کلیدواژه‌های تصحیح تشریحی', onclick: function () { keywordEditor(ctx, loadKeywords); }}),
      el('button', {class: 'btn light sm', text: ' موارد آزمون کد', onclick: function () { codeSpecEditor(ctx, loadCodeSpecs); }})]));
    var pend = answers.filter(function (a) { return !a.graded; }).length;
    body.appendChild(el('div', {class: 'row', style: 'margin-bottom:10px'}, [
      el('span', {class: 'muted', text: fa(pend) + ' پاسخ در انتظار تصحیح'}), el('span', {class: 'grow'}),
      el('button', {class: 'btn soft sm', text: '⚡ تأیید نمره‌های خودکار (سؤال‌های عینی)', onclick: async function () { try { chk(await S.rpcObj('exam_autograde_info', {p_exam: ctx.examId})); if (!(await S.confirmDlg('تأیید نمره‌های خودکار', 'سؤال‌های تستی همهٔ پاسخ‌ها خودکار نمره می‌گیرند؛ اگر آزمون سؤال تشریحی داشته باشد فقط همان‌ها برای تصحیح می‌مانند. ادامه؟' /* V270 */, 'تأیید'))) return; var ar = chk(await S.rpcObj('approve_auto_grades', {p_exam: ctx.examId, p_mode: 'auto_only'})); /* V260.8 — پیام بر اساس نتیجهٔ واقعی سرور */ toast(ar.count ? fa(ar.count) + ' پاسخ به‌صورت خودکار نمره‌گذاری و تأیید شد.' : ar.prefilled ? 'نمرهٔ سؤال‌های تستی ' + fa(ar.prefilled) + ' پاسخ ثبت شد؛ فقط سؤال تشریحی ' + fa((ar.essay_questions || []).join('، ')) + ' مانده: در تب «تصحیح سؤال‌به‌سؤال» نمره بدهید و «نهایی‌سازی» را بزنید.' /* V270 */ : 'پاسخ تازه‌ای برای تأیید خودکار نبود.', 'ok'); ctx.refresh(); } catch (e) { if (!(e && e.requested)) toast(errMsg(e), 'err'); } }})
    ]));
    var list = el('div', {class: 'g-list'}), detail = el('div', {class: 'g-detail card'});
    var sel = null;
    function drawList() {
      list.innerHTML = '';
      answers.forEach(function (a) { list.appendChild(el('div', {class: 'g-item' + (sel === a ? ' on' : ''), onclick: function () { sel = a; drawList(); drawDetail(); }}, [el('div', {class: 'grow'}, [el('b', {text: a.student_name || 'دانش‌آموز'}), el('div', {class: 'muted', style: 'font-size:12px', text: S.fmtDate(a.submitted_at) + (a.attempt_no > 1 ? ' · تلاش ' + fa(a.attempt_no) : '')})]), el('span', {class: 'chip ' + (a.graded ? 'ok' : 'warn'), text: a.graded ? fa(S.fmtScore(a.total_grade)) + ' / ' + fa(S.fmtScore(ctx.exam.total_score)) : 'در انتظار'})])); });
    }
    async function drawDetail() {
      detail.innerHTML = '';
      var a = sel; if (!a) return detail.appendChild(el('div', {class: 'empty', text: 'یک پاسخ را از فهرست انتخاب کنید.'}));
      var responses = Array.isArray(a.responses) ? a.responses : [], grades = Array.isArray(a.grades) ? a.grades.slice() : [], imgs = a.response_images || {};
      var inputs = [], stepScoreInputs = {}, stepFeedbackInputs = {};
      detail.appendChild(el('div', {class: 'row', style: 'margin-bottom:8px'}, [el('h3', {class: 'grow', style: 'margin:0', text: a.student_name || 'دانش‌آموز'}), a.graded ? el('button', {class: 'btn light sm', text: 'برداشتن تأیید', onclick: async function () { try { chk(await S.rpcObj('unapprove_grade', {p_answer: a.id})); toast('تأیید برداشته شد.', 'ok'); ctx.refresh(); } catch (e) { if (!(e && e.requested)) toast(errMsg(e), 'err'); } }}) : null]));
      var shownQ = a.meta && typeof a.meta === 'object' && Array.isArray(a.meta.shown_q) && a.meta.shown_q.length ? a.meta.shown_q : null; /* V255 — پیک تصادفی */
      var maxScore = shownQ && isFinite(Number(a.meta.max_score)) && Number(a.meta.max_score) > 0 ? Number(a.meta.max_score) : Number(ctx.exam.total_score);
      if (shownQ) detail.appendChild(el('div', {class: 'muted', style: 'font-size:12px;margin-bottom:6px', text: 'پیک تصادفی: این دانش‌آموز ' + fa(shownQ.length) + ' سؤال از ' + fa(questions.length) + ' سؤال را دیده است؛ فقط همان‌ها نمایش داده می‌شوند.'}));
      questions.forEach(function (q, i) {
        var r = responses[i], auto = autoScore(q, r, ctx.exam.neg_marking), cur = grades[i] != null ? grades[i] : (auto != null ? auto : '');
        if (shownQ && shownQ.indexOf(i) < 0) { var hid = el('input', {type: 'hidden', value: 0}); hid.value = '0'; inputs.push(hid); return; }
        var structuredParts = q.assessmentParts && q.assessmentParts.length; var structuredProof = q.__type==='essay' && q.mode==='proof' && structuredParts;
        var inp = el('input', {type: structuredParts?'hidden':'number', step: 'any', min: scoreFloor(q,ctx.exam.neg_marking), max: q.score, value: cur, style: 'width:90px;border:1px solid var(--line);border-radius:8px;padding:6px;direction:ltr'});
        inputs.push(inp);
        if(structuredParts){inp.value=q.assessmentParts.reduce(function(total,part,pi){var pv=(a.part_grades||{})[i+':'+pi];return total+(pv==null?0:num(pv));},0);}
        var rt = responseText(q, r), ct = correctText(q), qi = imgs[q.id] || imgs[String(i)] || [];
        var geoEval = evaluateConstructionResponse(q, r);
        var box = el('div', {class: 'g-q'}, [
          el('div', {class: 'row'}, [el('b', {text: 'سؤال ' + fa(i + 1)}), el('span', {class: 'chip', text: TYPE_LABEL[q.__type]}), el('span', {class: 'grow'}), el('span', {class: 'muted', style: 'font-size:12px', text: 'از ' + fa(S.fmtScore(q.score))}), structuredParts?el('span',{class:'chip',text:'جمع زیربخش‌ها'}):inp,
            auto != null ? el('button', {class: 'btn light sm', title: 'نمرهٔ پیشنهادی', text: '⚡ ' + fa(S.fmtScore(auto)), onclick: function () { inp.value = auto; sum(); }}) : null,
            el('button', {class: 'btn light sm', text: 'کامل', onclick: function () { if (structuredParts) q.assessmentParts.forEach(function (part, pi) { if (stepScoreInputs[i + ':' + pi]) stepScoreInputs[i + ':' + pi].value = part.score; }); inp.value = q.score; sum(); }}),
            el('button', {class: 'btn light sm', text: '۰', onclick: function () { if (structuredParts) q.assessmentParts.forEach(function (_, pi) { if (stepScoreInputs[i + ':' + pi]) stepScoreInputs[i + ':' + pi].value = 0; }); inp.value = 0; sum(); }})]),
          q.sectionTitle ? el('div', {class:'chip brand', text:q.sectionTitle}) : null,
          richEl('div', 'g-qtext', q.text),
          q.rubric ? el('div', {class:'card', style:'padding:8px;margin:6px 0;background:var(--soft)'}, [el('b',{text:'راهنمای نمره‌دهی دبیر: '}),el('span',{text:q.rubric})]) : null,
          structuredParts ? (function(){var pw=el('div',{class:'card',style:'padding:8px;margin:6px 0;background:var(--soft)'});if(q.proofAssumptions)pw.appendChild(el('div',{text:'فرض‌ها: '+q.proofAssumptions}));if(q.proofGoal)pw.appendChild(el('div',{text:'خواسته: '+q.proofGoal}));var raw={};if(structuredProof){try{raw=JSON.parse(typeof r==='string'?r:String(r||'{}')).parts||{};}catch(_){}}else{String(r||'').split('\n').forEach(function(line,idx){if(q.assessmentParts[idx])raw[q.assessmentParts[idx].id]={answer:line};});}q.assessmentParts.forEach(function(part,pi){var key=i+':'+pi, existing=(a.part_grades||{})[key], existingFb=(a.part_feedback||{})[key]||'',entry=raw[part.id]||{};var card=el('div',{class:'card',style:'padding:7px;margin:5px 0'});card.appendChild(el('b',{text:(part.label||fa(pi+1))+': '+(part.prompt||'')}));if(part.rubric)card.appendChild(el('div',{class:'muted',text:'معیار: '+part.rubric}));card.appendChild(el('div',{text:(structuredProof?'نتیجه: ':'پاسخ: ')+(entry.answer||'—')}));if(part.requiresReason)card.appendChild(el('div',{text:'دلیل: '+(entry.reason||'—')}));var si=el('input',{type:'number',step:'0.25',min:0,max:part.score,value:existing==null?0:existing,style:'width:100px'});stepScoreInputs[key]=si;si.addEventListener('input',function(){var total=0;q.assessmentParts.forEach(function(_,j){total+=num(stepScoreInputs[i+':'+j]&&stepScoreInputs[i+':'+j].value);});inp.value=total;sum();});card.appendChild(el('label',{class:'muted',text:'نمره از '+S.fmtScore(part.score)}));card.appendChild(si);var fi=el('textarea',{rows:2,placeholder:'بازخورد همین گام'});fi.value=existingFb;stepFeedbackInputs[key]=fi;card.appendChild(fi);pw.appendChild(card);});return pw;})() : null,
          geoEval ? el('div',{class:'card',style:'padding:8px;margin:6px 0;background:var(--soft)'},[el('b',{text:q.constructionPrompt||'ارزیابی هندسی نقاط و شرط‌ها'}),el('div',{class:'muted',text:geoEval.summary}),el('div',{style:'margin-top:4px;font-weight:700',text:'نمرهٔ پیشنهادی هندسی: '+fa(S.fmtScore(geoEval.score))+' از '+fa(S.fmtScore(q.score))})]) : null,
          el('div', {class: 'g-resp'}, [el('span', {class: 'muted', text: 'پاسخ دانش‌آموز: '}), rt != null ? richEl('span', auto == null ? '' : (auto >= num(q.score) ? 'ok-t' : (auto > 0 ? 'warn-t' : 'err-t')), rt) : el('i', {class: 'muted', text: 'بدون پاسخ'})]),
          ct ? el('div', {class: 'g-resp muted', style: 'font-size:13px'}, [el('span', {text: 'پاسخ درست: '}), richEl('span', '', ct)]) : null,
          qi.length ? el('div', {class: 'st-imgs'}, qi.map(function (u) { return answerMedia(u); })) : null
        ]);
        /* V355 — دستیار کلیدواژه‌ای: پیشنهاد نمره، نه اعمال خودکار */
        var SIM = window.ExamSimilarity;
        var kws = kwByQ[i];
        if (SIM && kws && kws.length && !structuredParts && q.__type === 'essay') {
          var res = SIM.essayAssist(kws, String(responseText(q, r) || ''), Number(q.score) || 0);
          var panel = el('div', {class: 'card', style: 'padding:8px;margin-top:6px;background:var(--soft)'}, [
            el('div', {class: 'row'}, [
              el('b', {class: 'grow', style: 'font-size:13px', text: 'دستیار تصحیح — پیشنهاد: ' + S.fmtScore(res.suggested) + ' از ' + S.fmtScore(Number(q.score) || 0)}),
              el('button', {class: 'btn light sm', text: 'اعمال پیشنهاد', onclick: function () { inp.value = res.suggested; inp.dispatchEvent(new Event('input', {bubbles: true})); toast('پیشنهاد در کادر نمره گذاشته شد؛ ذخیره با خود شماست.', 'ok'); }})]),
            el('div', {class: 'muted', style: 'font-size:12px;margin-top:4px',
              text: 'آمده (' + fa(res.matched.length) + '): ' + (res.matched.join('، ') || '—')}),
            el('div', {class: 'muted', style: 'font-size:12px',
              text: 'نیامده (' + fa(res.missing.length) + '): ' + (res.missing.join('، ') || '—')})]);
          box.appendChild(panel);
        }
        /* V356 — چک‌لیست کد؛ فقط پیشنهاد نمره، بدون اجرای کد */
        if (window.ExamCodeGrade && isCodeQ(q, r) && !structuredParts) {
          var cgPanel = codeChecklistPanel(ctx, q, i, a, r, inp, codeState);
          if (cgPanel) box.appendChild(cgPanel);
        }
        detail.appendChild(box);
      });
      var fb = el('textarea', {rows: 2, style: 'width:100%;border:1px solid var(--line);border-radius:10px;padding:8px', placeholder: 'بازخورد به دانش‌آموز (اختیاری)'}); fb.value = a.feedback || '';
      /* V314.0 — مهرها و برچسب‌های تشویقی تصویری ویژهٔ دورهٔ ابتدایی؛ V335.1 — نمایش کامل بدون برش وسط کلمه */
      var stampRow = el('div', {class: 'row', style: 'flex-wrap:wrap;gap:6px;margin:6px 0'});
      [
        '🌟 آفرین قهرمان! خیلی خوب درخشیدی',
        '🏆 ستارهٔ طلایی برای دقت و تلاش عالی',
        '🎨 پاسخ و ترسیم بسیار تمیز و خلاقانه',
        '🦋 تلاش بسیار خوب؛ همین مسیر زیبا را ادامه بده',
        '📚 پیشرفت عالی نسبت به آزمون‌های قبل!',
        '💪 با کمی تمرین بیشتر عالی می‌شوی'
      ].forEach(function (st) {
        stampRow.appendChild(el('button', {class: 'chip', style: 'cursor:pointer;white-space:normal;text-align:right;height:auto;line-height:1.5', text: st, title: st, onclick: function () { fb.value = (fb.value ? fb.value.trim() + ' — ' : '') + st; }}));
      });
      var fbBank = el('div', {class: 'row', style: 'flex-wrap:wrap;gap:6px;margin:6px 0'});
      fbList().then(function (list) { (list || []).slice(0, 12).forEach(function (p) { fbBank.appendChild(el('button', {class: 'chip', style: 'cursor:pointer;white-space:normal;text-align:right;height:auto;line-height:1.5', text: p.text, title: p.text, onclick: function () { fb.value = (fb.value ? fb.value + ' ' : '') + p.text; }})); }); }).catch(function () {});
      var total = el('b');
      function sum() { var s = 0; inputs.forEach(function (x) { s += num(x.value); }); total.textContent = 'جمع: ' + fa(S.fmtScore(Math.max(0,s))) + ' از ' + fa(S.fmtScore(maxScore)) + (s < 0 ? ' (جمع خام: '+fa(S.fmtScore(s))+')' : ''); }
      inputs.forEach(function (x) { x.addEventListener('input', sum); }); sum();
      detail.appendChild(el('div', {class: 'field', style: 'margin-top:12px'}, [el('label', {text: 'بازخورد'}), fb, stampRow, fbBank]));
      detail.appendChild(el('div', {class: 'row'}, [total, el('span', {class: 'grow'}), el('button', {class: 'btn', text: '💾 ذخیرهٔ نمره', onclick: async function () {
        try { var partGrades=Object.assign({},a.part_grades||{}),partFeedback=Object.assign({},a.part_feedback||{});
        Object.keys(stepScoreInputs).forEach(function(key){var si=stepScoreInputs[key],v=Number(String(en(si.value)).trim()||'NaN'),ix=Number(key.split(':')[0]),pi=Number(key.split(':')[1]),p=questions[ix].assessmentParts[pi];if(!isFinite(v)||v<0||v>num(p.score))throw new Error('نمرهٔ گام '+fa(pi+1)+' خارج از بازه است.');partGrades[key]=v;partFeedback[key]=(stepFeedbackInputs[key].value||'').slice(0,1000);});
        var g = inputs.map(function (x, i) { var v = validateScore(x.value, questions[i], ctx.exam.neg_marking); if(questions[i].assessmentParts&&questions[i].assessmentParts.length){var total=0;questions[i].assessmentParts.forEach(function(_,pi){total+=num(partGrades[i+':'+pi]);});if(total>num(questions[i].score))throw new Error('جمع نمره‌های گام‌های سؤال '+fa(i+1)+' از بارم کل بیشتر است.');v=total;}return v; });
        var rpc=Object.keys(stepScoreInputs).length?'native_save_grade_parts_v1':'native_save_grade';var args={p_answer:a.id,p_grades:g,p_feedback:fb.value.trim()};if(rpc==='native_save_grade_parts_v1'){args.p_part_grades=partGrades;args.p_part_feedback=partFeedback;}chk(await S.rpcObj(rpc,args)); toast('نمره ذخیره شد.', 'ok'); var idx = answers.indexOf(a); a.graded = true; a.grades = g; a.part_grades=partGrades;a.part_feedback=partFeedback;a.total_grade = Math.max(0,g.reduce(function (s, v) { return s + v; }, 0)); a.feedback = fb.value.trim(); if (idx < answers.length - 1) { sel = answers[idx + 1]; } drawList(); drawDetail(); } catch (e) { if (!(e && e.requested)) toast(errMsg(e), 'err'); }
      }})]));
    }
    body.appendChild(el('div', {class: 'g-wrap'}, [list, detail]));
    sel = answers.filter(function (a) { return !a.graded; })[0] || answers[0]; drawList(); drawDetail();
  }
  function tabByQuestion(body, ctx) {
    /* V354 — تصحیح ناشناس: نام پنهان و ترتیب درهم (فقط در رابط) */
    var answers = applyBlind(ctx.answers), questions = ctx.questions;
    if (!answers.length) return body.appendChild(S.emptyBox('🗂', 'پاسخی وجود ندارد.'));
    body.appendChild(blindToggle(ctx));
    var qi = 0, holder = el('div');
    var selQ = el('select', {style: 'border:1px solid var(--line);border-radius:10px;padding:8px;max-width:100%'});
    questions.forEach(function (q, i) { selQ.appendChild(el('option', {value: String(i), text: 'سؤال ' + fa(i + 1) + ' — ' + TYPE_LABEL[q.__type] + ' — ' + (q.text || '').replace(/%%FIG:[\s\S]*?%%/g, '[شکل]').slice(0, 60)})); });
    selQ.addEventListener('change', function () { qi = Number(selQ.value); draw(); });
    body.appendChild(el('div', {class: 'row', style: 'margin-bottom:10px'}, [selQ, el('span', {class: 'grow'}), el('button', {class: 'btn soft sm', text: '🏁 نهایی‌سازی نمره‌های گروهی', onclick: async function () { if (!(await S.confirmDlg('نهایی‌سازی', 'نمره‌های ذخیره‌شدهٔ سؤال‌به‌سؤال برای همهٔ پاسخ‌ها جمع و تأیید می‌شود. ادامه؟', 'نهایی‌سازی'))) return; try { chk(await S.rpcObj('native_finalize_bulk_grades_v1', {p_exam: ctx.examId})); toast('نمره‌ها نهایی شدند.', 'ok'); ctx.refresh(); } catch (e) { if (!(e && e.requested)) toast(errMsg(e), 'err'); } }})]));
    body.appendChild(holder);
    function draw() {
      holder.innerHTML = ''; var q = questions[qi]; var inputs = {}; if(q.assessmentParts && q.assessmentParts.length) { holder.appendChild(el('div',{class:'alert',text:'این سؤال چندبخشی است؛ نمره و بازخورد زیربخش‌ها را در تب تصحیح فردی ذخیره کنید.'})); return; }
      holder.appendChild(el('div', {class: 'card', style: 'margin-bottom:10px'}, [q.sectionTitle ? el('b',{text:q.sectionTitle}) : null, richEl('div', 'g-qtext', q.text), q.rubric ? el('div',{class:'muted',text:'راهنمای دبیر: '+q.rubric}) : null, correctText(q) ? el('div', {class: 'muted', style: 'font-size:13px'}, [el('span', {text: 'پاسخ درست: '}), richEl('span', '', correctText(q))]) : null]));
      var tbl = el('table', {class: 'tbl'}, [el('thead', {}, [el('tr', {}, ['دانش‌آموز', 'پاسخ', 'تصویر', 'نمره (از ' + fa(S.fmtScore(q.score)) + ')'].map(function (h) { return el('th', {text: h}); }))]),
        el('tbody', {}, answers.map(function (a) { var r = (a.responses || [])[qi], auto = autoScore(q, r, ctx.exam.neg_marking), cur = (a.grades || [])[qi]; var inp = el('input', {type: 'number', step: 'any', min: scoreFloor(q,ctx.exam.neg_marking), max: q.score, value: cur != null ? cur : (auto != null ? auto : ''), style: 'width:80px;border:1px solid var(--line);border-radius:8px;padding:5px;direction:ltr'}); inputs[a.id] = inp; if (a.meta && typeof a.meta === 'object' && Array.isArray(a.meta.shown_q) && a.meta.shown_q.length && a.meta.shown_q.indexOf(qi) < 0) { inp.value = '0'; inp.disabled = true; inp.title = 'این سؤال برای این دانش‌آموز نمایش داده نشده است (پیک تصادفی)'; } /* V255 */ var im = (a.response_images || {})[q.id] || (a.response_images || {})[String(qi)] || [];
          return el('tr', {}, [el('td', {text: a.student_name || '—'}), el('td', {}, [richEl('span', '', responseText(q, r) || '—')]), el('td', {}, im.map(function (u) { return el('img', {src: u, style: 'width:48px;height:40px;object-fit:cover;border-radius:6px;cursor:zoom-in;margin-inline-end:4px', onclick: function () { lightbox(u); }}); })), el('td', {}, [inp])]); }))]);
      holder.appendChild(el('div', {class: 'card'}, [tbl, el('div', {class: 'row', style: 'margin-top:10px'}, [el('span', {class: 'grow'}), el('button', {class: 'btn', text: '💾 ذخیرهٔ نمره‌های این سؤال', onclick: async function () { try { var items = []; Object.keys(inputs).forEach(function (id) { var v = inputs[id].value; if (v !== '' && !inputs[id].disabled) items.push({answer_id: id, score: validateScore(v,q,ctx.exam.neg_marking)}); }); if (!items.length) return toast('حداقل یک نمره وارد کنید.', 'err'); chk(await S.rpcObj('native_bulk_save_question_grades_v1', {p_exam: ctx.examId, p_question_index: qi, p_items: items})); toast('ذخیره شد.', 'ok'); } catch (e) { if (!(e && e.requested)) toast(errMsg(e), 'err'); } }})])]));
    }
    draw();
  }
  async function tabAttendance(body, ctx) {
    S.loading(body);
    var timer;
    async function draw() {
      try {
        var r = await Promise.all([S.rpc('exam_attendance', {p_exam: ctx.examId}), S.rpcObj('exam_live_status', {p_exam: ctx.examId}).catch(function () { return {}; })]);
        var rows = r[0] || [], live = r[1] || {}, sm = live.summary || {};
        body.innerHTML = '';
        body.appendChild(el('div', {class: 'grid4', style: 'margin-bottom:12px'}, [stat(fa(rows.length), 'مخاطب'), stat(fa(sm.submitted != null ? sm.submitted : rows.filter(function (x) { return x.status === 'submitted' || x.status === 'graded'; }).length), 'ارسال‌کرده'), stat(fa(sm.in_progress != null ? sm.in_progress : rows.filter(function (x) { return x.status === 'in_progress' || x.status === 'started'; }).length), 'در حال آزمون'), stat(fa(sm.not_started != null ? sm.not_started : rows.filter(function (x) { return x.status === 'absent' || x.status === 'not_started'; }).length), 'شروع‌نکرده')]));
        var ST = {graded: ['تصحیح‌شده', 'ok'], submitted: ['ارسال‌شده', 'ok'], started: ['در حال آزمون', 'brand'], in_progress: ['در حال آزمون', 'brand'], absent: ['غایب', ''], not_started: ['شروع‌نکرده', ''], expired: ['مهلت تمام', 'warn']};
        body.appendChild(el('div', {class: 'card'}, [el('div', {class: 'row'}, [el('h3', {class: 'grow', text: '👥 حضور و وضعیت زنده'}), el('span', {class: 'muted', style: 'font-size:12px', text: 'به‌روزرسانی هر ۳۰ ثانیه'})]),
          rows.length ? el('table', {class: 'tbl'}, [el('thead', {}, [el('tr', {}, ['دانش‌آموز', 'نام کاربری', 'وضعیت', 'نمره', 'ارسال', 'زمان باقی', 'تلاش', ''].map(function (h) { return el('th', {text: h}); }))]),
            el('tbody', {}, rows.map(function (x) { var st = ST[x.status] || [x.status, '']; return el('tr', {}, [el('td', {html: '<b>' + esc(x.full_name || '') + '</b>'}), el('td', {}, [el('span', {class: 'code', text: x.username || '—'})]), el('td', {}, [el('span', {class: 'chip ' + st[1], text: st[0] + (x.abandoned ? ' · ترک ' + fa(x.abandoned) : '')})]), el('td', {text: x.total_grade != null ? fa(S.fmtScore(x.total_grade)) : '—'}), el('td', {class: 'muted', style: 'font-size:12px', text: x.submitted_at ? S.fmtDate(x.submitted_at) : '—'}), el('td', {text: x.minutes_left != null ? fa(x.minutes_left) + ' دقیقه' : '—'}), el('td', {text: fa(x.attempts || 0) + ' / ' + fa(x.attempts_allowed || 1)}),
              el('td', {}, [el('div', {class: 'acts'}, [el('button', {class: 'icon-btn', title: 'تمدید ۱۰ دقیقه', html: '⏱+', onclick: async function () { var m = await S.promptDlg('تمدید زمان', 'چند دقیقه تمدید شود؟ (۱ تا ۲۴۰)', 'دقیقه', '10', 'تمدید'); if (!m) return; /* V250 */ m = parseInt(en(m), 10); if (!(m >= 1 && m <= 240)) return toast('زمان تمدید باید بین ۱ تا ۲۴۰ دقیقه باشد.', 'err'); try { chk(await S.rpcObj('extend_student_time', {p_exam: ctx.examId, p_student: x.student_id, p_minutes: m})); toast('زمان تمدید شد.', 'ok'); draw(); } catch (e) { if (!(e && e.requested)) toast(errMsg(e), 'err'); } }}),
                el('button', {class: 'icon-btn', title: 'اجازهٔ تلاش مجدد', html: '↻', onclick: async function () { if (!(await S.confirmDlg('تلاش مجدد', 'به «' + esc(x.full_name) + '» اجازهٔ تلاش مجدد داده شود؟ (نسخهٔ قبلی نگه داشته می‌شود)', 'اجازه'))) return; try { chk(await S.rpcObj('reset_student_attempt', {p_exam: ctx.examId, p_student: x.student_id, p_keep_copy: true})); toast('ثبت شد.', 'ok'); draw(); } catch (e) { if (!(e && e.requested)) toast(errMsg(e), 'err'); } }})])])]); }))]) : S.emptyBox('👥', 'مخاطبی برای این آزمون تعریف نشده یا کسی هنوز وارد نشده است.')]));
      } catch (e) { S.showErr(body, e); }
    }
    await draw();
    timer = setInterval(function () { if (!document.body.contains(body)) return clearInterval(timer); draw(); }, 30000);
  }
  async function tabMonitor(body, ctx) {
    S.loading(body);
    try {
      var raw = chk(await S.rpcObj('native_monitor_list_v1', {p_exam: ctx.examId}));
      var rows = raw.rows || [];
      body.innerHTML = '';
      if (!rows.length) return body.appendChild(S.emptyBox('🛡', 'گزارشی ثبت نشده است.'));
      var EV = {app_leave: 'ترک صفحه/برنامه', window_blur: 'خروج از پنجره', screen_record_attempt: 'تلاش ضبط صفحه', multi_window: 'چندپنجره', screenshot: 'اسکرین‌شات', screenshot_attempt: 'تلاش برای اسکرین‌شات', copy_attempt: 'تلاش برای کپی متن', print_attempt: 'تلاش برای چاپ/ذخیرهٔ صفحه', app_close: 'بستن برنامه', exam_screen_leave: 'خروج از صفحهٔ آزمون'};
      /* V269 — بستر آزمون (اپ / سایت دسکتاپ / سایت گوشی) از report.platform */
      var PF = {app: 'اپ اندروید', desktop: 'سایت دسکتاپ', mobile: 'سایت گوشی'};
      rows.forEach(function (row) {
        var rep = row.report || {}, ev = rep.events || {}, times = rep.question_time_ms || {}, visits = rep.question_visits || {}, labels = rep.question_labels || {};
        var score = Object.keys(ev).reduce(function (s, k) { return s + num(ev[k]); }, 0);
        var det = el('div', {style: 'display:none;margin-top:8px'});
        var qrows = Object.keys(times).sort(function (a, b) { return num(labels[a]) - num(labels[b]); });
        det.appendChild(el('div', {class: 'row', style: 'flex-wrap:wrap;gap:6px'}, [el('span', {class: 'chip brand', text: 'بستر: ' + (PF[rep.platform] || 'نامشخص')})].concat(Object.keys(ev).map(function (k) { return el('span', {class: 'chip warn', text: (EV[k] || k) + ': ' + fa(ev[k])}); }))));
        det.appendChild(el('div', {class: 'muted', style: 'font-size:12px;margin:6px 0', text: 'ورود: ' + S.fmtDate(new Date(num(rep.entered_at_epoch_ms)).toISOString()) + ' · آخرین فعالیت: ' + S.fmtDate(new Date(num(rep.left_at_epoch_ms)).toISOString()) + (rep.submitted ? ' · ارسال‌شده' : '')}));
        if (qrows.length) det.appendChild(el('table', {class: 'tbl'}, [el('thead', {}, [el('tr', {}, ['سؤال', 'مدت پاسخ‌گویی', 'بازدید'].map(function (h) { return el('th', {text: h}); }))]), el('tbody', {}, qrows.map(function (id) { var ms = num(times[id]); return el('tr', {}, [el('td', {text: fa(labels[id] || '?')}), el('td', {text: fa(Math.floor(ms / 60000)) + ':' + fa(String(Math.floor(ms % 60000 / 1000)).padStart(2, '0'))}), el('td', {text: fa(visits[id] || 0)})]); }))]));
        body.appendChild(el('div', {class: 'card', style: 'margin-bottom:8px'}, [el('div', {class: 'row', style: 'cursor:pointer', onclick: function () { det.style.display = det.style.display === 'none' ? '' : 'none'; }}, [el('b', {class: 'grow', text: row.student_name || 'دانش‌آموز'}), el('span', {class: 'chip ' + (score ? 'warn' : 'ok'), text: score ? fa(score) + ' رویداد مشکوک' : 'بدون تخلف'}), el('span', {class: 'muted', text: '▾'})]), det]));
      });
    } catch (e) { S.showErr(body, e); }
  }
  /* ---------- V354 — اعتراض‌ها و تاریخچهٔ نمره ----------
     دغدغهٔ معلم: «دانش‌آموز می‌گوید نمره‌ام کم شده؛ چه کنم؟»
     پیش‌تر «مصحح دوم» فقط یک خانهٔ خالی روی فرم چاپی بود. حالا اعتراض
     ثبت می‌شود، به مصحح دوم ارجاع می‌گیرد، و هر تغییر نمره در تاریخچهٔ
     دست‌کاری‌ناپذیر می‌ماند. پذیرشِ اعتراض خودکار نمره را عوض نمی‌کند؛
     معلم آگاهانه در تب تصحیح اصلاح می‌کند و آن اصلاح ثبت می‌شود. */
  var AP_STATUS = {open: ['در انتظار', 'warn'], second: ['نزد مصحح دوم', 'brand'],
                   accepted: ['پذیرفته شد', 'ok'], rejected: ['رد شد', 'danger']};

  async function tabAppeals(body, ctx) {
    S.loading(body);
    try {
      var rows = chk(await S.rpcObj('native_exam_appeals_v354', {p_exam: ctx.examId})) || [];
      body.innerHTML = '';
      if (!rows.length) return body.appendChild(S.emptyBox('⚖️', 'هنوز اعتراضی ثبت نشده است.'));
      var openCnt = rows.filter(function (r) { return r.status === 'open' || r.status === 'second'; }).length;
      body.appendChild(el('div', {class: 'row', style: 'margin-bottom:10px'}, [
        el('span', {class: 'chip ' + (openCnt ? 'warn' : 'ok'), text: fa(openCnt) + ' اعتراض باز'}),
        el('span', {class: 'muted', style: 'font-size:12px', text: 'پذیرش اعتراض نمره را خودکار عوض نمی‌کند؛ پس از پذیرش، در تب «تصحیح» نمره را اصلاح کنید تا در تاریخچه ثبت شود.'})]));
      rows.forEach(function (r) {
        var st = AP_STATUS[r.status] || [r.status, ''];
        var qLabel = r.question_index < 0 ? 'کل برگه' : 'سؤال ' + fa(r.question_index + 1);
        var card = el('div', {class: 'card', style: 'margin-bottom:10px'}, [
          el('div', {class: 'row'}, [
            el('b', {class: 'grow', text: r.student_name || 'دانش‌آموز'}),
            el('span', {class: 'chip', text: qLabel}),
            el('span', {class: 'chip ' + st[1], text: st[0]}),
            el('span', {class: 'muted', style: 'font-size:12px', text: S.fmtDate(r.created_at)})]),
          el('p', {style: 'margin:8px 0;white-space:pre-wrap', text: r.reason})]);
        if (r.second_score != null) card.appendChild(el('p', {class: 'muted', style: 'margin:4px 0;font-size:13px',
          text: 'نمرهٔ مصحح دوم: ' + fa(S.fmtScore(Number(r.second_score))) + (r.second_note ? ' — ' + r.second_note : '')}));
        if (r.resolution_note) card.appendChild(el('p', {class: 'muted', style: 'margin:4px 0;font-size:13px', text: 'نتیجه: ' + r.resolution_note}));
        if (r.status === 'open' || r.status === 'second') {
          card.appendChild(el('div', {class: 'row', style: 'margin-top:8px'}, [
            el('button', {class: 'btn soft sm', text: '👤 ارجاع به مصحح دوم', onclick: function () { resolveAppeal(r, 'second', ctx); }}),
            el('button', {class: 'btn sm', text: '✓ پذیرش', onclick: function () { resolveAppeal(r, 'accepted', ctx); }}),
            el('button', {class: 'btn light sm', text: '✕ رد', onclick: function () { resolveAppeal(r, 'rejected', ctx); }})]));
        }
        body.appendChild(card);
      });
    } catch (e) { S.showErr(body, e); }
  }

  async function resolveAppeal(r, status, ctx) {
    var titles = {second: 'ارجاع به مصحح دوم', accepted: 'پذیرش اعتراض', rejected: 'رد اعتراض'};
    try {
      var note = await S.promptDlg(titles[status],
        status === 'second' ? 'یادداشت برای همکار (اختیاری):' : 'دلیل تصمیم را بنویسید تا برای دانش‌آموز نمایش داده شود:', '');
      if (note == null) return;
      var second = null;
      if (status === 'second') {
        var raw = await S.promptDlg('نمرهٔ مصحح دوم', 'نمرهٔ پیشنهادی همکار را وارد کنید (اختیاری):', '');
        if (raw == null) return;
        if (String(raw).trim() !== '') {
          second = Number(String(raw).replace(/[۰-۹]/g, function (d) { return String('۰۱۳۴۵۷۸۹'.indexOf(d)); }));
          if (!isFinite(second)) return toast('نمرهٔ واردشده عدد نیست.', 'err');
        }
      }
      chk(await S.rpcObj('native_appeal_resolve_v354', {p_appeal: r.id, p_status: status, p_note: note, p_second_score: second}));
      toast(status === 'accepted' ? 'اعتراض پذیرفته شد. اکنون نمره را در تب تصحیح اصلاح کنید.' : 'ثبت شد.', 'ok');
      ctx.refresh();
    } catch (e) { if (!(e && e.requested)) toast(errMsg(e), 'err'); }
  }

  async function tabHistory(body, ctx) {
    S.loading(body);
    try {
      var rows = chk(await S.rpcObj('native_grade_history_v354', {p_exam: ctx.examId})) || [];
      body.innerHTML = '';
      body.appendChild(el('p', {class: 'muted', style: 'font-size:12px;margin:0 0 10px',
        text: 'این سابقه را سامانه می‌نویسد و هیچ کاربری — حتی معلم — نمی‌تواند آن را پاک یا ویرایش کند.'}));
      if (!rows.length) return body.appendChild(S.emptyBox('🧾', 'هنوز تغییری در نمره‌ها ثبت نشده است.'));
      body.appendChild(el('div', {class: 'card'}, [el('table', {class: 'tbl'}, [
        el('thead', {}, [el('tr', {}, ['زمان', 'دانش‌آموز', 'از', 'به', 'تغییردهنده'].map(function (h) { return el('th', {text: h}); }))]),
        el('tbody', {}, rows.map(function (h) {
          var b = h.before_score == null ? '—' : fa(S.fmtScore(Number(h.before_score)));
          var a = h.after_score == null ? '—' : fa(S.fmtScore(Number(h.after_score)));
          var changed = b !== a;
          return el('tr', {}, [
            el('td', {class: 'muted', style: 'font-size:12px', text: S.fmtDate(h.created_at)}),
            el('td', {text: h.student_name || 'دانش‌آموز'}),
            el('td', {text: b}),
            el('td', {style: changed ? 'font-weight:800' : '', text: a}),
            el('td', {class: 'muted', text: h.changed_by_name || 'سامانه'})]);
        }))])]));
    } catch (e) { S.showErr(body, e); }
  }

  /* ---------- V354 — تصحیح ناشناس ----------
     نام دانش‌آموز پنهان و ترتیب پاسخ‌ها ثابت-ولی-درهم می‌شود تا سوگیری
     ناخواسته کم شود. این پوشش در سطح رابط است؛ نام در پایگاه داده می‌ماند
     و پس از خاموش‌کردن کلید دوباره دیده می‌شود. */
  function blindOn() { try { return localStorage.getItem('examsite.blind.v354') === '1'; } catch (e) { return false; } }
  function setBlind(v) { try { localStorage.setItem('examsite.blind.v354', v ? '1' : '0'); } catch (e) {} }
  function blindLabel(i) { return 'برگهٔ ' + fa(i + 1); }
  function blindOrder(list) {
    /* درهم‌سازی پایدار بر پایهٔ شناسه تا با هر بار رندر جابه‌جا نشود */
    return list.slice().sort(function (a, b) {
      function h(s) { var x = 0; s = String(s || ''); for (var i = 0; i < s.length; i++) x = (x * 31 + s.charCodeAt(i)) | 0; return x; }
      return h(a.id) - h(b.id);
    });
  }
  function applyBlind(list) {
    if (!blindOn()) return list;
    return blindOrder(list).map(function (a, i) {
      var c = Object.assign({}, a);
      c.student_name = blindLabel(i);
      c.__blind = true;
      return c;
    });
  }
  function blindToggle(ctx) {
    return el('label', {class: 'row', style: 'gap:6px;font-size:13px;cursor:pointer'}, [
      el('input', {type: 'checkbox', checked: blindOn(), onchange: function (e) { setBlind(e.target.checked); ctx.refresh(); }}),
      el('span', {text: '🕶 تصحیح ناشناس (نام پنهان، ترتیب درهم)'})]);
  }

  /* ---------- V356 — تصحیح کد، فاز صفر ----------
     پاسخ مرجع و موارد آزمون نگه داشته می‌شوند؛ معلم نتیجهٔ هر مورد را
     خودش علامت می‌زند. کد دانش‌آموز هرگز اجرا نمی‌شود و نمره خودکار
     تغییر نمی‌کند؛ فقط پیشنهاد ساخته می‌شود. */
  function isCodeQ(q, raw) {
    if (q && q.mode === 'code') return true;
    return !!(window.SiteCode && window.SiteCode.hasFence(String(raw == null ? '' : raw)));
  }

  async function codeSpecEditor(ctx, onSaved) {
    var CG = window.ExamCodeGrade;
    if (!CG) return toast('موتور تصحیح کد بارگذاری نشد.', 'err');
    var data;
    try { data = chk(await S.rpcObj('native_code_spec_get_v356', {p_exam: ctx.examId})) || {}; }
    catch (e) { return toast(errMsg(e), 'err'); }
    var codeQs = [];
    ctx.questions.forEach(function (q, i) { if (q.mode === 'code' || q.__type === 'essay') codeQs.push(i); });
    if (!codeQs.length) return toast('این آزمون سؤال کد یا تشریحی ندارد.', 'err');

    var bg = el('div', {class: 'modal-bg', onclick: function (e) { if (e.target === bg) bg.remove(); }});
    var m = el('div', {class: 'modal wide'}, [el('button', {class: 'x', text: '✕', onclick: function () { bg.remove(); }}),
      el('h3', {style: 'margin:0 0 8px;font-size:16px', text: '🧪 موارد آزمون کد (بدون اجرای کد)'})]);
    var sel = el('select', {style: 'width:100%;border:1px solid var(--line);border-radius:10px;padding:8px;margin-bottom:8px'});
    codeQs.forEach(function (i) {
      sel.appendChild(el('option', {value: String(i), text: 'سؤال ' + fa(i + 1) + ' — ' + String(ctx.questions[i].text || '').slice(0, 50)}));
    });
    var lang = el('input', {type: 'text', value: 'python', placeholder: 'python',
      style: 'width:100%;border:1px solid var(--line);border-radius:10px;padding:8px;direction:ltr;margin-bottom:8px'});
    var ref = el('textarea', {rows: 5, placeholder: 'پاسخ مرجع (فقط شما می‌بینید)',
      style: 'width:100%;border:1px solid var(--line);border-radius:10px;padding:8px;font-size:12px;direction:ltr;font-family:monospace'});
    var tests = el('textarea', {rows: 6, placeholder: 'مثال ساده | 2 3 => 5\nعدد منفی | 2 | -2 3 => 1\nحالت مرزی | پنهان | 0 0 => 0',
      style: 'width:100%;border:1px solid var(--line);border-radius:10px;padding:8px;font-size:12px;direction:ltr;font-family:monospace'});
    var msg = el('div', {class: 'muted', style: 'font-size:12px;margin-top:6px'});

    function fill() {
      var qi = Number(sel.value);
      var sp = (data.specs || []).filter(function (s) { return s.question_index === qi; })[0];
      lang.value = sp ? sp.language : 'python';
      ref.value = sp ? sp.reference : '';
      tests.value = CG.formatTests((data.tests || []).filter(function (t) { return t.question_index === qi; }));
      msg.textContent = '';
    }
    sel.addEventListener('change', fill);
    m.appendChild(sel);
    m.appendChild(el('label', {class: 'muted', style: 'font-size:12px', text: 'زبان'}));
    m.appendChild(lang);
    m.appendChild(el('label', {class: 'muted', style: 'font-size:12px', text: 'پاسخ مرجع'}));
    m.appendChild(ref);
    m.appendChild(el('label', {class: 'muted', style: 'font-size:12px', text: 'موارد آزمون — هر خط: برچسب | وزن | ورودی => خروجی'}));
    m.appendChild(tests);
    m.appendChild(el('p', {class: 'muted', style: 'font-size:12px;margin:6px 0',
      text: 'برای مورد پنهان «پنهان» بنویسید. برای خط جدید در ورودی/خروجی «\\n» بگذارید. حداکثر ۴۰ مورد. توجه: ذخیره، چک‌لیست ثبت‌شدهٔ همین سؤال را پاک می‌کند.'}));
    m.appendChild(msg);
    m.appendChild(el('div', {class: 'row', style: 'margin-top:8px'}, [
      el('span', {class: 'grow'}),
      el('button', {class: 'btn', text: 'ذخیره', onclick: async function () {
        var qi = Number(sel.value);
        var parsed = CG.parseTests(tests.value);
        if (parsed.errors.length) {
          msg.textContent = 'خط ' + fa(parsed.errors[0].line) + ': ' + parsed.errors[0].message;
          return;
        }
        if (ref.value.length > CG.MAX_REFERENCE) { msg.textContent = 'پاسخ مرجع بیش از حد بلند است.'; return; }
        try {
          var res = chk(await S.rpcObj('native_code_spec_save_v356', {
            p_exam: ctx.examId, p_question: qi, p_language: lang.value.trim() || 'python',
            p_reference: ref.value, p_tests: parsed.tests}));
          data = chk(await S.rpcObj('native_code_spec_get_v356', {p_exam: ctx.examId})) || {};
          fill();
          var cleared = res && res.cleared_checks ? res.cleared_checks : 0;
          toast('ذخیره شد: ' + fa(parsed.tests.length) + ' مورد' +
            (cleared ? ' — ' + fa(cleared) + ' ردیف چک‌لیست پاک شد' : ''), 'ok');
          if (onSaved) await onSaved();
        } catch (e) { msg.textContent = errMsg(e); }
      }})]));
    bg.appendChild(m); document.body.appendChild(bg);
    fill();
  }

  /** چک‌لیست یک سؤال کد برای یک پاسخ؛ نمره فقط پیشنهاد می‌شود. */
  function codeChecklistPanel(ctx, q, qi, answer, raw, scoreInput, state) {
    var CG = window.ExamCodeGrade;
    var tests = (state.tests || []).filter(function (t) { return t.question_index === qi; });
    if (!tests.length) return null;
    var spec = (state.specs || []).filter(function (s) { return s.question_index === qi; })[0] || {};
    var opts = {trimLines: spec.trim_lines !== false, collapseBlank: spec.collapse_blank !== false, ignoreCase: !!spec.ignore_case};
    var checks = state.checks[answer.id + ':' + qi] || {};
    var box = el('div', {class: 'card', style: 'padding:8px;margin-top:6px;background:var(--soft)'});
    var headTitle = el('b', {class: 'grow', style: 'font-size:13px', text: '🧪 چک‌لیست کد — ' + CG.summary(tests, checks)});
    var head = el('div', {class: 'row'}, [
      headTitle,
      el('span', {class: 'muted', style: 'font-size:12px', text: 'کد اجرا نمی‌شود'})]);
    box.appendChild(head);
    var scoreLine = el('div', {style: 'font-size:13px;margin:4px 0'});
    var applyBtn = el('button', {class: 'btn light sm', text: 'اعمال پیشنهاد'});
    function refresh() {
      var r = CG.scoreFromTests(tests, checks, Number(q.score) || 0);
      /* عنوان وضعیت هم باید تازه شود، وگرنه پس از علامت‌زدن «هنوز بررسی نشده» می‌ماند */
      headTitle.textContent = '🧪 چک‌لیست کد — ' + CG.summary(tests, checks);
      scoreLine.textContent = 'قبول ' + fa(r.passedCount) + ' از ' + fa(r.totalCount) +
        ' — بررسی‌شده ' + fa(r.checkedCount) + ' — پیشنهاد: ' + fa(S.fmtScore(r.suggested)) + ' از ' + fa(S.fmtScore(Number(q.score) || 0));
      applyBtn.onclick = function () {
        scoreInput.value = r.suggested;
        scoreInput.dispatchEvent(new Event('input', {bubbles: true}));
        toast('پیشنهاد در کادر نمره گذاشته شد؛ ذخیره با خود شماست.', 'ok');
      };
    }
    box.appendChild(scoreLine);
    tests.forEach(function (t) {
      var c = checks[t.id] || {};
      var cb = el('input', {type: 'checkbox'});
      cb.checked = !!c.passed;
      var actual = el('input', {type: 'text', value: c.actual || '', placeholder: 'خروجی واقعی (اختیاری)',
        style: 'flex:1;min-width:120px;border:1px solid var(--line);border-radius:8px;padding:5px;font-size:12px;direction:ltr'});
      var verdict = el('span', {class: 'muted', style: 'font-size:11px'});
      function judge() {
        if (!actual.value) { verdict.textContent = ''; return; }
        verdict.textContent = CG.outputMatches(t.expected, actual.value, opts) ? '✓ مطابق' : '✗ نامطابق';
      }
      actual.addEventListener('input', judge);
      async function persist() {
        try {
          chk(await S.rpcObj('native_code_check_save_v356', {
            p_answer: answer.id, p_question: qi, p_test: t.id,
            p_passed: cb.checked, p_actual: actual.value, p_note: ''}));
          checks[t.id] = {passed: cb.checked, actual: actual.value};
          state.checks[answer.id + ':' + qi] = checks;
          refresh();
        } catch (e) { toast(errMsg(e), 'err'); }
      }
      cb.addEventListener('change', persist);
      actual.addEventListener('change', persist);
      judge();
      box.appendChild(el('div', {style: 'padding:6px 0;border-top:1px solid var(--line)'}, [
        el('div', {class: 'row', style: 'gap:6px;flex-wrap:wrap'}, [
          cb, el('span', {style: 'font-size:12px', text: (t.label || 'مورد') + ' (وزن ' + fa(t.weight) + ')' + (t.hidden ? ' · پنهان' : '')}),
          el('span', {class: 'grow'}), verdict]),
        el('div', {class: 'muted', style: 'font-size:11px;direction:ltr;font-family:monospace',
          text: 'in: ' + (t.input || '—') + '  →  expected: ' + t.expected}),
        el('div', {class: 'row', style: 'gap:6px;margin-top:3px'}, [actual])]));
    });
    if (spec.reference) {
      box.appendChild(el('details', {style: 'margin-top:6px'}, [
        el('summary', {style: 'font-size:12px;cursor:pointer', text: 'پاسخ مرجع (' + (spec.language || 'code') + ')'}),
        el('pre', {style: 'white-space:pre-wrap;font-size:11px;direction:ltr;margin:4px 0', text: spec.reference})]));
    }
    box.appendChild(el('div', {class: 'row', style: 'margin-top:6px'}, [el('span', {class: 'grow'}), applyBtn]));
    refresh();
    return box;
  }

  /* ---------- V355 — ویرایشگر کلیدواژه‌های تصحیح تشریحی ----------
     قالب هر خط: «کلیدواژه» یا «کلیدواژه = وزن».
     برای چند بدل از «|» استفاده کنید: «وتر|ضلع بزرگ = ۲».
     این کلیدواژه‌ها فقط پیشنهاد نمره می‌سازند؛ چیزی خودکار ذخیره نمی‌شود. */
  async function keywordEditor(ctx, onSaved) {
    var rows = [];
    try { rows = chk(await S.rpcObj('native_essay_keywords_v355', {p_exam: ctx.examId})) || []; }
    catch (e) { return toast(errMsg(e), 'err'); }
    var essays = [];
    ctx.questions.forEach(function (q, i) { if (q.__type === 'essay' && !(q.assessmentParts && q.assessmentParts.length)) essays.push(i); });
    if (!essays.length) return toast('این آزمون سؤال تشریحی تک‌بخشی ندارد.', 'err');

    var bg = el('div', {class: 'modal-bg', onclick: function (e) { if (e.target === bg) bg.remove(); }});
    var m = el('div', {class: 'modal'}, [el('button', {class: 'x', text: '✕', onclick: function () { bg.remove(); }}),
      el('h3', {style: 'margin:0 0 8px;font-size:16px', text: '🔑 کلیدواژه‌های تصحیح تشریحی'})]);
    var sel = el('select', {style: 'width:100%;border:1px solid var(--line);border-radius:10px;padding:8px;margin-bottom:8px'});
    essays.forEach(function (i) {
      sel.appendChild(el('option', {value: String(i), text: 'سؤال ' + fa(i + 1) + ' — ' + String(ctx.questions[i].text || '').slice(0, 50)}));
    });
    var ta = el('textarea', {rows: 8, style: 'width:100%;border:1px solid var(--line);border-radius:10px;padding:8px;font-size:13px',
      placeholder: 'هر خط یک کلیدواژه:\nقضیه فیثاغورس = 2\nوتر|ضلع بزرگ\nمجذور = 1.5'});
    function fill() {
      var qi = Number(sel.value);
      ta.value = rows.filter(function (r) { return r.question_index === qi && !r.part_key; })
        .map(function (r) { return Number(r.weight) === 1 ? r.keyword : r.keyword + ' = ' + r.weight; }).join('\n');
    }
    sel.addEventListener('change', fill);
    var msg = el('div', {class: 'muted', style: 'font-size:12px;margin-top:6px'});
    m.appendChild(sel); m.appendChild(ta);
    m.appendChild(el('p', {class: 'muted', style: 'font-size:12px;margin:6px 0',
      text: 'وزن پیش‌فرض ۱ است. برای چند بدل «|» بگذارید. حداکثر ۶۰ کلیدواژه برای هر سؤال.'}));
    m.appendChild(msg);
    m.appendChild(el('div', {class: 'row', style: 'margin-top:8px'}, [
      el('span', {class: 'grow'}),
      el('button', {class: 'btn', text: 'ذخیره', onclick: async function () {
        var qi = Number(sel.value);
        var items = [];
        var lines = ta.value.split('\n');
        for (var k = 0; k < lines.length; k++) {
          var line = lines[k].trim();
          if (!line) continue;
          var w = 1, kw = line;
          var eq = line.lastIndexOf('=');
          if (eq > 0) {
            var maybe = Number(en(line.slice(eq + 1).trim()));
            if (isFinite(maybe) && maybe > 0) { w = maybe; kw = line.slice(0, eq).trim(); }
          }
          if (!kw) { msg.textContent = 'کلیدواژهٔ خالی در خط ' + fa(k + 1); return; }
          if (kw.length > 120) { msg.textContent = 'کلیدواژهٔ خط ' + fa(k + 1) + ' بلندتر از ۱۲۰ نویسه است.'; return; }
          items.push({keyword: kw, weight: w});
        }
        if (items.length > 60) { msg.textContent = 'بیش از ۶۰ کلیدواژه مجاز نیست.'; return; }
        try {
          chk(await S.rpcObj('native_essay_keywords_save_v355', {p_exam: ctx.examId, p_question: qi, p_part: '', p_items: items}));
          rows = chk(await S.rpcObj('native_essay_keywords_v355', {p_exam: ctx.examId})) || [];
          toast('کلیدواژه‌ها ذخیره شد.', 'ok');
          fill();
          if (onSaved) await onSaved();
          ctx.refresh();
        } catch (e) { msg.textContent = errMsg(e); }
      }})]));
    bg.appendChild(m); document.body.appendChild(bg);
    fill();
  }

  /* ---------- V357 — زمان‌بندی: زمان اضافهٔ فردی و محدودیت سؤال ----------
     مهلت را سرور تعیین می‌کند؛ این پنل فقط مجوز و محدودیت را ثبت می‌کند.
     زمان اضافه دلیل اجباری دارد تا تصمیم قابل حسابرسی باشد. */
  async function tabTiming(body, ctx) {
    var T = window.ExamTiming;
    if (!T) { S.showErr(body, new Error('موتور زمان‌بندی بارگذاری نشد.')); return; }
    S.loading(body);
    var grants = [], limits = {}, students = [];
    async function load() {
      try {
        var r = await Promise.all([
          S.rpcObj('native_time_grants_v357', {p_exam: ctx.examId}).catch(function () { return []; }),
          S.rpcObj('native_question_limits_v357', {p_exam: ctx.examId}).catch(function () { return {}; }),
          S.rpc('exam_attendance', {p_exam: ctx.examId}).catch(function () { return []; })
        ]);
        grants = r[0] || []; limits = r[1] || {}; students = r[2] || [];
      } catch (e) { grants = []; limits = {}; students = []; }
    }
    await load();
    body.innerHTML = '';

    function grantFor(sid) {
      return grants.filter(function (g) { return String(g.student_id) === String(sid); })[0];
    }

    function grantDialog(sid, name) {
      var cur = grantFor(sid);
      var bg = el('div', {class: 'modal-bg', onclick: function (e) { if (e.target === bg) bg.remove(); }});
      var m = el('div', {class: 'modal'}, [el('button', {class: 'x', text: '✕', onclick: function () { bg.remove(); }}),
        el('h3', {style: 'margin:0 0 8px;font-size:16px', text: '⏱ زمان اضافه — ' + name})]);
      var mins = el('input', {type: 'text', value: cur ? String(cur.extra_minutes) : '15',
        style: 'width:100%;border:1px solid var(--line);border-radius:10px;padding:8px;margin-bottom:8px'});
      var reason = el('textarea', {rows: 3, placeholder: 'مثلاً: مشکل یادگیری تأییدشدهٔ مشاور مدرسه',
        style: 'width:100%;border:1px solid var(--line);border-radius:10px;padding:8px;font-size:13px'});
      if (cur) reason.value = cur.reason || '';
      var msg = el('div', {class: 'muted', style: 'font-size:12px;margin-top:6px'});
      m.appendChild(el('label', {class: 'muted', style: 'font-size:12px', text: 'دقیقهٔ اضافه (۰ = لغو)'}));
      m.appendChild(mins);
      m.appendChild(el('label', {class: 'muted', style: 'font-size:12px', text: 'دلیل (اجباری)'}));
      m.appendChild(reason);
      m.appendChild(msg);
      m.appendChild(el('div', {class: 'row', style: 'margin-top:8px'}, [el('span', {class: 'grow'}),
        el('button', {class: 'btn', text: 'ذخیره', onclick: async function () {
          var mv = Number(T.latinDigits(mins.value.trim()));
          var err = T.validateGrant(mv, reason.value);
          if (err) { msg.textContent = err; return; }
          try {
            chk(await S.rpcObj('native_time_grant_save_v357', {
              p_exam: ctx.examId, p_student: String(sid), p_minutes: mv, p_reason: reason.value.trim()}));
            toast(mv ? fa(mv) + ' دقیقه اضافه ثبت شد.' : 'مجوز زمانی لغو شد.', 'ok');
            bg.remove();
            await load(); draw();
          } catch (e) { msg.textContent = errMsg(e); }
        }})]));
      bg.appendChild(m); document.body.appendChild(bg);
    }

    function limitsDialog() {
      var bg = el('div', {class: 'modal-bg', onclick: function (e) { if (e.target === bg) bg.remove(); }});
      var m = el('div', {class: 'modal wide'}, [el('button', {class: 'x', text: '✕', onclick: function () { bg.remove(); }}),
        el('h3', {style: 'margin:0 0 8px;font-size:16px', text: '⏳ محدودیت زمان هر سؤال'})]);
      var ta = el('textarea', {rows: 8, placeholder: 'همه = 300\n1 = 60\n2 = 90',
        style: 'width:100%;border:1px solid var(--line);border-radius:10px;padding:8px;font-size:13px;direction:ltr;font-family:monospace'});
      ta.value = T.formatLimits(limits);
      var msg = el('div', {class: 'muted', style: 'font-size:12px;margin-top:6px'});
      m.appendChild(el('p', {class: 'muted', style: 'font-size:12px;margin:0 0 6px',
        text: 'هر خط: «شمارهٔ سؤال = ثانیه». «همه» پیش‌فرض همهٔ سؤال‌ها است. رقم فارسی هم پذیرفته می‌شود. ساعت با نخستین بازدید هر سؤال روشن می‌شود و بازگشت به سؤال آن را از نو شروع نمی‌کند.'}));
      m.appendChild(ta);
      m.appendChild(msg);
      m.appendChild(el('div', {class: 'row', style: 'margin-top:8px'}, [el('span', {class: 'grow'}),
        el('button', {class: 'btn', text: 'ذخیره', onclick: async function () {
          var p = T.parseLimits(ta.value);
          if (p.errors.length) { msg.textContent = 'خط ' + fa(p.errors[0].line) + ': ' + p.errors[0].message; return; }
          try {
            chk(await S.rpcObj('native_question_limits_save_v357', {p_exam: ctx.examId, p_limits: p.limits}));
            toast(fa(p.count) + ' محدودیت ذخیره شد.', 'ok');
            bg.remove();
            await load(); draw();
          } catch (e) { msg.textContent = errMsg(e); }
        }})]));
      bg.appendChild(m); document.body.appendChild(bg);
    }

    function draw() {
      body.innerHTML = '';
      var lkeys = Object.keys(limits);
      body.appendChild(el('div', {class: 'card', style: 'padding:10px;margin-bottom:10px'}, [
        el('div', {class: 'row'}, [
          el('b', {class: 'grow', style: 'font-size:14px', text: '⏳ محدودیت زمان سؤال‌ها'}),
          el('span', {class: 'chip ' + (lkeys.length ? 'brand' : ''), text: lkeys.length ? fa(lkeys.length) + ' قاعده' : 'بدون محدودیت'}),
          el('button', {class: 'btn light sm', text: 'ویرایش', onclick: limitsDialog})]),
        el('p', {class: 'muted', style: 'font-size:12px;margin:6px 0 0',
          text: 'پس از پایان زمان هر سؤال، همان سؤال قفل می‌شود؛ بقیهٔ آزمون باز می‌ماند. قفل سمت سرور اعمال می‌شود.'})]));
      body.appendChild(el('div', {class: 'row', style: 'margin-bottom:8px'}, [
        el('b', {class: 'grow', style: 'font-size:14px', text: '⏱ زمان اضافهٔ فردی'}),
        el('span', {class: 'chip ' + (grants.filter(function (g) { return g.extra_minutes > 0; }).length ? 'brand' : ''),
          text: fa(grants.filter(function (g) { return g.extra_minutes > 0; }).length) + ' دانش‌آموز'})]));
      if (!students.length) { body.appendChild(S.emptyBox('👥', 'دانش‌آموزی در این آزمون نیست.')); return; }
      body.appendChild(el('table', {class: 'tbl'}, [
        el('thead', {}, [el('tr', {}, ['دانش‌آموز', 'زمان اضافه', 'دلیل', ''].map(function (h) { return el('th', {text: h}); }))]),
        el('tbody', {}, students.map(function (st) {
          var sid = st.student_id || st.id;
          var name = st.full_name || st.student_name || 'دانش‌آموز';
          var g = grantFor(sid);
          return el('tr', {}, [
            el('td', {text: name}),
            el('td', {}, [el('span', {class: 'chip ' + (g && g.extra_minutes ? 'brand' : ''),
              text: g && g.extra_minutes ? fa(g.extra_minutes) + ' دقیقه' : '—'})]),
            el('td', {class: 'muted', style: 'font-size:12px', text: g ? (g.reason || '—') : '—'}),
            el('td', {}, [el('button', {class: 'btn light sm', text: g ? 'ویرایش' : 'افزودن',
              onclick: function () { grantDialog(sid, name); }})])]);
        }))]));
    }
    draw();
  }

  /* ---------- V355 — تشخیص شباهت پاسخ‌ها ----------
     فقط پرچم هشدار است؛ هیچ نمره‌ای خودکار کم نمی‌شود. مقایسه در همان
     مرورگر معلم انجام می‌شود و کد دانش‌آموز هرگز اجرا نمی‌شود. */
  var SIM_STATUS = {open: ['بررسی‌نشده', 'warn'], checked: ['مشکلی نبود', 'ok'], confirmed: ['تخلف تأیید شد', 'danger']};

  async function tabSimilarity(body, ctx) {
    var SIM = window.ExamSimilarity;
    if (!SIM) return body.appendChild(S.emptyBox('⚠️', 'موتور شباهت بارگذاری نشد؛ صفحه را تازه کنید.'));
    body.appendChild(el('p', {class: 'muted', style: 'font-size:13px;margin:0 0 10px',
      text: 'شباهت فقط هشدار است و نمره‌ای را کم نمی‌کند. پاسخ کوتاه (کمتر از ۸ واژه) مقایسه نمی‌شود. کد با نام متغیر و توضیح متفاوت هم شناسایی می‌شود؛ کد اجرا نمی‌شود.'}));

    var bar = el('div', {class: 'row', style: 'gap:8px;flex-wrap:wrap;margin-bottom:10px'});
    var thSel = el('select', {style: 'border:1px solid var(--line);border-radius:10px;padding:8px'});
    [['0.6', 'حساس (۶۰٪)'], ['0.75', 'متعادل (۷۵٪)'], ['0.9', 'سخت‌گیر (۹۰٪)']].forEach(function (o) {
      thSel.appendChild(el('option', {value: o[0], text: o[1]}));
    });
    thSel.value = '0.75';
    bar.appendChild(el('label', {class: 'muted', style: 'font-size:13px', text: 'آستانه:'}));
    bar.appendChild(thSel);
    var onlyOpen = el('input', {type: 'checkbox'});
    bar.appendChild(el('label', {class: 'row muted', style: 'font-size:13px;gap:4px'}, [onlyOpen, el('span', {text: 'فقط بررسی‌نشده'})]));
    body.appendChild(bar);

    var holder = el('div'); body.appendChild(holder);
    var reviews = {};
    try {
      (chk(await S.rpcObj('native_similarity_reviews_v355', {p_exam: ctx.examId})) || []).forEach(function (r) {
        reviews[r.pair_key + '#' + r.question_index + '#' + (r.part_key || '')] = r;
      });
    } catch (e) { reviews = {}; }

    var nameOf = {};
    ctx.answers.forEach(function (a) { nameOf[a.id] = a.student_name || 'دانش‌آموز'; });

    function draw() {
      holder.textContent = '';
      var th = Number(thSel.value);
      var units = SIM.extractUnits(ctx.questions, ctx.answers);
      var hits = SIM.findSimilar(units, {threshold: th});
      if (onlyOpen.checked) hits = hits.filter(function (h) {
        var r = reviews[h.pairKey + '#' + h.questionIndex + '#' + h.partKey];
        return !r || r.status === 'open';
      });
      if (!hits.length) {
        holder.appendChild(S.emptyBox('🔍', 'با این آستانه، پاسخ شبیهی پیدا نشد.'));
        return;
      }
      holder.appendChild(el('p', {style: 'font-size:13px;margin:0 0 8px',
        text: fa(hits.length) + ' جفت مشکوک در ' + fa(units.length) + ' واحد مقایسه'}));
      hits.slice(0, 200).forEach(function (h) {
        var key = h.pairKey + '#' + h.questionIndex + '#' + h.partKey;
        var rev = reviews[key];
        var st = SIM_STATUS[rev ? rev.status : 'open'] || SIM_STATUS.open;
        var q = ctx.questions[h.questionIndex] || {};
        var where = 'سؤال ' + fa(h.questionIndex + 1) + (h.partKey ? ' · زیربخش' : '') + (h.kind === 'code' ? ' · کد' : '');
        var card = el('div', {class: 'card', style: 'padding:10px;margin-bottom:8px'}, [
          el('div', {class: 'row'}, [
            el('b', {class: 'grow', text: nameOf[h.aId] + ' ↔ ' + nameOf[h.bId]}),
            el('span', {class: 'chip ' + st[1], text: st[0]})]),
          el('div', {class: 'muted', style: 'font-size:12px;margin:4px 0',
            text: where + ' — شباهت ' + fa(Math.round(h.score * 100)) + '٪ (اشتراک ' + fa(Math.round(h.jaccard * 100)) + '٪، پوشش ' + fa(Math.round(h.containment * 100)) + '٪)'}),
          rev && rev.note ? el('div', {class: 'muted', style: 'font-size:12px', text: 'یادداشت: ' + rev.note}) : null,
          el('div', {class: 'row', style: 'gap:6px;margin-top:6px;flex-wrap:wrap'}, [
            el('button', {class: 'btn light sm', text: 'مقایسهٔ متن', onclick: function () { showPair(ctx, h); }}),
            el('button', {class: 'btn light sm', text: 'مشکلی نبود', onclick: function () { save(h, 'checked'); }}),
            el('button', {class: 'btn light sm', text: 'تأیید تخلف', onclick: function () { save(h, 'confirmed'); }})])]);
        holder.appendChild(card);
      });
      if (hits.length > 200) holder.appendChild(el('p', {class: 'muted', text: 'فقط ۲۰۰ مورد نخست نشان داده شد؛ آستانه را بالاتر ببرید.'}));
    }

    async function save(h, status) {
      try {
        var note = '';
        if (status === 'confirmed') {
          note = await S.promptDlg('تأیید تخلف', 'این کار نمره را تغییر نمی‌دهد؛ فقط تصمیم شما ثبت می‌شود.', 'توضیح (دست‌کم ۳ نویسه)', '', 'ثبت');
          if (note == null) return;
        } else {
          note = (await S.promptDlg('بررسی شباهت', 'پاسخ‌ها را دیدید و مشکلی نبود؟', 'یادداشت اختیاری', '', 'ثبت')) || '';
        }
        chk(await S.rpcObj('native_similarity_review_save_v355', {
          p_exam: ctx.examId, p_pair: h.pairKey, p_question: h.questionIndex,
          p_part: h.partKey, p_status: status, p_note: note}));
        reviews[h.pairKey + '#' + h.questionIndex + '#' + h.partKey] = {status: status, note: note};
        toast('ثبت شد. نمره‌ای تغییر نکرد.', 'ok');
        draw();
      } catch (e) { if (!(e && e.requested)) toast(errMsg(e), 'err'); }
    }

    thSel.addEventListener('change', draw);
    onlyOpen.addEventListener('change', draw);
    draw();
  }

  /** نمایش دو پاسخ کنار هم تا معلم خودش داوری کند. */
  function showPair(ctx, h) {
    var SIM = window.ExamSimilarity;
    function textOf(id) {
      var a = ctx.answers.filter(function (x) { return x.id === id; })[0];
      if (!a) return '';
      var raw = (a.responses || [])[h.questionIndex];
      if (h.partKey) return SIM.partText(raw, h.partKey, true);
      return typeof raw === 'string' ? raw : (raw && (raw.text || raw.answer)) || JSON.stringify(raw || '');
    }
    var nameOf = {};
    ctx.answers.forEach(function (a) { nameOf[a.id] = a.student_name || 'دانش‌آموز'; });
    var wrap = el('div', {style: 'display:grid;grid-template-columns:1fr 1fr;gap:10px'});
    [h.aId, h.bId].forEach(function (id) {
      wrap.appendChild(el('div', {class: 'card', style: 'padding:10px'}, [
        el('b', {text: nameOf[id]}),
        el('pre', {style: 'white-space:pre-wrap;font-size:12px;margin:6px 0;max-height:340px;overflow:auto',
          text: textOf(id) || '—'})]));
    });
    var bg = el('div', {class: 'modal-bg', onclick: function (e) { if (e.target === bg) bg.remove(); }});
    var m = el('div', {class: 'modal wide'}, [
      el('button', {class: 'x', text: '✕', onclick: function () { bg.remove(); }}),
      el('h3', {style: 'margin:0 0 10px;font-size:16px',
        text: 'مقایسهٔ دو پاسخ — شباهت ' + fa(Math.round(h.score * 100)) + '٪'}),
      wrap]);
    bg.appendChild(m); document.body.appendChild(bg);
  }

  async function tabAnalysis(body, ctx) {
    S.loading(body);
    try {
      var raw = chk(await S.rpcObj('native_question_analysis_v1', {p_exam: ctx.examId}));
      body.innerHTML = '';
      body.appendChild(el('div', {class: 'grid3', style: 'margin-bottom:12px'}, [stat(fa(raw.answer_count || 0), 'پاسخ'), stat(raw.cronbach_alpha != null ? fa(Math.round(raw.cronbach_alpha * 100) / 100) : '—', 'آلفای کرونباخ'), stat(fa((raw.questions || []).length), 'سؤال')]));
      var LV = {very_easy: ['خیلی آسان', 'ok'], easy: ['آسان', 'ok'], hard: ['سخت', 'warn'], very_hard: ['خیلی سخت', 'warn'], balanced: ['متعادل', 'brand'], weak: ['ضعیف', 'danger'], weak_discrimination: ['تمیز ضعیف', 'danger']};
      body.appendChild(el('div', {class: 'card'}, [el('table', {class: 'tbl'}, [el('thead', {}, [el('tr', {}, ['#', 'سؤال', 'بارم', 'پاسخ‌داده', 'میانگین ٪', 'بی‌پاسخ ٪', 'تمیز', 'همبستگی', 'سطح'].map(function (h) { return el('th', {text: h}); }))]),
        el('tbody', {}, (raw.questions || []).map(function (q) { var lv = LV[q.level] || [q.level || '—', '']; return el('tr', {}, [el('td', {text: fa((q.index || 0) + 1)}), el('td', {style: 'max-width:320px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap', text: (q.text || '').replace(/%%FIG:[\s\S]*?%%/g, '[شکل]')}), el('td', {text: fa(S.fmtScore(q.max_score))}), el('td', {text: fa(q.answered_count || 0) + ' / ' + fa(q.graded_count || 0)}), el('td', {}, [bar(num(q.average_percent))]), el('td', {text: fa(Math.round(num(q.omit_percent)))}), el('td', {text: q.discrimination != null ? fa(Math.round(q.discrimination * 100) / 100) : '—'}), el('td', {text: q.point_biserial != null ? fa(Math.round(q.point_biserial * 100) / 100) : '—'}), el('td', {}, [el('span', {class: 'chip ' + lv[1], text: lv[0]})])]); }))])]));
    } catch (e) { S.showErr(body, e); }
  }
  var FB_DEFAULTS = [
    'آفرین! پاسخ‌های دقیق، کامل و منظمی داشتی.',
    'تلاش خوبی بود؛ با مرور دوبارهٔ سؤال‌های اشتباه نتیجهٔ بهتری می‌گیری.',
    'در سؤال‌های تشریحی نیاز به نوشتن راه‌حل کامل‌تر داری.',
    'پیشرفت خوبی نسبت به آزمون قبل داشتی؛ همین روند را ادامه بده.',
    'نیاز به تمرین و دقت بیشتر در مفاهیم اصلی این درس داری.'
  ];
  function fbLocalKey() { return 'exam_fb_bank_' + ((S.user() && S.user().id) || 'default'); }
  function fbLocalGet() {
    try {
      var raw = localStorage.getItem(fbLocalKey());
      if (raw) { var arr = JSON.parse(raw); if (Array.isArray(arr)) return arr; }
    } catch (e) {}
    var seeded = FB_DEFAULTS.map(function (t, i) { return {id: -(i + 1), text: t}; });
    try { localStorage.setItem(fbLocalKey(), JSON.stringify(seeded)); } catch (e) {}
    return seeded;
  }
  function fbLocalSave(arr) {
    try { localStorage.setItem(fbLocalKey(), JSON.stringify(arr)); } catch (e) {}
    return arr;
  }
  async function fbList() {
    try {
      var r = await S.rpc('fb_list', {});
      if (Array.isArray(r)) return r;
    } catch (e) {}
    return fbLocalGet();
  }
  async function fbAdd(text) {
    var t = (text || '').trim();
    try {
      return chk(await S.rpcObj('fb_add', {p_text: t}));
    } catch (e) {
      var arr = fbLocalGet();
      var nextId = arr.reduce(function (m, x) { return Math.min(m, Number(x.id) || 0); }, 0) - 1;
      arr.unshift({id: nextId, text: t});
      fbLocalSave(arr);
      return {ok: true};
    }
  }
  async function fbUpdate(id, text) {
    var t = (text || '').trim();
    if (Number(id) > 0) {
      try {
        return chk(await S.rpcObj('native_feedback_update_v1', {p_id: id, p_text: t}));
      } catch (e) {}
    }
    var arr = fbLocalGet().map(function (x) { return String(x.id) === String(id) ? {id: x.id, text: t} : x; });
    fbLocalSave(arr);
    return {ok: true};
  }
  async function fbDelete(id) {
    if (Number(id) > 0) {
      try {
        return chk(await S.rpcObj('native_feedback_delete_v1', {p_id: id}));
      } catch (e) {}
    }
    var arr = fbLocalGet().filter(function (x) { return String(x.id) !== String(id); });
    fbLocalSave(arr);
    return {ok: true};
  }
  async function tabFeedbackBank(body, ctx) {
    S.loading(body);
    try {
      var list = await fbList();
      body.innerHTML = '';
      var inp = el('input', {type: 'text', placeholder: 'عبارت بازخورد جدید…', style: 'flex:1;border:1px solid var(--line);border-radius:10px;padding:8px 12px'});
      body.appendChild(el('div', {class: 'card'}, [el('h3', {text: '💬 بانک بازخورد معلم'}), el('div', {class: 'row', style: 'margin-bottom:10px'}, [inp, el('button', {class: 'btn sm', text: '➕ افزودن', onclick: async function () { if (!inp.value.trim()) return toast('متن بازخورد خالی است.', 'err'); try { await fbAdd(inp.value.trim()); toast('بازخورد اضافه شد.', 'ok'); ctx.refresh(); } catch (e) { if (!(e && e.requested)) toast(errMsg(e), 'err'); } }})]),
        (list || []).length ? el('div', {}, list.map(function (p) { return el('div', {class: 'row', style: 'padding:8px 0;border-bottom:1px solid var(--line)'}, [el('span', {class: 'grow', text: p.text}), el('button', {class: 'icon-btn', html: '✎', title: 'ویرایش بازخورد', onclick: async function () { var t = await S.promptDlg('ویرایش بازخورد', '', 'متن بازخورد', p.text, 'ذخیره'); if (t == null || !t.trim()) return; /* V250 */ try { await fbUpdate(p.id, t.trim()); toast('ذخیره شد.', 'ok'); ctx.refresh(); } catch (e) { if (!(e && e.requested)) toast(errMsg(e), 'err'); } }}), el('button', {class: 'icon-btn danger', html: '🗑', title: 'حذف بازخورد', onclick: async function () { if (!(await S.confirmDlg('حذف بازخورد', esc(p.text), 'حذف', true))) return; try { await fbDelete(p.id); toast('حذف شد.', 'ok'); ctx.refresh(); } catch (e) { if (!(e && e.requested)) toast(errMsg(e), 'err'); } }})]); })) : S.emptyBox('💬', 'هنوز عبارتی ثبت نشده است.')]));
    } catch (e) { S.showErr(body, e); }
  }
  function stat(v, l) { return el('div', {class: 'stat'}, [el('div', {class: 'v', text: v}), el('div', {class: 'l', text: l})]); }
  function bar(p) { var actual = p; p = Math.max(0, Math.min(100, p)); return el('div', {class: 'g-bar', title: fa(Math.round(actual)) + '٪'}, [el('div', {style: 'width:' + p + '%;background:' + (p >= 70 ? 'var(--ok)' : p >= 40 ? 'var(--warn)' : 'var(--danger)')}), el('span', {text: fa(Math.round(actual)) + '٪'})]); }
  function lightbox(u) { var bg = el('div', {class: 'modal-bg', onclick: function () { bg.remove(); }}, [el('img', {src: u, style: 'max-width:92vw;max-height:90vh;border-radius:12px;background:#fff'})]); document.body.appendChild(bg); }

  /* ================================================================ کارنامهٔ دانش‌آموز — جزئیات پاسخ */
  async function answerDetail(answerId) {
    var bg = el('div', {class: 'modal-bg'}); var m = el('div', {class: 'modal wide'}, [el('button', {class: 'x', text: '✕', onclick: function () { bg.remove(); }})]); bg.appendChild(m); document.body.appendChild(bg);
    var body = el('div'); m.appendChild(body); S.loading(body);
    try {
      var raw = chk(await S.rpcObj('native_my_answer_detail_parts_v1', {p_answer: answerId}));
      body.innerHTML = '';
      body.appendChild(el('h2', {text: raw.title || 'آزمون', style: 'padding-left:44px'})); /* V270 — عنوان بلند زیر ✕ نرود */
      body.appendChild(el('div', {class: 'row', style: 'margin-bottom:10px'}, [el('span', {class: 'chip ' + (raw.graded ? 'ok' : 'warn'), text: raw.graded ? 'نمره: ' + fa(S.fmtScore(raw.total_grade)) + ' از ' + fa(S.fmtScore(raw.total_score)) : 'در انتظار تصحیح'}), el('span', {class: 'muted', style: 'font-size:12px', text: S.fmtDate(raw.submitted_at)})]));
      if (raw.feedback) body.appendChild(el('div', {class: 'alert info', text: '💬 ' + raw.feedback}));
      var responses = raw.responses || [], grades = raw.grades || [], imgs = raw.response_images || {};
      (raw.questions || []).forEach(function (q, i) {
        var keyIndex=q.i!=null?Number(q.i):i;var qq = Object.assign({}, q, {__key: q, __type: qt(q.type)});
        var r = responses[i], rt = responseText(qq, r), ct = raw.graded ? correctText(qq) : null, g = raw.graded ? grades[i] : null;
        body.appendChild(el('div', {class: 'g-q'}, [el('div', {class: 'row'}, [el('b', {text: 'سؤال ' + fa(i + 1)}), el('span', {class: 'grow'}), g != null ? el('span', {class: 'chip ' + (num(g) >= num(q.score) ? 'ok' : num(g) > 0 ? 'warn' : 'danger'), text: fa(S.fmtScore(g)) + ' / ' + fa(S.fmtScore(q.score))}) : el('span', {class: 'chip', text: 'از ' + fa(S.fmtScore(q.score))})]),
          richEl('div', 'g-qtext', q.text),
          q.mode==='proof'&&q.assessmentParts&&Array.isArray(q.assessmentParts)?el('div',{class:'card',style:'padding:8px;margin:6px 0'},[q.proofAssumptions?el('div',{text:'فرض‌ها: '+q.proofAssumptions}):null,q.proofGoal?el('div',{text:'خواسته: '+q.proofGoal}):null,q.assessmentParts.map(function(part,pi){var proof={};try{proof=JSON.parse(typeof r==='string'?r:String(r||'{}')).parts||{};}catch(_){}var val=proof[part.id]||{},pg=(raw.part_grades||{})[keyIndex+':'+pi],fb=(raw.part_feedback||{})[keyIndex+':'+pi];return el('div',{class:'g-resp'},[el('b',{text:(part.label||fa(pi+1))+': '+(part.prompt||'')}),el('div',{text:'نتیجه: '+(val.answer||'—')}),part.requiresReason?el('div',{text:(part.reasonPrompt||'دلیل')+': '+(val.reason||'—')}):null,pg!=null?el('div',{class:'muted',text:'نمرهٔ گام: '+fa(S.fmtScore(pg))+' از '+fa(S.fmtScore(part.score||0))}):null,fb?el('div',{class:'muted',text:'بازخورد معلم: '+fb}):null]);})]) : el('div', {class: 'g-resp'}, [el('span', {class: 'muted', text: 'پاسخ شما: '}), rt != null ? richEl('span', '', rt) : el('i', {class: 'muted', text: 'بدون پاسخ'})]),
          q.assessmentParts&&Array.isArray(q.assessmentParts)&&q.mode!=='proof'?el('div',{class:'card',style:'padding:8px;margin:6px 0'},q.assessmentParts.map(function(part,pi){var stepLines=String(r||'').split('\n'),pg=(raw.part_grades||{})[keyIndex+':'+pi],fb=(raw.part_feedback||{})[keyIndex+':'+pi];return el('div',{class:'g-resp'},[el('b',{text:(part.label||fa(pi+1))+': '+(part.prompt||'')+(pg!=null?' ('+fa(S.fmtScore(pg))+' از '+fa(S.fmtScore(part.score||0))+')':'')}),stepLines[pi]?el('div',{text:'پاسخ: '+stepLines[pi]}):null,fb?el('div',{class:'muted',text:'بازخورد معلم: '+fb}):null]);})):null,
          ct ? el('div', {class: 'g-resp muted', style: 'font-size:13px'}, [el('span', {text: 'پاسخ درست: '}), richEl('span', '', ct)]) : null,
          raw.graded && q.explanation ? el('div', {class: 'alert info', style: 'font-size:13px', text: 'توضیح: ' + q.explanation}) : null,
          (imgs[q.id] || imgs[String(i)] || []).length ? el('div', {class: 'st-imgs'}, (imgs[q.id] || imgs[String(i)]).map(function (u) { return answerMedia(u); })) : null]));
      });
    } catch (e) { S.showErr(body, e); }
  }

  /* ================================================================ شارژ کیف پول (Edge Function wallet-payment) */
  var MIN_TOP_UP = 100000, STEP = 10000, MAX_BALANCE = 10000000;
  /* V246 — پنجرهٔ تعرفه‌ها (همان نرخ‌های سرور: سؤال ۱۰۰۰، تصویر ۱۰۰۰، صوت ۲/۴/۶ هزار، چاپ ۱۰۰۰+۱۰۰۰ تصویر، بازیابی ۱۰۰۰/سؤال) */
  function tariffDlg() {
    var rows = [['هر سؤال آزمون آنلاین', '۱٬۰۰۰'], ['هر تصویر (سؤال/گزینه/«تصویر خودم»)', '۱٬۰۰۰'], ['صوت سؤال تا ۱ مگابایت', '۲٬۰۰۰'], ['صوت سؤال تا ۲ مگابایت', '۴٬۰۰۰'], ['صوت سؤال تا ۳ مگابایت', '۶٬۰۰۰'], ['چاپ: هر سؤال', '۱٬۰۰۰'], ['چاپ: هر تصویر', '۱٬۰۰۰'], ['فایل Word آزمون: هر نسخه (دانلود نامحدود)', '۲۰٬۰۰۰'], ['بازیابی پشتیبان: هر سؤال', '۱٬۰۰۰']];
    var bg = el('div', {class: 'modal-bg', onclick: function (e) { if (e.target === bg) bg.remove(); }});
    // V247 — بدون دکمهٔ «بستن»؛ ✕ قرمز هم‌ردیف عنوان
    var m = el('div', {class: 'modal tariff-modal'}, [el('div', {class: 'tariff-head'}, [el('h2', {text: 'تعرفه‌ها'}), el('button', {class: 'x tariff-x', text: '✕', 'aria-label': 'بستن', onclick: function () { bg.remove(); }})]),
      el('div', {class: 'tariff'}, rows.map(function (r) { return el('div', {class: 'tariff-r'}, [el('span', {text: r[0]}), el('b', {text: r[1] + ' تومان'})]); }))]);
    bg.appendChild(m); document.body.appendChild(bg);
  }
  function topUpCard(balance, refresh) {
    var initVal = 200000;
    try { var sp = Number(sessionStorage.getItem('lp-selected-pkg')); if (sp >= MIN_TOP_UP) initVal = sp; sessionStorage.removeItem('lp-selected-pkg'); sessionStorage.removeItem('lp-selected-pkg-title'); } catch (e) {}
    var amt = el('input', {type: 'number', step: STEP, min: MIN_TOP_UP, value: initVal, style: 'direction:ltr'});
    var msg = el('div');
    /* V395 — انتخاب درگاه پرداخت (زرین‌پال / زیبال) با آیکن: پنجرهٔ انتخاب بعد از زدن دکمهٔ
       «رفتن به درگاه امن» باز می‌شود. فهرست از سرور می‌آید؛ اگر فقط یک درگاه باشد پنجره باز
       نمی‌شود و همان درگاه استفاده می‌شود. */
    var chosenProvider = null;
    var provList = [];
    (async function () {
      try {
        var pr = await S.http('/functions/v1/wallet-payment', {method: 'POST', body: {action: 'providers'}});
        provList = (pr && pr.providers) || [];
      } catch (e) { provList = []; }
    })();
    /* V395 — نشان رسمی دو درگاه به‌صورت SVG درون‌خطی (بدون فایل تصویری؛ از لوگوی رسمی
       برداری شده، بوم ۱۰۰×۱۰۰ با نقش‌مایهٔ ۸۸×۸۸). */
    var GW_PATHS = {
      zarinpal: '<path d="M 50.00 9.54 L 88.89 9.54 Q 93.61 9.54 93.61 15.04 L 63.75 88.11 Q 62.18 90.86 57.07 90.86 L 23.68 90.86 Q 17.39 90.86 17.39 84.96 L 26.04 60.61 L 27.17 58.29 M 27.17 58.29 C 34.71 59.14 42.22 56.51 47.59 51.15 C 52.96 45.80 55.59 38.29 54.76 30.75 Q 53.14 18.96 48.04 12.68 Q 45.68 11.11 50.00 9.54 Z" fill="#FDD20A"/><path d="M 29.96 9.54 C 43.20 9.54 53.93 20.26 53.93 33.50 C 53.93 46.74 43.20 57.46 29.96 57.46 C 16.73 57.46 6.00 46.74 6.00 33.50 C 6.00 20.26 16.73 9.54 29.96 9.54 Z" fill="#0A33FF"/><path d="M 44.03 14.10 C 49.73 18.23 53.33 24.66 53.86 31.68 C 54.39 38.70 51.81 45.60 46.81 50.55 C 41.80 55.50 34.87 57.99 27.86 57.37 L 44.38 13.62 Z" fill="#0A28C8"/>',
      zibal: '<path d="M 59.33 17.63 Q 62.22 14.73 65.12 17.63 L 68.41 20.91 Q 71.30 23.81 68.41 26.70 L 60.23 34.88 Q 57.33 37.78 54.44 34.88 L 51.15 31.59 Q 48.25 28.70 51.15 25.80 Z" fill="#0000B8"/><path d="M 29.74 28.36 Q 33.59 24.51 37.44 28.36 L 48.25 39.17 Q 52.10 43.02 48.25 46.86 L 28.01 67.10 Q 24.16 70.95 20.31 67.10 L 9.50 56.29 Q 5.65 52.44 9.50 48.60 Z" fill="#0000B8"/><path d="M 72.77 32.82 Q 76.19 29.40 79.61 32.82 L 91.28 44.49 Q 94.70 47.90 91.28 51.32 L 70.18 72.42 Q 66.76 75.84 63.34 72.42 L 51.67 60.75 Q 48.25 57.33 51.67 53.92 Z" fill="#0000B8"/><path d="M 41.08 64.50 Q 43.02 62.57 44.95 64.50 L 50.16 69.72 Q 52.10 71.65 50.16 73.58 L 40.41 83.34 Q 38.48 85.27 36.55 83.34 L 31.33 78.12 Q 29.40 76.19 31.33 74.26 Z" fill="#0000B8"/>'
    };
    function gatewayIcon(id) {
      var tile = id === 'zibal' ? '#F1F4FF' : '#F4F6FA';
      var body = GW_PATHS[id];
      if (!body) body = '<path d="M 42 42 L 58 42 L 58 58 L 42 58 Z" fill="#7A8494"/>';
      return '<svg viewBox="0 0 34 34" width="34" height="34" aria-hidden="true">' +
        '<rect width="34" height="34" rx="10" fill="' + tile + '"/>' +
        '<g transform="translate(3.2 3.2) scale(0.276)">' + body + '</g></svg>';
    }
    function gatewayChooser(list) {
      return new Promise(function (resolve) {
        var bg = el('div', {class: 'modal-bg gw-scrim'});
        var tiles = list.map(function (p) {
          return el('button', {class: 'gw-tile', type: 'button', onclick: function () { bg.remove(); resolve(p.id); }}, [
            el('span', {class: 'gw-ico', html: gatewayIcon(p.id)}),
            el('span', {class: 'gw-name', text: p.label || p.id})
          ]);
        });
        var m = el('div', {class: 'modal gw-modal'}, [
          el('div', {class: 'tariff-head'}, [el('h2', {text: 'درگاه پرداخت را انتخاب کنید'}),
            el('button', {class: 'x', text: '✕', 'aria-label': 'بستن', onclick: function () { bg.remove(); resolve(null); }})]),
          el('div', {class: 'gw-list'}, tiles),
          el('div', {class: 'muted', style: 'font-size:12px;margin-top:8px', text: 'پرداخت امن با کارت‌های عضو شتاب'})
        ]);
        bg.appendChild(m);
        bg.addEventListener('click', function (e) { if (e.target === bg) { bg.remove(); resolve(null); } });
        document.body.appendChild(bg);
      });
    }
    var card = el('div', {class: 'card topup-card', style: 'margin-top:16px'}, [el('h3', {text: '💳 شارژ امن کیف پول'}), /* V246 — تعرفه‌ها به پنجرهٔ کارت موجودی رفت */
      /* V243 — چیدمان جمع‌وجور: چیپ‌های مبلغ (انتخاب‌شده رنگی) + فیلد کوتاه + دکمهٔ معمولی در یک ردیف */
      el('div', {class: 'row topup-chips'}, [100000, 200000, 500000, 1000000].map(function (v) { var b = el('button', {class: 'chip topup-chip' + (num(amt.value) === v ? ' on' : ''), type: 'button', text: S.money(v), onclick: function () { amt.value = v; card.querySelectorAll('.topup-chip').forEach(function (x) { x.classList.toggle('on', x === b); }); }}); return b; })),
      el('div', {class: 'row topup-row'}, [el('label', {class: 'topup-lbl', text: 'مبلغ (تومان)'}), amt, el('button', {class: 'btn topup-go', text: 'رفتن به درگاه امن', onclick: async function () {
        var a = num(en(amt.value)); msg.innerHTML = '';
        try {
          if (a < MIN_TOP_UP) throw new Error('حداقل شارژ ۱۰۰٬۰۰۰ تومان است.');
          if (a % STEP !== 0) throw new Error('مبلغ شارژ باید مضربی از ۱۰٬۰۰۰ تومان باشد.');
          if (a > MAX_BALANCE || num(balance) + a > MAX_BALANCE) throw new Error('موجودی پس از شارژ از سقف ۱۰٬۰۰۰٬۰۰۰ تومان بیشتر می‌شود.');
          if (provList.length > 1 && !chosenProvider) {
            var picked = await gatewayChooser(provList);
            if (!picked) return;
            chosenProvider = picked;
          }
          var d = await S.http('/functions/v1/wallet-payment', {method: 'POST', body: {amount_toman: a, provider: chosenProvider}});
          if (d && d.error) throw new Error((d.code ? d.code + ': ' : '') + d.error);
          if (d.credited) { msg.appendChild(el('div', {class: 'alert ok', text: '✅ شارژ انجام شد (حالت آزمایشی). موجودی: ' + S.money(d.balance)})); refresh(); return; }
          var u; try { u = new URL(d.url); } catch (e) { throw new Error('نشانی درگاه معتبر نیست.'); }
          var h = u.hostname.toLowerCase(), sb = new URL(S.config.url).hostname;
          // V395.3 — صفحهٔ واسط پرداخت روی دامنهٔ خودمان (…/pay-go.html?u=<درگاه>) هم مجاز است؛
          // زرین‌پال «ارجاع‌دهنده» را از دامنهٔ ثبت‌شده می‌خواهد و وب/اپ باید اول از این صفحه رد شوند.
          // پارامتر u باید https و روی میزبان رسمی زرین‌پال باشد (جلوگیری از بازکردن مسیر دلخواه).
          var hopTarget = '';
          try { hopTarget = u.searchParams.get('u') || ''; } catch (e2) { hopTarget = ''; }
          var isHop = h === location.hostname && /\/pay-go\.html$/.test(u.pathname) && /^https:\/\/payment\.zarinpal\.com\//.test(hopTarget);
          if (u.protocol !== 'https:' || !(h === 'payment.zarinpal.com' || h === 'gateway.zibal.ir' || h === 'idpay.ir' || /\.idpay\.ir$/.test(h) || h === sb || isHop)) throw new Error('نشانی درگاه در فهرست مجاز نیست.');
          msg.appendChild(el('div', {class: 'alert info', html: 'سفارش ' + fa(d.order_id) + ' ثبت شد؛ در حال انتقال به درگاه امن' + (d.provider === 'zarinpal' ? ' زرین‌پال' : d.provider === 'zibal' ? ' زیبال' : d.provider === 'idpay' ? ' آیدی‌پی' : '') + (d.sandbox ? ' (آزمایشی)' : '') + '… <a href="' + esc(d.url) + '" target="_blank" rel="noopener">اگر منتقل نشدید اینجا بزنید</a>'}));
          window.open(d.url, '_blank', 'noopener');
        } catch (e) { msg.appendChild(el('div', {class: 'alert error', text: errMsg(e)})); }
      }})]), msg]);
    amt.classList.add('topup-amt'); amt.addEventListener('input', function () { card.querySelectorAll('.topup-chip').forEach(function (x) { x.classList.toggle('on', num(en(x.textContent)) === num(en(amt.value))); }); });
    return card;
  }

  /* ================================================================ پنل مدیر */
  async function managerTeachersPage(c, arg) {
    arg = arg || {};
    S.loading(c);
    try {
      var schools = await S.rpcObj('native_teacher_schools_v61', {}).then(function (x) { return (x && x.items) || []; }).catch(function () { return []; });
      var schoolFilterId = arg.schoolId || (schools[0] && schools[0].id) || '';
      var teacherReq = schoolFilterId ? S.rpcObj('native_manager_school_teachers_v336', {p_school: schoolFilterId}) : S.rpcObj('native_manager_teachers_v37', {});
      var r = await Promise.all([teacherReq, S.rpcObj('native_manager_invites_v40b', {}).catch(function () { return {items: []}; })]);
      var list = chk(r[0]).items || [], invites = r[1].items || [];
      c.innerHTML = '';
      var refresh = function () { managerTeachersPage(c, {schoolId: schoolFilterId}); };
      /* دعوت */
      var cnt = el('select', {style: 'border:1px solid var(--line);border-radius:10px;padding:8px'}); [1, 2, 3, 4, 5].forEach(function (n) { cnt.appendChild(el('option', {value: String(n), text: fa(n) + ' کد'})); });
      var sch = el('select', {style: 'border:1px solid var(--line);border-radius:10px;padding:8px'}); sch.appendChild(el('option', {value: '', text: 'مدرسهٔ اصلی'})); schools.forEach(function (s) { sch.appendChild(el('option', {value: s.id, text: s.name})); }); if (schoolFilterId) sch.value = schoolFilterId;
      var inv = el('div', {class: 'card'}, [el('h3', {text: '✉ دعوت معلم'}), el('div', {class: 'row', style: 'margin-bottom:10px'}, [cnt, schools.length > 1 ? sch : null, el('button', {class: 'btn sm', text: '➕ ساخت کد دعوت', onclick: async function () { try { var n = Number(cnt.value); var raw = sch.value ? await S.rpcObj('native_manager_create_teacher_invites_v62', {p_count: n, p_school: sch.value}) : await S.rpcObj('native_manager_create_teacher_invites_v40b', {p_count: n}); chk(raw); toast('کد دعوت ساخته شد.', 'ok'); refresh(); } catch (e) { if (!(e && e.requested)) toast(errMsg(e), 'err'); } }})])]);
      if (invites.length) inv.appendChild(el('table', {class: 'tbl'}, [el('thead', {}, [el('tr', {}, ['کد', 'انقضا', 'وضعیت', ''].map(function (h) { return el('th', {text: h}); }))]), el('tbody', {}, invites.map(function (i) { var st = i.used ? ['استفاده‌شده' + (i.used_at ? ' · ' + S.fmtDate(i.used_at) : ''), 'ok'] : i.revoked ? ['باطل‌شده', ''] : ['فعال', 'brand']; return el('tr', {}, [el('td', {}, [el('span', {class: 'code', text: i.code}), el('button', {class: 'icon-btn', title: 'کپی', html: '⧉', onclick: function () { navigator.clipboard && navigator.clipboard.writeText(i.code); toast('کپی شد.', 'ok'); }})]), el('td', {class: 'muted', style: 'font-size:12px', text: S.fmtDate(i.expires_at)}), el('td', {}, [el('span', {class: 'chip ' + st[1], text: st[0]})]), el('td', {}, [!i.used && !i.revoked ? el('button', {class: 'icon-btn danger', title: 'ابطال', html: '⛔', onclick: async function () { try { chk(await S.rpcObj('native_manager_revoke_invite_v40b', {p_invite: i.id})); refresh(); } catch (e) { if (!(e && e.requested)) toast(errMsg(e), 'err'); } }}) : el('button', {class: 'icon-btn danger', title: 'حذف', html: '🗑', onclick: async function () { try { try { chk(await S.rpcObj('native_manager_delete_invite_v61', {p_invite: i.id})); } catch (e1) { chk(await S.rpcObj('native_manager_revoke_invite_v40b', {p_invite: i.id})); } refresh(); } catch (e) { if (!(e && e.requested)) toast(errMsg(e), 'err'); } }})])]); }))]));
      c.appendChild(inv);
      /* معلم‌ها */
      var schoolSel = el('select', {style: 'border:1px solid var(--line);border-radius:10px;padding:8px'});
      schools.forEach(function (s) { schoolSel.appendChild(el('option', {value: s.id, text: s.name})); });
      if (schoolFilterId) schoolSel.value = schoolFilterId;
      schoolSel.addEventListener('change', function () { managerTeachersPage(c, {schoolId: schoolSel.value}); });
      var card = el('div', {class: 'card', style: 'margin-top:16px'}, [el('div', {class: 'row'}, [el('h3', {class: 'grow', text: '👩‍🏫 معلم‌های مدرسه (' + fa(list.length) + ')'}), schools.length > 1 ? schoolSel : null].filter(Boolean))]);
      if (!list.length) card.appendChild(S.emptyBox('👩‍🏫', 'هنوز معلمی عضو نشده است. با کد دعوت بالا معلم اضافه کنید.'));
      else card.appendChild(el('table', {class: 'tbl'}, [el('thead', {}, [el('tr', {}, ['نام', 'نام کاربری', 'کد پرسنلی', 'تلفن', 'کیف پول', 'وضعیت', ''].map(function (h) { return el('th', {text: h}); }))]),
        el('tbody', {}, list.map(function (t) { var active = t.status === 'active'; return el('tr', {}, [el('td', {html: '<b>' + esc(t.full_name || '') + '</b><div class="muted" style="font-size:12px">' + esc(t.email || '') + '</div>'}), el('td', {}, [el('span', {class: 'code', text: t.username || '—'})]), el('td', {text: t.employee_code || '—'}), el('td', {text: t.phone || '—'}), el('td', {text: S.money(t.wallet_balance || 0)}), el('td', {}, [el('span', {class: 'chip ' + (active ? 'ok' : ''), text: active ? 'فعال' : 'غیرفعال'})]),
          el('td', {}, [el('div', {class: 'acts'}, [
            el('button', {class: 'icon-btn', title: 'انتقال اعتبار', html: '💸', onclick: function () { transferDlg(t, refresh); }}),
            el('button', {class: 'icon-btn', title: 'کلاس‌های معلم', html: '🏫', onclick: function () { S.go('school', {teacherId: t.id, teacherName: t.full_name}); }}),
            el('button', {class: 'icon-btn', title: active ? 'غیرفعال‌سازی' : 'فعال‌سازی', html: active ? '⏸' : '▶', onclick: async function () { try { chk(await S.rpcObj(schoolFilterId ? 'native_manager_set_teacher_active_v336' : 'native_manager_set_teacher_active_v40b', schoolFilterId ? {p_teacher: t.id, p_school: schoolFilterId, p_active: !active} : {p_teacher: t.id, p_active: !active})); refresh(); } catch (e) { if (!(e && e.requested)) toast(errMsg(e), 'err'); } }}),
            el('button', {class: 'icon-btn danger', title: 'حذف از مدرسه', html: '🗑', onclick: async function () { if (!(await S.confirmDlg('حذف معلم', '«' + esc(t.full_name) + '» از مدرسه حذف شود؟', 'حذف', true))) return; try { chk(await S.rpcObj('native_manager_remove_teacher_v40b', schoolFilterId ? {p_teacher: t.id, p_school: schoolFilterId} : {p_teacher: t.id})); toast('حذف شد.', 'ok'); refresh(); } catch (e) { if (!(e && e.requested)) toast(errMsg(e), 'err'); } }})])])]); }))]));
      c.appendChild(card);
    } catch (e) { S.showErr(c, e); }
  }
  function transferDlg(t, refresh) {
    var bg = el('div', {class: 'modal-bg'}); var amt = el('input', {type: 'number', step: 1000, min: 1000, value: 50000, style: 'direction:ltr'}); var msg = el('div');
    var m = el('div', {class: 'modal'}, [el('button', {class: 'x', text: '✕', onclick: function () { bg.remove(); }}), el('h2', {text: '💸 انتقال اعتبار به ' + (t.full_name || 'معلم')}), el('div', {class: 'field'}, [el('label', {text: 'مبلغ (تومان، مضرب ۱٬۰۰۰)'}), amt]), msg,
      el('div', {class: 'row'}, [el('button', {class: 'btn', text: 'انتقال', onclick: async function () { var a = num(en(amt.value)); msg.innerHTML = ''; if (!(a > 0 && a % 1000 === 0)) return msg.appendChild(el('div', {class: 'alert error', text: 'مبلغ انتقال باید مثبت و مضرب ۱٬۰۰۰ تومان باشد.'})); try { var raw = chk(await S.rpcObj('native_manager_transfer_wallet_v38', {p_teacher: t.id, p_amount_toman: a, p_operation: uuid()})); /* V202 — پیام کسر وسط صفحه، فقط با «تأیید» بسته می‌شود */ bg.remove(); await S.costDoneDlg(raw.amount || a, raw.manager_balance, 'به ' + esc(t.full_name || 'معلم') + ' منتقل شد · موجودی معلم: ' + S.money(raw.teacher_balance || 0)); refresh(); } catch (e) { msg.appendChild(el('div', {class: 'alert error', text: errMsg(e)})); } }}), el('button', {class: 'btn light', text: 'بستن', onclick: function () { bg.remove(); }})])]);
    bg.appendChild(m); document.body.appendChild(bg);
  }
  /* V340 — دفترچهٔ کارنامهٔ مدرسه: آمار کلاس‌ها + کارنامهٔ کامل هر کلاس، بعد انتخاب قالب */
  async function managerBooklet(node, title) {
    var P = window.ExamReportCard;
    if (!P) { S.printSection(title || 'کارنامهٔ مدرسه', node); return; }
    toast('در حال آماده‌سازی دفترچهٔ مدرسه…', 'info');
    try {
      var stats = chk(await S.api.managerClassStats());
      var classes = (stats.classes || []).slice(0, 40), reports = [];
      for (var i = 0; i < classes.length; i++) {
        try {
          var d = chk(await S.rpcObj('native_manager_class_report_v1', {p_class: classes[i].id}));
          var pl = P.fromManagerClass(d);
          if (!pl.cols.length || !pl.rows.length) continue;
          pl.teacher = classes[i].teacher || '';
          pl.grade = classes[i].grade || '';
          reports.push(pl);
        } catch (e2) { /* کلاس بدون آزمونِ تصحیح‌شده از دفترچه بیرون می‌ماند */ }
      }
      P.withFallback(P.fromManagerSchool(stats, reports), title || 'کارنامهٔ مدرسه', node);
    } catch (e) { toast(errMsg(e), 'err'); }
  }
  /* V230 — جدول مقایسهٔ کلاس‌ها + روند ۶ ماه + پرتکرارترین آزمون‌ها؛ دکمهٔ «ذخیرهٔ PDF» */
  function classCompare(d) {
    var box = el('div');
    var classes = d.classes || [], months = d.months || [], top = d.top_exams || [];
    var head = el('div', {class: 'row', style: 'margin-bottom:8px'}, [el('h3', {class: 'grow', text: '📊 مقایسهٔ کلاس‌ها'}), el('button', {class: 'btn light sm no-print', text: '🖨 کارنامهٔ مدرسه (PDF)', onclick: function () { managerBooklet(box, 'کارنامهٔ مدرسه'); }})]);
    box.appendChild(head);
    if (!classes.length) { box.appendChild(S.emptyBox('📊', 'هنوز کلاسی در مدارس شما ثبت نشده است.')); return box; }
    function pctCell(v) { if (v == null) return el('td', {text: '—'}); var n = Number(v); return el('td', {}, [el('div', {class: 'cmp-bar'}, [el('span', {class: n >= 70 ? 'g' : n >= 50 ? 'y' : 'r', style: 'width:' + Math.max(2, Math.min(100, n)) + '%'}), el('b', {text: fa(n.toFixed(1)) + '٪'})])]); }
    box.appendChild(el('table', {class: 'tbl cmp-tbl'}, [el('thead', {}, [el('tr', {}, ['کلاس', 'مدرسه', 'معلم', 'دانش‌آموز', 'آزمون', 'پاسخ', 'میانگین درصد', 'پراکندگی', 'زیر ۵۰٪'].map(function (h) { return el('th', {text: h}); }))]),
      el('tbody', {}, classes.map(function (k) { return el('tr', {}, [el('td', {text: k.name + (k.grade ? ' · ' + S.gradeLabel(k.grade) : '') + (k.field ? ' · ' + k.field : '')}), el('td', {text: k.school || '—'}), el('td', {text: k.teacher || 'بدون معلم'}), el('td', {text: fa(k.students || 0)}), el('td', {text: fa(k.exams || 0)}), el('td', {text: fa(k.graded || 0) + ' / ' + fa(k.answers || 0)}), pctCell(k.average_percent), el('td', {text: k.spread_percent == null ? '—' : '±' + fa(k.spread_percent) + '٪'}), el('td', {text: fa(k.below_half || 0)})]); }))]));
    if (months.length) {
      var mx = Math.max.apply(null, months.map(function (m) { return Number(m.answers) || 0; }).concat([1]));
      box.appendChild(el('div', {class: 'muted', style: 'font-size:12px;margin:14px 0 6px', text: 'روند ۶ ماه اخیر (ستون: تعداد پاسخ تصحیح‌شده، عدد بالا: میانگین درصد)'}));
      box.appendChild(el('div', {class: 'cmp-months'}, months.map(function (m) { return el('div', {class: 'cmp-m'}, [el('b', {text: m.average_percent == null ? '—' : fa(m.average_percent) + '٪'}), el('i', {style: 'height:' + Math.max(4, Math.round(70 * (Number(m.answers) || 0) / mx)) + 'px'}), el('small', {text: S.jalaliDisplay(m.month + '-15T00:00:00Z').slice(0, 7)})]); })));
    }
    if (top.length) {
      box.appendChild(el('div', {class: 'muted', style: 'font-size:12px;margin:14px 0 6px', text: 'آزمون‌های با بیشترین شرکت‌کننده'}));
      box.appendChild(el('table', {class: 'tbl'}, [el('thead', {}, [el('tr', {}, ['آزمون', 'معلم', 'پاسخ', 'میانگین درصد'].map(function (h) { return el('th', {text: h}); }))]),
        el('tbody', {}, top.map(function (t) { return el('tr', {}, [el('td', {text: t.title || ''}), el('td', {text: t.teacher || '—'}), el('td', {text: fa(t.answers || 0)}), pctCell(t.average_percent)]); }))]));
    }
    return box;
  }
  /* V337.1 — داشبورد مدیر: نمای کلی / کارنامه، هم‌چیدمان با اپ و بدون جدول‌های شلخته */
  /* ================================================================ V344.1 — کارنامه (PDF) مدیر
     همان ManagerReportsScreen اپ (V340): انتخاب گونه → کلاس → کارنامهٔ کلاس یا یک
     دانش‌آموز → انتخاب یکی از ۱۰ قالب → پیش‌نمایش → چاپ/PDF. دفترچهٔ مدرسه هم از همین‌جا.
     هیچ RPC تازه‌ای لازم نیست: native_manager_class_stats_v1 + native_manager_class_report_v1. */
  async function managerReportCardsPage(c, arg) {
    arg = arg || {};
    var kind = arg.kind || null;          /* null | 'class' | 'student' */
    var classId = arg.classId || null;
    var box = el('div', {class: 'mgr-rc'});
    c.innerHTML = '';
    c.appendChild(box);
    function reload(a) { managerReportCardsPage(c, a); }
    function head(title, sub, backArg) {
      var row = el('div', {class: 'row', style: 'margin-bottom:10px;align-items:center'}, [
        el('div', {class: 'grow'}, [el('h2', {style: 'margin:0;font-size:20px', text: title}), el('div', {class: 'muted', text: sub})])
      ]);
      if (backArg !== undefined) row.appendChild(el('button', {class: 'btn light sm', text: 'بازگشت', onclick: function () { reload(backArg); }}));
      box.appendChild(row);
    }
    var P = window.ExamReportCard;
    if (!P) { box.appendChild(el('div', {class: 'alert error', text: 'موتور کارنامه بارگذاری نشد.'})); return; }

    /* ---- گام ۱: انتخاب گونه ---- */
    if (!kind) {
      head('کارنامه (PDF)', 'کارنامهٔ کلاس، دانش‌آموز و مدرسه با ۱۰ قالب آماده؛ پس از انتخاب قالب، پیش‌نمایش و چاپ/PDF.');
      var opts = [
        ['کارنامهٔ کلاس', 'نمرهٔ همهٔ دانش‌آموزان یک کلاس در همهٔ آزمون‌ها، با میانگین و رتبه.', 'reports', 'linear-gradient(135deg,#2878DB,#24B8C8)', function () { reload({kind: 'class'}); }],
        ['کارنامهٔ دانش‌آموز', 'کارنامهٔ یک دانش‌آموز با رتبه در کلاس و تحلیل درس‌ها.', 'students', 'linear-gradient(135deg,#6C63F5,#27C4A8)', function () { reload({kind: 'student'}); }],
        ['کارنامهٔ مدرسه (دفترچه)', 'نمای کلی مدرسه + خلاصهٔ مقایسهٔ کلاس‌ها + کارنامهٔ کامل هر کلاس در یک فایل.', 'print', 'linear-gradient(135deg,#7A5AF8,#B07BFF)', function () { managerBooklet(box, 'کارنامهٔ مدرسه'); }]
      ];
      var M = window.SiteMobile;
      box.appendChild(el('div', {class: 'dk-cards'}, opts.map(function (k) {
        return el('button', {class: 'dk-gcard', style: 'background:' + k[3], onclick: k[4]}, [
          el('div', {class: 'm-deck-top'}, [el('span', {class: 'm-deck-ic', html: (M && M.icons[k[2]]) || ''}), el('small', {text: 'مدرسه'})]),
          el('b', {text: k[0]}), el('span', {class: 'dk-gdesc', text: k[1]})
        ]);
      })));
      return;
    }

    /* ---- گام ۲: فهرست کلاس‌ها ---- */
    if (!classId) {
      head(kind === 'class' ? 'کارنامهٔ کلاس' : 'کارنامهٔ دانش‌آموز', 'کلاس را انتخاب کنید.', {});
      var list = el('div'); box.appendChild(list); S.loading(list);
      var stats;
      try { stats = chk(await S.api.managerClassStats()); }
      catch (e) { list.innerHTML = ''; list.appendChild(el('div', {class: 'alert error', text: errMsg(e)})); list.appendChild(el('button', {class: 'btn light', text: 'تلاش دوباره', onclick: function () { reload(arg); }})); return; }
      var classes = stats.classes || [];
      list.innerHTML = '';
      if (!classes.length) { list.appendChild(S.emptyBox('🏫', 'کلاسی برای این مدرسه ثبت نشده است.')); return; }
      list.appendChild(el('p', {class: 'muted', text: 'تعداد کلاس‌ها: ' + fa(classes.length)}));
      classes.forEach(function (k) {
        var meta = [k.teacher || 'بدون معلم', k.school || '', fa(k.students || 0) + ' دانش‌آموز', fa(k.exams || 0) + ' آزمون'].filter(Boolean).join(' · ');
        list.appendChild(el('div', {class: 'card', style: 'margin-top:10px'}, [
          el('b', {text: k.name || 'کلاس'}),
          el('div', {class: 'muted', style: 'margin:4px 0 8px', text: meta}),
          el('button', {class: 'btn sm', text: kind === 'class' ? 'ساخت کارنامهٔ کلاس' : 'انتخاب دانش‌آموز', onclick: function () { reload({kind: kind, classId: k.id}); }})
        ]));
      });
      return;
    }

    /* ---- گام ۳: کارنامهٔ کلاس یا انتخاب دانش‌آموز ---- */
    head(kind === 'class' ? 'کارنامهٔ کلاس' : 'کارنامهٔ دانش‌آموز', 'در حال دریافت…', {kind: kind});
    var body = el('div'); box.appendChild(body); S.loading(body);
    var d;
    try { d = chk(await S.rpcObj('native_manager_class_report_v1', {p_class: classId})); }
    catch (e2) { body.innerHTML = ''; body.appendChild(el('div', {class: 'alert error', text: errMsg(e2)})); return; }
    body.innerHTML = '';
    if (kind === 'class') {
      /* جدول و دکمهٔ PDF از همان تابع مشترک V260.8 می‌آید (بدون تکرار کد). */
      body.appendChild(classReport(d));
      return;
    }
    var students = d.students || [];
    if (!students.length) { body.appendChild(S.emptyBox('🎓', 'این کلاس دانش‌آموزی ندارد.')); return; }
    body.appendChild(el('p', {class: 'muted', text: 'دانش‌آموز را انتخاب کنید.'}));
    students.forEach(function (st) {
      var name = st.full_name || st.username || '';
      body.appendChild(el('div', {class: 'card row', style: 'margin-top:8px;align-items:center'}, [
        el('b', {class: 'grow', text: name}),
        el('button', {class: 'btn sm', text: 'ساخت کارنامه', onclick: function () { P.withFallback(P.fromManagerStudent(d, name), 'کارنامهٔ ' + name, body); }})
      ]));
    });
  }

  async function managerDashboardPage(c, arg) {
    arg = arg || {};
    var report = !!arg.report;
    S.loading(c);
    var summary = null, stats = null, summaryErr = null, statsErr = null;
    var tasks = [S.api.managerSummary().then(chk).catch(function (e) { summaryErr = e; return null; })];
    if (report) tasks.push(S.api.managerClassStats().then(chk).catch(function (e) { statsErr = e; return null; }));
    var rr = await Promise.all(tasks);
    summary = rr[0]; stats = rr[1] || null;
    c.innerHTML = '';
    var refresh = function () { managerDashboardPage(c, arg); };
    var wrap = el('div', {class: 'mgr-dash'});
    c.appendChild(wrap);
    wrap.appendChild(el('div', {class: 'card mgr-dash-head'}, [
      el('h2', {style: 'margin:0;font-size:20px', text: report ? 'کارنامه مدرسه' : 'داشبورد مدیر'}),
      el('div', {class: 'muted', text: report ? 'پاسخ‌ها، میانگین‌ها و فعالیت معلم‌ها در همهٔ مدارس فعال شما' : 'نمای کلی مدارس تحت مدیریت شما'})
    ]));
    wrap.appendChild(el('div', {class: 'tabs mgr-dash-tabs'}, [
      el('button', {class: report ? '' : 'on', text: 'نمای کلی', onclick: function () { S.go('dashboard', {}); }}),
      el('button', {class: report ? 'on' : '', text: 'کارنامه مدرسه', onclick: function () { S.go('dashboard', {report: true}); }})
    ]));
    if (!summary) {
      wrap.appendChild(el('div', {class: 'alert error', text: errMsg(summaryErr || new Error('دریافت اطلاعات مدرسه ناموفق بود.'))}));
      wrap.appendChild(el('button', {class: 'btn light', text: 'تلاش دوباره', onclick: refresh}));
      return;
    }
    var multi = String(summary.school_name || '').indexOf('، ') >= 0;
    var location = [summary.province, summary.city].filter(Boolean).join('، ');
    wrap.appendChild(el('div', {class: 'card mgr-dash-context'}, [
      el('div', {class: 'muted', style: 'font-size:12px', text: 'مدرسه‌های تحت مدیریت'}),
      el('h3', {style: 'margin:4px 0', text: summary.school_name || 'مدرسه'}),
      (!multi && location) ? el('div', {class: 'muted', text: location}) : null,
      el('div', {class: 'muted', style: 'font-size:12px;margin-top:6px', text: 'آمار این صفحه مجموع همهٔ مدارس فعال شماست.'})
    ].filter(Boolean)));
    function kpi(v, l, panel) {
      var kids = [el('div', {class: 'v num', text: v}), el('div', {class: 'l', text: l})];
      if (!panel) return el('div', {class: 'card stat'}, kids);
      return el('button', {class: 'card stat stat-link', type: 'button', 'aria-label': l, onclick: function () { S.go(panel); }}, kids);
    }
    function pct(v) { if (v == null) return '—'; var n = Number(v); return fa(n % 1 === 0 ? String(n) : n.toFixed(1)) + '٪'; }
    if (!report) {
      wrap.appendChild(el('div', {class: 'grid4 mgr-dash-grid'}, [
        kpi(fa(summary.teachers || 0), 'معلم', 'teachers'),
        kpi(fa(summary.students || 0), 'دانش‌آموز', 'students'),
        kpi(fa(summary.classes || 0), 'کلاس', 'classes'),
        kpi(fa(summary.exams || 0), 'آزمون', null)
      ]));
      wrap.appendChild(el('div', {class: 'card mgr-dash-section'}, [
        el('h3', {text: 'دسترسی سریع'}),
        el('div', {class: 'mgr-actions'}, [
          el('button', {class: 'btn light', text: '🏫 مدارس', onclick: function () { S.go('school'); }}),
          el('button', {class: 'btn light', text: '👩‍🏫 معلم‌ها', onclick: function () { S.go('teachers'); }}),
          el('button', {class: 'btn light', text: '🏫 کلاس‌ها', onclick: function () { S.go('classes'); }}),
          el('button', {class: 'btn light', text: '🎓 دانش‌آموزان', onclick: function () { S.go('students'); }}),
          el('button', {class: 'btn light', text: '👛 کیف پول', onclick: function () { S.go('wallet'); }})
        ])
      ]));
      wrap.appendChild(el('div', {class: 'card mgr-dash-section'}, [
        el('h3', {text: 'کارنامه مدرسه'}),
        el('p', {class: 'muted', text: 'پاسخ‌های ثبت‌شده، میانگین نمره، اعتبار توزیع‌شده و فعالیت معلم‌ها را یک‌جا ببینید.'}),
        el('button', {class: 'btn', text: 'مشاهده کارنامه مدرسه', onclick: function () { S.go('dashboard', {report: true}); }})
      ]));
      return;
    }
    wrap.appendChild(el('div', {class: 'grid3 mgr-dash-grid'}, [
      kpi(fa(summary.answers || 0), 'پاسخ‌ها', null),
      kpi(pct(summary.average_percent), 'میانگین نمره', null),
      kpi(S.money(summary.distributed_toman || 0), 'اعتبار توزیع‌شده', null)
    ]));
    wrap.appendChild(el('div', {class: 'muted mgr-dash-note', text: 'میانگین نمره از پاسخ‌های ثبت‌شده محاسبه می‌شود؛ مقایسهٔ کلاس‌ها فقط پاسخ‌های تصحیح‌شده را نشان می‌دهد.'}));
    var acts = summary.teacher_activity || [];
    var actCard = el('div', {class: 'card mgr-dash-section'}, [el('h3', {text: 'فعالیت معلم‌ها'})]);
    if (!acts.length) actCard.appendChild(S.emptyBox('👩‍🏫', 'هنوز فعالیت معلمی در مدارس شما ثبت نشده است.'));
    else actCard.appendChild(el('table', {class: 'tbl'}, [
      el('thead', {}, [el('tr', {}, ['معلم', 'آزمون', 'کلاس', 'دانش‌آموز', 'کیف پول'].map(function (h) { return el('th', {text: h}); }))]),
      el('tbody', {}, acts.map(function (a) { return el('tr', {}, [
        el('td', {text: a.name || 'معلم'}),
        el('td', {text: fa(a.exams || 0)}),
        el('td', {text: fa(a.classes || 0)}),
        el('td', {text: fa(a.students || 0)}),
        el('td', {text: S.money(a.wallet_balance || 0)})
      ]); }))
    ]));
    wrap.appendChild(actCard);
    var cmpCard = el('div', {class: 'card mgr-dash-section'});
    if (statsErr) {
      cmpCard.appendChild(el('div', {class: 'alert warn', text: 'مقایسهٔ کلاس‌ها دریافت نشد: ' + errMsg(statsErr)}));
      cmpCard.appendChild(el('button', {class: 'btn light sm', text: 'تلاش دوباره', onclick: refresh}));
    } else if (stats) {
      cmpCard.appendChild(classCompare(stats));
    }
    wrap.appendChild(cmpCard);
  }
  async function managerSchoolPage(c, arg) {
    arg = arg || {};
    if (arg.classId) return managerRoster(c, arg);
    if (arg.teacherId) return managerTeacherClasses(c, arg);
    /* V337 — بازگشت از roster به کلاس‌های همان مدرسه */
    if (arg.schoolId && arg.openClasses) return managerSchoolClassesPage(c, {id: arg.schoolId, name: arg.schoolName || 'مدرسه'});
    S.loading(c);
    try {
      var r = await Promise.all([S.rpcObj('native_manager_school_summary_v36', {}).catch(function () { return {}; }), S.rpcObj('native_manager_teachers_v37', {}), S.rpcObj('native_manager_school_students_v40c', {}).catch(function () { return {items: []}; })]);
      var s = r[0] || {}, teachers = chk(r[1]).items || [], students = r[2].items || [];
      c.innerHTML = '';
      /* V203 — مثل اپ: مدرسه‌های مدیر، ساخت مدرسهٔ جدید، پشتیبان مدرسه، میان‌بر کلاس‌ها/دانش‌آموزان */
      var schools = await S.rpcObj('native_teacher_schools_v61', {}).then(function (x) { return (x && x.items) || []; }).catch(function () { return []; });
      /* V260.9 — هر مدرسه یک ردیف با ویرایش/حذف؛ مدرسهٔ جدید «جایگزین» نمی‌شود، کنار قبلی‌ها می‌آید (آمار پایین، جمع همهٔ مدرسه‌هاست) */
      var head = schools.length === 1 ? '🏫 ' + schools[0].name : schools.length > 1 ? '🏫 مدرسه‌های من (' + fa(schools.length) + ')' : '🏫 ' + (s.school_name || 'مدرسه');
      c.appendChild(el('div', {class: 'card'}, [el('div', {class: 'row'}, [el('h3', {class: 'grow', text: head}), el('button', {class: 'btn light sm', text: '🗄 پشتیبان مدرسه', onclick: managerBackup}), el('button', {class: 'btn sm', text: '➕ مدرسهٔ جدید', onclick: function () { createSchoolDlg(function () { managerSchoolPage(c, arg); }); }})]),
        schools.length ? el('div', {style: 'margin-top:8px;display:flex;flex-direction:column;gap:6px'}, schools.map(function (x) {
          /* V337 — لمس ردیف مدرسه = ورود به کلاس‌های همان مدرسه (مثل اپ) */
          return el('div', {class: 'row', style: 'gap:8px;align-items:center;cursor:pointer', title: 'ورود به کلاس‌های مدرسه', onclick: function (ev) { if (ev && ev.target && ev.target.closest && ev.target.closest('button')) return; managerSchoolClassesPage(c, x); }}, [el('b', {text: x.name}), el('span', {class: 'muted', text: [x.province, x.city].filter(Boolean).join('، ') || '—'}), el('span', {class: 'muted', text: fa(x.classes || 0) + ' کلاس'}), el('span', {class: 'grow'}),
            el('button', {class: 'btn light sm', text: 'کلاس‌های مدرسه', onclick: function (ev) { ev.stopPropagation(); managerSchoolClassesPage(c, x); }}),
            el('button', {class: 'icon-btn', title: 'ویرایش مدرسه', 'aria-label': 'ویرایش مدرسه', html: '✎', onclick: function (ev) { ev.stopPropagation(); editSchoolDlg(x, function () { managerSchoolPage(c, arg); }); }}),
            el('button', {class: 'icon-btn danger', title: 'حذف مدرسه', 'aria-label': 'حذف مدرسه', html: '🗑', onclick: async function (ev) {
              ev.stopPropagation();
              if (!(await S.confirmDlg('حذف مدرسه', 'مدرسهٔ «' + x.name + '» حذف می‌شود. فقط مدرسهٔ بدون کلاس، آزمون و دانش‌آموز قابل حذف است و آخرین مدرسه حذف نمی‌شود.', 'حذف', true))) return;
              try { chk(await S.rpcObj('native_manager_delete_school_v1', {p_school: x.id})); toast('مدرسه حذف شد.', 'ok'); managerSchoolPage(c, arg); } catch (e) { toast(errMsg(e), 'err'); }
            }})]);
        })) : el('div', {class: 'muted', text: [s.province, s.city].filter(Boolean).join('، ')})]));
      c.appendChild(el('div', {class: 'grid4', style: 'margin-top:16px'}, [stat(fa(teachers.length), 'معلم'), stat(fa(students.length || s.students || 0), 'دانش‌آموز'), stat(fa(s.classes || 0), 'کلاس'), stat(fa(s.exams || 0), 'آزمون')]));
      c.appendChild(el('div', {class: 'row', style: 'margin-top:12px'}, [el('button', {class: 'btn light', text: '🏫 همهٔ کلاس‌ها', onclick: function () { S.go('classes'); }}), el('button', {class: 'btn light', text: '🎓 دانش‌آموزان مدرسه', onclick: function () { S.go('students'); }})]));
      /* V230 — داشبورد مقایسه‌ای کلاس‌ها (RPC native_manager_class_stats_v1؛ اگر SQL اجرا نشده باشد، راهنما) */
      var cmp = el('div', {class: 'card', style: 'margin-top:16px'}, [el('div', {class: 'row'}, [el('h3', {class: 'grow', text: '📊 مقایسهٔ کلاس‌ها'})]), el('p', {class: 'muted', text: 'در حال دریافت…'})]);
      c.appendChild(cmp);
      S.api.managerClassStats().then(function (d) { cmp.innerHTML = ''; cmp.appendChild(classCompare(d)); }).catch(function (e) {
        cmp.innerHTML = ''; cmp.appendChild(el('h3', {text: '📊 مقایسهٔ کلاس‌ها'}));
        var m = String(e && e.message || '');
        cmp.appendChild(el('div', {class: 'alert warn', text: /does not exist|not find the function|PGRST202|404/i.test(m) ? 'این بخش هنوز روی سرور فعال نشده است (فایل SQL نسخهٔ V230 باید یک بار اجرا شود).' : errMsg(e)}));
      });
      var tc = el('div', {class: 'card', style: 'margin-top:16px'}, [el('h3', {text: '👩‍🏫 کلاس‌های معلم‌ها'})]);
      if (!teachers.length) tc.appendChild(S.emptyBox('👩‍🏫', 'معلمی وجود ندارد.'));
      else tc.appendChild(el('div', {class: 'exam-grid'}, teachers.map(function (t) { return el('div', {class: 'exam-card', style: 'cursor:pointer', onclick: function () { S.go('school', {teacherId: t.id, teacherName: t.full_name}); }}, [el('div', {class: 'row'}, [el('b', {class: 'grow', text: t.full_name || '—'}), el('button', {class: 'icon-btn danger', title: 'حذف معلم از مدرسه', html: '✕', onclick: async function (ev) { ev.stopPropagation(); if (!(await S.confirmDlg('حذف معلم از مدرسه', 'معلم «' + esc(t.full_name || '') + '» از مدرسه حذف شود؟ (حساب و کلاس‌های شخصی او پاک نمی‌شود)', 'حذف از مدرسه', true))) return; try { chk(await S.rpcObj('native_manager_remove_teacher_v40b', {p_teacher: t.id})); toast('معلم از مدرسه حذف شد.', 'ok'); managerSchoolPage(c, arg); } catch (e) { toast(errMsg(e), 'err'); } }})]), el('div', {class: 'muted', style: 'font-size:12px', text: '@' + (t.username || '—')}), el('div', {style: 'margin-top:6px'}, [el('span', {class: 'chip brand', text: 'مدیریت کلاس‌ها ←'})])]); })));
      c.appendChild(tc);
      var q = el('input', {type: 'search', placeholder: 'جست‌وجوی دانش‌آموز…', style: 'border:1px solid var(--line);border-radius:10px;padding:8px 12px;flex:1'});
      var tb = el('tbody');
      function draw() { var sx = q.value.trim().toLowerCase(); tb.innerHTML = ''; students.filter(function (x) { return !sx || (x.full_name || '').toLowerCase().indexOf(sx) >= 0 || (x.username || '').toLowerCase().indexOf(sx) >= 0; }).slice(0, 300).forEach(function (x) { tb.appendChild(el('tr', {}, [el('td', {text: x.full_name || '—'}), el('td', {}, [el('span', {class: 'code', text: x.username || '—'})])])); }); }
      q.addEventListener('input', draw); draw();
      /* V150 — کارت «دانش‌آموزان» منوی موبایل مدیر: مستقیم به بخش دانش‌آموزان مدرسه */
      if (arg.students) setTimeout(function () { var last = c.lastElementChild; if (last && last.scrollIntoView) last.scrollIntoView({behavior: 'smooth'}); }, 50);
      c.appendChild(el('div', {class: 'card', style: 'margin-top:16px'}, [el('div', {class: 'row', style: 'margin-bottom:10px'}, [el('h3', {class: 'grow', text: '🎓 دانش‌آموزان مدرسه (' + fa(students.length) + ')'}), q]), students.length ? el('table', {class: 'tbl'}, [el('thead', {}, [el('tr', {}, ['نام', 'نام کاربری'].map(function (h) { return el('th', {text: h}); }))]), tb]) : S.emptyBox('🎓', 'دانش‌آموزی ثبت نشده است.')]));
    } catch (e) { S.showErr(c, e); }
  }
  async function managerTeacherClasses(c, arg) {
    S.loading(c);
    try {
      var r = await Promise.all([S.rpcObj('native_manager_teacher_classes_v40c', {p_teacher: arg.teacherId}), S.rpcObj('native_teacher_schools_v61', {}).catch(function () { return {items: []}; })]);
      var raw = chk(r[0]), schools = (r[1] && r[1].items) || [];
      var items = raw.items || [];
      c.innerHTML = '';
      var refresh = function () { managerTeacherClasses(c, arg); };
      c.appendChild(el('div', {class: 'row', style: 'margin-bottom:12px'}, [el('button', {class: 'btn light sm', text: '→ مدرسه', onclick: function () { S.go('school'); }}), el('h2', {class: 'grow', style: 'margin:0;font-size:18px', text: 'کلاس‌های ' + (raw.teacher_name || arg.teacherName || 'معلم')}), el('button', {class: 'btn sm', text: '➕ کلاس جدید', onclick: function () { classDlg(null, async function (v) { var args = {p_teacher: arg.teacherId, p_name: v.name, p_grade: v.grade, p_field: v.field}; if (v.school_id) args.p_school = v.school_id; chk(await S.rpcObj('native_manager_save_teacher_class_v40c', args)); refresh(); }, schools); }})]));
      var card = el('div', {class: 'card'});
      if (!items.length) card.appendChild(S.emptyBox('🏫', 'این معلم هنوز کلاسی ندارد.'));
      else card.appendChild(el('table', {class: 'tbl tbl-cyan'}, [el('thead', {}, [el('tr', {}, ['نام کلاس', 'پایه', 'رشته', 'دانش‌آموز', ''].map(function (h) { return el('th', {text: h}); }))]),
        el('tbody', {}, items.map(function (k) { return el('tr', {}, [el('td', {html: '<b>' + esc(k.name || '') + '</b>' + (k.school_name && schools.length > 1 ? ' <span class="muted" style="font-size:11px">(' + esc(k.school_name) + ')</span>' : '')}), el('td', {text: S.gradeLabel(k.grade)}), el('td', {text: k.field_of_study || k.field || '—'}), el('td', {text: fa(k.total || 0)}), el('td', {}, [el('div', {class: 'acts'}, [
          el('button', {class: 'icon-btn', title: 'فهرست دانش‌آموزان', html: '👥', onclick: function () { S.go('school', {teacherId: arg.teacherId, teacherName: arg.teacherName, classId: k.id, className: k.name}); }}),
          el('button', {class: 'icon-btn', title: 'ویرایش', html: '✎', onclick: function () { classDlg(k, async function (v) { var r = chk(await S.rpcObj('native_manager_change_teacher_class_v41', {p_class: k.id, p_action: 'edit', p_payload: {name: v.name, grade: v.grade, field: v.field}})); if (r.approval_required) { toast('درخواست برای تأیید معلم ارسال شد؛ نتیجه در «درخواست‌های من» دیده می‌شود.', 'ok'); return 'requested'; } refresh(); }); }}),
          el('button', {class: 'icon-btn danger', title: 'حذف', html: '🗑', onclick: async function () { if (!(await S.confirmDlg('حذف کلاس', 'کلاس «' + esc(k.name) + '» حذف شود؟', 'حذف', true))) return; try { var r = chk(await S.rpcObj('native_manager_change_teacher_class_v41', {p_class: k.id, p_action: 'delete'})); if (r.approval_required) { toast('درخواست برای تأیید معلم ارسال شد؛ نتیجه در «درخواست‌های من» دیده می‌شود.', 'ok'); return; } refresh(); } catch (e) { if (!(e && e.requested)) toast(errMsg(e), 'err'); } }})])])]); }))]));
      c.appendChild(card);
    } catch (e) { S.showErr(c, e); }
  }
  function classDlg(k, onSave, schools) {
    var bg = el('div', {class: 'modal-bg'}); var name = el('input', {type: 'text', value: k ? k.name || '' : ''}), grade = el('input', {type: 'text', value: k ? k.grade || '' : '', placeholder: 'مثلاً دهم'}), field = el('input', {type: 'text', value: k ? (k.field_of_study || k.field || '') : '', placeholder: 'مثلاً ریاضی'}); var msg = el('div');
    var ssel = (!k && schools && schools.length > 1) ? el('select') : null;
    if (ssel) schools.forEach(function (s) { ssel.appendChild(el('option', {value: s.id, text: s.name})); });
    var m = el('div', {class: 'modal'}, [el('button', {class: 'x', text: '✕', onclick: function () { bg.remove(); }}), el('h2', {text: k ? 'ویرایش کلاس' : 'کلاس جدید'}), ssel ? el('div', {class: 'field'}, [el('label', {text: 'مدرسه'}), ssel]) : null, el('div', {class: 'field'}, [el('label', {text: 'نام کلاس'}), name]), el('div', {class: 'grid2'}, [el('div', {class: 'field'}, [el('label', {text: 'پایه'}), grade]), el('div', {class: 'field'}, [el('label', {text: 'رشته'}), field])]), msg,
      el('div', {class: 'row'}, [el('button', {class: 'btn', text: 'ذخیره', onclick: async function () { msg.innerHTML = ''; if (!name.value.trim()) return msg.appendChild(el('div', {class: 'alert error', text: 'نام کلاس را وارد کنید.'})); try { var res = await onSave({name: name.value.trim(), grade: grade.value.trim(), field: field.value.trim(), school_id: ssel ? ssel.value : ''}); bg.remove(); if (res !== 'requested') toast('ذخیره شد.', 'ok'); } catch (e) { msg.appendChild(el('div', {class: 'alert error', text: errMsg(e)})); } }}), el('button', {class: 'btn light', text: 'انصراف', onclick: function () { bg.remove(); }})])].filter(Boolean));
    bg.appendChild(m); document.body.appendChild(bg);
  }
  async function managerRoster(c, arg) {
    S.loading(c);
    try {
      var r = await Promise.all([S.rpcObj('native_manager_class_roster_v40c', {p_class: arg.classId}), S.rpcObj('native_manager_school_students_v40c', {})]);
      var roster = chk(r[0]), all = chk(r[1]).items || [], inClass = roster.items || [], ids = {}; inClass.forEach(function (x) { ids[x.id] = true; });
      c.innerHTML = '';
      var refresh = function () { managerRoster(c, arg); };
      /* V337 — اگر از کلاس‌های یک مدرسه آمده‌ایم، بازگشت به همان مدرسه است نه فهرست معلم‌ها */
      var backBtn = arg.schoolId
        ? el('button', {class: 'btn light sm', text: '→ کلاس‌های مدرسه', onclick: function () { S.go('school', {schoolId: arg.schoolId, schoolName: arg.schoolName, openClasses: true}); }})
        : el('button', {class: 'btn light sm', text: '→ کلاس‌ها', onclick: function () { S.go('school', {teacherId: arg.teacherId, teacherName: arg.teacherName}); }});
      c.appendChild(el('div', {class: 'row', style: 'margin-bottom:12px'}, [backBtn, el('h2', {class: 'grow', style: 'margin:0;font-size:18px', text: 'دانش‌آموزان کلاس ' + (roster.class_name || arg.className || '')}),
        /* V203 — مثل اپ (ManagerTeacherClassScreen «افزودن جدید»): ساخت حساب دانش‌آموز داخل همین کلاس */
        /* V224 — «افزودن گروهی» حذف شد؛ پنجرهٔ «دانش‌آموز جدید» چندکارتی است */
        window.SiteSchool ? el('button', {class: 'btn sm', text: '➕ دانش‌آموز جدید', onclick: function () { window.SiteSchool.studentForm(null, [{id: arg.classId, name: roster.class_name || arg.className || 'این کلاس'}], arg.classId, refresh); }}) : null]));
      var q = el('input', {type: 'search', placeholder: 'جست‌وجو برای افزودن…', style: 'border:1px solid var(--line);border-radius:10px;padding:8px 12px;flex:1'});
      var addList = el('div', {class: 'b-aud'});
      function drawAdd() { var sx = q.value.trim().toLowerCase(); addList.innerHTML = ''; all.filter(function (x) { return !ids[x.id] && (!sx || (x.full_name || '').toLowerCase().indexOf(sx) >= 0 || (x.username || '').toLowerCase().indexOf(sx) >= 0); }).slice(0, 60).forEach(function (x) { addList.appendChild(el('div', {class: 'row'}, [el('span', {class: 'grow', text: (x.full_name || '—') + ' (' + (x.username || '') + ')'}), el('button', {class: 'btn light sm', text: '➕', onclick: async function () { try { chk(await S.rpcObj('native_manager_set_class_student_v40c', {p_class: arg.classId, p_student: x.id, p_add: true})); refresh(); } catch (e) { if (!(e && e.requested)) toast(errMsg(e), 'err'); } }})])); }); if (!addList.children.length) addList.appendChild(el('div', {class: 'muted', text: 'موردی نیست.'})); }
      q.addEventListener('input', drawAdd); drawAdd();
      c.appendChild(el('div', {class: 'b-body'}, [
        el('div', {class: 'card'}, [el('h3', {text: '➕ افزودن از دانش‌آموزان مدرسه'}), q, el('div', {style: 'margin-top:8px'}, [addList])]),
        el('div', {class: 'card'}, [el('h3', {text: '👥 اعضای کلاس (' + fa(inClass.length) + ')'}), inClass.length ? el('table', {class: 'tbl'}, [el('thead', {}, [el('tr', {}, ['نام', 'نام کاربری', ''].map(function (h) { return el('th', {text: h}); }))]), el('tbody', {}, inClass.map(function (x) { return el('tr', {}, [el('td', {text: x.full_name || '—'}), el('td', {}, [el('span', {class: 'code', text: x.username || '—'})]), el('td', {}, [el('button', {class: 'icon-btn danger', title: 'حذف از کلاس', html: '✕', onclick: async function () { try { chk(await S.rpcObj('native_manager_set_class_student_v40c', {p_class: arg.classId, p_student: x.id, p_add: false})); refresh(); } catch (e) { if (!(e && e.requested)) toast(errMsg(e), 'err'); } }})])]); }))]) : S.emptyBox('👥', 'کلاس خالی است.')])
      ]));
      /* V260.8 — کارنامهٔ کلاس برای مدیر: نمرهٔ هر دانش‌آموز در هر آزمونِ کلاس (native_manager_class_report_v1) */
      var rep = el('div', {class: 'card', style: 'margin-top:16px'}, [el('div', {class: 'row'}, [el('h3', {class: 'grow', text: '📊 کارنامهٔ کلاس'})]), el('p', {class: 'muted', text: 'در حال دریافت…'})]);
      c.appendChild(rep);
      S.rpcObj('native_manager_class_report_v1', {p_class: arg.classId}).then(function (d) { rep.innerHTML = ''; rep.appendChild(classReport(chk(d))); }).catch(function (e) {
        rep.innerHTML = ''; rep.appendChild(el('h3', {text: '📊 کارنامهٔ کلاس'}));
        var m = String(e && e.message || '');
        rep.appendChild(el('div', {class: 'alert warn', text: /does not exist|not find the function|PGRST202|404/i.test(m) ? 'این بخش هنوز روی سرور فعال نشده است (فایل SQL نسخهٔ V260.8 باید یک بار اجرا شود).' : errMsg(e)}));
      });
    } catch (e) { S.showErr(c, e); }
  }
  /* V260.8 — جدول کارنامهٔ کلاس: ستون = آزمون، ردیف = دانش‌آموز؛ میانگین هر دانش‌آموز و هر آزمون؛ ذخیرهٔ PDF */
  function classReport(d) {
    var box = el('div');
    var exams = d.exams || [], students = d.students || [];
    box.appendChild(el('div', {class: 'row', style: 'margin-bottom:8px'}, [el('h3', {class: 'grow', text: '📊 کارنامهٔ کلاس ' + (d.class_name || '')}), el('button', {class: 'btn light sm no-print', text: '🖨 ذخیرهٔ PDF', onclick: function () { var T = 'کارنامهٔ کلاس ' + (d.class_name || ''); var P = window.ExamReportCard; if (P) P.withFallback(P.fromManagerClass(d), T, box); else S.printSection(T, box); }})]));
    if (!exams.length) { box.appendChild(S.emptyBox('📊', 'هنوز آزمونی برای این کلاس برگزار یا تصحیح نشده است.')); return box; }
    function pct(g, m) { return m > 0 ? Number(g) * 100 / m : null; }
    function cell(x) {
      if (!x) return el('td', {class: 'muted', text: 'غایب'});
      if (!x.graded) return el('td', {}, [el('span', {class: 'chip warn', text: 'تصحیح‌نشده'})]);
      var p = pct(x.grade, Number(x.max) || 0);
      return el('td', {}, [el('b', {text: fa(S.fmtScore(Number(x.grade) || 0)) + ' / ' + fa(S.fmtScore(Number(x.max) || 0))}), p == null ? null : el('div', {class: 'muted', style: 'font-size:11px', text: fa(p.toFixed(0)) + '٪'})]);
    }
    var head = ['دانش‌آموز'].concat(exams.map(function (e) { return e.title || ''; })).concat(['میانگین', 'کارنامه']);
    var examSum = exams.map(function () { return {s: 0, n: 0}; });
    var rows = students.map(function (st) {
      var g = st.grades || {}, ps = [];
      var tds = [el('td', {html: '<b>' + esc(st.full_name || '') + '</b><div class="muted" style="font-size:11px">' + esc(st.username || '') + '</div>'})];
      exams.forEach(function (e, i) { var x = g[e.id]; tds.push(cell(x)); if (x && x.graded) { var p = pct(x.grade, Number(x.max) || 0); if (p != null) { ps.push(p); examSum[i].s += p; examSum[i].n++; } } });
      var avg = ps.length ? ps.reduce(function (a, b) { return a + b; }, 0) / ps.length : null;
      tds.push(el('td', {}, [avg == null ? el('span', {class: 'muted', text: '—'}) : el('b', {class: avg >= 70 ? 'ok-text' : avg >= 50 ? '' : 'danger-text', text: fa(avg.toFixed(1)) + '٪'})]));
      /* V340 — کارنامهٔ انفرادی همان دانش‌آموز، مثل معلم */
      tds.push(el('td', {class: 'no-print'}, [el('button', {class: 'icon-btn', title: 'کارنامهٔ ' + (st.full_name || 'دانش‌آموز'), html: '🖨', onclick: function () {
        var T = 'کارنامهٔ ' + (st.full_name || 'دانش‌آموز'); var P = window.ExamReportCard;
        if (P) P.withFallback(P.fromManagerStudent(d, st.full_name || st.username || ''), T, box); else S.printSection(T, box);
      }})]));
      return el('tr', {}, tds);
    });
    var foot = [el('td', {text: 'میانگین کلاس'})].concat(examSum.map(function (x) { return el('td', {text: x.n ? fa((x.s / x.n).toFixed(1)) + '٪' : '—'}); })).concat([el('td', {text: ''}), el('td', {class: 'no-print', text: ''})]);
    box.appendChild(el('div', {style: 'overflow:auto'}, [el('table', {class: 'tbl cmp-tbl'}, [el('thead', {}, [el('tr', {}, head.map(function (h) { return el('th', {text: h}); }))]), el('tbody', {}, rows), el('tfoot', {}, [el('tr', {}, foot)])])]));
    box.appendChild(el('p', {class: 'muted', style: 'font-size:12px;margin-top:8px', text: 'نمره‌ها پس از تأیید معلم نمایش داده می‌شوند؛ «غایب» یعنی دانش‌آموز در آن آزمون شرکت نکرده است.'}));
    return box;
  }

  /* ================================================================ V203 — پنل مدیر دسکتاپ هم‌تراز اپ (SchoolManagementScreen با managerTeacherPicker) */
  /* همهٔ کلاس‌های مدرسه: برای هر معلم native_manager_teacher_classes_v40c (مثل اپ؛ کلاس خصوصیِ معلم فقط با اشتراک/تأیید دیده می‌شود) */
  async function allSchoolClasses(teachers) {
    teachers = teachers || (chk(await S.rpcObj('native_manager_teachers_v37', {})).items || []);
    /* V336 — کلاس‌ها مستقیم از هر مدرسه خوانده می‌شوند تا کلاس بدون معلم هم دیده شود. */
    var schools = await S.rpcObj('native_teacher_schools_v61', {}).then(function (r) { return (r && r.items) || []; }).catch(function () { return []; });
    var per = await Promise.all(schools.map(function (sch) { return S.rpcObj('native_manager_school_classes_v336', {p_school: sch.id}).then(function (r) { return (r && r.items) || []; }).catch(function () { return []; }); }));
    var out = [];
    per.forEach(function (items) { items.forEach(function (k) { out.push(Object.assign({}, k, {teacher_id: k.teacher_id || '', teacher_name: k.teacher_name || 'بدون معلم', label: (k.name || '') + ' — ' + (k.teacher_name || 'بدون معلم')})); }); });
    return {teachers: teachers, classes: out};
  }
  function newClassDlg(teachers, presetTeacher, refresh, schools) {
    var bg = el('div', {class: 'modal-bg'}); var msg = el('div');
    var ts = el('select'); ts.appendChild(el('option', {value: '', text: 'بدون معلم (اختصاص بعدی)'})); teachers.forEach(function (t) { ts.appendChild(el('option', {value: t.id, text: t.full_name || '—'})); }); if (presetTeacher) ts.value = presetTeacher;
    var ssel = (schools && schools.length > 1) ? el('select') : null;
    if (ssel) schools.forEach(function (s) { ssel.appendChild(el('option', {value: s.id, text: s.name})); });
    var name = el('input', {type: 'text'}), grade = el('input', {type: 'text', placeholder: 'مثلاً دهم'}), field = el('input', {type: 'text', placeholder: 'مثلاً ریاضی'});
    var m = el('div', {class: 'modal'}, [el('button', {class: 'x', text: '✕', onclick: function () { bg.remove(); }}), el('h2', {text: 'کلاس جدید'}), msg,
      ssel ? el('div', {class: 'field'}, [el('label', {text: 'مدرسه'}), ssel]) : null,
      el('div', {class: 'field'}, [el('label', {text: 'معلم کلاس'}), ts]),
      el('div', {class: 'field'}, [el('label', {text: 'نام کلاس'}), name]),
      el('div', {class: 'grid2'}, [el('div', {class: 'field'}, [el('label', {text: 'پایه'}), grade]), el('div', {class: 'field'}, [el('label', {text: 'رشته'}), field])]),
      el('div', {class: 'row'}, [el('button', {class: 'btn', text: 'ساخت کلاس', onclick: async function () { msg.innerHTML = ''; if (!name.value.trim()) return msg.appendChild(el('div', {class: 'alert error', text: 'نام کلاس را وارد کنید.'})); try { var schoolId = ssel && ssel.value ? ssel.value : (schools && schools[0] && schools[0].id); if (!ts.value) { if (!schoolId) return msg.appendChild(el('div', {class: 'alert error', text: 'مدرسه را انتخاب کنید.'})); chk(await S.rpcObj('native_manager_save_school_class_v336', {p_school: schoolId, p_name: name.value.trim(), p_grade: grade.value.trim(), p_field: field.value.trim()})); } else { var args = {p_teacher: ts.value, p_name: name.value.trim(), p_grade: grade.value.trim(), p_field: field.value.trim()}; if (schoolId) args.p_school = schoolId; chk(await S.rpcObj('native_manager_save_teacher_class_v40c', args)); } bg.remove(); toast('کلاس ساخته شد.', 'ok'); refresh(); } catch (e) { msg.appendChild(el('div', {class: 'alert error', text: errMsg(e)})); } }}), el('button', {class: 'btn light', text: 'انصراف', onclick: function () { bg.remove(); }})])].filter(Boolean));
    bg.appendChild(m); document.body.appendChild(bg);
  }
  /* V260.8/V311 — کارت درخواست‌های خود مدیر (در کلاس‌ها و دانش‌آموزان) + اجرای درخواست‌های تأییدشده */
  function buildManagerMyRequestsCard(refresh) {
    var myReq = el('div', {class: 'card', style: 'margin-bottom:12px;display:none'});
    S.rpcObj('native_manager_my_requests_v1', {}).then(function (r) {
      var items = (r && r.items) || []; if (!items.length) return; myReq.style.display = '';
      var STATUS = {pending: ['در انتظار معلم', 'warn'], approved: ['تأیید‌شده', 'ok'], executed: ['انجام شد', 'ok'], rejected: ['رد شد', 'off'], expired: ['منقضی', 'off']};
      myReq.appendChild(el('h3', {text: '📩 درخواست‌های من (' + fa(items.filter(function (x) { return x.status === 'pending'; }).length) + ' در انتظار)'}));
      myReq.appendChild(el('table', {class: 'tbl'}, [el('thead', {}, [el('tr', {}, ['هدف', 'تغییر', 'معلم', 'وضعیت', 'تاریخ', ''].map(function (h) { return el('th', {text: h}); }))]),
        el('tbody', {}, items.slice(0, 30).map(function (it) {
          var st = STATUS[it.status] || [it.status || '—', 'off']; var pl = it.payload || {};
          var what = it.action === 'delete' ? 'حذف' : (pl.kind === 'reset_password' ? 'رمز جدید' : 'ویرایش' + (pl.name ? ' → «' + pl.name + '»' : (pl.full_name ? ' → «' + pl.full_name + '»' : '')));
          var actBtn = null;
          if (it.status === 'approved' && it.target_type === 'student' && it.target_id && window.SiteSchool) {
            actBtn = el('button', {class: 'btn sm', text: 'اجرای تغییر', onclick: async function () {
              try {
                var SS = window.SiteSchool;
                if (it.action === 'delete') { await SS.manageStudent({action: 'delete', id: it.target_id}); toast('حذف انجام شد.', 'ok'); }
                else if (pl.kind === 'reset_password') { var np = Math.random().toString(36).slice(2, 8) + Math.floor(100 + Math.random() * 900); await SS.manageStudent({action: 'reset_password', id: it.target_id, password: np}); SS.credentialDlg('رمز جدید دانش‌آموز', [{name: it.target_name || 'دانش‌آموز', username: pl.username || '', password: np}]); }
                else { await SS.manageStudent({action: 'update', id: it.target_id, first_name: pl.first_name || '', last_name: pl.last_name || '', username: pl.username || '', gender: pl.gender || '', password: ''}); toast('ویرایش اعمال شد.', 'ok'); }
                if (refresh) refresh();
              } catch (e) { if (!(e && e.requested)) toast(errMsg(e), 'err'); }
            }});
          }
          return el('tr', {}, [el('td', {text: (it.target_type === 'class' ? 'کلاس ' : 'دانش‌آموز ') + (it.target_name || '')}), el('td', {text: what}), el('td', {text: it.teacher_name || '—'}), el('td', {}, [el('span', {class: 'chip ' + st[1], text: st[0]})]), el('td', {class: 'muted', text: S.fmtDate(it.decided_at || it.created_at)}), el('td', {}, [actBtn].filter(Boolean))]);
        }))]));
    }).catch(function () {});
    return myReq;
  }
  /* پنل «کلاس‌ها»ی مدیر: همهٔ کلاس‌های مدرسه + ساخت کلاس برای معلم */
  async function managerClassesPage(c) {
    S.loading(c);
    try {
      var rAll = await Promise.all([allSchoolClasses(), S.rpcObj('native_teacher_schools_v61', {}).catch(function () { return {items: []}; })]);
      var d = rAll[0], schools = (rAll[1] && rAll[1].items) || [];
      var teachers = d.teachers, classes = d.classes;
      c.innerHTML = '';
      var refresh = function () { managerClassesPage(c); };
      var q = el('input', {type: 'search', placeholder: 'جست‌وجوی کلاس یا معلم…', style: 'min-width:240px'});
      var tsel = el('select'); tsel.appendChild(el('option', {value: '', text: 'همهٔ معلم‌ها'})); teachers.forEach(function (t) { tsel.appendChild(el('option', {value: t.id, text: t.full_name || '—'})); });
      var box = el('div', {class: 'card'}); var cnt = el('span', {class: 'muted'});
      function draw() {
        var sx = q.value.trim().toLowerCase();
        var f = classes.filter(function (k) { return (!tsel.value || k.teacher_id === tsel.value) && (!sx || [k.name, k.teacher_name, k.grade, k.field_of_study].join(' ').toLowerCase().indexOf(sx) >= 0); });
        cnt.textContent = fa(f.length) + ' از ' + fa(classes.length) + ' کلاس';
        box.innerHTML = '';
        if (!f.length) { box.appendChild(S.emptyBox('🏫', teachers.length ? 'کلاسی برای نمایش نیست؛ کلاس‌های خصوصی معلم فقط با اشتراک‌گذاری یا تأیید او دیده می‌شوند. با «کلاس جدید» برای یک معلم کلاس بسازید.' : 'هنوز معلمی عضو مدرسه نیست؛ ابتدا از بخش «معلم‌ها» دعوت کنید.')); return; }
        box.appendChild(el('table', {class: 'tbl tbl-cyan'}, [el('thead', {}, [el('tr', {}, ['نام کلاس', 'معلم', 'پایه', 'رشته', 'دانش‌آموز', ''].map(function (h) { return el('th', {text: h}); }))]),
          el('tbody', {}, f.map(function (k) { return el('tr', {}, [el('td', {html: '<b>' + esc(k.name || '') + '</b>' + (k.school_name && schools.length > 1 ? ' <span class="muted" style="font-size:11px">(' + esc(k.school_name) + ')</span>' : '')}), el('td', {text: k.teacher_name}), el('td', {text: S.gradeLabel(k.grade)}), el('td', {text: k.field_of_study || k.field || '—'}), el('td', {text: fa(k.total || 0)}), el('td', {}, [el('div', {class: 'acts'}, [
            el('button', {class: 'icon-btn', title: 'فهرست دانش‌آموزان', html: '👥', onclick: function () { S.go('school', {teacherId: k.teacher_id, teacherName: k.teacher_name, classId: k.id, className: k.name}); }}),
            el('button', {class: 'icon-btn', title: 'ویرایش', html: '✎', onclick: function () { classDlg(k, async function (v) { var r = chk(await S.rpcObj('native_manager_change_teacher_class_v41', {p_class: k.id, p_action: 'edit', p_payload: {name: v.name, grade: v.grade, field: v.field}})); if (r.approval_required) { toast('درخواست ویرایش برای تأیید معلم ارسال شد؛ نتیجه در «درخواست‌های من» دیده می‌شود.', 'ok'); return 'requested'; } refresh(); }); }}),
            el('button', {class: 'icon-btn danger', title: 'حذف', html: '🗑', onclick: async function () { if (!(await S.confirmDlg('حذف کلاس', 'کلاس «' + esc(k.name) + '» حذف شود؟', 'حذف', true))) return; try { var r = chk(await S.rpcObj('native_manager_change_teacher_class_v41', {p_class: k.id, p_action: 'delete', p_payload: {}})); toast(r.approval_required ? 'درخواست حذف برای تأیید معلم ارسال شد.' : 'حذف شد.', r.approval_required ? '' : 'ok'); refresh(); } catch (e) { if (!(e && e.requested)) toast(errMsg(e), 'err'); } }})])])]); }))]));
      }
      q.addEventListener('input', draw); tsel.addEventListener('change', draw);
      c.appendChild(buildManagerMyRequestsCard(refresh));
      c.appendChild(el('div', {class: 'row', style: 'margin-bottom:8px'}, [el('span', {class: 'grow'}), cnt, el('button', {class: 'btn', text: '➕ کلاس جدید', onclick: function () { if (!teachers.length) return toast('ابتدا معلمی به مدرسه دعوت کنید.', 'err'); newClassDlg(teachers, tsel.value || '', refresh, schools); }})]));
      c.appendChild(el('div', {class: 'row', style: 'margin-bottom:12px;flex-wrap:wrap'}, [q, tsel]));
      c.appendChild(box); draw();
    } catch (e) { S.showErr(c, e); }
  }
  /* پنل «دانش‌آموزان» مدیر: دانش‌آموزان مدرسه (همهٔ معلم‌ها) + ساخت تکی/گروهی + افزودن به کلاس؛ ویرایش/رمز/حذف برای حساب‌هایی که خودِ مدیر ساخته (بقیه با درخواست تأیید معلم از همان پنجره) */
  async function managerStudentsPage(c, arg) {
    arg = arg || {};
    S.loading(c);
    try {
      var r = await Promise.all([S.rpcObj('native_manager_school_students_v40c', {}), S.rpc('my_students', {}).catch(function () { return []; }), allSchoolClasses()]);
      var school = chk(r[0]).items || [], mine = r[1] || [], classes = r[2].classes, teachers = r[2].teachers;
      var own = {}; mine.forEach(function (x) { own[x.id] = x; });
      var list = school.map(function (x) { return own[x.id] ? Object.assign({}, own[x.id], x) : x; });
      mine.forEach(function (x) { if (!school.some(function (y) { return y.id === x.id; })) list.push(x); });
      var clsOpts = classes.map(function (k) { return {id: k.id, name: k.label}; });
      c.innerHTML = '';
      var refresh = function () { managerStudentsPage(c, arg); };
      var q = el('input', {type: 'search', placeholder: 'جست‌وجوی نام یا نام کاربری…', style: 'min-width:260px'});
      var box = el('div', {class: 'card'}); var cnt = el('span', {class: 'muted'});
      function addToClassDlg(s) {
        var bg = el('div', {class: 'modal-bg'}); var sel = el('select'); clsOpts.forEach(function (k) { sel.appendChild(el('option', {value: k.id, text: k.name})); }); var msg = el('div');
        bg.appendChild(el('div', {class: 'modal'}, [el('button', {class: 'x', text: '✕', onclick: function () { bg.remove(); }}), el('h2', {text: 'افزودن «' + (s.full_name || '') + '» به کلاس'}), msg, clsOpts.length ? el('div', {class: 'field'}, [el('label', {text: 'کلاس'}), sel]) : el('div', {class: 'alert warn', text: 'کلاسی در دسترس نیست؛ ابتدا از بخش «کلاس‌ها» کلاس بسازید.'}),
          el('div', {class: 'row'}, [el('button', {class: 'btn', text: 'افزودن', disabled: clsOpts.length ? null : 'disabled', onclick: async function () { try { chk(await S.rpcObj('native_manager_set_class_student_v40c', {p_class: sel.value, p_student: s.id, p_add: true})); bg.remove(); toast('به کلاس افزوده شد.', 'ok'); refresh(); } catch (e) { msg.innerHTML = ''; msg.appendChild(el('div', {class: 'alert error', text: errMsg(e)})); } }}), el('button', {class: 'btn light', text: 'انصراف', onclick: function () { bg.remove(); }})])]));
        document.body.appendChild(bg);
      }
      function draw() {
        var sx = q.value.trim().toLowerCase();
        var f = list.filter(function (x) { return !sx || [x.full_name, x.username].join(' ').toLowerCase().indexOf(sx) >= 0; });
        cnt.textContent = fa(f.length) + ' از ' + fa(list.length) + ' دانش‌آموز';
        box.innerHTML = '';
        if (!f.length) { box.appendChild(S.emptyBox('🎓', 'دانش‌آموزی ثبت نشده است. با «دانش‌آموز جدید» یا «افزودن گروهی» حساب بسازید.')); return; }
        var myUid = S.user().id;
        box.appendChild(el('table', {class: 'tbl tbl-cyan'}, [el('thead', {}, [el('tr', {}, ['نام', 'نام کاربری', 'کلاس‌ها', 'سازنده', ''].map(function (h) { return el('th', {text: h}); }))]),
          el('tbody', {}, f.slice(0, 500).map(function (s) {
            var full = own[s.id] || s;
            var isMine = !!(full && full.teacher_id === myUid), SS = window.SiteSchool;
            var acts = el('div', {class: 'acts'}, [el('button', {class: 'icon-btn', title: 'افزودن به کلاس', html: '🏫', onclick: function () { addToClassDlg(s); }})]);
            if (SS) {
              acts.appendChild(el('button', {class: 'icon-btn', title: 'ویرایش', html: '✎', onclick: function () { SS.studentForm(full, clsOpts, null, refresh); }}));
              acts.appendChild(el('button', {class: 'icon-btn', title: 'رمز جدید', html: '🔑', onclick: async function () { var np = Math.random().toString(36).slice(2, 8) + Math.floor(100 + Math.random() * 900); if (!(await S.confirmDlg('رمز جدید', 'رمز جدید برای «' + esc(s.full_name || '') + '» ساخته شود؟ رمز قبلی از کار می‌افتد.', 'بساز'))) return; try { await SS.manageStudent({action: 'reset_password', id: s.id, password: np}); SS.credentialDlg('رمز جدید دانش‌آموز', [{name: s.full_name, username: s.username, password: np}]); } catch (e) { if (e && e.requested) { refresh(); return; } toast(errMsg(e), 'err'); } }}));
              acts.appendChild(el('button', {class: 'icon-btn danger', title: 'حذف حساب', html: '🗑', onclick: async function () { if (!(await S.confirmDlg('حذف حساب دانش‌آموز', 'حساب «' + esc(s.full_name || '') + '» و پاسخ‌هایش برای همیشه حذف می‌شود.', 'حذف کامل', true))) return; try { await SS.manageStudent({action: 'delete', id: s.id}); toast('حذف شد.', 'ok'); refresh(); } catch (e) { if (e && e.requested) { refresh(); return; } toast(errMsg(e), 'err'); } }}));
            }
            return el('tr', {}, [el('td', {html: '<b>' + esc(s.full_name || '') + '</b>'}), el('td', {}, [el('span', {class: 'code', text: s.username || '—'})]), el('td', {class: 'muted', text: s.class_names || '—'}), el('td', {text: isMine ? 'مدیر' : 'معلم'}), el('td', {}, [acts])]);
          }))]));
      }
      q.addEventListener('input', draw);
      c.appendChild(buildManagerMyRequestsCard(refresh));
      c.appendChild(el('div', {class: 'row', style: 'margin-bottom:8px'}, [el('span', {class: 'grow'}), cnt,
        window.SiteSchool ? el('button', {class: 'btn', text: '➕ دانش‌آموز جدید', onclick: function () { window.SiteSchool.studentForm(null, clsOpts, null, refresh); }}) : null]));
      c.appendChild(el('div', {class: 'row', style: 'margin-bottom:12px;flex-wrap:wrap'}, [q]));
      c.appendChild(el('div', {class: 'muted', style: 'font-size:12px;margin-bottom:8px', text: 'حساب‌هایی که مدیر می‌سازد زیر نام مدیر ثبت می‌شوند و با «افزودن به کلاس» به کلاس هر معلم می‌روند (مثل اپ). ویرایش حساب دانش‌آموزِ معلم، درخواست تأیید برای همان معلم می‌فرستد.'}));
      c.appendChild(box); draw();
    } catch (e) { S.showErr(c, e); }
  }
  /* V336 — کلاس‌های هر مدرسه به‌صورت جداگانه: ساخت با/بدون معلم، اختصاص معلم، کپی کلاس+دانش‌آموز به مدرسهٔ دیگر */
  async function managerSchoolClassesPage(c, school) {
    S.loading(c);
    try {
      var r = await Promise.all([
        S.rpcObj('native_manager_school_classes_v336', {p_school: school.id}),
        S.rpcObj('native_manager_school_teachers_v336', {p_school: school.id}).catch(function () { return {items: []}; }),
        S.rpcObj('native_teacher_schools_v61', {}).catch(function () { return {items: []}; })
      ]);
      var items = chk(r[0]).items || [], teachers = (r[1] && r[1].items) || [], schools = (r[2] && r[2].items) || [];
      c.innerHTML = '';
      var refresh = function () { managerSchoolClassesPage(c, school); };
      c.appendChild(el('div', {class: 'row', style: 'margin-bottom:12px'}, [
        el('button', {class: 'btn light sm', text: '→ مدرسه', onclick: function () { S.go('school'); }}),
        el('h2', {class: 'grow', style: 'margin:0;font-size:18px', text: 'کلاس‌های ' + (school.name || 'مدرسه')}),
        el('button', {class: 'btn sm', text: '➕ کلاس جدید', onclick: function () { schoolClassDlg(school, teachers, refresh); }})
      ]));
      c.appendChild(el('div', {class: 'alert info', text: 'کلاس می‌تواند بدون معلم ساخته شود و بعداً معلم عضو همین مدرسه به آن اختصاص یابد. کپی به مدرسهٔ دیگر فقط کلاس و دانش‌آموزان را منتقل می‌کند؛ آزمون‌ها و پاسخ‌ها کپی نمی‌شوند.'}));
      var card = el('div', {class: 'card'});
      if (!items.length) card.appendChild(S.emptyBox('🏫', 'در این مدرسه کلاسی نیست.'));
      else card.appendChild(el('table', {class: 'tbl tbl-cyan'}, [
        el('thead', {}, [el('tr', {}, ['نام کلاس', 'معلم', 'پایه', 'رشته', 'دانش‌آموز', ''].map(function (h) { return el('th', {text: h}); }))]),
        el('tbody', {}, items.map(function (k) {
          return el('tr', {}, [
            el('td', {html: '<b>' + esc(k.name || '') + '</b>'}),
            el('td', {text: k.teacher_name || 'بدون معلم'}),
            el('td', {text: S.gradeLabel(k.grade)}),
            el('td', {text: k.field_of_study || '—'}),
            el('td', {text: fa(k.total || 0)}),
            el('td', {}, [el('div', {class: 'acts'}, [
              el('button', {class: 'icon-btn', title: 'دانش‌آموزان', html: '👥', onclick: function () { S.go('school', {classId: k.id, className: k.name, schoolId: school.id, schoolName: school.name}); }}),
              el('button', {class: 'icon-btn', title: 'اختصاص معلم', html: '🧑‍🏫', onclick: function () { assignTeacherDlg(k, teachers, refresh); }}),
              el('button', {class: 'icon-btn', title: 'کپی به مدرسهٔ دیگر', html: '⧉', onclick: function () { copyClassDlg(k, school, schools, refresh); }}),
              el('button', {class: 'icon-btn danger', title: 'حذف', html: '🗑', onclick: async function () {
                if (!(await S.confirmDlg('حذف کلاس', 'کلاس «' + esc(k.name) + '» حذف شود؟ حساب دانش‌آموزان حفظ می‌شود.', 'حذف', true))) return;
                try { var res = chk(await S.rpcObj('native_manager_change_teacher_class_v41', {p_class: k.id, p_action: 'delete', p_payload: {}})); toast(res.approval_required ? 'درخواست حذف برای تأیید معلم ارسال شد.' : 'حذف شد.', res.approval_required ? '' : 'ok'); refresh(); } catch (e) { if (!(e && e.requested)) toast(errMsg(e), 'err'); }
              }})
            ])])
          ]);
        }))
      ]));
      c.appendChild(card);
    } catch (e) { S.showErr(c, e); }
  }
  function schoolClassDlg(school, teachers, refresh) {
    var bg = el('div', {class: 'modal-bg'}); var msg = el('div');
    var name = el('input', {type: 'text'}), grade = el('input', {type: 'text'}), field = el('input', {type: 'text'});
    var ts = el('select'); ts.appendChild(el('option', {value: '', text: 'بدون معلم (اختصاص بعدی)'}));
    teachers.filter(function (t) { return t.status === 'active'; }).forEach(function (t) { ts.appendChild(el('option', {value: t.id, text: t.full_name || '—'})); });
    bg.appendChild(el('div', {class: 'modal'}, [
      el('button', {class: 'x', text: '✕', onclick: function () { bg.remove(); }}),
      el('h2', {text: 'کلاس جدید در ' + (school.name || 'مدرسه')}), msg,
      el('div', {class: 'field'}, [el('label', {text: 'نام کلاس'}), name]),
      el('div', {class: 'grid2'}, [el('div', {class: 'field'}, [el('label', {text: 'پایه'}), grade]), el('div', {class: 'field'}, [el('label', {text: 'رشته'}), field])]),
      el('div', {class: 'field'}, [el('label', {text: 'معلم'}), ts]),
      el('div', {class: 'row'}, [
        el('button', {class: 'btn', text: 'ساخت کلاس', onclick: async function () {
          msg.innerHTML = '';
          if (!name.value.trim()) return msg.appendChild(el('div', {class: 'alert error', text: 'نام کلاس را وارد کنید.'}));
          try {
            var args = {p_school: school.id, p_name: name.value.trim(), p_grade: grade.value.trim(), p_field: field.value.trim()};
            if (ts.value) args.p_teacher = ts.value;
            chk(await S.rpcObj('native_manager_save_school_class_v336', args));
            bg.remove(); toast('کلاس ساخته شد.', 'ok'); refresh();
          } catch (e) { msg.appendChild(el('div', {class: 'alert error', text: errMsg(e)})); }
        }}),
        el('button', {class: 'btn light', text: 'انصراف', onclick: function () { bg.remove(); }})
      ])
    ]));
    document.body.appendChild(bg);
  }
  function assignTeacherDlg(k, teachers, refresh) {
    var bg = el('div', {class: 'modal-bg'}); var msg = el('div');
    var ts = el('select'); ts.appendChild(el('option', {value: '', text: 'بدون معلم'}));
    teachers.filter(function (t) { return t.status === 'active'; }).forEach(function (t) { ts.appendChild(el('option', {value: t.id, text: t.full_name || '—'})); });
    if (k.teacher_id) ts.value = k.teacher_id;
    bg.appendChild(el('div', {class: 'modal'}, [
      el('button', {class: 'x', text: '✕', onclick: function () { bg.remove(); }}),
      el('h2', {text: 'اختصاص معلم به ' + (k.name || 'کلاس')}), msg,
      el('div', {class: 'field'}, [el('label', {text: 'معلم عضو همین مدرسه'}), ts]),
      el('div', {class: 'row'}, [
        el('button', {class: 'btn', text: 'ذخیره', onclick: async function () {
          msg.innerHTML = '';
          try { chk(await S.rpcObj('native_manager_assign_class_teacher_v336', {p_class: k.id, p_teacher: ts.value || null})); bg.remove(); toast('معلم کلاس ذخیره شد.', 'ok'); refresh(); }
          catch (e) { msg.appendChild(el('div', {class: 'alert error', text: errMsg(e)})); }
        }}),
        el('button', {class: 'btn light', text: 'انصراف', onclick: function () { bg.remove(); }})
      ])
    ]));
    document.body.appendChild(bg);
  }
  function copyClassDlg(k, sourceSchool, schools, refresh) {
    var targets = schools.filter(function (s) { return s.id !== sourceSchool.id; });
    if (!targets.length) return toast('مدرسهٔ دیگری برای کپی وجود ندارد.', 'err');
    var bg = el('div', {class: 'modal-bg'}); var msg = el('div');
    var name = el('input', {type: 'text', value: k.name || ''});
    var ss = el('select'); targets.forEach(function (s) { ss.appendChild(el('option', {value: s.id, text: s.name})); });
    bg.appendChild(el('div', {class: 'modal'}, [
      el('button', {class: 'x', text: '✕', onclick: function () { bg.remove(); }}),
      el('h2', {text: 'کپی کلاس به مدرسهٔ دیگر'}), msg,
      el('div', {class: 'alert info', text: 'فقط کلاس و دانش‌آموزان کپی می‌شوند؛ آزمون‌ها و پاسخ‌ها کپی نمی‌شوند. تغییرات بعدی دو کلاس مستقل است.'}),
      el('div', {class: 'field'}, [el('label', {text: 'نام کلاس در مقصد'}), name]),
      el('div', {class: 'field'}, [el('label', {text: 'مدرسهٔ مقصد'}), ss]),
      el('div', {class: 'row'}, [
        el('button', {class: 'btn', text: 'کپی کن', onclick: async function () {
          msg.innerHTML = '';
          if (!name.value.trim()) return msg.appendChild(el('div', {class: 'alert error', text: 'نام کلاس را وارد کنید.'}));
          try { chk(await S.rpcObj('native_manager_copy_class_to_school_v336', {p_class: k.id, p_target_school: ss.value, p_teacher: null, p_name: name.value.trim()})); bg.remove(); toast('کلاس با دانش‌آموزان به مدرسهٔ مقصد اضافه شد.', 'ok'); refresh(); }
          catch (e) { msg.appendChild(el('div', {class: 'alert error', text: errMsg(e)})); }
        }}),
        el('button', {class: 'btn light', text: 'انصراف', onclick: function () { bg.remove(); }})
      ])
    ]));
    document.body.appendChild(bg);
  }
  /* ساخت مدرسهٔ جدید (V61 اپ؛ در سایت فقط گوشی داشت) و پشتیبان مدرسه */
  function createSchoolDlg(refresh) {
    var bg = el('div', {class: 'modal-bg'}); var msg = el('div'); var name = el('input', {type: 'text'}), prov = el('input', {type: 'text'}), city = el('input', {type: 'text'});
    bg.appendChild(el('div', {class: 'modal'}, [el('button', {class: 'x', text: '✕', onclick: function () { bg.remove(); }}), el('h2', {text: '🏫 مدرسهٔ جدید'}), msg, el('div', {class: 'field'}, [el('label', {text: 'نام مدرسه'}), name]), el('div', {class: 'grid2'}, [el('div', {class: 'field'}, [el('label', {text: 'استان'}), prov]), el('div', {class: 'field'}, [el('label', {text: 'شهر'}), city])]),
      el('div', {class: 'row'}, [el('button', {class: 'btn', text: 'ساخت مدرسه', onclick: async function () { msg.innerHTML = ''; if (!name.value.trim()) return msg.appendChild(el('div', {class: 'alert error', text: 'نام مدرسه را وارد کنید.'})); try { chk(await S.rpcObj('native_manager_create_school_v61', {p_name: name.value.trim(), p_province: prov.value.trim(), p_city: city.value.trim()})); bg.remove(); toast('مدرسه ساخته شد.', 'ok'); refresh(); } catch (e) { msg.appendChild(el('div', {class: 'alert error', text: errMsg(e)})); } }}), el('button', {class: 'btn light', text: 'انصراف', onclick: function () { bg.remove(); }})])]));
    document.body.appendChild(bg);
  }
  /* V260.9 — ویرایش نام/استان/شهر مدرسه */
  function editSchoolDlg(sch, refresh) {
    var bg = el('div', {class: 'modal-bg'}); var msg = el('div'); var name = el('input', {type: 'text', value: sch.name || ''}), prov = el('input', {type: 'text', value: sch.province || ''}), city = el('input', {type: 'text', value: sch.city || ''});
    bg.appendChild(el('div', {class: 'modal'}, [el('button', {class: 'x', text: '✕', onclick: function () { bg.remove(); }}), el('h2', {text: '✎ ویرایش مدرسه'}), msg, el('div', {class: 'field'}, [el('label', {text: 'نام مدرسه'}), name]), el('div', {class: 'grid2'}, [el('div', {class: 'field'}, [el('label', {text: 'استان'}), prov]), el('div', {class: 'field'}, [el('label', {text: 'شهر'}), city])]),
      el('div', {class: 'row'}, [el('button', {class: 'btn', text: 'ذخیره', onclick: async function () { msg.innerHTML = ''; if (name.value.trim().length < 2) return msg.appendChild(el('div', {class: 'alert error', text: 'نام مدرسه را وارد کنید.'})); try { chk(await S.rpcObj('native_manager_update_school_v1', {p_school: sch.id, p_name: name.value.trim(), p_province: prov.value.trim(), p_city: city.value.trim()})); bg.remove(); toast('مدرسه ویرایش شد.', 'ok'); refresh(); } catch (e) { msg.appendChild(el('div', {class: 'alert error', text: errMsg(e)})); } }}), el('button', {class: 'btn light', text: 'انصراف', onclick: function () { bg.remove(); }})])]));
    document.body.appendChild(bg);
  }
  async function managerBackup() {
    try { var raw = await S.rpcObj('native_manager_export_backup_v61', {}); if (raw && raw.error) throw new Error(String(raw.error)); if (window.SiteExtras) window.SiteExtras.download('school-backup.json', JSON.stringify(raw, null, 2), 'application/json'); toast('پشتیبان مدرسه ذخیره شد.', 'ok'); } catch (e) { if (!(e && e.requested)) toast(errMsg(e), 'err'); }
  }

  /* V196 — الگوریتم جلالی به app.js منتقل شد (SiteJalali) */
  var J = window.SiteJalali;
  async function calendarPage(c, arg) {
    arg = arg || {};
    function isDk() { return document.body.classList.contains('dk'); }
    var today = J.fromGregorian(new Date());
    var y = arg.y || today.jy, m = arg.m || today.jm;
    S.loading(c);
    try {
      var from = J.iso(y, m, 1), to = J.iso(y, m, J.monthLength(y, m));
      var r = await Promise.all([S.rpcObj('cal_month', {p_from: from, p_to: to}), S.rpcObj('holidays_for', {p_from: from, p_to: to}).catch(function () { return null; })]);
      var notes = chk(r[0]).notes || [], hol = r[1] && !r[1].error ? r[1] : null;
      var byDate = {}; notes.forEach(function (n) { (byDate[n.on_date] = byDate[n.on_date] || []).push(n); });
      var hols = {}; (hol && hol.days || []).forEach(function (h) { var k = h.jy + '-' + h.jm + '-' + h.jd; (hols[k] = hols[k] || []).push(h); });
      c.innerHTML = '';
      var isTeacher = S.user().role === 'teacher' || S.user().role === 'manager';
      var navRow = el('div', {class: 'row cal-nav', style: 'margin-bottom:12px'}, [el('button', {class: 'btn light sm', html: isDk() ? S.esc('ماه بعد') + ' ' + S.emojiSvg('←') : S.esc('‹ ماه بعد') /* V256.1 — فلش سمت چپ */, onclick: function () { var nm = m + 1, ny = y; if (nm > 12) { nm = 1; ny++; } S.go('calendar', {y: ny, m: nm}); }}), el('h2', {class: 'grow', style: 'margin:0;text-align:center;font-size:18px', text: J.MONTHS[m - 1] + ' ' + fa(y)}), el('button', {class: 'btn light sm', text: isDk() ? '→ ماه قبل' : 'ماه قبل ›' /* V256.1 — فلش SVG سمت راست */, onclick: function () { var nm = m - 1, ny = y; if (nm < 1) { nm = 12; ny--; } S.go('calendar', {y: ny, m: nm}); }}), el('button', {class: 'btn light sm', text: 'امروز', onclick: function () { S.go('calendar'); }})]);
      var selDay = 0;
      var newBtn = isTeacher ? el('button', {class: 'btn sm', text: '➕ پیام جدید', onclick: function () { var dd = selDay || today.jd; noteDlg({on_date: selDay ? J.iso(y, m, selDay) : J.iso(today.jy, today.jm, today.jd)}, function () { S.go('calendar', {y: y, m: m, d: dd}); }); }}) : null;
      if (!isDk()) { if (newBtn) navRow.appendChild(newBtn); c.appendChild(navRow); }
      var grid = el('div', {class: 'cal'});
      J.DAYS.forEach(function (d) { grid.appendChild(el('div', {class: 'cal-h', text: d})); });
      var first = J.toGregorian(y, m, 1); var off = (first.getUTCDay() + 1) % 7; /* شنبه=0 */
      for (var i = 0; i < off; i++) grid.appendChild(el('div', {class: 'cal-d empty'}));
      for (var d = 1; d <= J.monthLength(y, m); d++) (function (d) {
        var iso = J.iso(y, m, d), ns = byDate[iso] || [], hs = hols[y + '-' + m + '-' + d] || [], isHol = hs.some(function (h) { return h.holiday !== false; }) || (off + d - 1) % 7 === 6;
        var cell = el('div', {class: 'cal-d' + (isHol ? ' hol' : '') + (today.jy === y && today.jm === m && today.jd === d ? ' today' : ''), 'data-d': String(d), onclick: function () { if (isDk()) showDay(d); else dayDlg(iso, y, m, d, ns, hs, isTeacher, function () { S.go('calendar', {y: y, m: m}); }); }}, [el('div', {class: 'n', text: fa(d)})]);
        hs.slice(0, 1).forEach(function (h) { cell.appendChild(el('div', {class: 'cal-ev hol', text: h.title})); });
        ns.slice(0, 2).forEach(function (n) { cell.appendChild(el('div', {class: 'cal-ev', text: n.title})); });
        if (ns.length > 2) cell.appendChild(el('div', {class: 'muted', style: 'font-size:11px', text: '+' + fa(ns.length - 2)}));
        grid.appendChild(cell);
      })(d);
      /* V253.3 — دسکتاپ: تقویم در نیمهٔ راست، پیام‌های روزِ انتخاب‌شده در نیمهٔ چپ (در گوشی همان پنجرهٔ روز) */
      var side = el('div', {class: 'card cal-side'});
      function showDay(d) {
        selDay = d; var iso = J.iso(y, m, d), ns = byDate[iso] || [], hs = hols[y + '-' + m + '-' + d] || [];
        grid.querySelectorAll('.cal-d.sel').forEach(function (x) { x.classList.remove('sel'); });
        var cell = grid.querySelector('.cal-d[data-d="' + d + '"]'); if (cell) cell.classList.add('sel');
        side.innerHTML = '';
        side.appendChild(el('h3', {style: 'margin:0 0 10px', text: fa(d) + ' ' + J.MONTHS[m - 1] + ' ' + fa(y)}));
        hs.forEach(function (h) { side.appendChild(el('div', {class: 'alert ' + (h.holiday !== false ? 'error' : 'info'), text: (h.holiday !== false ? '🔴 تعطیل: ' : '📌 ') + h.title})); });
        if (!ns.length) side.appendChild(el('p', {class: 'muted', text: 'پیامی برای این روز نیست.'}));
        ns.forEach(function (n) {
          side.appendChild(el('div', {class: 'g-q'}, [el('div', {class: 'row'}, [el('b', {class: 'grow', text: n.title}), isTeacher ? el('button', {class: 'icon-btn', html: '✎', title: 'ویرایش', onclick: async function () { try { var full = await S.rpcObj('cal_day', {p_id: n.id}); noteDlg(chk(full), function () { S.go('calendar', {y: y, m: m, d: d}); }); } catch (e) { S.toast(S.errMsg(e)); } }}) : null, isTeacher ? el('button', {class: 'icon-btn danger', html: '🗑', title: 'حذف', onclick: async function () { if (!(await S.confirmDlg('حذف پیام', esc(n.title), 'حذف', true))) return; try { chk(await S.rpcObj('cal_delete_note', {p_id: n.id})); S.go('calendar', {y: y, m: m, d: d}); } catch (e) { if (!(e && e.requested)) toast(errMsg(e), 'err'); } }}) : null].filter(Boolean)), n.body ? el('div', {class: 'muted', style: 'white-space:pre-wrap;margin-top:4px', text: n.body}) : null, n.audience ? el('div', {class: 'muted', style: 'font-size:12px;margin-top:4px', text: 'مخاطب: ' + ({all: 'همه', classes: 'کلاس‌ها', students: 'دانش‌آموزان', schools: 'مدرسه‌ها'}[n.audience] || n.audience)}) : null].filter(Boolean)));
        });
      }
      /* V253.4 — دسکتاپ: دکمه‌های ماه بالای تقویم، «پیام جدید» (برای روز انتخاب‌شده) وسطِ بالای پیام‌ها */
      if (isDk()) c.appendChild(el('div', {class: 'cal-wrap'}, [el('div', {class: 'cal-col'}, [navRow, el('div', {class: 'card'}, [grid])]), el('div', {class: 'cal-col'}, [el('div', {class: 'row cal-newrow', style: 'justify-content:center;margin-bottom:12px'}, [newBtn].filter(Boolean)), side])]));
      else c.appendChild(el('div', {class: 'cal-wrap'}, [el('div', {class: 'card'}, [grid]), side]));
      showDay(arg.d || (today.jy === y && today.jm === m ? today.jd : 1));
      if (hol && hol.years && hol.years[String(y)] === false) c.appendChild(el('div', {class: 'alert warn', style: 'margin-top:10px', text: 'تعطیلات رسمی این سال تقریبی است.'}));
      if (!hol) c.appendChild(el('div', {class: 'muted', style: 'font-size:12px;margin-top:8px', text: 'اطلاعات تعطیلات رسمی در دسترس نیست.'}));
      if (!isTeacher) S.rpcObj('cal_unseen_v59', {}).then(function (u) { (u.notes || []).forEach(function (n) { S.rpcObj('cal_mark_seen_v59', {p_note: n.id}).catch(function () {}); }); }).catch(function () {});
    } catch (e) { S.showErr(c, e); }
  }
  function dayDlg(iso, y, m, d, notes, hols, isTeacher, refresh) {
    var bg = el('div', {class: 'modal-bg'}); var body = el('div');
    var mm = el('div', {class: 'modal'}, [el('button', {class: 'x', text: '✕', onclick: function () { bg.remove(); }}), el('h2', {text: fa(d) + ' ' + J.MONTHS[m - 1] + ' ' + fa(y)}), body]);
    hols.forEach(function (h) { body.appendChild(el('div', {class: 'alert ' + (h.holiday !== false ? 'error' : 'info'), text: (h.holiday !== false ? '🔴 تعطیل: ' : '📌 ') + h.title})); });
    if (!notes.length) body.appendChild(el('p', {class: 'muted', text: 'پیامی برای این روز نیست.'}));
    notes.forEach(function (n) { body.appendChild(el('div', {class: 'g-q'}, [el('div', {class: 'row'}, [el('b', {class: 'grow', text: n.title}), isTeacher ? el('button', {class: 'icon-btn', html: '✎', onclick: async function () { try { var full = await S.rpcObj('cal_day', {p_id: n.id}); bg.remove(); noteDlg(chk(full), refresh); } catch (e) { if (!(e && e.requested)) toast(errMsg(e), 'err'); } }}) : null, isTeacher ? el('button', {class: 'icon-btn danger', html: '🗑', onclick: async function () { if (!(await S.confirmDlg('حذف پیام', esc(n.title), 'حذف', true))) return; try { chk(await S.rpcObj('cal_delete_note', {p_id: n.id})); bg.remove(); refresh(); } catch (e) { if (!(e && e.requested)) toast(errMsg(e), 'err'); } }}) : null]), n.body ? el('div', {style: 'white-space:pre-wrap;font-size:14px', text: n.body}) : null, n.audience ? el('div', {class: 'muted', style: 'font-size:12px', text: 'مخاطب: ' + ({all: 'همه', classes: 'کلاس‌ها', students: 'دانش‌آموزان', schools: 'مدرسه‌ها'}[n.audience] || n.audience)}) : null])); });
    if (isTeacher) body.appendChild(el('div', {class: 'row', style: 'margin-top:10px'}, [el('button', {class: 'btn sm', text: '➕ پیام برای این روز', onclick: function () { bg.remove(); noteDlg({on_date: iso}, refresh); }})]));
    bg.appendChild(mm); document.body.appendChild(bg);
  }
  async function noteDlg(note, refresh) {
    var bg = el('div', {class: 'modal-bg'}); var st = {audience: note.audience || 'all', classes: (note.classes || []).slice(), students: (note.students || []).slice(), schools: (note.schools || []).slice()};
    var title = el('input', {type: 'text', value: note.title || ''}), body = el('textarea', {rows: 4}); body.value = note.body || '';
    var jd = J.fromGregorian(new Date(note.on_date + 'T12:00:00'));
    var dy = el('input', {type: 'number', value: jd.jy, style: 'direction:ltr'}), dm = el('select'), dd = el('select');
    J.MONTHS.forEach(function (n, i) { dm.appendChild(el('option', {value: String(i + 1), text: n})); }); dm.value = String(jd.jm);
    function fillDays() { dd.innerHTML = ''; var n = J.monthLength(num(dy.value, jd.jy), num(dm.value, 1)); for (var i = 1; i <= n; i++) dd.appendChild(el('option', {value: String(i), text: fa(i)})); dd.value = String(Math.min(jd.jd, n)); }
    fillDays(); dm.addEventListener('change', fillDays); dy.addEventListener('change', fillDays);
    var aud = el('div'); var msg = el('div');
    var opts = {classes: [], students: [], schools: []};
    try { var r = await Promise.all([S.rpc('my_classes', {}).catch(function () { return []; }), S.rpc('my_students_for_pick', {}).catch(function () { return []; }), S.rpcObj('native_teacher_schools_v61', {}).catch(function () { return {items: []}; })]); opts.classes = (r[0] || []).map(function (k) { return {id: k.id, name: k.name}; }); opts.students = (r[1] || []).map(function (s) { return {id: s.id, name: s.full_name + (s.class_names ? ' (' + s.class_names + ')' : '')}; }); opts.schools = (r[2].items || []).map(function (s) { return {id: s.id, name: s.name + (s.city ? ' — ' + s.city : '')}; }); } catch (e) {}
    function drawAud() {
      aud.innerHTML = '';
      aud.appendChild(el('div', {class: 'tabs'}, [['all', 'همه'], ['classes', 'کلاس‌ها'], ['students', 'دانش‌آموزان'], ['schools', 'مدرسه‌ها']].map(function (o) { return el('button', {class: st.audience === o[0] ? 'on' : '', text: o[1], onclick: function () { st.audience = o[0]; drawAud(); }}); })));
      if (st.audience === 'all') return;
      var src = opts[st.audience], sel = st[st.audience];
      if (!src.length) return aud.appendChild(el('div', {class: 'alert warn', text: 'موردی برای انتخاب نیست.'}));
      aud.appendChild(el('div', {class: 'b-aud'}, src.map(function (o) { var cb = el('input', {type: 'checkbox'}); cb.checked = sel.indexOf(o.id) >= 0; cb.addEventListener('change', function () { var i = sel.indexOf(o.id); if (cb.checked && i < 0) sel.push(o.id); if (!cb.checked && i >= 0) sel.splice(i, 1); }); return el('label', {class: 'row', style: 'gap:6px'}, [cb, o.name]); })));
    }
    drawAud();
    var m = el('div', {class: 'modal wide'}, [el('button', {class: 'x', text: '✕', onclick: function () { bg.remove(); }}), el('h2', {text: note.id ? 'ویرایش پیام' : 'پیام جدید'}),
      el('div', {class: 'grid3'}, [el('div', {class: 'field'}, [el('label', {text: 'سال'}), dy]), el('div', {class: 'field'}, [el('label', {text: 'ماه'}), dm]), el('div', {class: 'field'}, [el('label', {text: 'روز'}), dd])]),
      el('div', {class: 'field'}, [el('label', {text: 'عنوان'}), title]), el('div', {class: 'field'}, [el('label', {text: 'متن (اختیاری)'}), body]), el('h3', {text: '👥 مخاطبان'}), aud, msg,
      el('div', {class: 'row', style: 'margin-top:12px'}, [el('button', {class: 'btn', text: 'ذخیره', onclick: async function () {
        msg.innerHTML = '';
        try {
          if (!title.value.trim()) throw new Error('عنوان پیام را وارد کنید.');
          if (st.audience !== 'all' && !st[st.audience].length) throw new Error('حداقل یک مخاطب انتخاب کنید.');
          var iso = J.iso(num(dy.value), num(dm.value), num(dd.value));
          chk(await S.rpcObj('cal_save_note', {p_date: iso, p_title: title.value.trim(), p_body: body.value.trim() || null, p_audience: st.audience, p_classes: st.classes.slice().sort(), p_students: st.students.slice().sort(), p_schools: st.schools.slice().sort(), p_id: note.id || null}));
          toast('پیام ذخیره شد.', 'ok'); bg.remove(); refresh();
        } catch (e) { msg.appendChild(el('div', {class: 'alert error', text: errMsg(e)})); }
      }}), el('button', {class: 'btn light', text: 'انصراف', onclick: function () { bg.remove(); }})])]);
    bg.appendChild(m); document.body.appendChild(bg);
  }

  window.SiteAdmin = {managerReportCardsPage: managerReportCardsPage /* V344.1 */, managerDashboardPage: managerDashboardPage, gradingPage: gradingPage, questionAnalysis: function (body, examId) { return tabAnalysis(body, {examId: examId}); }, answerDetail: answerDetail, topUpCard: topUpCard, tariffDlg: tariffDlg, managerTeachersPage: managerTeachersPage, managerSchoolPage: managerSchoolPage, managerClassesPage: managerClassesPage, managerStudentsPage: managerStudentsPage, managerBackup: managerBackup, calendarPage: calendarPage, J: J, autoScore: autoScore, scoreFloor: scoreFloor, validateScore: validateScore, correctText: correctText};
})();
