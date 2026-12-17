#!/usr/bin/env python3
"""V138 — سازندهٔ سایت تک‌فایلی: site/index.html

همهٔ منابع (CSS/JS سایت، موتور پیش‌نمایش/چاپ assets/print و ویرایشگر فرمول
assets/formula_editor/formula.html، قلم‌ها) در یک فایل HTML تعبیه می‌شوند تا
سایت بدون سرور و بدون فایل جانبی باز شود. تصاویر اطلس (figure_atlas، ۲٫۳MB)
تعبیه نمی‌شوند و از GitHub Raw همین مخزن خوانده می‌شوند.

اجرا (از ریشهٔ مخزن):  python3 site/build_site.py
"""
import base64
import hashlib
import json
import os
import re
import sys
# V182 — کوچک‌سازی (rjsmin/rcssmin، Apache-2.0، در site/tools): فقط خروجی سایت؛ دارایی‌های اپ دست‌نخورده
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "tools"))
import rjsmin, rcssmin
MINIFY = os.environ.get("SITE_NO_MINIFY") != "1"
def min_js(src): return rjsmin.jsmin(src) if MINIFY else src
def min_css(src): return rcssmin.cssmin(src) if MINIFY else src

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ASSETS = os.path.join(ROOT, "app", "src", "main", "assets")
PRINT = os.path.join(ASSETS, "print")
WEB = os.path.join(PRINT, "web")
SITE = os.path.join(ROOT, "site")
# V392 — تصاویر اطلس از خودِ سایت سرو می‌شوند، نه از raw.githubusercontent.
# چرا: وابستگی زمان‌اجرا به «عمومی بودن مخزن» بود؛ با private شدن مخزن همهٔ تصاویر ۴۰۴ می‌شدند.
# فایل‌ها در site.yml به site_out/figure_atlas کپی می‌شوند و همان مسیر مطلق اینجا استفاده می‌شود.
ATLAS_BASE = "/figure_atlas/"
SUPABASE_URL = "https://eazwuyrymsvdkwckdpco.supabase.co"


def read(path):
    with open(path, encoding="utf-8") as f:
        return f.read()


def read_b64(path):
    with open(path, "rb") as f:
        return base64.b64encode(f.read()).decode("ascii")


def font_data_url(path):
    return "data:font/ttf;base64," + read_b64(path)


def load_order():
    """ترتیب دقیق CSS/JS از exam_print_renderer.html خوانده می‌شود (نه حدس)."""
    html = read(os.path.join(PRINT, "exam_print_renderer.html"))
    css = re.findall(r'<link rel="stylesheet" href="web/([^"]+)">', html)
    js = re.findall(r'<script src="web/([^"]+)"></script>', html)
    if not css or not js:
        sys.exit("exam_print_renderer.html: ترتیب بارگذاری پیدا نشد")
    return css, js


def js_string(s):
    """رشتهٔ JS امن برای قرارگرفتن داخل <script> صفحهٔ میزبان."""
    return json.dumps(s, ensure_ascii=False).replace("</", "<\\/").replace("<!--", "<\\!--")


def build_print_engine():
    css_files, js_files = load_order()
    fonts = {
        "/fonts/shabnam_regular.ttf": os.path.join(ROOT, "app/src/main/res/font/shabnam_regular.ttf"),
        "/fonts/sahel_regular.ttf": os.path.join(ROOT, "app/src/main/res/font/sahel_regular.ttf"),
        "/fonts/bnazanin.ttf": os.path.join(ASSETS, "fonts/bnazanin.ttf"),
        "/fonts/bnazanin_bold.ttf": os.path.join(ASSETS, "fonts/bnazanin_bold.ttf"),
    }
    parts = ['<!DOCTYPE html><html lang="fa" dir="rtl"><head><meta charset="UTF-8">',
             '<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">',
             '<title>آزمون‌ساز - پیش‌نمایش و چاپ</title>',
             # همان پرچم میزبانِ برنامه + پلِ چاپ از صفحهٔ والد (ExamPrintBridge اندروید → JS)
             '<script>window.__appHost = true; try { window.ExamPrintBridge = window.parent.__printBridge || null; } catch (e) {}'
             # V180.4 — چاپ بومی مرورگر پیش از آنکه webhost.js window.print را به پلِ سایت بازنویسی کند (Window.prototype.print در Chrome وجود ندارد)
             'window.__nativePrint = window.print;</script>']
    for name in css_files:
        css = read(os.path.join(WEB, name))
        for url, path in fonts.items():
            css = css.replace('url("%s")' % url, 'url("%s")' % font_data_url(path))
        parts.append("<style>%s</style>" % min_css(css))
    parts.append("</head><body>")
    for name in js_files:
        js = read(os.path.join(WEB, name))
        js = js.replace("'/figure_atlas/", "'" + ATLAS_BASE)
        parts.append("<script>%s</script>" % min_js(js))
        if name == "host_dom.js":
            parts.append("<script>document.write(window.__APP_HOST_DOM);</script>")
    parts.append("</body></html>")
    return "".join(parts)


