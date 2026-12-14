package ir.exam.app

import ir.exam.app.domain.bank.ReferenceBankContract
import ir.exam.app.domain.bank.ReferenceBankRow
import org.junit.Assert.*
import org.junit.Test

class V414_G11ChemistryScienceTest {
    private val geometry = ReferenceBankRow(
        id = 414000001L, grade = 11, track = "علوم تجربی", subject = "شیمی (۲)",
        sharedBank = "chemistry-science-g11-d26bc2ea1fc73ebb", eligibleTracks = listOf("علوم تجربی")
    )
    @Test fun explicitMathTrackOnly() {
        assertEquals(listOf("علوم تجربی"), ReferenceBankContract.rowTracks(geometry))
        assertTrue(ReferenceBankContract.rowMatchesTrack(geometry, "علوم تجربی"))
        assertTrue(ReferenceBankContract.rowMatchesTrack(geometry, ""))
        for (track in listOf("ریاضی فیزیک", "انسانی", "علوم و معارف اسلامی", "معارف", "هنرستان")) {
            assertFalse(track, ReferenceBankContract.rowMatchesTrack(geometry, track))
        }
    }
    @Test fun existingEconomicsStaysIslamicStudiesOnly() {
        val economics = ReferenceBankRow(
            id = 90000004L, grade = 11, track = "علوم و معارف اسلامی", subject = "اقتصاد",
            sharedBank = "economics-g10-1e4ac59b1902851b", eligibleTracks = listOf("علوم و معارف اسلامی")
        )
        assertTrue(ReferenceBankContract.rowMatchesTrack(economics, "معارف"))
        assertFalse(ReferenceBankContract.rowMatchesTrack(economics, "علوم تجربی"))
    }
    @Test fun g11OnlyCacheRevisionKeepsEconomicsPin() {
        for (path in listOf("catalog/g11.json", "catalog/g11-s1.json", "catalog/g11-s3.json", "questions/g11.json", "questions/g11.idx.json", "questions/g11.p1090.json", "questions/g11.p1254.json")) {
            val key = ReferenceBankContract.shardUrl(path)
            assertTrue(path, key.contains("&z=statistics-g11-602a47045cd439b0-v1"))
            assertTrue(path, key.contains("&p=physics-g11-8a603abd1dc64308-v1"))
            assertTrue(path, key.contains("&u=math-science-g11-578deb98d4cfef4b-v1"))
            assertTrue(path, key.contains("&k=chemistry-science-g11-d26bc2ea1fc73ebb-v1"))
            assertTrue(path, key.contains("&y=biology-science-g11-e95aeee5ca1c6e1d-v1"))
            assertTrue(path, key.contains("&b=physics-science-g11-e353d351b2c51fcb-v1"))
            assertTrue(path, key.contains("&j=geometry-g11-75b086057db46e22-v1"))
            assertTrue(path, key.contains("&s=calculus-g11-9db169923c1bc3ab-v1"))
            assertTrue(path, key.contains("&e=economics-g10-1e4ac59b1902851b-v2"))
            assertFalse(path, key.contains("&a="))
        }
        for (path in listOf("catalog/g10.json", "questions/g10.idx.json", "catalog/g9.json", "questions/g110.json", "images/g11.png")) {
            assertFalse(path, ReferenceBankContract.shardUrl(path).contains("&k=chemistry-science-g11-d26bc2ea1fc73ebb-v1"))
        }
    }
}
