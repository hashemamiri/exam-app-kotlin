package ir.exam.app

import ir.exam.app.domain.bank.ReferenceBankContract
import ir.exam.app.domain.bank.ReferenceBankRow
import ir.exam.app.ui.bank.QuestionBankUiState
import org.junit.Assert.*
import org.junit.Test

class V384_G10HumanitiesSharedTrackTest {
    private val tracks = listOf("انسانی", "علوم و معارف اسلامی")
    private val banks = mapOf(
        "جامعه شناسی (1)" to Pair("sociology-g10-45a1a56211a75e93", 4194),
        "ریاضی و آمار (1)" to Pair("math-statistics-g10-45a1a56211a75e93", 5963),
        "علوم و فنون ادبی (1)" to Pair("literary-sciences-g10-45a1a56211a75e93", 5597)
    )
    private fun row(subject: String, marker: String) = ReferenceBankRow(
        id = 90000000L, grade = 10, track = "", subject = subject,
        sharedBank = marker, eligibleTracks = tracks
    )
    @Test fun exactTwoTracksAndAliasesOnly() {
        for ((subject, info) in banks) {
            val item = row(subject, info.first)
            assertEquals(tracks.toSet(), ReferenceBankContract.rowTracks(item).toSet())
            for (track in tracks + listOf("", "معارف", "علوم و معارف", "علوم انسانی", "ادبیات و علوم انسانی")) {
                assertTrue(ReferenceBankContract.rowMatchesTrack(item, track))
            }
            for (track in listOf("علوم تجربی", "ریاضی فیزیک", "هنرستان", "عمومی")) {
                assertFalse(ReferenceBankContract.rowMatchesTrack(item, track))
            }
        }
    }
    @Test fun malformedMetadataNeverBroadensLegacy() {
        for ((subject, info) in banks) {
            val item = row(subject, info.first)
            val bad = listOf(
                item.copy(subject = "فارسی (1)"), item.copy(sharedBank = "other"),
                item.copy(eligibleTracks = emptyList()), item.copy(eligibleTracks = tracks.take(1)),
                item.copy(eligibleTracks = listOf("انسانی", "انسانی")),
                item.copy(eligibleTracks = tracks + "علوم تجربی"),
                item.copy(eligibleTracks = listOf("ریاضی فیزیک", "علوم تجربی"))
            ) + (1..12).filter { it != 10 }.map { item.copy(grade = it) }
            for (r in bad) for (track in tracks) assertFalse(ReferenceBankContract.rowMatchesTrack(r, track))
            assertTrue(ReferenceBankContract.rowMatchesTrack(item.copy(track = "علوم تجربی"), "علوم تجربی"))
            assertFalse(ReferenceBankContract.rowMatchesTrack(item.copy(track = "علوم تجربی"), "انسانی"))
            assertTrue(ReferenceBankContract.rowMatchesTrack(item.copy(eligibleTracks = tracks.reversed()), "انسانی"))
        }
    }
    @Test fun actualUiTrackSubjectChapterAndUniqueResults() {
        val rows = banks.flatMap { (subject, info) ->
            val offset = banks.keys.indexOf(subject) * 100000L
            (1..info.second).map { row(subject, info.first).copy(id = 90000000L + offset + it, chapter = "fixture-chapter") }
        }
        val before = rows.toList()
        val base = QuestionBankUiState(referenceGrade = 10, referenceRows = rows)
        for (track in tracks + listOf("", "معارف", "علوم انسانی")) {
            val state = base.copy(referenceTrack = track)
            assertEquals(15754, state.referenceFiltered.size)
            assertEquals(15754, state.referenceFiltered.map { it.id }.distinct().size)
            assertEquals(banks.keys, state.referenceSubjectOptions.toSet())
            for ((subject, info) in banks) {
                val selected = state.copy(referenceSubject = subject)
                assertEquals(info.second, selected.referenceFiltered.size)
                assertTrue(selected.referenceChapterOptions.contains("fixture-chapter"))
            }
        }
        for (track in tracks) assertTrue(base.referenceTrackOptions.contains(track))
        for (track in listOf("علوم تجربی", "ریاضی فیزیک", "هنرستان")) {
            assertTrue(base.copy(referenceTrack = track).referenceFiltered.isEmpty())
        }
        assertEquals(before, rows)
    }
    @Test fun scopedCacheRevisionDoesNotChangeOtherGrades() {
        for (path in listOf("catalog/g10.json", "catalog/g10-s3.json", "questions/g10.json", "questions/g10.idx.json", "questions/g10.p352.json")) {
            val url = ReferenceBankContract.shardUrl(path)
            assertTrue(url.contains("&h=humanities-2d54f212b684d5c3-v1"))
            assertTrue(url.contains("&r=languages-6aa123f7d2a886de-v1"))
            assertTrue(url.contains("&e=economics-g10-1e4ac59b1902851b-v2"))
        }
        for (path in listOf("catalog/g11-s1.json", "questions/g11.json", "questions/g11.idx.json", "questions/g11.p1.json")) {
            val url = ReferenceBankContract.shardUrl(path)
            assertTrue(path, url.contains("&e=economics-g10-1e4ac59b1902851b-v2"))
            assertFalse(path, url.contains("&m="))
            assertFalse(path, url.contains("&h="))
        }
        for (path in listOf("catalog/g1.json", "catalog/g9.json", "questions/g100.json", "images/g10.webp")) {
            assertEquals(path + "?v=" + ReferenceBankContract.SHARD_VERSION, ReferenceBankContract.shardUrl(path))
        }
    }
}
