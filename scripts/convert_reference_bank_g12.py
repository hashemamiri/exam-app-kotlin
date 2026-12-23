#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""V428 — ساخت بانک مرجع پایهٔ دوازدهم از فایل‌های HTML منبع (کاربر).

۱۸ فایل: ۱۶ فایل قالب اول (const FIG/DATA، از Drive) و دو فایل قالب دوم
(<script id="questions">/<script id="figs">: فیزیک (۳) و زیست‌شناسی (۳) تجربی).
فقط فایل می‌سازد؛ هیچ چیزی آپلود نمی‌شود و به شبکه وصل نمی‌شود.
خروجی قطعی است: همان فایل‌های منبع همیشه همان خروجی را می‌دهند.

  python3 scripts/convert_reference_bank_g12.py \\
      --src /mnt/c/Users/Hashem/Downloads/g12 \\
      --out /mnt/c/Users/Hashem/Downloads/publish_g12

سپس آپلود: scripts/upload_reference_bank.py --dir <out> (images → pages → index → catalog).
گزارش در <out>_report.txt نوشته می‌شود (بیرون از پوشهٔ آپلود).
"""
import argparse
import base64
import collections
import gc
import hashlib
import html
import json
import pathlib
import re
import struct
import sys
import unicodedata

GRADE = 12
ID_BASE = 428000000
PAGE_SIZE = 50
SHARD_MAX = 10000
DEFAULT_BASE = "https://azmoon-media.s3.ir-thr-at1.arvanstorage.ir/reference-bank/"

R, T, H, M = "ریاضی فیزیک", "علوم تجربی", "انسانی", "علوم و معارف اسلامی"
FOUR = [R, T, H, M]
SCI = [R, T]
HUM = [H, M]

# (slug, شناسهٔ محتوا، درس، track، eligible_tracks، تعداد رکورد هر فایل منبع، co/course منبع)
# نام shared_bank همان است که در refbank.js و ReferenceBankModels.kt ثبت شده است.
BANKS = [
    ("farsi3-g12", "5be1fc240ec99d99", "فارسی (۳)", "", FOUR, [6164], "فارسی (3)"),
    ("english3-g12", "0f8218bce31c7b6f", "انگلیسی (۳)", "", FOUR, [4805], "انگلیسی (3)"),
    ("health-g12", "b8c292674c44a981", "سلامت و بهداشت", "", FOUR, [1724], "سلامت و بهداشت"),
    ("dini3-g12", "788bdf95d11a680c", "دین و زندگی (۳)", "", SCI, [8629], "دین و زندگی (3)"),
    ("arabic3-g12", "bb5b087c9fdd0f6d", "عربی، زبان قرآن (۳)", "", SCI, [4660], "عربی،زبان قرآن(3)"),
    ("identity-g12", "1b501778dfbd5059", "هویت اجتماعی", "", SCI, [505], "هویت اجتماعی"),
    ("math3-science-g12", "fb3dd0d2ad7d329a", "ریاضی (۳)", T, [T], [9856, 4720], "ریاضی (3)"),
    ("dini3-humanities-g12", "fe1d38386d4a5632", "دین و زندگی (۳)", H, [H], [9675], "دین و زندگی (3)"),
    ("arabic3-humanities-g12", "794fcca926a3c58c", "عربی، زبان قرآن (۳)", H, [H], [6070], "عربی، زبان قرآن (3)"),
    ("philosophy2-g12", "024c9962c67fbfa7", "فلسفه (۲)", "", HUM, [4650], "فلسفه (2)"),
    ("mathstats3-g12", "21ad13ddc958c8ce", "ریاضی و آمار (۳)", "", HUM, [6173], "ریاضی و آمار (3)"),
    ("literary3-g12", "0f39af01bbde013d", "علوم و فنون ادبی (۳)", "", HUM, [6265], "علوم و فنون ادبی (3)"),
    ("history3-humanities-g12", "d93985a6b789d47f", "تاریخ (۳)", H, [H], [3290], "تاریخ (٣) ایران و جهان معاصر"),
    ("sociology3-humanities-g12", "c4d5cad719a65af3", "جامعه‌شناسی (۳)", H, [H], [3790], "جامعه شناسی (3)"),
    ("geography3-humanities-g12", "b219d84e0eb0d1d6", "جغرافیا (۳)", H, [H], [2803], "جغرافیا (٣) - چاپ١٤٠٢"),
    # قالب دوم؛ در انتها تا شناسهٔ بانک‌های پیشین جابه‌جا نشود.
    ("physics3-science-g12", "3428cc1e545fdf80", "فیزیک (۳)", T, [T], [14916], "فیزیک (3)"),
    ("biology3-science-g12", "8a67897ca8632971", "زیست‌شناسی (۳)", T, [T], [9180], "زیست شناسی (٣)"),
]

DIFFICULTY = {"آسان": 1, "متوسط": 2, "سخت": 3, "خیلی سخت": 4}
NOTE_TYPE = "درسنامه / نکته آموزشی"
# برچسب واقعی هر کد نوعِ پایگاه منبع. هر دو خروجی‌گیر جدول برچسب نادرست دارند
# (مثلاً همان کدِ کوتاه‌پاسخ را یکی «درسنامه» و دیگری «ترتیبی» می‌نویسد)؛ این
# فهرست از روی متن خود سؤال‌ها تعیین شده و برچسب‌هایش همان برچسب‌های اپ/سایت است.
CODE_TYPES = ["تستی", "تشریحی", NOTE_TYPE, "صحیح/غلط", "جای خالی", "دسته‌بندی", "کوتاه‌پاسخ", "سایر"]
# برچسب‌های قالب اول ← کد نوع. «تشریحی کوتاه» → «تشریحی» (تصمیم V360).
V1_CODES = {"تستی": 0, "تشریحی": 1, "تشریحی کوتاه": 1, "جای خالی": 2, "صحیح/غلط": 3,
            "کوتاه‌پاسخ": 4, "دسته‌بندی": 5, "درسنامه": 6, "مرتب‌سازی": 7}
# سطح دشواری قالب دوم (hard = ۱ تا ۴) به برچسب قالب اول.
HARD_LABELS = {"1": "آسان", "2": "متوسط", "3": "سخت", "4": "خیلی سخت"}
# دو شناسهٔ تصویر که در هیچ منبعی نیستند و فقط جای خالیِ چیدمان‌اند (ریاضی تجربی
# i=13826…13834؛ صورت هر نه سؤال بدون آن‌ها کامل است).
DECORATIVE_MISSING = {"fd944761869f136c4ad7", "7f8f424487f23ad4f453"}

W_EMPTY_STEM = "صورت سؤال در منبع خالی است؛ گزینه‌ها و کلید اصلی حفظ شده‌اند، اما نمره‌دهی خودکار غیرفعال است."
W_EMPTY_STEM_ESSAY = "صورت سؤال در منبع خالی است."
W_NO_CHOICES = "گزینه‌های این سؤال در منبع ثبت نشده‌اند؛ نمره‌دهی خودکار غیرفعال است."
W_KEY_EMPTY = "گزینهٔ درست در فایل منبع خالی است؛ نمره‌دهی خودکار غیرفعال است."
W_KEY_IMAGE = "تصویر گزینهٔ درست در فایل منبع وجود ندارد؛ نمره‌دهی خودکار غیرفعال است."
W_STEM_IMAGE = "بخشی از تصویرهای این سؤال در فایل منبع وجود ندارد."
W_ANSWER_IMAGE = "تصویری از پاسخ در فایل منبع وجود ندارد."
W_DISTRACTOR = "یکی از گزینه‌های نادرست در منبع خالی است."
# همان روال V427: سؤال تشریحیِ بی‌پاسخ برچسب نوعش را نگه می‌دارد و بالای صورتش یادداشت می‌گیرد.
W_NO_ANSWER = "پاسخ در منبع ثبت نشده؛ نیازمند بررسی دستی"
BLANK_OPTION = "(گزینهٔ خالی در منبع)"

# V428 — تصویرهای «تکه‌ای» (کوچک‌تر از مرز نمایش اپ/سایت) که پنهان می‌شدند و
# معنا داشتند (✓ ✗ ≃ ℝ ♀ ♂ واژه‌های خط‌خورده ...). کلید: ۱۶ رقم اول sha256 بایت‌ها.
# رشتهٔ خالی = تصویر سفید یا خط تزئینی که حذف می‌شود.
GLYPHS = {
    '00cac14013926902': '②', '03d49d3d38532870': '✓', '04e43e5b813b9176': '(HOP)',
    '09f23f27cfe5ac8c': '①', '0a3fd672d83019c4': '≃', '0ae222e0434a2bba': 'د̸ِ',
    '0b508e1d5e8fb3c7': '(+)', '101bad7fce477aef': '✓', '125932813afb6eee': '(۰/۵)',
    '17a39f8bc0617108': '□ □ □', '1b3b1557f379268b': '✓', '1c00ffc8b2e31120': '②',
    '1daa1bd5d462c6ee': '', '1e29d20c70e327ff': '(Hop)', '20274e3456a41142': '≃',
    '23fee2c4a2a40273': '؛', '257bc9d7bcc4e6ae': 'U̸', '27badeae82808c80': '.',
    '29047112fdce0812': 'این̸', '2f0913020f3a5962': 'ℤ', '2f3500cf2de4846d': '',
    '2f78a7f849a377de': '✓', '2fdcb00748c82eb3': '=(*)', '37eaf46228384006': '✓',
    '38876dee451ca0c2': '', '41ce7271a629387c': '✗', '45d89b70edb70055': 'ـَ',
    '475ae57672d4b9a6': 'هان̸', '4788ca3cf7712fe8': '✓', '47b89b6872e27ab4': '؛',
    '4823f488b7607546': '⊖', '4896d23f4538038d': '⋮', '49d416bc28633ec2': '≃',
    '4bf829974ba315c1': '[۲ و ۳]', '4d6871afaa44937b': '', '5854355f5c7d4029': '(– –)',
    '5915d88a83560d6a': '– – –', '5b93a668bf1ad254': '', '5d7dbd848de7aa0b': '③',
    '5f2510ec09d923a3': 'ن̸', '5fb9cf620358153e': '(فرض)', '62e229050949f90a': '⋮',
    '679d62d4004eadf6': '❊', '6ad8e038f9392310': '', '6eb62ae4ba6fa3cc': '',
    '7107048403c0c46d': '✓', '728e2967b2250c2f': '⇒(*)', '733199889d2f481d': 'آن̸',
    '737f34417fafc369': '', '747e472dcaca5a6f': '✗', '748c1c8b8905a5f6': '',
    '759c60ed6f87e524': '[گل]', '779c724d822572f1': '', '7828c2bb8b8166af': '②',
    '787d2a29f80a5a9c': '□', '79116f6c3bc246ec': '', '7ccbb5411efba2f8': '≃',
    '7d140ea01495c259': '✓', '7ee7146aee567864': '≃', '7f1432036685148b': '',
    '7f19e3f2003d2d85': 'x≠۱', '7ff74710802f9b70': '(مثبت)', '818a8ee09edc2711': '②',
    '841d7461708840d3': '✓', '8472485f6797e3f7': '✗', '885c8a68696714bb': '✓',
    '8a8459da5a7d6d95': '≃', '8a8cf310e78f4bb1': 'زین̸', '8c6dacba0496cb88': 'ـِ',
    '8cc926a112b2fba4': '⇁', '960df8c19b7635c6': '✓', '9706f0f1fb9f6c5a': '',
    '9c031f34bc24081a': '♂', '9ebd7f72bbef560e': '≃', 'a19c2d96e0f99bdd': '✓',
    'a304f7cacbc9dfd7': '✓', 'a4826d3f97a80819': '', 'a4d468ffe3218bb4': 'AB|',
    'a756e8e002ce29b6': 'c̲', 'a75d406e3c9e24cd': '', 'a87a1c1c013f183b': 'ـَ',
    'a94707ebbdb19220': '', 'ada184f30d51be8f': '؛', 'b384e724d7b3782d': '✓',
    'b4098dd83bf5b026': '', 'b52493a2add89015': '(۰ ، −۴)', 'b7056dfb495ec056': '؛',
    'b74f6f92b533ecdf': '{', 'c020295ba26447b8': 'a̲', 'c53e1e5dd7e98850': '(ـُ)',
    'c5bb2cdcda844650': '①', 'c6940b3253fc0e14': '', 'c78641917c5a26e1': '≃',
    'c7e2f7dbc1327fa1': '(۰/۲۵)', 'cf1fbf9c6619ae59': '؛', 'd33e45649fc7c00c': '⊕',
    'd53d9da349019f08': '‾╲_', 'd940a7e56325a51a': '④', 'dc7c56c0cb601600': '✓',
    'dc801032b100a8ae': 'ℝ', 'ded5e54de9aab76c': '✓', 'e0a3af4b341ccd9d': '○',
    'e127aff1d74f98ca': '', 'e17efd3fa41f8a6b': '①', 'e32bebb01e0420ab': 'ـُ',
    'e3e23f89686a47dc': '؛', 'e4f9ff3b5cf0dabc': '✓', 'e729e9659abf746d': 'رین̸',
    'e7e26bdedcc041cc': 'حان̸', 'e99c24d5e364b375': '①', 'eb1b810e1c006e9e': '[یکان]',
    'ebc7c77d4a410c4f': '≃', 'efc28033c0d305a4': '═', 'f07ed6afe65b0864': '×(−۱)',
    'f0b3a9244f59f694': '✓', 'f1d8aa3662f3793a': '✓', 'f2e5cbd85f2a91a5': '♀',
    'f3eeed7a27fda468': '□ □ ⊡', 'f5701bfc9e1e426c': '(ـِ)', 'f678a8fa0469e5c0': '؛',
    'f6d18dc0b5e27aef': 'مان̸', 'f7029f70ea08642d': '', 'fa3b36955a2df851': '[ر ر]',
    'fb3f897daad2dadd': 'ـَ', 'fc3c648c881de579': 'هین̸', 'fe1db344034e26d9': 'b̲',
    # قالب دوم (فیزیک ۳ و زیست ۳ تجربی): نویسه‌ها و فرمول‌هایی که در منبع تصویرند.
    '046421db9b565c7f': '۰ تا t', '06bf5068f47a9719': '↖',
    '07494d090a27bf72': '\\({\\text{۱۰}}^{-\\text{۱}}\\)', '0845d1770dfd3635': '⊖',
    '0e80b5bfcab38c4f': '؛', '10c0cb68325e6aaa': '\\(\\Delta x\\)',
    '140fdfa51fb405c9': '\\(\\dfrac{\\text{۱۶۰}}{\\text{۳}}\\)', '14f4c41486f8ae7a': '≃',
    '1880855bd12eee6d': '', '1d90dfccd027a590': '\\(\\Delta V\\)', '22f904c1a96c0190': '↘',
    '263010d43554b7c9': '♀', '27c336582925cfec': '(↙)',
    '289d8c48debf3289': '\\(\\dfrac{\\text{۵}}{\\text{۲}}\\)', '2f5220cc1872c1d1': '✓',
    '3b3c00540465f17b': '(*)', '3ef78ba684845fee': '✓', '406f6d18e359798c': '',
    '411cc9fc149b728d': '', '42ebd4273cd57de9': '≃',
    '44600973290bfccb': '\\(V_{\\text{۰}}\\neq \\text{۰}\\)',
    '485db969e805265b': '\\(T_{\\frac{\\text{۱}}{\\text{۲}}}\\)', '4a71b138cbd74f79': '.',
    '543185eb6bc0c346': '\\(\\dfrac{\\text{۳}}{\\text{۲}}\\)', '554d61fe52e3c240': '≃',
    '57b2acd03b83c129': '\\(t=\\mathrm{\\text{۱}s}\\)', '58ef76886171703e': '',
    '59f808c170f0f0d7': '⊙', '5a40087701173e39': ':', '5a90ac7b57497521': '↘',
    '5c2380ea9a9447d0': '\\(\\dfrac{F}{W}\\)', '5dbcedbcbfa1a704': '\\(t=\\text{۰}\\)',
    '6020a48756a5051d': '\\(V-t\\)', '65084716ef907c42': '↙',
    '654f2c8fcbf7c87d': '\\(\\sqrt{\\text{۲}}\\)', '6834939cbbf7aa35': '↗',
    '6becf2fb363376c2': '', '6e809bc4b7f6347e': '↘', '6f5bb0d1eceb1e89': '✓',
    '72a55d39260d9e1c': '', '76210f8d375fc755': '✓', '7c571dfa958de129': '↖',
    '7ce0f03f887cd367': '≃', '7f50aa4d8b2e41fd': '\\(T_{\\frac{\\text{۱}}{\\text{۲}}}\\)',
    '801bc0a83cc59454': '', '823808c27269238a': 'AB|',
    '853e96ca66d198f2': '\\(\\text{۲}\\sqrt{\\text{۲}}\\)', '85ecb129922df69c': '↗',
    '8e13803973605c70': '↘', '8fbb18fd89800565': '⊕', '93f143b14119dc2f': '۷/۵',
    'a5ac3f18fce00ecb': '↖', 'a8a2c9a09e7427d0': '\\(f_{k}\\)', 'a9acf6ac59a07bf1': '↗',
    'aa279cf1c8c65c7c': '\\(t=\\text{۰}\\)', 'ac48c7fb597da858': '\\(T_{\\text{۱}}\\)',
    'ad78928e998f5ed9': '۰ تا ۱', 'b29a1df133f0b594': '\\(m_{\\text{۲}}\\)',
    'b7daa57cdbc58d02': '\\(t=\\mathrm{\\text{۲}s}\\)', 'bc6cdb1f0b9f9d1d': '↗',
    'bd467844252ec228': '\\({\\text{۱۰}}^{\\text{۱}}\\)', 'be9dd29084d2e862': '↙',
    'c18c84af88c26a3b': '→', 'c37c6853c8d419ea': '\\(F_{\\text{۱}}\\)', 'cfdb353335b2c7c2': '♂',
    'd2546d1a2bd6efb4': '⊙', 'd37e9bea553129c7': '\\(x-t\\)', 'd59baca801b04cf1': '≃',
    'd5f5dcf56f6ac800': '⇁', 'd6787b8d767807e9': '⊙', 'dca5c354d6f85fa2': '',
    'e5017e5d201760c2': '\\({\\text{۱۰}}^{-\\text{۵}}\\)', 'e5ad24def54a27a4': '≃',
    'e75d858b7b660ee5': '', 'e76cf022c6608e70': '=', 'ebb56ad52ee03f67': '↓',
    'ebe7354458199e5f': '\\(t=\\mathrm{\\text{۳}s}\\)',
    'f00af05ad681468b': '\\({\\text{۱۰}}^{\\text{۳}}\\)', 'f8e839dfd854501b': '\\((V-t)\\)',
    'fc6c937856db7f70': '\\({\\text{۱۰}}^{-\\text{۳}}\\)', 'fd746bc256f3d383': '✓',
    'fdd5f1a9cd4d4ed8': '↙', 'feb5c256c9609669': '≃',
}

# تنها شکلِ واقعی در میان تصویرهای ریز (طناب و وزنه) با اندازهٔ دو برابر، تا
# اپ و سایت آن را پنهان نکنند. کلید مثل GLYPHS.
ENLARGED = {
    'ea00649a71f08468': (
        'UklGRrgGAABXRUJQVlA4TKwGAAAvG0AlABVRgLbtuOPU7rK2bdu2bdu2bdu2bdu2tfZuVC1ruz2b6Xq/'
        '2jaScnFSLL/ayKmxqDKb/9R4O13UTU+NNf8amWdR2zyZyUzSzFe7Tc2zIJC0ce/f+QSSNu79O7//E2CE'
        'Tw0hfRYGI1I+244AoAdx8kOfDE9ZbDgcfm8YSib+0Pi9oSiW04bE771ZHHdp/EHxvOO3ZEBz112qpQ0i'
        'HwBDUAw7Dc4KWOBz3xEgAFhZE/hsMPwC+ezXnYpmUIgEOBEtjhtW4MAAGSB7h2j7nU5TATIRAGKMk7d6'
        '3xsyk9zjDo9I8rM7vZNaCE9IsmBCaeIZicGnggEYlj9OM4ZfNy2SwtneDyb6x/qH+wdiYDQ2xiqbkWgW'
        'lzijMVKnfjb1m79qbIZHYzwhU1PzXxXlsFMRlED0MiiUgjgtb9IjTF6UyrrpiuOPoiiJcjm/QEqkHlrH'
        'KTkQpDRKZ58CyJowGZE/lx4UP378Uthnp3SX2gbJijAZY18mYfKlScZgAgagEc6/q3Z6YjRGJ8qb22tU'
        'v47MuHz1daqD3rFfKwPK41BgRrqmabpgHLwC35yZbumQvmiXS7Pj8aqZHrimb9qhe6YkEny68A9gBvqn'
        'A35dEJuKyYTU1TE2s/JdQ3TKrUoY4qXOkoTB7+OnSOPRNkd3xjRgYqokQz7dtit6oDbqYz0TILAeBkUM'
        'oOmIZpkojgJjUglH5kTBVE79NMp3CwCm0Cv94iSYYrPusKuXq+cAwrQCMiNbPi2ITUZhHnhivbqIuI9K'
        'HMIdT21eMw1gOjcCNBIV8KsTcqcK9vMOuPvyXoYFsgdmp0f2r5deMQFxjEqFZErmfBFmPpDYCx5Lr4gf'
        'KAMTkqgmnr0UiASsVxExYlTNUyC3dXtsPQC4YzYmoheaYB1XgExSAZ/qfo2hGxPAGwqFgsCmohvsmkE1'
        'JwTIHgE3q5gseaZcVIIkWQCK8MF2rZ5oCwGYMK4F1quUN7Z73cwIxFZwsKuiVUcd9Ms+hgCMMy1D8kia'
        'yFVwKEgJmNy/Tp3c+90RgGcYGAekmI9ulB1Vsx44Bz+7LSrjzGdtCWCc60HA+a8VRnp8WiXGBPwwKRHq'
        'ZosIbgG8wTjjgBtuGJwGCPKGqW5YBNzVyPVfU7TJV7P8AISQvMMRyaZLUtxbHHmyXezkUIxfHdYm/6ld'
        'A6OSiWklwAuT0T7NY31dOeyWBdVigWO6rubomPvNAfvEEB4QEBY33nncLAyDTuWEqlkvwOYN8t9Y6AF4'
        'rRD2RDIU4TuhcV6bFHyoC+OS6J3TM7vWxYj/64BhXcSMfg5or3IIbhfFBOuVT5hsKJCP7a64el7AFXJi'
        'w/9zg2KxPwy1xv6bBwB7M/pGLlAnsXvTVsA+BLOX2EW/WHxkee8QFYCD4kTfKGteqZQXzQFlYntODJiV'
        'q8+sle9+AGcYGccMUX3RHwEAcAp8CZOB+78+8/IAgEcIasfH36ieYwDPMHwOwPz0Cf/eaQXrDYFIqYzA'
        'SJTL4/6rYXdA4qQPEGKKCpZoL7UtB4SWeJzojzunUqIIEpwARYLOaotqSGYOaBn0AUalAmJsZ2VMkGWO'
        '2NPiUHlVzV9zQIAgUhKSV8YbR25rDOKAW7ZKtkYNPDAXgMQ5I0D7Vdls90z5xAEn8N0Pq5Iz+2EfARCY'
        'loFuOKxQvozhOCwEuMPiars6sZ4fwDuMcyJyzVVfrZE/qscPHwaB19friB22iWLLASYplQQvmEX4b//T'
        'ciF9KmJsoNj9o1jbfKoApEe5QsnhmZCvtcY9tznmxpHyFGAzhxb46ERzAPS50AooxyfCnb2xWpwqcIJG'
        'HotLre0+OjE2+FmMGCdIk/NzA+yRBB9axrApF+s+eWmNQ3UAXZRYeNsAzEQwy3p5OBIOrZTtsqFgquPr'
        'r61dAUO0wrCEXt0ZWPvtd4nWOG5DsNSvZ81D2RHkCjNbTkLJAushSy9/4lA9+z8bgANmFZPaGa+8/pcW'
        '0EqCG/EoMFdZn3nv5tEBjlHZ8w1N6dwTAADjnAv9HwjZALXwqy2BEUZGp0kd/BNwE8E5ALfsMxX9EtVh'
        'WyC2N4h/Whmm/i2vhfDAffd5gUGehAi/t/mPwDsyhMIzknK9KvBvqrOBz8Uff22yyVfw9b+VofnSUe2L'
        'u/56v2HeVPrGianCqIojxbWHDouper1nX7MsEsv9QiY3NVOr1Ta3/vtaMTyTM/lRIlY6nU5XAV8UzW7Z'
        'EcIxeKU4WllZWZnvGbtUQvwY4hanHLmdE5yUZqMvn0kdObIqM57x6a/PPOOSVywA'
    ),
}

TAGTOK = re.compile(r"""<(/?)([a-zA-Z][a-zA-Z0-9]*)((?:\s+[^\s"'=<>/]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'=<>`]+))?)*)\s*(/?)>""")
ATTR = re.compile(r"""([^\s"'=<>/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?""")
BLOCK = re.compile(r"</?(?:div|p|br|tr|td|th|li|ul|ol|table|tbody|h[1-6])\b[^>]*>", re.I)
ANYTAG = re.compile(r"<[a-zA-Z/!][^<>]*>")


def canon(obj):
    return json.dumps(obj, ensure_ascii=False, sort_keys=True, separators=(",", ":")).encode("utf-8")


def compact(obj):
    return json.dumps(obj, ensure_ascii=False, separators=(",", ":")).encode("utf-8")


def squash(text):
    return re.sub(r"[\s\u00a0]+", " ", str(text or "")).strip()


def escape_text(text):
    return text.replace("&", "&amp;").replace("<", "&lt;")


def to_text(fragment):
    """همان قاعدهٔ شاردهای منتشرشده: مرز بلوک = فاصله، برچسب درون‌خطی = هیچ."""
    out = BLOCK.sub(" ", fragment)
    out = ANYTAG.sub("", out)
    return squash(html.unescape(out))


def clean_html(source, on_img):
    """نقل‌قول دوتایی، رمزگشایی موجودیت‌ها، و جایگزینی هر img با خروجی on_img."""
    out, pos = [], 0
    for m in TAGTOK.finditer(source):
        out.append(escape_text(html.unescape(source[pos:m.start()])))
        pos = m.end()
        closing, name = m.group(1), m.group(2)
        if closing:
            out.append("</" + name + ">")
            continue
        attrs = []
        for a in ATTR.finditer(m.group(3)):
            value = next((g for g in a.groups()[1:] if g is not None), None)
            attrs.append((a.group(1), None if value is None else html.unescape(value)))
        if name.lower() == "img":
            out.append(on_img(dict(attrs)))
            continue
        tag = "<" + name
        for key, value in attrs:
            tag += " " + key
            if value is not None:
                tag += '="' + value.replace("&", "&amp;").replace('"', "&quot;") + '"'
        out.append(tag + (" /" if m.group(4) else "") + ">")
    out.append(escape_text(html.unescape(source[pos:])))
    return "".join(out)


def webp_size(data):
    if data[:4] != b"RIFF" or data[8:12] != b"WEBP":
        raise ValueError("تصویر غیر WebP در منبع")
    kind = data[12:16]
    if kind == b"VP8 ":
        w, h = struct.unpack("<HH", data[26:30])
        return w & 0x3FFF, h & 0x3FFF
    if kind == b"VP8L":
        bits = int.from_bytes(data[21:25], "little")
        return (bits & 0x3FFF) + 1, ((bits >> 14) & 0x3FFF) + 1
    if kind == b"VP8X":
        return int.from_bytes(data[24:27], "little") + 1, int.from_bytes(data[27:30], "little") + 1
    raise ValueError("قالب WebP ناشناخته")


def is_tiny(w, h):
    # همان مرز ReferenceBankContract.isTinyImage در اپ و tinyGuard در سایت
    return (w < 40 and h < 40) or w * h < 1200


def script_json(text, name):
    start = text.find('<script id="%s" type="application/json">' % name)
    if start < 0:
        return None
    start = text.index(">", start) + 1
    return json.loads(text[start:text.index("</script>", start)])


def read_source(path):
    text = path.read_text(encoding="utf-8")
    decoder = json.JSONDecoder()
    try:
        data = script_json(text, "questions")
        if data is not None:  # قالب دوم
            fig = script_json(text, "figs")
            if not isinstance(fig, dict) or not isinstance(data, list) or not data:
                return None
            return fig, data
        a = text.index("const FIG=") + len("const FIG=")
        fig, end = decoder.raw_decode(text, a)
        b = text.index("const DATA=", end) + len("const DATA=")
        data, _ = decoder.raw_decode(text, b)
    except (ValueError, KeyError):
        return None
    if not isinstance(fig, dict) or not isinstance(data, list) or not data:
        return None
    return fig, data


def find_sources(src):
    """هر فایل منبع با تعداد رکوردش شناخته می‌شود (۱۸ تعداد متمایز)."""
    wanted = {}
    for b, bank in enumerate(BANKS):
        for part, count in enumerate(bank[5]):
            wanted[count] = (b, part)
    found, problems = {}, []
    for path in sorted(src.rglob("*")):
        if not path.is_file() or path.suffix.lower() not in (".html", ".htm"):
            continue
        loaded = read_source(path)
        if loaded is None:
            problems.append("خوانده نشد (FIG/DATA ندارد): " + path.name)
            continue
        fig, data = loaded
        key = wanted.get(len(data))
        co = squash(data[0].get("co") or data[0].get("course") or "")
        if key is None or co != squash(BANKS[key[0]][6]):
            if any(co == squash(bank[6]) for bank in BANKS):
                reason = "نسخهٔ دیگری از همین درس است و کنار گذاشته شد"
            else:
                reason = "جزو منابع دوازدهم نیست و نادیده گرفته شد"
            problems.append("%s: %s (%d رکورد، %s)" % (reason, path.name, len(data), co))
            continue
        digest = hashlib.sha256(canon(data) + canon(fig)).hexdigest()
        if key in found and found[key][1] != digest:
            raise SystemExit("دو نسخهٔ متفاوت از یک فایل در پوشه است: %s و %s" % (found[key][0].name, path.name))
        found[key] = (path, digest)
        del fig, data, loaded
        gc.collect()
    return found, problems


class Build:
    def __init__(self, out, base):
        self.out = out
        self.base = base.rstrip("/") + "/"
        self.next_id = ID_BASE
        self.page = collections.OrderedDict()
        self.page_no = 0
        self.ids = collections.OrderedDict()
        self.shard_no = 0
        self.images = set()
        self.referenced = set()
        self.facets = []
        self.bank_counts = []
        self.defects = []
        self.order = collections.Counter()
        self.glyphs = collections.Counter()
        self.unknown_tiny = []
        self.skipped = []
        for sub in ("images", "questions", "catalog"):
            (out / sub).mkdir(parents=True, exist_ok=True)

    def write_image(self, name, data):
        if name not in self.images:
            (self.out / "images" / name).write_bytes(data)
            self.images.add(name)

    def flush_page(self):
        if self.page:
            self.page_no += 1
            (self.out / "questions" / ("g%d.p%d.json" % (GRADE, self.page_no))).write_bytes(compact(self.page))
            self.page = collections.OrderedDict()

    def add_question(self, q):
        key = str(q["id"])
        self.page[key] = q
        self.ids[key] = self.page_no + 1
        if len(self.page) >= PAGE_SIZE:
            self.flush_page()

    def write_shards(self, rows):
        count = (len(rows) + SHARD_MAX - 1) // SHARD_MAX
        size = (len(rows) + count - 1) // count
        for start in range(0, len(rows), size):
            self.shard_no += 1
            (self.out / "catalog" / ("g%d-s%d.json" % (GRADE, self.shard_no))).write_bytes(compact(rows[start:start + size]))


# موتور فرمول اپ و سایت چند دستور TeX را نمی‌شناسد؛ با شکل هم‌ارز جایگزین می‌شوند.
MATH_SPAN = re.compile(r"\\\((.*?)\\\)", re.S)
X_ARROW = re.compile(r"\\x(right|left)arrow\s*(?=[\[{])")
NOT_BLANK = re.compile(r"\\[;,:!]|\{\}|\s|[{}]")


def tex_group(tex, start):
    """محتوای گروه «{…}» یا «[…]» که از start آغاز می‌شود و جای پس از آن."""
    close, depth, i = "}" if tex[start] == "{" else "]", 0, start + 1
    while i < len(tex):
        ch = tex[i]
        if ch == "\\":
            i += 2
            continue
        if ch == close and depth == 0:
            return tex[start + 1:i], i + 1
        depth += (ch == "{") - (ch == "}")
        i += 1
    return None


def fix_arrows(tex):
    r"""«\xrightarrow[زیر]{رو}» (آرگومان اختیاری) و «\xleftarrow» → شکل قابل رندر."""
    out, pos = [], 0
    while True:
        m = X_ARROW.search(tex, pos)
        if not m:
            return "".join(out) + tex[pos:]
        i, below, above = m.end(), "", None
        if tex[i] == "[":
            group = tex_group(tex, i)
            if group:
                below, i = group
        if i < len(tex) and tex[i] == "{":
            group = tex_group(tex, i)
            if group:
                above, i = group
        if above is None:  # شکل ناقص در منبع: دست نمی‌خورد
            out.append(tex[pos:m.end()])
            pos = m.end()
            continue
        below, above = fix_arrows(below), fix_arrows(above)
        has_below, has_above = bool(NOT_BLANK.sub("", below)), bool(NOT_BLANK.sub("", above))
        if m.group(1) == "right":
            if has_below and has_above:
                new = r"\underset{%s}{\xrightarrow{%s}}" % (below, above)
            else:
                new = r"\xrightarrow{%s}" % (below if has_below else above)
        else:
            new = r"{\longleftarrow}"
            new += "^{%s}" % above if has_above else ""
            new += "_{%s}" % below if has_below else ""
        out.append(tex[pos:m.start()] + new)
        pos = i


def fix_tex(fragment):
    """اصلاح فرمول‌ها فقط درون «\\(…\\)»؛ متن و تصویر دست نمی‌خورد."""
    def repl(m):
        tex = fix_arrows(m.group(1))
        tex = re.sub(r"\\lg(?![a-zA-Z])", r"\\mathrm{lg}", tex)  # حاصل‌ضرب l·g، نه لگاریتم
        tex = re.sub(r"\\large(?![a-zA-Z])\s*", "", tex)
        tex = re.sub(r"\\Rightarrow(?=hf|ɣ)", r"\\Rightarrow{}", tex)
        return "\\(" + tex + "\\)"
    return MATH_SPAN.sub(repl, fragment)


# خروجی‌گیر قالب دوم پس از هر فرمول ده‌ها «&nbsp;» می‌گذارد (شکاف بزرگ در سطر).
FORMULA_GAP = re.compile(r"(\\\)\s*</span>)\s*<span>(?:&nbsp;|\u00a0|\s){2,}</span>\s*")


# ── ارقام و واژه‌های لاتینِ وارونه ───────────────────────────────────────────────
# هر دو خروجی‌گیر، رشته‌های لاتینِ میان متن فارسی را وارونه می‌نویسند و پس از هر
# نویسه یک نشان راست‌به‌چپ می‌گذارند («۰‏۱‏» برای ۱۰). این فقط در یک سطر
# راست‌به‌چپ درست دیده می‌شود؛ جست‌وجو و خروجی گرفتن «۰۱» می‌خوانند. این‌جا ترتیب
# درست می‌شود و هر تغییر با ترتیب دیداریِ متن اصلی سنجیده می‌شود.
MIRROR = dict(zip("()[]{}<>«»", ")(][}{><»«"))
BRACKETS = {"(": ")", "[": "]", "{": "}"}


def visual_order(text):
    """ترتیب دیداریِ یک سطر راست‌به‌چپ (الگوریتم دوجهتهٔ یونیکد، بدون جاسازیِ صریح).

    فقط برای سنجیدن این‌که بازچینی ارقام ظاهر متن را عوض نکرده باشد؛ نشان‌های
    نامرئی در خروجی نیستند.
    """
    chars, kinds = [], []
    for ch in text:
        kind = unicodedata.bidirectional(ch) or "L"
        if kind != "BN":
            chars.append(ch)
            kinds.append(kind)
    n = len(chars)
    original = list(kinds)
    previous = "R"
    for i in range(n):                                      # W1
        if kinds[i] == "NSM":
            kinds[i] = previous
        previous = kinds[i]
    strong = "R"
    for i in range(n):                                      # W2، W3
        if kinds[i] in ("L", "R", "AL"):
            strong = kinds[i]
        elif kinds[i] == "EN" and strong == "AL":
            kinds[i] = "AN"
    kinds = ["R" if k == "AL" else k for k in kinds]
    for i in range(1, n - 1):                               # W4
        left, right = kinds[i - 1], kinds[i + 1]
        if kinds[i] in ("ES", "CS") and left == right == "EN":
            kinds[i] = "EN"
        elif kinds[i] == "CS" and left == right == "AN":
            kinds[i] = "AN"
    i = 0
    while i < n:                                            # W5
        if kinds[i] != "ET":
            i += 1
            continue
        j = i
        while j < n and kinds[j] == "ET":
            j += 1
        if (i and kinds[i - 1] == "EN") or (j < n and kinds[j] == "EN"):
            kinds[i:j] = ["EN"] * (j - i)
        i = j
    kinds = ["ON" if k in ("ES", "ET", "CS") else k for k in kinds]     # W6
    strong = "R"
    for i in range(n):                                      # W7
        if kinds[i] in ("L", "R"):
            strong = kinds[i]
        elif kinds[i] == "EN" and strong == "L":
            kinds[i] = "L"

    def side(kind):
        return "R" if kind in ("R", "EN", "AN") else ("L" if kind == "L" else None)

    stack, pairs = [], []                                   # N0
    for i in range(n):
        if kinds[i] != "ON":
            continue
        if chars[i] in BRACKETS:
            stack.append((BRACKETS[chars[i]], i))
        else:
            for depth in range(len(stack) - 1, -1, -1):
                if stack[depth][0] == chars[i]:
                    pairs.append((stack[depth][1], i))
                    del stack[depth:]
                    break
    for start, end in sorted(pairs):
        inside = {side(k) for k in kinds[start + 1:end]}
        if "R" in inside:
            chosen = "R"
        elif "L" in inside:
            before = next((side(k) for k in reversed(kinds[:start]) if side(k)), "R")
            chosen = "L" if before == "L" else "R"
        else:
            continue
        for at in (start, end):
            kinds[at] = chosen
            j = at + 1
            while j < n and original[j] == "NSM":
                kinds[j] = chosen
                j += 1
    i = 0
    while i < n:                                            # N1، N2
        if kinds[i] not in ("B", "S", "WS", "ON"):
            i += 1
            continue
        j = i
        while j < n and kinds[j] in ("B", "S", "WS", "ON"):
            j += 1
        left = side(kinds[i - 1]) if i else "R"
        right = side(kinds[j]) if j < n else "R"
        kinds[i:j] = [left if left == right else "R"] * (j - i)
        i = j
    levels = [1 if k == "R" else 2 for k in kinds]
    end = n                                                 # L1
    while end and original[end - 1] in ("WS", "S", "B"):
        end -= 1
        levels[end] = 1
    cells = [(MIRROR.get(c, c) if level == 1 else c, level) for c, level in zip(chars, levels)]
    i = 0
    while i < n:                                            # L2
        if cells[i][1] < 2:
            i += 1
            continue
        j = i
        while j < n and cells[j][1] >= 2:
            j += 1
        cells[i:j] = cells[i:j][::-1]
        i = j
    return "".join(c for c, _ in reversed(cells)).replace("\u200f", "").replace("\u200e", "")


TOKEN = re.compile(r"&(?:#\d+|#x[0-9A-Fa-f]+|[A-Za-z][A-Za-z0-9]*);|.", re.S)
ENTITY = {"<": "&lt;", ">": "&gt;"}
LTR_CHARS = frozenset("0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz")


def unreverse_line(tokens, values, stats):
    """یک سطرِ نمایشی را از ترتیب دیداری به ترتیب خواندن برمی‌گرداند.

    «values» متنِ دیده‌شدنیِ هر نشانه است: برای تگ درون‌خطی تهی و برای فرمول و
    تصویر یک نویسهٔ خنثی.
    """
    target = visual_order("".join(values))

    def visible(start, end, piece):
        return "".join(values[:start]) + "".join(html.unescape(t) for t in piece) + "".join(values[end:])

    # نشانِ پس از کروشه فقط زائد است
    for i in range(len(values) - 1, 0, -1):
        if values[i] == "\u200f" and values[i - 1] in ("[", "]") and visual_order(visible(i, i + 1, [])) == target:
            del tokens[i], values[i]

    groups, i = [], 0
    while i < len(tokens) - 1:
        j = i
        while j < len(tokens) - 1 and values[j] in LTR_CHARS and values[j + 1] == "\u200f":
            j += 2
        if j > i:
            groups.append((i, j))
            i = j
        else:
            i += 1

    chains = []
    for group in groups:
        gap = values[chains[-1][-1][1]:group[0]] if chains else []
        if chains and len(gap) <= 5 and not any(
                not v or v in ("\u200f", "\ufffc") or unicodedata.bidirectional(v[0]) in ("R", "AL", "B")
                for v in gap):
            chains[-1].append(group)
        else:
            chains.append([group])

    def reverse(start, end):
        out = []
        for k in range(end - 1, start - 1, -1):
            if values[k] != "\u200f":
                swapped = MIRROR.get(values[k])
                out.append(tokens[k] if swapped is None else ENTITY.get(swapped, swapped))
        return out

    def rewrite(spans, mark):
        out, at = [], spans[0][0]
        for n, (start, end) in enumerate(spans):
            out += tokens[at:start]
            if mark == "before":
                out.append("\u200f")
            out += reverse(start, end)
            if mark == "every" or (mark == "between" and n + 1 < len(spans)):
                out.append("\u200f")
            at = end
        return spans[0][0], spans[-1][1], out

    def candidates(chain):
        atoms = [chain[0]]
        for group in chain[1:]:
            start, end = atoms[-1]
            gap = "".join(values[end:group[0]])
            word = lambda a, b: b - a >= 4 and all(v.isalpha() for v in values[a:b:2])
            if not any(c.isspace() for c in gap) or (gap == " " and word(start, end) and word(*group)):
                atoms[-1] = (start, group[1])
            else:
                atoms.append(group)
        for mark in ("", "between", "every", "before"):
            yield rewrite(atoms, mark)
        for mark in ("between", "every"):
            yield rewrite(chain, mark)
        start, end = chain[0][0], chain[-1][1]
        yield rewrite([(start, end)], "")
        yield rewrite([(start, end)], "before")
        punctuation = lambda v: len(v) == 1 and v < "\u0080" and not v.isalnum() and not v.isspace()
        while start and punctuation(values[start - 1]):
            start -= 1
        while end < len(values) and punctuation(values[end]):
            end += 1
        yield rewrite([(start, end)], "")
        yield rewrite([(start, end)], "every")
        yield start, end, ["\u200e"] + reverse(start, end) + ["\u200e"]

    for chain in reversed(chains):  # از آخر، تا شماره‌های پیشین جابه‌جا نشوند
        start, end = chain[0][0], chain[-1][1]
        if len(chain) == 1 and start and values[start - 1] == "%":
            # «%۵‏۲‏» در منبع هم خراب دیده می‌شود («۲%۵»)؛ خواسته «۲۵%» است.
            piece = ["\u200f"] + reverse(start, end) + ["%"]
            tokens[start - 1:end], values[start - 1:end] = piece, [html.unescape(t) for t in piece]
            target = visual_order("".join(values))
            stats["ltr_runs"] += 1
            continue
        for start, end, piece in candidates(chain):
            if visual_order(visible(start, end, piece)) == target:
                tokens[start:end], values[start:end] = piece, [html.unescape(t) for t in piece]
                stats["ltr_runs"] += 1
                break
        else:
            stats["ltr_left"] += 1


KEEP_AS_IS = re.compile(r"(<[^>]*>|\\\(.*?\\\))", re.S)
BLOCK_TAG = re.compile(r"</?(?:div|p|br|li|ul|ol|table|tbody|thead|tr|td|th|h[1-6]|blockquote)\b", re.I)


def fix_order(fragment, stats):
    if "\u200f" not in (fragment or ""):
        return fragment
    out, tokens, values = [], [], []

    def flush():
        if "\u200f" in values:
            unreverse_line(tokens, values, stats)
        out.extend(tokens)
        del tokens[:], values[:]

    for i, part in enumerate(KEEP_AS_IS.split(fragment)):
        if not i % 2:
            for token in TOKEN.findall(part):
                tokens.append(token)
                values.append(html.unescape(token))
        elif BLOCK_TAG.match(part):
            flush()
            out.append(part)
        else:
            tokens.append(part)
            values.append("\ufffc" if part.startswith(("\\(", "<img")) else "")
    flush()
    return "".join(out)


def has_content(fragment):
    return "<img" in (fragment or "") or bool(to_text(fragment or "").strip("\u200c\u200e\u200f "))


def normalize(record):
    """هر دو قالب → (رکورد به شکل قالب اول، کد نوع؛ برای برچسب ناشناخته None)."""
    if "qtype" not in record:
        return record, V1_CODES.get(squash(record.get("ty")))
    tidy = lambda fragment: FORMULA_GAP.sub(r"\1 ", fragment or "")
    choices = [tidy(choice) for choice in record.get("c") or []]
    while choices and not has_content(choices[-1]):
        choices.pop()  # جایگاه‌های خالیِ انتهایی گزینه نیستند (منبع همیشه ۵ جایگاه دارد)
    stem = tidy(record.get("q"))
    if record.get("common"):
        stem = '<div class="rz-common">%s</div>%s' % (tidy(record["common"]), stem)
    return {"i": record["id"], "co": record.get("course"), "su": record.get("subject"),
            "ob": record.get("object"), "lv": HARD_LABELS.get(str(record.get("hard")), ""),
            "t": stem, "c": choices, "a": tidy(record.get("a")), "k": record.get("key"),
            "ty": str(record.get("qtype_label") or "")}, record["qtype"]


def convert_record(build, fig, record, bank, decoded, source_name):
    slug, digest, subject, track, eligible = bank[:5]
    shared = slug + "-" + digest
    source_record, (record, code) = record, normalize(record)
    missing = collections.Counter()
    seen = {"t": set(), "c": set()}
    urls = {"t": [], "c": [], "a": []}

    def image_for(part):
        def on_img(attrs):
            fid = attrs.get("data-fig", "")
            if fid not in decoded:
                if fid not in fig:
                    if fid not in DECORATIVE_MISSING:
                        missing[part] += 1
                    return ""
                data = base64.b64decode(fig[fid].split(",", 1)[1])
                decoded[fid] = (data, hashlib.sha256(data).hexdigest(), webp_size(data))
            data, sha, (w, h) = decoded[fid]
            if is_tiny(w, h):
                text = GLYPHS.get(sha[:16])
                if sha[:16] in ENLARGED:
                    data = base64.b64decode(ENLARGED[sha[:16]])
                    sha = hashlib.sha256(data).hexdigest()
                elif text is None:
                    build.unknown_tiny.append((source_name, record.get("i"), sha[:16]))
                else:
                    build.glyphs[text] += 1
                    return escape_text(text)
            infix = ""
            if part == "a" and (sha in seen["t"] or sha in seen["c"]):
                infix = "-a"  # تصویر مشترک پاسخ و سؤال، نام جدا تا اپ تصویر سؤال را پنهان نکند
            elif part == "c" and sha in seen["t"]:
                infix = "-o"
            name = shared + infix + "-" + sha + ".webp"
            build.write_image(name, data)
            build.referenced.add(name)
            url = build.base + "images/" + name
            if part in seen:
                seen[part].add(sha)
            urls[part].append(url)
            return '<img src="%s" alt="" style="max-width:100%%;height:auto">' % url
        return on_img

    stem = clean_html(record.get("t") or "", image_for("t"))
    if any(fid in str(record.get("t")) for fid in DECORATIVE_MISSING):
        stem = stem.replace("<div><span></span></div>", "")
    choices = []
    for choice in record.get("c") or []:
        before = len(urls["c"])
        fragment = clean_html(choice or "", image_for("c"))
        choices.append((fragment, urls["c"][before] if len(urls["c"]) > before else None))
    answer = clean_html(record.get("a") or "", image_for("a"))
    stem, answer = fix_order(fix_tex(stem), build.order), fix_order(fix_tex(answer), build.order)
    choices = [(fix_order(fix_tex(fragment), build.order), url) for fragment, url in choices]

    ty = CODE_TYPES[code] if code is not None and 0 <= code < len(CODE_TYPES) else squash(record.get("ty"))
    if ty == NOTE_TYPE and (to_text(answer) or urls["a"]):
        ty = "تشریحی"  # درسنامه‌ای که پاسخ دارد در واقع سؤال است
    stem_empty = not to_text(stem) and not urls["t"]
    option_texts = [to_text(f) for f, _ in choices]
    if stem_empty and not any(option_texts) and not any(u for _, u in choices) and not to_text(answer) and not urls["a"]:
        build.skipped.append((source_name, record.get("i"), "رکورد کاملاً خالی"))
        return None

    build.next_id += 1
    qid = build.next_id
    warning, disable = "", False
    type_fa, qtype = ty, "essay"
    options, option_images, option_originals, correct = [], [], [], None
    q_html = stem
    note = ty == NOTE_TYPE

    if ty == "تستی":
        k = record.get("k")
        key = k - 1 if isinstance(k, int) and 1 <= k <= len(choices) else None
        blank = [not option_texts[i] and not choices[i][1] for i in range(len(choices))]
        if not choices or key is None:
            warning, disable = W_NO_CHOICES, True
        elif stem_empty:
            warning, disable = W_EMPTY_STEM, True
        elif blank[key]:
            warning, disable = (W_KEY_IMAGE if missing["c"] else W_KEY_EMPTY), True
        else:
            # شماره‌گذاری گزینه‌ها دست نمی‌خورد تا «گزینهٔ N» در پاسخ درست بماند.
            qtype = "multiple"
            options = [BLANK_OPTION if blank[i] else option_texts[i] for i in range(len(choices))]
            option_images = [url for _, url in choices]
            option_originals = [
                '<div><span class="rz-text">%s</span></div>' % BLANK_OPTION if blank[i] else choices[i][0]
                for i in range(len(choices))
            ]
            correct = key
            if any(blank):
                warning = W_DISTRACTOR
    if ty != "تستی" and stem_empty:
        warning, disable = W_EMPTY_STEM_ESSAY, True
    if missing["t"]:
        warning = warning or W_STEM_IMAGE
    elif missing["a"]:
        warning = warning or W_ANSWER_IMAGE

    if disable:
        type_fa = "نیازمند بازبینی منبع"
        listing = ""
        for n, (fragment, url) in enumerate(choices, 1):
            body = fragment if (to_text(fragment) or url) else '<div><span class="rz-text">(در منبع موجود نیست)</span></div>'
            listing += '<div><span class="rz-text">گزینهٔ %d: </span>%s</div>' % (n, body)
        q_html = '<div><span class="rz-text">%s</span></div>' % warning + (stem if not stem_empty else "") + listing
    elif warning == W_STEM_IMAGE:
        q_html = '<div><span class="rz-text">%s</span></div>' % warning + stem
    unanswered = ty != "تستی" and not note and not disable and not to_text(answer) and not urls["a"]
    if unanswered:
        warning = warning or W_NO_ANSWER
        disable_grading = True
        q_html = '<div><span class="rz-text">%s</span></div>' % W_NO_ANSWER + q_html
    else:
        disable_grading = disable

    stem_urls = []
    for url in re.findall(r'<img src="([^"]+)"', q_html):
        if url not in stem_urls:
            stem_urls.append(url)
    image_urls = []
    for url in stem_urls + urls["c"] + urls["a"]:
        if url not in image_urls:
            image_urls.append(url)

    level = squash(record.get("lv"))
    q = collections.OrderedDict()
    q["id"] = qid
    q["grade"] = GRADE
    q["track"] = track
    q["eligible_tracks"] = eligible
    q["shared_bank"] = shared
    q["subject"] = subject
    chapter = squash(record.get("su"))
    q["chapter"] = "" if "چاپ" in chapter else chapter  # نام کتاب و سال چاپ، فصل نیست
    q["topic"] = squash(record.get("ob"))
    q["type_fa"] = type_fa
    q["type"] = qtype
    q["difficulty"] = DIFFICULTY.get(level, 0)
    q["difficulty_fa"] = level if level in DIFFICULTY else ""
    q["text"] = to_text(q_html)
    q["q_html"] = q_html
    q["answer_html"] = answer
    q["answer_text"] = to_text(answer)
    q["options"] = options
    q["option_images"] = option_images
    q["correct_index"] = correct
    q["image_urls"] = image_urls
    if option_originals:
        q["option_original_html"] = option_originals
    q["source_id"] = record.get("i")
    q["source_file"] = source_name
    q["source_record_sha256"] = hashlib.sha256(canon(source_record)).hexdigest()
    if warning:
        q["source_review_required"] = True
        q["source_review_warning"] = warning
        build.defects.append((qid, source_name, record.get("i"), warning))
    if disable_grading:
        q["automatic_grading_disabled"] = True
    if note:
        q["educational_note"] = True

    row = collections.OrderedDict()
    for field in ("id", "grade", "track", "eligible_tracks", "shared_bank", "subject", "chapter",
                  "topic", "type_fa", "type", "difficulty", "difficulty_fa", "text"):
        row[field] = q[field]
    row["has_image"] = bool(stem_urls)
    row["image_count"] = len(stem_urls)
    row["image_urls"] = stem_urls
    build.add_question(q)
    return row


def convert(src, out, base):
    found, problems = find_sources(src)
    need = [(b, p) for b, bank in enumerate(BANKS) for p in range(len(bank[5]))]
    lost = [k for k in need if k not in found]
    if lost:
        for line in problems:
            print("  •", line)
        print("CONVERT_G12: FAIL — این فایل‌ها پیدا نشدند:")
        for b, p in lost:
            print("  -", BANKS[b][2], "|", BANKS[b][3] or "/".join(BANKS[b][4]), "|", BANKS[b][5][p], "رکورد")
        return None
    build = Build(out, base)
    changed = []
    for b, bank in enumerate(BANKS):
        slug, digest, subject, track, eligible, counts = bank[:6]
        rows = []
        content = hashlib.sha256()
        for part in range(len(counts)):
            path = found[(b, part)][0]
            fig, data = read_source(path)
            content.update(canon(data))
            content.update(canon(fig))
            source_name = slug + (".html" if len(counts) == 1 else "-part%d.html" % (part + 1))
            decoded = {}
            for record in data:
                row = convert_record(build, fig, record, bank, decoded, source_name)
                if row is not None:
                    rows.append(row)
            del fig, data, decoded
            gc.collect()
        if content.hexdigest()[:16] != digest:
            changed.append(subject + " (" + slug + ")")
        build.write_shards(rows)
        build.facets.append(collections.OrderedDict([
            ("grade", GRADE), ("track", track), ("subject", subject),
            ("shared_bank", slug + "-" + digest), ("eligible_tracks", eligible),
            ("chapters", sorted({r["chapter"] for r in rows if r["chapter"]})),
            ("types", sorted({r["type_fa"] for r in rows if r["type_fa"]})),
            ("count", len(rows)),
        ]))
        build.bank_counts.append((subject, track or "/".join(eligible), len(rows)))
        print("  ✓ %-28s %6d سؤال" % (subject, len(rows)))
    build.flush_page()
    total = len(build.ids)
    index = collections.OrderedDict([("v", "v3701"), ("count", total), ("parts", build.page_no), ("ids", build.ids)])
    (out / "questions" / ("g%d.idx.json" % GRADE)).write_bytes(compact(index))
    return build, total, changed, problems


def verify(out, total):
    """بازخوانی خروجی: شناسه‌ها، صفحه‌ها، تصویرها و نبودِ data-fig."""
    errors = []
    index = json.loads((out / "questions" / ("g%d.idx.json" % GRADE)).read_bytes())
    images = {p.name for p in (out / "images").iterdir()}
    used, page_ids = set(), set()
    for n in range(1, index["parts"] + 1):
        raw = (out / "questions" / ("g%d.p%d.json" % (GRADE, n))).read_text(encoding="utf-8")
        if "data-fig" in raw:
            errors.append("data-fig در صفحهٔ %d" % n)
        for key, q in json.loads(raw).items():
            page_ids.add(key)
            if index["ids"].get(key) != n:
                errors.append("نمایهٔ نادرست برای " + key)
            for url in q["image_urls"]:
                used.add(url.rsplit("/", 1)[-1])
            if q["type"] == "multiple" and not (0 <= q["correct_index"] < len(q["options"])):
                errors.append("کلید نادرست " + key)
    cat_ids = []
    for path in sorted((out / "catalog").glob("g%d-s*.json" % GRADE)):
        for row in json.loads(path.read_bytes()):
            cat_ids.append(str(row["id"]))
    if len(cat_ids) != total or set(cat_ids) != page_ids or len(page_ids) != total:
        errors.append("شمار کاتالوگ/صفحه/نمایه یکی نیست")
    if used - images:
        errors.append("تصویر ارجاع‌شده بدون فایل: %d" % len(used - images))
    if images - used:
        errors.append("تصویر بی‌استفاده: %d" % len(images - used))
    return errors


def compare_facets(facets):
    fixture = pathlib.Path(__file__).resolve().parent / "fixtures" / "bank_filter_facets_v424.json"
    if not fixture.is_file():
        return None
    baked = [f for f in json.loads(fixture.read_text(encoding="utf-8"))["facets"] if f["grade"] == GRADE]
    if not baked:
        return None
    return json.loads(compact(facets)) == baked


def main(argv=None):
    ap = argparse.ArgumentParser(description="ساخت بانک مرجع پایهٔ دوازدهم")
    ap.add_argument("--src", required=True, help="پوشهٔ ۱۸ فایل HTML")
    ap.add_argument("--out", required=True, help="پوشهٔ خروجی (خالی یا تازه)")
    ap.add_argument("--base", default=DEFAULT_BASE, help="ریشهٔ عمومی بانک")
    args = ap.parse_args(argv)
    src, out = pathlib.Path(args.src), pathlib.Path(args.out)
    if not src.is_dir():
        print("CONVERT_G12: FAIL — پوشهٔ منبع پیدا نشد:", src)
        return 1
    if out.exists() and any(out.iterdir()):
        print("CONVERT_G12: FAIL — پوشهٔ خروجی خالی نیست:", out)
        return 1
    result = convert(src, out, args.base)
    if result is None:
        return 1
    build, total, changed, problems = result
    errors = verify(out, total)
    same = compare_facets(build.facets)
    facets_path = out.parent / (out.name + "_facets.json")
    facets_path.write_bytes(compact(build.facets))
    lines = ["بانک مرجع پایهٔ دوازدهم — %d سؤال، %d صفحه، %d تکهٔ فهرست، %d تصویر"
             % (total, build.page_no, build.shard_no, len(build.images)), ""]
    lines += ["%s | %s | %d" % item for item in build.bank_counts]
    lines += ["", "نمادهای ریزِ تبدیل‌شده به متن: %d" % sum(build.glyphs.values()),
              "تصویر ریز ناشناخته (تصویر مانده): %d" % len(build.unknown_tiny),
              "رکوردهای کنارگذاشته: %d" % len(build.skipped)]
    lines += ["  %s i=%s %s" % s for s in build.skipped]
    lines += ["", "رشته‌های لاتین/عددیِ وارونه: %d اصلاح شد، %d دست‌نخورده ماند"
              % (build.order["ltr_runs"], build.order["ltr_left"])]
    lines += ["", "نیازمند بازبینی منبع: %d" % len(build.defects)]
    lines += ["  %d | %s i=%s | %s" % d for d in build.defects]
    if problems:
        lines += ["", "فایل‌های نادیده‌گرفته‌شده:"] + ["  " + p for p in problems]
    if changed:
        lines += ["", "⚠ محتوای این منابع با نسخهٔ بررسی‌شده فرق دارد:"] + ["  " + c for c in changed]
    report = out.parent / (out.name + "_report.txt")
    report.write_text("\n".join(lines) + "\n", encoding="utf-8")
    size = sum(p.stat().st_size for p in out.rglob("*") if p.is_file())
    print("سؤال: %d | صفحه: %d | تکهٔ فهرست: %d | تصویر: %d | حجم: %.0f مگابایت"
          % (total, build.page_no, build.shard_no, len(build.images), size / 1048576))
    print("گزارش:", report)
    if changed:
        print("⚠ محتوای منبع با نسخهٔ بررسی‌شده فرق دارد:", "، ".join(changed))
    if same is not None:
        print("برچسب فیلترهای اپ/سایت:", "هماهنگ" if same else "⚠ ناهماهنگ")
    if errors:
        print("CONVERT_G12: FAIL —", "؛ ".join(errors[:8]))
        return 1
    print("CONVERT_G12: PASS")
    return 0


if __name__ == "__main__":
    sys.exit(main())
