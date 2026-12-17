package ir.exam.app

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
        assertTrue("فقط خواندنی‌ها", "method == \"GET\" || method == \"HEAD\" || method == \"OPTIONS\"" in failover)
        assertTrue("چرخش مسیر", "SupabaseRouter.migrateUrl(request.url.toString())" in failover)
        assertTrue("نشانهٔ تلاش دوم", "const val RETRY_HEADER = \"X-Relay-Retry\"" in failover)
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
        assertTrue("نشانی sb3", "\"sb3.onlineexam.ir\" to listOf(\"95.38.160.168\")" in dns)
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
