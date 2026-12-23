#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""V430 — «به‌روزرسانی فقط از فروشگاه» + منوی سه‌گزینه‌ای بانک سؤال  (اپ 1.04.61)

چهار خواستهٔ کاربر در یک بسته:

    ۱) دکمهٔ «بررسی به‌روزرسانی» دیگر مستقیم دانلود و نصب نمی‌کند؛ در صورت وجود نسخهٔ تازه
       فقط دو گزینه نمایش داده می‌شود: «دریافت از مایکت» و «دریافت از بازار». با هر کدام،
       صفحهٔ برنامه در همان فروشگاه باز می‌شود و نصب را خود فروشگاه انجام می‌دهد.
       در نتیجه مجوز REQUEST_INSTALL_PACKAGES و مسیر نصب APK به‌کل از برنامه حذف می‌شود
       (همان ایرادی که مایکت گرفت).

    ۲) آیکن/دکمهٔ مایکت و بازار در همین نسخه فقط نمایش داده می‌شود؛ اتصال نهایی به لینک‌ها
       در آپدیت بعدی. (جای هر دو گزینه و شناسه‌هایشان آماده است.)

    ۳) دریافت مستقیم برنامه از سایت دست نمی‌خورد؛ هیچ فایلی از پوشهٔ site تغییر نمی‌کند و
       لینک دانلود APK در site/src/mobile.js سر جایش می‌ماند.

    ۴) با زدن کارت «بانک سؤال» از بخش کارت‌ها، منوی سه‌گزینه‌ای باز می‌شود:
       🏛 بانک مرجع · 🏫 بانک مدرسه · 👤 بانک شخصی.
       در پنجرهٔ بانک شخصی، گزینهٔ «بانک مرجع» و «فیلتر مرجع» حذف شده و سایر موارد
       (سطح دشواری + دسته‌ها + پاک‌کردن فیلترها) در یک پنجرهٔ پاپ‌آپ فیلترشو آمده‌اند.

بدون هیچ تغییری در دیتابیس، بانک سؤال، کیف پول، پرداخت و مسیرهای شبکه.

اجرا (WSL، از ریشهٔ مخزن):
    python3 V430_install.py --dry-run   # فقط بررسی، هیچ فایلی نوشته نمی‌شود
    python3 V430_install.py             # اعمال + نگهبان‌ها + کامیت + push
    python3 V430_install.py --no-push   # کامیت محلی
    python3 V430_install.py --rollback  # برگشت کامل
