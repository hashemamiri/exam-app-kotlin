package ir.exam.app

import java.io.File
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * V394 — نگهبان «انتخاب درگاه پرداخت توسط کاربر» (زرین‌پال و زیبال):
 *
 * ۱) تابع `wallet-payment` فهرست درگاه‌های آماده را با اکشن `providers` می‌دهد و درگاه درخواستی
 *    کاربر را فقط اگر مجاز و پیکربندی‌شده باشد می‌پذیرد.
 * ۲) اپ فقط «شناسهٔ درگاه» می‌فرستد؛ هیچ مرچنت/کلیدی داخل اپ نیست.
 * ۳) صفحهٔ کیف پول انتخاب درگاه را نشان می‌دهد و بدون انتخاب، پرداخت را شروع نمی‌کند.
 * ۴) سایت هم همان انتخاب را دارد.
 */
class V394_PaymentProviderChoiceTest {

    private fun root(): File {
        var dir: File? = File("").absoluteFile
        while (dir != null && !File(dir, "settings.gradle.kts").exists()) dir = dir.parentFile
        return dir ?: error("ریشهٔ مخزن پیدا نشد")
    }

    private fun source(relative: String): String = File(root(), relative).readText(Charsets.UTF_8)

    private val walletFn by lazy { source("supabase/functions/wallet-payment/index.ts") }
    private val billing by lazy { source("app/src/main/java/ir/exam/app/data/repository/SupabaseBillingRepository.kt") }
    private val contract by lazy { source("app/src/main/java/ir/exam/app/domain/repository/BillingRepository.kt") }
    private val viewModel by lazy { source("app/src/main/java/ir/exam/app/ui/billing/BillingViewModel.kt") }
    private val screen by lazy { source("app/src/main/java/ir/exam/app/ui/billing/WalletScreen.kt") }
    private val admin by lazy { source("site/src/admin.js") }

    @Test
    fun `server exposes selectable providers`() {
        assertTrue("اکشن providers", "=== 'providers'" in walletFn)
        assertTrue("فهرست درگاه‌های مجاز از سکرت", "PAY_PROVIDERS_ALLOWED" in walletFn)
        assertTrue("برچسب فارسی زرین‌پال", "zarinpal: 'زرین‌پال'" in walletFn)
        assertTrue("برچسب فارسی زیبال", "zibal: 'زیبال'" in walletFn)
        assertTrue("مرچنت زرین‌پال فقط سمت سرور", "env('PAY_ZARINPAL_MERCHANT')" in walletFn)
    }

    @Test
    fun `server accepts only configured gateway`() {
        assertTrue("درگاه ناشناخته", "provider_unknown" in walletFn)
        assertTrue("درگاه در دسترس نیست", "provider_unavailable" in walletFn)
        assertTrue("انتخاب کاربر در ساخت سفارش", "chosenProvider(body as Record<string, unknown>)" in walletFn)
        assertTrue("بدون انتخاب، درگاه پیش‌فرض سرور می‌ماند", "return safeProvider();" in walletFn)
    }

    @Test
    fun `app sends only the provider id`() {
        assertTrue("اکشن providers در اپ", "put(\"action\", \"providers\")" in billing)
        assertTrue("شناسهٔ درگاه در بدنهٔ سفارش", "put(\"provider\", it)" in billing)
        assertFalse("هیچ مرچنت زرین‌پال در اپ نباشد", "PAY_ZARINPAL_MERCHANT" in billing)
        assertFalse("هیچ مرچنت زیبال در اپ نباشد", "PAY_ZIBAL_MERCHANT" in billing)
        assertTrue("قرارداد انتخاب درگاه", "paymentProviders()" in contract)
    }

    @Test
    fun `wallet screen asks the user to choose a gateway`() {
        assertTrue("انتخاب درگاه در ViewModel", "fun selectProvider(" in viewModel)
        assertTrue("پیام انتخاب نکردن درگاه", "ابتدا درگاه پرداخت را انتخاب کنید." in viewModel)
        assertTrue("چیپ انتخاب درگاه", "viewModel.selectProvider(provider.id)" in screen)
        assertTrue("پنجرهٔ انتخاب درگاه", "GatewayPickerDialog(" in screen)
        assertTrue("عنوان پنجرهٔ انتخاب", "درگاه پرداخت را انتخاب کنید" in screen)
        assertTrue("آیکن درگاه", "GatewayMark(provider.id)" in screen)
        assertTrue("آیکن برداری زرین‌پال", "R.drawable.ic_gw_zarinpal" in screen)
        assertTrue("آیکن برداری زیبال", "R.drawable.ic_gw_zibal" in screen)
    }

    @Test
    fun `site offers the same choice`() {
        assertTrue("اکشن providers در سایت", "action: 'providers'" in admin)
        assertTrue("فرستادن درگاه انتخاب‌شده", "provider: chosenProvider" in admin)
        assertTrue("پنجرهٔ انتخاب درگاه در سایت", "gatewayChooser(provList)" in admin)
        assertTrue("آیکن درگاه در سایت", "gatewayIcon(" in admin)
    }
}
