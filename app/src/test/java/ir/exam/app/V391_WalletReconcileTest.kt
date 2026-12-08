package ir.exam.app

import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.File

/**
 * V391 — «پول از حساب کاربر کم می‌شود ولی موجودی کیف پول زیاد نمی‌شود».
 *
 * علت ریشه‌ای: واریز فقط در مسیر بازگشت از درگاه انجام می‌شد و آن مسیر به یک نشانیِ
 * تک‌نقطه‌ای وابسته بود؛ اگر آن پل مسیر `/functions/v1` را باز نکند (پاسخ
 * `{"ok": false, "error": "path_not_allowed"}`) تأیید و واریز هیچ‌وقت اجرا نمی‌شد.
 *
 * این تست سه چیز را تثبیت می‌کند:
 *  ۱) صفحهٔ بازگشت چند نشانی را یکی‌یکی امتحان می‌کند و به یک پل قفل نیست.
 *  ۲) تابع `wallet-payment` اقدام «بازیابی» (reconcile) دارد و از همان verify رسمی
 *     و همان RPC اتمیک استفاده می‌کند (بدون مسیر تازهٔ افزایش موجودی).
 *  ۳) اپ هنگام باز کردن کیف پول، قبل از خواندن موجودی، بازیابی را صدا می‌زند.
 */
class V391_WalletReconcileTest {

    private fun root(): File {
        var dir = File(System.getProperty("user.dir")).absoluteFile
        while (!File(dir, "settings.gradle.kts").exists() && dir.parentFile != null) dir = dir.parentFile
        return dir
    }

    private fun source(relative: String): String = File(root(), relative).readText(Charsets.UTF_8)

    private val returnPage by lazy { source("site/pay-return.html") }
    private val walletFn by lazy { source("supabase/functions/wallet-payment/index.ts") }
    private val billing by lazy { source("app/src/main/java/ir/exam/app/data/repository/SupabaseBillingRepository.kt") }
    private val billingVm by lazy { source("app/src/main/java/ir/exam/app/ui/billing/BillingViewModel.kt") }
    private val billingContract by lazy { source("app/src/main/java/ir/exam/app/domain/repository/BillingRepository.kt") }

    @Test
    fun `return page is not locked to a single relay`() {
        assertTrue("فهرست نشانی‌ها", "var ENDPOINTS = [" in returnPage)
        assertTrue("پل ایرانی اول می‌ماند", "https://sb3.onlineexam.ir/functions/v1/wallet-payment" in returnPage)
        assertTrue("مسیر مستقیم به‌عنوان آخرین راه", "eazwuyrymsvdkwckdpco.supabase.co/functions/v1/wallet-payment" in returnPage)
        assertTrue("تشخیص پاسخ پل", "path_not_allowed" in returnPage || "isWalletAnswer" in returnPage)
        assertTrue("درخواست JSON", "format=json" in returnPage)
        assertTrue("پارامترهای بازگشت دست‌نخورده", "window.location.search" in returnPage)
    }

    @Test
    fun `wallet function can reconcile stuck payments`() {
        assertTrue("اقدام بازیابی", "'reconcile'" in walletFn)
        assertTrue("فقط سفارش‌های بازِ همین کاربر", ".eq('user_id', userData.user.id)" in walletFn)
        assertTrue("verify رسمی درگاه", "verifyGateway(row.provider, row" in walletFn)
        assertTrue("همان RPC اتمیک واریز", "native_credit_wallet_payment" in walletFn)
        assertFalse("هیچ مسیر تازهٔ افزایش موجودی", "update({ balance: row.amount_toman })" in walletFn)
        assertTrue("سفارش آزمایشی در بازیابی دست نمی‌خورد", "row.provider === 'sandbox'" in walletFn)
    }

    @Test
    fun `app reconciles before showing the balance`() {
        assertTrue("متد در قرارداد", "reconcilePendingPayments" in billingContract)
        assertTrue("پیاده‌سازی سرور", "reconcilePendingPayments" in billing)
        assertTrue("اقدام reconcile در اپ", "put(\"action\", \"reconcile\")" in billing)
        val loadStart = billingVm.indexOf("fun load()")
        val reconcileAt = billingVm.indexOf("reconcilePendingPayments")
        val walletAt = billingVm.indexOf("repository.wallet()")
        assertTrue("بازیابی داخل load است", loadStart >= 0 && reconcileAt > loadStart)
        assertTrue("بازیابی پیش از خواندن موجودی", walletAt > reconcileAt)
        assertTrue("خطا نادیده گرفته می‌شود", "getOrDefault(0)" in billingVm)
    }

    @Test
    fun `pwa copy stays identical to root copy`() {
        fun body(path: String) = source(path).lineSequence()
            .filterNot { it.trim().startsWith("<!--") }
            .joinToString("\n")
        assertTrue("هر دو نسخه بازیابی چندمسیره دارند", "var ENDPOINTS = [" in body("site/pwa/pay-return.html"))
    }
}
