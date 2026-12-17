#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""V423 — «خطا در سرور» هنوز هست: اتصال مستقیم اول + ثبت شاهد واقعی روی دستگاه.

وضعیت: V422 (نسخهٔ 1.04.54) منتشر شد ولی خطا ماند. پس به‌جای حدس بیشتر، دو کار:

    ۱) تغییر مسیر بر پایهٔ همان شاهد موجود: سایت روی همین شبکه سالم است و سایت از
       «اتصال مستقیم به Supabase» استفاده می‌کند، ولی اپ اول پل‌های جایگزین را امتحان
       می‌کند (sb3، Netlify، Cloudflare). پس اپ اول مستقیم وصل می‌شود و اگر آن مسیر
       جواب نداد، خودکار به پل‌ها برمی‌گردد (سنجش، مسیر ناموفق را انتخاب نمی‌کند).

    ۲) «جعبهٔ سیاه»: هر خطای شبکه و هر پاسخ ۵xx و هر درخواست کندتر از ۸ ثانیه با
       میزبان + مسیر + زمان در برنامه ثبت می‌شود و در «تست اتصال به سرور» با دکمهٔ
       «کپی گزارش» در دسترس است. دفعهٔ بعد دیگر حدس نمی‌زنیم.

    ۳) صفحهٔ «تست اتصال به سرور» که در کد بود ولی به هیچ منویی وصل نبود، حالا در
       «تنظیمات» دکمه دارد.

    نسخه 1.04.55 + بلوک لیست تغییرات V423 + تست نگهبان تازه.

اجرا (WSL، از ریشهٔ مخزن):
    python3 V423_install.py             # اعمال + کامیت + push
    python3 V423_install.py --dry-run   # فقط بررسی
    python3 V423_install.py --no-push   # کامیت محلی
    python3 V423_install.py --rollback  # برگشت (git revert)
