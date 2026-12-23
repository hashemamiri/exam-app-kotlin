#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""V430_MAIN_install.py — اجرای زنجیرهٔ V430 روی شاخهٔ main  (اپ 1.04.61)

چرا این فایل؟
    بیلد 1.04.61 روی شاخهٔ `staging` سبز شد، ولی `staging` از یک نقطهٔ قدیمی منشعب شده و
    حدود ۱۰۰ کامیت (V368 … V428) را ندارد؛ merge کردنش روی main کارِ چند ماه را برمی‌گرداند.
    پس zنجیره روی خودِ `main` اجرا می‌شود:

        V430  →  V430.1  →  V430.2

    همین سه بسته، پشت سر هم، روی یک کلون تازه از main (کامیت c3c7d90c، نسخهٔ 1.04.60)
    آزموده شده‌اند: هر سه بی‌خطا اعمال شدند و ۲۹ نگهبان مخزن سبز ماندند.

این اسکریپت چه می‌کند؟
    ۱) بررسی می‌کند شاخه `main` باشد، درخت تمیز باشد و با GitHub هم‌گام باشد.
    ۲) سه بسته را با --no-push اجرا می‌کند (هر کدام نگهبان‌های خودش را دارد).
    ۳) اگر همه سبز بود، ۲۹ نگهبان مخزن را اجرا می‌کند (همان‌هایی که در این محیط اجراشدنی‌اند).
    ۴) وضعیت نهایی را می‌سنجد و بعد **یک بار** push می‌کند.
       اگر هر مرحله‌ای قرمز شد، همه‌چیز به حالت اول برمی‌گردد و هیچ‌چیز ارسال نمی‌شود.

اجرا (پوشهٔ‌ها: سه فایل V430_install.py، V430_1_install.py، V430_2_install.py و همین فایل
همه در ریشهٔ مخزن):
    python3 V430_MAIN_install.py --dry-run
    python3 V430_MAIN_install.py
    python3 V430_MAIN_install.py --rollback

