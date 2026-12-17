package ir.exam.app

import ir.exam.app.domain.bank.ReferenceBankContract
import ir.exam.app.domain.bank.ReferenceBankRow
import ir.exam.app.domain.bank.ReferenceBankQuestion
import ir.exam.app.ui.bank.toBankQuestionOption
import ir.exam.app.ui.builder.QuestionType
import java.io.File
import kotlinx.serialization.decodeFromString
import kotlinx.serialization.json.Json
import org.junit.Assert.*
import org.junit.Test

class V418_FarsiWritingTest {
    private fun payloadFile(path: String): File {
        val file = File(path)
        if (file.isAbsolute) return file
        val root = generateSequence(File(".").absoluteFile) { it.parentFile }
            .firstOrNull { File(it, "settings.gradle.kts").isFile }
            ?: error("Repository root not found for relative payload path: $path")
        return File(root, path)
    }

    private val tracks = listOf("ریاضی فیزیک", "علوم تجربی", "انسانی", "علوم و معارف اسلامی")
    private val banks = mapOf("فارسی (۲)" to "farsi2-g11-f8e259956363d28e", "نگارش (۲)" to "negarsh2-g11-8568ae88799a282f")
    @Test fun exactFourTrackBanksWithoutLegacyWidening() {
        for ((subject, bank) in banks) {
            val row = ReferenceBankRow(id=418000001L,grade=11,track="",subject=subject,sharedBank=bank,eligibleTracks=tracks)
            assertEquals(tracks, ReferenceBankContract.rowTracks(row))
            for (t in tracks + listOf("", "تجربی", "معارف", "علوم انسانی")) assertTrue(ReferenceBankContract.rowMatchesTrack(row,t))
            for (t in listOf("هنرستان", "عمومی", "ناشناخته")) assertFalse(ReferenceBankContract.rowMatchesTrack(row,t))
            val invalid = listOf(row.copy(grade=10),row.copy(grade=12),row.copy(subject="فارسی"),row.copy(sharedBank="wrong"),row.copy(eligibleTracks=tracks.drop(1)),row.copy(eligibleTracks=tracks+"هنرستان"),row.copy(eligibleTracks=listOf(tracks[0],tracks[0],tracks[1],tracks[2])))
            for (r in invalid) for (t in tracks) assertFalse(ReferenceBankContract.rowMatchesTrack(r,t))
            for (t in tracks) assertEquals(t=="علوم تجربی",ReferenceBankContract.rowMatchesTrack(row.copy(track="علوم تجربی"),t))
        }
    }
    @Test fun cacheChangesOnlyG11AndKeepsEnglishLabel() {
        for (p in listOf("catalog/g11.json","catalog/g11-s13.json","catalog/g11-s14.json","questions/g11.idx.json","questions/g11.p2894.json")) {
            val url=ReferenceBankContract.shardUrl(p)
            assertTrue(url.contains("&v418=farsi-negarsh-g11-v418-v1"))
            assertTrue(url.contains("&v417=english-g11-df200f4ec1dfc45d-v1"))
        }
        for (p in listOf("catalog/g10.json","questions/g9.idx.json","questions/g110.json","images/g11.png")) assertFalse(ReferenceBankContract.shardUrl(p).contains("&v418="))
        assertEquals("انگلیسی (۲)",ReferenceBankContract.subjectDisplayLabel(11,"زبان انگلیسی"))
    }
    @Test fun realPayloadMapperPreservesKeysOptionsImageRolesAndManualBehavior() {
        val external=System.getProperty("v418.payload")
        val raw=if(external!=null) payloadFile(external).readText() else javaClass.getResource("/v418_farsi_writing_payloads.json")!!.readText()
        val rows=Json { ignoreUnknownKeys=true }.decodeFromString<Map<String,ReferenceBankQuestion>>(raw)
        var mc=0;var manual=0;var notes=0;var warnings=0
        for (p in rows.values) {
            val d=p.toBankQuestionOption(true).question;val no=p.toBankQuestionOption(false).question
            assertEquals(p.correctIndex,d.correctIndex);assertEquals(p.options.size,d.options.size)
            assertEquals(p.questionImageUrls,d.images.map { it.uri });assertEquals(p.answerImageUrls,d.answerImages)
            assertTrue(no.answerImages.isEmpty());assertEquals("",no.answerExplanation)
            assertFalse(d.text.contains("\\("));assertFalse(d.text.contains("\\["))
            if(p.type=="multiple") {mc++;assertEquals(QuestionType.MULTIPLE_CHOICE,d.type);assertEquals(4,d.options.size);assertTrue(p.correctIndex!! in 0..3);assertEquals(p.optionImageList,d.optionImages)}
            else {manual++;assertEquals(QuestionType.ESSAY,d.type);assertNull(d.correctIndex);assertTrue(d.options.isEmpty());assertEquals("",d.expectedText)}
            if(p.typeFa=="درسنامه / نکته آموزشی") {notes++;assertEquals("",d.answerExplanation);assertNull(d.correctIndex)}
            if(p.id in listOf(418005070L,418005071L)) {warnings++;assertEquals(QuestionType.ESSAY,d.type);assertTrue(d.text.contains("نمره‌دهی خودکار غیرفعال است"));assertTrue(d.text.contains("گزینهٔ 1:"));assertTrue(d.text.contains("گزینهٔ 2:"));assertFalse(d.text.contains("گزینهٔ 3:"));assertNull(d.correctIndex)}
        }
        assertTrue(mc>0 && manual>0 && notes>0)
        // Warnings are also checked against their exact original IDs in independent source QA.
        assertEquals(2,warnings)
        if(external!=null) {assertEquals(6844,rows.size);assertEquals(4105,mc);assertEquals(2739,manual);assertEquals(294,notes)}
    }
}
