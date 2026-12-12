package ir.exam.app

import ir.exam.app.domain.bank.ReferenceBankContract
import ir.exam.app.domain.bank.ReferenceBankRow
import ir.exam.app.ui.bank.QuestionBankUiState
import org.junit.Assert.*
import org.junit.Test

class V383_G10LanguageSharedTrackTest {
    private val tracks = listOf("ریاضی فیزیک", "علوم تجربی", "انسانی", "علوم و معارف اسلامی")
    private val banks = mapOf("فارسی (1)" to "persian-g10-6aa123f7d2a886de", "انگلیسی (1)" to "english-g10-6aa123f7d2a886de")
    private fun row(subject: String, marker: String) = ReferenceBankRow(
        id = 90000001L, grade = 10, track = "", subject = subject,
        sharedBank = marker, eligibleTracks = tracks
    )
    @Test fun cacheRefreshTargetsOnlyGrade10BankFiles() {
        for (path in listOf("catalog/g10.json", "catalog/g10-s1.json", "catalog/g10-s2.json", "questions/g10.json", "questions/g10.idx.json", "questions/g10.p209.json")) {
            assertTrue(ReferenceBankContract.shardUrl(path).contains("&r=languages-6aa123f7d2a886de-v1"))
        }
        for (path in listOf("catalog/g1.json", "questions/g9.json", "questions/g100.json", "images/g10.webp")) {
            assertEquals(path + "?v=" + ReferenceBankContract.SHARD_VERSION, ReferenceBankContract.shardUrl(path))
        }
        // Grade 11 has its own revisions; the grade-10-only revision must never leak into it.
        for (path in listOf("catalog/g11.json", "catalog/g11-s5.json", "questions/g11.idx.json", "questions/g11.p1254.json")) {
            val key = ReferenceBankContract.shardUrl(path)
            assertTrue(path, key.startsWith(path + "?v=" + ReferenceBankContract.SHARD_VERSION))
            assertFalse(path, key.contains("&r="))
        }
    }
    @Test fun exactFourTracksAndAliases() {
        for ((subject, marker) in banks) {
            val r = row(subject, marker)
            for (track in tracks + listOf("", "معارف", "علوم انسانی", "ادبیات و علوم انسانی")) {
                assertTrue("$subject / $track", ReferenceBankContract.rowMatchesTrack(r, track))
            }
            assertEquals(4, ReferenceBankContract.rowTracks(r).distinct().size)
            for (track in listOf("هنرستان", "عمومی", "ساختگی")) {
                assertFalse(ReferenceBankContract.rowMatchesTrack(r, track))
            }
        }
    }
    @Test fun malformedMembershipsNeverBroaden() {
        for ((subject, marker) in banks) {
            val r = row(subject, marker)
            val bad = listOf(
                r.copy(subject = "زیست شناسی (1)"), r.copy(subject = "فیزیک (1)"),
                r.copy(sharedBank = ""), r.copy(sharedBank = "other-release"),
                r.copy(eligibleTracks = emptyList()), r.copy(eligibleTracks = tracks.take(3)),
                r.copy(eligibleTracks = tracks + tracks.first()),
                r.copy(eligibleTracks = tracks.take(3) + tracks.first()),
                r.copy(eligibleTracks = tracks.take(3) + "هنرستان")
            ) + (1..12).filter { it != 10 }.map { r.copy(grade = it) }
            for (item in bad) for (track in tracks) assertFalse(ReferenceBankContract.rowMatchesTrack(item, track))
            for (track in tracks) assertTrue(ReferenceBankContract.rowMatchesTrack(r.copy(eligibleTracks = tracks.reversed()), track))
        }
    }
    @Test fun singleRowsNotFourCopies() {
        val rows = banks.flatMap { (subject, marker) ->
            val count = if (subject == "فارسی (1)") 2601 else 4543
            (1..count).map { row(subject, marker).copy(id = (if (subject == "فارسی (1)") 90000000L else 91000000L) + it) }
        }
        val before = rows.toList()
        for (track in tracks + "") {
            val selected = rows.filter { ReferenceBankContract.rowMatchesTrack(it, track) }
            assertEquals(7144, selected.size)
            assertEquals(7144, selected.map { it.id }.distinct().size)
            assertEquals(2, selected.map { it.subject }.distinct().size)
        }
        assertEquals(before, rows)
    }
    @Test fun actualUiSubjectChapterAndResults() {
        val rows = banks.flatMap { (subject, marker) ->
            val count = if (subject == "فارسی (1)") 2601 else 4543
            (1..count).map { row(subject, marker).copy(id = (if (subject == "فارسی (1)") 90000000L else 91000000L) + it, chapter = "synthetic-chapter") }
        }
        val base = QuestionBankUiState(referenceGrade = 10, referenceRows = rows)
        for (track in tracks + listOf("", "معارف", "علوم انسانی")) {
            val state = base.copy(referenceTrack = track)
            assertEquals(7144, state.referenceFiltered.size)
            assertEquals(banks.keys, state.referenceSubjectOptions.toSet())
            for (subject in banks.keys) {
                val selected = state.copy(referenceSubject = subject)
                assertEquals(if (subject == "فارسی (1)") 2601 else 4543, selected.referenceFiltered.size)
                assertTrue(selected.referenceChapterOptions.contains("synthetic-chapter"))
            }
        }
        assertTrue(base.copy(referenceTrack = "هنرستان").referenceFiltered.isEmpty())
    }
    @Test fun legacyAndBiologyUnchanged() {
        val biology = ReferenceBankRow(42L, grade = 10, track = "علوم تجربی", subject = "زیست شناسی (1)")
        assertTrue(ReferenceBankContract.rowMatchesTrack(biology, "علوم تجربی"))
        assertFalse(ReferenceBankContract.rowMatchesTrack(biology, "انسانی"))
        assertFalse(ReferenceBankContract.rowMatchesTrack(ReferenceBankRow(43L, grade = 10), "علوم تجربی"))
        val nonblank = row("فارسی (1)", banks.getValue("فارسی (1)")).copy(track = "علوم تجربی")
        assertTrue(ReferenceBankContract.rowMatchesTrack(nonblank, "علوم تجربی"))
        assertFalse(ReferenceBankContract.rowMatchesTrack(nonblank, "انسانی"))
        assertTrue(ReferenceBankContract.tracksFor(10).contains("علوم و معارف اسلامی"))
    }
}
