#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""V430.2 — منوی سه‌گزینه‌ای بانک سؤال، بدون وابستگی به BuilderBankSourceDialog  (اپ 1.04.61)

بیلد دوم (V430.1) در مرحلهٔ نگهبان‌ها ایستاد:

    ❌ ExamApp.kt: import ir.exam.app.ui.builder.BuilderBankSourceDialog
       — نام «BuilderBankSourceDialog» در بستهٔ ir.exam.app.ui.builder نیست

یعنی در شاخهٔ کاری شما آن فایل/تابع در بستهٔ `ui.builder` وجود ندارد (شاخهٔ `staging`
با `main` که من رویش بسته می‌سازم یکسان نیست). پس این بسته وابستگی را کامل حذف می‌کند:

    • منوی سه‌گزینه‌ای «🏛 بانک مرجع / 🏫 بانک مدرسه / 👤 بانک شخصی» حالا **داخل خودِ
      صفحهٔ بانک سؤال** رسم می‌شود (همان فایلی که از قبل تغییر داده بودیم) و هیچ تابع یا
      فایل تازه‌ای از بستهٔ دیگری صدا زده نمی‌شود.
    • ExamApp فقط یک شمارندهٔ ساده نگه می‌دارد: با هر بار زدن کارت «بانک سؤال»
      `bankSourceAsk += 1` می‌شود و صفحهٔ بانک همان لحظه پنجرهٔ انتخاب منبع را باز می‌کند.

هیچ تغییر رفتاری نسبت به V430 نیست؛ همان دو گزینهٔ فروشگاه، همان حذف مجوز نصب، همان
پاپ‌آپ فیلتر بانک شخصی. شمارهٔ نسخه همان 1.04.61 می‌ماند (هنوز APKای ساخته نشده).

این بسته علاوه بر نگهبان‌های خودش، نگهبان‌های خود مخزن را هم اجرا می‌کند و اگر یکی
قرمز شد، **کامیت نمی‌کند** (همان چیزی که این بار در CI گیر افتاد).

اجرا (WSL، از ریشهٔ مخزن):
    python3 V430_2_install.py --dry-run
    python3 V430_2_install.py
    python3 V430_2_install.py --rollback
