package ir.exam.app.domain.repository

import ir.exam.app.domain.model.PaymentLaunch
import ir.exam.app.domain.model.PaymentProvider
import ir.exam.app.domain.model.WalletSnapshot

interface BillingRepository {
    suspend fun wallet(): Result<WalletSnapshot>
    suspend fun requestTopUp(amountToman: Long, currentBalanceToman: Long): Result<PaymentLaunch>

    /**
     * V394 — شارژ کیف پول با درگاه انتخاب‌شدهٔ کاربر (زرین‌پال یا زیبال).
     *
     * [provider] همان شناسهٔ دریافتی از [paymentProviders] است؛ null یعنی «درگاه پیش‌فرض
     * سرور» که رفتار نسخه‌های قبلی را حفظ می‌کند. پیاده‌سازی پیش‌فرض، نسخهٔ دو‌آرگومانی را
     * صدا می‌زند تا fakeهای آزمایشی بدون تغییر کامپایل شوند.
     */
    suspend fun requestTopUp(amountToman: Long, currentBalanceToman: Long, provider: String?): Result<PaymentLaunch> =
        requestTopUp(amountToman, currentBalanceToman)

    /**
     * V394 — فهرست درگاه‌های آمادهٔ سرور برای انتخاب کاربر.
     * اگر سرور جواب نداد یا تنظیم نشده بود، فهرست خالی برمی‌گردد و صفحهٔ کیف پول مثل قبل
     * با درگاه پیش‌فرض سرور کار می‌کند (هیچ‌وقت شارژ را نمی‌بندد).
     */
    suspend fun paymentProviders(): Result<List<PaymentProvider>> = Result.success(emptyList())

    /**
     * V132 — کسرِ هزینهٔ چاپ (۱۰۰۰ تومان به‌ازای هر سؤال) از کیف پول، پیش از بازشدنِ
     * پنلِ چاپ. `operationId` باید uuid یکتا باشد (idempotent در سرور).
     */
    suspend fun chargePrint(examId: String, operationId: String, questionCount: Int, mode: String, content: String = ""): Result<PrintChargeResult>

    /**
     * V202.1 — برآورد پیش از چاپ: اگر همین محتوا قبلاً (در اپ یا سایت) پرداخت شده باشد `paid=true`
     * و چاپ بدون پنجرهٔ هزینه آغاز می‌شود. `content` فقط برای پیش‌نویس محلی («local») به کار می‌رود.
     */
    suspend fun quotePrint(examId: String, questionCount: Int, content: String = ""): Result<PrintQuoteResult>

    /** V286 — هزینهٔ خروجی Word: مبلغ ثابت [WORD_EXPORT_COST_TOMAN] برای هر فایل، جدا از چاپ (native_charge_word_v286). */
    suspend fun chargeWord(examRef: String, operationId: String, title: String, revision: String): Result<PrintChargeResult>

    /**
     * V391 — بازیابی پرداخت‌های گیرکرده.
     *
     * چرا: اگر بازگشت درگاه به مرورگر انجام نشود (پل مسیر تابع را نبندد، کاربر صفحه را ببندد یا
     * اینترنت قطع شود) پول از حساب کم می‌شود ولی کیف پول شارژ نمی‌شود. این متد از سرور می‌خواهد
     * سفارش‌های بازِ همین کاربر را با verify رسمی درگاه بررسی و در صورت موفقیت واریز کند.
     * خروجی: تعداد پرداخت‌هایی که در همین فراخوانی واریز شدند. پیاده‌سازی پیش‌فرض «هیچ» است تا
     * پیاده‌سازی‌های آزمایشی (fake) بدون تغییر کامپایل شوند.
     */
    suspend fun reconcilePendingPayments(): Result<Int> = Result.success(0)
}

/** V286 — تعرفهٔ هر فایل Word (تومان)؛ همان عدد ثابت تابع سرور. */
const val WORD_EXPORT_COST_TOMAN: Long = 20_000

data class PrintChargeResult(val costToman: Long, val balanceToman: Long?, val alreadyPaid: Boolean = false)
data class PrintQuoteResult(val paid: Boolean, val dueToman: Long, val questions: Int)

/** V202.1 — متن محتوا برای هش پیش‌نویس محلی (اپ و سایت یکسان: متن سؤال‌ها با خط جدید) */
fun printContentKey(questionTexts: List<String>): String = questionTexts.joinToString("\n") { it.trim() }
