package ir.exam.app
import ir.exam.app.domain.bank.ReferenceBankContract
import ir.exam.app.domain.bank.ReferenceBankRow
import org.junit.Assert.*
import org.junit.Test
class V416_G11GeologyTest {
    private val tracks = listOf("ریاضی فیزیک", "علوم تجربی")
    private val row = ReferenceBankRow(id=416000001L, grade=11, track="", subject="زمین‌شناسی", sharedBank="geology-g11-a17fbf9cb9d59f82", eligibleTracks=tracks)
    @Test fun exactTwoTrackBank() {
        assertEquals(tracks, ReferenceBankContract.rowTracks(row))
        for(t in tracks + listOf("", "تجربی")) assertTrue(t,ReferenceBankContract.rowMatchesTrack(row,t))
        for(t in listOf("انسانی", "معارف", "علوم و معارف اسلامی", "هنرستان", "عمومی", "ناشناخته")) assertFalse(t,ReferenceBankContract.rowMatchesTrack(row,t))
    }
    @Test fun invalidMarkersNeverBroadenLegacyRows() {
        val invalid = listOf(row.copy(grade=10),row.copy(subject="زیست‌شناسی (۲)"),row.copy(sharedBank="wrong"),row.copy(eligibleTracks=tracks.drop(1)),row.copy(eligibleTracks=tracks+"هنرستان"),row.copy(eligibleTracks=listOf(tracks[0],tracks[0])),row.copy(eligibleTracks=emptyList()))
        for(r in invalid)for(t in tracks)assertFalse(ReferenceBankContract.rowMatchesTrack(r,t))
        for(t in tracks)assertEquals(t=="علوم تجربی",ReferenceBankContract.rowMatchesTrack(row.copy(track="علوم تجربی"),t))
    }
    @Test fun cacheOnlyG11AndEarlierBanksIntact() {
        for(p in listOf("catalog/g11.json","catalog/g11-s10.json","questions/g11.json","questions/g11.idx.json","questions/g11.p2526.json")){
            val k=ReferenceBankContract.shardUrl(p)
            assertTrue(k.contains("&v416=geology-g11-a17fbf9cb9d59f82-v1"))
            assertTrue(k.contains("&v415=environment-g11-1516495c4f1dec2a-v1"))
            assertTrue(k.contains("&k=chemistry-science-g11-d26bc2ea1fc73ebb-v1"))
            assertTrue(k.contains("&y=biology-science-g11-e95aeee5ca1c6e1d-v1"))
            assertTrue(k.contains("&e=economics-g10-1e4ac59b1902851b-v2"))
        }
        for(p in listOf("catalog/g10.json","questions/g10.idx.json","catalog/g9.json","questions/g110.json","images/g11.png"))assertFalse(ReferenceBankContract.shardUrl(p).contains("&v416="))
    }
}