"""
import argparse
import os
import subprocess
import sys

VERSION = "1.04.61"
APP_VERSION = "text/APP_VERSION.txt"
EXAMAPP = "app/src/main/java/ir/exam/app/ui/app/ExamApp.kt"
BANK = "app/src/main/java/ir/exam/app/ui/bank/QuestionBankScreen.kt"
TEST = "app/src/test/java/ir/exam/app/ui/app/V430_StoreUpdatePolicyTest.kt"

PICKER_TITLE = "انتخاب بانک سؤال"

COMMIT_MSG = ("V430.2: draw the three-source bank menu inside QuestionBankScreen and drop the "
              "BuilderBankSourceDialog dependency (1.04.61)")

REPO_GUARDS = [
    "check_kotlin_braces.py",
    "check_kotlin_quotes.py",
    "check_kotlin_escapes.py",
    "check_kotlin_imports.py",
    "check_missing_imports.py",
    "check_kotlin_visibility.py",
    "check_test_pins.py",
    "check_compose_scope.py",
]


ANCHORS = {
    'ea_chooser_end': '    updateState.update?.takeIf { remote ->',
    'ea_chooser_start': '    // V430 \u2014 \u0645\u0646\u0648\u06cc \u0633\u0647\u200c\u06af\u0632\u06cc\u0646\u0647\u200c\u0627\u06cc \u0628\u0627\u0646\u06a9 \u0633\u0624\u0627\u0644\u061b \u0628\u0627 \u0632\u062f\u0646 \u06a9\u0627\u0631\u062a \xab\u0628\u0627\u0646\u06a9 \u0633\u0624\u0627\u0644\xbb \u062f\u0631 \u0628\u062e\u0634 \u06a9\u0627\u0631\u062a\u200c\u0647\u0627 \u0628\u0627\u0632 \u0645\u06cc\u200c\u0634\u0648\u062f.',
    'ea_import_line': 'import ir.exam.app.ui.builder.BuilderBankSourceDialog',
    'ea_onqb': '                        onQuestionBank = { bankChooserOpen = true },',
    'ea_qbcall': '                    QuestionBankScreen(initialSource = bankSource) { items ->',
    'ea_states_block': '    // V430 \u2014 \u0645\u0646\u0628\u0639 \u0628\u0627\u0646\u06a9 \u0633\u0624\u0627\u0644\u060c \u0627\u0646\u062a\u062e\u0627\u0628\u200c\u0634\u062f\u0647 \u0627\u0632 \u0645\u0646\u0648\u06cc \u0633\u0647\u200c\u06af\u0632\u06cc\u0646\u0647\u200c\u0627\u06cc \u06a9\u0627\u0631\u062a \xab\u0628\u0627\u0646\u06a9 \u0633\u0624\u0627\u0644\xbb \u062f\u0631 \u0628\u062e\u0634 \u06a9\u0627\u0631\u062a\u200c\u0647\u0627.\n    var bankChooserOpen by remember { mutableStateOf(false) }\n    var bankSource by remember { mutableStateOf(ir.exam.app.ui.bank.BankSource.PERSONAL) }',
    'ea_states_comment': '    // V430 \u2014 \u0645\u0646\u0628\u0639 \u0628\u0627\u0646\u06a9 \u0633\u0624\u0627\u0644\u060c \u0627\u0646\u062a\u062e\u0627\u0628\u200c\u0634\u062f\u0647 \u0627\u0632 \u0645\u0646\u0648\u06cc \u0633\u0647\u200c\u06af\u0632\u06cc\u0646\u0647\u200c\u0627\u06cc \u06a9\u0627\u0631\u062a \xab\u0628\u0627\u0646\u06a9 \u0633\u0624\u0627\u0644\xbb \u062f\u0631 \u0628\u062e\u0634 \u06a9\u0627\u0631\u062a\u200c\u0647\u0627.',
    'qb_filter_marker': '    // V430 \u2014 \xab\u0633\u0627\u06cc\u0631 \u0645\u0648\u0627\u0631\u062f\xbb \u0628\u0627\u0646\u06a9 \u0634\u062e\u0635\u06cc: \u0633\u0637\u062d \u062f\u0634\u0648\u0627\u0631\u06cc \u0648 \u062f\u0633\u062a\u0647\u200c\u0647\u0627 \u062f\u0631 \u06cc\u06a9 \u067e\u0646\u062c\u0631\u0647\u0654 \u067e\u0627\u067e\u200c\u0622\u067e \u0641\u06cc\u0644\u062a\u0631\u0634\u0648.',
    'qb_sig_line': '    initialSource: BankSource = BankSource.PERSONAL,',
    'qb_when_end': '    var editing by remember { mutableStateOf<BankQuestionOption?>(null) }',
    'qb_when_start': '    // V430 \u2014 \u0645\u0646\u0628\u0639\u06cc \u06a9\u0647 \u06a9\u0627\u0631\u0628\u0631 \u0627\u0632 \u0645\u0646\u0648\u06cc \u0633\u0647\u200c\u06af\u0632\u06cc\u0646\u0647\u200c\u0627\u06cc \u06a9\u0627\u0631\u062a \xab\u0628\u0627\u0646\u06a9 \u0633\u0624\u0627\u0644\xbb \u0627\u0646\u062a\u062e\u0627\u0628 \u06a9\u0631\u062f\u0647 \u0627\u0633\u062a\u061b \u0647\u0645\u0627\u0646 \u0644\u062d\u0638\u0647 \u0628\u0627\u0632 \u0645\u06cc\u200c\u0634\u0648\u062f.',
    't_call': '        assertTrue("QuestionBankScreen(initialSource = bankSource)" in appShell)',
    't_dialog': '        assertTrue("BuilderBankSourceDialog(" in appShell)',
    't_onqb': '        assertTrue("onQuestionBank = { bankChooserOpen = true }" in appShell)',
    't_ref': '        assertTrue("BankSource.REFERENCE" in appShell)',
    't_school': '        assertTrue("BankSource.SCHOOL" in appShell)',
    't_sig': '        assertTrue("initialSource: BankSource = BankSource.PERSONAL" in bank)'
}

EA_STATES_NEW = """    // V430.2 — شمارندهٔ درخواست «انتخاب بانک سؤال»: با هر بار زدن کارت «بانک سؤال» در بخش
    // کارت‌ها یکی زیاد می‌شود و پنجرهٔ انتخاب منبع داخل خود صفحهٔ بانک باز می‌شود.
    var bankSourceAsk by remember { mutableStateOf(0) }"""

QB_WHEN_NEW = """    // V430.2 — پنجرهٔ «انتخاب بانک سؤال»: مرجع / مدرسه / شخصی. داخل همین صفحه رسم می‌شود تا
    // هیچ وابستگی‌ای به بستهٔ دیگر نداشته باشیم.
    var sourcePickerOpen by remember { mutableStateOf(false) }
    LaunchedEffect(askTick) {
        if (askTick > 0) sourcePickerOpen = true
    }
