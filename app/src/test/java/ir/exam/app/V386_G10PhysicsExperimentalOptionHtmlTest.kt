package ir.exam.app

import ir.exam.app.domain.bank.ReferenceBankContract
import ir.exam.app.domain.bank.ReferenceBankQuestion
import ir.exam.app.domain.bank.ReferenceBankRow
import ir.exam.app.ui.bank.toBankQuestionOption
import org.junit.Assert.*
import org.junit.Test

/**
 * V386 — درس فیزیک (1) پایه دهم تجربی: رشته، فلد افزوده option_html
 * و حفظ رفتار قدیمی گزینههای تکتصویری و شاردهای کهنه.
 */
class V386_G10PhysicsExperimentalOptionHtmlTest {

    @Test fun experimentalTrackRowMatchesScienceExperimentalOnly() {
        val row = ReferenceBankRow(id = 1, grade = 10, track = "تجربی", subject = "فیزیک (1)")
        assertTrue(ReferenceBankContract.rowMatchesTrack(row, "علوم تجربی"))
        assertTrue(ReferenceBankContract.rowMatchesTrack(row, ""))
        for (excluded in listOf("ریاضی فیزیک", "انسانی", "علوم و معارف اسلامی", "هنرستان", "عمومی")) {
            assertFalse(ReferenceBankContract.rowMatchesTrack(row, excluded))
        }
    }

    @Test fun optionHtmlDecodesAdditiveAndKeepsLegacyOptionImages() {
        val q = "https://fixture.invalid/q.webp"
        val o1 = "https://fixture.invalid/o1.webp"
        val o2 = "https://fixture.invalid/o2.webp"
        val o3 = "https://fixture.invalid/o3.webp"
        val p = ReferenceBankQuestion(
            id = 2416733, grade = 10, track = "تجربی", subject = "فیزیک (1)", type = "multiple",
            text = "سؤال", qHtml = "<img src=\"$q\">",
            options = listOf("۱", "۲"), correctIndex = 0,
            optionImages = listOf(o1, null),
            optionHtml = listOf(
                "متن<img src=\"$o1\"><img src=\"$o2\">",
                "متن<img src=\"$o3\">"
            ),
            imageUrls = listOf(q, o1, o2, o3),
            answerText = "پاسخ"
        )
        assertEquals(2, p.optionHtmlList.size)
        assertEquals(listOf(o1, o2), p.optionImageUrlsAt(0))
        assertEquals(listOf(o3), p.optionImageUrlsAt(1))
        // شارد کهنه یا بدون option_html: همان حداکثر یک تصویر قدیمی.
        val legacy = p.copy(optionHtml = null)
        assertEquals(listOf(o1), legacy.optionImageUrlsAt(0))
        assertTrue(legacy.optionImageUrlsAt(1).isEmpty())
        // تصاویر option_html هرگز وارد صورت سؤال نمیشوند.
        assertEquals(listOf(q), p.questionImageUrls)
        assertFalse(p.questionImageUrls.contains(o2))
        assertFalse(p.questionImageUrls.contains(o3))
        // نگاشت به مدل آزمون: تراز گزینهها و تصویر قدیمی هر گزینه حفظ میشود.
        val draft = p.toBankQuestionOption(false).question
        assertEquals(2, draft.options.size)
        assertEquals(listOf(o1, null), draft.optionImages)
        assertEquals(0, draft.correctIndex)
        assertTrue(draft.images.map { it.uri }.contains(q))
        assertFalse(draft.images.map { it.uri }.contains(o2))
    }

    @Test fun cacheRevisionCarriesExperimentalG10RefreshOnly() {
        for (path in listOf("catalog/g10.json", "catalog/g10-s4.json", "questions/g10.idx.json", "questions/g10.p668.json", "questions/g10.p1012.json")) {
            val url = ReferenceBankContract.shardUrl(path)
            assertTrue(url.contains("&m=math1-g10-6d8216b2f527b521-v1"))
            assertTrue(url.contains("&h=humanities-2d54f212b684d5c3-v1"))
            assertTrue(url.contains("&r=languages-6aa123f7d2a886de-v1"))
        }
        for (path in listOf("catalog/g1.json", "questions/g11.json", "images/g10.webp")) {
            assertFalse(ReferenceBankContract.shardUrl(path).contains("&m="))
        }
    }
}