"""
import argparse
import os
import subprocess
import sys

VERSION = "1.04.55"
APP_VERSION = "text/APP_VERSION.txt"
CHANGELOG = "text/CHANGELOG_FA.txt"

ROUTER = "app/src/main/java/ir/exam/app/core/network/SupabaseRouter.kt"
FAILOVER = "app/src/main/java/ir/exam/app/core/network/RelayFailover.kt"
LOG = "app/src/main/java/ir/exam/app/core/network/NetworkFailureLog.kt"
SETTINGS = "app/src/main/java/ir/exam/app/ui/profile/ProfileSettingsScreen.kt"
TEST = "app/src/test/java/ir/exam/app/V423_NetworkEvidenceTest.kt"

CHANGELOG_BLOCK = """V423 (اپ 1.04.55) — اتصال مستقیم اول + ثبت شاهد خطای شبکه روی دستگاه
- اپ دیگر اول پل‌های جایگزین را امتحان نمی‌کند: اول به خود Supabase وصل می‌شود (همان مسیری که سایت روی آن سالم است) و اگر جواب نداد، خودکار به پل‌ها برمی‌گردد.
- هر خطای شبکه، هر پاسخ ۵xx و هر درخواست کندتر از ۸ ثانیه با میزبان و زمان در برنامه ثبت می‌شود؛ گزارشش در «تنظیمات → تست اتصال به سرور → کپی گزارش».
- صفحهٔ «تست اتصال به سرور» که در کد بود و به منو وصل نبود، حالا دکمه دارد.
- بدون تغییر در دیتابیس، کیف پول، پرداخت و قواعد امنیتی؛ نسخهٔ اپ 1.04.55.
"""

COMMIT_MSG = ("V423: try direct Supabase first (site path works on the carrier) + on-device "
              "network failure log and diagnostics entry so the next report is evidence, not a guess")

# ---------------------------------------------------------------- ۱) اتصال مستقیم اول
CAND_ANCHOR = '''    /** ترتیب تلاش: مسیرهای جایگزین، سپس اتصال مستقیم. */
    fun candidates(): List<String> = (relayBases() + directBase)'''
CAND_NEW = '''    /**
     * ترتیب تلاش: **اول اتصال مستقیم**، سپس مسیرهای جایگزین.
     *
     * V423 — چرا ترتیب عوض شد: سایت همان سرویس را روی همین شبکه سالم باز می‌کند و سایت از
     * اتصال مستقیم به پروژه استفاده می‌کند؛ ولی اپ اول پل‌ها را امتحان می‌کرد و اگر پل کند یا
     * نیمه‌کار بود، همهٔ صفحه‌ها «خطای سرور» می‌گرفتند. حالا مسیر مستقیم اولویت دارد و اگر در
     * سنجش پاسخ نداد یا درخواستی روی آن شکست خورد، همان میان‌گیر، مسیر بعدی را فعال می‌کند.
     */
    fun candidates(): List<String> = (listOf(directBase) + relayBases())'''

# ---------------------------------------------------------------- ۲) جعبهٔ سیاه
LOG_SOURCE = '''package ir.exam.app.core.network

import java.text.SimpleDateFormat
import java.util.Collections
import java.util.Date
import java.util.Locale

/**
 * V423 — «جعبهٔ سیاه» شبکه.
 *
 * چرا: پیام «خطا در سرور» فقط می‌گوید چیزی شکست خورد، نه کجا و نه چه وقت. برای تشخیص، هر خطای
 * شبکه، هر پاسخ ۵xx و هر درخواست کندتر از [SLOW_MS] با میزبان و مسیر و مدت ثبت می‌شود و در
 * صفحهٔ «تست اتصال به سرور» با دکمهٔ «کپی گزارش» در دسترس است.
 *
 * نکتهٔ حریم خصوصی: فقط میزبان و مسیر ثبت می‌شود؛ پارامترهای نشانی (توکن، شناسه، کوئری) نه.
 * فهرست حداکثر [MAX] خط آخر را نگه می‌دارد و در حافظهٔ برنامه است، نه روی سرور.
 */
object NetworkFailureLog {

    private const val MAX = 30
    private const val SLOW_MS = 8_000L
    private const val LINE_MAX = 180

    private val entries = Collections.synchronizedList(mutableListOf<String>())

    private fun clock(): String =
        SimpleDateFormat("HH:mm:ss", Locale.US).format(Date())

    private fun hostOf(url: String): String =
        runCatching { java.net.URI(url).host }.getOrNull().orEmpty()

    private fun pathOf(url: String): String =
        runCatching { java.net.URI(url).path }.getOrNull().orEmpty()

    /** ثبت یک ردیف؛ `outcome` مثل «HTTP 502» یا نام کلاس خطا. */
    fun record(url: String, outcome: String, ms: Long, note: String = "") {
        val parts = mutableListOf(clock(), hostOf(url), pathOf(url), outcome, ms.toString() + "ms")
        if (note.isNotBlank()) parts += note
        val line = parts.filter { it.isNotBlank() }.joinToString(" | ")
        entries.add(0, line.take(LINE_MAX))
        while (entries.size > MAX) entries.removeAt(entries.size - 1)
    }

    /** پاسخ سرور: ۵xx همیشه ثبت می‌شود، بقیه فقط اگر کند بوده باشند. */
    fun recordResponse(url: String, code: Int, ms: Long) {
        if (code >= 500) record(url, "HTTP " + code, ms)
        else if (ms >= SLOW_MS) record(url, "کند HTTP " + code, ms, "بیش از ۸ ثانیه")
    }

    /** خطای شبکه (قطع، تایم‌اوت، TLS، نام دامنه). */
    fun recordFailure(url: String, error: Throwable, ms: Long) {
        val note = error.message.orEmpty().take(60)
        record(url, error.javaClass.simpleName, ms, note)
    }

    fun clear() {
        entries.clear()
    }

    /** متن گزارش برای صفحهٔ تست اتصال؛ اگر چیزی ثبت نشده باشد یک خط کوتاه. */
    fun report(): String = synchronized(entries) {
        if (entries.isEmpty()) "ثبت نشده (هیچ خطا یا کندی‌ای دیده نشد)" else entries.joinToString("\\n")
    }
}
'''

# ---------------------------------------------------------------- ۳) ثبت در میان‌گیر
FAILOVER_ANCHOR = '''        return try {
            chain.proceed(request)
        } catch (network: IOException) {'''
FAILOVER_NEW = '''        // V423 — جعبهٔ سیاه: هر شکست و هر پاسخ ۵xx و هر درخواست کند ثبت می‌شود.
        val started = System.currentTimeMillis()
        return try {
            val response = chain.proceed(request)
            NetworkFailureLog.recordResponse(
                request.url.toString(),
                response.code,
                System.currentTimeMillis() - started
            )
            response
        } catch (network: IOException) {
            NetworkFailureLog.recordFailure(
                request.url.toString(),
                network,
                System.currentTimeMillis() - started
            )'''

# ---------------------------------------------------------------- ۴) گزارش
REPORT_ANCHOR = '''        lines += "نوع انتخاب: " + (manualBase()?.let { "دستی" } ?: "خودکار")'''
REPORT_NEW = '''        lines += "نوع انتخاب: " + (manualBase()?.let { "دستی" } ?: "خودکار")
        // V423 — شاهد واقعی: آخرین خطاها و کندی‌های ثبت‌شده روی همین دستگاه.
        lines += "— آخرین خطا/کندی شبکه —"
        lines += NetworkFailureLog.report()'''

# ---------------------------------------------------------------- ۵) دکمهٔ تنظیمات
SETTINGS_ANCHOR = '''        item {
            OutlinedButton(onClick = viewModel::resetAppearance, modifier = Modifier.fillMaxWidth()) {
                Text("بازگردانی تنظیمات ظاهری")
            }
        }'''
SETTINGS_NEW = '''        item {
            OutlinedButton(onClick = viewModel::resetAppearance, modifier = Modifier.fillMaxWidth()) {
                Text("بازگردانی تنظیمات ظاهری")
            }
        }
        // V423 — صفحهٔ «تست اتصال به سرور» در کد بود ولی هیچ منویی آن را نشان نمی‌داد؛
        // حالا از همین‌جا باز می‌شود و گزارش‌اش (همراه با آخرین خطاهای ثبت‌شده) کپی می‌شود.
        item {
            var showNetDiag by remember { mutableStateOf(false) }
            OutlinedButton(
                onClick = { showNetDiag = !showNetDiag },
                modifier = Modifier.fillMaxWidth()
            ) {
                Text(if (showNetDiag) "بستن تست اتصال به سرور" else "تست اتصال به سرور")
            }
            if (showNetDiag) NetworkDiagnosticsCard()
        }'''

# ---------------------------------------------------------------- ۶) تست تازه
TEST_SOURCE = '''package ir.exam.app

import java.io.File
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * V423 — نگهبان «شاهد شبکه»:
 * ۱) اتصال مستقیم باید اولین گزینهٔ تلاش باشد (سایت روی همین مسیر سالم است).
 * ۲) میان‌گیر باید خطا و پاسخ ۵xx و کندی را در جعبهٔ سیاه ثبت کند.
 * ۳) گزارش پشتیبانی باید جعبهٔ سیاه را نشان دهد.
 * ۴) صفحهٔ «تست اتصال به سرور» باید از تنظیمات باز شود.
 */
class V423_NetworkEvidenceTest {

    private fun root(): File {
        var dir: File? = File("").absoluteFile
        while (dir != null && !File(dir, "settings.gradle.kts").exists()) dir = dir.parentFile
        return dir ?: error("ریشهٔ مخزن پیدا نشد")
    }

    private fun source(relative: String): String = File(root(), relative).readText(Charsets.UTF_8)

    private val router by lazy { source("app/src/main/java/ir/exam/app/core/network/SupabaseRouter.kt") }
    private val failover by lazy { source("app/src/main/java/ir/exam/app/core/network/RelayFailover.kt") }
    private val log by lazy { source("app/src/main/java/ir/exam/app/core/network/NetworkFailureLog.kt") }
    private val settings by lazy { source("app/src/main/java/ir/exam/app/ui/profile/ProfileSettingsScreen.kt") }

    @Test
    fun `direct connection is tried before relays`() {
        assertTrue("ترتیب تازه", "fun candidates(): List<String> = (listOf(directBase) + relayBases())" in router)
    }

    @Test
    fun `network failures are recorded`() {
        assertTrue("ثبت خطا", "NetworkFailureLog.recordFailure(" in failover)
        assertTrue("ثبت پاسخ", "NetworkFailureLog.recordResponse(" in failover)
        assertTrue("حد کندی", "private const val SLOW_MS = 8_000L" in log)
        assertTrue("بدون کوئری در گزارش", "java.net.URI(url).path" in log)
    }

    @Test
    fun `support report carries the black box`() {
        assertTrue("بخش گزارش", "— آخرین خطا/کندی شبکه —" in router)
        assertTrue("متن جعبهٔ سیاه", "lines += NetworkFailureLog.report()" in router)
    }

    @Test
    fun `diagnostics screen has an entry point`() {
        assertTrue("دکمهٔ تست اتصال", "تست اتصال به سرور" in settings)
        assertTrue("کارت تشخیص", "NetworkDiagnosticsCard()" in settings)
    }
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


def write(p, text):
    os.makedirs(os.path.dirname(p) or ".", exist_ok=True)
    with open(p, "w", encoding="utf-8", newline="\n") as f:
        f.write(text)


def replace_once(text, old, new, label):
    if text.count(old) != 1:
        raise RuntimeError("متن نشانه برای «%s» %d بار پیدا شد (باید ۱ باشد)" % (label, text.count(old)))
    return text.replace(old, new, 1)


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
        if "V423" not in head:
            sys.exit("  ❌ آخرین کامیت مربوط به V423 نیست؛ چیزی برنگشت.")
        run(["git", "revert", "--no-edit", "HEAD"], root)
        print("  ✅ " + run(["git", "log", "-1", "--oneline"], root).stdout.strip())
        if a.no_push:
            print("\n--no-push: برگشت فقط محلی است.")
        else:
            r = run(["git", "push", "origin", br], root, check=False)
            print("  " + ("✅ ارسال شد" if r.returncode == 0 else "⚠️ ارسال نشد: " + r.stderr[-200:]))
        return

    print("\n=== ۱) وضعیت ===")
    run(["git", "fetch", "origin"], root, check=False)
    print("  نسخهٔ فعلی: " + read(os.path.join(root, APP_VERSION)).strip())

    upstream = "origin/" + br
    behind = run(["git", "rev-list", "--count", "HEAD.." + upstream], root, check=False).stdout.strip()
    ahead = run(["git", "rev-list", "--count", upstream + "..HEAD"], root, check=False).stdout.strip()
    behind_n = int(behind) if behind.isdigit() else 0
    ahead_n = int(ahead) if ahead.isdigit() else 0
    if behind_n > 0:
        sys.exit(
            "  ❌ مخزن شما %d کامیت از GitHub عقب‌تر است؛ اجرا متوقف شد (هیچ فایلی تغییر نکرد).\n"
            "     اول: git pull --ff-only   و بعد همین بسته را دوباره اجرا کنید.\n" % behind_n
        )
    if ahead_n > 0:
        print("  ⚠️ %d کامیت محلی دارید که در GitHub نیست (push خواهد شد)." % ahead_n)
    print("  شاخه هم‌گام با GitHub است ✅")

    router = read(os.path.join(root, ROUTER))
    failover = read(os.path.join(root, FAILOVER))
    settings = read(os.path.join(root, SETTINGS))

    print("\n=== ۲) کارها ===")
    plan = []

    if "listOf(directBase) + relayBases()" in router:
        print("  ⏭️  اتصال مستقیم از قبل اول است")
    else:
        plan.append(("cand", "اتصال مستقیم اول، پل‌ها بعد"))

    if os.path.isfile(os.path.join(root, LOG)):
        print("  ⏭️  جعبهٔ سیاه از قبل هست")
    else:
        plan.append(("log", "ساخت جعبهٔ سیاه شبکه (NetworkFailureLog.kt)"))

    if "NetworkFailureLog.recordResponse(" in failover:
        print("  ⏭️  ثبت خطا در میان‌گیر از قبل هست")
    else:
        plan.append(("record", "ثبت خطا/۵xx/کندی در میان‌گیر"))

    if "NetworkFailureLog.report()" in router:
        print("  ⏭️  گزارش جعبهٔ سیاه از قبل در گزارش هست")
    else:
        plan.append(("report", "آوردن جعبهٔ سیاه در گزارش پشتیبانی"))

    if "NetworkDiagnosticsCard()" in settings:
        print("  ⏭️  دکمهٔ تست اتصال از قبل در تنظیمات هست")
    else:
        plan.append(("settings", "دکمهٔ «تست اتصال به سرور» در تنظیمات"))

    if os.path.isfile(os.path.join(root, TEST)):
        print("  ⏭️  تست نگهبان V423 از قبل هست")
    else:
        plan.append(("test", "تست نگهبان تازه V423"))

    pv = os.path.join(root, APP_VERSION)
    cur = read(pv).strip()
    set_version = cur != VERSION
    if set_version:
        plan.append(("version", "شمارهٔ نسخه: %s → %s" % (cur, VERSION)))

    pc = os.path.join(root, CHANGELOG)
    ct = read(pc)
    head = CHANGELOG_BLOCK.splitlines()[0]
    set_changelog = not ct.startswith(head)
    if set_changelog:
        plan.append(("changelog", "افزودن بلوک لیست تغییرات %s" % VERSION))

    if not plan:
        print("\n⏭️  همه‌چیز از قبل اعمال شده است؛ کاری نماند.")
        return

    for op in plan:
        print("  ✅ " + op[1])
    if a.dry_run:
        print("\n--dry-run: هیچ فایلی نوشته نشد.")
        return

    for op in plan:
        kind = op[0]
        if kind == "cand":
            router = replace_once(router, CAND_ANCHOR, CAND_NEW, "ترتیب مسیرها")
            write(os.path.join(root, ROUTER), router)
        elif kind == "log":
            write(os.path.join(root, LOG), LOG_SOURCE)
        elif kind == "record":
            failover = replace_once(failover, FAILOVER_ANCHOR, FAILOVER_NEW, "ثبت در میان‌گیر")
            write(os.path.join(root, FAILOVER), failover)
        elif kind == "report":
            router = replace_once(router, REPORT_ANCHOR, REPORT_NEW, "گزارش")
            write(os.path.join(root, ROUTER), router)
        elif kind == "settings":
            settings = replace_once(settings, SETTINGS_ANCHOR, SETTINGS_NEW, "دکمهٔ تنظیمات")
            write(os.path.join(root, SETTINGS), settings)
        elif kind == "test":
            write(os.path.join(root, TEST), TEST_SOURCE)

    if set_version:
        write(pv, VERSION + "\n")
    if set_changelog:
        write(pc, CHANGELOG_BLOCK + "\n" + ct)

    print("\n=== ۳) کامیت ===")
    run(["git", "add", "-A"], root)
    r = run(["git", "commit", "-m", COMMIT_MSG], root, check=False)
    if r.returncode == 0:
        print("  " + run(["git", "log", "-1", "--oneline"], root).stdout.strip())
    elif "nothing to commit" in (r.stdout or "") + (r.stderr or ""):
        print("  چیزی برای کامیت نبود")
    else:
        print("  ❌ کامیت انجام نشد:\n" + (r.stdout or "") + (r.stderr or ""))
        sys.exit("  تغییرات روی دیسک هست ولی کامیت نشد.")

    if a.no_push:
        print("\n--no-push: کامیت محلی ماند.")
    else:
        print("\n=== ۴) ارسال ===")
        r = run(["git", "push", "origin", br], root, check=False)
        if r.returncode == 0:
            print("  ✅ ارسال شد")
        else:
            message = (r.stderr or "") + (r.stdout or "")
            print("  ❌ ارسال نشد:\n" + message[-500:])
            if "non-fast-forward" in message or "behind" in message:
                print("  ℹ️ اول «git pull --rebase» و بعد همین بسته را دوباره اجرا کنید.")

    print("""
✅ انجام شد.
   ۱) Actions → «آزمون آنلاین» → APK نسخهٔ 1.04.55 → نصب.
   ۲) اگر باز خطا دید:
        تنظیمات → «تست اتصال به سرور» → «تست اتصال» → «کپی گزارش»
      و همان متن را بفرستید. حالا گزارش شامل «آخرین خطا/کندی شبکه» با میزبان و زمان است.

برگشت: python3 V423_install.py --rollback
""")


if __name__ == "__main__":
    main()
