/* ===================================================================
   فاز ۵ سایت — مدیریت دانش‌آموزان (ساخت حساب، ویرایش، رمز، حذف)،
   افزودن به کلاس، اشتراک با مدیر، پیوستن معلم به مدرسه با کد دعوت،
   درخواست‌های مدیر، مدیریت کامل بانک سؤال.
   قراردادها عیناً مطابق SupabaseSchoolRepository / SupabaseSchoolJoinRepository /
   SupabaseTeacherDashboardRepository / SupabaseExamBuilderRepository (بانک) و
   Edge Function manage-student.
   =================================================================== */
(function () {
  var S = window.ExamSite;
  if (!S) return;
  var el = S.el, esc = S.esc, fa = S.fa, en = S.en, toast = S.toast, errMsg = S.errMsg; /* V250 — en نبود → ReferenceError در ورود اکسل */
  function chk(r) { if (r && typeof r === 'object' && r.error) throw new Error(String(r.error)); return r || {}; }
  function fld(label, input, hint) { return el('div', {class: 'field'}, [el('label', {text: label}), input, hint ? el('div', {class: 'muted', style: 'font-size:12px', text: hint}) : null]); }
  function inp(attrs) { return el('input', Object.assign({type: 'text'}, attrs || {})); }
  function copyText(t) { try { navigator.clipboard.writeText(t); toast('کپی شد.', 'ok'); } catch (e) { toast('کپی ممکن نشد.', 'err'); } }
  function genPassword() { var a = 'abcdefghjkmnpqrstuvwxyz', d = '23456789', out = ''; for (var i = 0; i < 6; i++) out += a[Math.floor(Math.random() * a.length)]; for (var j = 0; j < 3; j++) out += d[Math.floor(Math.random() * d.length)]; return out; }
  var USERNAME_RE = /^[a-z0-9_]{4,20}$/;
  var GRADES = ['', 'اول', 'دوم', 'سوم', 'چهارم', 'پنجم', 'ششم', 'هفتم', 'هشتم', 'نهم', 'دهم', 'یازدهم', 'دوازدهم'];
  var FIELDS = ['', 'ریاضی', 'تجربی', 'انسانی', 'فنی و حرفه‌ای', 'کاردانش', 'معارف', 'هنر', 'عمومی'];
  function selectOf(list, value, emptyLabel) { var s = el('select'); list.forEach(function (v) { s.appendChild(el('option', {value: v, text: v || (emptyLabel || '—')})); }); if (value && list.indexOf(value) < 0) s.appendChild(el('option', {value: value, text: value})); s.value = value || ''; return s; }

  /* ---------------- Edge Function manage-student ---------------- */
  var BULK_MAX = 1000; /* V265 — سقف کارت‌ها در یک نوبت (کارایی صفحه)؛ محدودیت نرخ سرور برداشته شد */
  async function manageStudent(body) {
    var r = await S.http('/functions/v1/manage-student', {method: 'POST', body: body});
    /* V260.8 — «درخواست … برای تأیید معلم ارسال شد» خطا نیست؛ پیام سبز و پایان کار */
    if (r && r.error && /برای تأیید معلم ارسال شد/.test(String(r.error))) { toast(String(r.error) + '؛ نتیجه در «کلاس‌ها ← درخواست‌های من» دیده می‌شود.', 'ok'); var e = new Error(''); e.requested = true; throw e; }
    return chk(r);
  }
  async function saveExtra(id, username, father, grade, field) {
    if (!father && !grade && !field) return;
    chk(await S.rpcObj('native_save_student_extra_v28', {p_student: id, p_username: username, p_father_name: father, p_grade: grade, p_field: field}));
  }

  /* ---------------- کارت «اطلاعات ورود» (رمز یک‌بارنمایش) ---------------- */
  function credentialDlg(title, creds) {
    var bg = el('div', {class: 'modal-bg'});
    var lines = creds.map(function (c) { return (c.name ? c.name + ' — ' : '') + 'نام کاربری: ' + c.username + '  رمز: ' + c.password; });
    /* V225 — به‌جای متن درهم: برای هر دانش‌آموز یک کارت مرتب (نام، نام کاربری، رمز) با دکمهٔ کپی کنار هر مقدار */
    function cell(label, value) { return el('div', {class: 'cred-cell'}, [el('span', {class: 'cred-lbl', text: label}), el('code', {class: 'cred-val', text: value}), el('button', {class: 'icon-btn flat sm', title: 'کپی', text: '⧉', onclick: function () { copyText(value); }})]); }
    var box = el('div', {class: 'cred-list'}, creds.map(function (c) { return el('div', {class: 'cred-card'}, [c.name ? el('div', {class: 'cred-name', text: c.name}) : null, cell('نام کاربری', c.username), cell('رمز', c.password)]); }));
    bg.appendChild(el('div', {class: 'modal cred-modal'}, [el('h2', {text: title}), el('div', {class: 'alert warn', text: 'رمز فقط همین یک بار نمایش داده می‌شود و روی سرور به‌صورت خوانا ذخیره نیست. آن را کپی کنید و به دانش‌آموز بدهید.'}), box,
      el('div', {class: 'row'}, [el('button', {class: 'btn', text: '📋 کپی اطلاعات', onclick: function () { copyText(lines.join('\n')); }}), el('button', {class: 'btn light', text: 'بستن', onclick: function () { bg.remove(); }})])]));
    document.body.appendChild(bg);
  }

  /* ---------------- فرم دانش‌آموز (ساخت / ویرایش) ---------------- */
  /* V224 — آینهٔ PersianUsernameSuggester اپ: پیشنهاد قابل‌ویرایش نام کاربری از نام فارسی */
  var UN_WORDS = {'علی': 'ali', 'محمد': 'mohammad', 'رضا': 'reza', 'حسین': 'hossein', 'حسن': 'hasan', 'زهرا': 'zahra', 'فاطمه': 'fatemeh', 'مریم': 'maryam', 'احمد': 'ahmad', 'امیر': 'amir', 'سارا': 'sara', 'نرگس': 'narges', 'احمدی': 'ahmadi', 'رضایی': 'rezaei', 'محمدی': 'mohammadi', 'حسینی': 'hosseini', 'کریمی': 'karimi', 'مرادی': 'moradi', 'اکبری': 'akbari', 'جعفری': 'jafari', 'نادری': 'naderi', 'کاظمی': 'kazemi'};
  var UN_LETTERS = {'ا': 'a', 'آ': 'a', 'ب': 'b', 'پ': 'p', 'ت': 't', 'ث': 's', 'ج': 'j', 'چ': 'ch', 'ح': 'h', 'خ': 'kh', 'د': 'd', 'ذ': 'z', 'ر': 'r', 'ز': 'z', 'ژ': 'zh', 'س': 's', 'ش': 'sh', 'ص': 's', 'ض': 'z', 'ط': 't', 'ظ': 'z', 'ع': 'a', 'غ': 'gh', 'ف': 'f', 'ق': 'gh', 'ک': 'k', 'ك': 'k', 'گ': 'g', 'ل': 'l', 'م': 'm', 'ن': 'n', 'و': 'v', 'ه': 'h', 'ی': 'y', 'ي': 'y'};
  function translitPart(raw) {
    var clean = String(raw || '').trim().replace(/\u200c/g, ' ');
    if (UN_WORDS[clean]) return UN_WORDS[clean];
    var out = '', pd = '۰۱۲۳۴۵۶۷۸۹';
    clean.toLowerCase().split('').forEach(function (ch) {
      if (/[a-z0-9]/.test(ch)) out += ch;
      else if (pd.indexOf(ch) >= 0) out += pd.indexOf(ch);
      else if (ch === ' ' || ch === '-' || ch === '_') out += '_';
      else out += UN_LETTERS[ch] || '';
    });
    return out.replace(/_+/g, '_').replace(/^_+|_+$/g, '');
  }
  function suggestUsername(first, last, suffix) {
    var base = [first, last].map(translitPart).filter(Boolean).join('_').replace(/_+/g, '_').replace(/^_+|_+$/g, '').slice(0, 17);
    if (base.length < 4) base = (base + '_user').slice(0, 17);
    var tail = suffix > 0 ? '_' + String(suffix).padStart(2, '0') : '';
    return (base.slice(0, 20 - tail.length) + tail).replace(/^_+|_+$/g, '');
  }
  function genPassword10() { var a = 'abcdefghjkmnpqrstuvwxyz23456789', out = ''; for (var i = 0; i < 10; i++) out += a[Math.floor(Math.random() * a.length)]; return out; }
  var EYE_SVG = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
  var EYE_OFF_SVG = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3l18 18M10.6 10.6A3 3 0 0 0 13.4 13.4M9.9 5.1A10.4 10.4 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 4M6.2 6.2A17 17 0 0 0 2 12s3.5 7 10 7a9.7 9.7 0 0 0 4.3-1"/></svg>';
  var TRASH_SVG = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13"/><path d="M10 11v6M14 11v6"/></svg>';
  /* V224 — «دانش‌آموز جدید» دقیقاً مثل BulkStudentDialog اپ: ردیف «+ / ایجاد / ×»، چیپ شمارهٔ کارت‌ها، یک کارت فعال
     (نام|نام خانوادگی، نام پدر|نام کاربری پیشنهادی، پایه|رشته، رمز|رمز فعلی، ردیف وسط: چشم، پسر، دختر، تاس، سطل). بدون فیلد کلاس؛
     اگر از داخل کلاس باز شود (defaultClass) همهٔ کارت‌ها به همان کلاس می‌روند (V131). */
  /* V230 — خواندن فایل اکسل (.xlsx) یا CSV در خود مرورگر، بدون کتابخانه: xlsx = zip → DecompressionStream('deflate-raw') → XML شیت اول + sharedStrings */
  async function readSpreadsheet(file) {
    var name = String(file.name || '').toLowerCase();
    if (/\.(csv|txt)$/.test(name)) {
      var txt = await file.text(); if (txt.charCodeAt(0) === 0xFEFF) txt = txt.slice(1);
      var sep = txt.indexOf('\t') >= 0 ? '\t' : (txt.split(';').length > txt.split(',').length ? ';' : ',');
      return txt.split(/\r?\n/).filter(function (l) { return l.trim(); }).map(function (l) { return l.split(sep).map(function (v) { return v.replace(/^"|"$/g, '').trim(); }); });
    }
    if (!/\.xlsx$/.test(name)) throw new Error('فقط فایل اکسل (.xlsx) یا CSV پذیرفته می‌شود.');
    if (typeof DecompressionStream === 'undefined') throw new Error('مرورگر شما از خواندن اکسل پشتیبانی نمی‌کند؛ فایل را به CSV تبدیل کنید یا مرورگر را به‌روز کنید.');
    var buf = new Uint8Array(await file.arrayBuffer()), dv = new DataView(buf.buffer);
    var eocd = -1; for (var i = buf.length - 22; i >= Math.max(0, buf.length - 70000); i--) { if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; } }
    if (eocd < 0) throw new Error('فایل اکسل معتبر نیست.');
    var n = dv.getUint16(eocd + 10, true), off = dv.getUint32(eocd + 16, true), entries = {}, td = new TextDecoder();
    for (var k = 0; k < n; k++) {
      if (dv.getUint32(off, true) !== 0x02014b50) break;
      var method = dv.getUint16(off + 10, true), csize = dv.getUint32(off + 20, true), nlen = dv.getUint16(off + 28, true), elen = dv.getUint16(off + 30, true), clen = dv.getUint16(off + 32, true), lho = dv.getUint32(off + 42, true);
      var fname = td.decode(buf.subarray(off + 46, off + 46 + nlen));
      entries[fname] = {method: method, csize: csize, lho: lho}; off += 46 + nlen + elen + clen;
    }
    async function read(fname) {
      var e = entries[fname]; if (!e) return '';
      var nl = dv.getUint16(e.lho + 26, true), xl = dv.getUint16(e.lho + 28, true), start = e.lho + 30 + nl + xl, data = buf.subarray(start, start + e.csize);
      if (e.method === 0) return td.decode(data);
      var ds = new DecompressionStream('deflate-raw'); var w = ds.writable.getWriter(); w.write(data); w.close();
      return new Response(ds.readable).text();
    }
    var sheetName = Object.keys(entries).filter(function (f) { return /^xl\/worksheets\/sheet\d+\.xml$/.test(f); }).sort()[0];
    if (!sheetName) throw new Error('شیتی در فایل پیدا نشد.');
    var ssXml = await read('xl/sharedStrings.xml'), shXml = await read(sheetName), dp = new DOMParser(), shared = [];
    if (ssXml) Array.prototype.forEach.call(dp.parseFromString(ssXml, 'application/xml').getElementsByTagName('si'), function (si) { shared.push(Array.prototype.map.call(si.getElementsByTagName('t'), function (t) { return t.textContent; }).join('')); });
    var rows = [];
    Array.prototype.forEach.call(dp.parseFromString(shXml, 'application/xml').getElementsByTagName('row'), function (r) {
      var out = [];
      Array.prototype.forEach.call(r.getElementsByTagName('c'), function (cell) {
        var ref = cell.getAttribute('r') || '', col = 0, m = /^[A-Z]+/.exec(ref); if (m) for (var j = 0; j < m[0].length; j++) col = col * 26 + (m[0].charCodeAt(j) - 64); col = Math.max(0, col - 1);
        var t = cell.getAttribute('t'), v = cell.getElementsByTagName('v')[0], val = '';
        if (t === 's') val = shared[Number(v ? v.textContent : -1)] || '';
        else if (t === 'inlineStr') val = Array.prototype.map.call(cell.getElementsByTagName('t'), function (x) { return x.textContent; }).join('');
        else val = v ? v.textContent : '';
        out[col] = String(val).trim();
      });
      for (var z = 0; z < out.length; z++) if (out[z] == null) out[z] = '';
      if (out.some(function (x) { return x; })) rows.push(out);
    });
    return rows;
  }
  /* ردیف‌های شیت → کارت‌های دانش‌آموز؛ سطر اول اگر عنوان باشد (نام، نام خانوادگی، نام پدر، پایه، رشته، جنسیت، نام کاربری، رمز) نگاشت می‌شود، وگرنه ترتیب همین است */
  function rowsToStudents(rows) {
    var H = {first: /^(نام|first)/, last: /(خانوادگی|last)/, father: /پدر|father/, grade: /پایه|grade/, field: /رشته|field/, gender: /جنسیت|gender/, username: /کاربری|user/, password: /رمز|pass/};
    var map = null, head = rows[0] || [];
    if (head.some(function (h) { return /خانوادگی|نام|جنسیت|پایه/.test(h); })) {
      map = {}; head.forEach(function (h, i) { Object.keys(H).forEach(function (k) { if (map[k] == null && H[k].test(String(h).toLowerCase())) map[k] = i; }); });
      if (map.first != null && map.last != null && map.first === map.last) map.first = null;
      if (map.first == null) map.first = head.findIndex(function (h) { return /^نام$/.test(h.trim()); });
      rows = rows.slice(1);
    } else map = {first: 0, last: 1, father: 2, grade: 3, field: 4, gender: 5, username: 6, password: 7};
    function g(r, k) { return map[k] == null || map[k] < 0 ? '' : String(r[map[k]] || '').trim(); }
    return rows.map(function (r) {
      var gen = g(r, 'gender').toLowerCase(); gen = /پسر|مرد|male|^m$|^1$/.test(gen) && !/female/.test(gen) ? 'male' : /دختر|زن|female|^f$|^2$/.test(gen) ? 'female' : '';
      var u = en(g(r, 'username')).toLowerCase().replace(/[^a-z0-9_]/g, ''), pw = en(g(r, 'password'));
      return {first: g(r, 'first'), last: g(r, 'last'), father: g(r, 'father'), grade: g(r, 'grade'), field: g(r, 'field'), gender: gen, username: u, usernameEdited: !!u, password: pw.length >= 8 ? pw : genPassword10(), pwVisible: false};
    }).filter(function (r) { return r.first || r.last; });
  }
  function newStudentsDialog(classes, defaultClass, done, afterCreate) {
    function blank() { return {first: '', last: '', username: '', password: genPassword10(), pwVisible: false, gender: '', father: '', grade: '', field: '', usernameEdited: false}; }
    var rows = [blank()], active = 0, error = '';
    var bg = el('div', {class: 'modal-bg'}); var modal = el('div', {class: 'modal st-new'}); bg.appendChild(modal); document.body.appendChild(bg);
    function recompute() {
      var seen = {};
      rows.forEach(function (r) { var base = suggestUsername(r.first, r.last); var n = seen[base] || 0; seen[base] = n + 1; if (!r.usernameEdited) r.username = n === 0 ? base : suggestUsername(r.first, r.last, n + 1); });
    }
    var busy = false;
    async function submit() {
      error = '';
      try {
        var reqs = rows.map(function (r) {
          if (!r.first.trim()) throw new Error('نام همه ردیف‌ها لازم است.');
          if (r.username.length < 4) throw new Error('نام کاربری همه ردیف‌ها باید حداقل ۴ نویسه باشد.');
          if (!USERNAME_RE.test(r.username)) throw new Error('نام کاربری باید ۴ تا ۲۰ کاراکتر انگلیسی، عدد یا _ باشد.');
          if (r.password.length < 8 || r.password.length > 72) throw new Error('رمز همه ردیف‌ها باید ۸ تا ۷۲ نویسه باشد.');
          if (r.gender !== 'male' && r.gender !== 'female') throw new Error('جنسیت همه ردیف‌ها را انتخاب کنید.');
          return r;
        });
        var uns = {}; reqs.forEach(function (r) { if (uns[r.username]) throw new Error('نام کاربری تکراری در ردیف‌ها وجود دارد.'); uns[r.username] = 1; });
      } catch (e) { error = errMsg(e); draw(); return; }
      busy = true; draw();
      var made = [], failed = [];
      for (var i = 0; i < reqs.length; i++) {
        var r = reqs[i];
        try {
          var res = await manageStudent({action: 'create', first_name: r.first.trim(), last_name: r.last.trim(), username: r.username, password: r.password, gender: r.gender, class_id: defaultClass || ''});
          if (!res.id) throw new Error('شناسه دانش‌آموز از سرور دریافت نشد.');
          await saveExtra(res.id, r.username, r.father.trim(), r.grade.trim(), r.field.trim());
          if (afterCreate) { try { await afterCreate(res.id); } catch (e2) { console.warn(e2); } }
          made.push({id: res.id, name: (r.first + ' ' + r.last).trim(), username: r.username, password: r.password});
        } catch (e) { failed.push(r.username + ': ' + errMsg(e)); }
      }
      busy = false;
      if (made.length) { toast(fa(made.length) + ' حساب ساخته شد.', 'ok'); }
      if (failed.length && made.length) { rows = rows.filter(function (r) { return failed.some(function (f) { return f.indexOf(r.username + ':') === 0; }); }); active = 0; error = failed.join(' | '); draw(); if (done) done(); if (made.length) { rememberPw(made); credentialDlg('اطلاعات ورود دانش‌آموزان', made); } return; }
      if (failed.length) { error = failed.join(' | '); draw(); return; }
      rememberPw(made); bg.remove(); if (done) done(); credentialDlg('اطلاعات ورود دانش‌آموزان', made);
    }
    function field(label, value, oninput, extra) { var i = el('input', Object.assign({type: 'text', value: value}, extra || {})); i.addEventListener('input', function () { oninput(i.value); }); return el('div', {class: 'field'}, [el('label', {text: label}), i]); }
    function draw() {
      modal.innerHTML = '';
      var r = rows[active];
      /* V351 — رنگ‌ها دقیقاً مثل اپ: + سبز، ایجاد بنفش، ضربدر قرمز */
      modal.appendChild(el('div', {class: 'row st-new-bar'}, [
        el('button', {class: 'btn st-add', text: '+', title: 'کارت تازه', disabled: rows.length >= BULK_MAX || busy ? 'disabled' : null, onclick: function () { rows.push(blank()); recompute(); active = rows.length - 1; draw(); }}),
        el('button', {class: 'btn st-create', text: busy ? 'در حال ایجاد…' : 'ایجاد', disabled: busy ? 'disabled' : null, onclick: submit}),
        /* V230 — ورود از اکسل/CSV: ردیف‌های فایل به کارت‌ها تبدیل می‌شوند (حداکثر ۱۰۰) */
        el('button', {class: 'btn light', text: '📥 از اکسل', title: 'ستون‌ها: نام، نام خانوادگی، نام پدر، پایه، رشته، جنسیت، نام کاربری (اختیاری)، رمز (اختیاری)', disabled: busy ? 'disabled' : null, onclick: function () {
          var f = el('input', {type: 'file', accept: '.xlsx,.csv,.txt', style: 'display:none'});
          f.addEventListener('change', async function () {
            var file = f.files && f.files[0]; if (!file) return;
            try {
              var list = rowsToStudents(await readSpreadsheet(file));
              if (!list.length) throw new Error('ردیفی با نام پیدا نشد. ستون اول باید «نام» و ستون دوم «نام خانوادگی» باشد.');
              var keep = rows.filter(function (r) { return r.first || r.last; });
              rows = keep.concat(list).slice(0, BULK_MAX); recompute(); active = keep.length; error = list.length > BULK_MAX - keep.length ? 'فقط ' + fa(BULK_MAX) + ' کارت در هر نوبت ممکن است؛ بقیه وارد نشد.' : ''; draw();
              toast(fa(Math.min(list.length, BULK_MAX - keep.length)) + ' دانش‌آموز از فایل خوانده شد؛ پیش از «ایجاد» بررسی کنید.', 'ok');
            } catch (e) { error = errMsg(e); draw(); }
          });
          document.body.appendChild(f); f.click(); setTimeout(function () { f.remove(); }, 60000);
        }}),
        el('button', {class: 'btn st-close', text: '×', title: 'بستن', onclick: function () { bg.remove(); }})
      ]));
      /* V224.2 — شمارهٔ کارت فعلی رنگ متمایز دارد، با افزودن/انتخاب خودکار به دید می‌آید و چرخ ماوس روی نوار آن را افقی اسکرول می‌کند */
      var strip = el('div', {class: 'st-new-chips'}, rows.map(function (_, i) { return el('button', {class: 'chip st-num' + (i === active ? ' cur' : ''), text: fa(i + 1), onclick: function () { active = i; draw(); }}); }));
      strip.addEventListener('wheel', function (ev) { if (ev.deltaY && strip.scrollWidth > strip.clientWidth) { ev.preventDefault(); strip.scrollLeft += (ev.deltaY > 0 ? 1 : -1) * 60 * (document.dir === 'rtl' || getComputedStyle(strip).direction === 'rtl' ? -1 : 1); } }, {passive: false});
      modal.appendChild(strip);
      requestAnimationFrame(function () { var c = strip.children[active]; if (c && c.scrollIntoView) c.scrollIntoView({block: 'nearest', inline: 'center', behavior: 'smooth'}); });
      var card = el('div', {class: 'card st-new-card'});
      card.appendChild(el('div', {class: 'grid2'}, [
        field('نام', r.first, function (v) { r.first = v.slice(0, 100); recompute(); syncUn(); }),
        field('نام خانوادگی', r.last, function (v) { r.last = v.slice(0, 100); recompute(); syncUn(); })
      ]));
      var unInp = el('input', {type: 'text', value: r.username, style: 'direction:ltr'}); unInp.addEventListener('input', function () { r.username = unInp.value.trim().toLowerCase().slice(0, 20); r.usernameEdited = true; });
      function syncUn() { if (!r.usernameEdited) unInp.value = r.username; }
      card.appendChild(el('div', {class: 'grid2'}, [
        field('نام پدر', r.father, function (v) { r.father = v.slice(0, 100); }),
        el('div', {class: 'field'}, [el('label', {text: 'نام کاربری'}), unInp])
      ]));
      var gsel = selectOf(GRADES, r.grade, 'بدون پایه'); gsel.addEventListener('change', function () { r.grade = gsel.value; });
      var fsel = selectOf(FIELDS, r.field, 'بدون رشته'); fsel.addEventListener('change', function () { r.field = fsel.value; });
      card.appendChild(el('div', {class: 'grid2'}, [fld('پایه', gsel), fld('رشته', fsel)]));
      var pw = el('input', {type: r.pwVisible ? 'text' : 'password', value: r.password, style: 'direction:ltr'});
      var pwNow = el('input', {type: r.pwVisible ? 'text' : 'password', value: r.password, readonly: 'readonly', style: 'direction:ltr'});
      pw.addEventListener('input', function () { r.password = pw.value.slice(0, 72); pwNow.value = r.password; });
      card.appendChild(el('div', {class: 'grid2'}, [el('div', {class: 'field'}, [el('label', {text: 'رمز'}), pw]), el('div', {class: 'field'}, [el('label', {text: 'رمز فعلی'}), pwNow])]));
      var mid = el('div', {class: 'st-new-mid'}, [
        el('button', {class: 'icon-btn flat', title: r.pwVisible ? 'پنهان کردن رمز' : 'نمایش رمز', html: r.pwVisible ? EYE_OFF_SVG : EYE_SVG, onclick: function () { r.pwVisible = !r.pwVisible; draw(); }}),
        el('button', {class: 'chip gen-m' + (r.gender === 'male' ? ' on' : ''), text: 'پسر', onclick: function () { r.gender = 'male'; draw(); }}),
        el('button', {class: 'chip gen-f' + (r.gender === 'female' ? ' on' : ''), text: 'دختر', onclick: function () { r.gender = 'female'; draw(); }}),
        el('button', {class: 'icon-btn flat', title: 'رمز تصادفی', text: '🎲', onclick: function () { r.password = genPassword10(); draw(); }}),
        rows.length > 1 ? el('button', {class: 'icon-btn flat red', title: 'حذف ردیف', html: TRASH_SVG, onclick: function () { rows.splice(active, 1); recompute(); active = Math.max(0, active - 1); draw(); }}) : null
      ]);
      card.appendChild(mid);
      modal.appendChild(card);
      if (error) modal.appendChild(el('div', {class: 'alert error', style: 'margin-top:8px', text: error}));
    }
    draw();
    return bg;
  }

  /* V224.1 — رمزهای شناخته‌شدهٔ همین نشست (مثل knownPasswords اپ) برای فیلد «رمز فعلی» پنجرهٔ ویرایش */
  var knownPw = {};
  /* V224.2 — مثل StudentPasswordVault اپ: رمزها فقط روی همین دستگاه (localStorage مرورگر) و با شناسهٔ دانش‌آموز ذخیره می‌شوند تا بعد از بستن مرورگر هم «رمز فعلی» نشان داده شود. */
  var PW_VAULT_KEY = 'st-pw-vault';
  function vaultRead() { try { return JSON.parse(localStorage.getItem(PW_VAULT_KEY) || '{}') || {}; } catch (e) { return {}; } }
  function rememberPw(creds) {
    var v = vaultRead();
    (creds || []).forEach(function (c) { if (!c) return; if (c.username) knownPw[String(c.username).toLowerCase()] = c.password || ''; if (c.id) v[c.id] = c.password || ''; });
    try { localStorage.setItem(PW_VAULT_KEY, JSON.stringify(v)); } catch (e) { /* حافظهٔ مرورگر پر یا غیرفعال */ }
  }
  function knownPasswordOf(s) { return (s && s.id && vaultRead()[s.id]) || knownPw[String((s && s.username) || '').toLowerCase()] || ''; }
  /* V224.1 — «ویرایش دانش‌آموز» دقیقاً مثل StudentEditDialog اپ: نوار بالا (✕ قرمز، چشم مشترک رمزها، ✓ سبز)؛ کارت:
     نام|نام خانوادگی، نام پدر|نام کاربری، پایه|رشته، رمز جدید اختیاری|رمز فعلی، ردیف وسط: دختر، پسر، تاس. */
  function editStudentDialog(s, done) {
    var st = {first: s.first_name || '', last: s.last_name || '', username: s.username || '', gender: s.gender || '', father: s.father_name || '', grade: s.grade || '', field: s.field_of_study || '', newPw: '', pwVisible: false};
    if (!st.first && s.full_name) { var parts = s.full_name.trim().split(/\s+/); st.first = parts.shift() || ''; st.last = parts.join(' '); }
    var current = knownPasswordOf(s);
    var error = '', busy = false;
    var bg = el('div', {class: 'modal-bg'}); var modal = el('div', {class: 'modal st-new'}); bg.appendChild(modal); document.body.appendChild(bg);
    function valid() { return st.first.trim() && st.username.length >= 4 && (st.gender === 'male' || st.gender === 'female') && (!st.newPw || (st.newPw.length >= 8 && st.newPw.length <= 72)); }
    async function save() {
      error = '';
      var u = st.username.trim().toLowerCase();
      if (!USERNAME_RE.test(u)) { error = 'نام کاربری باید ۴ تا ۲۰ کاراکتر انگلیسی، عدد یا _ باشد.'; draw(); return; }
      busy = true; draw();
      try {
        await manageStudent({action: 'update', id: s.id, first_name: st.first.trim(), last_name: st.last.trim(), username: u, gender: st.gender, password: st.newPw || '', father_name: st.father.trim(), grade: st.grade.trim(), field_of_study: st.field.trim()});
        chk(await S.rpcObj('native_save_student_extra_v28', {p_student: s.id, p_username: u, p_father_name: st.father.trim(), p_grade: st.grade.trim(), p_field: st.field.trim()}));
        bg.remove(); toast('ذخیره شد.', 'ok');
        if (st.newPw) { var cr = [{id: s.id, name: (st.first + ' ' + st.last).trim(), username: u, password: st.newPw}]; rememberPw(cr); credentialDlg('رمز جدید دانش‌آموز', cr); }
        done();
      } catch (e) { if (e && e.requested) { try { await S.rpcObj('native_save_student_extra_v28', {p_student: s.id, p_username: u, p_father_name: st.father.trim(), p_grade: st.grade.trim(), p_field: st.field.trim()}); } catch (_) {} bg.remove(); done(); return; } busy = false; error = errMsg(e); draw(); }
    }
    function field(label, value, oninput, extra) { var i = el('input', Object.assign({type: 'text', value: value}, extra || {})); i.addEventListener('input', function () { oninput(i.value); }); return el('div', {class: 'field'}, [el('label', {text: label}), i]); }
    function draw() {
      modal.innerHTML = '';
      var okBtn = el('button', {class: 'st-sq ok', title: 'ذخیره', disabled: (!valid() || busy) ? 'disabled' : null, html: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>', onclick: save});
      modal.appendChild(el('div', {class: 'row st-new-bar'}, [
        el('button', {class: 'st-sq red', title: 'انصراف', html: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>', onclick: function () { bg.remove(); }}),
        el('button', {class: 'icon-btn flat', title: st.pwVisible ? 'پنهان‌کردن رمزها' : 'نمایش رمزها', html: st.pwVisible ? EYE_OFF_SVG : EYE_SVG, onclick: function () { st.pwVisible = !st.pwVisible; draw(); }}),
        okBtn
      ]));
      var card = el('div', {class: 'card st-new-card'});
      card.appendChild(el('div', {class: 'grid2'}, [field('نام', st.first, function (v) { st.first = v.slice(0, 100); okBtn.disabled = !valid(); }), field('نام خانوادگی', st.last, function (v) { st.last = v.slice(0, 100); })]));
      card.appendChild(el('div', {class: 'grid2'}, [field('نام پدر', st.father, function (v) { st.father = v.slice(0, 100); }), field('نام کاربری', st.username, function (v) { st.username = v.trim().toLowerCase().slice(0, 20); okBtn.disabled = !valid(); }, {style: 'direction:ltr'})]));
      var gsel = selectOf(GRADES, st.grade, 'بدون پایه'); gsel.addEventListener('change', function () { st.grade = gsel.value; });
      var fsel = selectOf(FIELDS, st.field, 'بدون رشته'); fsel.addEventListener('change', function () { st.field = fsel.value; });
      card.appendChild(el('div', {class: 'grid2'}, [fld('پایه', gsel), fld('رشته', fsel)]));
      var pw = el('input', {type: st.pwVisible ? 'text' : 'password', value: st.newPw, style: 'direction:ltr'}); pw.addEventListener('input', function () { st.newPw = pw.value.slice(0, 72); okBtn.disabled = !valid(); });
      var pwNow = el('input', {type: st.pwVisible ? 'text' : 'password', value: current, readonly: 'readonly', style: 'direction:ltr', placeholder: current ? '' : 'نامشخص'});
      card.appendChild(el('div', {class: 'grid2'}, [el('div', {class: 'field'}, [el('label', {text: 'رمز جدید اختیاری'}), pw]), el('div', {class: 'field'}, [el('label', {text: 'رمز فعلی'}), pwNow])]));
      card.appendChild(el('div', {class: 'st-new-mid'}, [
        el('button', {class: 'chip gen-f' + (st.gender === 'female' ? ' on' : ''), text: 'دختر', onclick: function () { st.gender = 'female'; draw(); }}),
        el('button', {class: 'chip gen-m' + (st.gender === 'male' ? ' on' : ''), text: 'پسر', onclick: function () { st.gender = 'male'; draw(); }}),
        el('button', {class: 'icon-btn flat', title: 'رمز تصادفی', text: '🎲', onclick: function () { st.newPw = genPassword10(); draw(); }})
      ]));
      modal.appendChild(card);
      if (error) modal.appendChild(el('div', {class: 'alert error', style: 'margin-top:8px', text: error}));
    }
    draw();
    return bg;
  }

  async function studentForm(s, classes, defaultClass, done, afterCreate) {
    var isEdit = !!s;
    if (!isEdit) return newStudentsDialog(classes, defaultClass, done, afterCreate); /* V224 — فرم ساخت = پنجرهٔ اپ */
    return editStudentDialog(s, done); /* V224.1 — فرم ویرایش = پنجرهٔ اپ */
  }

  /* ---------------- افزودن گروهی ---------------- */
  function bulkForm(classes, defaultClass, done) {
    var bg = el('div', {class: 'modal-bg'}); var msg = el('div');
    var ta = el('textarea', {rows: 8, placeholder: 'هر خط یک دانش‌آموز:\nنام، نام خانوادگی، نام کاربری، جنسیت(پسر/دختر)، رمز(اختیاری)\nمثال: علی، رضایی، ali_r, پسر', style: 'direction:rtl'});
    var cls = el('select'); cls.appendChild(el('option', {value: '', text: '— بدون کلاس —'})); (classes || []).forEach(function (k) { cls.appendChild(el('option', {value: k.id, text: k.name})); }); if (defaultClass) cls.value = defaultClass;
    var b = el('button', {class: 'btn', text: 'ساخت حساب‌ها'});
    b.addEventListener('click', async function () {
      msg.innerHTML = '';
      try {
        var rows = [], errors = [];
        ta.value.split(/\n/).map(function (l) { return l.trim(); }).filter(Boolean).forEach(function (line, i) {
          var p = line.split(/[،,;\t]+/).map(function (x) { return x.trim(); });
          var g = (p[3] || '').toLowerCase(); g = g === 'پسر' || g === 'male' || g === 'm' ? 'male' : (g === 'دختر' || g === 'female' || g === 'f' ? 'female' : '');
          var u = (p[2] || '').toLowerCase();
          if (!p[0] || !USERNAME_RE.test(u) || !g) { errors.push('خط ' + fa(i + 1) + ': ' + line); return; }
          rows.push({first_name: p[0], last_name: p[1] || '', username: u, password: p[4] && p[4].length >= 8 ? p[4] : genPassword(), gender: g});
        });
        if (!rows.length) throw new Error('هیچ ردیف معتبری پیدا نشد.' + (errors.length ? '\n' + errors.join('\n') : ''));
        if (errors.length && !(await S.confirmDlg('ردیف‌های نامعتبر', esc(errors.join('<br>')) + '<br><br>این ردیف‌ها نادیده گرفته شوند و بقیه ساخته شوند؟', 'ادامه'))) return;
        b.disabled = true;
        var r = await manageStudent({action: 'bulk', class_id: cls.value || '', rows: rows.map(function (x) { return {first_name: x.first_name, last_name: x.last_name, username: x.username, password: x.password, gender: x.gender}; })});
        var created = r.created || r.results || r.items || [], fails = r.failures || r.errors || [];
        var creds = [];
        (Array.isArray(created) ? created : []).forEach(function (c) { var row = rows.filter(function (x) { return x.username === (c.username || '').toLowerCase(); })[0]; if (row) creds.push({name: row.first_name + ' ' + row.last_name, username: row.username, password: row.password}); });
        if (!creds.length && !fails.length) creds = rows.map(function (x) { return {name: x.first_name + ' ' + x.last_name, username: x.username, password: x.password}; });
        bg.remove(); done();
        if (creds.length) credentialDlg('اطلاعات ورود ' + fa(creds.length) + ' دانش‌آموز', creds);
        if (fails.length) toast('ناموفق: ' + (Array.isArray(fails) ? fails.map(function (f) { return typeof f === 'string' ? f : (f.username || '') + ' ' + (f.error || ''); }).join('، ') : String(fails)), 'err');
      } catch (e) { msg.appendChild(el('div', {class: 'alert error', style: 'white-space:pre-wrap', text: errMsg(e)})); }
      b.disabled = false;
    });
    bg.appendChild(el('div', {class: 'modal'}, [el('button', {class: 'x', text: '✕', onclick: function () { bg.remove(); }}), el('h2', {text: 'افزودن گروهی دانش‌آموزان'}), msg, fld('فهرست', ta, 'جداکننده: ویرگول فارسی/انگلیسی یا Tab. رمز خالی = تولید خودکار.'), fld('کلاس', cls), el('div', {class: 'row'}, [b, el('button', {class: 'btn light', text: 'انصراف', onclick: function () { bg.remove(); }})])]));
    document.body.appendChild(bg);
  }

  /* ---------------- انتخاب کلاس‌ها برای یک دانش‌آموز ---------------- */
  async function classPickDlg(s, classes, done) {
    var bg = el('div', {class: 'modal-bg'}); var msg = el('div');
    var current = String(s.class_names || '').split(/[،,]/).map(function (x) { return x.trim(); }).filter(Boolean);
    var checks = classes.map(function (k) { var c = el('input', {type: 'checkbox'}); c.checked = current.indexOf(k.name) >= 0; return {k: k, c: c}; });
    var b = el('button', {class: 'btn', text: 'ذخیره'});
    b.addEventListener('click', async function () {
      try { b.disabled = true; var ids = checks.filter(function (x) { return x.c.checked; }).map(function (x) { return x.k.id; }); chk(await S.rpcObj('native_add_student_to_classes_v22', {p_student: s.id, p_classes: ids})); bg.remove(); toast('ذخیره شد.', 'ok'); done(); }
      catch (e) { msg.innerHTML = ''; msg.appendChild(el('div', {class: 'alert error', text: errMsg(e)})); b.disabled = false; }
    });
    bg.appendChild(el('div', {class: 'modal'}, [el('button', {class: 'x', text: '✕', onclick: function () { bg.remove(); }}), el('h2', {text: 'کلاس‌های ' + (s.full_name || '')}), msg,
      classes.length ? el('div', {class: 'g-list', style: 'max-height:50vh'}, checks.map(function (x) { return el('label', {class: 'g-item'}, [x.c, el('span', {text: x.k.name + (x.k.grade ? ' · ' + x.k.grade : '')})]); })) : S.emptyBox('🏫', 'کلاسی ندارید.'),
      el('div', {class: 'row', style: 'margin-top:8px'}, [b, el('button', {class: 'btn light', text: 'انصراف', onclick: function () { bg.remove(); }})])]));
    document.body.appendChild(bg);
  }

  /* ---------------- «افزودن موجود» به کلاس ---------------- */
  async function addExistingDlg(k, refresh) {
    var bg = el('div', {class: 'modal-bg'}); var body = el('div'); S.loading(body);
    var picked = {};
    var add = el('button', {class: 'btn', text: 'افزودن'});
    var head = el('div', {class: 'row', style: 'margin-bottom:10px'}, [el('button', {class: 'btn light', style: 'color:#c62828', text: 'انصراف', onclick: function () { bg.remove(); }}), el('h2', {class: 'grow', style: 'margin:0;text-align:center;font-size:16px', text: 'افزودن به ' + k.name}), add]);
    bg.appendChild(el('div', {class: 'modal wide'}, [head, body])); document.body.appendChild(bg);
    try {
      var r = await Promise.all([S.rpc('my_students', {}), S.rpc('class_roster', {p_class: k.id}), S.rpc('native_my_classes_v28', {}).catch(function () { return []; }), S.rpcObj('native_student_filter_meta_v61', {}).catch(function () { return {}; })]);
      var aeClasses = r[2] || [], aeMeta = {}; ((r[3] && r[3].items) || []).forEach(function (m) { if (m && m.id) aeMeta[m.id] = {schools: m.schools || [], teacherId: m.teacher_id || ''}; });
      var inClass = {}; (r[1] || []).forEach(function (s) { inClass[s.id] = true; });
      var all = (r[0] || []).filter(function (s) { return !inClass[s.id]; });
      var q = el('input', {type: 'search', placeholder: 'جست‌وجو…', style: 'flex:1'}); var gsel = selectOf(['', 'پسر', 'دختر'], '', 'جنسیت'), grsel = selectOf(GRADES, '', 'پایه'), fsel = selectOf(FIELDS, '', 'رشته');
      /* V224 — مثل اپ (V136 header انصراف/فیلتر/افزودن): دکمهٔ فیلتر وسط سربرگ، همان StudentFilterDialog */
      var aeFilter = {}; var fbtn = el('button', {class: 'btn light', text: '⚲ فیلتر', onclick: function () { var M = window.SiteMobile; if (!M || !M.studentFilterDialog) return; M.studentFilterDialog(aeFilter, aeClasses, [], aeMeta, function (f) { aeFilter = f; fbtn.classList.toggle('filter-on', M.filterActive(f)); draw(); }); }});
      head.insertBefore(fbtn, head.children[1]);
      var lst = el('div', {class: 'g-list', style: 'max-height:55vh'}); var cnt = el('span', {class: 'muted'});
      function draw() {
        var s = q.value.trim().toLowerCase(), g = gsel.value === 'پسر' ? 'male' : (gsel.value === 'دختر' ? 'female' : '');
        lst.innerHTML = '';
        var M2 = window.SiteMobile, base2 = (M2 && M2.applyStudentFilter) ? M2.applyStudentFilter(all, aeFilter, aeClasses, aeMeta) : all;
        var f = base2.filter(function (x) { return (!s || [x.full_name, x.username, x.class_names].join(' ').toLowerCase().indexOf(s) >= 0) && (!g || x.gender === g) && (!grsel.value || x.grade === grsel.value) && (!fsel.value || x.field_of_study === fsel.value); });
        if (!f.length) lst.appendChild(S.emptyBox('🎓', 'دانش‌آموزی برای افزودن نیست.'));
        f.forEach(function (x) { var c = el('input', {type: 'checkbox'}); c.checked = !!picked[x.id]; c.addEventListener('change', function () { if (c.checked) picked[x.id] = true; else delete picked[x.id]; cnt.textContent = fa(Object.keys(picked).length) + ' انتخاب'; }); lst.appendChild(el('label', {class: 'g-item'}, [c, el('span', {class: 'grow', text: x.full_name}), el('span', {class: 'muted', style: 'font-size:12px', text: [x.username, x.grade, x.class_names].filter(Boolean).join(' · ')})])); });
      }
      [q, gsel, grsel, fsel].forEach(function (x) { x.addEventListener('input', draw); x.addEventListener('change', draw); });
      body.innerHTML = ''; body.appendChild(el('div', {class: 'row', style: 'margin-bottom:10px;flex-wrap:wrap'}, [q, gsel, grsel, fsel, cnt])); body.appendChild(lst); draw();
      add.addEventListener('click', async function () {
        var ids = Object.keys(picked); if (!ids.length) return toast('کسی انتخاب نشده.', 'err');
        try { add.disabled = true; var res = chk(await S.rpcObj('add_students_to_class', {p_class: k.id, p_students: ids})); bg.remove(); toast(fa(res.added != null ? res.added : ids.length) + ' نفر افزوده شد.', 'ok'); refresh(); } catch (e) { toast(errMsg(e), 'err'); add.disabled = false; }
      });
    } catch (e) { S.showErr(body, e); }
  }

  /* ---------------- جدول دانش‌آموزان با عملیات ---------------- */
  function studentTable(list, classes, ctx) {
    /* ctx: {classId?, refresh} */
    if (!list || !list.length) return S.emptyBox('🎓', 'دانش‌آموزی ثبت نشده است.');
    return el('table', {class: 'tbl tbl-cyan'}, [
      el('thead', {}, [el('tr', {}, ['نام', 'نام کاربری', 'جنسیت', 'پایه', 'رشته', 'کلاس‌ها', 'وضعیت', 'اشتراک با مدیر', ''].map(function (h) { return el('th', {text: h}); }))]),
      el('tbody', {}, list.map(function (s) {
        var canManage = s.can_manage !== false;
        var acts = el('div', {class: 'acts acts-text-btns'});
        /* V224 — دسکتاپ: دکمه‌های متنی به‌جای آیکون */
        if (canManage) acts.appendChild(el('button', {class: 'btn light sm', text: 'ویرایش', onclick: function () { studentForm(s, classes, null, ctx.refresh); }}));
        acts.appendChild(el('button', {class: 'btn light sm', text: 'افزودن به کلاس', onclick: function () { classPickDlg(s, classes, ctx.refresh); }}));
        if (canManage) acts.appendChild(el('button', {class: 'btn light sm', text: 'رمز جدید', onclick: async function () {
          var np = genPassword(); if (!(await S.confirmDlg('رمز جدید', 'رمز جدید برای «' + esc(s.full_name || '') + '» ساخته شود؟ رمز قبلی از کار می‌افتد.', 'بساز'))) return;
          try { await manageStudent({action: 'reset_password', id: s.id, password: np}); rememberPw([{id: s.id, username: s.username, password: np}]); credentialDlg('رمز جدید دانش‌آموز', [{name: s.full_name, username: s.username, password: np}]); } catch (e) { if (!(e && e.requested)) toast(errMsg(e), 'err'); }
        }}));
        acts.appendChild(el('button', {class: 'btn light sm', text: s.is_active !== false ? 'غیرفعال کردن' : 'فعال کردن', onclick: async function () { try { chk(await S.rpcObj('set_student_active', {p_student: s.id, p_active: s.is_active === false})); ctx.refresh(); } catch (e) { if (!(e && e.requested)) toast(errMsg(e), 'err'); } }}));
        if (ctx.classId) acts.appendChild(el('button', {class: 'btn light sm danger-text', text: 'خروج از کلاس', onclick: async function () { if (!(await S.confirmDlg('حذف از کلاس', '«' + esc(s.full_name || '') + '» از این کلاس خارج شود؟ حساب حفظ می‌ماند.', 'خروج', true))) return; try { chk(await S.rpcObj('remove_student_from_class', {p_class: ctx.classId, p_student: s.id})); ctx.refresh(); } catch (e) { if (!(e && e.requested)) toast(errMsg(e), 'err'); } }}));
        if (ctx.classId && s.in_my_list === false) acts.appendChild(el('button', {class: 'btn light sm', text: 'افزودن به فهرست من', onclick: async function () { try { chk(await S.rpcObj('native_teacher_add_class_student_to_list_v43', {p_class: ctx.classId, p_student: s.id})); toast('به فهرست شما افزوده شد.', 'ok'); ctx.refresh(); } catch (e) { if (!(e && e.requested)) toast(errMsg(e), 'err'); } }}));
        if (canManage) acts.appendChild(el('button', {class: 'btn light sm danger-text', text: 'حذف حساب', onclick: async function () { if (!(await S.confirmDlg('حذف حساب دانش‌آموز', 'حساب «' + esc(s.full_name || '') + '» و پاسخ‌هایش برای همیشه حذف می‌شود.', 'حذف کامل', true))) return; try { await manageStudent({action: 'delete', id: s.id}); toast('حذف شد.', 'ok'); ctx.refresh(); } catch (e) { if (!(e && e.requested)) toast(errMsg(e), 'err'); } }}));
        var shareBtn = el('button', {class: 'chip ' + (s.shared_with_manager ? 'ok' : 'off'), text: s.shared_with_manager ? 'بله' : 'خیر', title: 'تغییر اشتراک با مدیر', onclick: async function () { try { var r = chk(await S.rpcObj('native_teacher_share_student_v136', {p_student: s.id, p_share: !s.shared_with_manager})); var eff = r.shared != null ? String(r.shared) === 'true' : !s.shared_with_manager; toast(eff ? 'با مدیر به اشتراک گذاشته شد.' : 'اشتراک برداشته شد.', 'ok'); if (r.message) toast(String(r.message), 'info'); ctx.refresh(); } catch (e) { if (!(e && e.requested)) toast(errMsg(e), 'err'); } }});
        return el('tr', {}, [el('td', {html: '<b>' + esc(s.full_name || ((s.first_name || '') + ' ' + (s.last_name || ''))) + '</b>' + (s.father_name ? '<div class="muted" style="font-size:11px">فرزند ' + esc(s.father_name) + '</div>' : '')}), el('td', {}, [el('span', {class: 'code', text: s.username || '—'})]),
          el('td', {text: s.gender === 'male' ? 'پسر' : (s.gender === 'female' ? 'دختر' : '—')}), el('td', {text: S.gradeLabel(s.grade)}), el('td', {text: s.field_of_study || '—'}), el('td', {class: 'muted', text: s.class_names || '—'}),
          el('td', {}, [el('span', {class: 'chip ' + (s.is_active !== false ? 'ok' : 'off'), text: s.is_active !== false ? 'فعال' : 'غیرفعال'})]), el('td', {}, [shareBtn]), el('td', {}, [acts])]);
      }))
    ]);
  }

  /* ---------------- صفحهٔ دانش‌آموزان ---------------- */
  async function studentsPage(c) {
    S.loading(c);
    try {
      var r = await Promise.all([S.rpc('my_students', {}), S.rpc('native_my_classes_v28', {}), S.rpcObj('native_teacher_schools_v61', {}).catch(function () { return {}; }), S.rpcObj('native_student_filter_meta_v61', {}).catch(function () { return {}; })]);
      var list = r[0] || [], classes = r[1] || [], schools = (r[2] && r[2].items) || [], meta = {};
      ((r[3] && r[3].items) || []).forEach(function (m) { if (m && m.id) meta[m.id] = {schools: m.schools || [], teacherId: m.teacher_id || ''}; });
      var stFilter = studentsPage.__filter || {};
      c.innerHTML = '';
      var q = el('input', {type: 'search', placeholder: 'جست‌وجوی نام، نام کاربری، پایه یا کلاس…', style: 'min-width:260px'});
      var box = el('div', {class: 'card'}); var cnt = el('span', {class: 'muted'});
      function refresh() { studentsPage(c); }
      function draw() {
        var s = q.value.trim().toLowerCase(); studentsPage.__filter = stFilter;
        var M = window.SiteMobile, base = (M && M.applyStudentFilter) ? M.applyStudentFilter(list, stFilter, classes, meta) : list;
        var f = base.filter(function (x) { return (!s || [x.full_name, x.username, x.class_names, x.grade].join(' ').toLowerCase().indexOf(s) >= 0); });
        cnt.textContent = fa(f.length) + ' از ' + fa(list.length) + ' دانش‌آموز';
        box.innerHTML = ''; box.appendChild(studentTable(f, classes, {refresh: refresh}));
      }
      q.addEventListener('input', draw);
      /* V224 — «افزودن گروهی» حذف شد (پنجرهٔ دانش‌آموز جدید چندکارتی است)؛ فیلتر مثل اپ (StudentFilterDialog) به‌جای سه select */
      var filterBtn = el('button', {class: 'btn light', text: '⚲ فیلتر', title: 'فیلتر دانش‌آموزان', onclick: function () { var M = window.SiteMobile; if (!M || !M.studentFilterDialog) return; M.studentFilterDialog(stFilter, classes, schools, meta, function (f) { stFilter = f; filterBtn.classList.toggle('filter-on', M.filterActive(f)); draw(); }); }});
      /* V225.1 — جست‌وجو هم‌ردیف دکمه‌ها (راست: جست‌وجو، چپ: شمارنده/فیلتر/دانش‌آموز جدید) */
      q.style.minWidth = '0'; q.style.flex = '1 1 260px'; q.style.maxWidth = '420px';
      c.appendChild(el('div', {class: 'row st-toolbar', style: 'margin-bottom:12px;gap:8px;flex-wrap:wrap'}, [q, el('span', {class: 'grow'}), cnt, filterBtn, el('button', {class: 'btn', text: '➕ دانش‌آموز جدید', onclick: function () { studentForm(null, classes, null, refresh); }})]));
      c.appendChild(box); draw();
    } catch (e) { S.showErr(c, e); }
  }

  /* ---------------- فهرست کلاس (roster) ---------------- */
  async function rosterDlg(k) {
    var bg = el('div', {class: 'modal-bg', onclick: function (e) { if (e.target === bg) bg.remove(); }});
    var body = el('div'); S.loading(body);
    bg.appendChild(el('div', {class: 'modal wide'}, [el('button', {class: 'x', text: '✕', onclick: function () { bg.remove(); }}), el('h2', {text: '👥 دانش‌آموزان کلاس ' + k.name}), body]));
    document.body.appendChild(bg);
    async function load() {
      S.loading(body);
      try {
        var r = await Promise.all([S.rpc('class_roster', {p_class: k.id}), S.rpc('native_my_classes_v28', {})]);
        var classes = r[1] || [];
        body.innerHTML = '';
        if (window.SiteMobile && window.SiteMobile.active()) {
          /* V163 — سایت گوشی مثل ClassRosterContent اپ: فقط یک دکمهٔ + وسط؛ لمس → دو کارت «افزودن موجود» / «افزودن جدید» (بدون گروهی) */
          var addOpen = false, addWrap = el('div', {class: 'm-roster-add'});
          function drawAdd() {
            addWrap.innerHTML = '';
            addWrap.appendChild(el('button', {class: 'btn m-btn m-roster-plus', text: addOpen ? '×' : '+', 'aria-label': addOpen ? 'بستن افزودن' : 'افزودن دانش‌آموز', onclick: function () { addOpen = !addOpen; drawAdd(); }}));
            if (addOpen) addWrap.appendChild(el('div', {class: 'm-roster-opts'}, [
              el('button', {class: 'm-roster-opt neo', text: 'افزودن موجود', onclick: function () { addOpen = false; drawAdd(); addExistingDlg(k, load); }}),
              el('button', {class: 'm-roster-opt neo', text: 'افزودن جدید', onclick: function () { addOpen = false; drawAdd(); studentForm(null, classes, k.id, load); }})
            ]));
          }
          drawAdd();
          body.appendChild(el('div', {class: 'row', style: 'margin-bottom:6px'}, [el('span', {class: 'muted', text: fa((r[0] || []).length) + ' نفر'})]));
          body.appendChild(addWrap);
        } else body.appendChild(el('div', {class: 'row', style: 'margin-bottom:10px'}, [el('span', {class: 'muted', text: fa((r[0] || []).length) + ' نفر'}), el('span', {class: 'grow'}), el('button', {class: 'btn light sm', text: '📋 افزودن موجود', onclick: function () { addExistingDlg(k, load); }}), el('button', {class: 'btn sm', text: '➕ دانش‌آموز جدید', onclick: function () { studentForm(null, classes, k.id, load); }})]));
        body.appendChild(studentTable(r[0] || [], classes, {classId: k.id, refresh: load}));
      } catch (e) { S.showErr(body, e); }
    }
    load();
  }
  /* دکمهٔ اشتراک کلاس با مدیر (در جدول کلاس‌ها) */
  function classShareChip(k, refresh) {
    return el('button', {class: 'chip ' + (k.shared_with_manager ? 'ok' : 'off'), text: k.shared_with_manager ? 'بله' : 'خیر', title: 'تغییر اشتراک با مدیر', onclick: async function () {
      try { var r = chk(await S.rpcObj('native_teacher_share_class_v137', {p_class: k.id, p_share: !k.shared_with_manager})); var eff = r.shared != null ? String(r.shared) === 'true' : !k.shared_with_manager; toast(eff ? 'کلاس با مدیر به اشتراک گذاشته شد.' : 'اشتراک برداشته شد.', 'ok'); if (r.message) toast(String(r.message), 'info'); refresh(); } catch (e) { if (!(e && e.requested)) toast(errMsg(e), 'err'); }
    }});
  }

  /* ---------------- پیوستن به مدرسه (پروفایل معلم) ---------------- */
  function joinSchoolCard(refresh) {
    var card = el('div', {class: 'card'}, [el('h3', {text: '🏫 مدرسه‌های من'})]);
    var list = el('div'); card.appendChild(list);
    S.rpcObj('native_teacher_schools_v61', {}).then(function (r) { var items = r.items || []; list.innerHTML = ''; if (!items.length) list.appendChild(el('p', {class: 'muted', text: 'هنوز عضو مدرسه‌ای نیستید.'})); else items.forEach(function (s) { list.appendChild(el('div', {class: 'chip brand', style: 'margin:2px', text: s.name + (s.city ? ' — ' + s.city : '')})); }); }).catch(function () {});
    var code = inp({style: 'direction:ltr;text-transform:uppercase;max-width:180px', maxlength: '6', placeholder: 'ABC123'}); var msg = el('div'); var prev = el('div');
    var bp = el('button', {class: 'btn light', text: 'بررسی کد'});
    var bj = el('button', {class: 'btn', text: 'تأیید و پیوستن', style: 'display:none'});
    bp.addEventListener('click', async function () {
      msg.innerHTML = ''; prev.innerHTML = ''; bj.style.display = 'none';
      var cd = code.value.trim().toUpperCase();
      if (!/^[A-Z0-9]{6}$/.test(cd)) return msg.appendChild(el('div', {class: 'alert error', text: 'کد دعوت باید ۶ حرف یا عدد باشد.'}));
      try { bp.disabled = true; var r = chk(await S.rpcObj('native_school_invite_preview_v39', {p_code: cd})); prev.appendChild(el('div', {class: 'alert info', text: 'مدرسه: ' + (r.school_name || '—') + (r.province || r.city ? ' (' + [r.province, r.city].filter(Boolean).join('، ') + ')' : '')})); bj.style.display = ''; }
      catch (e) { msg.appendChild(el('div', {class: 'alert error', text: errMsg(e)})); }
      bp.disabled = false;
    });
    bj.addEventListener('click', async function () {
      try { bj.disabled = true; var r = chk(await S.rpcObj('native_join_school_v39', {p_code: code.value.trim().toUpperCase()})); toast('به مدرسهٔ «' + (r.school_name || '') + '» پیوستید.', 'ok'); if (refresh) refresh(); }
      catch (e) { msg.innerHTML = ''; msg.appendChild(el('div', {class: 'alert error', text: errMsg(e)})); bj.disabled = false; }
    });
    card.appendChild(el('p', {class: 'muted', style: 'font-size:13px;margin-top:8px', text: 'کد دعوت ۶ کاراکتری مدیر/معاون را وارد کنید.'}));
    card.appendChild(el('div', {class: 'row', style: 'flex-wrap:wrap'}, [code, bp, bj])); card.appendChild(prev); card.appendChild(msg);
    return card;
  }

  /* ---------------- درخواست‌های مدیر (داشبورد معلم) ---------------- */
  async function managerRequestsCard(alwaysShow) {
    var card = el('div', {class: 'card'}, [el('h3', {text: '📩 درخواست‌های مدیر'})]);
    var body = el('div'); card.appendChild(body);
    var STATUS = {pending: 'در انتظار', approved: 'تأیید شد', rejected: 'رد شد', expired: 'منقضی', applied: 'انجام شد', executed: 'انجام شد'}; /* V260.8.1 */
    async function load() {
      S.loading(body);
      try {
        var r = chk(await S.rpcObj('native_teacher_manager_requests_v41', {}));
        var items = r.items || [];
        body.innerHTML = '';
        if (!items.length) { body.appendChild(el('p', {class: 'muted', text: 'درخواست در انتظار تأیید ندارید.'})); if (!alwaysShow) card.style.display = 'none'; return; }
        card.style.display = '';
        items.forEach(function (it) {
          var pending = it.status === 'pending' || !it.status;
          /* V260.8 — نام کلاس/دانش‌آموز و خلاصهٔ تغییر درخواستی نشان داده می‌شود */
          var pl = it.payload || {}, what = it.action === 'delete' ? 'حذف' : (pl.kind === 'reset_password' ? 'رمز جدید' : 'ویرایش');
          var detail = it.action === 'edit' && it.target_type === 'class' && (pl.name || pl.grade || pl.field) ? 'تغییر به: ' + [pl.name ? 'نام «' + pl.name + '»' : '', pl.grade ? 'پایه ' + pl.grade : '', pl.field ? 'رشته ' + pl.field : ''].filter(Boolean).join('، ') : (pl.kind === 'profile_update' ? 'تغییر به: ' + [pl.first_name, pl.last_name].filter(Boolean).join(' ') + (pl.username ? ' (' + pl.username + ')' : '') : '');
          body.appendChild(el('div', {class: 'g-q'}, [el('div', {class: 'row'}, [el('b', {class: 'grow', text: (it.target_type === 'class' ? 'کلاس' : 'حساب دانش‌آموز') + (it.target_name ? ' «' + it.target_name + '»' : '') + ' · ' + what + (it.manager_name ? ' · از طرف ' + it.manager_name : '')}), el('span', {class: 'chip ' + (pending ? 'warn' : 'off'), text: STATUS[it.status] || it.status || 'در انتظار'})]),
            detail ? el('div', {class: 'muted', style: 'font-size:12px', text: detail}) : null,
            it.expires_at ? el('div', {class: 'muted', style: 'font-size:12px', text: 'مهلت: ' + S.fmtDate(it.expires_at)}) : null,
            pending ? el('div', {class: 'row', style: 'margin-top:6px'}, [el('button', {class: 'btn sm', text: 'تأیید', onclick: function () { decide(it.id, true); }}), el('button', {class: 'btn light sm', text: 'رد', onclick: function () { decide(it.id, false); }})]) : null]));
        });
      } catch (e) { body.innerHTML = ''; body.appendChild(el('p', {class: 'muted', style: 'font-size:12px', text: 'درخواست‌های مدیر در دسترس نیست.'})); if (!alwaysShow) card.style.display = 'none'; }
    }
    async function decide(id, ok) { try { chk(await S.rpcObj('native_teacher_decide_manager_request_v41', {p_request: id, p_approve: ok})); toast(ok ? 'تأیید شد.' : 'رد شد.', 'ok'); load(); } catch (e) { if (!(e && e.requested)) toast(errMsg(e), 'err'); } }
    load();
    return card;
  }

  /* ---------------- بانک سؤال (صفحهٔ مستقل) ---------------- */
  /* V259/V260 — پنجرهٔ محتوای کامل سؤال بانک (چشم)؛ در صفحهٔ بانک و پنجرهٔ بانکِ سازنده مشترک */
  var TYPE_BK = {multiple: 'چندگزینه‌ای', truefalse: 'صحیح/غلط', fill: 'جای‌خالی', numeric: 'عددی', matching: 'جورکردنی', essay: 'تشریحی', long: 'تشریحی'};
  function bankQuestionModal(it) {
    var qq = (it && it.question) || {}, TYPE = TYPE_BK;
    var bg = el('div', {class: 'modal-bg', onclick: function (e) { if (e.target === bg) bg.remove(); }});
    var txt = el('div', {class: 'bk-full-text math-rich', text: String(qq.text || 'بدون متن').replace(/\$/g, '')});
    if (window.SiteStudent && window.SiteStudent.mathCss) window.SiteStudent.mathCss();
    function rich(node, raw, prefix) { if (raw && window.SiteStudent && window.SiteStudent.richHtml) window.SiteStudent.richHtml(String(raw)).then(function (h) { node.innerHTML = (prefix || '') + h; if (window.SiteStudent.fitMath) window.SiteStudent.fitMath(node); }).catch(function () {}); return node; }
    rich(txt, qq.text);
    var L = ['الف', 'ب', 'ج', 'د', 'هـ', 'و', 'ز', 'ح'], body = [txt];
    var ty = S.qType(qq.type);
    if (ty === 'multiple' && Array.isArray(qq.options)) body.push(el('div', {class: 'bk-full-opts'}, qq.options.map(function (o, k) { var ok = Number(qq.correctOption) === k; return rich(el('div', {class: 'math-rich' + (ok ? ' ok' : ''), text: String(o || '—').replace(/\$/g, '')}), o, '<b>' + (ok ? '✓ ' : '') + (L[k] || String(k + 1)) + ')</b> '); })));
    else if (ty === 'matching') { var ml = qq.matchingLeft || qq.leftItems || [], mr = qq.matchingRight || qq.rightItems || []; body.push(el('div', {class: 'bk-full-opts'}, ml.map(function (l, k) { var row = el('div', {class: 'row'}); row.appendChild(rich(el('span', {class: 'grow math-rich', text: String(l || '—').replace(/\$/g, '')}), l)); row.appendChild(el('span', {text: '↔'})); row.appendChild(rich(el('span', {class: 'grow math-rich', text: String(mr[k] || '—').replace(/\$/g, '')}), mr[k])); return row; }))); }
    else if (ty === 'truefalse') body.push(el('p', {class: 'muted', text: 'پاسخ: ' + (String(qq.expectedText) === 'true' ? 'صحیح' : String(qq.expectedText) === 'false' ? 'غلط' : '—')}));
    else if (ty === 'fill' && qq.expectedText) body.push(el('p', {class: 'muted', text: 'پاسخ‌های قابل قبول: ' + qq.expectedText}));
    else if (ty === 'numeric' && qq.expectedNumber != null && qq.expectedNumber !== '') body.push(el('p', {class: 'muted', text: 'پاسخ عددی: ' + fa(qq.expectedNumber)}));
    bg.appendChild(el('div', {class: 'modal bk-full'}, [el('button', {class: 'x', text: '✕', 'aria-label': 'بستن', onclick: function () { bg.remove(); }}), el('h2', {text: (TYPE[ty] || 'سؤال') + ' — بارم ' + fa(S.fmtScore(Number(qq.score) || 1))}), el('div', {class: 'bk-full-body'}, body)]));
    document.body.appendChild(bg);
  }
  /* V431 — کارت «بانک سؤال»: منوی سه‌گزینهٔ منبع، با همان دیالوگ آمادهٔ پروژه (b-bank-source). */
  function bankChooser() {
    var bg = el('div', {class: 'modal-bg'});
    var m = el('div', {class: 'modal b-bank-source', role: 'dialog', 'aria-label': 'انتخاب بانک سؤال'}, [
      el('button', {class: 'x', text: '✕', 'aria-label': 'بستن', onclick: function () { bg.remove(); }}),
      el('h2', {text: 'انتخاب بانک سؤال'}),
      el('p', {class: 'muted', text: 'منبع سؤال‌ها را انتخاب کنید؛ همان لحظه بانک مربوط باز می‌شود.'})
    ]);
    [['🏛 بانک مرجع', function () { if (window.RefBank) window.RefBank.open(); else toast('بانک مرجع بارگذاری نشده است.', 'err'); }],
     ['🏫 بانک مدرسه', function () { schoolBankDialog(null); }],
     ['👤 بانک شخصی', function () { S.go('bank'); }]].forEach(function (choice) {
      m.appendChild(el('button', {class: 'btn light', style: 'display:block;width:100%;margin-top:12px', text: choice[0], onclick: function () { bg.remove(); choice[1](); }}));
    });
    bg.addEventListener('click', function (e) { if (e.target === bg) bg.remove(); });
    bg.appendChild(m); document.body.appendChild(bg);
  }

  /* V230 — بانک مدرسه: سؤال‌های به‌اشتراک‌گذاشتهٔ همکاران همان مدرسه؛ «افزودن به بانک من» کپی می‌کند */
  async function schoolBankDialog(onCopied) {
    var bg = el('div', {class: 'modal-bg'}); var body = el('div'); S.loading(body);
    bg.appendChild(el('div', {class: 'modal wide'}, [el('button', {class: 'x', text: '✕', onclick: function () { bg.remove(); }}), el('h2', {text: '🏫 بانک سؤال مدرسه'}), el('p', {class: 'muted', text: 'سؤال‌هایی که همکاران مدرسهٔ شما به اشتراک گذاشته‌اند. با «افزودن به بانک من» نسخه‌ای در بانک شما ساخته می‌شود.'}), body]));
    document.body.appendChild(bg);
    try {
      var d = chk(await S.rpcObj('native_school_bank_v1', {})), its = d.items || [];
      var sq = el('input', {type: 'search', placeholder: 'جست‌وجو…', style: 'width:100%;margin-bottom:8px'}); var lst2 = el('div', {class: 'b-bank'});
      function draw2() {
        var s = sq.value.trim().toLowerCase(); lst2.innerHTML = '';
        var f = its.filter(function (it) { var qq = it.question || {}; return !s || String(qq.text || '').toLowerCase().indexOf(s) >= 0 || String(it.subject || '').toLowerCase().indexOf(s) >= 0 || String(it.teacher || '').indexOf(s) >= 0; });
        if (!f.length) { lst2.appendChild(S.emptyBox('🏫', its.length ? 'موردی پیدا نشد.' : 'هنوز همکاری سؤالی به اشتراک نگذاشته است. شما هم می‌توانید با آیکن 🔒 کنار سؤال‌هایتان اشتراک را روشن کنید.')); return; }
        f.forEach(function (it) { var qq = it.question || {}; lst2.appendChild(el('div', {class: 'b-bank-item'}, [el('div', {class: 'grow'}, [el('div', {text: String(qq.text || '').replace(/\$/g, '').slice(0, 160)}), el('div', {class: 'muted', style: 'font-size:12px', text: [TYPE_BK[S.qType(qq.type)] || '', it.subject, it.teacher ? 'از ' + it.teacher : ''].filter(Boolean).join(' · ')})]),
          el('div', {class: 'acts'}, [it.already ? el('span', {class: 'muted', style: 'font-size:12px', text: 'در بانک شماست'}) : el('button', {class: 'btn sm', text: '➕ افزودن به بانک من', onclick: async function () { try { chk(await S.rpcObj('native_bank_copy_from_school_v1', {p_id: it.id})); it.already = true; toast('به بانک شما افزوده شد.', 'ok'); draw2(); } catch (e) { if (!(e && e.requested)) toast(errMsg(e), 'err'); } }})])])); });
      }
      sq.addEventListener('input', draw2); body.innerHTML = ''; body.appendChild(sq); body.appendChild(lst2); draw2();
      bg.addEventListener('click', function (ev) { if (ev.target === bg) { bg.remove(); if (its.some(function (x) { return x.already; }) && onCopied) onCopied(); } });
    } catch (e) { body.innerHTML = ''; body.appendChild(el('div', {class: 'alert warn', text: /does not exist|PGRST202/i.test(String(e.message)) ? 'بانک مدرسه هنوز روی سرور فعال نشده است (فایل SQL نسخهٔ V230 باید یک بار اجرا شود).' : errMsg(e)})); }
  }

  async function bankPage(c) {
    S.loading(c);
    var B = window.SiteBuilder;
    try {
      var raw = chk(await S.rpcObj('native_bank_snapshot_v1', {}));
      var items = raw.items || [], cats = raw.categories || [];
      c.innerHTML = '';
      var TYPE = {multiple: 'چندگزینه‌ای', truefalse: 'صحیح/غلط', fill: 'جای‌خالی', numeric: 'عددی', matching: 'جورکردنی', essay: 'تشریحی', long: 'تشریحی'};
      var q = el('input', {type: 'search', placeholder: 'جست‌وجو در متن یا درس…', style: 'min-width:240px'});
      /* V358 — دسته‌ها درخت‌اند: مسیر کامل نشان داده می‌شود و انتخاب
       * یک فصل، همهٔ مبحث‌های زیرش را هم می‌گیرد. */
      var BP = window.BankPicker;
      var cs = el('select'); cs.appendChild(el('option', {value: '', text: 'همهٔ دسته‌ها'}));
      cats.slice().sort(function (a, b) { return String(BP.categoryPath(cats, a.id)).localeCompare(String(BP.categoryPath(cats, b.id)), 'fa'); }).forEach(function (k) {
        var d = BP.depthOf(cats, k.id);
        cs.appendChild(el('option', {value: String(k.id), text: (d > 1 ? '‏' + '— '.repeat(d - 1) : '') + k.name + ' (' + fa(k.count || 0) + ')'}));
      });
      var ds = el('select', {title: 'پالایش بر پایهٔ سطح دشواری'});
      ds.appendChild(el('option', {value: '', text: 'همهٔ سطح‌ها'}));
      BP.DIFFICULTY_LABELS.forEach(function (lb, i) { ds.appendChild(el('option', {value: String(i), text: lb})); });
      var cnt = el('span', {class: 'muted'}); var lst = el('div', {class: 'bank-grid'}); /* V257 — کارت‌ها */
      function refresh() { bankPage(c); }
      function schoolBank() { return schoolBankDialog(refresh); }
      function draw() {
        /* V358 — همان منطق سایت و اپ؛ زیردرخت و دشواری هم لحاظ می‌شود */
        var f = BP.filterItems(items, cats, {text: q.value, categoryId: cs.value || null, difficulty: ds.value === '' ? null : Number(ds.value)});
        cnt.textContent = fa(f.length) + ' از ' + fa(items.length) + ' سؤال';
        lst.innerHTML = '';
        if (!f.length) { lst.appendChild(S.emptyBox('🏦', 'سؤالی در بانک نیست. با دکمهٔ «➕ سؤال جدید در بانک» یا آیکون «افزودن به بانک سؤال» در سازندهٔ آزمون اضافه کنید.')); return; }
        f.forEach(function (it) {
          var qq = it.question || {};
          /* V259 — کارت فشرده: نوع/بارم + آیکن چشم؛ عنوان آزمون و درس؛ دسته‌ها؛ اقدام‌ها. محتوای سؤال با چشم در پنجره نمایش داده می‌شود (مثل اپ) */
          function showQuestion() { bankQuestionModal(it); }
          lst.appendChild(el('div', {class: 'bank-card compact'}, [
            el('div', {class: 'bk-head'}, [el('span', {class: 'chip type', text: TYPE[S.qType(qq.type)] || 'سؤال'}), el('span', {class: 'chip', text: 'بارم ' + fa(S.fmtScore(Number(qq.score) || 1))}), el('button', {class: 'icon-btn bk-eye', title: 'نمایش محتوای سؤال', 'aria-label': 'نمایش محتوای سؤال', html: '👁', onclick: showQuestion})]),
            el('div', {class: 'bk-meta'}, [el('div', {}, [el('small', {text: 'عنوان آزمون'}), el('div', {class: 'v', text: qq.examTitle || '—'})]), el('div', {}, [el('small', {text: 'درس'}), el('div', {class: 'v', text: it.subject || 'بدون درس'})])]),
            (it.cat_names || []).length ? el('div', {class: 'bk-cats'}, (it.cat_names || []).slice(0, 4).map(function (n) { return el('span', {class: 'chip', text: n}); })) : null,
            el('div', {class: 'bk-foot'}, [el('div', {class: 'acts'}, [
              /* V230 — اشتراک با همکاران مدرسه (فقط خواندن/کپی) */
              el('button', {class: 'icon-btn' + (it.shared ? ' on' : ''), title: it.shared ? 'اشتراک با مدرسه فعال است — لغو اشتراک' : 'اشتراک با همکاران مدرسه', html: it.shared ? '🏫' : '🔒', onclick: async function () { try { chk(await S.rpcObj('native_bank_set_shared_v1', {p_id: it.id, p_shared: !it.shared})); it.shared = !it.shared; toast(it.shared ? 'با همکاران مدرسه به اشتراک گذاشته شد.' : 'اشتراک لغو شد.', 'ok'); draw(); } catch (e) { toast(/does not exist|PGRST202/i.test(String(e.message)) ? 'اشتراک بانک هنوز روی سرور فعال نشده است (SQL نسخهٔ V230).' : errMsg(e), 'err'); } }}),
              el('button', {class: 'icon-btn', title: 'دسته‌ها', html: '🏷', onclick: function () { catPick(it); }}),
              el('button', {class: 'icon-btn', title: 'ویرایش در سازنده', html: '✎', onclick: function () { if (!B) return toast('سازندهٔ آزمون در دسترس نیست.', 'err'); S.go('builder', {bankEdit: {id: it.id, subject: it.subject || '', cats: it.cat_ids || [], question: qq}}); }}),
              el('button', {class: 'icon-btn danger', title: 'حذف', html: '🗑', onclick: async function () { if (!(await S.confirmDlg('حذف سؤال', 'این سؤال از بانک حذف شود؟', 'حذف', true))) return; try { chk(await S.rpcObj('native_bank_delete_question_v1', {p_id: it.id})); toast('حذف شد.', 'ok'); refresh(); } catch (e) { if (!(e && e.requested)) toast(errMsg(e), 'err'); } }})]), el('span', {class: 'bk-date', text: it.created_at ? S.fmtDate(it.created_at) : ''}),
              BP.itemDifficulty(it) ? el('span', {class: 'chip', text: BP.DIFFICULTY_LABELS[BP.itemDifficulty(it)]}) : null,
              BP.itemTopic(it) ? el('span', {class: 'chip', text: BP.itemTopic(it)}) : null].filter(Boolean))
          ]));
        });
      }
      function catPick(it) {
        var bg = el('div', {class: 'modal-bg'}); var checks = cats.map(function (k) { var c = el('input', {type: 'checkbox'}); c.checked = (it.cat_ids || []).indexOf(k.id) >= 0; return {k: k, c: c}; });
        bg.appendChild(el('div', {class: 'modal'}, [el('button', {class: 'x', text: '✕', onclick: function () { bg.remove(); }}), el('h2', {text: 'دسته‌های سؤال'}), checks.length ? el('div', {class: 'g-list', style: 'max-height:50vh'}, checks.map(function (x) { return el('label', {class: 'g-item'}, [x.c, el('span', {text: x.k.name})]); })) : el('p', {class: 'muted', text: 'دسته‌ای ندارید.'}),
          el('div', {class: 'row', style: 'margin-top:8px'}, [el('button', {class: 'btn', text: 'ذخیره', onclick: async function () { try { chk(await S.rpcObj('native_bank_set_categories_v1', {p_id: it.id, p_cats: checks.filter(function (x) { return x.c.checked; }).map(function (x) { return x.k.id; }).sort(function (a, b) { return a - b; })})); bg.remove(); toast('ذخیره شد.', 'ok'); refresh(); } catch (e) { if (!(e && e.requested)) toast(errMsg(e), 'err'); } }}), el('button', {class: 'btn light', text: 'انصراف', onclick: function () { bg.remove(); }})])]));
        document.body.appendChild(bg);
      }
      function manageCats() {
        var bg = el('div', {class: 'modal-bg'}); var body = el('div');
        function drawCats() {
          body.innerHTML = '';
          if (!cats.length) body.appendChild(el('p', {class: 'muted', text: 'هنوز دسته‌ای نساخته‌اید.'}));
          cats.slice().sort(function (a, b) { return String(BP.categoryPath(cats, a.id)).localeCompare(String(BP.categoryPath(cats, b.id)), 'fa'); }).forEach(function (k) { body.appendChild(el('div', {class: 'g-item'}, [el('span', {class: 'grow', text: BP.categoryPath(cats, k.id)}), el('span', {class: 'muted', style: 'font-size:12px', text: fa(k.count || 0) + ' سؤال'}), el('button', {class: 'icon-btn danger', html: '🗑', title: 'حذف دسته', onclick: async function () {
            var delQ = false;
            if ((k.count || 0) > 0) { var r = await S.confirmDlg('حذف دسته', 'دستهٔ «' + esc(k.name) + '» ' + fa(k.count) + ' سؤال دارد. سؤال‌ها هم حذف شوند؟ (با «فقط دسته» سؤال‌ها بدون دسته می‌مانند)', 'حذف با سؤال‌ها', true); if (r) delQ = true; else if (!(await S.confirmDlg('حذف دسته', 'فقط خودِ دسته حذف شود؟', 'فقط دسته'))) return; }
            else if (!(await S.confirmDlg('حذف دسته', 'دستهٔ «' + esc(k.name) + '» حذف شود؟', 'حذف', true))) return;
            try { chk(await S.rpcObj('native_bank_category_delete_v1', {p_id: k.id, p_delete_questions: delQ})); bg.remove(); toast('حذف شد.', 'ok'); refresh(); } catch (e) { if (!(e && e.requested)) toast(errMsg(e), 'err'); }
          }})])); });
        }
        drawCats();
        var nm = inp({placeholder: 'نام دستهٔ جدید'});
        /* V358 — والد اختیاری: درس <- فصل <- مبحث (حداکثر سه سطح) */
        var ps = el('select', {title: 'زیرمجموعهٔ کدام دسته باشد؟'});
        ps.appendChild(el('option', {value: '', text: 'سطح اول (درس)'}));
        cats.filter(function (k) { return BP.depthOf(cats, k.id) < BP.MAX_DEPTH; })
          .sort(function (a, b) { return String(BP.categoryPath(cats, a.id)).localeCompare(String(BP.categoryPath(cats, b.id)), 'fa'); })
          .forEach(function (k) { ps.appendChild(el('option', {value: String(k.id), text: 'زیرِ ' + BP.categoryPath(cats, k.id)})); });
        bg.appendChild(el('div', {class: 'modal'}, [el('button', {class: 'x', text: '✕', onclick: function () { bg.remove(); }}), el('h2', {text: '🏷 دسته‌های بانک'}),
          el('p', {class: 'muted', text: 'سه سطح: درس، فصل، مبحث. حذف یک دسته، زیردسته‌هایش را هم برمی‌دارد ولی سؤال‌ها را حذف نمی‌کند مگر خودتان بخواهید.'}), body,
          el('div', {class: 'row', style: 'margin-top:10px;flex-wrap:wrap'}, [nm, ps, el('button', {class: 'btn sm', text: 'افزودن', onclick: async function () { if (!nm.value.trim()) return; try { chk(await S.rpcObj('native_bank_category_add_v358', {p_name: nm.value.trim(), p_parent: ps.value ? Number(ps.value) : null})); bg.remove(); toast('دسته افزوده شد.', 'ok'); refresh(); } catch (e) { if (!(e && e.requested)) toast(errMsg(e), 'err'); } }})])]));
        document.body.appendChild(bg);
      }
      var filterBtn = el('button', {class: 'btn light', text: 'فیلترها', title: 'سطح دشواری، دسته‌ها و پاک‌کردن فیلترها', onclick: openFilters});
      function syncFilterBtn() {
        var n = (cs.value ? 1 : 0) + (ds.value === '' ? 0 : 1);
        filterBtn.textContent = n ? 'فیلترها (' + fa(n) + ')' : 'فیلترها';
        filterBtn.classList.toggle('on', n > 0);
      }
      /* V431 — «سایر موارد» بانک شخصی: دسته‌ها و سطح دشواری در یک پنجرهٔ پاپ‌آپ فیلترشو. */
      function openFilters() {
        var fbg = el('div', {class: 'modal-bg'});
        var fm = el('div', {class: 'modal', role: 'dialog', 'aria-label': 'فیلتر بانک شخصی'});
        var body = el('div', {class: 'g-list'});
        body.appendChild(el('div', {class: 'g-item'}, [el('span', {class: 'grow', text: 'دسته'}), cs]));
        body.appendChild(el('div', {class: 'g-item'}, [el('span', {class: 'grow', text: 'سطح دشواری'}), ds]));
        var clear = el('button', {class: 'btn light sm', text: 'پاک‌کردن فیلترها', onclick: function () { cs.value = ''; ds.value = ''; draw(); syncFilterBtn(); }});
        fm.appendChild(el('button', {class: 'x', text: '✕', 'aria-label': 'بستن', onclick: function () { fbg.remove(); }}));
        fm.appendChild(el('h2', {text: 'فیلتر بانک شخصی'}));
        fm.appendChild(el('p', {class: 'muted', text: 'سطح دشواری و دسته‌های سؤال‌ها را اینجا پالایش کنید؛ شمارندهٔ بالای صفحه فوری به‌روز می‌شود.'}));
        fm.appendChild(body);
        fm.appendChild(el('div', {class: 'row', style: 'margin-top:10px;gap:8px'}, [clear, el('span', {class: 'grow'}), el('button', {class: 'btn', text: 'بستن', onclick: function () { fbg.remove(); }})]));
        fbg.addEventListener('click', function (e) { if (e.target === fbg) fbg.remove(); });
        fbg.appendChild(fm); document.body.appendChild(fbg);
      }
      q.addEventListener('input', draw);
      cs.addEventListener('change', function () { draw(); syncFilterBtn(); });
      ds.addEventListener('change', function () { draw(); syncFilterBtn(); });
      c.appendChild(el('div', {class: 'row', style: 'margin-bottom:12px;flex-wrap:wrap'}, [q, filterBtn, el('span', {class: 'grow'}), cnt, el('button', {class: 'btn light', text: '🏫 بانک مدرسه', onclick: schoolBank}), el('button', {class: 'btn light', text: '🏷 دسته‌ها', onclick: manageCats}), el('button', {class: 'btn', text: '➕ سؤال جدید در بانک', onclick: function () { S.go('builder', {bankEdit: {id: null, subject: '', cats: [], question: null}}); }})]));
      c.appendChild(lst); draw(); syncFilterBtn();
    } catch (e) { S.showErr(c, e); }
  }

  window.SiteSchool = {bankQuestionModal: bankQuestionModal, studentsPage: studentsPage, studentForm: studentForm, bulkForm: bulkForm, credentialDlg: credentialDlg, manageStudent: manageStudent, /* V203 — برای پنل مدیر دسکتاپ */ rosterDlg: rosterDlg, classShareChip: classShareChip, joinSchoolCard: joinSchoolCard, managerRequestsCard: managerRequestsCard, bankPage: bankPage, classPickDlg: classPickDlg};
  /* V431 — منوی سه‌گزینه‌ای منبع بانک برای کارت «بانک سؤال» */
  window.SiteSchool.bankChooser = bankChooser;
})();
