#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""V395.3 — باگ خودمان: نگهبان «فهرست مجاز» نشانی صفحهٔ واسط پرداخت را رد می‌کرد.

چه شد؟
    در V395.2 تابع پرداخت، لینک زرین‌پال را از صفحهٔ واسط روی دامنهٔ خودمان عبور داد
    (…/pay-go.html?u=<StartPay>) تا «ارجاع‌دهنده» با دامنهٔ ثبت‌شده یکی شود.
    ولی هم وب و هم اپ یک نگهبان امنیتی دارند که فقط چند میزبان مشخص را مجاز می‌داند
    (payment.zarinpal.com، gateway.zibal.ir، idpay، میزبان Supabase) و دامنهٔ خودمان
    (sb3.onlineexam.ir) در آن فهرست نبود ⇒ پیام «نشانی درگاه در فهرست مجاز نیست.»

چه کاری می‌کند؟
    ۱) سایت: نگهبان سایت، نشانی صفحهٔ واسط را می‌پذیرد (با بررسی دقیق پارامتر u).
    ۲) اپ: همان استثنا در requireSafeCheckoutUrl اضافه می‌شود.
    ۳) نسخه 1.04.29 + خط لیست تغییرات.
توجه: برای اپ باید APK تازه نصب شود (نگهبان داخل اپ است)؛ وب فقط با انتشار سایت درست می‌شود.

اجرا (WSL، از ریشهٔ مخزن):
    python3 V3953_install.py             # اعمال + کامیت + push
    python3 V3953_install.py --dry-run   # فقط بررسی
    python3 V3953_install.py --no-push   # کامت محلی
    python3 V3953_install.py --rollback  # برگشت