def build_reportcard_engine():
    """V339 — موتور قالب‌های کارنامه: همان فایل اپ (assets/reportcard) با قلم سایت."""
    base = os.path.join(ASSETS, "reportcard")
    html = read(os.path.join(base, "reportcard.html"))
    css = read(os.path.join(base, "reportcard.css"))
    css = css.replace('url("/fonts/vazirmatn_regular.ttf") format(\'truetype\')', 'url("/fonts/Vazirmatn-400.woff2") format(\'woff2\')')
    css = css.replace('url("/fonts/vazirmatn_bold.ttf") format(\'truetype\')', 'url("/fonts/Vazirmatn-700.woff2") format(\'woff2\')')
    js = read(os.path.join(base, "reportcard.js"))
    html = html.replace('<link rel="stylesheet" href="reportcard.css">', "<style>%s</style>" % min_css(css))
    html = html.replace('<script src="reportcard.js"></script>', "<script>%s</script>" % min_js(js))
    if 'reportcard.css' in html or 'reportcard.js' in html:
        sys.exit("reportcard.html: جای‌گذاری موتور کارنامه انجام نشد")
    return html


def build_formula_engine():
    html = read(os.path.join(ASSETS, "formula_editor", "formula.html"))
    bridge = '<script>try { window.ExamEditorNative = window.parent.__formulaBridge || null; } catch (e) {}</script>'
    marker = '<meta charset="UTF-8">'
    if marker not in html:
        sys.exit("formula.html: <meta charset> پیدا نشد")
    html = html.replace(marker, marker + bridge, 1)
    # اسکریپت باقی‌ماندهٔ Cloudflare (cdn-cgi/challenge-platform) در وب درخواست بیرونی می‌زند؛ حذف می‌شود.
    html = re.sub(r"<script>\(function\(\)\{function c\(\)\{[^\n]*?cdn-cgi/challenge-platform[^\n]*?</script>", "", html, count=1)
    if "cdn-cgi/challenge-platform" in html:
        sys.exit("formula.html: اسکریپت cdn-cgi حذف نشد")
    return html


