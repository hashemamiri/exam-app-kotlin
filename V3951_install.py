#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""V395.1 — رفع ایراد نگهبان ظاهر سایت (رنگ #fff) و اصلاح متن لیست تغییرات.

چه چیزی را عوض می‌کند؟
    ۱) تابع پرداخت (wallet-payment): اکشن تازهٔ providers فهرست درگاه‌های آماده را می‌دهد و
       درگاه انتخابی کاربر را می‌پذیرد — فقط اگر مجاز و پیکربندی‌شده باشد.
    ۲) اپ اندروید: در صفحهٔ کیف پول، چیپ‌های «زرین‌پال» و «زیبال» اضافه می‌شود؛ تا کاربر یکی را
       انتخاب نکند، دکمهٔ پرداخت کار نمی‌کند.
    ۳) پنل وب سایت: همان انتخاب، در کارت شارژ کیف پول.
    ۴) شمارهٔ نسخه به 1.04.27 می‌رود و بلوک لیست تغییرات هم به‌روز می‌شود تا نگهبان‌ها سبز باشند.

نکته: هیچ مرچنت/کلیدی داخل اپ یا سایت نوشته نمی‌شود؛ مرچنت زرین‌پال فقط در سکرت‌های سرور است
و پیش‌تر ثبت شد.

اجرا (در WSL، از ریشهٔ مخزن):
    python3 V3951_install.py            # اعمال + کامیت + push
    python3 V3951_install.py --dry-run  # فقط بررسی، بدون نوشتن
    python3 V3951_install.py --no-push  # اعمال و کامیت، بدون ارسال
    python3 V3951_install.py --rollback # برگرداندن همهٔ فایل‌های این بسته به حالت قبل
