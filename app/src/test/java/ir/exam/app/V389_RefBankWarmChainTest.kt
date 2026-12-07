package ir.exam.app

import java.io.File
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * V389 — بارگذاری تدریجی بانک مرجع:
 * با «تأیید» فیلتر صفحهٔ اول بلافاصله (پایه‌های همان صفحه هم‌زمان)،
 * بعد صفحات بعدی دقیقاً به‌ترتیب و یکی‌یکی در پس‌زمینه — نه همه با هم.
 * تست، متن سورس اپ را می‌خواند تا قاعده‌ها برنگردند.
 */
class V389_RefBankWarmChainTest {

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

    @Test
    fun `filter confirm starts the warm chain with page one first`() {
        assertTrue("زنجیره از تأیید فیلتر شروع می‌شود", "startReferenceWarmChain()" in vm)
        val apply = vm.substringAfter("fun applyReferenceFilter()")
            .substringBefore("fun setReferenceIncludeAnswer")
        assertTrue("applyReferenceFilter زنجیره را صدا می‌زند", "startReferenceWarmChain()" in apply)
        assertTrue("صفحهٔ اول فوری و با جزئیات کامل",
            "loadReferencePageDetails(pageIndex = 0, foreground = true)" in vm)
    }

    @Test
    fun `later pages load strictly in order, one at a time`() {
        assertTrue("حلقهٔ ترتیبی صفحات",
            "loadReferencePageDetails(pageIndex = nextIndex, foreground = false)" in vm)
        assertTrue("شمارندهٔ پیشرفت", "referenceWarmDone" in vm && "referenceWarmTotal" in vm)
        assertTrue("پایان زنجیره پیشرفت را پاک می‌کند",
            "it.copy(referenceWarmTotal = 0, referenceWarmDone = 0)" in vm)
        // زنجیره فقط یک کوروتین است؛ نه launch جدا برای هر صفحه.
        val chain = vm.substringAfter("private fun startReferenceWarmChain()")
            .substringBefore("fun toggleReferencePick")
        assertTrue("یک کوروتین واحد", chain.split("viewModelScope.launch").size - 1 == 1)
        assertFalseGuard("بدون launch هم‌زمان در زنجیره", chain, "forEach {")
    }

    @Test
    fun `page grades load in parallel for immediacy`() {
        val loader = vm.substringAfter("private suspend fun loadReferencePageDetails")
            .substringBefore("fun loadReferenceQuestionDetails")
        assertTrue("خواندن هم‌زمان پایه‌های صفحه", "async {" in loader && "awaitAll()" in loader)
        assertTrue("فقط شناسه‌های همان صفحه", "referenceRepository.questions(grade, needIds)" in vm)
    }

    @Test
    fun `every filter or grade change invalidates the chain`() {
        val n = vm.split("invalidateReferenceWarm()").size - 1
        // تعریف + پایه + رشته + درس + فصل + نوع + دشواری + تصویر + اندازه + بستن بانک = دست‌کم ۱۰
        assertTrue("شمار فراخوانی‌های باطل‌سازی: $n", n >= 10)
        val setters = vm.substringAfter("fun setReferenceGrade").substringBefore("fun setReferenceIncludeAnswer")
        assertTrue("تغییر پایه زنجیره را باطل می‌کند", "invalidateReferenceWarm()" in setters)
    }

    @Test
    fun `list shows catalog text immediately and keeps skeleton for blank rows`() {
        val textAt = dialog.indexOf("row.text.isNotBlank()")
        val skeletonAt = dialog.indexOf("ReferenceBankSkeleton()")
        assertTrue("متن زودتر از اسکلتون می‌آید", textAt in 1 until skeletonAt)
        assertTrue("اسکلتون هنوز برای سطرهای بی‌متن هست", "ReferenceBankSkeleton()" in dialog)
        assertTrue("نشانگر پیشرفت در فهرست نتایج", "referenceWarmTotal > state.referenceWarmDone" in dialog)
        assertTrue("جزئیات کامل جایگزین می‌شود", "detail.displayText" in dialog)
    }

    @Test
    fun `state exposes warm counters`() {
        assertTrue("شمارنده‌های حالت", "val referenceWarmDone: Int = 0" in vm)
        assertTrue("مجموع صفحات", "val referenceWarmTotal: Int = 0" in vm)
    }

    private fun assertFalseGuard(name: String, hay: String, needle: String) {
        assertTrue(name + " نباید باشد: " + needle, needle !in hay)
    }
}
