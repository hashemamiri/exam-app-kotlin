#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""V395.2 — رفع خطای «دسترسی از این دامنه مجاز نمی‌باشد» زرین‌پال در اپلیکیشن.

چرا این خطا می‌آید؟
    زرین‌پال (به الزام شاپرک) می‌خواهد نشانی صفحه‌ای که کاربر را به درگاه می‌فرستد
    (Referrer) با دامنهٔ ثبت‌شدهٔ درگاه یکی باشد. در وب، مرورگر این نشانی را می‌فرستد
    (چون از صفحهٔ سایت خودمان می‌رویم) و پرداخت انجام می‌شود. در اپ، لینک StartPay
    مستقیم در مرورگر باز می‌شود و Referrer خالی است ⇒ زرین‌پال تراکنش‌های اپلیکیشنی با
    ارجاع‌دهندهٔ خالی را مسدود می‌کند و همان صفحهٔ خطا را نشان می‌دهد.

چه کاری می‌کند؟
    ۱) یک صفحهٔ واسط سبک روی دامنهٔ خودمان می‌سازد: site/pay-go.html
    ۲) همان فایل را در گردش‌کار انتشار سایت اضافه می‌کند تا روی sb3.onlineexam.ir بالا بیاید.
    ۳) تابع پرداخت، لینک زرین‌پال را از این صفحه عبور می‌دهد
       (https://sb3.onlineexam.ir/pay-go.html?u=<StartPay>) تا Referrer درست شود.
    ۴) اگر ایراد رنگ کوتاه #fff در site.css مانده باشد، همان را هم درست می‌کند.
    ۵) نسخه را به 1.04.28 می‌برد و خط لیست تغییرات را اضافه می‌کند.
    هیچ تغییری در اپ اندروید لازم نیست (نصب APK تازه اجباری نیست).

اجرا (WSL، از ریشهٔ مخزن):
    python3 V3952_install.py             # اعمال + کامیت + push
    python3 V3952_install.py --dry-run   # فقط بررسی
    python3 V3952_install.py --no-push   # اعمال و کامیت، بدون ارسال
    python3 V3952_install.py --rollback  # برگشت
"""
import argparse
import os
import re
import shutil
import subprocess
import sys

VERSION = "1.04.28"

APP_VERSION = "text/APP_VERSION.txt"
CHANGELOG = "text/CHANGELOG_FA.txt"
SITE_YML = ".github/workflows/site.yml"
SITE_CSS = "site/src/site.css"
FUNCTION = "supabase/functions/wallet-payment/index.ts"
PAY_GO = "site/pay-go.html"
BACKUP = ".v3952.bak"

CHANGELOG_BLOCK = """V398 (اپ 1.04.28 و سایت) — رفع خطای «دسترسی از این دامنه مجاز نمی‌باشد» زرین‌پال در اپ
- صفحهٔ واسط پرداخت روی دامنهٔ خود سایت ساخته شد (site/pay-go.html) و در انتشار سایت قرار گرفت.
- تابع پرداخت، لینک زرین‌پال را از این صفحه عبور می‌دهد تا «ارجاع‌دهنده» با دامنهٔ ثبت‌شدهٔ درگاه یکی شود؛ این همان دلیلی است که پرداخت در وب درست بود و در اپ خطا می‌داد.
- در استایل سایت، رنگ کوتاه #fff به #FFFFFF نوشته شد (قاعدهٔ نگهبان ظاهر سایت)؛ اگر نسخهٔ قبل را نصب نکرده باشید، این‌جا هم اصلاح می‌شود.
- هیچ تغییری در اپ اندروید، دیتابیس یا منطق کیف پول نیست؛ نصب APK تازه لازم نیست.
"""

COMMIT_MSG = "V395.2: serve ZarinPal checkout through our own domain (hop page) so app payments pass Shaparak referrer rule"

PAY_GO_HTML = r"""<!DOCTYPE html>
<html lang="fa" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<!-- V395.2 — صفحهٔ واسط پرداخت (Hop) روی دامنهٔ ثبت‌شدهٔ درگاه.
     چرا لازم است؟ زرین‌پال/شاپرک می‌خواهند نشانی صفحه‌ای که کاربر را به درگاه می‌فرستد
     (Referrer) با دامنهٔ ثبت‌شدهٔ درگاه یکی باشد. وقتی اپ مستقیماً لینک StartPay را باز
     می‌کند، مرورگر هیچ ارجاع‌دهنده‌ای نمی‌فرستد و زرین‌پال خطای «دسترسی از این دامنه مجاز
     نمی‌باشد» می‌دهد. حالا اپ ابتدا همین صفحه را روی دامنهٔ خودمان باز می‌کند و این صفحه
     کاربر را به درگاه می‌فرستد؛ در نتیجه Referrer = دامنهٔ ثبت‌شده.
     این فایل عمداً هیچ اسکریپت بیرونی و هیچ وابستگی‌ای ندارد. -->
