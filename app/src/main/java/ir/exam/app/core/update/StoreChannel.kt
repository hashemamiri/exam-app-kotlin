package ir.exam.app.core.update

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