def main():
    tpl = read(os.path.join(SITE, "src", "template.html"))
    site_css = read(os.path.join(SITE, "src", "site.css"))
    # V312.1 — بار اول (دسکتاپ و گوشی) فقط هستهٔ صفحهٔ اول و ورود/ثبت‌نام (app.js + extras.js + mobile.js)
    # داخل index.html قرار می‌گیرد تا صفحهٔ اول بلافاصله باز شود؛ بقیهٔ بخش‌های سایت (سازندهٔ آزمون، استودیو،
    # پنل دانش‌آموز، تصحیح/مدیریت، مدرسه/بانک سؤال و اعلان وب) در فایل کش‌شدهٔ panels.<hash>.js قرار می‌گیرند
    # و در حین لاگین و پس از لاگین بارگذاری می‌شوند.
    # V325 — lock.js هم در بار اول می‌آید تا قفل میز کار پیش از باز شدن پنل‌ها فعال باشد
    site_js = read(os.path.join(SITE, "src", "app.js")) + "\n" + read(os.path.join(SITE, "src", "reportcard.js")) + "\n" + read(os.path.join(SITE, "src", "extras.js")) + "\n" + read(os.path.join(SITE, "src", "lock.js")) + "\n" + read(os.path.join(SITE, "src", "sync.js")) + "\n" + read(os.path.join(SITE, "src", "mobile.js"))
    panels_raw = (
        "window.__HEADER_SCHEMA = %s;\n" % read(os.path.join(ASSETS, "print", "header_settings_schema.json")).strip()
        + read(os.path.join(SITE, "src", "examtiming.js")) + "\n"
        + read(os.path.join(SITE, "src", "bankpick.js")) + "\n"
        + read(os.path.join(SITE, "src", "bankfacets.js")) + "\n"
        + read(os.path.join(SITE, "src", "refbank.js")) + "\n"
        + read(os.path.join(SITE, "src", "codegrade.js")) + "\n"
        + read(os.path.join(SITE, "src", "similarity.js")) + "\n"
        + read(os.path.join(SITE, "src", "code.js")) + "\n"
        + read(os.path.join(SITE, "src", "builder.js")) + "\n"
        + read(os.path.join(SITE, "src", "studio.js")) + "\n"
        + read(os.path.join(SITE, "src", "student.js")) + "\n"
        + read(os.path.join(SITE, "src", "admin.js")) + "\n"
        + read(os.path.join(SITE, "src", "school.js")) + "\n"
        + read(os.path.join(SITE, "src", "push.js")) + "\n"
        + "window.__PANELS_LOADED = true;\n"
    )
    # V181 — قلم وزیرمتن فقط از site/fonts/*.woff2 (V164، کش immutable)؛ نسخهٔ base64 (۱۳۵k) دیگر داخل index.html تکرار نمی‌شود
    vazir = "/* Vazirmatn: site/fonts/*.woff2 (see site.css) */"
    # V162 — سرعت: دو موتور سنگین (چاپ + فرمول ≈ ۵ مگابایت) دیگر داخل index.html نیستند؛
    # در فایل جداگانهٔ engines.<hash>.js می‌روند که فقط هنگام نیاز (چاپ/فرمول/سازنده) بارگذاری و
    # به‌خاطر hash در نام، برای همیشه کش می‌شود. صفحهٔ اصلی ≈ ۱ مگابایت.
    engines = "window.__ENGINES = {print: %s, formula: %s, reportcard: %s};" % (js_string(build_print_engine()), js_string(build_formula_engine()), js_string(build_reportcard_engine()))
    engines_b = engines.encode("utf-8")
    engines_hash = hashlib.sha256(engines_b).hexdigest()[:12]
    engines_name = "engines.%s.js" % engines_hash
    # V288 — سه نسخهٔ آخر موتور نگه داشته می‌شود تا تب‌های بازمانده پس از انتشار، ۴۰۴ نگیرند (فهرست در engines_keep.txt)
    keep_path = os.path.join(SITE, "engines_keep.txt")
    keep = []
    if os.path.exists(keep_path):
        keep = [l.strip() for l in open(keep_path, encoding="utf-8") if l.strip()]
    keep = [engines_name] + [k for k in keep if k != engines_name]
    keep = keep[:3]
    with open(keep_path, "w", encoding="utf-8") as f:
        f.write("\n".join(keep) + "\n")
    for old in os.listdir(SITE):
        if old.startswith("engines.") and old.endswith(".js") and old not in keep:
            os.remove(os.path.join(SITE, old))
    with open(os.path.join(SITE, engines_name), "wb") as f:
        f.write(engines_b)
    # V307 / ۱۲ — بانک آمادهٔ ابتدایی: همان فایل اپ (assets) در سایت تعبیه می‌شود تا دو نسخه جدا نشوند
    with open(os.path.join(ASSETS, "primary_bank.json"), encoding="utf-8") as bf:
        bank_json = json.dumps(json.loads(bf.read()), ensure_ascii=False, separators=(",", ":"))
    site_js = site_js.replace("/*__PRIMARY_BANK__*/null", bank_json)
    panels_raw = panels_raw.replace("/*__PRIMARY_BANK__*/null", bank_json)
    panels_b = min_js(panels_raw).encode("utf-8")
    panels_hash = hashlib.sha256(panels_b).hexdigest()[:12]
    panels_name = "panels.%s.js" % panels_hash
    pkeep_path = os.path.join(SITE, "panels_keep.txt")
    pkeep = []
    if os.path.exists(pkeep_path):
        pkeep = [l.strip() for l in open(pkeep_path, encoding="utf-8") if l.strip()]
    pkeep = [panels_name] + [k for k in pkeep if k != panels_name]
    pkeep = pkeep[:3]
    with open(pkeep_path, "w", encoding="utf-8") as f:
        f.write("\n".join(pkeep) + "\n")
    for old in os.listdir(SITE):
        if old.startswith("panels.") and old.endswith(".js") and old not in pkeep:
            os.remove(os.path.join(SITE, old))
    with open(os.path.join(SITE, panels_name), "wb") as f:
        f.write(panels_b)
    inline = "window.__ENGINES_URL = %s;\nwindow.__PANELS_URL = %s;" % (json.dumps("/" + engines_name), json.dumps("/" + panels_name))
    out = (tpl.replace("/*__SUPABASE_URL__*/", SUPABASE_URL)
              .replace("/*__VAZIR_CSS__*/", vazir)
              .replace("/*__SITE_CSS__*/", min_css(site_css))
              .replace("/*__ENGINES_JS__*/", inline)
              .replace("/*__SITE_JS__*/", min_js(site_js).replace("</script", "<\\/script")))
    for m in ("/*__SUPABASE_URL__*/", "/*__VAZIR_CSS__*/", "/*__SITE_CSS__*/", "/*__ENGINES_JS__*/", "/*__SITE_JS__*/"):
        if m in out:
            sys.exit("جای‌نگهدار جایگزین نشد: " + m)
    dest = os.path.join(SITE, "index.html")
    with open(dest, "w", encoding="utf-8") as f:
        f.write(out)
    print("site/index.html نوشته شد: %.1f MB — %s: %.1f MB" % (os.path.getsize(dest) / 1048576.0, engines_name, len(engines_b) / 1048576.0))
    # V282 — صفحه‌های ایستای «شرایط استفاده» و «حریم خصوصی» از منبع یکتا site/src/legal_fa.py
    sys.path.insert(0, os.path.join(SITE, "src"))
    import legal_fa
    legal_fa.write_pages(SITE)


if __name__ == "__main__":
    main()