"""
import argparse
import os
import subprocess
import sys

VERSION = "1.04.61"
APP_VERSION = "text/APP_VERSION.txt"
CHANGELOG = "text/CHANGELOG_FA.txt"

MANIFEST = "app/src/main/AndroidManifest.xml"
STORE = "app/src/main/java/ir/exam/app/core/update/StoreChannel.kt"
APK = "app/src/main/java/ir/exam/app/core/update/ApkUpdateManager.kt"
VIEWMODEL = "app/src/main/java/ir/exam/app/ui/update/UpdateViewModel.kt"
EXAMAPP = "app/src/main/java/ir/exam/app/ui/app/ExamApp.kt"
ABOUT = "app/src/main/java/ir/exam/app/ui/update/AboutScreen.kt"
BANK = "app/src/main/java/ir/exam/app/ui/bank/QuestionBankScreen.kt"
BANK_SOURCE = "app/src/main/java/ir/exam/app/ui/bank/BankSource.kt"
TEST = "app/src/test/java/ir/exam/app/ui/app/V430_StoreUpdatePolicyTest.kt"
OLD_TEST = "app/src/test/java/ir/exam/app/ui/app/V45_1UpdateDownloadFixTest.kt"
V31_TEST = "app/src/test/java/ir/exam/app/ui/app/V31StableReorderUpdatePromptBulkTest.kt"
SITE_MOBILE = "site/src/mobile.js"

COMMIT_MSG = ("V430: updates go through Myket/Bazaar only (install permission removed) + "
              "three-source question-bank menu from cards and filterable personal-bank popup (1.04.61)")

CHANGELOG_BLOCK = """V430 (اپ 1.04.61) — به‌روزرسانی فقط از مایکت/بازار + منوی سه‌گزینه‌ای بانک سؤال
- «بررسی به‌روزرسانی» دیگر چیزی دانلود یا نصب نمی‌کند: اگر نسخهٔ تازه باشد، دو گزینه «دریافت از مایکت» و «دریافت از بازار» می‌آید و صفحهٔ برنامه در همان فروشگاه باز می‌شود.
- مجوز «نصب برنامه‌های ناشناس» (REQUEST_INSTALL_PACKAGES) و کل مسیر نصب APK از برنامه حذف شد؛ ایراد مایکت برطرف شد.
- دریافت مستقیم برنامه از سایت مثل قبل باقی است (لینک دانلود APK در سایت دست نخورد).
- با زدن کارت «بانک سؤال» در بخش کارت‌ها، منوی سه‌گزینه‌ای «بانک مرجع / بانک مدرسه / بانک شخصی» باز می‌شود.
- در پنجرهٔ بانک شخصی گزینهٔ «بانک مرجع» حذف شد و سطح دشواری، دسته‌ها و پاک‌کردن فیلترها در یک پنجرهٔ پاپ‌آپ فیلترشو جمع شد.
- بدون هیچ تغییر در دیتابیس، بانک سؤال، کیف پول، پرداخت و مسیرهای شبکه؛ نسخهٔ اپ 1.04.61.
"""


# ============================================================ ۰) نشانه‌های متنی (از خودِ کد)
ANCHORS = {
    'ab1_end': '    // \u0628\u0627 \u0628\u0627\u0632\u0634\u062f\u0646 \u0635\u0641\u062d\u0647\u060c \u0628\u0631\u0631\u0633\u06cc \u062e\u0648\u062f\u06a9\u0627\u0631 \u0627\u0646\u062c\u0627\u0645 \u0645\u06cc\u200c\u0634\u0648\u062f \u062a\u0627 \u0644\u06cc\u0633\u062a \u062a\u063a\u06cc\u06cc\u0631\u0627\u062a \u0646\u0633\u062e\u0647\u0654 \u062c\u062f\u06cc\u062f\n    // \u0628\u062f\u0648\u0646 \u0646\u06cc\u0627\u0632 \u0628\u0647 \u0644\u0645\u0633 \u062f\u06a9\u0645\u0647 \u062f\u06cc\u062f\u0647 \u0634\u0648\u062f.',
    'ab1_start': '    val latestApkPath by rememberUpdatedState(state.downloadedApkPath)',
    'ab2_end': '        // V338 \u2014 \xab\u0645\u0627 \u0631\u0627 \u062f\u0646\u0628\u0627\u0644 \u06a9\u0646\u06cc\u062f\xbb: \u0632\u06cc\u0631 \u0628\u062e\u0634 \u0628\u0631\u0648\u0632\u0631\u0633\u0627\u0646\u06cc \u0648 \u0628\u0627\u0644\u0627\u06cc \xab\u062a\u0645\u0627\u0633 \u0628\u0627 \u0645\u0627\xbb\u061b \u067e\u0646\u062c\u0631\u0647\u0654 \u06a9\u0648\u0686\u06a9 \u0641\u0642\u0637 \u0628\u0627 \u0622\u06cc\u06a9\u0646\u200c\u0647\u0627\u06cc \u0631\u0633\u0645\u06cc.',
    'ab2_start': '                state.update?.let { remote ->',
    'apk_anchor': '    fun unknownSourcesSettingsIntent(): Intent = Intent(',
    'ea1_end': '@Composable\nprivate fun UpdatePromptDialog(',
    'ea1_start': '    val latestApkPath by rememberUpdatedState(updateState.downloadedApkPath)',
    'ea2_end': '/** \u0628\u0627\u0632\u06a9\u0631\u062f\u0646 \u0627\u0645\u0646 \u0646\u0634\u0627\u0646\u06cc \u062f\u0631 \u0645\u0631\u0648\u0631\u06af\u0631 \u0628\u0647\u200c\u0639\u0646\u0648\u0627\u0646 \u0645\u0633\u06cc\u0631 \u062c\u0627\u06cc\u06af\u0632\u06cc\u0646 \u0648\u0642\u062a\u06cc \u062f\u0627\u0646\u0644\u0648\u062f\u06a9\u0646\u0646\u062f\u0647 \u0633\u06cc\u0633\u062a\u0645 \u0646\u0627\u0645\u0648\u0641\u0642 \u0627\u0633\u062a. */',
    'ea_onqb_old': '                        onQuestionBank = { page = MainPage.QUESTION_BANK },',
    'ea_qb_old': '                    QuestionBankScreen { items ->',
    'ea_states': '    val apkUpdateManager = remember(appContext) { ApkUpdateManager(appContext) }',
    'manifest_perm': '    <uses-permission android:name="android.permission.REQUEST_INSTALL_PACKAGES" />',
    'manifest_queries_end': '        <intent>\n            <action android:name="android.intent.action.VIEW" />\n            <data android:scheme="https" />\n        </intent>\n    </queries>',
    'qb_cut_end': '        if (state.loading || state.actionLoading) item { CircularProgressIndicator() }',
    'qb_cut_start': '                // V360 \u2014 \u0628\u0627\u0646\u06a9 \u0645\u0631\u062c\u0639\u060c \u0641\u0642\u0637\u062e\u0648\u0627\u0646\u062f\u0646\u06cc \u0627\u0632 \u0631\u0648\u06cc \u0641\u0636\u0627\u06cc \u0627\u0628\u0631\u06cc',
    'qb_import': 'import androidx.compose.runtime.Composable',
    'qb_sig': 'fun QuestionBankScreen(\n    onUseInExam: (List<BankQuestionOption>) -> Unit\n) {\n    val context = LocalContext.current\n    val viewModel = remember(context.applicationContext) {\n        QuestionBankViewModel(context.applicationContext)\n    }\n    val state by viewModel.state.collectAsState()',
    'qb_v263': '    // V263 \u2014 \u067e\u0646\u062c\u0631\u0647\u0654 \u062a\u0645\u0627\u0645\u200c\u0635\u0641\u062d\u0647\u0654 \u0628\u0627\u0646\u06a9 \u0645\u062f\u0631\u0633\u0647',
    'v31_download_line': '        assertTrue("onDownload = updateViewModel::downloadAndInstall" in appShell)',
    'v31_version_line': '        assertTrue("\u062f\u0631\u06cc\u0627\u0641\u062a \u0646\u0633\u062e\u0647" in appShell)',
    'v3603_pin': '        assertTrue("\u0641\u06cc\u0644\u062a\u0631 \u0628\u0627\u0646\u06a9 \u0645\u0631\u062c\u0639" in screen)',
    'vm_anchor': '    fun markAutoInstallHandled() {'
}

STORE_SRC = """package ir.exam.app.core.update

import android.content.Context
import android.content.Intent
import android.net.Uri

/**
 * V430 — فروشگاه‌های رسمی که صفحهٔ برنامه در آن‌ها باز می‌شود.
 *
 * سیاست تازه: برنامه هیچ APK‌ای دانلود یا نصب نمی‌کند (مجوز REQUEST_INSTALL_PACKAGES حذف شد)؛
 * فقط صفحهٔ برنامه در فروشگاهِ انتخاب کاربر باز می‌شود و خودِ فروشگاه نسخهٔ تازه را نصب می‌کند.
 */
