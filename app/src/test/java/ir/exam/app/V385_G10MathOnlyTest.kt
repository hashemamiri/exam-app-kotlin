package ir.exam.app

import ir.exam.app.domain.bank.ReferenceBankContract
import ir.exam.app.domain.bank.ReferenceBankQuestion
import ir.exam.app.domain.bank.ReferenceBankRow
import ir.exam.app.ui.bank.toBankQuestionOption
import org.junit.Assert.*
import org.junit.Test

class V385_G10MathOnlyTest {
    @Test fun bothLessonsOnlyExplicitMathematicsTrack() {
        for (subject in listOf("هندسه (1)", "فیزیک (1)")) {
            val row = ReferenceBankRow(id = 1, grade = 10, track = "ریاضی فیزیک", subject = subject)
            assertTrue(ReferenceBankContract.rowMatchesTrack(row, "ریاضی فیزیک"))
            assertTrue(ReferenceBankContract.rowMatchesTrack(row, ""))
            for (excluded in listOf("علوم تجربی", "انسانی", "علوم و معارف اسلامی", "معارف", "عمومی", "هنرستان")) {
                assertFalse(ReferenceBankContract.rowMatchesTrack(row, excluded))
            }
            assertFalse(ReferenceBankContract.rowMatchesTrack(row.copy(
                sharedBank = "physics-g10-28c2bddb7c62d676",
                eligibleTracks = listOf("ریاضی فیزیک", "علوم تجربی")
            ), "علوم تجربی"))
        }
    }
    @Test fun thirdAndFifthChoicesAndCorrectIndicesAreNotTruncated() {
        for (count in listOf(3, 4, 5)) {
            val payload = ReferenceBankQuestion(id = 1, grade = 10, track = "ریاضی فیزیک",
                subject = "هندسه (1)", type = "multiple", text = "سؤال",
                options = (1..count).map { "گزینه $it" }, correctIndex = count - 1,
                optionImages = List(count) { null }, answerText = "پاسخ")
            val draft = payload.toBankQuestionOption().question
            assertEquals(count, draft.options.size)
            assertEquals(count, draft.optionImages.size)
            assertEquals(count - 1, draft.correctIndex)
        }
    }
    @Test fun sourceAuthoredDistractorKeepsSecondOptionCorrect() {
        val p = ReferenceBankQuestion(id = 2255667, grade = 10, track = "ریاضی فیزیک", type = "multiple",
            text = "مساحت چندضلعی شبکه‌ای", options = listOf("۷", "6", "8", "9"), correctIndex = 1,
            optionImages = List(4) { null })
        val draft = p.toBankQuestionOption().question
        assertEquals("۷", draft.options[0]); assertEquals(1, draft.correctIndex)
    }
    @Test fun answerImagesStayOutOfQuestionAndRespectAnswerOptout() {
        val q = "https://fixture.invalid/q.webp"
        val a = "https://fixture.invalid/a.webp"
        val p = ReferenceBankQuestion(id = 1, grade = 10, text = "سؤال", type = "multiple",
            qHtml = "<img src=\"$q\">", answerHtml = "<img src=\"$a\">پاسخ",
            options = listOf("1", "2", "3", "4", "5"), correctIndex = 4,
            optionImages = List(5) { null }, imageUrls = listOf(q, a))
        val draft = p.toBankQuestionOption(false).question
        assertEquals(listOf(q), draft.images.map { it.uri }); assertTrue(draft.answerImages.isEmpty())
        assertEquals("", draft.answerExplanation)
        assertEquals(listOf(a), p.toBankQuestionOption(true).question.answerImages)
    }
    @Test fun cacheRevisionOnlyTargetsG10AndPreservesEarlierRevisionKeys() {
        for (path in listOf("catalog/g10.json", "catalog/g10-s4.json", "questions/g10.idx.json", "questions/g10.p668.json", "questions/g10.p1012.json")) {
            val url = ReferenceBankContract.shardUrl(path)
            assertTrue(url.contains("&m=math1-g10-6d8216b2f527b521-v1"))
            assertTrue(url.contains("&h=humanities-2d54f212b684d5c3-v1"))
            assertTrue(url.endsWith("&r=languages-6aa123f7d2a886de-v1"))
        }
        for (path in listOf("catalog/g1.json", "questions/g11.json", "images/g10.webp")) {
            assertFalse(ReferenceBankContract.shardUrl(path).contains("&m="))
        }
    }
}
