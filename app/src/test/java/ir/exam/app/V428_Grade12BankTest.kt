package ir.exam.app

import ir.exam.app.domain.bank.ReferenceBankContract
import ir.exam.app.domain.bank.ReferenceBankQuestion
import ir.exam.app.domain.bank.ReferenceBankRow
import ir.exam.app.ui.bank.QuestionBankUiState
import ir.exam.app.ui.bank.toBankQuestionOption
import ir.exam.app.ui.builder.QuestionType
import kotlinx.serialization.decodeFromString
import kotlinx.serialization.json.Json
import org.junit.Assert.*
import org.junit.Test

/** پایهٔ دوازدهم: عضویت دقیق بانک‌های مشترک، کلید کش، فیلتر سرد و نمونهٔ واقعی خروجی مبدل. */
class V428_Grade12BankTest {
    private val math = "ریاضی فیزیک"
    private val science = "علوم تجربی"
    private val human = "انسانی"
    private val maaref = "علوم و معارف اسلامی"

    private val shared = listOf(
        Triple("farsi3-g12-5be1fc240ec99d99", "فارسی (۳)", listOf(math, science, human, maaref)),
        Triple("english3-g12-0f8218bce31c7b6f", "انگلیسی (۳)", listOf(math, science, human, maaref)),
        Triple("health-g12-b8c292674c44a981", "سلامت و بهداشت", listOf(math, science, human, maaref)),
        Triple("dini3-g12-788bdf95d11a680c", "دین و زندگی (۳)", listOf(math, science)),
        Triple("arabic3-g12-bb5b087c9fdd0f6d", "عربی، زبان قرآن (۳)", listOf(math, science)),
        Triple("identity-g12-1b501778dfbd5059", "هویت اجتماعی", listOf(math, science)),
        Triple("philosophy2-g12-024c9962c67fbfa7", "فلسفه (۲)", listOf(human, maaref)),
        Triple("mathstats3-g12-21ad13ddc958c8ce", "ریاضی و آمار (۳)", listOf(human, maaref)),
        Triple("literary3-g12-0f39af01bbde013d", "علوم و فنون ادبی (۳)", listOf(human, maaref))
    )

    private val wanted = listOf(math, science, "تجربی", human, "معارف", maaref, "هنرستان", "عمومی", "ناشناخته")

    @Test fun exactSharedBankMembership() {
        shared.forEachIndexed { index, (bank, subject, tracks) ->
            val row = ReferenceBankRow(id = 428000001L + index, grade = 12, subject = subject, sharedBank = bank, eligibleTracks = tracks)
            for (track in wanted) {
                val expected = ReferenceBankContract.trackKey(track) in tracks
                assertEquals("$bank $track", expected, ReferenceBankContract.rowMatchesTrack(row, track))
            }
            val invalid = listOf(
                row.copy(grade = 10), row.copy(grade = 11), row.copy(sharedBank = "wrong"), row.copy(subject = "نمونه"),
                row.copy(eligibleTracks = emptyList()), row.copy(eligibleTracks = tracks.dropLast(1)),
                row.copy(eligibleTracks = tracks + "هنرستان"), row.copy(eligibleTracks = tracks + tracks)
            )
            for (bad in invalid) for (track in listOf(math, science, human, maaref)) {
                assertFalse("$bank $track", ReferenceBankContract.rowMatchesTrack(bad, track))
            }
            assertTrue(ReferenceBankContract.rowMatchesTrack(row.copy(track = "هنرستان"), "هنرستان"))
        }
    }

    @Test fun cacheRevisionIsOnlyForGradeTwelve() {
        for (path in listOf("catalog/g12-s1.json", "catalog/g12-s17.json", "questions/g12.idx.json", "questions/g12.p1859.json")) {
            assertTrue(path, ReferenceBankContract.shardUrl(path).endsWith("&v428=grade12-v428-v1"))
        }
        for (path in listOf("catalog/g10-s1.json", "catalog/g11-s25.json", "questions/g11.idx.json", "questions/g120.json", "images/g12.png")) {
            assertFalse(path, ReferenceBankContract.shardUrl(path).contains("&v428="))
        }
    }

