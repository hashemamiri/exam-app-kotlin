package ir.exam.app.core.network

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
        if (entries.isEmpty()) "ثبت نشده (هیچ خطا یا کندی‌ای دیده نشد)" else entries.joinToString("\n")
    }
}