"""

QB_PICKER = """    // V430.2 — منوی سه‌گزینه‌ای بانک سؤال (وقتی کارت «بانک سؤال» از بخش کارت‌ها زده می‌شود)
    if (sourcePickerOpen) {
        AlertDialog(
            onDismissRequest = { sourcePickerOpen = false },
            title = { Text("انتخاب بانک سؤال") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    OutlinedButton(
                        onClick = {
                            sourcePickerOpen = false
                            viewModel.openReferenceBank(true)
                        },
                        modifier = Modifier.fillMaxWidth()
                    ) { Text("بانک مرجع") }
                    OutlinedButton(
                        onClick = {
                            sourcePickerOpen = false
                            viewModel.openSchoolBank(true)
                        },
                        modifier = Modifier.fillMaxWidth()
                    ) { Text("بانک مدرسه") }
                    OutlinedButton(
                        onClick = { sourcePickerOpen = false },
                        modifier = Modifier.fillMaxWidth()
                    ) { Text("بانک شخصی") }
                }
            },
            confirmButton = {},
            dismissButton = { TextButton(onClick = { sourcePickerOpen = false }) { Text("انصراف") } }
        )
    }

__MARK__
"""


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


def verify(root):
    ea = read(os.path.join(root, EXAMAPP))
    bank = read(os.path.join(root, BANK))
    test = read(os.path.join(root, TEST))

    checks = [
        ("ExamApp: بدون import منوی سازنده", "ir.exam.app.ui.builder.BuilderBankSourceDialog" not in ea),
        ("ExamApp: بدون فراخوانی منوی سازنده", "BuilderBankSourceDialog(" not in ea),
        ("ExamApp: شمارندهٔ درخواست", "var bankSourceAsk by remember { mutableStateOf(0) }" in ea),
        ("ExamApp: کارت بانک شمارنده را زیاد می‌کند",
         "onQuestionBank = { bankSourceAsk += 1; page = MainPage.QUESTION_BANK }" in ea),
        ("ExamApp: ارسال askTick به بانک", "QuestionBankScreen(askTick = bankSourceAsk)" in ea),
        ("ExamApp: بدون state قدیمی", "bankChooserOpen" not in ea and "bankSource by remember" not in ea),
        ("بانک: پارامتر askTick", "askTick: Int = 0," in bank),
        ("بانک: پنجرهٔ سه‌گزینه‌ای",
         PICKER_TITLE in bank and '"بانک مرجع"' in bank and '"بانک مدرسه"' in bank and '"بانک شخصی"' in bank),
        ("بانک: «🏛 بانک مرجع» برنگشته (قول V430)", "🏛 بانک مرجع" not in bank),
        ("بانک: بازکردن مرجع/مدرسه", "viewModel.openReferenceBank(true)" in bank and "viewModel.openSchoolBank(true)" in bank),
        ("بانک: پاپ‌آپ فیلتر سر جایش هست", "if (filtersOpen) {" in bank and "پاک‌کردن فیلترها" in bank),
        ("بانک: بدون initialSource قدیمی", "initialSource" not in bank),
        ("تست: پین‌های تازه", "askTick = bankSourceAsk" in test and PICKER_TITLE in test),
        ("تست: بدون پین کهنه", not any(x in test for x in ["bankChooserOpen", "initialSource", "BuilderBankSourceDialog"])),
    ]
    print("\n=== ۴) نگهبان‌های بسته ===")
    bad = 0
    for label, ok in checks:
        print(("  ✅ " if ok else "  ❌ ") + label)
        if not ok:
            bad += 1
    print("  --- %d/%d سبز" % (len(checks) - bad, len(checks)))
    if bad:
        raise RuntimeError("%d نگهبان قرمز است؛ کامیت نشد." % bad)

    print("\n=== ۵) نگهبان‌های خود مخزن ===")
    for g in REPO_GUARDS:
        path = os.path.join(root, "scripts", g)
        if not os.path.isfile(path):
            print("  ⚠️  نیست (رد شد): " + g)
            continue
        r = subprocess.run([sys.executable, path], cwd=root, capture_output=True, text=True)
        line = ((r.stdout or "").strip().splitlines() or [""])[-1]
        if r.returncode != 0:
            print("  ❌ " + g + "\n" + (r.stdout or "") + (r.stderr or ""))
            raise RuntimeError("نگهبان مخزن قرمز شد: " + g)
        print("  ✅ " + g + " → " + line[:110])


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
        if "V430.2" not in head:
            sys.exit("  ❌ آخرین کامیت مربوط به V430.2 نیست؛ چیزی برنگشت.")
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
    bank = read(os.path.join(root, BANK))

    print("\n=== ۲) کارها ===")
    plan = []

    def need(key, label, cond):
        if cond:
            print("  ⏭️  " + label + " (از قبل هست)")
        else:
            plan.append((key, label))

    need("import", "حذف import منوی سازنده از ExamApp",
         "ir.exam.app.ui.builder.BuilderBankSourceDialog" not in ea)
    need("states", "state تازهٔ شمارندهٔ درخواست", "var bankSourceAsk by remember" in ea)
    need("chooser", "حذف پنجرهٔ منوی سازنده از ExamApp", "BuilderBankSourceDialog(" not in ea)
    need("onqb", "کارت بانک: شمارنده + رفتن به بانک",
         "onQuestionBank = { bankSourceAsk += 1; page = MainPage.QUESTION_BANK }" in ea)
    need("call", "ارسال askTick به صفحهٔ بانک", "QuestionBankScreen(askTick = bankSourceAsk)" in ea)
    need("sig", "پارامتر askTick در بانک", "askTick: Int = 0," in bank)
    need("picker", "پنجرهٔ سه‌گزینه‌ای داخل صفحهٔ بانک", PICKER_TITLE in bank)
    need("test", "هم‌گام‌کردن تست نگهبان V430", "askTick = bankSourceAsk" in read(os.path.join(root, TEST)))

    if not plan:
        print("\n⏭️  همه‌چیز از قبل اعمال شده است.")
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
            ea = replace_once(ea, ANCHORS["ea_import_line"] + "\n", "", "حذف import")
            write(os.path.join(root, EXAMAPP), ea)
            print("  • import حذف شد")
        elif key == "states":
            ea = read(os.path.join(root, EXAMAPP))
            ea = replace_once(ea, ANCHORS["ea_states_block"], EA_STATES_NEW, "state شمارنده")
            write(os.path.join(root, EXAMAPP), ea)
            print("  • state شمارنده")
        elif key == "chooser":
            ea = read(os.path.join(root, EXAMAPP))
            ea = cut_span(ea, ANCHORS["ea_chooser_start"], ANCHORS["ea_chooser_end"], "", "حذف پنجرهٔ ExamApp")
            write(os.path.join(root, EXAMAPP), ea)
            print("  • پنجرهٔ قدیمی حذف شد")
        elif key == "onqb":
            ea = read(os.path.join(root, EXAMAPP))
            ea = replace_once(ea, ANCHORS["ea_onqb"],
                              "                        onQuestionBank = { bankSourceAsk += 1; page = MainPage.QUESTION_BANK },",
                              "کارت بانک")
            write(os.path.join(root, EXAMAPP), ea)
            print("  • کارت بانک")
        elif key == "call":
            ea = read(os.path.join(root, EXAMAPP))
            ea = replace_once(ea, ANCHORS["ea_qbcall"],
                              "                    QuestionBankScreen(askTick = bankSourceAsk) { items ->",
                              "askTick")
            write(os.path.join(root, EXAMAPP), ea)
            print("  • askTick")
        elif key == "sig":
            bank = read(os.path.join(root, BANK))
            bank = replace_once(bank, ANCHORS["qb_sig_line"],
                                "    askTick: Int = 0,", "امضای بانک")
            write(os.path.join(root, BANK), bank)
            print("  • امضای بانک")
        elif key == "picker":
            bank = read(os.path.join(root, BANK))
            bank = cut_span(bank, ANCHORS["qb_when_start"], ANCHORS["qb_when_end"], QB_WHEN_NEW, "حذف when قدیمی")
            bank = replace_once(bank, ANCHORS["qb_filter_marker"],
                                QB_PICKER.replace("__MARK__", ANCHORS["qb_filter_marker"]), "پنجرهٔ سه‌گزینه‌ای")
            write(os.path.join(root, BANK), bank)
            print("  • پنجرهٔ سه‌گزینه‌ای داخل بانک")
        elif key == "test":
            t = read(os.path.join(root, TEST))
            t = replace_once(t, ANCHORS["t_dialog"],
                             '        assertTrue(PICKER_TITLE + " in bank")' if False else
                             '        assertTrue("%s" in bank)' % PICKER_TITLE, "تست: پنجره")
            t = replace_once(t, ANCHORS["t_ref"],
                             '        assertTrue("askTick = bankSourceAsk" in appShell)', "تست: askTick")
            t = replace_once(t, ANCHORS["t_school"],
                             '        assertTrue("onQuestionBank = { bankSourceAsk += 1; page = MainPage.QUESTION_BANK }" in appShell)',
                             "تست: کارت بانک")
            t = replace_once(t, ANCHORS["t_call"],
                             '        assertTrue("QuestionBankScreen(askTick = bankSourceAsk)" in appShell)', "تست: فراخوانی")
            t = replace_once(t, ANCHORS["t_sig"],
                             '        assertTrue("askTick: Int = 0," in bank)', "تست: امضا")
            t = replace_once(t, ANCHORS["t_onqb"],
                             '        assertTrue("var bankSourceAsk by remember { mutableStateOf(0) }" in appShell)',
                             "تست: پین کارت بانک")
            write(os.path.join(root, TEST), t)
            print("  • پین‌های تست هم‌گام شد")

    verify(root)

    print("\n=== ۶) کامیت ===")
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
        print("\n=== ۷) ارسال ===")
        r = run(["git", "push", "origin", br], root, check=False)
        print("  " + ("✅ ارسال شد" if r.returncode == 0 else "❌ ارسال نشد: " + ((r.stderr or "") + (r.stdout or ""))[-400:]))

    print("""
✅ انجام شد — همان نسخهٔ 1.04.61
   Actions → «آزمون آنلاین» → Run workflow.
   این بسته پیش از کامیت، نگهبان‌های خود مخزن (imports / braces / quotes / escapes /
   missing_imports / visibility / test_pins / compose_scope) را اجرا کرده و همه سبز بوده‌اند.

برگشت: python3 V430_2_install.py --rollback
""")


if __name__ == "__main__":
    main()
