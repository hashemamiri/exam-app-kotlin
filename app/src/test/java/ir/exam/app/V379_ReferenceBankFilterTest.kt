package ir.exam.app

import ir.exam.app.domain.bank.ReferenceBankRow
import ir.exam.app.ui.bank.QuestionBankUiState
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class V379_ReferenceBankFilterTest {
    @Test
    fun `first grade lists only lessons actually in its rows`() {
        val state = QuestionBankUiState(referenceGrade = 1, referenceRows = listOf(
            ReferenceBankRow(id = 1, grade = 1, subject = "ریاضی"),
            ReferenceBankRow(id = 2, grade = 1, subject = "فارسی"),
            ReferenceBankRow(id = 3, grade = 1, subject = "علوم تجربی"),
            ReferenceBankRow(id = 5, grade = 2, subject = "قرآن")
        ))
        assertEquals(setOf("ریاضی", "فارسی", "علوم تجربی"), state.referenceSubjectOptions.toSet())
    }

    @Test
    fun `cold first grade uses audited filter labels without inventing question rows`() {
        val state = QuestionBankUiState(referenceGrade = 1)
        assertEquals(setOf("ریاضی", "فارسی", "علوم تجربی"), state.referenceSubjectOptions.toSet())
        assertTrue(state.referenceRows.isEmpty())
        assertTrue(state.referenceFiltered.isEmpty())
        assertTrue(state.referencePicked.isEmpty())
        assertEquals(0, state.referencePickedCount)
    }

    @Test
    fun `grade twelve offers published lesson labels without inventing question rows`() {
        val state = QuestionBankUiState(referenceGrade = 12)
        assertEquals(setOf(
            "فارسی (۳)", "انگلیسی (۳)", "سلامت و بهداشت", "دین و زندگی (۳)", "عربی، زبان قرآن (۳)",
            "هویت اجتماعی", "ریاضی (۳)", "زیست‌شناسی (۳)", "فیزیک (۳)", "فلسفه (۲)", "ریاضی و آمار (۳)",
            "علوم و فنون ادبی (۳)", "تاریخ (۳)", "جامعه‌شناسی (۳)", "جغرافیا (۳)"
        ), state.referenceSubjectOptions.toSet())
        assertTrue(state.referenceRows.isEmpty())
        assertTrue(state.referenceFiltered.isEmpty())
    }
}
