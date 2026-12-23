package ir.exam.app.ui.app

import java.io.File
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * نگهبان V430:
 *  ۱) مجوز REQUEST_INSTALL_PACKAGES حذف شد و فروشگاه‌ها در queries اعلام شدند.
 *  ۲) به‌روزرسانی فقط از مایکت/بازار باز می‌شود؛ هیچ دانلود/نصب مستقیم APK در برنامه نیست.
 *  ۳) دریافت مستقیم برنامه از سایت دست نخورده است.
 *  ۴) کارت «بانک سؤال» منوی سه‌گزینه‌ای می‌دهد و بانک شخصی گزینهٔ «بانک مرجع» ندارد؛
 *     سطح دشواری و دسته‌ها در پنجرهٔ پاپ‌آپ فیلترشو هستند.
 *  ۵) تشخیص توقف بی‌صدای دانلودکننده (V45.1) و پیام انتظار شبکه حفظ شده‌اند.
 */
class V430_StoreUpdatePolicyTest {

    private fun root(): File = listOf(File("."), File("..")).first {
        File(it, "app/src/main/java/ir/exam/app/ui/app/ExamApp.kt").isFile
    }

    private fun source(path: String): String = File(root(), path).readText()

    private val appShell by lazy { source("app/src/main/java/ir/exam/app/ui/app/ExamApp.kt") }
    private val about by lazy { source("app/src/main/java/ir/exam/app/ui/update/AboutScreen.kt") }
    private val viewModel by lazy { source("app/src/main/java/ir/exam/app/ui/update/UpdateViewModel.kt") }
    private val apkManager by lazy { source("app/src/main/java/ir/exam/app/core/update/ApkUpdateManager.kt") }
    private val store by lazy { source("app/src/main/java/ir/exam/app/core/update/StoreChannel.kt") }
    private val manifest by lazy { source("app/src/main/AndroidManifest.xml") }
    private val bank by lazy { source("app/src/main/java/ir/exam/app/ui/bank/QuestionBankScreen.kt") }
    private val bankSource by lazy { source("app/src/main/java/ir/exam/app/ui/bank/BankSource.kt") }
    private val siteMobile by lazy { source("site/src/mobile.js") }

    // ---------------------------------------------------------------- ۱) مجوز و فروشگاه‌ها

    @Test
    fun manifestDropsInstallPermissionAndDeclaresBothStores() {
        assertFalse("REQUEST_INSTALL_PACKAGES" in manifest)
        assertTrue("ir.mservices.market" in manifest)
        assertTrue("com.farsitel.bazaar" in manifest)
        assertTrue("myket" in manifest)
        assertTrue("bazaar" in manifest)
    }

    @Test
    fun storeChannelKnowsBothStorePages() {
        assertTrue("myket://details?id=ir.exam.app" in store)
        assertTrue("https://myket.ir/app/ir.exam.app" in store)
        assertTrue("bazaar://details?id=ir.exam.app" in store)
        assertTrue("https://cafebazaar.ir/app/ir.exam.app" in store)
        assertTrue("ir.mservices.market" in store)
        assertTrue("com.farsitel.bazaar" in store)
        assertTrue("fun openStore(" in store)
        assertTrue("fun installedFromStore(" in store)
        assertTrue("enum class UpdateStore" in store)
    }

    // ---------------------------------------------------------------- ۲) فقط دو گزینهٔ فروشگاه

    @Test
    fun promptShowsMyketAndBazaarInsteadOfDirectDownload() {
        assertTrue("UpdatePromptDialog(" in appShell)
        assertTrue("onStore = updateViewModel::openStore" in appShell)
        assertTrue("دریافت از مایکت" in appShell)
        assertTrue("دریافت از بازار" in appShell)
        assertTrue("بعداً" in appShell)
        assertTrue("بروزرسانی جدید" in appShell)
        assertFalse("downloadAndInstall" in appShell)
        assertFalse("canRequestPackageInstalls()" in appShell)
        assertFalse("unknownSourcesSettingsIntent()" in appShell)
        assertFalse("launchInstaller(" in appShell)
        assertFalse("requestInstaller" in appShell)
    }

