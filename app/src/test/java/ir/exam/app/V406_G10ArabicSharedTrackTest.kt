package ir.exam.app

import ir.exam.app.domain.bank.ReferenceBankContract
import ir.exam.app.domain.bank.ReferenceBankRow
import org.junit.Assert.*
import org.junit.Test

/** V406 — عربی، زبان قرآن (۱) پایه دهم: بانک مشترک ریاضی-فیزیک و علوم تجربی با نشان دقیق. */
class V406_G10ArabicSharedTrackTest {
    private val shared = ReferenceBankRow(
        id = 2471476L, grade = 10, subject = "عربی، زبان قرآن (۱)", track = "",
        sharedBank = "arabic-g10-e229a2fe0c5e2fb2",
        eligibleTracks = listOf("ریاضی فیزیک", "علوم تجربی")
    )

    @Test fun bothApprovedTracksAndBlankWithoutDuplicatingRows() {
        val rows = listOf(shared)
        for (track in listOf("", "ریاضی فیزیک", "علوم تجربی")) {
            val filtered = rows.filter { ReferenceBankContract.rowMatchesTrack(it, track) }
            assertEquals(1, filtered.size)
            assertEquals(1, filtered.map { it.id }.distinct().size)
        }
        for (excluded in listOf("انسانی", "علوم و معارف اسلامی", "معارف", "عمومی", "هنرستان")) {
            assertFalse(ReferenceBankContract.rowMatchesTrack(shared, excluded))
        }
        assertTrue(ReferenceBankContract.rowMatchesTrack(shared, "تجربی")) // alias
    }

    @Test fun markerDoesNotGeneralizeToOtherRows() {
        for (r in listOf(
            shared.copy(grade = 11), shared.copy(subject = "هندسه (1)"),
            shared.copy(subject = "فیزیک (1)"), shared.copy(subject = "ریاضی (1)"),
            shared.copy(subject = "عربی"),
            shared.copy(sharedBank = ""), shared.copy(sharedBank = "chem1-g10-ffffffffffffffff"),
            shared.copy(eligibleTracks = emptyList()),
            shared.copy(eligibleTracks = listOf("علوم تجربی", "علوم تجربی")),
            shared.copy(eligibleTracks = listOf("ریاضی فیزیک", "علوم تجربی", "انسانی")),
            shared.copy(track = "انسانی")
        )) {
            assertFalse(ReferenceBankContract.rowMatchesTrack(r, "ریاضی فیزیک"))
            assertFalse(ReferenceBankContract.rowMatchesTrack(r, "علوم تجربی"))
        }
    }

    @Test fun legacyAndOtherSharedBanksUnchanged() {
        val mathOnly = ReferenceBankRow(1L, grade = 10, track = "ریاضی فیزیک", subject = "هندسه (1)")
        assertTrue(ReferenceBankContract.rowMatchesTrack(mathOnly, "ریاضی فیزیک"))
        assertFalse(ReferenceBankContract.rowMatchesTrack(mathOnly, "علوم تجربی"))
        val language = ReferenceBankRow(
            2L, grade = 10, track = "", subject = "فارسی (1)",
            sharedBank = "persian-g10-6aa123f7d2a886de",
            eligibleTracks = listOf("ریاضی فیزیک", "علوم تجربی", "انسانی", "علوم و معارف اسلامی")
        )
        assertTrue(ReferenceBankContract.rowMatchesTrack(language, "علوم تجربی"))
        val neutral = ReferenceBankRow(3L, grade = 10)
        assertFalse(ReferenceBankContract.rowMatchesTrack(neutral, "علوم تجربی"))
    }

    @Test fun cacheRevisionTargetsG10OnlyWithArabicPin() {
        for (path in listOf("catalog/g10.json", "catalog/g10-s4.json", "questions/g10.idx.json", "questions/g10.p668.json", "questions/g10.p1309.json")) {
            val url = ReferenceBankContract.shardUrl(path)
            assertTrue(url.contains("&m=math1-g10-6d8216b2f527b521-v1"))
            assertTrue(url.contains("&h=humanities-2d54f212b684d5c3-v1"))
            assertTrue(url.contains("&a=arabic-g10-e229a2fe0c5e2fb2-v1"))
            assertTrue(url.contains("&r=languages-6aa123f7d2a886de-v1"))
        }
        for (path in listOf("catalog/g1.json", "questions/g11.json", "images/g10.webp")) {
            assertFalse(ReferenceBankContract.shardUrl(path).contains("&m="))
            assertFalse(ReferenceBankContract.shardUrl(path).contains("&a="))
        }
    }
}