enum class UpdateStore(val label: String) {
    MYKEY("مایکت"),
    BAZAAR("بازار")
}

object StoreChannel {

    const val APP_PACKAGE = "ir.exam.app"

    const val MYKEY_PACKAGE = "ir.mservices.market"
    const val BAZAAR_PACKAGE = "com.farsitel.bazaar"

    /** الگوی رسمی مایکت: myket://details?id=[PACKAGE] */
    const val MYKEY_DETAIL_URI = "myket://details?id=ir.exam.app"
    const val MYKEY_WEB_PAGE = "https://myket.ir/app/ir.exam.app"

    /** الگوی رسمی کافه‌بازار: bazaar://details?id=[PACKAGE] */
    const val BAZAAR_DETAIL_URI = "bazaar://details?id=ir.exam.app"
    const val BAZAAR_WEB_PAGE = "https://cafebazaar.ir/app/ir.exam.app"

    val STORE_PACKAGES = listOf(MYKEY_PACKAGE, BAZAAR_PACKAGE)

    /** بستهٔ نصب‌کنندهٔ فعلی برنامه (مایکت / بازار / مرورگر / فایل‌منیجر). */
    fun installerPackage(context: Context): String? = runCatching {
        val pm = context.packageManager
        if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.R) {
            pm.getInstallSourceInfo(context.packageName).installingPackageName
        } else {
            @Suppress("DEPRECATION")
            pm.getInstallerPackageName(context.packageName)
        }
    }.getOrNull()

    /** آیا این نسخه از یکی از فروشگاه‌ها نصب شده است؟ */
    fun installedFromStore(context: Context): Boolean {
        val installer = installerPackage(context) ?: return false
        return STORE_PACKAGES.contains(installer)
    }

    fun detailUri(store: UpdateStore): String = when (store) {
        UpdateStore.MYKEY -> MYKEY_DETAIL_URI
        UpdateStore.BAZAAR -> BAZAAR_DETAIL_URI
    }

    fun webPage(store: UpdateStore): String = when (store) {
        UpdateStore.MYKEY -> MYKEY_WEB_PAGE
        UpdateStore.BAZAAR -> BAZAAR_WEB_PAGE
    }

    /** بازکردن صفحهٔ برنامه در فروشگاه؛ اگر فروشگاه نصب نبود، همان صفحه در وب. */
    fun openStore(context: Context, store: UpdateStore): Boolean {
        val byApp = Intent(Intent.ACTION_VIEW, Uri.parse(detailUri(store)))
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        val byWeb = Intent(Intent.ACTION_VIEW, Uri.parse(webPage(store)))
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        return runCatching {
            context.startActivity(byApp)
            true
        }.getOrElse {
            runCatching {
                context.startActivity(byWeb)
                true
            }.getOrDefault(false)
        }
    }
}
"""

BANK_SOURCE_SRC = """package ir.exam.app.ui.bank

/**
 * V430 — منبع بانک سؤال.
 *
 * وقتی کارت «بانک سؤال» از بخش «کارت‌ها» زده می‌شود، این منو سه گزینه دارد:
 * 🏛 بانک مرجع · 🏫 بانک مدرسه · 👤 بانک شخصی. انتخاب کاربر همان لحظه پنجرهٔ مربوط را باز
 * می‌کند و پنجرهٔ بانک شخصی دیگر هیچ دکمه‌ای برای «بانک مرجع» ندارد.
 */
enum class BankSource { REFERENCE, SCHOOL, PERSONAL }
"""

MANIFEST_QUERIES_NEW = """        <!-- V430 — فروشگاه‌ها: بازکردن صفحهٔ برنامه در مایکت و بازار (بدون مجوز نصب) -->
        <package android:name="ir.mservices.market" />
        <package android:name="com.farsitel.bazaar" />
        <intent>
            <action android:name="android.intent.action.VIEW" />
            <data android:scheme="myket" />
        </intent>
        <intent>
            <action android:name="android.intent.action.VIEW" />
            <data android:scheme="bazaar" />
        </intent>
%(manifest_queries_end)s"""

APK_METHOD = """    /**
     * V430 — بازکردن صفحهٔ برنامه در فروشگاه انتخاب‌شده (مایکت / بازار).
     * هیچ دانلود یا نصب مستقیمی داخل برنامه انجام نمی‌شود؛ نصب کار خود فروشگاه است.
     */
    fun openStorePage(store: ir.exam.app.core.update.UpdateStore): Result<Unit> = runCatching {
        check(ir.exam.app.core.update.StoreChannel.openStore(appContext, store)) {
            "صفحهٔ برنامه در " + store.label + " باز نشد؛ دوباره تلاش کنید."
        }
    }

%(apk_anchor)s"""

VM_METHOD = """    /** V430 — بازکردن صفحهٔ برنامه در فروشگاه انتخاب‌شده؛ نصب را خود فروشگاه انجام می‌دهد. */
    fun openStore(store: ir.exam.app.core.update.UpdateStore) {
        val remote = _state.value.update
        apkUpdateManager.openStorePage(store)
            .onSuccess {
                val tail = remote?.let { "؛ نسخهٔ " + it.name + " را از همان‌جا نصب کنید." }
                    ?: "؛ نسخهٔ تازه را از همان‌جا نصب کنید."
                _state.value = _state.value.copy(
                    message = "صفحهٔ برنامه در " + store.label + " باز شد" + tail,
                    error = null
                )
            }
            .onFailure { error -> _state.value = _state.value.copy(error = safeUpdateError(error)) }
    }