    @Test
    fun aboutScreenAlsoOffersOnlyTheTwoStores() {
        assertTrue("viewModel.openStore(ir.exam.app.core.update.UpdateStore.MYKEY)" in about)
        assertTrue("viewModel.openStore(ir.exam.app.core.update.UpdateStore.BAZAAR)" in about)
        assertTrue("دریافت از مایکت" in about)
        assertTrue("دریافت از بازار" in about)
        assertFalse("دریافت با مرورگر" in about)
        assertFalse("canRequestPackageInstalls()" in about)
        assertFalse("launchInstaller(" in about)
    }

    @Test
    fun storeOpeningIsWiredThroughManagerAndViewModel() {
        assertTrue("fun openStorePage(" in apkManager)
        assertTrue("StoreChannel.openStore(appContext, store)" in apkManager)
        assertTrue("fun openStore(store: ir.exam.app.core.update.UpdateStore)" in viewModel)
        assertTrue("apkUpdateManager.openStorePage(store)" in viewModel)
    }

    @Test
    fun storeInstallSkipsTheEntryPrompt() {
        assertTrue("StoreChannel.installedFromStore(appContext)" in appShell)
        assertTrue("!updatePromptDismissed && !storeInstall" in appShell)
    }

    // ---------------------------------------------------------------- ۳) دریافت مستقیم از سایت

    @Test
    fun siteStillServesTheApkDirectly() {
        assertTrue("download: 'exam-app-'" in siteMobile)
        assertTrue(".apk" in siteMobile)
    }

    // ---------------------------------------------------------------- ۴) منوی سه‌گزینه‌ای بانک

    @Test
    fun questionBankCardOpensThreeSourceMenu() {
        assertTrue("var bankSourceAsk by remember { mutableStateOf(0) }" in appShell)
        assertTrue("انتخاب بانک سؤال" in bank)
        assertTrue("askTick = bankSourceAsk" in appShell)
        assertTrue("onQuestionBank = { bankSourceAsk += 1; page = MainPage.QUESTION_BANK }" in appShell)
        assertTrue("QuestionBankScreen(askTick = bankSourceAsk)" in appShell)
        assertTrue("enum class BankSource" in bankSource)
    }

    @Test
    fun personalBankHasNoReferenceOptionAndFiltersInPopup() {
        assertFalse("🏛 بانک مرجع" in bank)
        assertFalse("فیلتر مرجع" in bank)
        assertTrue("فیلتر بانک شخصی" in bank)
        assertTrue("فیلترها" in bank)
        assertTrue("askTick: Int = 0," in bank)
        assertTrue("state.difficulty == level" in bank)
        assertTrue("state.categoryId == category.id" in bank)
        assertTrue("پاک‌کردن فیلترها" in bank)
        // هیچ دکمه‌ای در بانک شخصی بانک مرجع را باز نمی‌کند (تنها استفاده، منبعِ انتخاب‌شده است).
        assertFalse("onClick = { viewModel.openReferenceBank(true) }" in bank)
    }

    // ---------------------------------------------------------------- ۵) رگرسیون‌های حفظ‌شده

    @Test
    fun silentPausedDownloadDetectionIsKept() {
        assertTrue("DOWNLOAD_STALL_TIMEOUT_MS" in apkManager)
        assertTrue("120_000L" in apkManager)
        assertTrue("NETWORK_PAUSE_REASONS" in apkManager)
        assertTrue("PAUSED_WAITING_FOR_NETWORK" in apkManager)
        assertFalse("PAUSED_WAITING_FOR_WIFI" in apkManager)
    }

    @Test
    fun waitingForNetworkTextIsKept() {
        assertTrue("در انتظار اتصال اینترنت…" in viewModel)
        assertTrue("waitingForNetwork: Boolean = false" in viewModel)
        assertTrue("val progressText" in viewModel)
    }

    @Test
    fun notificationBellStillReopensThePrompt() {
        assertTrue("ir.exam.app.core.update.UpdateNotice.onOpen = { updatePromptDismissed = false }" in appShell)
    }
}