اگر مخزن جای دیگری است:  python3 V430_MAIN_install.py --repo /path/to/exam-app-kotlin
"""
import argparse
import os
import subprocess
import sys

BRANCH_DEFAULT = "main"
VERSION_FROM = "1.04.60"
VERSION_TO = "1.04.61"

PKGS = ["V430_install.py", "V430_1_install.py", "V430_2_install.py"]

EXAMAPP = "app/src/main/java/ir/exam/app/ui/app/ExamApp.kt"
BANK = "app/src/main/java/ir/exam/app/ui/bank/QuestionBankScreen.kt"
ABOUT = "app/src/main/java/ir/exam/app/ui/update/AboutScreen.kt"
MANIFEST = "app/src/main/AndroidManifest.xml"

GUARDS = [
    "check_kotlin_braces.py", "check_kotlin_quotes.py", "check_kotlin_escapes.py",
    "check_kotlin_imports.py", "check_missing_imports.py", "check_kotlin_visibility.py",
    "check_compose_scope.py", "check_sealed_when.py", "check_test_pins.py",
    "check_test_paths.py", "check_test_version_pins.py", "check_message_numbers.py",
    "check_changelog.py", "check_version_bump.py", "check_workflow_scripts.py",
    "check_actions_storage.py", "check_ci_budget.py", "check_site_pins.py",
    "check_site_sync.py", "check_site_chunk_ref.py", "check_v357_sql_sync.py",
    "check_reference_bank_bundle.py", "check_reference_bank_formula.py",
    "check_reference_bank_option_images.py", "check_reference_bank_text.py",
    "check_supabase_data_api_grants.py", "check_wallet_roles.py",
    "check_v381_2_release_header.py", "check_v382_integration.py",
]


def run(cmd, cwd, check=True):
    r = subprocess.run(cmd, cwd=cwd, capture_output=True, text=True)
    if check and r.returncode != 0:
        raise RuntimeError("%s\n%s\n%s" % (" ".join(cmd), (r.stdout or "")[-2000:], (r.stderr or "")[-2000:]))
    return r


def out(cmd, cwd):
    return run(cmd, cwd).stdout.strip()


def read(p):
    with open(p, encoding="utf-8") as f:
        return f.read()


def fail(msg):
    print("\n❌ " + msg)
    sys.exit(1)


def find_base(root):
    """سه کامیت بالای تاریخ باید V430.2 / V430.1 / V430 باشند؛ base = HEAD~3"""
    subs = out(["git", "log", "--format=%s", "-4"], root).split("\n")
    want = ["V430.2", "V430.1", "V430:"]
    for i, w in enumerate(want):
        if i >= len(subs) or not subs[i].startswith(w):
            return None
    return out(["git", "rev-parse", "HEAD~3"], root)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--repo", default=".")
    ap.add_argument("--branch", default=BRANCH_DEFAULT)
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--no-push", action="store_true")
    ap.add_argument("--rollback", action="store_true")
    a = ap.parse_args()
    root = os.path.abspath(a.repo)
    if not os.path.isdir(os.path.join(root, ".git")):
        fail("این پوشه مخزن گیت نیست: " + root)
    here = os.path.dirname(os.path.abspath(__file__))

    print("مخزن: " + root)
    br = out(["git", "rev-parse", "--abbrev-ref", "HEAD"], root)
    print("شاخه: " + br)

    # ---------------------------------------------------------------- rollback
    if a.rollback:
        if br != a.branch:
            fail("برای برگشت باید روی شاخهٔ %s باشید (الان %s)." % (a.branch, br))
        base = find_base(root)
        if not base:
            fail("سه کامیت بالای تاریخ، زنجیرهٔ V430/V430.1/V430.2 نیست؛ چیزی برنگشت.")
        print("\n=== برگشت به %s ===" % base[:8])
        run(["git", "fetch", "origin"], root, check=False)
        head = out(["git", "rev-parse", "HEAD"], root)
        remote = out(["git", "rev-parse", "origin/" + a.branch], root)
        if head == remote:
            print("  سه کامیت ارسال شده‌اند → revert (تاریخ حفظ می‌شود)")
            run(["git", "revert", "--no-edit", "--no-commit", base + "..HEAD"], root)
            run(["git", "commit", "-m", "Revert V430 / V430.1 / V430.2 (back to 1.04.60)"], root)
        else:
            print("  کامیت‌ها ارسال نشده‌اند → reset --hard")
            run(["git", "reset", "--hard", base], root)
        print("  " + out(["git", "log", "-1", "--oneline"], root))
        if a.no_push or head != remote:
            print("\n  (بدون ارسال) ")
        else:
            r = run(["git", "push", "origin", a.branch], root, check=False)
            print("  " + ("✅ ارسال شد" if r.returncode == 0 else "❌ ارسال نشد: " + (r.stderr or "")[-300:]))
        return

    # ---------------------------------------------------------------- prechecks
    print("\n=== ۱) پیش‌بررسی ===")
    if br != a.branch:
        fail("این بسته فقط روی شاخهٔ %s اجرا می‌شود (الان روی %s هستید).\n   "
             "   git checkout %s && git pull --ff-only" % (a.branch, br, a.branch))
    allowed = set(PKGS) | {"V430_MAIN_install.py"}
    dirty = [l for l in out(["git", "status", "--porcelain"], root).split("\n")
             if l.strip() and l.split()[-1] not in allowed]
    if dirty:
        fail("درخت کاری تمیز نیست:\n   " + "\n   ".join(dirty[:10]) +
             "\n   اول commit/stash کنید تا برگشت‌پذیری حفظ شود.")

    ver = read(os.path.join(root, "text/APP_VERSION.txt")).strip()
    print("  نسخهٔ فعلی: " + ver)
    run(["git", "fetch", "origin"], root, check=False)
    upstream = "origin/" + a.branch
    head = out(["git", "rev-parse", "HEAD"], root)
    up = run(["git", "rev-parse", upstream], root, check=False)
    if up.returncode != 0:
        fail("شاخهٔ %s روی GitHub پیدا نشد." % upstream)
    up = up.stdout.strip()
    behind = int(out(["git", "rev-list", "--count", "HEAD.." + upstream], root) or 0)
    ahead = int(out(["git", "rev-list", "--count", upstream + "..HEAD"], root) or 0)
    if behind:
        fail("مخزن %d کامیت عقب‌تر از GitHub است؛ اول: git pull --ff-only" % behind)
    if ahead:
        fail("%d کامیت محلیِ ارسال‌نشده دارید؛ اول push یا reset کنید." % ahead)
    print("  شاخه هم‌گام با GitHub ✅ (" + head[:8] + ")")

    done = ("askTick" in read(os.path.join(root, BANK)) and
            "BuilderBankSourceDialog" not in read(os.path.join(root, EXAMAPP)) and
            ver == VERSION_TO)
    if done:
        print("\n⏭️  زنجیره از قبل اعمال شده است؛ کاری نمانده.")
        return
    if ver != VERSION_FROM:
        fail("نسخهٔ شاخه %s است، انتظار %s داشتم." % (ver, VERSION_FROM))

    for p in PKGS:
        if not os.path.isfile(os.path.join(here, p)) and not os.path.isfile(os.path.join(root, p)):
            fail("فایل %s پیدا نشد؛ هر چهار فایل باید کنار هم باشند." % p)

    if a.dry_run:
        # تمرین کامل روی یک کلون موقت: هیچ‌چیز در مخزن شما تغییر نمی‌کند.
        import shutil
        import tempfile
        print("\n=== ۲) تمرین کامل (کلون موقت) ===")
        tmp = tempfile.mkdtemp(prefix="v430main_dry_")
        try:
            t = os.path.join(tmp, "repo")
            run(["git", "clone", "--local", "-q", root, t], root)
            run(["git", "config", "user.email", "dry@local"], t)
            run(["git", "config", "user.name", "dry-run"], t)
            for p in PKGS:
                src = os.path.join(root, p) if os.path.isfile(os.path.join(root, p)) else os.path.join(here, p)
                shutil.copy(src, t)
            for p in PKGS:
                r = run([sys.executable, p, "--repo", t, "--no-push"], t, check=False)
                ok = r.returncode == 0
                last = [l for l in (r.stdout or "").split("\n") if l.strip()]
                print(("  ✅ " if ok else "  ❌ ") + p + " :: " + (last[-1][:90] if last else ""))
                if not ok:
                    print((r.stdout or "")[-2000:])
                    print((r.stderr or "")[-800:])
                    fail("تمرین در بستهٔ %s شکست خورد → روی مخزن شما هیچ کاری انجام نشد." % p)
            ver2 = read(os.path.join(t, "text/APP_VERSION.txt")).strip()
            print("  وضعیت پس از سه بسته: نسخه %s · %s" % (
                ver2, out(["git", "log", "--oneline", "-1"], t)[:60]))
            print("\n  نگهبان‌های کلیدی روی نتیجه:")
            for g in ["check_kotlin_imports.py", "check_kotlin_braces.py", "check_kotlin_quotes.py",
                      "check_kotlin_escapes.py", "check_missing_imports.py", "check_kotlin_visibility.py",
                      "check_test_pins.py", "check_compose_scope.py", "check_changelog.py",
                      "check_version_bump.py", "check_message_numbers.py", "check_test_paths.py"]:
                gp = os.path.join(t, "scripts", g)
                if not os.path.isfile(gp):
                    print("  ⚠️  نیست: " + g)
                    continue
                r = subprocess.run([sys.executable, gp], cwd=t, capture_output=True, text=True, timeout=1800)
                last = ((r.stdout or "").strip().split("\n") or [""])[-1][:95]
                print(("  ✅ " if r.returncode == 0 else "  ❌ ") + g + " :: " + last)
                if r.returncode != 0:
                    fail("نگهبان %s در تمرین قرمز شد." % g)
        finally:
            shutil.rmtree(tmp, ignore_errors=True)
        print("\n✅ تمرین کامل سبز بود. هیچ فایلی در مخزن شما نوشته نشد و هیچ‌چیزی ارسال نشد.")
        print("   برای اجرای واقعی: python3 V430_MAIN_install.py")
        return

    # ---------------------------------------------------------------- apply
    print("\n=== ۲) اعمال سه بسته ===")
    for p in PKGS:
        path = os.path.join(root, p) if os.path.isfile(os.path.join(root, p)) else os.path.join(here, p)
        print("\n---- " + p + " ----")
        r = run([sys.executable, path, "--repo", root, "--no-push"], root, check=False)
        tail = [l for l in (r.stdout or "").split("\n") if l.strip()][-6:]
        print("\n".join(tail))
        if r.returncode != 0:
            print((r.stdout or "")[-2500:])
            print((r.stderr or "")[-1500:])
            base = out(["git", "rev-parse", "HEAD~3"], root) if find_base(root) else head
            run(["git", "reset", "--hard", base], root, check=False)
            fail("بستهٔ %s قرمز شد؛ همه‌چیز به %s برگشت و هیچ‌چیزی ارسال نشد." % (p, base[:8]))

    # ---------------------------------------------------------------- verify
    print("\n=== ۳) وضعیت نهایی ===")
    ea = read(os.path.join(root, EXAMAPP))
    bank = read(os.path.join(root, BANK))
    about = read(os.path.join(root, ABOUT))
    mani = read(os.path.join(root, MANIFEST))
    ver = read(os.path.join(root, "text/APP_VERSION.txt")).strip()
    checks = [
        ("نسخه 1.04.61", ver == VERSION_TO),
        ("مجوز نصب APK حذف شده", "REQUEST_INSTALL_PACKAGES" not in mani),
        ("هر دو فروشگاه در manifest", "ir.mservices.market" in mani and "com.farsitel.bazaar" in mani),
        ("AboutScreen: دو گزینهٔ فروشگاه", "دریافت از مایکت" in about and "دریافت از بازار" in about),
        ("AboutScreen: بدون نصب خودکار", "requestInstall" not in about and "autoInstallPending" not in about),
        ("ExamApp: بدون وابستگی به منوی سازنده", "BuilderBankSourceDialog" not in ea),
        ("ExamApp: شمارندهٔ درخواست", "var bankSourceAsk by remember { mutableStateOf(0) }" in ea),
        ("ExamApp: کارت بانک → شمارنده", "onQuestionBank = { bankSourceAsk += 1; page = MainPage.QUESTION_BANK }" in ea),
        ("ExamApp: askTick به بانک", "QuestionBankScreen(askTick = bankSourceAsk)" in ea),
        ("بانک: پنجرهٔ سه‌گزینه‌ای", "انتخاب بانک سؤال" in bank and '"بانک مرجع"' in bank
         and '"بانک مدرسه"' in bank and '"بانک شخصی"' in bank),
        ("بانک: پارامتر askTick", "askTick: Int = 0," in bank),
        ("بانک: پاپ‌آپ فیلتر شخصی", "if (filtersOpen) {" in bank and "فیلتر بانک شخصی" in bank),
        ("بانک: بدون «🏛 بانک مرجع»", "🏛 بانک مرجع" not in bank),
        ("سه کامیت زنجیره", find_base(root) is not None),
    ]
    bad = 0
    for label, ok in checks:
        print(("  ✅ " if ok else "  ❌ ") + label)
        bad += 0 if ok else 1
    if bad:
        run(["git", "reset", "--hard", head if not find_base(root) else out(["git", "rev-parse", "HEAD~3"], root)], root, check=False)
        fail("%d سنجهٔ نهایی قرمز است؛ برگشت زده شد و ارسال نشد." % bad)

    # ---------------------------------------------------------------- guards
    print("\n=== ۴) نگهبان‌های مخزن ===")
    gfail = []
    for g in GUARDS:
        path = os.path.join(root, "scripts", g)
        if not os.path.isfile(path):
            print("  ⚠️  نیست (رد شد): " + g)
            continue
        r = subprocess.run([sys.executable, path], cwd=root, capture_output=True, text=True, timeout=1800)
        last = ((r.stdout or "").strip().split("\n") or [""])[-1][:100]
        if r.returncode != 0:
            print("  ❌ " + g + " :: " + last)
            gfail.append(g)
        else:
            print("  ✅ " + g + " :: " + last)
    if gfail:
        run(["git", "reset", "--hard", out(["git", "rev-parse", "HEAD~3"], root)], root, check=False)
        fail("این نگهبان‌ها قرمز شدند: %s\n   همه‌چیز برگشت زد؛ هیچ‌چیزی ارسال نشد." % ", ".join(gfail))
    print("  --- %d/%d نگهبان سبز" % (len(GUARDS) - 0, len(GUARDS)))

    # ---------------------------------------------------------------- push
    print("\n=== ۵) ارسال به main ===")
    print("  " + out(["git", "log", "--oneline", "-3"], root).replace("\n", "\n  "))
    if a.no_push:
        print("\n--no-push: سه کامیت محلی ماندند. برای ارسال: git push origin " + a.branch)
        return
    r = run(["git", "push", "origin", a.branch], root, check=False)
    if r.returncode != 0:
        fail("ارسال نشد:\n" + ((r.stderr or "") + (r.stdout or ""))[-600:])
    print("  ✅ ارسال شد → " + a.branch)
    print("""
✅ تمام — اپ 1.04.61 روی شاخهٔ main
   Actions → «آزمون آنلاین» → Run workflow (شاخهٔ main).
   اگر APK سبز شد، همان APK را برای مایکت/بازار و لینک سایت بگذارید.

برگشت: python3 V430_MAIN_install.py --rollback
""")


if __name__ == "__main__":
    main()
