#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""V431 — نگهبان سایت: منوی سه‌گزینه‌ای بانک سؤال + پاپ‌آپ فیلتر بانک شخصی.

خواستهٔ کاربر (هم‌تراز با اپ 1.04.61):
  ۱) کارت «بانک سؤال» در سایت باید منوی سه‌گزینه‌ای «بانک مرجع / بانک مدرسه / بانک شخصی»
     بدهد و انتخاب کاربر همان لحظه بانک مربوط را باز کند.
  ۲) در بانک شخصی، دکمهٔ «بانک مرجع» نباشد و «سایر موارد» (دسته‌ها، سطح دشواری،
     پاک‌کردن فیلترها) داخل یک پنجرهٔ پاپ‌آپ فیلترشو باشد — هم در صفحهٔ بانک و هم در
     پنجرهٔ بانک شخصی سازندهٔ آزمون.

اجرا:  python3 scripts/check_v431_site_bank.py
"""
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
SCHOOL = ROOT / "site/src/school.js"
BUILDER = ROOT / "site/src/builder.js"
MOBILE = ROOT / "site/src/mobile.js"


def read(p):
    if not p.is_file():
        return None
    return p.read_text(encoding="utf-8")


def main() -> int:
    problems = []
    school, builder, mobile = read(SCHOOL), read(BUILDER), read(MOBILE)
    for name, text in (("school.js", school), ("builder.js", builder), ("mobile.js", mobile)):
        if text is None:
            print("check_v431_site_bank: FAIL — %s پیدا نشد" % name)
            return 1

    # ---- ۱) کارت «بانک سؤال» → منوی سه‌گزینه‌ای
    if "window.SiteSchool.bankChooser" not in mobile:
        problems.append("mobile.js: کارت «بانک سؤال» باید window.SiteSchool.bankChooser را صدا بزند")
    if "go('bank'); }]" in mobile and "bankChooser" not in mobile:
        problems.append("mobile.js: کارت بانک هنوز مستقیم به صفحهٔ بانک می‌رود")

    if "function bankChooser()" not in school:
        problems.append("school.js: تابع bankChooser نیست")
    for label in ("🏛 بانک مرجع", "🏫 بانک مدرسه", "👤 بانک شخصی"):
        if label not in school:
            problems.append("school.js: گزینهٔ «%s» در منوی سه‌گزینه‌ای نیست" % label)
    if "انتخاب بانک سؤال" not in school:
        problems.append("school.js: عنوان پنجرهٔ «انتخاب بانک سؤال» نیست")
    if "modal b-bank-source" not in school:
        problems.append("school.js: منو باید با همان دیالوگ آمادهٔ پروژه (b-bank-source) ساخته شود")
    if "S.go('bank')" not in school:
        problems.append("school.js: گزینهٔ بانک شخصی باید صفحهٔ بانک را باز کند")
    if "schoolBankDialog(null)" not in school:
        problems.append("school.js: گزینهٔ بانک مدرسه باید پنجرهٔ بانک مدرسه را باز کند")

    # ---- ۲) بانک شخصی: حذف «بانک مرجع» و پاپ‌آپ فیلتر
    if "async function bankPage(c)" not in school or "window.SiteSchool = {" not in school:
        problems.append("school.js: محدودهٔ bankPage پیدا نشد")
    else:
        page = school[school.index("async function bankPage(c)"):school.index("window.SiteSchool = {")]
        if "🏛 بانک مرجع" in page:
            problems.append("صفحهٔ بانک شخصی: دکمهٔ «🏛 بانک مرجع» باید حذف شده باشد")
        for needle, msg in (("فیلتر بانک شخصی", "پاپ‌آپ «فیلتر بانک شخصی»"),
                            ("پاک‌کردن فیلترها", "دکمهٔ «پاک‌کردن فیلترها»"),
                            ("filterBtn", "دکمهٔ «فیلترها»")):
            if needle not in page:
                problems.append("صفحهٔ بانک شخصی: %s نیست" % msg)
        if "پاک‌کردن فیلترها" in page and "cs.value = ''" not in page:
            problems.append("صفحهٔ بانک شخصی: «پاک‌کردن فیلترها» باید دسته و دشواری را صفر کند")

    if "async function openPersonalBank()" not in builder:
        problems.append("builder.js: openPersonalBank پیدا نشد")
    else:
        modal = builder[builder.index("async function openPersonalBank()"):]
        if "🏛 بانک مرجع" in modal:
            problems.append("پنجرهٔ بانک شخصی سازنده: دکمهٔ «بانک مرجع» باید حذف شده باشد")
        if "فیلتر بانک شخصی" not in modal or "پاک‌کردن فیلترها" not in modal:
            problems.append("پنجرهٔ بانک شخصی سازنده: پاپ‌آپ فیلتر نیست")
    if "RefBank.open({append: true})" not in builder:
        problems.append("builder.js: مسیر «بانک مرجع» در سازنده نباید حذف شود (فقط از بانک شخصی برداشته می‌شود)")

    if problems:
        print("check_v431_site_bank: FAIL")
        for p in problems:
            print("  • " + p)
        return 1
    print("check_v431_site_bank: PASS — منوی سه‌گزینه‌ای و پاپ‌آپ فیلتر بانک شخصی سالم است")
    return 0


if __name__ == "__main__":
    sys.exit(main())