"""
import argparse
import os
import shutil
import subprocess
import sys

VERSION = "1.04.29"
APP_VERSION = "text/APP_VERSION.txt"
CHANGELOG = "text/CHANGELOG_FA.txt"
ADMIN = "site/src/admin.js"
REPO_KT = "app/src/main/java/ir/exam/app/data/repository/SupabaseBillingRepository.kt"
BACKUP = ".v3953.bak"

CHANGELOG_BLOCK = """V399 (اپ 1.04.29 و سایت) — پذیرفتن صفحهٔ واسط پرداخت در نگهبان «فهرست مجاز»
- نگهبان نشانی پرداخت در وب و اپ، نشانی صفحهٔ واسط روی دامنهٔ خودمان (…/pay-go.html?u=<درگاه>) را هم مجاز می‌داند؛ پیش‌تر پیام «نشانی درگاه در فهرست مجاز نیست» می‌داد.
- بررسی امنیتی حفظ شد: نشانی داخل پارامتر u باید https و روی payment.zarinpal.com یا sandbox.zarinpal.com باشد.
- این تغییر برای وب بلافاصله با انتشار سایت اعمال می‌شود و برای اپ با نصب APK نسخهٔ 1.04.29.
- بدون تغییر در منطق کیف پول، دیتابیس یا تابع پرداخت.
"""

COMMIT_MSG = "V395.3: allow our own hop page (pay-go.html) in checkout URL allowlist (app + site)"

OLD_ADMIN = "          if (u.protocol !== 'https:' || !(h === 'payment.zarinpal.com' || h === 'gateway.zibal.ir' || h === 'idpay.ir' || /\\.idpay\\.ir$/.test(h) || h === sb)) throw new Error('نشانی درگاه در فهرست مجاز نیست.');"
NEW_ADMIN = """          // V395.3 — صفحهٔ واسط پرداخت روی دامنهٔ خودمان (…/pay-go.html?u=<درگاه>) هم مجاز است؛
          // زرین‌پال «ارجاع‌دهنده» را از دامنهٔ ثبت‌شده می‌خواهد و وب/اپ باید اول از این صفحه رد شوند.
          // پارامتر u باید https و روی میزبان رسمی زرین‌پال باشد (جلوگیری از بازکردن مسیر دلخواه).
          var hopTarget = '';
          try { hopTarget = u.searchParams.get('u') || ''; } catch (e2) { hopTarget = ''; }
          var isHop = h === location.hostname && /\\/pay-go\\.html$/.test(u.pathname) && /^https:\\/\\/payment\\.zarinpal\\.com\\//.test(hopTarget);
          if (u.protocol !== 'https:' || !(h === 'payment.zarinpal.com' || h === 'gateway.zibal.ir' || h === 'idpay.ir' || /\\.idpay\\.ir$/.test(h) || h === sb || isHop)) throw new Error('نشانی درگاه در فهرست مجاز نیست.');"""

OLD_KT_ALLOWED = """        val allowed = host == "payment.zarinpal.com" || host == "gateway.zibal.ir" ||
            host.endsWith(".idpay.ir") || host == "idpay.ir" || host == supabaseHost"""
NEW_KT_ALLOWED = """        // V395.3 — صفحهٔ واسط پرداخت روی دامنهٔ خودمان (…/pay-go.html?u=<درگاه>) هم مجاز است؛
        // زرین‌پال/شاپرک «ارجاع‌دهنده» را با دامنهٔ ثبت‌شده مقایسه می‌کنند و اپ باید اول از این
        // صفحهٔ وب رد شود (وگرنه Referrer خالی می‌ماند و درگاه پرداخت را رد می‌کند).
        val allowed = host == "payment.zarinpal.com" || host == "gateway.zibal.ir" ||
            host.endsWith(".idpay.ir") || host == "idpay.ir" || host == supabaseHost || isHopGatewayUri(uri)"""

KT_HELPER = '''    /**
     * V395.3 — آیا این نشانی، «صفحهٔ واسط پرداخت» روی دامنهٔ خودمان است؟ (…/pay-go.html?u=<درگاه>)
     *
     * چرا؟ زرین‌پال (به الزام شاپرک) «ارجاع‌دهنده» (Referrer) را با دامنهٔ ثبت‌شدهٔ درگاه مقایسه
     * می‌کند. اگر اپ مستقیم نشانی StartPay را باز کند، مرورگر هیچ ارجاع‌دهنده‌ای نمی‌فرستد و
     * پرداخت با پیام «دسترسی از این دامنه مجاز نمی‌باشد» رد می‌شود. پس تابع پرداخت، نشانی را از
     * صفحهٔ سبک روی دامنهٔ خودمان عبور می‌دهد و این‌جا فقط بررسی می‌کنیم که مقصد آن پارامتر
     * دقیقاً یک نشانی https روی میزبان رسمی زرین‌پال باشد (وگرنه مسیر دلخواه باز می‌شد).
     */
    private fun isHopGatewayUri(uri: URI): Boolean {
        if (!uri.path.orEmpty().endsWith("/pay-go.html")) return false
        val query = uri.rawQuery ?: return false
        val raw = query.split('&').firstOrNull { it.startsWith("u=") }?.substring(2) ?: return false
        val target = runCatching { java.net.URLDecoder.decode(raw, "UTF-8") }.getOrNull() ?: return false
        val inner = runCatching { URI(target) }.getOrNull() ?: return false
        val innerHost = inner.host?.lowercase() ?: return false
        return inner.scheme.equals("https", true) &&
            (innerHost == "payment.zarinpal.com" || innerHost == "sandbox.zarinpal.com")
    }

'''


def run(cmd, cwd, check=True):
    r = subprocess.run(cmd, cwd=cwd, capture_output=True, text=True)
    if check and r.returncode != 0:
        raise RuntimeError("%s\n%s\n%s" % (" ".join(cmd), r.stdout, r.stderr))
    return r


def read(p):
    with open(p, encoding="utf-8") as f:
        return f.read()


def write(p, text, made):
    if os.path.isfile(p):
        bak = p + BACKUP
        if not os.path.isfile(bak):
            shutil.copy2(p, bak)
            made.append(bak)
    with open(p, "w", encoding="utf-8", newline="\n") as f:
        f.write(text)


def plan(root):
    ops = []
    p = os.path.join(root, ADMIN)
    t = read(p)
    if "V395.3" in t:
        ops.append(("skip", "نگهبان سایت از قبل صفحهٔ واسط را می‌پذیرد"))
    elif OLD_ADMIN in t:
        ops.append(("patch", "سایت: پذیرفتن صفحهٔ واسط در نگهبان نشانی پرداخت", p, OLD_ADMIN, NEW_ADMIN))
    else:
        ops.append(("fail", "خط نگهبان نشانی پرداخت در site/src/admin.js پیدا نشد"))

    p = os.path.join(root, REPO_KT)
    t = read(p)
    if "isHopGatewayUri" in t:
        ops.append(("skip", "نگهبان اپ از قبل صفحهٔ واسط را می‌پذیرد"))
    elif OLD_KT_ALLOWED in t and "    private fun requireSafeCheckoutUrl(value: String) {" in t:
        ops.append(("patch", "اپ: پذیرفتن صفحهٔ واسط در فهرست مجاز", p, OLD_KT_ALLOWED, NEW_KT_ALLOWED))
        ops.append(("insert", "اپ: تابع کمکی بررسی صفحهٔ واسط", p,
                    "    private fun requireSafeCheckoutUrl(value: String) {",
                    KT_HELPER + "    private fun requireSafeCheckoutUrl(value: String) {"))
    else:
        ops.append(("fail", "بلوک allowed یا requireSafeCheckoutUrl در SupabaseBillingRepository.kt پیدا نشد"))

    p = os.path.join(root, APP_VERSION)
    cur = read(p).strip()
    if cur == VERSION:
        ops.append(("skip", "شمارهٔ نسخه از قبل %s است" % VERSION))
    else:
        ops.append(("version", "شمارهٔ نسخه: %s → %s" % (cur, VERSION), p, VERSION + "\n"))

    p = os.path.join(root, CHANGELOG)
    t = read(p)
    head = CHANGELOG_BLOCK.splitlines()[0]
    if t.startswith(head):
        ops.append(("skip", "خط اول لیست تغییرات از قبل همین است"))
    else:
        ops.append(("changelog", "افزودن بلوک لیست تغییرات " + VERSION, p, CHANGELOG_BLOCK + "\n" + t))
    return ops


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
        last = run(["git", "log", "-1", "--pretty=%s"], root).stdout
        if "V395.3" in last:
            run(["git", "revert", "--no-edit", "HEAD"], root)
            r = run(["git", "push", "origin", br], root, check=False)
            print("  کامیت برگردانده شد" + ("" if r.returncode == 0 else " (push ناموفق: خودتان push کنید)"))
        for dirpath, dirs, files in os.walk(root):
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

    print("\n=== ۱) وضعیت ===")
    run(["git", "fetch", "origin"], root, check=False)
    print("  نسخهٔ فعلی: " + read(os.path.join(root, APP_VERSION)).strip())

    print("\n=== ۲) کارها ===")
    ops = plan(root)
    made = []
    for op in ops:
        if op[0] == "skip":
            print("  ⏭️  " + op[1]); continue
        if op[0] == "fail":
            sys.exit("  ❌ " + op[1] + "\nهیچ فایلی تغییر نکرد.")
        print("  ✅ " + op[1])
        if a.dry_run:
            continue
        if op[0] == "patch":
            path, old, new = op[2], op[3], op[4]
            text = read(path)
            if text.count(old) != 1:
                sys.exit("     ❌ متن نشانه %d بار پیدا شد در %s" % (text.count(old), path))
            write(path, text.replace(old, new, 1), made)
        elif op[0] == "insert":
            path, anchor, block = op[2], op[3], op[4]
            text = read(path)
            if text.count(anchor) != 1:
                sys.exit("     ❌ نقطهٔ درج %d بار پیدا شد در %s" % (text.count(anchor), path))
            write(path, text.replace(anchor, block, 1), made)
        else:
            write(op[2], op[3], made)

    if a.dry_run:
        print("\n--dry-run: هیچ فایلی نوشته نشد.")
        return

    print("\n=== ۳) کامیت ===")
    run(["git", "add", "-A"], root)
    r = run(["git", "commit", "-m", COMMIT_MSG], root, check=False)
    print("  " + (run(["git", "log", "-1", "--oneline"], root).stdout.strip() if r.returncode == 0 else "چیزی برای کامیت نبود"))

    if a.no_push:
        print("\n--no-push: کامیت محلی ماند.")
    else:
        print("\n=== ۴) ارسال ===")
        run(["git", "push", "origin", br], root)
        print("  ✅ ارسال شد")

    print("""
✅ انجام شد.
   ۱) سایت با انتشار خودکار به‌روز می‌شود ⇒ خطای «فهرست مجاز» در وب همین حالا برطرف می‌شود.
   ۲) برای اپ: Actions → «آزمون آنلاین» → Run workflow تا APK نسخهٔ 1.04.29 ساخته شود،
      بعد آن را نصب کنید (نگهبان داخل اپ است و با APK قدیمی همان خطا را می‌دهد).

آزمون:
   • وب: کیف پول → مبلغ → «رفتن به درگاه امن» → زرین‌پال → باید صفحهٔ واسط و بعد درگاه بیاید.
   • اپ (با APK 1.04.29): همان مسیر.
برگشت: python3 V3953_install.py --rollback
""")


if __name__ == "__main__":
    main()