%(vm_anchor)s"""

EA_STATES_ADD = """%(ea_states)s
    // V430 — منبع بانک سؤال، انتخاب‌شده از منوی سه‌گزینه‌ای کارت «بانک سؤال» در بخش کارت‌ها.
    var bankChooserOpen by remember { mutableStateOf(false) }
    var bankSource by remember { mutableStateOf(ir.exam.app.ui.bank.BankSource.PERSONAL) }"""

EA_PROMPT_BLOCK = """    // V430 — سیاست تازهٔ به‌روزرسانی: برنامه هیچ APK‌ای دانلود یا نصب نمی‌کند
    // (مجوز REQUEST_INSTALL_PACKAGES حذف شد). کاربر فقط دو گزینهٔ فروشگاه می‌بیند:
    // «دریافت از مایکت» و «دریافت از بازار»؛ نصب را خود فروشگاه انجام می‌دهد.
    val storeInstall = ir.exam.app.core.update.StoreChannel.installedFromStore(appContext)

    // V430 — منوی سه‌گزینه‌ای بانک سؤال؛ با زدن کارت «بانک سؤال» در بخش کارت‌ها باز می‌شود.
    if (bankChooserOpen) {
        ir.exam.app.ui.builder.BuilderBankSourceDialog(
            onDismiss = { bankChooserOpen = false },
            onReference = {
                bankChooserOpen = false
                bankSource = ir.exam.app.ui.bank.BankSource.REFERENCE
                page = MainPage.QUESTION_BANK
            },
            onSchool = {
                bankChooserOpen = false
                bankSource = ir.exam.app.ui.bank.BankSource.SCHOOL
                page = MainPage.QUESTION_BANK
            },
            onPersonal = {
                bankChooserOpen = false
                bankSource = ir.exam.app.ui.bank.BankSource.PERSONAL
                page = MainPage.QUESTION_BANK
            }
        )
    }

    updateState.update?.takeIf { remote ->
        // V430 — نسخهٔ نصب‌شده از فروشگاه، پنجرهٔ ورود را نمی‌بیند؛ به‌روزرسانی کار خود فروشگاه است.
        !updatePromptDismissed && !storeInstall
    }?.let { remote ->
        UpdatePromptDialog(
            remoteName = remote.name,
            // V208 — فقط تیترهای نسخهٔ جدید (نه سه نسخهٔ اخیر)
            notes = ir.exam.app.core.update.ReleaseNotes.latestBullets(remote.notesFa).ifEmpty { remote.notesFa.take(3) },
            message = updateState.message,
            error = updateState.error,
            onStore = updateViewModel::openStore,
            onDismiss = { updatePromptDismissed = true }
        )
    }
}
"""

EA_DIALOG_BLOCK = """/**
 * V430 — پنجرهٔ «بروزرسانی جدید»: فقط دو گزینهٔ فروشگاه + «بعداً».
 *   ۱) «دریافت از مایکت» → myket://details?id=ir.exam.app
 *   ۲) «دریافت از بازار» → bazaar://details?id=ir.exam.app
 * هیچ دانلود یا نصبی داخل برنامه انجام نمی‌شود و نوار پیشرفت هم ندارد.
 */
@Composable
private fun UpdatePromptDialog(
    remoteName: String,
    notes: List<String>,
    message: String?,
    error: String?,
    onStore: (ir.exam.app.core.update.UpdateStore) -> Unit,
    onDismiss: () -> Unit
) {
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("بروزرسانی جدید") },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text("نسخه $remoteName آماده است. برنامه را از یکی از فروشگاه‌های زیر به‌روزرسانی کنید:")
                notes.forEach { note ->
                    Text("• $note", style = MaterialTheme.typography.bodySmall)
                }
                androidx.compose.material3.OutlinedButton(
                    onClick = { onStore(ir.exam.app.core.update.UpdateStore.MYKEY) },
                    modifier = Modifier.fillMaxWidth()
                ) { Text("دریافت از مایکت") }
                androidx.compose.material3.OutlinedButton(
                    onClick = { onStore(ir.exam.app.core.update.UpdateStore.BAZAAR) },
                    modifier = Modifier.fillMaxWidth()
                ) { Text("دریافت از بازار") }
                message?.let { Text(it, color = MaterialTheme.colorScheme.primary) }
                error?.let { Text(it, color = MaterialTheme.colorScheme.error) }
            }
        },
        confirmButton = { TextButton(onClick = onDismiss) { Text("بعداً") } }
    )
}

"""

AB_ITEM_BLOCK = """                state.update?.let { remote ->
                    // V430 — دو گزینهٔ فروشگاه (مایکت / بازار)؛ هیچ دانلود یا نصب مستقیم APK در برنامه نیست.
                    Text("نسخه ${remote.name} در دسترس است. برنامه را از یکی از فروشگاه‌های زیر به‌روزرسانی کنید:")
                    Button(
                        onClick = { viewModel.openStore(ir.exam.app.core.update.UpdateStore.MYKEY) },
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Icon(Icons.Outlined.SystemUpdate, contentDescription = null)
                        Text("دریافت از مایکت")
                    }
                    OutlinedButton(
                        onClick = { viewModel.openStore(ir.exam.app.core.update.UpdateStore.BAZAAR) },
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Icon(Icons.Outlined.SystemUpdate, contentDescription = null)
                        Text("دریافت از بازار")
                    }
                }
                state.message?.let { Text(it, color = MaterialTheme.colorScheme.primary) }
                state.error?.let { error -> Text(error, color = MaterialTheme.colorScheme.error) }
            }
        }
