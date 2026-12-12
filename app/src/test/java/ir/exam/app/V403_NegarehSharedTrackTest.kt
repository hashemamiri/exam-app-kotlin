package ir.exam.app

import ir.exam.app.domain.bank.ReferenceBankContract
import ir.exam.app.domain.bank.ReferenceBankRow
import org.junit.Assert.*
import org.junit.Test

/** V403 — بانک مشترک نگارش (١): دقیقاً چهار رشتهٔ تجربی/ریاضی/انسانی/معارف. */
class V403_NegarehSharedTrackTest {
    private val tracks = listOf("ریاضی فیزیک", "علوم تجربی", "انسانی", "علوم و معارف اسلامی")
    private val negarehBank = "writing-g10-0ea587836fba1934"
    private fun row() = ReferenceBankRow(
        id = 90000003L, grade = 10, track = "", subject = "نگارش (١)",
        sharedBank = negarehBank, eligibleTracks = tracks
    )

    @Test fun negarehCacheRevisionOnGrade10BankFiles() {
        for (path in listOf("catalog/g10.json", "catalog/g10-s1.json", "catalog/g10-s2.json",
            "questions/g10.json", "questions/g10.idx.json", "questions/g10.p2225.json")) {
            assertTrue(path, ReferenceBankContract.shardUrl(path).contains("&n=writing-g10-0ea587836fba1934-v1"))
            assertTrue(path, ReferenceBankContract.shardUrl(path).contains("&t=tarih-g10-6d7e302c6a7caec-v1"))
            assertTrue(path, ReferenceBankContract.shardUrl(path).contains("&g=geography-g10-5ef2981d5ec6c254-v1"))
        }
        for (path in listOf("catalog/g1.json", "questions/g9.json",
            "questions/g100.json", "images/g10.webp")) {
            assertEquals(path + "?v=" + ReferenceBankContract.SHARD_VERSION, ReferenceBankContract.shardUrl(path))
        }
        // Grade 11 has its own revisions; the grade-10-only revision must never leak into it.
        for (path in listOf("catalog/g11.json", "catalog/g11-s5.json", "questions/g11.idx.json", "questions/g11.p1254.json")) {
            val key = ReferenceBankContract.shardUrl(path)
            assertTrue(path, key.startsWith(path + "?v=" + ReferenceBankContract.SHARD_VERSION))
            assertFalse(path, key.contains("&n="))
        }
    }

    @Test fun exactFourTracksAndAliases() {
        val r = row()
        for (track in tracks + listOf("", "معارف", "علوم انسانی", "ادبیات و علوم انسانی")) {
            assertTrue(track, ReferenceBankContract.rowMatchesTrack(r, track))
        }
        assertEquals(4, ReferenceBankContract.rowTracks(r).distinct().size)
        for (track in listOf("هنرستان", "عمومی", "ساختگی")) {
            assertFalse(track, ReferenceBankContract.rowMatchesTrack(r, track))
        }
    }

    @Test fun malformedMetadataNeverBroadens() {
        val r = row()
        val bad = listOf(
            r.copy(subject = "زیست شناسی (1)"), r.copy(subject = "فیزیک (1)"),
            r.copy(sharedBank = ""), r.copy(sharedBank = "other-release"),
            r.copy(eligibleTracks = emptyList()), r.copy(eligibleTracks = tracks.take(3)),
            r.copy(eligibleTracks = tracks + tracks.first()),
            r.copy(eligibleTracks = tracks.take(3) + tracks.first()),
            r.copy(eligibleTracks = tracks.take(3) + "هنرستان"),
            r.copy(grade = 11)
        )
        for (badRow in bad) for (track in tracks) {
            assertFalse("$badRow / $track", ReferenceBankContract.rowMatchesTrack(badRow, track))
        }
        assertTrue(ReferenceBankContract.rowMatchesTrack(r.copy(track = "علوم تجربی"), "علوم تجربی"))
        assertFalse(ReferenceBankContract.rowMatchesTrack(r.copy(track = "علوم تجربی"), "انسانی"))
    }
}