    @Test fun coldFiltersOfferEveryGradeTwelveLessonWithoutQuestionRows() {
        val common = setOf("فارسی (۳)", "انگلیسی (۳)", "سلامت و بهداشت")
        val scienceCommon = common + setOf("دین و زندگی (۳)", "عربی، زبان قرآن (۳)", "هویت اجتماعی")
        val humanCommon = common + setOf("فلسفه (۲)", "ریاضی و آمار (۳)", "علوم و فنون ادبی (۳)")
        val expected = mapOf(
            math to scienceCommon,
            science to scienceCommon + setOf("ریاضی (۳)", "زیست‌شناسی (۳)", "فیزیک (۳)"),
            human to humanCommon + setOf("دین و زندگی (۳)", "عربی، زبان قرآن (۳)", "تاریخ (۳)", "جامعه‌شناسی (۳)", "جغرافیا (۳)"),
            "معارف" to humanCommon
        )
        for ((track, subjects) in expected) {
            val state = QuestionBankUiState(referenceGrade = 12, referenceTrack = track)
            assertEquals(track, subjects, state.referenceSubjectOptions.toSet())
            for (subject in subjects) {
                assertTrue("$track $subject", state.copy(referenceSubject = subject).referenceChapterOptions.isNotEmpty())
            }
            assertTrue(state.referenceRows.isEmpty())
            assertTrue(state.referenceFiltered.isEmpty())
        }
    }

    private fun payload(): Map<String, ReferenceBankQuestion> =
        Json { ignoreUnknownKeys = true }.decodeFromString(
            javaClass.getResource("/v428_grade12_payloads.json")!!.readText()
        )

    @Test fun realPayloadsKeepKeysChoicesImagesAndReviewMarks() {
        val banks = shared.map { it.first }.toSet()
        var multiple = 0
        var manual = 0
        var review = 0
        for (p in payload().values) {
            val label = p.id.toString()
            assertEquals(label, 12, p.grade)
            if (p.track.isBlank()) assertTrue(label, p.sharedBank in banks)
            val draft = p.toBankQuestionOption(true).question
            val noAnswer = p.toBankQuestionOption(false).question
            assertEquals(label, p.correctIndex, draft.correctIndex)
            assertEquals(label, p.questionImageUrls, draft.images.map { it.uri })
            assertEquals(label, p.answerImageUrls.take(12), draft.answerImages)
            assertTrue(noAnswer.answerImages.isEmpty()); assertEquals("", noAnswer.answerExplanation)
            assertFalse(label, draft.images.any { "-a-" in it.uri })
            for (text in listOf(draft.text, draft.answerExplanation) + draft.options) {
                assertFalse(label, text.contains("\\(")); assertFalse(label, text.contains("\\["))
            }
            if (p.type == "multiple") {
                multiple++
                val key = p.correctIndex!!
                assertEquals(label, QuestionType.MULTIPLE_CHOICE, draft.type)
                assertTrue(label, key in draft.options.indices)
                assertEquals(label, p.optionImageList, draft.optionImages)
                assertTrue(label, draft.options[key].isNotBlank() || !draft.optionImages[key].isNullOrBlank())
            } else {
                manual++
                assertEquals(label, "essay", p.type)
                assertEquals(label, QuestionType.ESSAY, draft.type)
                assertNull(draft.correctIndex); assertTrue(draft.options.isEmpty()); assertEquals("", draft.expectedText)
            }
            if (p.typeFa == "نیازمند بازبینی منبع") {
                review++
                assertEquals(label, "essay", p.type)
                assertTrue(label, p.displayText.startsWith("صورت سؤال") || p.displayText.startsWith("گزینه") || p.displayText.startsWith("تصویر"))
            }
        }
        assertTrue(multiple > 0 && manual > 0 && review > 0)
    }

    /** منبع ارقام و واژه‌های لاتینِ میان متن فارسی را وارونه می‌نویسد («۰‏۱‏» برای ۱۰). */
    @Test fun numbersAndLatinWordsReadInLogicalOrder() {
        val all = payload()
        fun text(id: Long): String {
            val q = all.getValue(id.toString()).toBankQuestionOption(true).question
            return (listOf(q.text, q.answerExplanation) + q.options).joinToString(" ")
        }
        assertTrue(text(428097016L).contains("10 دقیقه"))
        assertTrue(text(428006165L).contains("Electricity"))
        assertTrue(text(428006165L).contains("topic sentence"))
        assertTrue(text(428025982L).contains("سال 1430"))
        val reversedDigits = Regex("[0-9]\u200f[0-9]\u200f")
        for (id in all.keys) assertFalse(id, reversedDigits.containsMatchIn(text(id.toLong())))
    }
}
