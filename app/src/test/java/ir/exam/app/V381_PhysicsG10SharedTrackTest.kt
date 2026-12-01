package ir.exam.app

import ir.exam.app.domain.bank.ReferenceBankContract
import ir.exam.app.domain.bank.ReferenceBankRow
import org.junit.Assert.*
import org.junit.Test

class V381_PhysicsG10SharedTrackTest {
    private val shared = ReferenceBankRow(
        id = 2454367L, grade = 10, subject = "فیزیک (1)",
        sharedBank = "physics-g10-28c2bddb7c62d676",
        eligibleTracks = listOf("ریاضی فیزیک", "علوم تجربی")
    )
    @Test fun bothTracksAndAllWithoutDuplicatingRows() {
        val rows = listOf(shared)
        for (track in listOf("", "ریاضی فیزیک", "علوم تجربی")) {
            val filtered = rows.filter { ReferenceBankContract.rowMatchesTrack(it, track) }
            assertEquals(1, filtered.size)
            assertEquals(1, filtered.map { it.id }.distinct().size)
        }
        assertFalse(ReferenceBankContract.rowMatchesTrack(shared, "انسانی"))
    }
    @Test fun markerDoesNotGeneralizeToOtherRows() {
        for (r in listOf(
            shared.copy(grade = 11), shared.copy(subject = "هندسه (1)"),
            shared.copy(sharedBank = ""), shared.copy(eligibleTracks = emptyList()),
            shared.copy(eligibleTracks = listOf("علوم تجربی", "علوم تجربی")),
            shared.copy(track = "انسانی")
        )) {
            assertFalse(ReferenceBankContract.rowMatchesTrack(r, "ریاضی فیزیک"))
            assertFalse(ReferenceBankContract.rowMatchesTrack(r, "علوم تجربی"))
        }
    }
    @Test fun legacyAliasesAndBlankTrackBehaviourUnchanged() {
        val old = ReferenceBankRow(1L, grade = 10, track = "علوم و معارف اسلامی")
        assertTrue(ReferenceBankContract.rowMatchesTrack(old, "معارف"))
        assertFalse(ReferenceBankContract.rowMatchesTrack(old, "علوم تجربی"))
        assertTrue(ReferenceBankContract.rowMatchesTrack(old, ""))
        val neutral = ReferenceBankRow(2L, grade = 10)
        assertFalse(ReferenceBankContract.rowMatchesTrack(neutral, "علوم تجربی"))
    }
}
