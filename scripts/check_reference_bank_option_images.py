#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""V360.8 — نگهبان «تصویر گزینه فقط کنار همان گزینه».

چرا لازم شد: شاردها تصویر گزینهها را فقط در image_urls داشتند و اپ/سایت
هر تصویری را که در answer_html نبود «تصویر سؤال» حساب میکردند؛ پس
تصویر گزینههای تستی زیر متن سؤال میرفت. اکنون شارد questions/g1.json
فیلد option_images دارد (همتراز با options) و سورس اپ/سایت آن را میخواند.

این نگهبان:
  ۱) پین میکند که سازندهٔ شارد، سورس اپ و سورس سایت فیلد تازه را دارند؛
  ۲) شارد واقعی را (با --shard) از نظر همترازی و سالمبودن نشانیها میسنجد؛
  ۳) --selftest روی نمونهٔ ساختگی، هم حالت سالم و هم حالت خراب را میآزماید؛
  ۴) V360.9 — کش شاردها حتماً شکسته شود و شارد کهنه قابل تشخیص باشد.
"""
import argparse
import json
import pathlib
import re
import sys
import subprocess
import tempfile

from reference_bank_cache_contract import shared_version

ROOT = pathlib.Path(__file__).resolve().parent.parent
fails = []


def ok(name, cond, extra=""):
    print(("  ✓ " if cond else "  ✗ ") + name + ((" — " + str(extra)[:200]) if extra and not cond else ""))
    if not cond:
        fails.append(name)


def validate_shard(path):
    """بررسی یک شارد questions/gN.json؛ برمیگرداند (تعداد خطاها، گزارش)."""
    try:
        data = json.loads(pathlib.Path(path).read_text(encoding="utf-8"))
    except Exception as e:
        return 1, ["شارد خوانده نشد: " + str(e)[:160]]
    if not isinstance(data, dict) or not data:
        return 1, ["شارد خالی یا نادرست است"]
    problems, rows_with = [], 0
    for key, q in data.items():
        if not isinstance(q, dict):
            problems.append(key + ": ردیف شیء نیست")
            continue
        opts = q.get("options") or []
        oi = q.get("option_images")
        if oi is None:
            problems.append(key + ": option_images وجود ندارد")
            continue
        if not isinstance(oi, list) or len(oi) != len(opts):
            problems.append(key + ": طول option_images با options برابر نیست")
            continue
        allu = set(q.get("image_urls") or [])
        oh = q.get("option_html")
        if oh is not None:
            if not isinstance(oh, list) or len(oh) != len(opts):
                problems.append(key + ": طول option_html با options برابر نیست")
                continue
            max_imgs = 0
            for i, h in enumerate(oh):
                if not isinstance(h, str):
                    problems.append(key + ": option_html[" + str(i) + "] رشته نیست")
                    continue
                imgs = re.findall(r'<img[^>]+src=["\']([^"\']+)["\']', h)
                max_imgs = max(max_imgs, len(imgs))
                for u in imgs:
                    if u not in allu:
                        problems.append(key + ": تصویر option_html گزینه " + str(i) + " در image_urls نیست")
            if max_imgs < 2:
                problems.append(key + ": option_html ثبت شده ولی هیچ گزینهای دو تصویر ندارد")
        for i, u in enumerate(oi):
            if not u:
                continue
            rows_with += 1
            if u not in allu:
                problems.append(key + ": تصویر گزینه " + str(i) + " در image_urls نیست")
            # همرسانی یک تصویر میان گزینه و توضیح پاسخ در دادهٔ واقعی
            # مجاز است (تصویر یکسان، دو جای درست)؛ خطا محسوب نمیشود.
    return len(problems), problems, rows_with


def mapper_keeps_question_image_roles(mapper):
    """V412: pin the 16-image stem source, never the mixed/option/answer list.

    Check the complete assignment up to aImages, not a substring that would
    also accept `.take(16) + optionImageList` or a multiline `.plus(...)`.
    """
    assignment = re.search(r"\bval[ \t]+qImages[ \t]*=[ \t]*(.*?)\n[ \t]*val[ \t]+aImages\b", mapper, re.S)
    if not assignment or not re.fullmatch(r"questionImageUrls\.take\([ \t]*(?:16|questionImageLimit)[ \t]*\)", assignment.group(1).strip()):
        return False
    return re.search(r"(?m)^[ \t]*images[ \t]*=[ \t]*qImages\.map[ \t]*\{[ \t]*MediaDraft\(uri[ \t]*=[ \t]*it\)[ \t]*\},[ \t]*$", mapper) is not None


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--shard", help="مسیر شارد questions/gN.json برای بررسی واقعی")
    ap.add_argument("--selftest", action="store_true")
    args = ap.parse_args()

    print("=== پینهای سورس ===")
    review = (ROOT / "scripts/review_reference_bank.py").read_text(encoding="utf-8")
    ok("سازندهٔ شارد option_images مینویسد", '"option_images": option_images' in review)
    ok("ترتیب تصویر گزینهها حفظ میشود", "image_urls_in_order" in review)
    models = (ROOT / "app/src/main/java/ir/exam/app/domain/bank/ReferenceBankModels.kt").read_text(encoding="utf-8")
    ok("مدل اپ فیلد تازه را میخواند", '@SerialName("option_images")' in models)
    # V386 — گزینهٔ چندتصویری: فلد افزوده option_html در مدل و سایت.
    ok("مدل اپ فیلد option_html را میخواند", '@SerialName("option_html")' in models)
    if "optionOnly" in models:  # main — union تصاویر option_html در صورت سؤال
        ok("مدل اپ تصاویر option_html را برای صورت سؤال جدا میکند", "optionHtmlList.flatMap" in models)
    else:  # staging — صورت سؤال فقط از q_html (بدون مسیر گزینه)
        ok("مدل اپ (staging) صورت سؤال را فقط از q_html میگیرد", "imageUrlsFromHtml(qHtml)" in models)
    ok("مدل اپ تصویر هر گزینه را از option_html میخواند", "fun optionImageUrlsAt" in models)
    ok("صورت سؤال فقط تصویرهای q_html را میگیرد", "imageUrlsFromHtml(qHtml)" in models)
    mapper = (ROOT / "app/src/main/java/ir/exam/app/ui/bank/ReferenceBankMapper.kt").read_text(encoding="utf-8")
    ok("نگاشت اپ تصویر گزینهها را میگذارد", "optionImages = optionImagesForDraft" in mapper)
    ok("نگاشت اپ تصویر گزینهها را وارد متن سؤال نمیکند", mapper_keeps_question_image_roles(mapper))
    ref = (ROOT / "site/src/refbank.js").read_text(encoding="utf-8")
    ok("سایت option_html را میخواند", "p.option_html" in ref)
    ok("سایت option_html را رندر میکند", "p.option_html[i]" in ref)
    ok("سایت option_images میخواند", "p.option_images" in ref)
    ok("سایت optionImages میسازد", "q.optionImages = q.type === 'multiple'" in ref)
    ok("سایت صورت سؤال را از q_html میگیرد", "imgUrls(p.q_html || '')" in ref)
    uploader = (ROOT / "scripts/upload_reference_bank.py").read_text(encoding="utf-8")
    ok("بارگذار تکفایل دارد", '"--only"' in uploader)

    print("\n=== V360.9 — شارد تازه حتماً خوانده شود ===")
    try:
        cache_version = shared_version(models, ref)
    except ValueError:
        cache_version = None
    ok("اپ کلید نسخه دارد و با سایت همسان است", cache_version is not None)
    ok("اپ نشانی نسخهدار میسازد", "fun shardUrl(path: String)" in models)
    ok("مخزن اپ از نشانی نسخهدار میخواند",
       "ReferenceBankContract.shardUrl(path)" in
       (ROOT / "app/src/main/java/ir/exam/app/data/repository/ReferenceBankRepository.kt").read_text(encoding="utf-8"))
    ok("اپ شارد کهنه را تشخیص میدهد", "val shardIsStale: Boolean" in models)
    ok("اپ null بودن فیلد را نگه میدارد", "List<String?>? = null" in models)
    ok("سایت کلید نسخهٔ معتبر و همسان با اپ دارد", cache_version is not None)
    ok("سایت با اعتبارسنجی می‌خواند و کش محلی دارد", "cache: 'no-cache'" in ref and "indexedDB" in ref)
    ok("سایت حافظهٔ درونبرنامهای را پاک میکند", "cache.catalog = {}" in ref)
    ok("سایت شارد کهنه را نشان میدهد", "p.option_images === undefined" in ref)
    ok("دیگر force-cache باقی نمانده", "cache: 'force-cache'" not in ref)
    ok("دکمهٔ بررسی شارد در رابط حذف شده", "بررسی شارد" not in ref)
    builder = (ROOT / "site/src/builder.js").read_text(encoding="utf-8")
    ok("توضیح پاسخ با ویرایشگر نماددار است", "tokenTextarea(ansTa, {small: true})" in builder)
    shell = (ROOT / "site/src/app.js").read_text(encoding="utf-8")
    ok("بزرگنمایی یکپارچهٔ تصاویر هست", "function openImagePreview(src, alt)" in shell)
    ok("تصویر کوچک با cursor zoom دارد", "arena-image-preview-thumb" in shell)
    ok("ضربدر بستن تصویر دارد", "بستن تصویر" in shell)

    print("\n=== شارد ===")
    if args.shard:
        result = validate_shard(args.shard)
        if len(result) == 3:
            n, problems, rows_with = result
        else:
            n, problems, rows_with = result[0], result[1], 0
        ok("شارد سالم است", n == 0, problems[:5])
        print("  ردیفهای دارای تصویر گزینه:", rows_with)

    if args.selftest:
        print("\n=== خودآزمون ===")
        # V412: accepting the new capacity must not weaken role isolation.
        good_mapper = "val qImages = questionImageUrls.take(16)\nval aImages = answerImageUrls.take(12)\nimages = qImages.map { MediaDraft(uri = it) },\n"
        bad_mappers = {
            "old_eight_image_truncation": good_mapper.replace("take(16)", "take(8)"),
            "mixed_image_urls": good_mapper.replace("questionImageUrls", "imageUrls"),
            "option_images_appended": good_mapper.replace("take(16)", "take(16) + optionImageList.filterNotNull()"),
            "answer_images_appended": good_mapper.replace("take(16)", "take(16) + answerImageUrls"),
            "multiline_option_append": good_mapper.replace("take(16)", "take(16)\n    .plus(optionImageList.filterNotNull())"),
            "draft_bypasses_filtered_list": good_mapper.replace("images = qImages.map", "images = imageUrls.map"),
        }
        ok("V412 ten-image stem capacity with strict image-role source", mapper_keeps_question_image_roles(good_mapper))
        for name, bad_mapper in bad_mappers.items():
            ok("V412 mapper rejects " + name, not mapper_keeps_question_image_roles(bad_mapper))
        good = {"1": {
            "options": ["الف", "ب"],
            "option_images": ["https://x/o1.webp", "https://x/o2.webp"],
            "q_html": '<div><img src="https://x/q.webp"></div>',
            "answer_html": '<div><img src="https://x/a.webp"></div>',
            "image_urls": ["https://x/q.webp", "https://x/o1.webp", "https://x/o2.webp", "https://x/a.webp"],
        }}
        bad_len = json.loads(json.dumps(good))
        bad_len["1"]["option_images"] = ["https://x/o1.webp"]
        bad_url = json.loads(json.dumps(good))
        bad_url["1"]["option_images"] = ["https://x/o1.webp", "https://y/nope.webp"]
        with tempfile.TemporaryDirectory(prefix="v360_8_guard_") as d:
            root = pathlib.Path(d)
            for name, payload, expect_ok in (("good", good, True), ("bad_len", bad_len, False), ("bad_url", bad_url, False)):
                f = root / (name + ".json")
                f.write_text(json.dumps(payload, ensure_ascii=False), encoding="utf-8")
                n = validate_shard(f)[0]
                ok("نمونهٔ " + name + " درست تشخیص داده شد", (n == 0) == expect_ok, n)

    # Metadata-only language sharing regression; run under existing web and app CI.
    try:
        shared_test = subprocess.run(
            ["node", str(ROOT / "scripts/check_g10_language_tracks.js")],
            cwd=ROOT, capture_output=True, text=True, timeout=60)
        ok("G10 language banks: four tracks, one row and legacy isolation", shared_test.returncode == 0,
           (shared_test.stdout + shared_test.stderr)[-200:])
    except (OSError, subprocess.TimeoutExpired) as exc:
        ok("language sharing regression runner available", False, type(exc).__name__)

    # V415: exact four-track shared membership and full621 actual payload draft gate.
    try:
        environment_test = subprocess.run(
            ["node", str(ROOT / "scripts/check_g11_environment_tracks.js")],
            cwd=ROOT, capture_output=True, text=True, timeout=60)
        ok("V415 environment: shared four tracks, scoped cache and621 actual payloads",
           environment_test.returncode == 0, (environment_test.stdout + environment_test.stderr)[-200:])
    except (OSError, subprocess.TimeoutExpired) as exc:
        ok("environment regression runner available", False, type(exc).__name__)

    # V417: four-track English, approved manual anomalies and exact17-image preservation.
    try:
        english_test = subprocess.run(["node", str(ROOT / "scripts/check_g11_english_tracks.js")], capture_output=True, text=True, timeout=120)
        ok("V417 English: four tracks, scoped cache and all17 note images", english_test.returncode == 0, (english_test.stdout + english_test.stderr)[-200:])
    except Exception as exc:
        ok("English regression runner available", False, type(exc).__name__)

    # V416: exact science/math geology bank and real source regression fixtures.
    try:
        geology_test = subprocess.run(
            ["node", str(ROOT / "scripts/check_g11_geology_tracks.js")],
            cwd=ROOT, capture_output=True, text=True, timeout=60)
        ok("V416 geology: shared science/math, scoped cache and real source fixtures",
           geology_test.returncode == 0, (geology_test.stdout + geology_test.stderr)[-200:])
    except (OSError, subprocess.TimeoutExpired) as exc:
        ok("geology regression runner available", False, type(exc).__name__)

    # V414: actual chemistry fixtures on both existing CI gates.
    try:
        chemistry_test = subprocess.run(
            ["node", str(ROOT / "scripts/check_g11_chemistry_science_tracks.js")],
            cwd=ROOT, capture_output=True, text=True, timeout=60)
        ok("V414 chemistry: source fixtures, notes, manual warnings and science-only cache",
           chemistry_test.returncode == 0, (chemistry_test.stdout + chemistry_test.stderr)[-200:])
    except (OSError, subprocess.TimeoutExpired) as exc:
        ok("chemistry regression runner available", False, type(exc).__name__)

    # V413: keep real biology payload draft/track/cache fixtures on existing CI.
    try:
        biology_test = subprocess.run(
            ["node", str(ROOT / "scripts/check_g11_biology_science_tracks.js")],
            cwd=ROOT, capture_output=True, text=True, timeout=60)
        ok("V413 biology: source fixtures, manual types, cache and science-only track",
           biology_test.returncode == 0, (biology_test.stdout + biology_test.stderr)[-200:])
    except (OSError, subprocess.TimeoutExpired) as exc:
        ok("biology regression runner available", False, type(exc).__name__)

    # Web-only answer rendering guard; exercised by existing site CI without workflow edits.
    try:
        answer_test = subprocess.run(
            ["node", str(ROOT / "scripts/check_reference_bank_answer_images.js")],
            cwd=ROOT, capture_output=True, text=True, timeout=60)
        ok("answer images: bank, preview and unchanged exam transfer", answer_test.returncode == 0,
           (answer_test.stdout + answer_test.stderr)[-200:])
    except (OSError, subprocess.TimeoutExpired) as exc:
        ok("answer image regression runner available", False, type(exc).__name__)

    print()
    if fails:
        print("REFERENCE_BANK_OPTION_IMAGES: FAIL (%d مورد)" % len(fails))
        for f in fails:
            print("  ✗ " + f)
        return 1
    print("REFERENCE_BANK_OPTION_IMAGES: PASS")
    return 0


if __name__ == "__main__":
    sys.exit(main())
