#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""V422 — کندی و «خطا در سرور» اپ در شبکهٔ همراه اول: چرخش مسیر در همان درخواست.

ریشهٔ مشکل (از روی کد فعلی، نه حدس):
    ۱) انتخاب مسیر فقط با یک سنجش سبک (`/auth/v1/health`) انجام می‌شود و تا تغییر شبکه ثابت
       می‌ماند. اگر همان مسیر برای درخواست سنگین (بانک مرجع، آزمون‌ها) پاسخ ندهد، هیچ راه
       جایگزینی نیست؛ چرخش مسیر فقط در «ورود» استفاده می‌شد ⇒ پیام «خطا در سرور».
    ۲) میزبان اصلی پل (`sb3.onlineexam.ir`) در فهرست «نشانی‌های تثبیت‌شده» نبود؛ در شبکه‌ای که
       پرس‌وجوی نام کند/دستکاری‌شده است، اپ ثانیه‌ها منتظر DNS می‌ماند (کندی) یا نشانی اشتباه
       می‌گیرد (خطا).
    ۳) سنجش، فقط پاسخ ۲xx را «سالم» می‌شمرد؛ پلی که با ۴۰۱ پاسخ می‌دهد (یعنی سرور زنده است)
       «خراب» علامت می‌خورد و انتخاب نمی‌شد.
    ۴) شاردهای بانک مرجع چند مگابایتی‌اند و سقف انتظار خواندن ۳۰ ثانیه برای دادهٔ همراه اول کم بود.

چه کاری می‌کند:
    • تثبیت نشانی سرور ایرانی خودمان: sb3.onlineexam.ir → 95.38.160.168
    • میان‌گیر تازهٔ RelayFailoverInterceptor: درخواست‌های خواندنی (GET/HEAD/OPTIONS) که با خطای
      شبکه شکست بخورند، یک بار روی مسیر بعدی تکرار می‌شوند (نوشتاری‌ها دست‌نخورده می‌مانند).
    • سنجش: پاسخ‌های ۲۰۰ـ۳۹۹ و ۴۰۱/۴۰۳/۴۲۹ «سالم» شمرده می‌شوند؛ ۴۰۴ (مسیر مرده) و ۵xx نه.
    • اگر مسیر فعال بعد از سنجش کامل، دو برابر کندتر از مسیر سالم دیگر باشد، مسیر سریع‌تر فعال
      می‌شود (فقط وقتی نشستی روی دستگاه نیست).
    • شاردهای بانک مرجع: سقف خواندن ۴۵ ثانیه + پاییزگاه «کش کهنه» روی دستگاه.
    • نسخه 1.04.54 + بلوک لیست تغییرات V422 + تست نگهبان تازه (V422).

اجرا (WSL، از ریشهٔ مخزن):
    python3 V422_install.py             # اعمال + کامیت + push
    python3 V422_install.py --dry-run   # فقط بررسی
    python3 V422_install.py --no-push   # کامیت محلی
    python3 V422_install.py --rollback  # برگشت (git revert)
