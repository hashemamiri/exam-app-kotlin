/* V360.5 — بانک سؤال مرجع، فقط‌خواندنی از روی فضای ابری.
 *
 * قید کاربر: هیچ سؤال یا تصویری وارد باندل سایت یا APK نشود.
 *
 * تصمیم تازهٔ کاربر: پنجرهٔ فیلتر **همه کشویی** است و همه پیش‌فرض «همه».
 * نیازی به پیمودن گامها نیست؛ کاربر میتواند فقط پایه را بگزیند و فیلتر
 * را ببندد تا سؤال ها را ببیند. تا پیش از انتخاب پایه، درس فقط «همه»
 * دارد؛ فصل تا انتخاب درس فقط «همه»؛ ولی نوع سؤال و دشواری همیشه
 * همهٔ گزینه ها را دارند. رشته فقط برای پایهٔ ۱۰ تا ۱۲ دیده می شود.
 * پایهٔ «همه» یعنی فقط شاردهایی که واقعاً بارگذاری شده اند.
 * پاسخ و تصویر پاسخ با تیک کاربر و فقط در «بخش پاسخ» کپی میشوند.
 */
(function (root) {
  'use strict';
  var S = root.ExamSite;
  if (!S) return;
  var el = S.el, fa = S.fa, esc = S.esc, toast = S.toast;
  var BASE = String(root.__REF_BANK_BASE__ || 'https://azmoon-media.s3.ir-thr-at1.arvanstorage.ir/reference-bank').replace(/\/+$/, '');
  var BP = root.BankPicker;
  var DIFF = (BP && BP.DIFFICULTY_LABELS) || ['تعییننشده', 'ساده', 'متوسط', 'دشوار', 'خیلی دشوار'];
  /* V376 — «علوم و معارف اسلامی» در دادهٔ پایهٔ دهم هست ولی در این فهرست نبود؛
     کاربر رشته را انتخاب می‌کرد و صفر سطر می‌دید. تطبیق هم با نام کامل و هم
     با نام کوتاه («معارف») انجام می‌شود. */
  var TRACKS = ['', 'عمومی', 'ریاضی فیزیک', 'علوم تجربی', 'انسانی', 'علوم و معارف اسلامی', 'هنرستان', 'معارف'];
  var TRACK_ALIASES = {
    'معارف': 'علوم و معارف اسلامی',
    'علوم و معارف': 'علوم و معارف اسلامی',
    'ادبیات و علوم انسانی': 'انسانی',
    'علوم انسانی': 'انسانی',
    'تجربی': 'علوم تجربی'
  };
  function trackKey(v) {
    v = String(v == null ? '' : v).replace(/‌/g, '').trim();
    return TRACK_ALIASES[v] || v;
  }
  function sameTrack(rowTrack, wanted) {
    if (!wanted) return true;
    return trackKey(rowTrack) === trackKey(wanted);
  }
  /* Physics G10 only: no duplicate catalog rows, legacy rows unchanged. */
  function rowTracks(row) {
    var wanted = ['ریاضی فیزیک', 'علوم تجربی'];
    var eligible = Array.isArray(row.eligible_tracks) ? row.eligible_tracks.map(trackKey) : [];
    if (row.grade === 10 && String(row.subject || '').trim() === 'فیزیک (1)' &&
        row.shared_bank === 'physics-g10-28c2bddb7c62d676' && !String(row.track || '').trim() &&
        eligible.length === 2 && wanted.every(function (t) { return eligible.indexOf(t) >= 0; })) {
      return eligible;
    }
    /* V387 — ریاضی (1) دهم بین ریاضی-فیزیک و تجربی مشترک است؛ فقط با نشان
       آزادسازی دقیق و عضویت دو رشتهٔ تأییدشده. ردیفهای بدون نشان رفتار قبلی را دارند. */
    var math1Wanted = ['ریاضی فیزیک', 'علوم تجربی'];
    if (row.grade === 10 && String(row.subject || '').trim() === 'ریاضی (1)' &&
        row.shared_bank === 'math1-g10-6d8216b2f527b521' && !String(row.track || '').trim() &&
        eligible.length === 2 && math1Wanted.every(function (t) { return eligible.indexOf(t) >= 0; })) {
      return eligible;
    }
    /* V388 — شیمی (1) دهم بین ریاضی-فیزیک و تجربی مشترک است؛ فقط با نشان
       آزادسازی دقیق و عضویت دو رشتهٔ تأییدشده. ردیفهای بدون نشان رفتار قبلی را دارند. */
    var chem1Wanted = ['ریاضی فیزیک', 'علوم تجربی'];
    if (row.grade === 10 && String(row.subject || '').trim() === 'شیمی (1)' &&
        row.shared_bank === 'chem1-g10-bf6df238de00adf7' && !String(row.track || '').trim() &&
        eligible.length === 2 && chem1Wanted.every(function (t) { return eligible.indexOf(t) >= 0; })) {
      return eligible;
    }
    // V406: exact Arabic G10 science/math bank; no humanities/Islamic-studies broadening.
    var arabicWanted = ['ریاضی فیزیک', 'علوم تجربی'];
    if (row.grade === 10 && String(row.subject || '').trim() === 'عربی، زبان قرآن (۱)' &&
        row.shared_bank === 'arabic-g10-e229a2fe0c5e2fb2' && !String(row.track || '').trim() &&
        eligible.length === 2 && arabicWanted.every(function (t) { return eligible.indexOf(t) >= 0; })) {
      return eligible;
    }
    // Approved G10 four-track banks (languages + geography V402 + negareh V403); no legacy broadening.
    var languageBanks = {
      'فارسی (1)': 'persian-g10-6aa123f7d2a886de',
      'انگلیسی (1)': 'english-g10-6aa123f7d2a886de',
      'جغرافیای ایران': 'geography-g10-5ef2981d5ec6c254',
      'نگارش (١)': 'writing-g10-0ea587836fba1934'
    };
    var languageTracks = ['ریاضی فیزیک', 'علوم تجربی', 'انسانی', 'علوم و معارف اسلامی'];
    var languageBank = languageBanks[String(row.subject || '').trim()];
    if (row.grade === 10 && languageBank && row.shared_bank === languageBank &&
        !String(row.track || '').trim() && eligible.length === 4 &&
        languageTracks.every(function (t) { return eligible.indexOf(t) >= 0; })) {
      return eligible;
    }
    // V415: only exact grade11 environment bank with all four memberships.
    var environmentTracks = ['ریاضی فیزیک', 'علوم تجربی', 'انسانی', 'علوم و معارف اسلامی'];
    if (row.grade === 11 && String(row.subject || '').trim() === 'انسان و محیط زیست' &&
        row.shared_bank === 'environment-g11-1516495c4f1dec2a' && !String(row.track || '').trim() &&
        eligible.length === 4 && environmentTracks.every(function (t) { return eligible.indexOf(t) >= 0; })) {
      return eligible;
    }
    // V415: only exact grade11 geology bank with science/math memberships.
    var geologyTracks = ['ریاضی فیزیک', 'علوم تجربی'];
    if (row.grade === 11 && String(row.subject || '').trim() === 'زمین‌شناسی' &&
        row.shared_bank === 'geology-g11-a17fbf9cb9d59f82' && !String(row.track || '').trim() &&
        eligible.length === 2 && geologyTracks.every(function (t) { return eligible.indexOf(t) >= 0; })) {
      return eligible;
    }
    // V417: exact four-track grade11 English bank; no widening other rows.
    var englishTracks = ['ریاضی فیزیک', 'علوم تجربی', 'انسانی', 'علوم و معارف اسلامی'];
    if (row.grade === 11 && String(row.subject || '').trim() === 'زبان انگلیسی' &&
        row.shared_bank === 'english-g11-df200f4ec1dfc45d' && !String(row.track || '').trim() &&
        eligible.length === 4 && englishTracks.every(function (t) { return eligible.indexOf(t) >= 0; })) {
      return eligible;
    }
    // V418: only the two approved grade11 banks with exact four-track membership.
    var farsiWritingBanks = {'فارسی (۲)': 'farsi2-g11-f8e259956363d28e', 'نگارش (۲)': 'negarsh2-g11-8568ae88799a282f'};
    var farsiWritingTracks = ['ریاضی فیزیک', 'علوم تجربی', 'انسانی', 'علوم و معارف اسلامی'];
    if (row.grade === 11 && farsiWritingBanks[String(row.subject || '').trim()] === row.shared_bank &&
        Object.prototype.hasOwnProperty.call(farsiWritingBanks, String(row.subject || '').trim()) &&
        !String(row.track || '').trim() && eligible.length === 4 &&
        farsiWritingTracks.every(function (t) { return eligible.indexOf(t) >= 0; })) {
      return eligible;
    }
    // V419: exact two-track membership only for approved Dini2/Arabic2 grade11 banks.
    var diniArabicBanks = {'دین و زندگی (۲)': 'dini2-g11-bb0bf906070ac2e7', 'عربی، زبان قرآن (۲)': 'arabic2-g11-09decd28d32dfcad'};
    if (row.grade === 11 && Object.prototype.hasOwnProperty.call(diniArabicBanks, String(row.subject || '').trim()) &&
        diniArabicBanks[String(row.subject || '').trim()] === row.shared_bank && !String(row.track || '').trim() &&
        eligible.length === 2 && eligible.indexOf('ریاضی فیزیک') >= 0 && eligible.indexOf('علوم تجربی') >= 0) {
      return eligible;
    }
    // V420: exact Humanities/Maaref membership for the three approved grade11 banks.
    var humanitiesBanks = {'فلسفه': 'philosophy-g11-b7cbcd2a85985905', 'ریاضی و آمار (۲)': 'mathstats2-g11-6c1d3ca50e8a62a9', 'علوم و فنون ادبی (۲)': 'literary2-g11-69bd38839b544e45'};
    if (row.grade === 11 && Object.prototype.hasOwnProperty.call(humanitiesBanks, String(row.subject || '').trim()) &&
        humanitiesBanks[String(row.subject || '').trim()] === row.shared_bank && !String(row.track || '').trim() &&
        eligible.length === 2 && eligible.indexOf('انسانی') >= 0 && eligible.indexOf('علوم و معارف اسلامی') >= 0) {
      return eligible;
    }
    // V421: four separately keyed banks for Humanities ONLY; never widen old Arabic bank.
    var humanitiesOnlyBanks = {"عربی، زبان قرآن (۲)": "arabic2-humanities-g11-9cc1429668e12874", "تاریخ (۲)": "history2-humanities-g11-4b31413f91a358a7", "جامعه‌شناسی (۲)": "sociology2-humanities-g11-545c3b8050f3a76e", "جغرافیا (۲)": "geography2-humanities-g11-882759454f2dff64"};
    if (row.grade === 11 && Object.prototype.hasOwnProperty.call(humanitiesOnlyBanks, String(row.subject || '').trim()) &&
        humanitiesOnlyBanks[String(row.subject || '').trim()] === row.shared_bank && !String(row.track || '').trim() &&
        eligible.length === 1 && eligible[0] === 'انسانی') {
      return eligible;
    }
    // V428: exact grade12 shared banks. Single-track grade12 rows keep their explicit track.
    var g12All = ['ریاضی فیزیک', 'علوم تجربی', 'انسانی', 'علوم و معارف اسلامی'];
    var g12Science = ['ریاضی فیزیک', 'علوم تجربی'];
    var g12Humanities = ['انسانی', 'علوم و معارف اسلامی'];
    var g12Banks = {
      'farsi3-g12-5be1fc240ec99d99': ['فارسی (۳)', g12All],
      'english3-g12-0f8218bce31c7b6f': ['انگلیسی (۳)', g12All],
      'health-g12-b8c292674c44a981': ['سلامت و بهداشت', g12All],
      'dini3-g12-788bdf95d11a680c': ['دین و زندگی (۳)', g12Science],
      'arabic3-g12-bb5b087c9fdd0f6d': ['عربی، زبان قرآن (۳)', g12Science],
      'identity-g12-1b501778dfbd5059': ['هویت اجتماعی', g12Science],
      'philosophy2-g12-024c9962c67fbfa7': ['فلسفه (۲)', g12Humanities],
      'mathstats3-g12-21ad13ddc958c8ce': ['ریاضی و آمار (۳)', g12Humanities],
      'literary3-g12-0f39af01bbde013d': ['علوم و فنون ادبی (۳)', g12Humanities]
    };
    if (row.grade === 12 && !String(row.track || '').trim() &&
        Object.prototype.hasOwnProperty.call(g12Banks, row.shared_bank)) {
      var g12 = g12Banks[row.shared_bank];
      if (String(row.subject || '').trim() === g12[0] && eligible.length === g12[1].length &&
          g12[1].every(function (t) { return eligible.indexOf(t) >= 0; })) {
        return eligible;
      }
    }
    // V427: Psychology is Humanities+Maaref; Ahkam2 is Maaref ONLY.
    if (row.grade === 11 && !String(row.track || '').trim() &&
        String(row.subject || '').trim() === 'روان‌شناسی' && row.shared_bank === 'psychology-shared-g11-e8e69ae013f00a12' &&
        eligible.length === 2 && eligible.indexOf('انسانی') >= 0 && eligible.indexOf('علوم و معارف اسلامی') >= 0) {
      return eligible;
    }
    if (row.grade === 11 && !String(row.track || '').trim() &&
        String(row.subject || '').trim() === 'احکام (۲)' && row.shared_bank === 'ahkam2-maaref-g11-733bf835f86e36f1' &&
        eligible.length === 1 && eligible[0] === 'علوم و معارف اسلامی') {
      return eligible;
    }
    // V384: exact two-track membership, explicit lesson and archive marker.
    /* V405 — «اقتصاد» از این نقشه خارج شد: g10 با track صریح «انسانی» و g11 با
       track صریح «علوم و معارف اسلامی» ثبت می‌شود (مسیر عادیِ track، بدون عضویت دو رشته). */
    var humanitiesBanks = {"جامعه شناسی (1)": "sociology-g10-45a1a56211a75e93", "ریاضی و آمار (1)": "math-statistics-g10-45a1a56211a75e93", "علوم و فنون ادبی (1)": "literary-sciences-g10-45a1a56211a75e93"};
    var humanitiesBank = humanitiesBanks[String(row.subject || '').trim()];
    var humanitiesTracks = ['انسانی', 'علوم و معارف اسلامی'];
    if (row.grade === 10 && humanitiesBank && row.shared_bank === humanitiesBank &&
        !String(row.track || '').trim() && eligible.length === 2 &&
        humanitiesTracks.every(function (t) { return eligible.indexOf(t) >= 0; })) {
      return eligible;
    }
    return [trackKey(row.track)];
  }
  function rowMatchesTrack(row, wanted) {
    if (!wanted) return true;
    return rowTracks(row).some(function (t) { return sameTrack(t, wanted); });
  }
  /* V382: selection-only quarantine; no raw record, cache entry or exam deletion. */
  var SELECTION_POLICY_VERSION = 'biology-g10-quarantine-v1';
  function referenceSelectable(row, contextGrade) {
    if (!row) return false;
    if (Number(row.id) !== 2420582) return true;
    var g = Number(row.grade), c = Number(contextGrade);
    if (g === 10 || c === 10) return false;
    return (g >= 1 && g <= 12 && Math.floor(g) === g) ||
      (c >= 1 && c <= 12 && Math.floor(c) === c);
  }
  var TYPES = ['تستی', 'تشریحی', 'جای خالی', 'صحیح/غلط', 'دسته‌بندی', 'مرتب‌سازی', 'کوتاه‌پاسخ'];
  var PRIMARY = ['فارسی', 'ریاضی', 'علوم تجربی', 'قرآن و تعلیمات اسلامی', 'مطالعات اجتماعی', 'هنر', 'تربیت بدنی'];
  var MIDDLE = ['فارسی', 'ریاضی', 'علوم تجربی', 'عربی', 'انگلیسی', 'مطالعات اجتماعی', 'قرآن و تعلیمات اسلامی', 'کامپیوتر', 'هنر', 'تربیت بدنی'];
  var HIGH = {
    'عمومی': ['فارسی', 'ریاضی', 'فیزیک', 'شیمی', 'زیستشناسی', 'عربی', 'انگلیسی', 'دین و زندگی', 'تاریخ', 'جغرافیا', 'علوم اجتماعی', 'فلسفه و منطق'],
    'ریاضی فیزیک': ['ریاضی', 'فیزیک', 'شیمی', 'فارسی', 'عربی', 'انگلیسی', 'دین و زندگی'],
    'علوم تجربی': ['زیستشناسی', 'فیزیک', 'شیمی', 'ریاضی', 'فارسی', 'عربی', 'انگلیسی', 'دین و زندگی'],
    'انسانی': ['فارسی', 'عربی', 'تاریخ', 'جغرافیا', 'علوم اجتماعی', 'فلسفه و منطق', 'اقتصاد', 'ریاضی', 'انگلیسی', 'دین و زندگی'],
    'هنرستان': ['فنی و حرفهای', 'کاردانش', 'ریاضی', 'فارسی', 'دین و زندگی']
  };
  var ALL_HIGH = []; Object.keys(HIGH).forEach(function (k) { HIGH[k].forEach(function (x) { if (ALL_HIGH.indexOf(x) < 0) ALL_HIGH.push(x); }); }); ALL_HIGH.sort();
  var SHARD_VERSION = 'physics-g10-shared-v1';
  var cache = {catalog: {}, questions: {}, catalogAll: null};
  /* V370 — کارایی: شارد صفحه‌ای + کش محلی (IndexedDB) + تازه‌آوری پس‌زمینه. */
  var PAGED_VERSION = 'v3701';
  var IDB_NAME = 'exam-refbank-v1';
  var IDB_STORE = 'shards';
  var IDB_TTL = 7 * 24 * 60 * 60 * 1000;
  /* V372 — تکه‌های تصویریِ بریده‌شده (نمونه: «؟» ۱۶×۳۲) نمایش داده نشوند.
     قاعده عیناً همان است که ابزار داده و اپ به کار می‌برند. */
  var TINY_SIDE = 40;
  var TINY_AREA = 1200;
  function tinyGuard(im) {
    if (!im || im.__tinyGuard) return im;
    im.__tinyGuard = 1;
    var hide = function () {
      var w = im.naturalWidth || 0, h = im.naturalHeight || 0;
      if (w > 0 && h > 0 && ((w < TINY_SIDE && h < TINY_SIDE) || w * h < TINY_AREA)) {
        im.style.display = 'none';
        im.setAttribute('data-tiny', '1');
      }
    };
    if (im.complete) hide(); else im.addEventListener('load', hide);
    im.addEventListener('error', function () { im.style.display = 'none'; });
    return im;
  }
  /* تصویر گزینه و پاسخ مستقیم ساخته می‌شوند و از lazyImgs نمی‌گذرند؛
     پس هر تصویر بارشدهٔ بانک هم یک‌بار بررسی می‌شود (فقط مسیر بانک، نه آواتار). */
  if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('load', function (ev) {
      var t = ev.target;
      if (t && t.tagName === 'IMG' &&
          String(t.currentSrc || t.src || '').indexOf('reference-bank/images/') >= 0) tinyGuard(t);
    }, true);
  }
  var pagedIdx = {};
  var idbPromise = null;
  var FORMULA_PAIRS = [['\\(', '\\)'], ['\\[', '\\]'], ['$$', '$$']];

  /* V361 — فرمول MathJax \(...\)، \[...\] و $$...$$ → توکن $...$ ویرایشگر فرمول. */
  function mathJaxToTokens(raw) {
    if (raw === null || raw === undefined) return '';
    raw = String(raw);
    if (!raw) return raw;
    var out = [], i = 0;
    while (i < raw.length) {
      var hit = null;
      for (var j = 0; j < FORMULA_PAIRS.length; j++) {
        if (raw.substr(i, FORMULA_PAIRS[j][0].length) === FORMULA_PAIRS[j][0]) { hit = FORMULA_PAIRS[j]; break; }
      }
      if (hit) {
        var end = raw.indexOf(hit[1], i + hit[0].length);
        if (end >= 0) {
          var body = raw.slice(i + hit[0].length, end).replace(/\s+/g, ' ').trim();
          if (body) out.push('$' + body + '$');
          i = end + hit[1].length;
          continue;
        }
      }
      out.push(raw.charAt(i));
      i++;
    }
    var value = out.join('');
    if (value.indexOf('$$') < 0) return value;
    var out2 = [], inside = false;
    for (var k = 0; k < value.length; k++) {
      var ch = value.charAt(k);
      out2.push(ch);
      if (ch === '$') {
        if (inside) { inside = false; if (value.charAt(k + 1) === '$') out2.push(' '); }
        else inside = true;
      }
    }
    return out2.join('');
  }
  function tokenizeQuestion(q) {
    if (!q || typeof q !== 'object') return q;
    var c = {};
    Object.keys(q).forEach(function (k) { c[k] = q[k]; });
    ['text', 'q_html', 'answer_html', 'answer_text'].forEach(function (k) {
      if (typeof c[k] === 'string') c[k] = mathJaxToTokens(c[k]);
    });
    if (Array.isArray(c.options)) c.options = c.options.map(function (o) {
      return typeof o === 'string' ? mathJaxToTokens(o) : o;
    });
    return c;
  }
  function tokenizeRows(rows) {
    return Array.isArray(rows) ? rows.map(function (r) {
      if (!r || typeof r !== 'object') return r;
      var c = {};
      Object.keys(r).forEach(function (k) { c[k] = r[k]; });
      if (typeof c.text === 'string') c.text = mathJaxToTokens(c.text);
      return c;
    }) : rows;
  }
  /* V361 — رندر توکن به نماد با همان موتور ویرایشگر فرمول سایت. */
  function richInto(node, raw) {
    var tokens = mathJaxToTokens(String(raw || ''));
    /* V366 — CSS موتور فرمول فقط داخل .math-rich اعمال می‌شود؛ بدون آن
       نمادها ساخته می‌شدند ولی بی‌اندازه/نامرئی بودند (گزینه‌های بانک خالی). */
    if (node && node.classList) node.classList.add('math-rich');
    mathCssOn();
    if (window.SiteStudent && window.SiteStudent.richHtml) {
      window.SiteStudent.richHtml(tokens).then(function (h) {
        node.innerHTML = h;
        if (window.SiteStudent.fitMath) window.SiteStudent.fitMath(node);
      }).catch(function () { node.textContent = tokens; });
    } else {
      node.textContent = tokens;
    }
    return node;
  }

  function mathCssOn() {
    if (window.SiteStudent && window.SiteStudent.mathCss) window.SiteStudent.mathCss();
  }

  /* V366 — HTML شارد فرمول را به‌صورت $...$ دارد (نه span ماتی‌جکس)؛ این تابع
     متن‌های $...$ داخل HTML را در جای خودشان به نماد SVG تبدیل می‌کند و
     ساختار HTML (تصویر، div، span) دست‌نخورده می‌ماند. */
  function renderMathInDom(root) {
    if (!root || !window.SiteStudent || !window.SiteStudent.richHtml) return;
    if (root.querySelectorAll) {
      var spans = root.querySelectorAll('.rz-formula, .cz-formula, .az-formula');
      Array.prototype.forEach.call(spans, function (sp) {
        if (sp.getAttribute('data-math') === '1') return;
        sp.setAttribute('data-math', '1');
        var tokens = mathJaxToTokens(sp.textContent || '');
        window.SiteStudent.richHtml(tokens).then(function (h) { sp.innerHTML = h; }).catch(function () {});
      });
    }
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
    var nodes = [], node;
    while ((node = walker.nextNode())) {
      var value = node.nodeValue || '';
      if (value.indexOf('$') >= 0) nodes.push(node);
    }
    nodes.forEach(function (target) {
      var parent = target.parentNode;
      if (!parent || /^(SCRIPT|STYLE|TEXTAREA)$/.test(parent.nodeName)) return;
      var parts = String(target.nodeValue || '').split(/(\$\$[\s\S]*?\$\$|\$[^$]*\$)/g), frag = document.createDocumentFragment(), jobs = [];
      parts.forEach(function (piece) {
        if (!piece) return;
        var inner = mathPiece(piece);
        if (inner === null) { frag.appendChild(document.createTextNode(piece)); return; }
        var holder = document.createElement('span');
        holder.className = 'ref-math';
        holder.setAttribute('dir', 'ltr');
        holder.textContent = inner;
        frag.appendChild(holder);
        jobs.push([holder, piece]);
      });
      parent.replaceChild(frag, target);
      jobs.forEach(function (job) {
        window.SiteStudent.richHtml(job[1]).then(function (html) {
          job[0].innerHTML = html;
          if (window.SiteStudent.fitMath) window.SiteStudent.fitMath(job[0]);
        }).catch(function () {});
      });
    });
  }

  /* V366 — جداکردن فرمول درون‌خطی ($…$) و نمایشی ($$…$$) از متن ساده. */
  function mathPiece(piece) {
    if (typeof piece !== 'string') return null;
    var n = piece.length;
    if (n > 4 && piece.slice(0, 2) === '$$' && piece.slice(n - 2) === '$$') return piece.slice(2, n - 2);
    if (n > 2 && piece.charAt(0) === '$' && piece.charAt(n - 1) === '$' &&
        piece.indexOf('$', 1) === n - 1) return piece.slice(1, n - 1);
    return null;
  }

  /* V366 — نوشتن HTML شارد با رندر فرمول‌های $...$ در جای خودشان. */
  function fillHtml(node, html) {
    mathCssOn();  /* V366 — پیش از درج نمادها، CSS موتور فرمول آماده شود */
    if (node && node.classList) node.classList.add('math-rich');
    node.innerHTML = mathJaxToTokens(String(html || ''));
    renderMathInDom(node);
    return lazyImgs(node);
  }
  /* V370 — هر تصویری که از شارد آمده، هنگام نزدیک‌شدن به دید خوانده شود. */
  function lazyImgs(node) {
    if (!node || !node.querySelectorAll) return node;
    Array.prototype.forEach.call(node.querySelectorAll('img'), function (im) {
      if (!im.getAttribute('loading')) im.setAttribute('loading', 'lazy');
      im.setAttribute('decoding', 'async');
      tinyGuard(im);  /* V372 */
    });
    return node;
  }

  /* V361 — هر span فرمول MathJax در HTML شارد به نماد SVG ویرایشگر تبدیل شود. */
  function renderFormulaSpans(root) {
    if (!root || !window.SiteStudent || !window.SiteStudent.richHtml) return;
    var spans = root.querySelectorAll('.rz-formula, .cz-formula, .az-formula');
    Array.prototype.forEach.call(spans, function (sp) {
      var tokens = mathJaxToTokens(sp.textContent || '');
      window.SiteStudent.richHtml(tokens).then(function (h) {
        sp.innerHTML = h;
        if (window.SiteStudent.fitMath) window.SiteStudent.fitMath(sp);
      }).catch(function () { sp.textContent = tokens; });
    });
  }

  // Refresh G10 bank data only; keep other grades and saved exams untouched.
  var G10_MATH_REVISION = 'math1-g10-6d8216b2f527b521-v1';
  var G10_CHEM_REVISION = 'chem1-g10-bf6df238de00adf7-v1';
  var G10_HUMANITIES_REVISION = 'humanities-2d54f212b684d5c3-v1';
  var G10_LANGUAGE_REVISION = 'languages-6aa123f7d2a886de-v1';
  /* V401 — بانک تاریخ (۱) ایران و جهان باستان (۱۰۷۴۰۵+): کلید کش شارد را عوض می‌کند
     تا IndexedDB هفت‌روزهٔ مرورگر، idx/کاتالوگ قدیمیِ بدون شناسه‌های تاریخ را سرو نکند. */
  var G10_TARIH_REVISION = 'tarih-g10-6d7e302c6a7caec-v1';
  /* V402 — بانک مشترک چهار رشته‌ای جغرافیای ایران (3505 سؤال): کلید کش شارد را
     عوض می‌کند تا idx/کاتالوگ قدیمی بدون ردیف‌های جغرافیای ایران سرو نشود. */
  var G10_GEOGRAPHY_REVISION = 'geography-g10-5ef2981d5ec6c254-v1';
  /* V403 — بانک مشترک چهار رشته‌ای نگارش (١) (74 سؤال): کلید کش شارد را
     عوض می‌کند تا idx/کاتالوگ قدیمی بدون ردیف‌های نگارش سرو نشود. */
  var G10_NEGAREH_REVISION = 'writing-g10-0ea587836fba1934-v1';
  /* V404/V405 — اقتصاد (5468 سؤال): g10 فقط زیر انسانی (track صریح) و g11 (یازدهم
     معارف) زیر علوم و معارف اسلامی. نسخهٔ v2 چون ردیف‌های کاتالوگ g10 عوض شد و
     کاتالوگ/سؤالات g11 تازه می‌آید؛ هر دو پایه &e= می‌گیرند تا کش کهنه سرو نشود. */
  var G10_ECON_REVISION = 'economics-g10-1e4ac59b1902851b-v2';
  var G10_ARABIC_REVISION = 'arabic-g10-e229a2fe0c5e2fb2-v1';
  var G11_CALCULUS_REVISION = 'calculus-g11-9db169923c1bc3ab-v1';
  var G11_GEOMETRY_REVISION = 'geometry-g11-75b086057db46e22-v1';
  var G11_PHYSICS_REVISION = 'physics-g11-8a603abd1dc64308-v1';
  var G11_STATISTICS_REVISION = 'statistics-g11-602a47045cd439b0-v1';
  var G11_PHYSICS_SCIENCE_REVISION = 'physics-science-g11-e353d351b2c51fcb-v1';
  var G11_MATH_SCIENCE_REVISION = 'math-science-g11-578deb98d4cfef4b-v1';
  var G11_BIOLOGY_SCIENCE_REVISION = 'biology-science-g11-e95aeee5ca1c6e1d-v1';
  var G11_CHEMISTRY_SCIENCE_REVISION = 'chemistry-science-g11-d26bc2ea1fc73ebb-v1';
  var G11_ENVIRONMENT_REVISION = 'environment-g11-1516495c4f1dec2a-v1';
  var G11_GEOLOGY_REVISION = 'geology-g11-a17fbf9cb9d59f82-v1';
  var G11_ENGLISH_REVISION = 'english-g11-df200f4ec1dfc45d-v1';
  var G11_FARSI_WRITING_REVISION = 'farsi-negarsh-g11-v418-v1';
  var G11_DINI_ARABIC_REVISION = 'dini-arabic-g11-v419-v1';
  var G11_HUMANITIES_REVISION = 'humanities-g11-v420-v1';
  var G11_HUMANITIES_ONLY_REVISION = 'humanities-only-g11-v421-v1';
  var G11_PSYCHOLOGY_AHKAM2_REVISION = 'psychology-ahkam2-g11-v427-v1';
  var G12_REVISION = 'grade12-v428-v1';
  function shardCacheKey(path) {
    return path + '?v=' + SHARD_VERSION +
      (/^(catalog|questions)\/g10[.\-]/.test(path) ? '&m=' + G10_MATH_REVISION + '&h=' + G10_HUMANITIES_REVISION + '&c=' + G10_CHEM_REVISION + '&r=' + G10_LANGUAGE_REVISION + '&t=' + G10_TARIH_REVISION + '&g=' + G10_GEOGRAPHY_REVISION + '&n=' + G10_NEGAREH_REVISION + '&e=' + G10_ECON_REVISION + '&a=' + G10_ARABIC_REVISION : '') +
      (/^(catalog|questions)\/g11[.\-]/.test(path) ? '&e=' + G10_ECON_REVISION + '&s=' + G11_CALCULUS_REVISION + '&j=' + G11_GEOMETRY_REVISION + '&p=' + G11_PHYSICS_REVISION + '&z=' + G11_STATISTICS_REVISION + '&b=' + G11_PHYSICS_SCIENCE_REVISION + '&u=' + G11_MATH_SCIENCE_REVISION + '&y=' + G11_BIOLOGY_SCIENCE_REVISION + '&k=' + G11_CHEMISTRY_SCIENCE_REVISION + '&v415=' + G11_ENVIRONMENT_REVISION + '&v416=' + G11_GEOLOGY_REVISION + '&v417=' + G11_ENGLISH_REVISION + '&v418=' + G11_FARSI_WRITING_REVISION + '&v419=' + G11_DINI_ARABIC_REVISION + '&v420=' + G11_HUMANITIES_REVISION + '&v421=' + G11_HUMANITIES_ONLY_REVISION + '&v427=' + G11_PSYCHOLOGY_AHKAM2_REVISION : '') +
      (/^(catalog|questions)\/g12[.\-]/.test(path) ? '&v428=' + G12_REVISION : '');
  }
  function url(path) { return BASE + '/' + shardCacheKey(path); }
  /* V370 — کش محلی مرورگر. اگر حالت ناشناس یا مرورگر قدیمی باشد، بی‌صدا
     کنار گذاشته می‌شود و برنامه مثل پیش کار می‌کند. */
  function idbOpen() {
    if (idbPromise) return idbPromise;
    idbPromise = new Promise(function (resolve) {
      var done = false;
      function finish(v) { if (!done) { done = true; resolve(v); } }
      try {
        if (!root.indexedDB) return finish(null);
        var req = root.indexedDB.open(IDB_NAME, 1);
        req.onupgradeneeded = function () { try { req.result.createObjectStore(IDB_STORE); } catch (e) {} };
        req.onsuccess = function () { finish(req.result); };
        req.onerror = function () { finish(null); };
        req.onblocked = function () { finish(null); };
        setTimeout(function () { finish(null); }, 1500);
      } catch (e) { finish(null); }
    });
    return idbPromise;
  }
  function idbGet(key) {
    return idbOpen().then(function (db) {
      return new Promise(function (resolve) {
        if (!db) return resolve(null);
        try {
          var r = db.transaction(IDB_STORE, 'readonly').objectStore(IDB_STORE).get(key);
          r.onsuccess = function () { resolve(r.result || null); };
          r.onerror = function () { resolve(null); };
        } catch (e) { resolve(null); }
      });
    }).catch(function () { return null; });
  }
  function idbPut(key, value) {
    return idbOpen().then(function (db) {
      if (db) {
        try { db.transaction(IDB_STORE, 'readwrite').objectStore(IDB_STORE).put(value, key); } catch (e) {}
      }
      return null;
    }).catch(function () { return null; });
  }
  /* V370 — «no-cache» یعنی با ETag پرس‌وجو کن: اگر تغییر نکرده، ۳۰۴ و صفر بایت. */
  function netText(path) {
    return fetch(url(path), {cache: 'no-cache'}).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.text();
    });
  }
  function getJSON(path) {
    var key = shardCacheKey(path);
    return idbGet(key).then(function (hit) {
      if (hit && hit.body && (Date.now() - Number(hit.t || 0)) < IDB_TTL) {
        var parsed = null;
        try { parsed = JSON.parse(hit.body); } catch (e) { parsed = null; }
        if (parsed) {
          setTimeout(function () {
            netText(path).then(function (body) {
              if (body !== hit.body) idbPut(key, {body: body, t: Date.now()});
            }).catch(function () {});
          }, 0);
          return parsed;
        }
      }
      return netText(path).then(function (body) {
        idbPut(key, {body: body, t: Date.now()});
        return JSON.parse(body);
      });
    });
  }
  /* V379 — دادهٔ پایه کامل است یا خطا؛ هرگز یک تکه را به‌جای کل پایه جا نمی‌زنیم. */
  var CATALOG_MAX_PARTS = 32;
  function catalogRows(data) {
    if (Array.isArray(data)) return tokenizeRows(data);
    if (data && Array.isArray(data.rows)) {
      return tokenizeRows(data.rows).map(function (r) {
        if (!r.track && data.track) r.track = data.track;
        return r;
      });
    }
    throw new Error('ساختار فهرست بانک نامعتبر است');
  }
  function catalogSharded(grade, track) {
    var paths = [];
    for (var i = 1; i <= CATALOG_MAX_PARTS; i++) paths.push('catalog/g' + grade + '-s' + i + '.json');
    return Promise.all(paths.map(function (path) {
      return getJSON(path).then(catalogRows).catch(function (e) {
        if (String(e.message || e) === 'HTTP 404') return null;
        throw e;
      });
    })).then(function (parts) {
      var present = parts.filter(function (p) { return p !== null; });
      if (!present.length) return getJSON('catalog/g' + grade + '.json').then(catalogRows);
      return [].concat.apply([], present);
    });
  }
  function catalog(grade, track) {
    var k = String(grade), ck = k + '|all';
    if (!cache.catalog[ck]) {
      var promise = Number(grade) < 10
        ? getJSON('catalog/g' + k + '.json').then(catalogRows)
        : catalogSharded(k, '');
      cache.catalog[ck] = promise.catch(function (e) { delete cache.catalog[ck]; throw e; });
    }
    return cache.catalog[ck];
  }
  function questions(grade) {
    var k = String(grade);
    if (!cache.questions[k]) cache.questions[k] = getJSON('questions/g' + k + '.json').then(function (all) {
      var out = {};
      Object.keys(all || {}).forEach(function (id) { out[id] = tokenizeQuestion(all[id]); });
      return out;
    });
    return cache.questions[k];
  }
  /* V370 — شارد صفحه‌ای: questions/gN.idx.json می‌گوید هر شناسه در کدام صفحه
     است وهر صفحه questions/gN.pK.json فقط ~۵۰ سؤال دارد. اگر idx نبود، صفحه‌ای
     خراب بود، یا نسخه‌اش نخورد، شارد کامل خوانده می‌شود؛ پس بارگذاری نیمه‌کاره
     هیچ‌وقت چیزی را نمی‌شکند. */
  function questionIdx(grade) {
    var k = String(grade);
    if (!pagedIdx[k]) {
      pagedIdx[k] = getJSON('questions/g' + k + '.idx.json').then(function (d) {
        return (d && d.v === PAGED_VERSION && d.ids) ? d : null;
      }).catch(function () { return null; });
    }
    return pagedIdx[k];
  }
  function planParts(ids, idx) {
    var pages = {}, missing = [], map = (idx && idx.ids) || {};
    (ids || []).forEach(function (id) {
      var s = String(id), p = map[s];
      if (p === undefined || p === null) { missing.push(s); return; }
      (pages[p] = pages[p] || []).push(s);
    });
    return {pages: pages, missing: missing};
  }
  function questionsFor(grade, ids) {
    var k = String(grade);
    return questionIdx(grade).then(function (idx) {
      if (!idx) return questions(k);
      var plan = planParts(ids, idx), parts = Object.keys(plan.pages);
      if (!parts.length) return {};
      return Promise.all(parts.map(function (p) {
        return getJSON('questions/g' + k + '.p' + p + '.json').then(function (part) {
          var out = {};
          plan.pages[p].forEach(function (id) {
            if (part && part[id]) out[id] = tokenizeQuestion(part[id]);
          });
          return out;
        }).catch(function () { return null; });
      })).then(function (chunks) {
        if (chunks.some(function (c) { return c === null; })) return questions(k);
        var out = {};
        chunks.forEach(function (c) {
          Object.keys(c).forEach(function (id) { out[id] = c[id]; });
        });
        return out;
      });
    }).catch(function () { return questions(k); });
  }
  function catalogAll() {
    if (!cache.catalogAll) {
      var ps = [];
      for (var g = 1; g <= 12; g++) ps.push(catalog(g).catch(function () { return []; }));
      cache.catalogAll = Promise.all(ps).then(function (lists) {
        var rows = [], loaded = [];
        lists.forEach(function (list, i) {
          if (Array.isArray(list) && list.length) { rows = rows.concat(list); loaded.push(i + 1); }
        });
        return {rows: rows, loaded: loaded};
      });
    }
    return cache.catalogAll;
  }
  function uniq(rows, key) {
    var seen = {}, out = [];
    rows.forEach(function (r) { var v = String(r[key] || '').trim(); if (v && !seen[v]) { seen[v] = 1; out.push(v); } });
    return out.sort(function (a, b) { return a.localeCompare(b, 'fa'); });
  }
  // Display-only alias: never change catalog values, filters, draft fields or storage keys.
  function subjectDisplayLabel(grade, subject) {
    return Number(grade) === 11 && String(subject || '').trim() === 'زبان انگلیسی' ? 'انگلیسی (۲)' : subject;
  }
  function gradeLabel(g) { return Number(g) === 0 ? 'همهٔ پایه‌ها' : 'پایهٔ ' + fa(g); }
  /* V376 — در پایهٔ دهم هیچ سؤالی با رشتهٔ «عمومی» نیست؛ پیشنهاد آن کاربر را به
     صفر سطر می‌برد. بقیهٔ رشته‌ها (از جمله معارف اسلامی) می‌مانند. */
  function tracksFor(g) {
    var n = Number(g) || 0;
    if (n < 10) return [];
    return TRACKS.filter(function (t) { return !(n === 10 && t === 'عمومی'); });
  }
  function subjectsFor(g, track) {
    g = Number(g);
    if (g >= 1 && g <= 6) return PRIMARY;
    if (g >= 7 && g <= 9) return MIDDLE;
    if (g >= 10 && g <= 12) return track ? (HIGH[track] || ALL_HIGH) : ALL_HIGH;
    return [];
  }
  /* V378 — درس‌های رسمی هر پایهٔ ۱ تا ۹ + نام‌های هم‌خانواده‌ای که در داده آمده‌اند؛
     فهرست درس فیلتر فقط از این خانواده می‌آید (نمونهٔ ثبت‌شده: «زبان انگلیسی» در
     پایهٔ اول در فهرست نمی‌آید ولی با «همهٔ درس‌ها» دیده می‌شود). */
  var CURR = {
    1: ['آموزش قرآن', 'فارسی', 'نگارش فارسی', 'ریاضی', 'علوم تجربی', 'هنر', 'تربیت بدنی'],
    2: ['آموزش قرآن', 'هدیه‌های آسمان', 'فارسی', 'نگارش فارسی', 'ریاضی', 'علوم تجربی', 'هنر', 'تربیت بدنی'],
    3: ['آموزش قرآن', 'هدیه‌های آسمان', 'فارسی', 'نگارش فارسی', 'ریاضی', 'علوم تجربی', 'مطالعات اجتماعی', 'هنر', 'تربیت بدنی'],
    6: ['آموزش قرآن', 'هدیه‌های آسمان', 'فارسی', 'نگارش فارسی', 'ریاضی', 'علوم تجربی', 'مطالعات اجتماعی', 'تفکر و پژوهش', 'کار و فناوری', 'هنر', 'تربیت بدنی']
  };
  CURR[4] = CURR[3]; CURR[5] = CURR[3];
  var CURR_9 = MIDDLE.concat(['نگارش فارسی', 'کار و فناوری']);
  CURR[7] = CURR_9; CURR[8] = CURR_9; CURR[9] = CURR_9;
  var SUBJ_VAR = ['قرآن', 'قرآن و تعلیمات اسلامی', 'هدیه آسمان', 'پیام‌های آسمان', 'علوم'];
  function curriculumSubjects(g) { return (CURR[g] || []).slice(); }
  function recognizedSubjects(g) {
    if (g < 1 || g > 9) return null;
    var rec = {};
    curriculumSubjects(g).concat(SUBJ_VAR).concat(g >= 7 ? ['زبان انگلیسی'] : [])
      .forEach(function (s) { rec[s] = 1; });
    return rec;
  }

  /* تصویر پاسخ از answer_html شناخته می شود؛ نیازی به شارد تازه ای نیست. */
  function imgUrls(html) {
    var out = [], m, re = /<img[^>]+src=["']([^"']+)["']/gi;
    while ((m = re.exec(html || '')) !== null) if (out.indexOf(m[1]) < 0) out.push(m[1]);
    return out;
  }
  function splitImages(p) {
    var all = p.image_urls || [];
    /* V360.8 — صورت سؤال فقط تصویر های q_html را میگیرد؛ تصویر گزینه ها
       جداگانه از option_images خوانده می شود و هرگز وارد متن سؤال نمی شود. */
    /* V374 — تعدادی از سؤال‌ها تصویرشان فقط در image_urls است و در متن <img>
       ندارد (گزارش V373: ۹۵۳ سؤال). قبلاً هیچ‌جا دیده نمی‌شدند؛ حالا پیوست‌ها
       هم به صورت سؤال می‌آیند — بی‌تکرار، و باز هم بدون تصویر گزینه/پاسخ. */
    var q = imgUrls(p.q_html || '');
    var ans = imgUrls(p.answer_html || '');
    var opts = (p.option_images || []).map(function (u) { return u || null; });
    var optionOnly = opts.filter(Boolean);
    /* V386 — option_html: تصاویر همهٔ گزینه‌های چندتصویری فقط گزینه‌ای‌اند
       و هرگز به صورت سؤال یا پیوست‌ها نمی‌روند. */
    (p.option_html || []).forEach(function (h) {
      imgUrls(h).forEach(function (u) { if (u && optionOnly.indexOf(u) < 0) optionOnly.push(u); });
    });
    all.forEach(function (u) {
      if (u && ans.indexOf(u) < 0 && optionOnly.indexOf(u) < 0 && q.indexOf(u) < 0) q.push(u);
    });
    q = q.filter(function (u) { return ans.indexOf(u) < 0 && optionOnly.indexOf(u) < 0; });
    return {question: q, answer: ans, options: opts};
  }
  /* V374 — تصویرهایی که در متن <img> نیستند و باید کنار متن نشان داده شوند. */
  function attachmentImages(p) {
    var inHtml = imgUrls(p.q_html || '');
    return splitImages(p).question.filter(function (u) { return inHtml.indexOf(u) < 0; });
  }
  function appendAttachmentImages(host, p, alt) {
    attachmentImages(p).forEach(function (u) {
      host.appendChild(el('img', {src: u, alt: alt || 'تصویر سؤال', class: 'ref-q-img', loading: 'lazy',
        style: 'display:block;max-width:100%;height:auto;border-radius:10px;margin:8px 0'}));
    });
    return host;
  }
  /* V363 — برش امن: نه وسط «$»، نه نصفه‌کلمه، نه فرمولِ باز. */
  function safeSnippet(value, limit) {
    var v = String(value || '').trim();
    var odd = function (s) { return (s.split('$').length - 1) % 2 === 1; };
    var balance = function (s) {
      s = s.replace(/\s+$/, '');
      if (!odd(s)) return s;
      var i = s.lastIndexOf('$');
      return i > 0 ? s.slice(0, i).replace(/\s+$/, '') + '…' : s;
    };
    if (limit <= 0 || v.length <= limit) return balance(v);
    var cut = v.slice(0, limit);
    if (odd(cut)) cut = cut.slice(0, cut.lastIndexOf('$'));
    if (cut.indexOf(' ') > limit / 2) cut = cut.slice(0, cut.lastIndexOf(' '));
    return balance(cut.replace(/\s+$/, '') + '…');
  }
  /* V363 — متن سؤال از HTML؛ برخلاف plain نیم‌فاصله را نمی‌شکند. */
  function plainQuestion(html) {
    return String(html || '').replace(/<[^>]*>/g, ' ').replace(/&zwnj;/g, '\u200c')
      .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
      .replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
  }
  function plain(html) {
    return String(html || '').replace(/<[^>]*>/g, ' ').replace(/&zwnj;/g, ' ').replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
      .replace(/[\u200c\u00a0]/g, ' ').replace(/\s+/g, ' ').trim();
  }
  // Only the approved17-image English note; all other rows retain existing16-image cap.
  function questionImageLimit(p) {
    return p && Number(p.id) === 417003790 && p.grade === 11 && p.subject === 'زبان انگلیسی' &&
      p.shared_bank === 'english-g11-df200f4ec1dfc45d' && p.type === 'essay' ? 17 : 16;
  }
  function draft(p, includeAnswer) {
    if (!referenceSelectable(p)) throw new Error('REFERENCE_QUESTION_QUARANTINED');
    var inc = includeAnswer !== false, sp = splitImages(p);
    /* V361 — حتی اگر شارد خام مستقیم رسید، فرمولها به توکن ویرایشگر بروند. */
    /* V363 — اول text (متن آمادهٔ سازنده)، بعد q_html؛ قبلاً برعکس بود و نیم‌فاصله می‌شکست. */
    var textTokens = mathJaxToTokens(p.text || plainQuestion(p.q_html || ''));
    var answerTokens = mathJaxToTokens(plain(p.answer_html || '') || p.answer_text || '');
    var optionTokens = (p.options || []).map(function (o) { return mathJaxToTokens(String(o || '')); });
    var q = {
      type: p.type || 'essay', text: textTokens, grade: p.grade || 0,
      subject: p.subject || '', topic: p.topic || '', difficulty: p.difficulty || 0,
      score: 1, options: optionTokens, correctIndex: p.correct_index == null ? null : p.correct_index,
      expectedText: '', images: sp.question.slice(0, questionImageLimit(p)), optionImages: [],
      answerExplanation: inc ? answerTokens : '',
      answerImages: inc ? sp.answer.slice(0, 12) : []
    };
    /* V363 — گزینه‌های کاملاً خالی و بی‌تصویر «تشریحی» می‌شوند، نه تستیِ بی‌متن. */
    var optsBlank = (p.options || []).length > 0 &&
      (p.options || []).every(function (o) { return !String(o || '').trim(); });
    var hasOptImg = (sp.options || []).some(function (u) { return !!u; });
    if (q.type === 'multiple' && ((!q.options || q.options.length < 2) || (optsBlank && !hasOptImg))) q.type = 'essay';
    /* V360.8 — تصویر هر گزینه دقیقاً همتراز با همان گزینه. */
    q.optionImages = q.type === 'multiple'
      ? q.options.map(function (_, i) { return sp.options[i] || null; })
      : [];
    if (q.type === 'fill') q.expectedText = answerTokens;
    if (q.type === 'truefalse') q.expectedText = /غلط|نادرست/.test(p.answer_text || '') ? 'false' : 'true';
    return q;
  }

  function open(opts) {
    opts = opts || {};
    var append = !!opts.append;
    cache.catalog = {}; cache.questions = {}; cache.catalogAll = null;
    var bg = el('div', {class: 'modal-bg'});
    var card = el('div', {class: 'modal wide refbank-modal math-rich', style: 'max-width:1180px;width:98vw;height:94vh;max-height:94vh;overflow:hidden;display:flex;flex-direction:column;position:relative'});
    bg.appendChild(card); document.body.appendChild(bg);
    mathCssOn();  /* V366 — CSS موتور فرمول برای نمادهای SVG */
    bg.addEventListener('click', function (e) { if (e.target === bg) closeBank(); });
    var st = {
      grade: 0, track: '', subject: '', chapter: '', type: '', difficulty: '', query: '',
      page: 0, size: 25, image: '', rows: [], loaded: [], picked: {}, includeAnswer: true, detailFailed: {},
      includeAnswerById: {}, details: {}, detailPending: {},
      filterOpen: true, searchOpen: false, missing: false, loading: false, note: null, error: null
    };

    function answerOn(row) {
      return Object.prototype.hasOwnProperty.call(st.includeAnswerById, row.id)
        ? !!st.includeAnswerById[row.id] : st.includeAnswer;
    }
    function setAnswer(row) { st.includeAnswerById[row.id] = !answerOn(row); draw(); }
    function closeBank() { closed = true; loadGeneration++; bg.remove(); }
    var closed = false, catalogLoadedGrade = null;

    function head() {
      var h = el('div', {class: 'refbank-header'});
      /* V367 — خواستهٔ کاربر: در فهرست، شمارش، انتخاب صفحه، قبلی/بعدی،
         افزودن پاسخ، افزودن گروهی، جست‌وجو، فیلتر و بستن همه در همان یک
         ردیف هدر و ثابت باشند (قبلاً دو ردیف بود). */
      var first = el('div', {class: st.filterOpen ? 'refbank-title-row' : 'refbank-title-row refbank-one-row',
        role: st.filterOpen ? null : 'toolbar', 'aria-label': st.filterOpen ? null : 'ابزارهای بانک سؤال'});
      first.appendChild(el('h2', {class: 'grow refbank-h2', text: 'بانک سؤال مرجع'}));
      var slice = [], pages = 1;
      if (!st.filterOpen) {
        var f = filtered();
        pages = Math.max(1, Math.ceil(f.length / st.size));
        if (st.page >= pages) st.page = pages - 1;
        slice = f.slice(st.page * st.size, (st.page + 1) * st.size);
        first.appendChild(el('span', {class: 'chip brand refbank-count', text: fa(f.length) + ' سؤال · صفحهٔ ' + fa(st.page + 1) + ' از ' + fa(pages) + ' · ' + fa(pickedRows().length) + ' انتخاب‌شده'}));
        /* V369 — خواستهٔ کاربر: دکمهٔ تیک، متنی شود. */
        var pageIds = slice.map(function (r) { return r.id; });
        var pageAll = pageIds.length > 0 && pageIds.every(function (id) { return st.picked[id]; });
        first.appendChild(el('button', {class: 'btn light sm', type: 'button', title: 'انتخاب/برداشتن صفحه', 'aria-label': 'انتخاب/برداشتن صفحه', text: pageAll ? 'لغو انتخاب' : 'انتخاب همه', onclick: function () {
          pageIds.forEach(function (id) { if (pageAll) delete st.picked[id]; else st.picked[id] = 1; }); draw();
        }}));
        first.appendChild(el('button', {class: 'btn light sm', type: 'button', title: 'قبلی', 'aria-label': 'قبلی', text: '‹', disabled: st.page === 0 ? 'disabled' : null, onclick: function () { st.page = Math.max(0, st.page - 1); draw(); loadDetails(); }}));
        first.appendChild(el('button', {class: 'btn light sm', type: 'button', title: 'بعدی', 'aria-label': 'بعدی', text: '›', disabled: st.page >= pages - 1 ? 'disabled' : null, onclick: function () { st.page = Math.min(pages - 1, st.page + 1); draw(); loadDetails(); }}));
        first.appendChild(el('button', {class: 'chip ref-answer-chip' + (st.includeAnswer ? ' on' : ''), type: 'button', title: 'افزودن پاسخ', 'aria-label': 'افزودن پاسخ', text: (st.includeAnswer ? '✓ ' : '+ ') + 'افزودن پاسخ', onclick: function () { st.includeAnswer = !st.includeAnswer; draw(); }}));
        first.appendChild(el('button', {class: 'btn ref-bulk-add sm', type: 'button', text: '＋ افزودن گروهی (' + fa(pickedRows().length) + ') به آزمون', onclick: function () { addRows(pickedRows()); }}));
        first.appendChild(el('button', {class: 'ref-icon-btn', type: 'button', title: 'جست‌وجو', 'aria-label': 'جست‌وجو', text: '⌕', onclick: function () { st.searchOpen = !st.searchOpen; draw(); if (st.searchOpen) { var x = card.querySelector('.refbank-search-input'); if (x) x.focus(); } }}));
        first.appendChild(el('button', {class: 'ref-icon-btn', type: 'button', title: 'فیلتر', 'aria-label': 'فیلتر', text: '☷', onclick: function () { loadGeneration++; st.loading = false; st.detailPending = {}; st.filterOpen = true; draw(); }}));
      }
      first.appendChild(el('button', {class: 'x refbank-close', type: 'button', title: 'بستن بانک سؤال مرجع', 'aria-label': 'بستن بانک سؤال مرجع', text: '✕', onclick: closeBank}));
      h.appendChild(first);
      if (!st.filterOpen && st.searchOpen) {
        var sr = el('div', {class: 'refbank-search-row'});
        var qi = el('input', {class: 'refbank-search-input', type: 'search', placeholder: 'جست‌وجو در متن سؤال…', value: st.query, 'aria-label': 'جست‌وجو در متن سؤال'});
        qi.addEventListener('input', function () {
          var pos = qi.selectionStart; st.query = qi.value; st.page = 0; draw();
          var fresh = card.querySelector('.refbank-search-input');
          if (fresh) { fresh.focus(); try { fresh.setSelectionRange(pos, pos); } catch (_) {} }
        });
        sr.appendChild(qi);
        sr.appendChild(el('button', {class: 'ref-icon-btn', type: 'button', title: 'پاک‌کردن جست‌وجو', 'aria-label': 'پاک‌کردن جست‌وجو', text: '✕', onclick: function () { st.query = ''; draw(); var x = card.querySelector('.refbank-search-input'); if (x) x.focus(); }}));
        h.appendChild(sr);
      }
      card.appendChild(h);
    }

    function selectBox(title, values, current, label, onPick) {
      var s = el('select', {title: title, style: 'border:1px solid var(--line);border-radius:10px;padding:8px;min-width:180px'});
      values.forEach(function (v) { s.appendChild(el('option', {value: String(v), text: label(v)})); });
      s.value = String(current);
      s.addEventListener('change', function () { onPick(s.value); });
      return el('label', {class: 'field refbank-filter-field'}, [el('span', {text: title}), s]);
    }
    /* V380 — درس و رشته فقط از فهرست واقعی همان پایه؛ هیچ نامی حدس زده نمی‌شود. */
    function subjectOptions() {
      var optionRows = st.rows.length ? st.rows : ((typeof root !== 'undefined' && root.BankFilterFacets) ? root.BankFilterFacets.rows : []);
      if (!st.grade) return [];
      var g = Number(st.grade);
      return uniq(optionRows.filter(function (r) {
        if (!referenceSelectable(r, st.grade)) return false;
        return Number(r.grade) === g && rowMatchesTrack(r, st.track);
      }), 'subject');
    }
    function trackOptions() {
      var optionRows = st.rows.length ? st.rows : ((typeof root !== 'undefined' && root.BankFilterFacets) ? root.BankFilterFacets.rows : []);
      var g = Number(st.grade), seen = {};
      var out = [];
      optionRows.forEach(function (r) {
        if (Number(r.grade) !== g || !referenceSelectable(r, st.grade)) return;
        rowTracks(r).forEach(function (t) {
          if (t && !seen[t]) { seen[t] = true; out.push(t); }
        });
      });
      return out.sort(function (a, b) { return a.localeCompare(b, 'fa'); });
    }
    function chapterOptions() {
      var optionRows = st.rows.length ? st.rows : ((typeof root !== 'undefined' && root.BankFilterFacets) ? root.BankFilterFacets.rows : []);
      if (!st.subject) return [];
      return uniq(optionRows.filter(function (r) {
        if (!referenceSelectable(r, st.grade)) return false;
        return (!st.grade || Number(r.grade) === Number(st.grade)) && rowMatchesTrack(r, st.track) && String(r.subject || '').trim() === st.subject;
      }), 'chapter');
    }
    function typeOptions() {
      var optionRows = st.rows.length ? st.rows : ((typeof root !== 'undefined' && root.BankFilterFacets) ? root.BankFilterFacets.rows : []);
      var out = TYPES.slice();
      uniq(optionRows.filter(function (r) { return referenceSelectable(r, st.grade); }), 'type_fa').forEach(function (t) { if (out.indexOf(t) < 0) out.push(t); });
      return out.sort(function (a, b) { return a.localeCompare(b, 'fa'); });
    }

    function filterPanel() {
      var scrim = el('div', {class: 'ref-filter-scrim'});
      scrim.addEventListener('click', function (e) { if (e.target === scrim) { /* فیلتر تا تأیید باز می‌ماند */ } });
      var popup = el('div', {class: 'ref-filter-popup', role: 'dialog', 'aria-label': 'فیلتر بانک سؤال مرجع'});
      var ph = el('div', {class: 'ref-filter-head'});
      ph.appendChild(el('strong', {class: 'grow', text: 'فیلتر بانک سؤال مرجع'}));
      var ans = el('button', {class: 'chip ref-answer-chip' + (st.includeAnswer ? ' on' : ''), type: 'button', text: (st.includeAnswer ? '✓ ' : '+ ') + 'افزودن پاسخ', title: 'افزودن پاسخ', onclick: function () { st.includeAnswer = !st.includeAnswer; draw(); }});
      ph.appendChild(ans);
      ph.appendChild(el('button', {class: 'btn ref-confirm sm', type: 'button', text: 'تأیید', onclick: function () { st.filterOpen = false; st.page = 0; load(); }}));
      ph.appendChild(el('button', {class: 'x refbank-close', type: 'button', title: 'بستن بانک سؤال مرجع', 'aria-label': 'بستن بانک سؤال مرجع', text: '✕', onclick: closeBank}));
      popup.appendChild(ph);
      var body = el('div', {class: 'ref-filter-body'});
      if (st.loading) body.appendChild(el('div', {class: 'ref-loading', role: 'status', 'aria-label': 'در حال خواندن فهرست پایه‌ها'}, [el('span', {class: 'ref-spinner'})]));
      if (st.error) body.appendChild(el('div', {class: 'alert warn', text: st.error}));
      if (st.missing) body.appendChild(el('div', {class: 'alert warn', text: 'فهرست این پایه هنوز بارگذاری نشده است.'}));
      var gs = [0]; for (var g = 1; g <= 12; g++) gs.push(g);
      body.appendChild(selectBox('پایه', gs, st.grade, gradeLabel, function (v) {
        st.grade = Number(v) || 0; st.track = ''; st.subject = ''; st.chapter = '';
        st.page = 0; st.picked = {}; st.includeAnswerById = {}; st.error = null; st.rows = []; st.details = {}; st.detailPending = {}; st.loading = false; st.missing = false; catalogLoadedGrade = null; draw();
      }));
      if (Number(st.grade) >= 10) body.appendChild(selectBox('رشته', [''].concat(trackOptions()), st.track, function (t) { return t || 'همهٔ رشته‌ها'; }, function (v) {
        st.track = v; st.subject = ''; st.chapter = ''; st.page = 0; st.picked = {};
        draw();
      }));

      body.appendChild(selectBox('درس', [''].concat(subjectOptions()), st.subject, function (x) { return x ? subjectDisplayLabel(st.grade, x) : 'همهٔ درس‌ها'; }, function (v) {
        st.subject = v; st.chapter = ''; st.page = 0; draw();
      }));
      body.appendChild(selectBox('فصل', [''].concat(chapterOptions()), st.chapter, function (x) { return x || 'همهٔ فصل‌ها'; }, function (v) {
        st.chapter = v; st.page = 0; draw();
      }));
      body.appendChild(selectBox('نوع سؤال', [''].concat(typeOptions()), st.type, function (x) { return x || 'همهٔ نوع‌ها'; }, function (v) {
        st.type = v; st.page = 0; draw();
      }));
      var ds = ['']; DIFF.forEach(function (_, i) { ds.push(String(i)); });
      body.appendChild(selectBox('دشواری', ds, st.difficulty, function (d) { return d === '' ? 'همهٔ سطح‌ها' : DIFF[Number(d)]; }, function (v) {
        st.difficulty = v; st.page = 0; draw();
      }));
      /* V369 — خواستهٔ کاربر: تصویردار/بدون تصویر */
      /* V377 — گزینهٔ «با تصویر» فقط سؤال‌هایی را می‌آورد که تصویر صورت سؤال دارند؛
         «تصویر گزینه» شمرده نمی‌شود (پیش‌تر سؤال‌هایی که فقط تصویر گزینه داشتند
         در فیلتر «با تصویر» می‌آمدند). */
      body.appendChild(selectBox('تصویر', ['', '1', 'option', '0'], st.image, function (v) {
        return v === '1' ? 'با تصویر سؤال' : v === 'option' ? 'با تصویر گزینه'
          : v === '0' ? 'بدون تصویر' : 'همه';
      }, function (v) { st.image = v; st.page = 0; draw(); }));
      /* V369 — خواستهٔ کاربر: تعداد نمایش در صفحه */
      body.appendChild(selectBox('تعداد در صفحه', [25, 50, 75, 100], st.size, function (v) {
        return fa(v) + ' سؤال';
      }, function (v) { st.size = Number(v) || 25; st.page = 0; draw(); }));
      popup.appendChild(body); scrim.appendChild(popup); card.appendChild(scrim);
    }

    /* V377 — «تصویر سؤال» از «تصویر گزینه» جدا شد.
       در فهرست پایهٔ دهم has_image همیشه false است و image_count صفر، ولی
       image_urls پر است؛ و در csv قدیمی image_urls شامل تصویر گزینه هم بود.
       پس: تعداد تصویرهای صورت سؤال از متن q_html (اگر رسیده باشد) شمرده می‌شود،
       وگرنه image_urls منهای option_images. */
    function rowImageCount(r) {
      if (!r) return 0;
      var opts = (r.option_images || []).filter(Boolean);
      var urls = (r.image_urls || []).filter(Boolean);
      if (r.q_html) {
        var inText = imgUrls(r.q_html).filter(function (u) { return opts.indexOf(u) < 0; });
        if (inText.length) return inText.length;
      }
      var rest = urls.filter(function (u) { return opts.indexOf(u) < 0; });
      if (rest.length) return rest.length;
      return Number(r.image_count) > 0 ? Number(r.image_count) : 0;
    }
    function hasImageRow(r) {
      return rowImageCount(r) > 0;
    }

    function filtered() {
      var s = String(st.query || '').toLowerCase();
      return st.rows.filter(function (r) {
        if (!referenceSelectable(r, st.grade)) return false;
        if (!rowMatchesTrack(r, st.track)) return false;
        if (st.subject && String(r.subject || '').trim() !== st.subject) return false;
        if (st.chapter && String(r.chapter || '').trim() !== st.chapter) return false;
        if (st.type && r.type_fa !== st.type) return false;
        if (st.difficulty !== '' && Number(r.difficulty) !== Number(st.difficulty)) return false;
        /* V377 — «با تصویر سؤال / با تصویر گزینه / بدون تصویر» */
        var imgN = rowImageCount(r);
        var optN = (r.option_images || []).filter(Boolean).length;
        if (st.image === '1' && imgN <= 0) return false;
        if (st.image === 'option' && optN <= 0) return false;
        if (st.image === '0' && (imgN > 0 || optN > 0)) return false;
        if (s) {
          var p = st.details[r.id], detailText = p ? plain(p.q_html || '') + ' ' + (p.options || []).join(' ') : '';
          if ((String(r.text || '') + ' ' + detailText).toLowerCase().indexOf(s) < 0) return false;
        }
        return true;
      });
    }
    function pickedRows() { return filtered().filter(function (r) { return st.picked[r.id]; }); }
    function rowGrade(r) { return Math.max(1, Math.min(12, Number(r.grade) || Number(st.grade) || 1)); }

    function loadDetails() {
      if (closed || st.filterOpen || st.loading) return;
      var generation = loadGeneration;
      /* V390 — خواستهٔ کاربر: در هر حالتی (پایهٔ تنها یا همه) فقط شناسه‌های همین
         صفحه خوانده می‌شود؛ بعد از صفحهٔ اول فقط یک صفحه جلوتر پیش‌بارگذاری می‌شود —
         نه کل پایه یک‌جا (کندی سایت) و نه حلقهٔ همهٔ صفحات. */
      var pageRows = filtered().slice(st.page * st.size, (st.page + 1) * st.size);
      var byGrade = {};
      pageRows.forEach(function (r) {
        if (st.details[r.id]) return;
        var g = rowGrade(r);
        (byGrade[g] = byGrade[g] || []).push(r.id);
      });
      Object.keys(byGrade).forEach(function (gk) {
        var g = Number(gk);
        if (st.detailPending[g]) return;
        st.detailPending[g] = true; draw();
        questionsFor(g, byGrade[gk]).then(function (all) {
          if (closed || generation !== loadGeneration || st.filterOpen) return;
          st.rows.forEach(function (r) { if (rowGrade(r) === g && all[String(r.id)]) st.details[r.id] = all[String(r.id)]; });
        }).catch(function (e) {
          if (closed || generation !== loadGeneration || st.filterOpen) return;
          /* V377 — خطای یک‌باره نباید چیزی را برای همیشه «خوانده‌شده» علامت بزند؛
             شناسه‌های نرسیده در st.details نیستند و تلاش بعدی خودکار تکرار می‌کند. */
          st.detailFailed = st.detailFailed || {};
          st.detailFailed[g] = true;
          st.error = 'بارگیری متن سؤال‌های پایه ' + fa(g) + ' ناموفق بود؛ «تلاش دوباره» را بزنید.';
        }).then(function () { if (!closed && generation === loadGeneration && !st.filterOpen) { st.detailPending[g] = false; draw(); } });
      });
      prefetchNext();
    }

    /* V370 — صفحهٔ بعد در زمان بی‌کاری خوانده می‌شود تا دکمهٔ «بعدی» فوری جواب دهد. */
    function idleRun(fn) {
      if (root.requestIdleCallback) root.requestIdleCallback(fn, {timeout: 2500});
      else setTimeout(fn, 1200);
    }
    /* V390 — فقط صفحهٔ بعد در زمان بی‌کاری خوانده می‌شود تا «بعدی» فوری جواب دهد؛
       در هر حالتی (با پایهٔ انتخاب‌شده هم) و فقط برای شناسه‌هایی که هنوز نرسیده‌اند. */
    function prefetchNext() {
      if (closed || st.filterOpen || st.loading) return;
      var generation = loadGeneration;
      var f = filtered(), start = (st.page + 1) * st.size;
      if (start >= f.length) return;
      var byGrade = {};
      f.slice(start, start + st.size).forEach(function (r) {
        if (st.details[r.id]) return;
        var g = rowGrade(r);
        (byGrade[g] = byGrade[g] || []).push(r.id);
      });
      idleRun(function () {
        if (closed || st.filterOpen || generation !== loadGeneration) return;
        Object.keys(byGrade).forEach(function (g) { questionsFor(Number(g), byGrade[g]); });
      });
    }

    function addRows(rows) {
      rows = rows.filter(function (r) { return referenceSelectable(r, st.grade); });
      if (!rows.length) { toast('سؤالی انتخاب نشده است.', 'err'); return; }
      var groups = {};
      rows.forEach(function (r) { var g = rowGrade(r); (groups[g] = groups[g] || []).push(r); });
      var tasks = Object.keys(groups).map(function (g) {
        return questionsFor(Number(g), groups[g].map(function (r) { return r.id; })).then(function (all) {
          return groups[g].map(function (r) { return all[String(r.id)] && referenceSelectable(r, Number(g)) && referenceSelectable(all[String(r.id)], Number(g)) ? draft(all[String(r.id)], answerOn(r)) : null; }).filter(Boolean);
        }).catch(function () { return []; });
      });
      Promise.all(tasks).then(function (groupsOut) {
        var out = []; groupsOut.forEach(function (list) { out = out.concat(list); });
        if (!out.length) { toast('محتوای سؤال‌ها در دسترس نیست.', 'err'); return; }
        if (append && root.SiteBuilder && root.SiteBuilder.addRefDrafts && root.SiteBuilder.addRefDrafts(out)) {
          bg.remove(); toast(fa(out.length) + ' سؤال به همین آزمون افزوده شد.', 'ok'); return;
        }
        S.go('builder', {refAdd: out}); bg.remove(); toast(fa(out.length) + ' سؤال به آزمون افزوده شد.', 'ok');
      });
    }

    function preview(r) {
      if (!referenceSelectable(r, st.grade)) { toast('این سؤال قرنطینه است و قابل انتخاب نیست.', 'err'); return; }
      questionsFor(rowGrade(r), [r.id]).then(function (all) {
        var p = all[String(r.id)];
        if (!p || !referenceSelectable(p, rowGrade(r))) { toast('محتوای این سؤال قابل انتخاب نیست.', 'err'); return; }
        var pbg = el('div', {class: 'modal-bg'});
        var pc = el('div', {class: 'modal wide refbank-preview math-rich'});
        mathCssOn();
        pbg.appendChild(pc); document.body.appendChild(pbg);
        pbg.addEventListener('click', function (e) { if (e.target === pbg) pbg.remove(); });
        pc.appendChild(el('div', {class: 'row'}, [el('h3', {class: 'grow', text: 'پیش‌نمایش سؤال'}), el('button', {class: 'x refbank-close', text: '✕', title: 'بستن', onclick: function () { pbg.remove(); }})]));
        pc.appendChild(el('div', {class: 'muted', style: 'font-size:12px', text: metaText(r)}));
        if (p.option_images === undefined) pc.appendChild(el('div', {class: 'alert warn', text: 'این شارد قدیمی است و اطلاعات تصویر گزینه‌ها را ندارد. پنجره را ببندید و دوباره باز کنید.'}));
        var qv = el('div', {class: 'ref-question-body'});
        if (p.q_html) { fillHtml(qv, p.q_html); }
        else richInto(qv, p.text || r.text || '');
        pc.appendChild(appendAttachmentImages(qv, p));
        appendOptions(pc, p);
        if (answerOn(r) && (p.answer_html || p.answer_text)) appendAnswer(pc, p);
        pc.appendChild(el('div', {class: 'row refbank-preview-actions'}, [
          el('button', {class: 'btn ref-bulk-add', text: '＋ افزودن به آزمون', onclick: function () { pbg.remove(); addRows([r]); }}),
          el('button', {class: 'btn light', text: 'بستن', onclick: function () { pbg.remove(); }})
        ]));
      }).catch(function (e) { toast('پیش‌نمایش ناموفق بود: ' + String(e.message || e), 'err'); });
    }
    /* V367 — «سطح» (درک و فهم، دانش و …) در شاردها با فیلد area می‌آید و
       فعلاً خالی است؛ وقتی داده برسد خودکار در همین ردیف دیده می‌شود.
       کلیدهای دیگر هم پذیرفته می‌شوند تا شارد آینده بی‌دردسر نمایش داده شود. */
    function levelOf(r) {
      return String((r && (r.area || r.area_fa || r.cognitive || r.level)) || '').trim();
    }
    function metaText(r) {
      var bits = ['پایه ' + fa(r.grade || st.grade || 1), subjectDisplayLabel(r.grade || st.grade, r.subject), r.chapter, r.type_fa, r.difficulty_fa];
      var lv = levelOf(r);
      if (lv) bits.push(lv);
      return bits.filter(Boolean).join(' · ');
    }
    function appendOptions(parent, p) {
      var rich = Array.isArray(p.option_html) && p.option_html.length === (p.options || []).length;
      (p.options || []).forEach(function (o, i) {
        var item = el('div', {class: 'ref-option'});
        /* V386 — گزینهٔ چندتصویری: HTML خودِ گزینه (متن و تصاویر به ترتیب منبع). */
        if (rich && p.option_html[i]) {
          item.appendChild(fillHtml(el('div', {class: 'ref-option-text'}), fa(i + 1) + ') ' + p.option_html[i]));
        } else {
          item.appendChild(richInto(el('div', {class: 'ref-option-text'}), fa(i + 1) + ') ' + String(o || '')));
          var u = (p.option_images || [])[i];
          if (u) item.appendChild(el('img', {src: u, alt: 'تصویر گزینه ' + fa(i + 1), loading: 'lazy'}));
        }
        parent.appendChild(item);
      });
    }
    function appendAnswer(parent, p) {
      if (!p.answer_html && !p.answer_text) return;
      var ans = el('details', {class: 'ref-answer-details'});
      ans.appendChild(el('summary', {text: 'پاسخ'}));
      var av = el('div', {class: 'ref-question-body'});
      if (p.answer_html) { fillHtml(av, p.answer_html); }
      else richInto(av, p.answer_text);
      ans.appendChild(av);
      /* Inline answer images are already rendered by fillHtml; do not append them again. */
      parent.appendChild(ans);
    }

    function results() {
      var content = el('div', {class: 'refbank-scroll'});
      if (st.loading) { content.appendChild(el('div', {class: 'ref-loading', role: 'status', text: 'در حال بارگیری سؤال‌ها…'})); return content; }
      if (st.error) content.appendChild(el('div', {class: 'alert warn'}, [el('span', {text: st.error}), el('button', {class: 'btn light sm', text: 'تلاش دوباره', onclick: function () { if (catalogLoadedGrade === st.grade) loadDetails(); else load(); }})]));
      var f = filtered(), pages = Math.max(1, Math.ceil(f.length / st.size));
      if (st.page >= pages) st.page = pages - 1;
      var slice = f.slice(st.page * st.size, (st.page + 1) * st.size);
      if (!slice.length) content.appendChild(S.emptyBox('🏛', st.missing ? 'فهرست این پایه هنوز بارگذاری نشده است.' : 'سؤالی با این فیلترها پیدا نشد.'));
      slice.forEach(function (r) {
        var detail = st.details[r.id];
        var cb = el('input', {type: 'checkbox', title: 'انتخاب', 'aria-label': 'انتخاب سؤال'}); cb.checked = !!st.picked[r.id];
        cb.addEventListener('change', function () { if (cb.checked) st.picked[r.id] = 1; else delete st.picked[r.id]; draw(); });
        var info = el('div', {class: 'ref-card-meta'});
        info.appendChild(cb);
        info.appendChild(el('span', {text: metaText(r)}));
        var item = el('article', {class: 'card ref-question-card'});
        item.appendChild(info);
        if (detail) {
          var qv = el('div', {class: 'ref-question-body'});
          if (detail.q_html) { fillHtml(qv, detail.q_html); }
          else richInto(qv, detail.text || r.text || '');
          item.appendChild(appendAttachmentImages(qv, detail));
          appendOptions(item, detail);
          if (answerOn(r)) appendAnswer(item, detail);
        } else if (st.detailPending[rowGrade(r)]) {
          /* V370 — جای اسپینر یک‌خانه، اسکلتون سه‌خطی: فهرست «کامل» به نظر می‌رسد. */
          item.appendChild(el('div', {class: 'ref-skel', role: 'status', 'aria-label': 'در حال بارگیری سؤال'}, [
            el('span', {class: 'ref-skel-line', style: 'width:92%'}),
            el('span', {class: 'ref-skel-line', style: 'width:74%'}),
            el('span', {class: 'ref-skel-line', style: 'width:47%'})
          ]));
        } else {
          /* V363 — سطر بی‌متن: راهنما، نه کارت سفید. */
          var rowText = String(r.text || '').trim();
          if (rowText) item.appendChild(richInto(el('div', {class: 'ref-question-body'}), safeSnippet(rowText, 220)));
          else item.appendChild(el('div', {class: 'ref-question-body', style: 'opacity:.7;font-size:12px',
            text: (st.detailFailed && st.detailFailed[rowGrade(r)]
              ? 'متن این سؤال در دسترس نیست؛ «پیش‌نمایش» را بزنید تا دوباره تلاش شود.'
              : 'متن این سؤال در فهرست این پایه نیست؛ «پیش‌نمایش» متن کامل را نشان می‌دهد.')}));
          /* V375 — اگر متن کامل هنوز نرسیده، دست‌کم تصویرهای همین سطر از فهرست نشان داده شود.
             پایه‌هایی که شارد صفحه‌ای ندارند فقط فهرست دارند و پیش‌تر کارتشان بی‌تصویر می‌ماند. */
          if (Array.isArray(r.image_urls) && r.image_urls.length) {
            var strip = el('div', {class: 'ref-rows-imgs'});
            r.image_urls.slice(0, questionImageLimit(r) === 17 ? 17 : 6).forEach(function (u) {
              if (u) strip.appendChild(el('img', {src: u, alt: 'تصویر سؤال', loading: 'lazy', class: 'ref-q-img',
                style: 'max-width:100%;height:auto;border-radius:10px;margin:6px 0'}));
            });
            if (strip.firstChild) item.appendChild(strip);
          }
        }
        var actions = el('div', {class: 'ref-card-actions'});
        actions.appendChild(el('button', {class: 'chip ref-answer-chip' + (answerOn(r) ? ' on' : ''), type: 'button', text: (answerOn(r) ? '✓ ' : '+ ') + 'افزودن پاسخ', title: 'افزودن پاسخ', onclick: function () { setAnswer(r); }}));
        actions.appendChild(el('button', {class: 'btn light sm', type: 'button', text: 'پیش‌نمایش', onclick: function () { preview(r); }}));
        actions.appendChild(el('button', {class: 'btn ref-bulk-add sm', type: 'button', text: '＋ افزودن به آزمون', onclick: function () { addRows([r]); }}));
        item.appendChild(actions); content.appendChild(item);
      });
      return content;
    }

    function draw() {
      card.innerHTML = ''; head();
      var body = el('div', {class: 'refbank-content'});
      if (!st.filterOpen) body.appendChild(results());
      card.appendChild(body);
      if (st.filterOpen) filterPanel();
    }
    var loadGeneration = 0;
    function load() {
      // V424: opening or editing filters is strictly local, even on a cold/offline device.
      if (closed) return;
      if (st.filterOpen) { draw(); return; }
      if (catalogLoadedGrade === st.grade) { draw(); loadDetails(); return; }
      st.rows = []; st.details = {}; st.detailPending = {}; st.detailFailed = {};
      var generation = ++loadGeneration;
      st.loading = true; st.error = null; draw();
      var task = st.grade === 0 ? catalogAll() : catalog(st.grade, st.track).then(function (rows) {
        return {rows: Array.isArray(rows) ? rows : [], loaded: (rows && rows.length) ? [st.grade] : []};
      }).catch(function (e) { return {rows: [], loaded: [], error: String(e.message || e)}; });
      task.then(function (res) {
        if (closed || generation !== loadGeneration || st.filterOpen) return;
        catalogLoadedGrade = res.error ? null : st.grade;
        st.rows = res.rows || []; st.loaded = res.loaded || [];
        st.picked = {}; st.loading = false; st.missing = !st.rows.length; st.error = res.error || null;
        st.note = null; draw(); if (!res.error) loadDetails();
      });
    }

    load();
  }

  root.RefBank = {selectionPolicyVersion: SELECTION_POLICY_VERSION, isSelectable: referenceSelectable, build: 'V367.1', open: open, base: BASE, catalog: catalog, questions: questions, draft: draft,
    mathJaxToTokens: mathJaxToTokens, questionsFor: questionsFor, _planParts: planParts};
})(window);
