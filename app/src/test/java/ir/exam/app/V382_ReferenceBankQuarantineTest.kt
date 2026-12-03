package ir.exam.app

import ir.exam.app.domain.bank.ReferenceBankSelectionPolicy as Policy
import ir.exam.app.domain.bank.ReferenceBankRow
import ir.exam.app.ui.bank.QuestionBankUiState
import java.io.File
import org.junit.Assert.*
import org.junit.Test

class V382_ReferenceBankQuarantineTest {
    private val blocked = ReferenceBankRow(2420582L, grade = 10, track = "علوم تجربی", subject = "زیست شناسی (١)", chapter = "quarantine-only-chapter", typeFa = "quarantine-only-type")
    private val allowed = ReferenceBankRow(101L, grade = 10, track = "علوم تجربی", subject = "synthetic-subject", chapter = "synthetic-chapter")

    @Test fun exactGradeAndUnknownGradeAreBlocked() {
        assertFalse(Policy.isSelectable(2420582L, 10))
        assertFalse(Policy.isSelectable(2420582L))
        assertFalse(Policy.isSelectable(2420582L, -1))
        assertFalse(Policy.isSelectable(2420582L, 13))
    }
    @Test fun unrelatedIdsAndGradesAreUnchanged() {
        for (id in listOf(2363860L, 2420581L, 2420583L, 2454367L, 1203312L)) assertTrue(Policy.isSelectable(id, 10))
        for (grade in listOf(1, 9, 11, 12)) assertTrue(Policy.isSelectable(2420582L, grade))
    }
    @Test fun gradeContextCannotBypassBlock() {
        assertFalse(Policy.isSelectable(2420582L, 9, 10))
        assertFalse(Policy.isSelectable(2420582L, 10, 9))
    }
    @Test fun warmLegacyRowsAndStalePicksAreExcluded() {
        val state = QuestionBankUiState(referenceGrade = 10, referenceRows = listOf(blocked, allowed), referencePicked = setOf(blocked.id, allowed.id))
        assertEquals(listOf(allowed.id), state.referenceFiltered.map { it.id })
        assertEquals(1, state.referencePickedCount)
        assertEquals(listOf(allowed.id), state.referencePageRows.map { it.id })
        assertEquals(1, state.referencePages)
    }
    @Test fun searchAndAllGradesRemainProtected() {
        val state = QuestionBankUiState(referenceRows = listOf(blocked, allowed), referenceQuery = "زیست")
        assertTrue(state.referenceFiltered.isEmpty())
        assertEquals(listOf(allowed.id), state.copy(referenceQuery = "").referenceFiltered.map { it.id })
    }
    @Test fun metadataDoesNotLeakQuarantinedRows() {
        val state = QuestionBankUiState(referenceGrade = 10, referenceRows = listOf(blocked, allowed))
        assertFalse(state.referenceSubjectOptions.contains(blocked.subject))
        assertFalse(state.copy(referenceSubject = blocked.subject).referenceChapterOptions.contains(blocked.chapter))
        assertFalse(state.referenceTypeOptions.contains(blocked.typeFa))
    }
    @Test fun subjectAliasesAndMissingMetadataDoNotBypass() {
        for (subject in listOf("زیست شناسی (1)", "زیست شناسی (١)", "")) {
            val state = QuestionBankUiState(referenceRows = listOf(blocked.copy(subject = subject, track = "")))
            assertTrue(state.referenceFiltered.isEmpty())
        }
    }
    @Test fun rawInputIsNotChanged() {
        val rows = listOf(blocked, allowed)
        QuestionBankUiState(referenceRows = rows).referenceFiltered
        assertEquals(2, rows.size)
        assertEquals("زیست شناسی (١)", rows[0].subject)
        assertEquals(2420582L, rows[0].id)
    }
    private fun source(relative: String): String {
        var root = File(System.getProperty("user.dir"))
        if (!File(root, "app/src").isDirectory) root = root.parentFile
        return File(root, relative).readText()
    }
    @Test fun singleAddHasPreReadAndPostReadGuards() {
        val src = source("app/src/main/java/ir/exam/app/ui/bank/QuestionBankViewModel.kt")
        val body = src.substringAfter("fun addReference(row:").substringBefore("fun addReferenceMany(")
        assertTrue(body.indexOf("ReferenceBankSelectionPolicy.isSelectable(row.id") < body.indexOf("referenceQuestion(rowGrade(row), row.id)"))
        assertTrue(body.contains("ReferenceBankSelectionPolicy.isSelectable(q.id, q.grade, rowGrade(row))"))
    }
    @Test fun bulkPayloadHasIndependentGuard() {
        val src = source("app/src/main/java/ir/exam/app/ui/bank/QuestionBankViewModel.kt").substringAfter("fun addReferenceMany(")
        assertTrue(src.contains("ReferenceBankSelectionPolicy.isSelectable(row.id, row.grade, grade)"))
        assertTrue(src.contains("ReferenceBankSelectionPolicy.isSelectable(q.id, q.grade, grade)"))
        assertTrue(src.indexOf("ReferenceBankSelectionPolicy.isSelectable(q.id") < src.indexOf("items += q.toBankQuestionOption"))
    }
}
