package ir.exam.app

import ir.exam.app.domain.bank.ReferenceBankContract
import ir.exam.app.domain.bank.ReferenceBankFilterFacets
import ir.exam.app.ui.bank.QuestionBankUiState
import java.io.File
import org.junit.Assert.*
import org.junit.Test

/** Cold/offline filter data are metadata only, never question rows or selectable drafts. */
class V424_BankEntryFilterTest {
    private fun root(): File {
        var dir = File(System.getProperty("user.dir") ?: ".").absoluteFile
        while (!File(dir, "settings.gradle.kts").isFile) dir = dir.parentFile ?: error("repository root not found")
        return dir
    }
    private fun source(path: String) = File(root(), path).readText()

    @Test fun coldFiltersDoNotNeedQuestionRows() {
        for (grade in 1..11) {
            val s = QuestionBankUiState(referenceGrade = grade)
            assertTrue("grade $grade subjects are ready", s.referenceSubjectOptions.isNotEmpty())
            assertTrue(s.referenceRows.isEmpty())
            assertTrue(s.referenceFiltered.isEmpty())
            for (subject in s.referenceSubjectOptions) {
                val f = s.copy(referenceSubject = subject)
                val expected = ReferenceBankFilterFacets.rows.filter { it.grade == grade && it.subject == subject }.map { it.chapter }.filter { it.isNotBlank() }.toSet()
                assertEquals(expected, f.referenceChapterOptions.toSet())
            }
        }
        assertTrue(QuestionBankUiState(referenceGrade = 12).referenceSubjectOptions.isEmpty())
        assertTrue(QuestionBankUiState().referenceSubjectOptions.isEmpty())
        assertTrue(QuestionBankUiState(referenceGrade = 11).referenceChapterOptions.isEmpty())
    }
    @Test fun coldHumanitiesOnlyAndSharedBanksKeepTheirExactScope() {
        val s = QuestionBankUiState(referenceGrade = 11)
        val only = listOf("تاریخ (۲)", "جامعه‌شناسی (۲)", "جغرافیا (۲)")
        for (track in listOf("انسانی", "علوم و معارف اسلامی", "معارف", "ریاضی فیزیک", "علوم تجربی")) {
            val f = s.copy(referenceTrack = track)
            only.forEach { assertEquals("$it $track", track == "انسانی", it in f.referenceSubjectOptions) }
            assertTrue("فارسی (۲)" in f.referenceSubjectOptions)
            assertTrue("نگارش (۲)" in f.referenceSubjectOptions)
            assertTrue("زبان انگلیسی" in f.referenceSubjectOptions)
            assertEquals("انگلیسی (۲)", ReferenceBankContract.subjectDisplayLabel(11, "زبان انگلیسی"))
            assertEquals(track in listOf("انسانی", "ریاضی فیزیک", "علوم تجربی"), "عربی، زبان قرآن (۲)" in f.referenceSubjectOptions)
            assertEquals(track in listOf("انسانی", "علوم و معارف اسلامی", "معارف"), "فلسفه" in f.referenceSubjectOptions)
        }
        assertTrue(s.copy(referenceTrack = "هنرستان").referenceSubjectOptions.isEmpty())
    }
    @Test fun metadataContainsNoQuestionPayload() {
        assertEquals("39e89983cd2ae5e1bc3d8a8ed99a986d11894913a14479dc3100b5355820efac", ReferenceBankFilterFacets.SOURCE_SHA256)
        assertTrue(ReferenceBankFilterFacets.rows.isNotEmpty())
        ReferenceBankFilterFacets.rows.forEach { r ->
            assertEquals(0L, r.id)
            assertTrue(r.text.isEmpty())
            assertTrue(r.imageUrls.isEmpty())
            assertFalse(r.hasImage)
        }
        assertTrue("درسنامه / نکته آموزشی" in QuestionBankUiState().referenceTypeOptions)
    }
    @Test fun openingAndChangingGradeNeverFetchesCatalog() {
        val vm = source("app/src/main/java/ir/exam/app/ui/bank/QuestionBankViewModel.kt")
        val open = vm.substringAfter("fun openReferenceBank(open: Boolean)").substringBefore("private fun invalidateReferenceWarm")
        val grade = vm.substringAfter("fun setReferenceGrade(grade: Int)").substringBefore("fun setReferenceTrack")
        assertFalse("loadReferenceCatalog()" in open)
        assertFalse("loadReferenceCatalog()" in grade)
        val apply = vm.substringAfter("fun applyReferenceFilter()").substringBefore("private suspend fun loadReferencePageDetails")
        assertTrue("loadReferenceCatalog()" in apply)
        assertTrue("loadReferenceQuestionDetails()" in apply)
        val host = source("app/src/main/java/ir/exam/app/ui/bank/ReferenceBankDialog.kt")
        assertTrue("loadPersonalOnInit = false" in host)
        assertTrue("closeReferenceSession()" in host)
    }
    @Test fun builderHasThreeSourcesAndSchoolIsReadOnly() {
        val picker = source("app/src/main/java/ir/exam/app/ui/builder/BuilderBankSourceDialog.kt")
        listOf("بانک مرجع", "بانک مدرسه", "بانک شخصی").forEach { assertTrue(it in picker) }
        assertTrue("repository.schoolBank()" in picker)
        assertFalse("copyFromSchoolBank" in picker)
        val builder = source("app/src/main/java/ir/exam/app/ui/builder/ExamBuilderScreen.kt")
        assertTrue("BuilderBankSourceDialog(" in builder)
        assertTrue("BuilderSchoolBankDialog(" in builder)
        assertTrue("BuilderQuestionBankDialog(" in builder)
        val web = source("site/src/builder.js")
        val chooser = web.substringAfter("function openBank()").substringBefore("async function openSchoolBank")
        assertFalse("rpcObj" in chooser)
        assertTrue("['🏫 بانک مدرسه', openSchoolBank]" in chooser)
        assertTrue("['👤 بانک شخصی', openPersonalBank]" in chooser)
        assertTrue("native_school_bank_v1" in web)
    }
}
