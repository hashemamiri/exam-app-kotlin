package ir.exam.app

import ir.exam.app.domain.bank.ReferenceBankContract
import ir.exam.app.domain.bank.ReferenceBankRow
import org.junit.Assert.*
import org.junit.Test

/** V404 — بانک مشترک اقتصاد: دقیقاً دو رشتهٔ انسانی/علوم و معارف اسلامی. */
class V404_EghtesadSharedTrackTest {
    private val tracks = listOf("انسانی", "علوم و معارف اسلامی")
    private val econBank = "economics-g10-1e4ac59b1902851b"
    private fun row() = ReferenceBankRow(
        id = 90000004L, grade = 10, track = "", subject = "اقتصاد",
        sharedBank = econBank, eligibleTracks = tracks
    )

    @Test fun econCacheRevisionOnGrade10BankFiles() {
        for (path in listOf("catalog/g10.json", "catalog/g10-s1.json", "catalog/g10-s13.json",
            "questions/g10.json", "questions/g10.idx.json", "questions/g10.p2227.json")) {
            assertTrue(path, ReferenceBankContract.shardUrl(path).contains("&e=economics-g10-1e4ac59b1902851b-v1"))
            assertTrue(path, ReferenceBankContract.shardUrl(path).contains("&h=humanities-2d54f212b684d5c3-v1"))
            assertTrue(path, ReferenceBankContract.shardUrl(path).contains("&n=writing-g10-0ea587836fba1934-v1"))
        }
        for (path in listOf("catalog/g1.json", "catalog/g11.json", "questions/g9.json",
            "questions/g100.json", "images/g10.webp")) {
            assertEquals(path + "?v=" + ReferenceBankContract.SHARD_VERSION, ReferenceBankContract.shardUrl(path))
        }
    }

    @Test fun exactTwoTracksAndAliases() {
        val r = row()
        for (track in tracks + listOf("", "معارف", "علوم و معارف", "علوم انسانی", "ادبیات و علوم انسانی")) {
            assertTrue(track, ReferenceBankContract.rowMatchesTrack(r, track))
        }
        assertEquals(2, ReferenceBankContract.rowTracks(r).distinct().size)
        for (track in listOf("ریاضی فیزیک", "علوم تجربی", "تجربی", "هنرستان", "عمومی", "ساختگی")) {
            assertFalse(track, ReferenceBankContract.rowMatchesTrack(r, track))
        }
    }

    @Test fun malformedMetadataNeverBroadens() {
        val r = row()
        val bad = listOf(
            r.copy(subject = "فارسی (1)"), r.copy(subject = "جامعه شناسی (1)"),
            r.copy(sharedBank = ""), r.copy(sharedBank = "other-release"),
            r.copy(eligibleTracks = emptyList()), r.copy(eligibleTracks = tracks.take(1)),
            r.copy(eligibleTracks = listOf("انسانی", "انسانی")),
            r.copy(eligibleTracks = tracks + "علوم تجربی"),
            r.copy(eligibleTracks = listOf("ریاضی فیزیک", "علوم تجربی")),
            r.copy(eligibleTracks = tracks.take(1) + "هنرستان"),
            r.copy(grade = 11)
        )
        for (badRow in bad) for (track in tracks) {
            assertFalse("$badRow / $track", ReferenceBankContract.rowMatchesTrack(badRow, track))
        }
        assertTrue(ReferenceBankContract.rowMatchesTrack(r.copy(track = "ریاضی فیزیک"), "ریاضی فیزیک"))
        assertFalse(ReferenceBankContract.rowMatchesTrack(r.copy(track = "ریاضی فیزیک"), "انسانی"))
        assertTrue(ReferenceBankContract.rowMatchesTrack(r.copy(eligibleTracks = tracks.reversed()), "انسانی"))
    }
}