"""
import argparse
import base64
import json
import os
import shutil
import subprocess
import sys

PAYLOAD = json.loads(base64.b64decode(
    "eyJ2ZXJzaW9uIjogIjEuMDQuMjciLCAiY2hhbmdlbG9nX2Jsb2NrIjogIlYzOTcgKNin2b4gMS4wNC4yNyDZiCDYs9in24zY"
    "qikg4oCUINix2YHYuSDYp9uM2LHYp9ivINmG2q/Zh9io2KfZhiDYuNin2YfYsSDYs9in24zYqiDZiCDYqtmI2LbbjNitINiv"
    "2LHYs9iqINii24zaqdmGINiv2LHar9in2YfigIzZh9inXG4tINiv2LEg2KfYs9iq2KfbjNmEINm+2YbYrNix2YfZlCDYp9mG"
    "2KrYrtin2Kgg2K/Ysdqv2KfZh9iMINix2YbaryDaqdmI2KrYp9mH4oCM2YbZiNuM2LPbjOKAjNi02K/ZhyAoI2ZmZikg2KjZ"
    "hyDYtNqp2YQg2qnYp9mF2YQgKCNGRkZGRkYpINmG2YjYtNiq2Ycg2LTYr9ibINmG2q/Zh9io2KfZhiDCq9m+24zZhuKAjNmH"
    "2KfbjCDYs9in24zYqsK7INmH2YXbjNmGINix2Kcg2LHYryDaqdix2K/ZhyDYqNmI2K8uXG4tINiq2YjYtduM2YEg2KLbjNqp"
    "2YbigIzZh9inINiv2LEg2YTbjNiz2Kog2KrYutuM24zYsdin2Kog2KfYtdmE2KfYrSDYtNivOiDYotuM2qnZhuKAjNmH2Kcg"
    "2YTZiNqv2YjbjCDYsdiz2YXbjCDYstix24zZhuKAjNm+2KfZhCDZiCDYstuM2KjYp9mEINmH2LPYqtmG2K8gKNio2LHYr9in"
    "2LHbjCkuXG4tINmH24zahiDYqti624zbjNix24wg2K/YsSDYsdmB2KrYp9ixINm+2LHYr9in2K7YqtiMINiq2KfYqNi5INm+"
    "2LHYr9in2K7YqiDbjNinINiv24zYqtin2KjbjNizINmG24zYs9iq2Jsg2YHZgti3INi42KfZh9ixINmIINmF2KrZhi5cbiIs"
    "ICJwYXRjaGVzIjogW1sic2l0ZS9zcmMvc2l0ZS5jc3MiLCAiLmd3LXRpbGV7ZGlzcGxheTpmbGV4O2FsaWduLWl0ZW1zOmNl"
    "bnRlcjtnYXA6MTBweDtmbGV4OjEgMSAxNTBweDtwYWRkaW5nOjEwcHggMTJweDtib3JkZXI6MXB4IHNvbGlkIHZhcigtLWxp"
    "bmUpO2JvcmRlci1yYWRpdXM6MTRweDtiYWNrZ3JvdW5kOiNmZmY7Y3Vyc29yOnBvaW50ZXI7Zm9udDppbmhlcml0O2NvbG9y"
    "OmluaGVyaXR9IiwgIi5ndy10aWxle2Rpc3BsYXk6ZmxleDthbGlnbi1pdGVtczpjZW50ZXI7Z2FwOjEwcHg7ZmxleDoxIDEg"
    "MTUwcHg7cGFkZGluZzoxMHB4IDEycHg7Ym9yZGVyOjFweCBzb2xpZCB2YXIoLS1saW5lKTtib3JkZXItcmFkaXVzOjE0cHg7"
    "YmFja2dyb3VuZDojRkZGRkZGO2N1cnNvcjpwb2ludGVyO2ZvbnQ6aW5oZXJpdDtjb2xvcjppbmhlcml0fSJdLCBbInRleHQv"
    "Q0hBTkdFTE9HX0ZBLnR4dCIsICItINmH2LEg2K/Ysdqv2KfZhyDYqNinINii24zaqdmGINiu2YjYr9i0INmG2LTYp9mGINiv"
    "2KfYr9mHINmF24zigIzYtNmI2K86INmG2LTYp9mGINiq24zYsdmH2ZQg2LLYsduM2YbigIzZvtin2YQg2KjYpyDYrdix2YEg"
    "WiDZiCDZhNmI2LLbjOKAjNmH2KfbjCDYotio24wg2LLbjNio2KfZhC4iLCAiLSDZh9ixINiv2LHar9in2Ycg2KjYpyDYotuM"
    "2qnZhiDYsdiz2YXbjCDYrtmI2K/YtCDZhti02KfZhiDYr9in2K/ZhyDZhduM4oCM2LTZiNivICjZhNmI2q/ZiNuMINiy2LHb"
    "jNmG4oCM2b7Yp9mEINmIINiy24zYqNin2YTYjCDYqNix2K/Yp9ix24wg2Ygg2KjYr9mI2YYg2YHYp9uM2YQg2KrYtdmI24zY"
    "sduMKS4iXV0sICJuZXdfZmlsZXMiOiB7fX0="
).decode("utf-8"))

CHANGELOG = "text/CHANGELOG_FA.txt"
VERSION_FILE = "text/APP_VERSION.txt"
BACKUP_SUFFIX = ".v3951.bak"
COMMIT_MSG = "V395.1: fix site css color shorthand flagged by site pins guard"


def run(cmd, cwd=None, check=True):
    p = subprocess.run(cmd, cwd=cwd, shell=isinstance(cmd, str), text=True,
                       stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
    if check and p.returncode != 0:
        print(p.stdout)
        raise SystemExit("!! دستور شکست خورد: %s" % cmd)
    return p


def read(path):
    with open(path, encoding="utf-8") as f:
        return f.read()


def write(path, text):
    os.makedirs(os.path.dirname(path) or ".", exist_ok=True)
    with open(path, "w", encoding="utf-8", newline="\n") as f:
        f.write(text)


def plan(root):
    """همهٔ متن‌های نشانه باید دقیقاً یک بار باشند؛ خروجی: (فایل‌های تازه, مشکلات)"""
    planned, problems = {}, []
    for rel, old, new in PAYLOAD["patches"]:
        path = os.path.join(root, rel)
        if rel not in planned:
            if not os.path.isfile(path):
                problems.append("فایل پیدا نشد: " + rel)
                continue
            planned[rel] = read(path)
        count = planned[rel].count(old)
        if count != 1:
            problems.append("%s — نشانه %d بار پیدا شد (باید ۱ بار باشد)" % (rel, count))
            continue
        planned[rel] = planned[rel].replace(old, new, 1)
    for rel, content in PAYLOAD["new_files"].items():
        path = os.path.join(root, rel)
        if os.path.exists(path):
            if read(path) == content:
                continue
            problems.append("فایل تازه از قبل هست و متفاوت است: " + rel)
            continue
        planned[rel] = content
    return planned, problems


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--repo", default=os.getcwd())
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--no-push", action="store_true")
    ap.add_argument("--rollback", action="store_true")
    args = ap.parse_args()

    p = run(["git", "-C", args.repo, "rev-parse", "--show-toplevel"], check=False)
    if p.returncode != 0:
        raise SystemExit("!! این پوشه مخزن گیت نیست: %s" % args.repo)
    root = p.stdout.strip()
    branch = run(["git", "-C", root, "rev-parse", "--abbrev-ref", "HEAD"]).stdout.strip()
    print("مخزن:", root)
    print("شاخه:", branch)

    if args.rollback:
        names = [rel for rel, _o, _n in PAYLOAD["patches"]] + list(PAYLOAD["new_files"].keys())
        for rel in names:
            bak = os.path.join(root, rel + BACKUP_SUFFIX)
            target = os.path.join(root, rel)
            if os.path.exists(bak):
                shutil.copyfile(bak, target)
                os.remove(bak)
                print("  برگشت:", rel)
            elif rel in PAYLOAD["new_files"] and os.path.exists(target):
                os.remove(target)
                print("  حذف فایل تازه:", rel)
        print("\nبرای برگشت شمارهٔ نسخه: git checkout -- %s %s" % (VERSION_FILE, CHANGELOG))
        return 0

    if branch != "main":
        print("!! شاخهٔ فعلی main نیست. اول: git checkout main && git pull --ff-only")
        return 2

    print("\n=== ۱) هم‌سان‌سازی با GitHub ===")
    if run(["git", "-C", root, "fetch", "origin"], check=False).returncode != 0:
        print("!! fetch ناموفق؛ با نسخهٔ محلی ادامه می‌دهیم.")
    else:
        print(run(["git", "-C", root, "pull", "--ff-only", "origin", "main"], check=False).stdout.strip() or "(بدون تغییر)")

    cur_ver = read(os.path.join(root, VERSION_FILE)).strip()
    first_line = read(os.path.join(root, CHANGELOG)).splitlines()[0]
    print("\n=== ۲) وضعیت فعلی ===")
    print("  شمارهٔ نسخه فعلی:", cur_ver)
    print("  خط اول لیست تغییرات:", first_line[:90])
    if PAYLOAD["version"] in first_line:
        print("\nاین نسخه از قبل اعمال شده است؛ کاری لازم نیست.")
        return 0

    print("\n=== ۳) بررسی وصله‌ها ===")
    planned, problems = plan(root)
    if problems:
        print("❌ وصله‌ها با این مخزن نمی‌خوانند؛ هیچ فایلی تغییر نکرد:")
        for item in problems:
            print("   •", item)
        print("\nراه‌حل: git status را ببینید؛ اگر فایل‌ها دستی تغییر کرده‌اند، اول آن‌ها را برگردانید.")
        return 3
    print("  ✅ %d فایل سالم و قابل اعمال است" % len(planned))
    if args.dry_run:
        print("\n--dry-run: هیچ فایلی نوشته نشد.")
        return 0

    print("\n=== ۴) نوشتن تغییرات (با پشتیبان) ===")
    for rel in planned:
        target = os.path.join(root, rel)
        bak = target + BACKUP_SUFFIX
        if os.path.exists(target) and not os.path.exists(bak):
            shutil.copyfile(target, bak)
        write(target, planned[rel])
        print("  نوشته شد:", rel)

    print("\n=== ۵) نسخه و لیست تغییرات ===")
    write(os.path.join(root, VERSION_FILE), PAYLOAD["version"] + "\n")
    old_changelog = read(os.path.join(root, CHANGELOG))
    if not old_changelog.startswith(PAYLOAD["changelog_block"]):
        write(os.path.join(root, CHANGELOG), PAYLOAD["changelog_block"] + "\n" + old_changelog)
    print("  نسخه:", PAYLOAD["version"], "— بلوک تازه بالای لیست تغییرات اضافه شد")

    print("\n=== ۶) نگهبان‌های خود مخزن ===")
    ok = True
    checks = [("scripts/check_changelog.py", "لیست تغییرات")]
    for script, label in checks:
        r = run(["python3", script], cwd=root, check=False)
        last = (r.stdout.strip().splitlines() or [""])[-1]
        print("  [%s] %s — %s" % ("OK" if r.returncode == 0 else "FAIL", label, last[:120]))
        ok = ok and r.returncode == 0
    r = run(["python3", "scripts/check_version_bump.py"], cwd=root, check=False)
    last = (r.stdout.strip().splitlines() or [""])[-1]
    print("  [%s] نسخه نسبت به origin — %s" % ("OK" if r.returncode == 0 else "WARN", last[:120]))
    if shutil.which("node"):
        r = run(["node", "--check", "site/src/admin.js"], cwd=root, check=False)
        print("  [%s] نحو جاوااسکریپت سایت" % ("OK" if r.returncode == 0 else "FAIL"))
        ok = ok and r.returncode == 0
    else:
        print("  [--] node نصب نیست؛ بررسی نحو سایت رد شد (CI انجام می‌دهد)")

    if not ok:
        print("\n!! یکی از بررسی‌ها شکست خورد؛ فایل‌ها به حالت قبل برگشتند.")
        for rel in planned:
            bak = os.path.join(root, rel + BACKUP_SUFFIX)
            if os.path.exists(bak):
                shutil.copyfile(bak, os.path.join(root, rel))
                os.remove(bak)
            elif rel in PAYLOAD["new_files"]:
                os.remove(os.path.join(root, rel))
        run(["git", "-C", root, "checkout", "--", VERSION_FILE, CHANGELOG], check=False)
        return 4

    print("\n=== ۷) کامیت ===")
    # پشتیبان‌ها پیش از add پاک می‌شوند تا هرگز کامیت نشوند؛ فقط فایل‌های همین بسته add می‌شوند.
    for rel in planned:
        bak = os.path.join(root, rel + BACKUP_SUFFIX)
        if os.path.exists(bak):
            os.remove(bak)
    run(["git", "-C", root, "add", "--"] + list(planned.keys()) + [VERSION_FILE, CHANGELOG])
    r = run(["git", "-C", root, "commit", "-m", COMMIT_MSG], check=False)
    print((r.stdout.strip().splitlines() or [""])[0])

    if args.no_push:
        print("\n--no-push: برای ارسال: git push origin main")
        return 0

    print("\n=== ۸) ارسال به GitHub ===")
    r = run(["git", "-C", root, "push", "origin", "main"], check=False)
    print(r.stdout.strip() or "(بدون خروجی)")
    if r.returncode != 0:
        print("!! push ناموفق. git pull --rebase origin main و دوباره اجرا کنید.")
        return 5

    print("""
✅ انجام شد. پس از push چه می‌شود؟
   ۱) workflow «site» خودکار اجرا و سایت با استایل درست منتشر می‌شود.
   ۲) workflow «آزمون آنلاین»: نگهبان‌ها دیگر قرمز نمی‌شوند؛ اما انتشار APK نسخهٔ {v} دستی است.

پس از سبز شدن نگهبان‌ها و انتشار:
   • برای گرفتن APK نسخهٔ 1.04.27: Actions → «آزمون آنلاین» → Run workflow (انتشار دستی است)
   • در اپ: کیف پول → مبلغ → «ساخت سفارش پرداخت» → پنجرهٔ انتخاب درگاه با آیکن رسمی
   • در وب: کارت شارژ کیف پول → «رفتن به درگاه امن» → همان پنجره

""".replace("{v}", PAYLOAD["version"]))
    return 0


if __name__ == "__main__":
    sys.exit(main())
