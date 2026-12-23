#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""V430.1 — رفع دو خطای کامپایل بیلد 1.04.61  (همان نسخهٔ 1.04.61)

بیلد اول V430 در GitHub Actions با دو خطا ایستاد:

    e: ExamApp.kt:905:32   Unresolved reference 'BuilderBankSourceDialog'
    e: AboutScreen.kt:53   Unresolved reference 'requestInstall'

علت‌ها (هر دو محدود و مشخص):

    ۱) در ExamApp منوی سه‌گزینه‌ای با «نام کامل» صدا زده شده بود
       (`ir.exam.app.ui.builder.BuilderBankSourceDialog(...)`). تابع در بستهٔ دیگری
       `internal` است و کاتلین آن را با نام کامل نمی‌بیند؛ باید import شود.

    ۲) در AboutScreen بلوک «نصب خودکار پس از دانلود» (LaunchedEffect) جا مانده بود و
       به `requestInstall` حذف‌شده اشاره می‌کرد.

هیچ تغییر رفتاری در این بسته نیست؛ فقط همین دو خط رفع می‌شود. شمارهٔ نسخه همان
1.04.61 می‌ماند، چون هیچ APK‌ای از 1.04.61 ساخته نشده است.

اجرا (WSL، از ریشهٔ مخزن):
    python3 V430_1_install.py --dry-run
    python3 V430_1_install.py
    python3 V430_1_install.py --rollback