<meta name="referrer" content="origin">
<title>در حال انتقال به درگاه پرداخت…</title>
<style>
  :root{color-scheme:light}
  *{box-sizing:border-box}
  body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#eef1f6;
       font-family:Vazirmatn,Tahoma,system-ui,-apple-system,sans-serif;color:#1b2230;padding:20px}
  .card{background:#FFFFFF;border:1px solid #e2e7f0;border-radius:20px;box-shadow:0 12px 36px rgba(16,26,54,.10);
        padding:26px 22px;max-width:420px;width:100%;text-align:center}
  h1{font-size:16px;margin:0 0 6px;font-weight:800}
  p{font-size:13px;line-height:1.9;color:#5d6779;margin:0 0 16px}
  .btn{display:inline-block;background:#0B2B4E;color:#FFFFFF;text-decoration:none;border-radius:12px;
       padding:13px 26px;font-weight:800;font-size:14px}
  .spin{width:34px;height:34px;border-radius:50%;border:3px solid #dfe4ee;border-top-color:#0B2B4E;
        margin:0 auto 14px;animation:sp 900ms linear infinite}
  @keyframes sp{to{transform:rotate(360deg)}}
  .err{display:none;color:#c92a2a;font-size:13px;line-height:1.9}
  .brand{margin-top:18px;font-size:11px;color:#97a1b3}
</style>
</head>
<body>
  <div class="card">
    <div class="spin" id="spin"></div>
    <h1>در حال انتقال به درگاه پرداخت</h1>
    <p>چند لحظه صبر کنید؛ اگر منتقل نشدید دکمهٔ زیر را بزنید.</p>
    <a class="btn" id="go" href="#">رفتن به درگاه پرداخت</a>
    <p class="err" id="err">نشانی پرداخت معتبر نیست. لطفاً به برنامه برگردید و دوباره تلاش کنید.</p>
    <div class="brand">پرداخت امن با کارت‌های عضو شتاب</div>
  </div>
<script>
(function () {
  // فقط میزبان‌های رسمی درگاه پذیرفته می‌شوند (جلوگیری از سوءاستفاده / بازکردن مسیر دلخواه)
  var ALLOWED = ['payment.zarinpal.com', 'sandbox.zarinpal.com'];
  var raw = '';
  try { raw = new URLSearchParams(location.search).get('u') || ''; } catch (e) { raw = ''; }
  var target = null;
  try {
    var parsed = new URL(raw);
    if (parsed.protocol === 'https:' && ALLOWED.indexOf(parsed.hostname) !== -1) target = parsed.href;
  } catch (e) { target = null; }

  var go = document.getElementById('go');
  if (!target) {
    document.getElementById('spin').style.display = 'none';
    document.getElementById('err').style.display = 'block';
    go.style.display = 'none';
    return;
  }
  go.setAttribute('href', target);
  // انتقال واقعی از یک صفحهٔ وب روی دامنهٔ خودمان؛ مرورگر «Referrer» را می‌فرستد.
  setTimeout(function () { location.replace(target); }, 250);
})();
</script>
</body>
</html>
"""

HOP_HELPER = """
/**
 * V395.2 — گذر از دامنهٔ خودمان برای پرداخت.
 * چرا؟ زرین‌پال/شاپرک می‌خواهند «ارجاع‌دهنده» (Referrer) با دامنهٔ ثبت‌شدهٔ درگاه یکی باشد.
 * اپ که لینک StartPay را مستقیم باز می‌کند، Referrer خالی می‌ماند و زرین‌پال صفحهٔ
 * «دسترسی از این دامنه مجاز نمی‌باشد» را نشان می‌دهد (وب سالم بود چون از صفحهٔ سایت می‌رفت).
 * راه‌حل رسمی: یک صفحهٔ واسط وب روی دامنهٔ پذیرنده. اپ این صفحه را باز می‌کند و صفحه،
 * کاربر را به درگاه می‌فرستد؛ در نتیجه Referrer درست می‌شود.
 * PAY_HOP_BASE (اختیاری) اگر تنظیم شود بر دامنهٔ callback مقدم است.
 */
function hopUrl(gatewayUrl: string, callback: string): string {
  const explicit = cleanUrl('PAY_HOP_BASE', env('PAY_HOP_BASE'));
  let base = explicit;
  if (!base) {
    try {
      base = new URL(callback).origin;
    } catch {
      base = '';
    }
  }
  if (!base) return gatewayUrl;
  const hop = base.replace(/\\/+$/, '') + '/pay-go.html';
  return `${hop}?u=${encodeURIComponent(gatewayUrl)}`;
}
"""

OLD_ZARINPAL_RETURN = ("      return { ok: true, authority, url: `https://payment.zarinpal.com/pg/StartPay/${authority}` };")
NEW_ZARINPAL_RETURN = """      const startPay = `https://payment.zarinpal.com/pg/StartPay/${authority}`;
      return { ok: true, authority, url: hopUrl(startPay, callback) };"""

OLD_CP = "          cp site/pay-return.html site_out/  # V335.39 — صفحهٔ بازگشت درگاه در ریشهٔ دامنه (پیش‌تر ۴۰۴/صفحهٔ فرود می‌شد)"
NEW_CP = OLD_CP + "\n          cp site/pay-go.html site_out/  # V395.2 — صفحهٔ واسط پرداخت (Referrer دامنهٔ ثبت‌شده)"

GW_TILE_FFF = "background:#fff;"
GW_TILE_WHITE = "background:#FFFFFF;"


def run(cmd, cwd, check=True):
    r = subprocess.run(cmd, cwd=cwd, capture_output=True, text=True)
    if check and r.returncode != 0:
        raise RuntimeError("%s\n%s\n%s" % (" ".join(cmd), r.stdout, r.stderr))
    return r


def read(path):
    with open(path, encoding="utf-8") as f:
        return f.read()


def write(path, text, made):
    os.makedirs(os.path.dirname(path) or ".", exist_ok=True)
    if os.path.isfile(path):
        bak = path + BACKUP
        if not os.path.isfile(bak):
            shutil.copy2(path, bak)
            made.append(bak)
    with open(path, "w", encoding="utf-8", newline="\n") as f:
        f.write(text)


def plan(root):
    """فهرست کارها؛ هر مورد یک دیکشنری با توضیح فارسی و تابع اجرا."""
    ops = []

    # ۱) صفحهٔ واسط
    p = os.path.join(root, PAY_GO)
    if os.path.isfile(p) and read(p) == PAY_GO_HTML:
        ops.append(("skip", "صفحهٔ واسط پرداخت از قبل هست"))
    else:
        ops.append(("file", "ساخت صفحهٔ واسط پرداخت: " + PAY_GO, p, PAY_GO_HTML))

    # ۲) گردش‌کار انتشار سایت
    p = os.path.join(root, SITE_YML)
    text = read(p)
    if "site/pay-go.html" in text:
        ops.append(("skip", "گردش‌کار سایت از قبل صفحهٔ واسط را کپی می‌کند"))
    elif OLD_CP in text:
        ops.append(("patch", "افزودن کپی صفحهٔ واسط به انتشار سایت", p, OLD_CP, NEW_CP))
    else:
        ops.append(("fail", "خط کپی pay-return.html در site.yml پیدا نشد"))

    # ۳) تابع پرداخت
    p = os.path.join(root, FUNCTION)
    text = read(p)
    if "function hopUrl(" in text:
        ops.append(("skip", "تابع پرداخت از قبل از صفحهٔ واسط استفاده می‌کند"))
    else:
        if OLD_ZARINPAL_RETURN not in text:
            ops.append(("fail", "خط بازگشت لینک زرین‌پال در تابع پرداخت پیدا نشد"))
        elif "async function requestGateway(" not in text:
            ops.append(("fail", "نقطهٔ درج تابع کمکی پیدا نشد"))
        else:
            ops.append(("insert", "افزودن تابع کمکی hopUrl به تابع پرداخت", p,
                        "async function requestGateway(", HOP_HELPER + "\nasync function requestGateway("))
            ops.append(("patch", "عبور لینک زرین‌پال از صفحهٔ واسط", p,
                        OLD_ZARINPAL_RETURN, NEW_ZARINPAL_RETURN))

    # ۴) ایراد رنگ کوتاه در CSS
    p = os.path.join(root, SITE_CSS)
    text = read(p)
    line = [ln for ln in text.splitlines() if ln.startswith(".gw-tile{")]
    if line and GW_TILE_FFF in line[0]:
        ops.append(("patch", "اصلاح رنگ کوتاه #fff در استایل سایت", p, line[0], line[0].replace(GW_TILE_FFF, GW_TILE_WHITE)))
    else:
        ops.append(("skip", "استایل سایت ایراد رنگ کوتاه ندارد"))

    # ۵) نسخه
    p = os.path.join(root, APP_VERSION)
    cur = read(p).strip()
    if cur == VERSION:
        ops.append(("skip", "شمارهٔ نسخه از قبل %s است" % VERSION))
    else:
        ops.append(("version", "شمارهٔ نسخه: %s → %s" % (cur, VERSION), p, VERSION + "\n"))

    # ۶) لیست تغییرات
    p = os.path.join(root, CHANGELOG)
    text = read(p)
    head = CHANGELOG_BLOCK.splitlines()[0]
    if text.startswith(head):
        ops.append(("skip", "خط اول لیست تغییرات از قبل همین است"))
    else:
        ops.append(("changelog", "افزودن بلوک لیست تغییرات نسخهٔ " + VERSION, p, CHANGELOG_BLOCK + "\n" + text))
    return ops


def apply_ops(root, ops, dry):
    made, changed = [], []
    for op in ops:
        kind = op[0]
        if kind == "skip":
            print("  ⏭️  " + op[1])
            continue
        if kind == "fail":
            print("  ❌ " + op[1])
            return None, None
        print("  ✅ " + op[1])
        if dry:
            continue
        if kind == "file":
            write(op[2], op[3], made)
        elif kind == "patch":
            path, old, new = op[2], op[3], op[4]
            text = read(path)
            if text.count(old) != 1:
                print("     ❌ متن نشانه %d بار پیدا شد (باید ۱ بار باشد): %s" % (text.count(old), path))
                return None, None
            write(path, text.replace(old, new, 1), made)
        elif kind == "insert":
            path, anchor, block = op[2], op[3], op[4]
            text = read(path)
            if text.count(anchor) != 1:
                print("     ❌ نقطهٔ درج %d بار پیدا شد: %s" % (text.count(anchor), path))
                return None, None
            write(path, text.replace(anchor, block, 1), made)
        elif kind in ("version", "changelog"):
            write(op[2], op[3], made)
        changed.append(op)
    return made, changed


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--repo", default=".")
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--no-push", action="store_true")
    ap.add_argument("--rollback", action="store_true")
    a = ap.parse_args()
    root = os.path.abspath(a.repo)
    if not os.path.isdir(os.path.join(root, ".git")):
        sys.exit("این پوشه مخزن گیت نیست: " + root)

    print("مخزن: " + root)
    br = run(["git", "rev-parse", "--abbrev-ref", "HEAD"], root).stdout.strip()
    print("شاخه: " + br)

    if a.rollback:
        print("\n=== برگشت ===")
        r = run(["git", "log", "-1", "--pretty=%s"], root)
        if "V395.2" in r.stdout:
            run(["git", "revert", "--no-edit", "HEAD"], root)
            pushed = run(["git", "push", "origin", br], root, check=False)
            print("  کامیت برگردانده شد" + ("" if pushed.returncode == 0 else " (push ناموفق: خودتان push کنید)"))
        for dirpath, _dirs, files in os.walk(root):
            if ".git" in dirpath:
                continue
            for f in files:
                if f.endswith(BACKUP):
                    src = os.path.join(dirpath, f)
                    dst = src[: -len(BACKUP)]
                    shutil.copy2(src, dst)
                    os.remove(src)
                    print("  بازگردانی: " + os.path.relpath(dst, root))
        print("\n✅ برگشت انجام شد.")
        return

    print("\n=== ۱) هم‌سان‌سازی با GitHub ===")
    run(["git", "fetch", "origin"], root, check=False)
    print("  نسخهٔ فعلی: " + read(os.path.join(root, APP_VERSION)).strip())

    print("\n=== ۲) بررسی کارها ===")
    ops = plan(root)
    dry = a.dry_run
    made, changed = apply_ops(root, ops, dry)
    if made is None:
        sys.exit("\n❌ کاری انجام نشد (هیچ فایلی تغییر نکرد).")

    if dry:
        print("\n--dry-run: هیچ فایلی نوشته نشد.")
        return

    print("\n=== ۳) کامیت ===")
    run(["git", "add", "-A"], root)
    r = run(["git", "commit", "-m", COMMIT_MSG], root, check=False)
    if r.returncode != 0:
        print("  (چیزی برای کامیت نبود: " + (r.stdout or r.stderr).strip().splitlines()[0] + ")")
    else:
        print("  " + run(["git", "log", "-1", "--oneline"], root).stdout.strip())

    if a.no_push:
        print("\n--no-push: کامیت محلی ماند.")
    else:
        print("\n=== ۴) ارسال به GitHub ===")
        run(["git", "push", "origin", br], root)
        print("  ✅ ارسال شد")

    print("""
✅ انجام شد. حالا چه می‌شود؟
   ۱) workflow «site» صفحهٔ واسط را روی دامنه منتشر می‌کند (۱ تا ۳ دقیقه).
   ۲) workflow «استقرار تابع پرداخت» تابع را با لینک واسط به‌روز می‌کند.

آزمون (بعد از سبز شدن هر دو):
   • در اپ: کیف پول → مبلغ → «ساخت سفارش پرداخت» → زرین‌پال
     باید ابتدا صفحهٔ «در حال انتقال به درگاه پرداخت» روی sb3.onlineexam.ir باز شود و
     بعد صفحهٔ پرداخت زرین‌پال بیاید (بدون خطای «دسترسی از این دامنه مجاز نمی‌باشد»).
   • در وب: همان مسیر قبلی؛ فقط یک صفحهٔ واسط کوتاه اضافه می‌شود.
   • اگر همچنان خطا دید، به پشتیبانی زرین‌پال بگویید: «دامنهٔ ثبت‌شدهٔ درگاه با دامنهٔ sb3
     یکی نیست» و دامنهٔ درست را در پنل تنظیم کنید.

برگشت: python3 V3952_install.py --rollback
""")


if __name__ == "__main__":
    main()
