package ir.exam.app

import java.io.File
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * V390 — بارگذاری «یک صفحه جلوتر» بانک مرجع در اپ و سایت:
 * با «تأیید» فیلتر فقط صفحهٔ اول فوری است و فقط صفحهٔ بعد پیش‌بارگذاری می‌شود؛
 * با هر رفتن به صفحهٔ بعد، باز فقط یک صفحهٔ جلوتر — نه حلقهٔ همهٔ صفحات
 * (که در اپ hang می‌داد) و نه بارگذاری کل پایه (که سایت را کند می‌کرد).
 * تست، متن سورس اپ و سایت را می‌خواند تا قاعده‌ها برنگردند.
 */
class V390_RefBankOneAheadTest {

    private fun root(): File {
        var dir = File(System.getProperty("user.dir") ?: ".").absoluteFile
        while (!File(dir, "settings.gradle.kts").isFile) {
            dir = dir.parentFile ?: error("ریشهٔ مخزن پیدا نشد")
        }
        return dir
    }

    private fun src(path: String): String = File(root(), path).readText()

    private val vm get() = src("app/src/main/java/ir/exam/app/ui/bank/QuestionBankViewModel.kt")
    private val dialog get() = src("app/src/main/java/ir/exam/app/ui/bank/ReferenceBankDialog.kt")
    private val site get() = src("site/src/refbank.js")

    @Test
    fun `filter confirm loads the current page immediately`() {
        val apply = vm.substringAfter("fun applyReferenceFilter()")
            .substringBefore("private suspend fun loadReferencePageDetails")
        assertTrue("تأیید فیلتر بارگذاری فوری صفحهٔ جاری را صدا می‌زند", "loadReferenceQuestionDetails()" in apply)
        assertFalse("زنجیرهٔ همهٔ صفحات حذف شده", "startReferenceWarmChain" in vm)
        assertFalse("شمارندهٔ پیشرفت چندصفحه‌ای حذف شده", "referenceWarmTotal" in vm)
        assertFalse("شمارندهٔ انجام‌شده حذف شده", "referenceWarmDone" in vm)
    }

    @Test
    fun `exactly one page ahead is prefetched`() {
        assertTrue("فراخوانی پیش‌بارگذاریِ یک صفحه جلوتر", "prefetchReferencePage(page + 1)" in vm)
        val pre = vm.substringAfter("private fun prefetchReferencePage")
            .substringBefore("fun toggleReferencePick")
        assertTrue("فقط صفحهٔ بعد در محدوده", "pageIndex >= _state.value.referencePages" in pre)
        assertTrue("پیش‌بارگذاری قبلی لغو می‌شود", "referenceWarmJob?.cancel()" in pre)
        assertTrue("نگهبان نسل در برابر تغییر فیلتر", "generation != referenceWarmGeneration" in pre)
        assertFalse("حلقهٔ همهٔ صفحات نیست", "while (true)" in pre)
    }

    @Test
    fun `navigation reloads the current page then prefetches the next`() {
        val next = vm.substringAfter("fun nextReferencePage()")
            .substringBefore("fun prevReferencePage()")
        assertTrue("بعدی → بارگذاری صفحهٔ جاری", "loadReferenceQuestionDetails()" in next)
        val prev = vm.substringAfter("fun prevReferencePage()")
            .substringBefore("fun setReferenceIncludeAnswer")
        assertTrue("قبلی → بارگذاری صفحهٔ جاری", "loadReferenceQuestionDetails()" in prev)
        val loader = vm.substringAfter("fun loadReferenceQuestionDetails()")
            .substringBefore("private fun prefetchReferencePage")
        assertTrue("پس از صفحهٔ جاری فقط یکی جلوتر", "prefetchReferencePage(page + 1)" in loader)
        assertTrue("صفحهٔ جاری فوری بارگذاری می‌شود", "foreground = true" in loader)
    }

    @Test
    fun `every filter or grade change invalidates the prefetch`() {
        val n = vm.split("invalidateReferenceWarm()").size - 1
        assertTrue("شمار فراخوانی‌های باطل‌سازی: $n", n >= 10)
        val setters = vm.substringAfter("fun setReferenceGrade")
            .substringBefore("fun setReferenceIncludeAnswer")
        assertTrue("تغییر پایه پیش‌بارگذاری را باطل می‌کند", "invalidateReferenceWarm()" in setters)
    }

    @Test
    fun `app list keeps text-first rendering and drops multi-page progress`() {
        val textAt = dialog.indexOf("row.text.isNotBlank()")
        val skeletonAt = dialog.indexOf("ReferenceBankSkeleton()")
        assertTrue("متن زودتر از اسکلتون می‌آید", textAt in 1 until skeletonAt)
        assertFalse("نوار پیشرفت چندصفحه‌ای حذف شده", "بارگذاری صفحات بعدی" in dialog)
        assertTrue("جزئیات کامل جایگزین می‌شود", "detail.displayText" in dialog)
    }

    @Test
    fun `site loads page ids only and prefetches one page ahead`() {
        assertFalse("بارگذاری کل پایه در سایت حذف شد", "st.grade ? st.rows" in site)
        assertTrue("برش همیشه از همین صفحه", "filtered().slice(st.page * st.size, (st.page + 1) * st.size)" in site)
        val pre = site.substringAfter("function prefetchNext()")
            .substringBefore("function addRows")
        assertTrue("پیش‌بارگذاری فقط شناسه‌های نرسیده", "if (st.details[r.id]) return;" in pre)
        assertFalse("پیش‌بارگذاری برای پایهٔ تنها هم هست", "if (st.grade) return;" !in pre)
        assertTrue("پیش‌بارگذاری در زمان بی‌کاری", "requestIdleCallback" in site)
        assertTrue("اسکلتون سطر هنوز هست", "ref-skel-line" in site)
    }
}