"""
import argparse
import os
import subprocess
import sys

VERSION = "1.04.54"
APP_VERSION = "text/APP_VERSION.txt"
CHANGELOG = "text/CHANGELOG_FA.txt"

DNS = "app/src/main/java/ir/exam/app/core/network/RelayDns.kt"
ROUTER = "app/src/main/java/ir/exam/app/core/network/SupabaseRouter.kt"
FAILOVER = "app/src/main/java/ir/exam/app/core/network/RelayFailover.kt"
BANK = "app/src/main/java/ir/exam/app/data/repository/ReferenceBankRepository.kt"
TEST = "app/src/test/java/ir/exam/app/V422_NetworkResilienceTest.kt"

CHANGELOG_BLOCK = """V422 (اپ 1.04.54) — رفع کندی و «خطا در سرور» اپ در شبکهٔ همراه اول
- درخواست‌های خواندنی (بانک مرجع، آزمون‌ها، پرونده‌ها) اگر با خطای شبکه شکست بخورند، خودکار روی مسیر بعدی تکرار می‌شوند؛ پیش‌تر چرخش مسیر فقط در ورود انجام می‌شد و بقیهٔ صفحه‌ها خطا می‌دادند.
- نشانی سرور ایرانی خودمان (sb3) تثبیت شد و سنجش مسیرها پاسخ‌های ۴۰۱/۴۰۳ را هم «سالم» می‌شمارد؛ سقف خواندن شاردهای بانک مرجع به ۴۵ ثانیه رسید.
- اگر مسیر فعال دو برابر کندتر از مسیر سالم دیگر باشد، مسیر سریع‌تر خودکار فعال می‌شود.
- بدون تغییر در دیتابیس، کیف پول، پرداخت و قواعد امنیتی؛ نسخهٔ اپ 1.04.54.
"""

COMMIT_MSG = ("V422: failing GET requests rotate to the next relay within the same call "
              "(MCI stalls) + pin sb3 address + healthier probe rule + stale-cache fallback")

# ------------------------------------------------------------------ ۱) RelayDns
DNS_PIN_ANCHOR = '''        "relay.onlineexam.ir" to listOf("104.21.72.122", "172.67.184.28"),'''
DNS_PIN_ADD = '''        "relay.onlineexam.ir" to listOf("104.21.72.122", "172.67.184.28"),
        // V422 — پل اصلی روی سرور ایرانی خودمان؛ نشانی ثابت است و تغییر نمی‌کند.
        // چرا تثبیت: در دادهٔ همراه اول پرس‌وجوی نام همین میزبان کند یا دستکاری می‌شود و اپ
        // ثانیه‌ها منتظر DNS می‌ماند (کندی) یا نشانی اشتباه می‌گیرد (خطای سرور)، در حالی که
        // خود سرور با همین نشانی عددی سالم پاسخ می‌دهد.
        "sb3.onlineexam.ir" to listOf("95.38.160.168"),'''

DNS_CLIENT_ANCHOR = '''            .retryOnConnectionFailure(true)
            .build()
    }'''
DNS_CLIENT_NEW = '''            .retryOnConnectionFailure(true)
            // V422 — اگر درخواست خواندنی با خطای شبکه شکست خورد، همان درخواست یک بار روی
            // مسیر بعدی تکرار می‌شود (بدون نیاز به بستن و بازکردن صفحه).
            .addInterceptor(RelayFailoverInterceptor())
            .build()
    }

    /**
     * V422 — نسخهٔ «خواندن سنگین»: شاردهای بانک مرجع چند مگابایتی‌اند و در دادهٔ همراه اول
     * کند خوانده می‌شوند؛ سقف انتظار ۳۰ ثانیهٔ [client] برای همین درخواست‌ها کم بود.
     */
    fun withLongRead(ms: Long): OkHttpClient = client.newBuilder()
        .readTimeout(ms, TimeUnit.MILLISECONDS)
        .callTimeout(ms + 15_000L, TimeUnit.MILLISECONDS)
        .build()'''

DNS_PROBE_CLIENT_ANCHOR = '''    fun withTimeout(ms: Long): OkHttpClient = client.newBuilder()
        .connectTimeout(ms, TimeUnit.MILLISECONDS)'''
DNS_PROBE_CLIENT_NEW = '''    fun withTimeout(ms: Long): OkHttpClient = client.newBuilder()
        // V422 — سنجش مسیرها نباید خودش مسیر فعال را عوض کند؛ وگرنه هر سنجش ناموفق یک چرخش
        // بی‌مورد می‌سازد و انتخاب مسیر روی شبکهٔ ناپایدار به‌هم می‌ریزد.
        .apply { interceptors().removeAll { it is RelayFailoverInterceptor } }
        .connectTimeout(ms, TimeUnit.MILLISECONDS)'''

# ------------------------------------------------------------------ ۳) میان‌گیر تازه
FAILOVER_SOURCE = '''package ir.exam.app.core.network

import okhttp3.Interceptor
import okhttp3.Response
import java.io.IOException

/**
 * V422 — «چرخش مسیر در همان درخواست».
 *
 * ریشهٔ مشکل: انتخاب مسیر تنها با یک سنجش سبک (`/auth/v1/health`) انجام می‌شود و همان مسیر تا
 * تغییر شبکه یا اجرای بعدی برنامه ثابت می‌ماند. در شبکهٔ برخی اپراتورها (تجربهٔ همراه اول) همین
 * مسیرِ سالمِ سنجش‌شده برای درخواست‌های سنگین («بانک مرجع»، «آزمون‌ها»، «پرونده‌ها») پاسخ نمی‌دهد
 * یا وسط کار قطع می‌شود؛ نتیجه پیام «خطا در سرور» روی صفحه‌هایی بود که هیچ راه جایگزینی نداشتند
 * (چرخش مسیر پیش از این فقط در «ورود» استفاده می‌شد).
 *
 * کاری که این میان‌گیر می‌کند — فقط برای درخواست خواندنی (GET/HEAD/OPTIONS):
 *   ۱) بی‌درنگ مسیر بعدی فهرست فعال می‌شود،
 *   ۲) همان درخواست یک بار دیگر روی نشانی مسیر تازه تکرار می‌شود،
 *   ۳) سنجش کامل مسیرها در پس‌زمینه آغاز می‌شود تا مسیر بهتر تثبیت شود.
 *
 * چرا فقط خواندنی‌ها: تکرار درخواست نوشتاری (ساخت سفارش پرداخت، ثبت پاسخ، ارسال فایل) می‌تواند
 * رکورد تکراری بسازد. نوشتاری‌ها رفتار قبلی خود را دارند.
 *
 * چرا حلقهٔ بی‌پایان نیست: هدر [RETRY_HEADER] روی تلاش دوم گذاشته می‌شود؛ اگر آن هم شکست بخورد
 * خطا به لایهٔ بالاتر برمی‌گردد. اگر نشانی به مسیرهای خودمان تعلق نداشته باشد (مثل فایل بانک
 * مرجع روی ذخیرهٔ شیء)، هیچ تغییری انجام نمی‌شود و خطا همان‌طور بالا می‌رود.
 */
class RelayFailoverInterceptor : Interceptor {

    override fun intercept(chain: Interceptor.Chain): Response {
        val request = chain.request()
        if (!isIdempotent(request.method)) return chain.proceed(request)
        if (request.header(RETRY_HEADER) != null) return chain.proceed(request)

        return try {
            chain.proceed(request)
        } catch (network: IOException) {
            val rewritten = runCatching { SupabaseRouter.migrateUrl(request.url.toString()) }.getOrNull()
                ?: throw network
            if (rewritten == request.url.toString()) throw network
            runCatching { SupabaseRouter.refreshAsync() }
            val retried = request.newBuilder()
                .url(rewritten)
                .header(RETRY_HEADER, "1")
                .build()
            chain.proceed(retried)
        }
    }

    private fun isIdempotent(method: String): Boolean =
        method == "GET" || method == "HEAD" || method == "OPTIONS"

    private companion object {
        const val RETRY_HEADER = "X-Relay-Retry"
    }
}
'''

# ------------------------------------------------------------------ ۴) روتر
ROUTER_PROBE_ANCHOR = '''                val ms = System.currentTimeMillis() - started
                Probe(base, response.isSuccessful, ms, if (response.isSuccessful) "سالم" else "پاسخ سرور: ${response.code}")'''
ROUTER_PROBE_NEW = '''                val ms = System.currentTimeMillis() - started
                // V422 — «سالم» یعنی سرور پاسخ داد، نه فقط ۲xx: پل‌های ما برای درخواست بدون
                // نشست، ۴۰۱/۴۰۳ می‌دهند و پیش‌تر «خراب» شمرده می‌شدند. ۴۰۴ یعنی مسیر در آن پل
                // مرده است و ۵xx یعنی سرور خراب؛ هر دو ناموفق می‌مانند.
                val reachable = response.isSuccessful || response.code == 401 ||
                    response.code == 403 || response.code == 429
                Probe(
                    base,
                    reachable,
                    ms,
                    if (reachable) "سالم" else "پاسخ سرور: ${response.code}"
                )'''

ROUTER_PICK_ANCHOR = '''            if (!decided.get()) {
                val best = list.firstOrNull { it.ok } ?: return@launch
                if (manualBase() == null) remember(best.base)
            }'''
ROUTER_PICK_NEW = '''            if (!decided.get()) {
                val best = list.firstOrNull { it.ok } ?: return@launch
                if (manualBase() == null) remember(best.base)
            }
            // V422 — «کندی» جدا از «خطا» است: اگر مسیر فعال سالم ولی دو برابر کندتر از مسیر
            // سالم دیگر باشد، مسیر سریع‌تر فعال می‌شود. فقط وقتی کاربر مسیر دستی انتخاب نکرده و
            // نشستی روی دستگاه نیست (وسط کار کلاینت عوض نمی‌شود؛ همان قاعدهٔ V335.80).
            if (manualBase() == null &&
                !ir.exam.app.core.security.SessionKeeper.sessionPresent &&
                lastProbe.isNotEmpty()
            ) {
                val active = currentBase()
                val activeMs = lastProbe.firstOrNull { it.ok && it.base.equals(active, true) }?.ms
                val fastest = lastProbe.filter { it.ok }.minByOrNull { it.ms }
                if (activeMs != null && fastest != null &&
                    !fastest.base.equals(active, true) && fastest.ms * 2 < activeMs
                ) {
                    remember(fastest.base)
                }
            }'''

ROUTER_MIGRATE_ANCHOR = '''    /** ذخیرهٔ مسیر سالم؛ اگر مسیر عوض شود، کلاینت Supabase بازسازی می‌شود. */'''
ROUTER_MIGRATE_NEW = '''    /** آیا این نشانی به یکی از مسیرهای خودمان (پل‌ها یا اتصال مستقیم) تعلق دارد؟ */
    fun belongsToOurBases(url: String): Boolean {
        val own = candidates() + directBase
        return own.any { url.startsWith("$it/", ignoreCase = true) }
    }

    /**
     * V422 — «مهاجرت نشانی به مسیر بعدی»؛ برای میان‌گیر چرخش مسیر.
     *
     * مسیر بعدی را فعال می‌کند و همان نشانی را روی مسیر تازه برمی‌گرداند. اگر نشانی متعلق به
     * مسیرهای ما نباشد (مثلاً شارد بانک مرجع روی ذخیرهٔ شیء)، دست‌نخورده برمی‌گردد تا میان‌گیر
     * آن را رها کند و خطای اصلی بالا برود.
     */
    fun migrateUrl(url: String): String {
        if (!belongsToOurBases(url)) return url
        rotateNext()
        return rewrite(url)
    }

    /** ذخیرهٔ مسیر سالم؛ اگر مسیر عوض شود، کلاینت Supabase بازسازی می‌شود. */'''

# ------------------------------------------------------------------ ۵) بانک مرجع
BANK_IMPORTS_ANCHOR = '''import okhttp3.Cache
import okhttp3.OkHttpClient
import okhttp3.Request'''
BANK_IMPORTS_NEW = '''import okhttp3.Cache
import okhttp3.CacheControl
import okhttp3.OkHttpClient
import okhttp3.Request'''
BANK_IMPORTS2_ANCHOR = '''import java.io.File
import java.util.Collections'''
BANK_IMPORTS2_NEW = '''import java.io.File
import java.io.IOException
import java.util.Collections'''

BANK_CLIENT_ANCHOR = '''    private val client: OkHttpClient = if (cacheDir == null) {
        RelayHttp.client
    } else {
        RelayHttp.client.newBuilder()'''
BANK_CLIENT_NEW = '''    private val client: OkHttpClient = if (cacheDir == null) {
        // V422 — شارد بانک مرجع چند مگابایتی است و در دادهٔ همراه اول کند خوانده می‌شود؛
        // سقف انتظار خواندن ۳۰ ثانیه برای همین درخواست‌ها کم بود و «خطا در سرور» می‌داد.
        RelayHttp.withLongRead(45_000L)
    } else {
        RelayHttp.withLongRead(45_000L).newBuilder()'''

BANK_FETCH_ANCHOR = '''    private suspend fun fetch(path: String): String = withContext(Dispatchers.IO) {
        // V360.9 — کلید نسخه، تا پاسخ کش‌شدۀ لبه/مرورگر برنگردد.
        val url = base.trimEnd('/') + "/" + ReferenceBankContract.shardUrl(path)
        val request = Request.Builder().url(url).get().build()
        client.newCall(request).execute().use { response ->
            if (!response.isSuccessful) error("دریافت فهرست بانک ناموفق بود (HTTP ${response.code})")
            response.body?.string().orEmpty()
        }
    }'''
BANK_FETCH_NEW = '''    private suspend fun fetch(path: String): String = withContext(Dispatchers.IO) {
        // V360.9 — کلید نسخه، تا پاسخ کش‌شدۀ لبه/مرورگر برنگردد.
        val url = base.trimEnd('/') + "/" + ReferenceBankContract.shardUrl(path)
        val request = Request.Builder().url(url).get().build()
        try {
            client.newCall(request).execute().use { response ->
                if (!response.isSuccessful) error("دریافت فهرست بانک ناموفق بود (HTTP ${response.code})")
                response.body?.string().orEmpty()
            }
        } catch (network: IOException) {
            // V422 — پاییزگاه «کش روی دستگاه»: اگر شبکهٔ اپراتور لحظه‌ای قطع یا کند شد، همان
            // شاردِ ذخیره‌شده سرو می‌شود. نشانی شارد نسخه‌دار است (?v=…&h=…)، پس دادهٔ کهنه در
            // جای اشتباه نمی‌نشیند؛ نسخهٔ تازه به‌محض سالم شدن شبکه جای آن را می‌گیرد.
            serveFromCache(url) ?: throw network
        }
    }

    /** V422 — خواندن اجباری از کش دیسکی؛ `null` اگر نسخهٔ ذخیره‌شده‌ای نباشد. */
    private fun serveFromCache(url: String): String? = runCatching {
        val forced = Request.Builder()
            .url(url)
            .cacheControl(CacheControl.FORCE_CACHE)
            .get()
            .build()
        client.newCall(forced).execute().use { response ->
            if (response.isSuccessful) response.body?.string()?.takeIf { it.isNotBlank() } else null
        }
    }.getOrNull()'''

# ------------------------------------------------------------------ ۶) تست تازه
TEST_SOURCE = '''package ir.exam.app

import java.io.File
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * V422 — نگهبان «تاب‌آوری شبکه در برابر کندی و قطعی اپراتور»:
 * ۱) درخواست خواندنی شکست‌خورده باید در همان تماس روی مسیر بعدی تکرار شود.
 * ۲) درخواست نوشتاری نباید تکرار شود (خطر رکورد تکراری در پرداخت و پاسخ آزمون).
 * ۳) نشانی سرور ایرانی خودمان باید تثبیت شده باشد.
 * ۴) سنجش مسیرها نباید پلِ پاسخ‌دهندهٔ ۴۰۱/۴۰۳ را «خراب» بشمارد، ولی ۴۰۴ و ۵xx باید ناموفق بمانند.
 * ۵) شاردهای بانک مرجع باید سقف خواندن بلندتر و پاییزگاه کش داشته باشند.
 */
class V422_NetworkResilienceTest {

    private fun root(): File {
        var dir: File? = File("").absoluteFile
        while (dir != null && !File(dir, "settings.gradle.kts").exists()) dir = dir.parentFile
        return dir ?: error("ریشهٔ مخزن پیدا نشد")
    }

    private fun source(relative: String): String = File(root(), relative).readText(Charsets.UTF_8)

    private val failover by lazy { source("app/src/main/java/ir/exam/app/core/network/RelayFailover.kt") }
    private val dns by lazy { source("app/src/main/java/ir/exam/app/core/network/RelayDns.kt") }
    private val router by lazy { source("app/src/main/java/ir/exam/app/core/network/SupabaseRouter.kt") }
    private val bank by lazy {
        source("app/src/main/java/ir/exam/app/data/repository/ReferenceBankRepository.kt")
    }

    @Test
    fun `failing read requests rotate to the next relay once`() {
        assertTrue("میان‌گیر باید ثبت شود", "addInterceptor(RelayFailoverInterceptor())" in dns)
        assertTrue("فقط خواندنی‌ها", "method == \\"GET\\" || method == \\"HEAD\\" || method == \\"OPTIONS\\"" in failover)
        assertTrue("چرخش مسیر", "SupabaseRouter.migrateUrl(request.url.toString())" in failover)
        assertTrue("نشانهٔ تلاش دوم", "const val RETRY_HEADER = \\"X-Relay-Retry\\"" in failover)
        assertTrue("بدون حلقه", "if (request.header(RETRY_HEADER) != null) return chain.proceed(request)" in failover)
    }

    @Test
    fun `write requests are never replayed`() {
        assertTrue("محافظ نوشتاری", "if (!isIdempotent(request.method)) return chain.proceed(request)" in failover)
        assertTrue(
            "تابع تشخیص خواندنی",
            "private fun isIdempotent(method: String): Boolean" in failover
        )
    }

    @Test
    fun `iran relay address is pinned`() {
        assertTrue("نشانی sb3", "\\"sb3.onlineexam.ir\\" to listOf(\\"95.38.160.168\\")" in dns)
        assertTrue("مهاجرت نشانی", "fun migrateUrl(url: String): String" in router)
        assertTrue("تعلق نشانی به مسیرها", "fun belongsToOurBases(url: String): Boolean" in router)
    }

    @Test
    fun `probe accepts answering relays but not dead routes`() {
        assertTrue("پاسخ ۴۰۱ سالم شمرده شود", "response.code == 401" in router)
        assertTrue("قاعدهٔ سالم بودن", "val reachable = response.isSuccessful || response.code == 401" in router)
        assertTrue("۴۲۹ هم پاسخ‌دهنده است", "response.code == 429" in router)
        assertTrue("انتخاب مسیر سریع‌تر", "fastest.ms * 2 < activeMs" in router)
    }

    @Test
    fun `heavy bank shards get a longer read and a cache fallback`() {
        assertTrue("تابع خواندن سنگین", "fun withLongRead(ms: Long): OkHttpClient" in dns)
        assertTrue("سقف خواندن بلند در بانک", "RelayHttp.withLongRead(45_000L)" in bank)
        assertTrue("پاییزگاه کش", "serveFromCache(url) ?: throw network" in bank)
        assertTrue("کش اجباری", "CacheControl.FORCE_CACHE" in bank)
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
        if "V422" not in head:
            sys.exit("  ❌ آخرین کامیت مربوط به V422 نیست؛ چیزی برنگشت.")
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

    # V422b — نگهبان پیش‌پرواز: اگر مخزن محلی از GitHub عقب‌تر باشد، هیچ تغییری اعمال نمی‌شود.
    # چرا: اجرای اول روی مخزن 1.04.29 (در حالی که GitHub روی 1.04.53 بود) کامیت محلی ساخت و
    # push با «non-fast-forward» رد شد. حالا اول عقب‌ماندگی بررسی و با دستور روشن گفته می‌شود.
    upstream = "origin/" + br
    behind = run(["git", "rev-list", "--count", "HEAD.." + upstream], root, check=False).stdout.strip()
    ahead = run(["git", "rev-list", "--count", upstream + "..HEAD"], root, check=False).stdout.strip()
    behind_n = int(behind) if behind.isdigit() else 0
    ahead_n = int(ahead) if ahead.isdigit() else 0
    if behind_n > 0:
        sys.exit(
            "  ❌ مخزن شما %d کامیت از GitHub عقب‌تر است؛ اجرا متوقف شد (هیچ فایلی تغییر نکرد).\n"
            "     اول این دو دستور را بزنید و بعد همین بسته را دوباره اجرا کنید:\n"
            "       git pull --ff-only\n"
            "       python3 V422b_install.py\n"
            "     (اگر git pull خطا داد، یعنی تغییر محلی دارید: git status را ببینید.)\n"
            % behind_n
        )
    if ahead_n > 0:
        print("  ⚠️ %d کامیت محلی دارید که در GitHub نیست (push خواهد شد)." % ahead_n)
    print("  شاخه هم‌گام با GitHub است ✅")

    dns = read(os.path.join(root, DNS))
    router = read(os.path.join(root, ROUTER))
    bank = read(os.path.join(root, BANK))

    print("\n=== ۲) کارها ===")
    plan = []

    if "sb3.onlineexam.ir" in dns:
        print("  ⏭️  تثبیت نشانی سرور ایرانی از قبل هست")
    else:
        plan.append(("pin", "تثبیت نشانی سرور ایرانی (sb3 → 95.38.160.168)"))

    if "RelayFailoverInterceptor()" in dns:
        print("  ⏭️  میان‌گیر چرخش مسیر از قبل ثبت شده")
    else:
        plan.append(("client", "ثبت میان‌گیر چرخش مسیر + نسخهٔ خواندن سنگین"))

    if os.path.isfile(os.path.join(root, FAILOVER)):
        print("  ⏭️  فایل RelayFailover.kt از قبل هست")
    else:
        plan.append(("file", "ساخت میان‌گیر RelayFailover.kt"))

    if "reachable" in router:
        print("  ⏭️  قاعدهٔ سنجش سالم از قبل اصلاح شده")
    else:
        plan.append(("probe", "سنجش: پاسخ ۴۰۱/۴۰۳/۴۲۹ هم «سالم»"))

    if "fastest.ms * 2 < activeMs" in router:
        print("  ⏭️  انتخاب مسیر سریع‌تر از قبل هست")
    else:
        plan.append(("pick", "انتخاب خودکار مسیر سریع‌تر"))

    if "fun migrateUrl" in router:
        print("  ⏭️  مهاجرت نشانی (migrateUrl) از قبل هست")
    else:
        plan.append(("migrate", "تابع مهاجرت نشانی به مسیر بعدی"))

    if "withLongRead" in bank:
        print("  ⏭️  بانک مرجع از قبل سقف خواندن بلند دارد")
    else:
        plan.append(("bankclient", "بانک مرجع: سقف خواندن ۴۵ ثانیه"))

    if "serveFromCache" in bank:
        print("  ⏭️  پاییزگاه کش بانک مرجع از قبل هست")
    else:
        plan.append(("bankcache", "بانک مرجع: پاییزگاه کش روی دستگاه"))

    if os.path.isfile(os.path.join(root, TEST)):
        print("  ⏭️  تست نگهبان V422 از قبل هست")
    else:
        plan.append(("test", "تست نگهبان تازه V422"))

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
        if kind == "pin":
            dns = replace_once(dns, DNS_PIN_ANCHOR, DNS_PIN_ADD, "تثبیت sb3")
            write(os.path.join(root, DNS), dns)
        elif kind == "client":
            dns = replace_once(dns, DNS_CLIENT_ANCHOR, DNS_CLIENT_NEW, "ثبت میان‌گیر")
            dns = replace_once(dns, DNS_PROBE_CLIENT_ANCHOR, DNS_PROBE_CLIENT_NEW, "سنجش بدون چرخش")
            write(os.path.join(root, DNS), dns)
        elif kind == "file":
            write(os.path.join(root, FAILOVER), FAILOVER_SOURCE)
        elif kind == "probe":
            router = replace_once(router, ROUTER_PROBE_ANCHOR, ROUTER_PROBE_NEW, "قاعدهٔ سنجش")
            write(os.path.join(root, ROUTER), router)
        elif kind == "pick":
            router = replace_once(router, ROUTER_PICK_ANCHOR, ROUTER_PICK_NEW, "انتخاب سریع‌تر")
            write(os.path.join(root, ROUTER), router)
        elif kind == "migrate":
            router = replace_once(router, ROUTER_MIGRATE_ANCHOR, ROUTER_MIGRATE_NEW, "migrateUrl")
            write(os.path.join(root, ROUTER), router)
        elif kind == "bankclient":
            bank = replace_once(bank, BANK_CLIENT_ANCHOR, BANK_CLIENT_NEW, "کلاینت بانک")
            bank = replace_once(bank, BANK_IMPORTS_ANCHOR, BANK_IMPORTS_NEW, "import بانک")
            write(os.path.join(root, BANK), bank)
        elif kind == "bankcache":
            bank = replace_once(bank, BANK_FETCH_ANCHOR, BANK_FETCH_NEW, "fetch بانک")
            bank = replace_once(bank, BANK_IMPORTS2_ANCHOR, BANK_IMPORTS2_NEW, "import IOException")
            write(os.path.join(root, BANK), bank)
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
                print(
                    "  ℹ️ GitHub جلوتر از مخزن شماست. این دو دستور را بزنید و بسته را دوباره اجرا کنید:\n"
                    "       git pull --rebase\n"
                    "       python3 V422b_install.py"
                )

    print("""
✅ انجام شد.
   ۱) Actions → «آزمون آنلاین» → Run workflow برای ساخت APK نسخهٔ 1.04.54؛ بعد نصب کنید.
   ۲) آزمون روی همراه اول: بانک مرجع → یک درس → چند سؤال؛ و بخش «آزمون‌ها».
      باید بدون «خطا در سرور» باز شود و از قبل سریع‌تر باشد.

اگر باز خطا دید: برنامه → «تست اتصال به سرور» → «کپی گزارش» و همان متن را بفرستید؛
گزارش نشان می‌دهد کدام مسیر فعال بوده و کدام‌ها پاسخ نداده‌اند.

برگشت: python3 V422_install.py --rollback
""")


if __name__ == "__main__":
    main()
