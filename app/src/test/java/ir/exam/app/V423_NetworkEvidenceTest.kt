package ir.exam.app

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
