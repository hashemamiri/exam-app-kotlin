package ir.exam.app

import ir.exam.app.domain.bank.ReferenceBankContract
import ir.exam.app.domain.bank.ReferenceBankRow
import org.junit.Assert.*
import org.junit.Test

class V407_G11CalculusTest {
    private val calculus = ReferenceBankRow(
        id = 407000001L, grade = 11, track = "ریاضی فیزیک", subject = "حسابان (۱)",
        sharedBank = "calculus-g11-9db169923c1bc3ab", eligibleTracks = listOf("ریاضی فیزیک")
    )
    @Test fun explicitMathTrackOnly() {
        assertEquals(listOf("ریاضی فیزیک"), ReferenceBankContract.rowTracks(calculus))
        assertTrue(ReferenceBankContract.rowMatchesTrack(calculus, "ریاضی فیزیک"))
        assertTrue(ReferenceBankContract.rowMatchesTrack(calculus, ""))
        for (track in listOf("علوم تجربی", "انسانی", "علوم و معارف اسلامی", "معارف", "هنرستان")) {
            assertFalse(track, ReferenceBankContract.rowMatchesTrack(calculus, track))
        }
    }
    @Test fun existingEconomicsStaysIslamicStudiesOnly() {
        val economics = ReferenceBankRow(
            id = 90000004L, grade = 11, track = "علوم و معارف اسلامی", subject = "اقتصاد",
            sharedBank = "economics-g10-1e4ac59b1902851b", eligibleTracks = listOf("علوم و معارف اسلامی")
        )
        assertTrue(ReferenceBankContract.rowMatchesTrack(economics, "معارف"))
        assertFalse(ReferenceBankContract.rowMatchesTrack(economics, "ریاضی فیزیک"))
    }
    @Test fun g11OnlyCacheRevisionKeepsEconomicsPin() {
        for (path in listOf("catalog/g11.json", "catalog/g11-s1.json", "catalog/g11-s2.json", "questions/g11.json", "questions/g11.idx.json", "questions/g11.p111.json", "questions/g11.p592.json")) {
            val key = ReferenceBankContract.shardUrl(path)
            assertTrue(path, key.contains("&s=calculus-g11-9db169923c1bc3ab-v1"))
            assertTrue(path, key.contains("&e=economics-g10-1e4ac59b1902851b-v2"))
            assertFalse(path, key.contains("&a="))
        }
        for (path in listOf("catalog/g10.json", "questions/g10.idx.json", "catalog/g9.json", "questions/g110.json", "images/g11.png")) {
            assertFalse(path, ReferenceBankContract.shardUrl(path).contains("&s="))
        }
    }
}