"""

QB_SIG_NEW = """fun QuestionBankScreen(
    initialSource: BankSource = BankSource.PERSONAL,
    onUseInExam: (List<BankQuestionOption>) -> Unit
) {
    val context = LocalContext.current
    val viewModel = remember(context.applicationContext) {
        QuestionBankViewModel(context.applicationContext)
    }
    val state by viewModel.state.collectAsState()
    // V430 — «سایر موارد» بانک شخصی داخل یک پنجرهٔ پاپ‌آپ فیلترشو.
    var filtersOpen by remember { mutableStateOf(false) }
    // V430 — منبعی که کاربر از منوی سه‌گزینه‌ای کارت «بانک سؤال» انتخاب کرده است؛ همان لحظه باز می‌شود.
    LaunchedEffect(initialSource) {
        when (initialSource) {
            BankSource.REFERENCE -> viewModel.openReferenceBank(true)
            BankSource.SCHOOL -> viewModel.openSchoolBank(true)
            BankSource.PERSONAL -> Unit
        }
    }
"""

QB_CHIPS_NEW = """                // V430 — گزینهٔ بانک مرجع و دکمهٔ فیلترِ آن از پنجرهٔ بانک شخصی حذف شدند؛ انتخاب
                // منبع از منوی سه‌گزینهٔ کارت «بانک سؤال» انجام می‌شود. سطح دشواری و دسته‌ها هم
                // به یک پنجرهٔ پاپ‌آپ فیلترشو منتقل شدند.
                OutlinedButton(
                    onClick = { filtersOpen = true },
                    modifier = Modifier.semantics { contentDescription = "فیلتر بانک شخصی" }
                ) {
                    Icon(Icons.Outlined.FilterList, contentDescription = null, modifier = Modifier.size(16.dp))
                    Text(" فیلترها", maxLines = 1)
                }
            }
        }
"""

QB_FILTER_DIALOG = """    // V430 — «سایر موارد» بانک شخصی: سطح دشواری و دسته‌ها در یک پنجرهٔ پاپ‌آپ فیلترشو.
    if (filtersOpen) {
        AlertDialog(
            onDismissRequest = { filtersOpen = false },
            title = { Text("فیلتر بانک شخصی") },
            text = {
                Column(
                    modifier = Modifier
                        .heightIn(max = 420.dp)
                        .verticalScroll(rememberScrollState()),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Text("سطح دشواری", style = MaterialTheme.typography.titleSmall)
                    FlowRow(
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                        verticalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        FilterChip(
                            selected = state.difficulty == null,
                            onClick = { viewModel.selectDifficulty(null) },
                            label = { Text("همهٔ سطح‌ها") }
                        )
                        BankPicker.DIFFICULTY_LABELS.forEachIndexed { level, label ->
                            FilterChip(
                                selected = state.difficulty == level,
                                onClick = { viewModel.selectDifficulty(level) },
                                label = { Text(label, maxLines = 1) }
                            )
                        }
                    }
                    if (state.categories.isNotEmpty()) {
                        Text("دسته‌ها", style = MaterialTheme.typography.titleSmall)
                        FlowRow(
                            horizontalArrangement = Arrangement.spacedBy(5.dp),
                            verticalArrangement = Arrangement.spacedBy(5.dp)
                        ) {
                            FilterChip(
                                selected = state.categoryId == null,
                                onClick = { viewModel.selectCategory(null) },
                                label = { Text("همهٔ دسته‌ها", maxLines = 1) }
                            )
                            state.categories.sortedBy { state.categoryPath(it.id) }.forEach { category ->
                                FilterChip(
                                    selected = state.categoryId == category.id,
                                    onClick = { viewModel.selectCategory(category.id) },
                                    label = {
                                        Text(
                                            "› ".repeat((state.categoryDepth(category.id) - 1).coerceAtLeast(0)) +
                                                "${category.name} (${category.count})",
                                            maxLines = 1
                                        )
                                    }
                                )
                            }
                        }
                        state.categoryId?.let { id ->
                            state.categories.firstOrNull { it.id == id }?.let { category ->
                                TextButton(onClick = { filtersOpen = false; deleteCategory = category }) {
                                    Text("حذف دسته «${category.name}»")
                                }
                            }
                        }
                    }
                }
            },
            confirmButton = {
                TextButton(onClick = { filtersOpen = false }) {
                    Text("نمایش ${state.visibleQuestions.size} سؤال")
                }
            },
            dismissButton = {
                TextButton(
                    onClick = {
                        viewModel.setQuery("")
                        viewModel.selectDifficulty(null)
                        viewModel.selectCategory(null)
                    }
                ) { Text("پاک‌کردن فیلترها") }
            }
        )
    }

