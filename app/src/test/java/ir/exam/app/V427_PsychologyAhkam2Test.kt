package ir.exam.app

import ir.exam.app.domain.bank.ReferenceBankContract
import ir.exam.app.domain.bank.ReferenceBankRow
import ir.exam.app.domain.bank.ReferenceBankQuestion
import ir.exam.app.ui.bank.QuestionBankUiState
import ir.exam.app.ui.bank.toBankQuestionOption
import ir.exam.app.ui.builder.QuestionType
import java.io.File
import kotlinx.serialization.decodeFromString
import kotlinx.serialization.json.Json
import org.junit.Assert.*
import org.junit.Test

/** Exact new membership only; historical bank membership is covered by prior regressions. */
class V427_PsychologyAhkam2Test {
    private val psychology = "psychology-shared-g11-e8e69ae013f00a12"
    private val ahkam = "ahkam2-maaref-g11-733bf835f86e36f1"
    private fun payloadFile(path: String): File {
        val file = File(path)
        if (file.isAbsolute) return file
        val root = generateSequence(File(".").absoluteFile) { it.parentFile }
            .firstOrNull { File(it, "settings.gradle.kts").isFile }
            ?: error("Repository root not found for relative payload path: $path")
        return File(root, path)
    }
    private fun payload(): Map<String, ReferenceBankQuestion> {
        val external = System.getProperty("v427.payload")
        val raw = if (external == null) javaClass.getResource("/v427_psychology_ahkam2_payloads.json")!!.readText()
            else payloadFile(external).readText()
        return Json { ignoreUnknownKeys = true }.decodeFromString(raw)
    }
    @Test fun exactNewBankMembership() {
        val rows = listOf(
            ReferenceBankRow(id = 427000001L, grade = 11, subject = "روان‌شناسی", sharedBank = psychology, eligibleTracks = listOf("انسانی", "معارف")),
            ReferenceBankRow(id = 427008485L, grade = 11, subject = "احکام (۲)", sharedBank = ahkam, eligibleTracks = listOf("معارف"))
        )
        for (row in rows) {
            for (track in listOf("انسانی", "معارف", "علوم و معارف اسلامی", "ریاضی فیزیک", "علوم تجربی", "تجربی", "هنرستان", "عمومی", "ناشناخته")) {
                val expected = track in listOf("معارف", "علوم و معارف اسلامی") || row.sharedBank == psychology && track == "انسانی"
                assertEquals("${row.sharedBank} $track", expected, ReferenceBankContract.rowMatchesTrack(row, track))
            }
            val invalid = listOf(row.copy(grade = 10), row.copy(grade = 12), row.copy(sharedBank = "wrong"), row.copy(subject = "اصول عقاید (۲)"), row.copy(eligibleTracks = emptyList()), row.copy(eligibleTracks = row.eligibleTracks + "هنرستان"), row.copy(eligibleTracks = row.eligibleTracks + row.eligibleTracks))
            for (bad in invalid) for (track in listOf("انسانی", "معارف", "علوم و معارف اسلامی")) assertFalse(ReferenceBankContract.rowMatchesTrack(bad, track))
            assertTrue(ReferenceBankContract.rowMatchesTrack(row.copy(track = "هنرستان"), "هنرستان"))
        }
    }
    @Test fun cacheRevisionIsOnlyForG11AndRetainsOldRevisionKeys() {
        for (path in listOf("catalog/g11.json", "catalog/g11-s24.json", "catalog/g11-s25.json", "questions/g11.idx.json", "questions/g11.p4200.json")) {
            val url = ReferenceBankContract.shardUrl(path)
            assertTrue(url.contains("&v427=psychology-ahkam2-g11-v427-v1"))
            assertTrue(url.contains("&v421=humanities-only-g11-v421-v1"))
            assertTrue(url.contains("&v417=english-g11-df200f4ec1dfc45d-v1"))
        }
        for (path in listOf("catalog/g10.json", "questions/g12.idx.json", "questions/g110.json", "images/g11.png")) assertFalse(ReferenceBankContract.shardUrl(path).contains("&v427="))
    }
    @Test fun bothSubjectsAreReadyInColdFiltersWithoutQuestionRows() {
        for (track in listOf("انسانی", "معارف", "علوم و معارف اسلامی", "ریاضی فیزیک", "علوم تجربی", "هنرستان")) {
            val state = QuestionBankUiState(referenceGrade = 11, referenceTrack = track)
            assertTrue(state.referenceRows.isEmpty())
            assertTrue(state.referenceFiltered.isEmpty())
            assertEquals(track in listOf("انسانی", "معارف", "علوم و معارف اسلامی"), "روان‌شناسی" in state.referenceSubjectOptions)
            assertEquals(track in listOf("معارف", "علوم و معارف اسلامی"), "احکام (۲)" in state.referenceSubjectOptions)
            assertFalse("اصول عقاید (۲)" in state.referenceSubjectOptions)
        }
        assertTrue(QuestionBankUiState(referenceGrade = 11, referenceTrack = "انسانی", referenceSubject = "روان‌شناسی").referenceChapterOptions.isNotEmpty())
        assertTrue(QuestionBankUiState(referenceGrade = 11, referenceTrack = "معارف", referenceSubject = "احکام (۲)").referenceChapterOptions.isNotEmpty())
    }
    @Test fun realPayloadsPreserveMapperKeysChoicesFormulasAndImageRoles() {
        val rows = payload()
        var mc = 0; var manual = 0; var two = 0
        for (p in rows.values) {
            val draft = p.toBankQuestionOption(true).question
            val noAnswer = p.toBankQuestionOption(false).question
            assertEquals(p.correctIndex, draft.correctIndex)
            assertEquals(p.options.size, draft.options.size)
            assertEquals(p.questionImageUrls, draft.images.map { it.uri })
            assertEquals(p.answerImageUrls, draft.answerImages)
            assertTrue(noAnswer.answerImages.isEmpty()); assertEquals("", noAnswer.answerExplanation)
            assertFalse(draft.text.contains("\\(")); assertFalse(draft.text.contains("\\["))
            assertFalse(draft.answerExplanation.contains("\\(")); assertFalse(draft.answerExplanation.contains("\\["))
            if (p.type == "multiple") {
                mc++; assertEquals(QuestionType.MULTIPLE_CHOICE, draft.type)
                assertTrue(draft.options.size in listOf(2, 4)); assertTrue(p.correctIndex!! in draft.options.indices)
                assertEquals(p.optionImageList, draft.optionImages)
                if (draft.options.size == 2) { two++; assertEquals(1, draft.correctIndex) }
            } else {
                manual++; assertEquals(QuestionType.ESSAY, draft.type)
                assertNull(draft.correctIndex); assertTrue(draft.options.isEmpty()); assertEquals("", draft.expectedText)
            }
        }
        assertTrue(mc > 0 && manual > 0); assertEquals(1, two)
        if (System.getProperty("v427.payload") != null) { assertEquals(8729, rows.size); assertEquals(7319, mc); assertEquals(1410, manual) }
    }
    @Test fun exactUnansweredTfRowsKeepTheirLabelButNeverInventAnAnswer() {
        var count = 0
        for (p in payload().values) if (p.typeFa == "صحیح / غلط") {
            count++
            assertEquals("essay", p.type); assertEquals("", p.answerText); assertEquals("", p.answerHtml)
            assertTrue(p.displayText.startsWith("پاسخ در منبع ثبت نشده؛ نیازمند بررسی دستی"))
            assertNull(p.correctIndex)
            val draft = p.toBankQuestionOption(true).question
            assertEquals(QuestionType.ESSAY, draft.type); assertEquals("", draft.expectedText); assertNull(draft.correctIndex)
        }
        assertTrue(count > 0)
        if (System.getProperty("v427.payload") != null) assertEquals(412, count)
    }
}
