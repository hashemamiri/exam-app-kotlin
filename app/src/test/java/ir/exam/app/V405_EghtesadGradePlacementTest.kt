package ir.exam.app

import ir.exam.app.domain.bank.ReferenceBankContract
import ir.exam.app.domain.bank.ReferenceBankRow
import org.junit.Assert.*
import org.junit.Test

/**
 * V405 — اقتصاد: پایه‌چینی درستِ دو کاربردِ یک فایل (دهم انسانی + یازدهم معارف).
 * g10 فقط زیر «انسانی» (track صریح) و g11 فقط زیر «علوم و معارف اسلامی»؛
 * نشانِ قدیمیِ track خالی دیگر ارتقا نمی‌گیرد و هیچ پایه‌ای عضویت دو رشته ندارد.
 */
class V405_EghtesadGradePlacementTest {
    private val econBank = "economics-g10-1e4ac59b1902851b"

    private fun g10Row() = ReferenceBankRow(
        id = 90000004L, grade = 10, track = "انسانی", subject = "اقتصاد",
        sharedBank = econBank, eligibleTracks = listOf("انسانی")
    )
    private fun g11Row() = ReferenceBankRow(
        id = 90000004L, grade = 11, track = "علوم و معارف اسلامی", subject = "اقتصاد",
        sharedBank = econBank, eligibleTracks = listOf("علوم و معارف اسلامی")
    )

    @Test fun g10HumanitiesOnly() {
        val r = g10Row()
        assertEquals(listOf("انسانی"), ReferenceBankContract.rowTracks(r))
        for (t in listOf("", "انسانی", "علوم انسانی", "ادبیات و علوم انسانی")) {
            assertTrue(t, ReferenceBankContract.rowMatchesTrack(r, t))
        }
        for (t in listOf("علوم و معارف اسلامی", "معارف", "علوم و معارف", "ریاضی فیزیک", "علوم تجربی", "هنرستان", "عمومی")) {
            assertFalse(t, ReferenceBankContract.rowMatchesTrack(r, t))
        }
    }

    @Test fun g11MaarefOnly() {
        val r = g11Row()
        assertEquals(listOf("علوم و معارف اسلامی"), ReferenceBankContract.rowTracks(r))
        for (t in listOf("", "علوم و معارف اسلامی", "معارف", "علوم و معارف")) {
            assertTrue(t, ReferenceBankContract.rowMatchesTrack(r, t))
        }
        for (t in listOf("انسانی", "علوم انسانی", "ادبیات و علوم انسانی", "ریاضی فیزیک", "علوم تجربی", "هنرستان", "عمومی")) {
            assertFalse(t, ReferenceBankContract.rowMatchesTrack(r, t))
        }
    }

    @Test fun legacySharedMarkerNeverReopensTwoTrackMembership() {
        // نشانِ قدیمیِ V404 (track خالی + واجدیت دو رشته) با خروج اقتصاد از نقشه ارتقا نمی‌گیرد.
        val legacy = g10Row().copy(track = "", eligibleTracks = listOf("انسانی", "علوم و معارف اسلامی"))
        assertFalse(ReferenceBankContract.rowMatchesTrack(legacy, "انسانی"))
        assertFalse(ReferenceBankContract.rowMatchesTrack(legacy, "علوم و معارف اسلامی"))
        // واجدیت ناقص/خراب با track خالی هرگز عضویت تازه باز نمی‌کند.
        // track صریح طبق قرارداد fallback مستقل است؛ این تست نباید آن را ممنوع کند.
        val bad = listOf(
            g10Row().copy(track = "", eligibleTracks = listOf("انسانی")),
            g10Row().copy(track = "", sharedBank = "other-release"),
            g10Row().copy(track = "", subject = "فارسی (1)"),
            g11Row().copy(track = "", eligibleTracks = listOf("علوم و معارف اسلامی", "انسانی")),
            g11Row().copy(track = "", grade = 10)
        )
        for (r in bad) for (t in listOf("انسانی", "علوم و معارف اسلامی")) {
            assertFalse("$r / $t", ReferenceBankContract.rowMatchesTrack(r, t))
        }
    }

    @Test fun explicitTrackFallbackDoesNotDependOnUnrelatedSharedMarker() {
        for (r in listOf(g10Row().copy(sharedBank = "other-release"), g10Row().copy(subject = "فارسی (1)"))) {
            assertTrue(ReferenceBankContract.rowMatchesTrack(r, "انسانی"))
            assertFalse(ReferenceBankContract.rowMatchesTrack(r, "علوم و معارف اسلامی"))
        }
    }

    @Test fun econCacheRevisionOnG10AndG11BankFiles() {
        for (path in listOf("catalog/g10.json", "catalog/g10-s13.json",
            "questions/g10.json", "questions/g10.idx.json", "questions/g10.p2227.json")) {
            val url = ReferenceBankContract.shardUrl(path)
            assertTrue(path, url.contains("&e=economics-g10-1e4ac59b1902851b-v2"))
            assertTrue(path, url.contains("&h=humanities-2d54f212b684d5c3-v1"))
        }
        for (path in listOf("catalog/g11-s1.json", "questions/g11.json",
            "questions/g11.idx.json", "questions/g11.p1.json", "questions/g11.p110.json")) {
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