%(qb_v263)s"""

TEST_SRC = """package ir.exam.app.ui.app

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
        assertTrue("onQuestionBank = { bankChooserOpen = true }" in appShell)
        assertTrue("BuilderBankSourceDialog(" in appShell)
        assertTrue("BankSource.REFERENCE" in appShell)
        assertTrue("BankSource.SCHOOL" in appShell)
        assertTrue("QuestionBankScreen(initialSource = bankSource)" in appShell)
        assertTrue("enum class BankSource" in bankSource)
    }

    @Test
    fun personalBankHasNoReferenceOptionAndFiltersInPopup() {
        assertFalse("🏛 بانک مرجع" in bank)
        assertFalse("فیلتر مرجع" in bank)
        assertTrue("فیلتر بانک شخصی" in bank)
        assertTrue("فیلترها" in bank)
        assertTrue("initialSource: BankSource = BankSource.PERSONAL" in bank)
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
"""


# ============================================================ ابزارها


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


def cut_span(text, start, end, new, label):
    """جای‌گذاری بازهٔ [start .. end) — انتهای بازه دست‌نخورده می‌ماند."""
    if text.count(start) != 1:
        raise RuntimeError("شروع بازهٔ «%s» %d بار پیدا شد" % (label, text.count(start)))
    si = text.index(start)
    ei = text.find(end, si)
    if ei < 0:
        raise RuntimeError("انتهای بازهٔ «%s» پیدا نشد" % label)
    return text[:si] + new + text[ei:]


# ============================================================ نگهبان‌ها

def verify(root):
    def src(rel):
        p = os.path.join(root, rel)
        return read(p) if os.path.isfile(p) else ""

    manifest = src(MANIFEST)
    store = src(STORE)
    apk = src(APK)
    vm = src(VIEWMODEL)
    ea = src(EXAMAPP)
    ab = src(ABOUT)
    bank = src(BANK)
    bank_src = src(BANK_SOURCE)
    test = src(TEST)
    site = src(SITE_MOBILE)

    checks = [
        ("مجوز REQUEST_INSTALL_PACKAGES حذف شد", "REQUEST_INSTALL_PACKAGES" not in manifest),
        ("بستهٔ مایکت در queries", "ir.mservices.market" in manifest),
        ("بستهٔ بازار در queries", "com.farsitel.bazaar" in manifest),
        ("اسکیم myket در queries", 'android:scheme="myket"' in manifest),
        ("اسکیم bazaar در queries", 'android:scheme="bazaar"' in manifest),
        ("StoreChannel.kt ساخته شد", "object StoreChannel" in store),
        ("صفحهٔ مایکت", "myket://details?id=ir.exam.app" in store),
        ("صفحهٔ بازار", "bazaar://details?id=ir.exam.app" in store),
        ("وب‌جایگاه هر دو فروشگاه", "https://myket.ir/app/ir.exam.app" in store and "https://cafebazaar.ir/app/ir.exam.app" in store),
        ("تشخیص نصب از فروشگاه", "fun installedFromStore(" in store),
        ("بازکردن فروشگاه", "fun openStore(" in store),
        ("ApkUpdateManager.openStorePage", "fun openStorePage(" in apk),
        ("UpdateViewModel.openStore", "fun openStore(store: ir.exam.app.core.update.UpdateStore)" in vm),
        ("پنجرهٔ ورود: onStore", "onStore = updateViewModel::openStore" in ea),
        ("پنجرهٔ ورود: مایکت و بازار", "دریافت از مایکت" in ea and "دریافت از بازار" in ea),
        ("هیچ نصب مستقیمی در ExamApp نماند", "canRequestPackageInstalls()" not in ea and "launchInstaller(" not in ea and "unknownSourcesSettingsIntent()" not in ea),
        ("هیچ دانلود مستقیمی در ExamApp نماند", "downloadAndInstall" not in ea),
        ("درباره: دو گزینهٔ فروشگاه", "UpdateStore.MYKEY" in ab and "UpdateStore.BAZAAR" in ab),
        ("درباره: بدون مرورگر/نصب", "دریافت با مرورگر" not in ab and "launchInstaller(" not in ab),
        ("کارت بانک: منوی سه‌گزینه‌ای", "onQuestionBank = { bankChooserOpen = true }" in ea and "BuilderBankSourceDialog(" in ea),
        ("بانک شخصی: بدون بانک مرجع", "🏛 بانک مرجع" not in bank and "فیلتر مرجع" not in bank),
        ("بانک شخصی: پنجرهٔ فیلترشو", "فیلتر بانک شخصی" in bank and "پاک‌کردن فیلترها" in bank),
        ("بانک شخصی: بدون بازکردن بانک مرجع", "onClick = { viewModel.openReferenceBank(true) }" not in bank),
        ("پین V360_3 هم‌گام شد", "فیلتر بانک شخصی" in src("app/src/test/java/ir/exam/app/V360_3_ReferenceBankFlowTest.kt")),
        ("BankSource.kt", "enum class BankSource" in bank_src),
        ("دریافت مستقیم از سایت دست‌نخورده", "download: 'exam-app-'" in site),
        ("تست نگهبان V430", "class V430_StoreUpdatePolicyTest" in test),
        ("تست منقضی V45_1 حذف شد", not os.path.isfile(os.path.join(root, OLD_TEST))),
        ("نسخهٔ 1.04.61", read(os.path.join(root, APP_VERSION)).strip() == VERSION),
    ]
    print("\n=== ۴) نگهبان‌ها ===")
    bad = 0
    for label, ok in checks:
        print(("  ✅ " if ok else "  ❌ ") + label)
        if not ok:
            bad += 1
    print("  --- %d/%d سبز" % (len(checks) - bad, len(checks)))
    if bad:
        raise RuntimeError("%d نگهبان قرمز است؛ کاری کامیت نشد." % bad)


# ============================================================ اجرا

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
        if "V430" not in head:
            sys.exit("  ❌ آخرین کامیت مربوط به V430 نیست؛ چیزی برنگشت.")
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

    manifest = read(os.path.join(root, MANIFEST))
    apk = read(os.path.join(root, APK))
    vm = read(os.path.join(root, VIEWMODEL))
    ea = read(os.path.join(root, EXAMAPP))
    ab = read(os.path.join(root, ABOUT))
    bank = read(os.path.join(root, BANK))

    print("\n=== ۲) کارها ===")
    plan = []

    def need(key, label, cond):
        if cond:
            print("  ⏭️  " + label + " (از قبل هست)")
        else:
            plan.append((key, label))

    need("perm", "حذف مجوز REQUEST_INSTALL_PACKAGES", "REQUEST_INSTALL_PACKAGES" not in manifest)
    need("queries", "اعلام مایکت و بازار در queries", "ir.mservices.market" in manifest)
    need("store", "ساخت StoreChannel.kt (مایکت + بازار)", os.path.isfile(os.path.join(root, STORE)))
    need("banksrc", "ساخت BankSource.kt", os.path.isfile(os.path.join(root, BANK_SOURCE)))
    need("apk", "ApkUpdateManager.openStorePage", "fun openStorePage(" in apk)
    need("vm", "UpdateViewModel.openStore", "fun openStore(store:" in vm)
    need("states", "state منوی بانک در ExamApp", "var bankChooserOpen by remember" in ea)
    need("prompt", "پنجرهٔ بروزرسانی: فقط دو گزینهٔ فروشگاه", "onStore = updateViewModel::openStore" in ea)
    need("dialog", "بازنویسی UpdatePromptDialog", "onStore: (ir.exam.app.core.update.UpdateStore) -> Unit" in ea)
    need("onqb", "کارت «بانک سؤال» → منوی سه‌گزینه‌ای", "bankChooserOpen = true }," in ea)
    need("qbcall", "انتقال منبع انتخاب‌شده به بانک سؤال", "QuestionBankScreen(initialSource = bankSource)" in ea)
    need("about_plumbing", "حذف مسیر نصب از صفحهٔ «درباره»", "val latestApkPath by rememberUpdatedState(state.downloadedApkPath)" not in ab)
    need("about", "دو گزینهٔ فروشگاه در صفحهٔ «درباره»", "UpdateStore.MYKEY" in ab)
    need("qbsig", "پارامتر initialSource در بانک سؤال", "initialSource: BankSource" in bank)
    need("qbfilter", "پاپ‌آپ فیلتر بانک شخصی + حذف بانک مرجع", "فیلتر بانک شخصی" in bank)
    need("test", "تست نگهبان V430", os.path.isfile(os.path.join(root, TEST)))
    need("oldtest", "حذف تست منقضی V45_1", not os.path.isfile(os.path.join(root, OLD_TEST)))
    need("v31", "هم‌گام‌کردن تست V31 با سیاست تازه", "onStore = updateViewModel::openStore" in read(os.path.join(root, V31_TEST)))
    need("pin360", "هم‌گام‌کردن پین تست V360_3 با دکمهٔ فیلتر تازه",
         "فیلتر بانک شخصی" in read(os.path.join(root, "app/src/test/java/ir/exam/app/V360_3_ReferenceBankFlowTest.kt")))

    pv = os.path.join(root, APP_VERSION)
    set_version = read(pv).strip() != VERSION
    if set_version:
        plan.append(("version", "شمارهٔ نسخه: %s → %s" % (read(pv).strip(), VERSION)))

    pc = os.path.join(root, CHANGELOG)
    ct = read(pc)
    head = CHANGELOG_BLOCK.splitlines()[0]
    set_changelog = not ct.startswith(head)
    if set_changelog:
        plan.append(("changelog", "افزودن بلوک لیست تغییرات %s" % VERSION))

    if not plan:
        print("\n⏭️  همه‌چیز از قبل اعمال شده است؛ کاری نماند.")
        verify(root)
        return

    for op in plan:
        print("  ✅ " + op[1])
    if a.dry_run:
        print("\n--dry-run: هیچ فایلی نوشته نشد.")
        return

    print("\n=== ۳) اعمال ===")
    for key, label in plan:
        if key == "perm":
            manifest = replace_once(manifest, ANCHORS["manifest_perm"] + "\n", "", "حذف مجوز نصب")
            write(os.path.join(root, MANIFEST), manifest)
            print("  • مجوز نصب حذف شد")
        elif key == "queries":
            manifest = read(os.path.join(root, MANIFEST))
            manifest = replace_once(manifest, ANCHORS["manifest_queries_end"],
                                    MANIFEST_QUERIES_NEW % ANCHORS, "فروشگاه‌ها در queries")
            write(os.path.join(root, MANIFEST), manifest)
            print("  • مایکت و بازار در queries اعلام شدند")
        elif key == "store":
            write(os.path.join(root, STORE), STORE_SRC)
            print("  • StoreChannel.kt نوشته شد")
        elif key == "banksrc":
            write(os.path.join(root, BANK_SOURCE), BANK_SOURCE_SRC)
            print("  • BankSource.kt نوشته شد")
        elif key == "apk":
            apk = read(os.path.join(root, APK))
            apk = replace_once(apk, ANCHORS["apk_anchor"], APK_METHOD % ANCHORS, "openStorePage")
            write(os.path.join(root, APK), apk)
            print("  • ApkUpdateManager.openStorePage اضافه شد")
        elif key == "vm":
            vm = read(os.path.join(root, VIEWMODEL))
            vm = replace_once(vm, ANCHORS["vm_anchor"], VM_METHOD % ANCHORS, "openStore")
            write(os.path.join(root, VIEWMODEL), vm)
            print("  • UpdateViewModel.openStore اضافه شد")
        elif key == "states":
            ea = read(os.path.join(root, EXAMAPP))
            ea = replace_once(ea, ANCHORS["ea_states"], EA_STATES_ADD % ANCHORS, "state منوی بانک")
            write(os.path.join(root, EXAMAPP), ea)
            print("  • state منوی سه‌گزینه‌ای اضافه شد")
        elif key == "prompt":
            ea = read(os.path.join(root, EXAMAPP))
            ea = cut_span(ea, ANCHORS["ea1_start"], ANCHORS["ea1_end"], EA_PROMPT_BLOCK, "پنجرهٔ بروزرسانی")
            write(os.path.join(root, EXAMAPP), ea)
            print("  • پنجرهٔ ورود: دو گزینهٔ فروشگاه، بدون نصب مستقیم")
        elif key == "dialog":
            ea = read(os.path.join(root, EXAMAPP))
            ea = cut_span(ea, ANCHORS["ea1_end"], ANCHORS["ea2_end"], EA_DIALOG_BLOCK, "بدنهٔ UpdatePromptDialog")
            write(os.path.join(root, EXAMAPP), ea)
            print("  • UpdatePromptDialog بازنویسی شد")
        elif key == "onqb":
            ea = read(os.path.join(root, EXAMAPP))
            ea = replace_once(ea, ANCHORS["ea_onqb_old"],
                              "                        onQuestionBank = { bankChooserOpen = true },", "کارت بانک سؤال")
            write(os.path.join(root, EXAMAPP), ea)
            print("  • کارت «بانک سؤال» → منوی سه‌گزینه‌ای")
        elif key == "qbcall":
            ea = read(os.path.join(root, EXAMAPP))
            ea = replace_once(ea, ANCHORS["ea_qb_old"],
                              "                    QuestionBankScreen(initialSource = bankSource) { items ->", "فراخوانی بانک")
            write(os.path.join(root, EXAMAPP), ea)
            print("  • منبع انتخاب‌شده به بانک سؤال داده شد")
        elif key == "about_plumbing":
            ab = read(os.path.join(root, ABOUT))
            ab = cut_span(ab, ANCHORS["ab1_start"], ANCHORS["ab1_end"], "", "حذف مسیر نصب درباره")
            write(os.path.join(root, ABOUT), ab)
            print("  • مسیر نصب APK از صفحهٔ «درباره» حذف شد")
        elif key == "about":
            ab = read(os.path.join(root, ABOUT))
            ab = cut_span(ab, ANCHORS["ab2_start"], ANCHORS["ab2_end"], AB_ITEM_BLOCK, "بخش بروزرسانی درباره")
            write(os.path.join(root, ABOUT), ab)
            print("  • صفحهٔ «درباره»: دو گزینهٔ فروشگاه")
        elif key == "qbsig":
            bank = read(os.path.join(root, BANK))
            bank = replace_once(bank, ANCHORS["qb_sig"], QB_SIG_NEW, "امضای QuestionBankScreen")
            bank = replace_once(bank, ANCHORS["qb_import"],
                                ANCHORS["qb_import"] + "\nimport androidx.compose.runtime.LaunchedEffect", "import LaunchedEffect")
            write(os.path.join(root, BANK), bank)
            print("  • initialSource + پنجرهٔ فیلتر به بانک سؤال اضافه شد")
        elif key == "qbfilter":
            bank = read(os.path.join(root, BANK))
            bank = cut_span(bank, ANCHORS["qb_cut_start"], ANCHORS["qb_cut_end"], QB_CHIPS_NEW, "حذف بانک مرجع از بانک شخصی")
            bank = replace_once(bank, ANCHORS["qb_v263"], QB_FILTER_DIALOG % ANCHORS, "پاپ‌آپ فیلتر")
            write(os.path.join(root, BANK), bank)
            print("  • بانک شخصی: بدون بانک مرجع + پاپ‌آپ فیلترشو")
        elif key == "test":
            write(os.path.join(root, TEST), TEST_SRC)
            print("  • تست نگهبان V430 نوشته شد")
        elif key == "oldtest":
            os.remove(os.path.join(root, OLD_TEST))
            print("  • تست منقضی V45_1 حذف شد")
        elif key == "pin360":
            t = read(os.path.join(root, "app/src/test/java/ir/exam/app/V360_3_ReferenceBankFlowTest.kt"))
            t = replace_once(t, ANCHORS["v3603_pin"], '        assertTrue("فیلتر بانک شخصی" in screen)', "پین V360_3")
            write(os.path.join(root, "app/src/test/java/ir/exam/app/V360_3_ReferenceBankFlowTest.kt"), t)
            print("  • پین V360_3 هم‌گام شد")
        elif key == "v31":
            t = read(os.path.join(root, V31_TEST))
            t = replace_once(t, ANCHORS["v31_version_line"],
                             '        assertTrue("دریافت از مایکت" in appShell)', "V31: گزینهٔ فروشگاه")
            t = replace_once(t, ANCHORS["v31_download_line"],
                             '        assertTrue("onStore = updateViewModel::openStore" in appShell)', "V31: کنش دیالوگ")
            write(os.path.join(root, V31_TEST), t)
            print("  • تست V31 هم‌گام شد")

    if set_version:
        write(pv, VERSION + "\n")
        print("  • شمارهٔ نسخه: " + VERSION)
    if set_changelog:
        write(pc, CHANGELOG_BLOCK + "\n" + ct)
        print("  • بلوک لیست تغییرات اضافه شد")

    verify(root)

    print("\n=== ۵) کامیت ===")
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
        print("\n=== ۶) ارسال ===")
        r = run(["git", "push", "origin", br], root, check=False)
        if r.returncode == 0:
            print("  ✅ ارسال شد")
        else:
            message = (r.stderr or "") + (r.stdout or "")
            print("  ❌ ارسال نشد:\n" + message[-500:])
            if "non-fast-forward" in message or "behind" in message:
                print("  ℹ️ اول «git pull --ff-only» و بعد همین بسته را دوباره اجرا کنید.")

    print("""
✅ انجام شد — اپ 1.04.61
   ۱) Actions → «آزمون آنلاین» → Run workflow → APK 1.04.61 را نصب کنید.
   ۲) در برنامه: تنظیمات → دربارهٔ برنامه → «بررسی بروزرسانی»
      • دکمه نباید مستقیم دانلود کند؛ باید دو گزینه «دریافت از مایکت» و «دریافت از بازار» بیاید.
   ۳) بخش کارت‌ها → کارت «بانک سؤال» → منوی سه‌گزینه‌ای بانک مرجع / بانک مدرسه / بانک شخصی.
      • در بانک شخصی، «بانک مرجع» نیست و دکمهٔ «فیلترها» یک پنجرهٔ پاپ‌آپ فیلترشو باز می‌کند.
   ۴) دریافت مستقیم از سایت: مثل قبل کار می‌کند (هیچ فایلی از پوشهٔ site تغییر نکرد).

برگشت: python3 V430_install.py --rollback
""")


if __name__ == "__main__":
    main()