"""
import argparse
import os
import subprocess
import sys

VERSION = "1.04.61"
APP_VERSION = "text/APP_VERSION.txt"
EXAMAPP = "app/src/main/java/ir/exam/app/ui/app/ExamApp.kt"
ABOUT = "app/src/main/java/ir/exam/app/ui/update/AboutScreen.kt"

COMMIT_MSG = ("V430.1: fix 1.04.61 build - import BuilderBankSourceDialog and drop the leftover "
              "auto-install effect in AboutScreen")

# نام‌هایی که باید کاملاً از کد رفته باشند (بقایای مسیر نصب APK)
GONE = ["requestInstall", "openInstaller", "updateInstallLauncher", "latestApkPath", "onBrowserFallback"]


ANCHORS = {
    'ab_leftover': '    LaunchedEffect(state.autoInstallPending, state.downloadedApkPath) {\n        val path = state.downloadedApkPath\n        if (state.autoInstallPending && path != null) {\n            viewModel.markAutoInstallHandled()\n            requestInstall(path)\n        }\n    }\n',
    'ea_fq_call': '        ir.exam.app.ui.builder.BuilderBankSourceDialog(',
    'ea_import_anchor': 'import ir.exam.app.ui.builder.ExamBuilderScreen',
    'ea_import_new': 'import ir.exam.app.ui.builder.BuilderBankSourceDialog'
}


def run(cmd, cwd, check=True):
    r = subprocess.run(cmd, cwd=cwd, capture_output=True, text=True)
    if check and r.returncode != 0:
        raise RuntimeError("%s\n%s\n%s" % (" ".join(cmd), r.stdout, r.stderr))
    return r


def read(p):
    with open(p, encoding="utf-8") as f:
        return f.read()


def write(p, text):
    os.makedirs(os.path.dirname(p) or ".", exist_ok=True)
    with open(p, "w", encoding="utf-8", newline="\n") as f:
        f.write(text)


def replace_once(text, old, new, label):
    if text.count(old) != 1:
        raise RuntimeError("متن نشانه برای «%s» %d بار پیدا شد (باید ۱ باشد)" % (label, text.count(old)))
    return text.replace(old, new, 1)


def cut_span(text, start, end, new, label):
    if text.count(start) != 1:
        raise RuntimeError("شروع بازهٔ «%s» یکتا نیست" % label)
    si = text.index(start)
    ei = text.find(end, si)
    if ei < 0:
        raise RuntimeError("انتهای بازهٔ «%s» پیدا نشد" % label)
    return text[:si] + new + text[ei:]


def scan(root):
    """همهٔ فایل‌های کاتلین اپ"""
    out = []
    for base, _dirs, files in os.walk(os.path.join(root, "app/src/main/java")):
        for name in files:
            if name.endswith(".kt"):
                out.append(os.path.join(base, name))
    return out


def verify(root):
    ea = read(os.path.join(root, EXAMAPP))
    ab = read(os.path.join(root, ABOUT))
    files = scan(root)
    leftovers = []
    for path in files:
        text = read(path)
        for name in GONE:
            if name in text:
                leftovers.append("%s → %s" % (os.path.basename(path), name))

    checks = [
        ("import تابع منوی بانک", "import ir.exam.app.ui.builder.BuilderBankSourceDialog" in ea),
        ("صدا‌زدن بدون نام کامل", "ir.exam.app.ui.builder.BuilderBankSourceDialog(" not in ea),
        ("فراخوانی ساده هست", "BuilderBankSourceDialog(" in ea),
        ("ExamApp: بدون requestInstall", "requestInstall" not in ea),
        ("ExamApp: بدون نصب مستقیم", "launchInstaller(" not in ea and "canRequestPackageInstalls()" not in ea),
        ("About: بلوک نصب خودکار حذف شد", "autoInstallPending" not in ab),
        ("About: بدون downloadedApkPath", "downloadedApkPath" not in ab),
        ("About: بدون requestInstall", "requestInstall" not in ab),
        ("About: دو گزینهٔ فروشگاه", "UpdateStore.MYKEY" in ab and "UpdateStore.BAZAAR" in ab),
        ("کل کد: بدون بقایای نصب APK", not leftovers),
        ("نسخهٔ 1.04.61", read(os.path.join(root, APP_VERSION)).strip() == VERSION),
    ]
    print("\n=== ۴) نگهبان‌ها ===")
    bad = 0
    for label, ok in checks:
        print(("  ✅ " if ok else "  ❌ ") + label)
        if not ok:
            bad += 1
    if leftovers:
        print("     بقایا: " + ", ".join(leftovers))
    print("  --- %d/%d سبز" % (len(checks) - bad, len(checks)))
    if bad:
        raise RuntimeError("%d نگهبان قرمز است؛ کامیت نشد." % bad)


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
        head = run(["git", "log", "-1", "--pretty=%s"], root).stdout
        if "V430.1" not in head:
            sys.exit("  ❌ آخرین کامیت مربوط به V430.1 نیست؛ چیزی برنگشت.")
        run(["git", "revert", "--no-edit", "HEAD"], root)
        print("  ✅ " + run(["git", "log", "-1", "--oneline"], root).stdout.strip())
        if a.no_push:
            print("\n--no-push: برگشت محلی است.")
        else:
            r = run(["git", "push", "origin", br], root, check=False)
            print("  " + ("✅ ارسال شد" if r.returncode == 0 else "⚠️ ارسال نشد: " + r.stderr[-200:]))
        return

    print("\n=== ۱) وضعیت ===")
    run(["git", "fetch", "origin"], root, check=False)
    print("  نسخهٔ فعلی: " + read(os.path.join(root, APP_VERSION)).strip())
    upstream = "origin/" + br
    behind = run(["git", "rev-list", "--count", "HEAD.." + upstream], root, check=False).stdout.strip()
    behind_n = int(behind) if behind.isdigit() else 0
    if behind_n > 0:
        sys.exit("  ❌ مخزن %d کامیت عقب‌تر است؛ اول git pull --ff-only و بعد دوباره اجرا کنید.\n" % behind_n)
    print("  شاخه هم‌گام با GitHub است ✅")

    ea = read(os.path.join(root, EXAMAPP))
    ab = read(os.path.join(root, ABOUT))

    print("\n=== ۲) کارها ===")
    plan = []

    def need(key, label, cond):
        if cond:
            print("  ⏭️  " + label + " (از قبل هست)")
        else:
            plan.append((key, label))

    need("import", "import تابع BuilderBankSourceDialog در ExamApp",
         "import ir.exam.app.ui.builder.BuilderBankSourceDialog" in ea)
    need("call", "صدا‌زدن تابع بدون نام کامل", "ir.exam.app.ui.builder.BuilderBankSourceDialog(" not in ea)
    need("about", "حذف بلوک «نصب خودکار» جا‌مانده در AboutScreen",
         "LaunchedEffect(state.autoInstallPending, state.downloadedApkPath)" not in ab)

    if not plan:
        print("\n⏭️  هر دو خطا از قبل رفع شده‌اند.")
        verify(root)
        return
    for op in plan:
        print("  ✅ " + op[1])
    if a.dry_run:
        print("\n--dry-run: هیچ فایلی نوشته نشد.")
        return

    print("\n=== ۳) اعمال ===")
    for key, label in plan:
        if key == "import":
            ea = read(os.path.join(root, EXAMAPP))
            ea = replace_once(ea, ANCHORS["ea_import_anchor"],
                              ANCHORS["ea_import_new"] + "\n" + ANCHORS["ea_import_anchor"],
                              "import منوی بانک")
            write(os.path.join(root, EXAMAPP), ea)
            print("  • import اضافه شد")
        elif key == "call":
            ea = read(os.path.join(root, EXAMAPP))
            ea = replace_once(ea, ANCHORS["ea_fq_call"],
                              "        BuilderBankSourceDialog(", "نام کامل → ساده")
            write(os.path.join(root, EXAMAPP), ea)
            print("  • فراخوانی ساده شد")
        elif key == "about":
            ab = read(os.path.join(root, ABOUT))
            ab = cut_span(ab, ANCHORS["ab_leftover"].split("\n")[0], "    LazyColumn(", "", "بلوک نصب خودکار")
            write(os.path.join(root, ABOUT), ab)
            print("  • بلوک نصب خودکار حذف شد")

    verify(root)

    print("\n=== ۵) کامیت ===")
    run(["git", "add", "-A"], root)
    r = run(["git", "commit", "-m", COMMIT_MSG], root, check=False)
    if r.returncode == 0:
        print("  " + run(["git", "log", "-1", "--oneline"], root).stdout.strip())
    else:
        print("  ❌ کامیت انجام نشد:\n" + (r.stdout or "") + (r.stderr or ""))
        sys.exit(1)

    if a.no_push:
        print("\n--no-push: کامیت محلی ماند.")
    else:
        print("\n=== ۶) ارسال ===")
        r = run(["git", "push", "origin", br], root, check=False)
        print("  " + ("✅ ارسال شد" if r.returncode == 0 else "❌ ارسال نشد: " + ((r.stderr or "") + (r.stdout or ""))[-400:]))

    print("""
✅ انجام شد — همان نسخهٔ 1.04.61
   Actions → «آزمون آنلاین» → Run workflow؛ این بار باید testDebugUnitTest و lintDebug و ساخت APK سبز شود.

برگشت: python3 V430_1_install.py --rollback
""")


if __name__ == "__main__":
    main()
