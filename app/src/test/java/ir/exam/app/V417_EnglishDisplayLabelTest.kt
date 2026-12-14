package ir.exam.app

import ir.exam.app.domain.bank.ReferenceBankContract
import ir.exam.app.domain.bank.ReferenceBankQuestion
import org.junit.Assert.*
import org.junit.Test

class V417_EnglishDisplayLabelTest {
    @Test fun english2LabelIsOnlyGrade11CanonicalEnglish() {
        for (grade in 0..12) {
            for (subject in listOf("زبان انگلیسی", "فارسی", "انگلیسی 2", "انگلیسی", "زمین‌شناسی", "")) {
                assertEquals(if (grade == 11 && subject == "زبان انگلیسی") "انگلیسی 2" else subject,
                    ReferenceBankContract.subjectDisplayLabel(grade, subject))
            }
        }
    }
    @Test fun canonicalFieldAndOtherGradesAreUnchanged() {
        val q = ReferenceBankQuestion(id = 417000001L, grade = 11, subject = "زبان انگلیسی")
        val original = q.copy()
        assertEquals("انگلیسی 2", ReferenceBankContract.subjectDisplayLabel(q.grade, q.subject))
        assertEquals(original, q)
        assertEquals("زبان انگلیسی", q.subject)
        assertEquals(" زبان انگلیسی ", ReferenceBankContract.subjectDisplayLabel(10, " زبان انگلیسی "))
        assertEquals("انگلیسی 2", ReferenceBankContract.subjectDisplayLabel(11, " زبان انگلیسی "))
    }
}
