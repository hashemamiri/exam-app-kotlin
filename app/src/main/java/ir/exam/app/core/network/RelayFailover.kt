package ir.exam.app.core.network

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

        // V423 — جعبهٔ سیاه: هر شکست و هر پاسخ ۵xx و هر درخواست کند ثبت می‌شود.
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
            )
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
