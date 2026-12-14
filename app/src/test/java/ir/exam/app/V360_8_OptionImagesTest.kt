package ir.exam.app

import ir.exam.app.domain.bank.ReferenceBankQuestion
import ir.exam.app.ui.bank.toBankQuestionOption
import java.io.File
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * V360.8 — تصویر گزینههای تستی فقط کنار همان گزینه، نه در متن سؤال.
 *
 * پیشتر شاردها تصویر گزینهها را بیصاحب در image_urls داشتند و اپ/سایت
 * هر تصویری را که پاسخ نبود «تصویر سؤال» حساب میکردند. اکنون شارد فیلد
 * option_images دارد و مدل اپ سه دستهٔ جدا میسازد.
 */
class V360_8_OptionImagesTest {

    private fun root(): File {
        var d = File(System.getProperty("user.dir") ?: ".")
        while (!File(d, "settings.gradle.kts").exists() && d.parentFile != null) d = d.parentFile!!
        return d
    }

    private fun src(path: String): String = File(root(), path).readText()

    private val base = "https://azmoon-media.s3.ir-thr-at1.arvanstorage.ir/reference-bank/images/"

    @Test
    fun optionImagesStayAttachedToTheirOwnOptions() {
        val q = base + "q.webp"
        val a = base + "a.webp"
        val o1 = base + "o1.webp"
        val o2 = base + "o2.webp"
        val question = ReferenceBankQuestion(
            id = 1,
            type = "multiple",
            options = listOf("الف", "ب"),
            qHtml = "<div>صورت <img src=\"" + q + "\"></div>",
            answerHtml = "<div>پاسخ <img src=\"" + a + "\"></div>",
            optionImages = listOf(o1, o2),
            imageUrls = listOf(q, o1, o2, a)
        )
        assertEquals(listOf(q), question.questionImageUrls)
        assertEquals(listOf(a), question.answerImageUrls)
        assertEquals(listOf(o1, o2), question.optionImages)
    }

    @Test
    fun questionTextNeverReceivesOptionImages() {
        val q = base + "q.webp"
        val o1 = base + "o1.webp"
        val o2 = base + "o2.webp"
        val question = ReferenceBankQuestion(
            id = 2,
            type = "multiple",
            options = listOf("الف", "ب", "ج", "د"),
            qHtml = "<div>متن سؤال</div>",
            optionImages = listOf(o1, o2, null, null),
            imageUrls = listOf(q, o1, o2)
        )
        assertTrue("هیچ تصویر گزینهای نباید وارد صورت سؤال شود",
            question.questionImageUrls.none { it in question.optionImageList.filterNotNull() })
        assertEquals(listOf(o1, o2, null, null), question.optionImages)
    }

    @Test
    fun staleShardIsDetectedAndCacheIsBusted() {
        val models = src("app/src/main/java/ir/exam/app/domain/bank/ReferenceBankModels.kt")
        assertTrue("SHARD_VERSION = \"physics-g10-shared-v1\"" in models)
        assertTrue("fun shardUrl(path: String)" in models)
        assertTrue("optionImages: List<String?>? = null" in models)
        val repo = src("app/src/main/java/ir/exam/app/data/repository/ReferenceBankRepository.kt")
        assertTrue("ReferenceBankContract.shardUrl(path)" in repo)
        val ref = src("site/src/refbank.js")
        assertTrue("SHARD_VERSION = 'physics-g10-shared-v1'" in ref)
        // V370 — به‌جای دور زدن کش، اعتبارسنجی (no-cache) + کش محلی مرورگر.
        assertTrue("cache: 'no-cache'" in ref)
        assertTrue("indexedDB" in ref)
        assertFalse("no-store" in ref)
        assertTrue("cache.catalog = {}" in ref)
        assertTrue("p.option_images === undefined" in ref)
        assertFalse("cache: 'force-cache'" in ref)
        val stale = ReferenceBankQuestion(id = 3, type = "multiple", options = listOf("الف", "ب"))
        assertTrue(stale.shardIsStale)
        assertTrue(stale.optionImageList.isEmpty())
        val fresh = ReferenceBankQuestion(id = 4, type = "multiple", options = listOf("الف", "ب"),
            optionImages = listOf(null, null))
        assertTrue(!fresh.shardIsStale)
    }

    @Test
    fun artifactQuotaNeverBlocksAppBuild() {
        val android = src(".github/workflows/android.yml")
        assertTrue("پر شدن سهمیهٔ آرتیفکت فقط هشدار است" in android)
        assertTrue("continue-on-error: true" in android)
        val guard = src("scripts/check_actions_storage.py")
        assertTrue("uses: actions/upload-artifact@" in guard)
        assertTrue("continue-on-error: true" in guard)
    }

    @Test
    fun shardGeneratorAndBothClientsCarryTheField() {
        val review = src("scripts/review_reference_bank.py")
        assertTrue("\"option_images\": option_images" in review)
        assertTrue("image_urls_in_order" in review)
        val models = src("app/src/main/java/ir/exam/app/domain/bank/ReferenceBankModels.kt")
        assertTrue("@SerialName(\"option_images\")" in models)
        assertTrue("imageUrlsFromHtml(qHtml)" in models)
        val mapper = src("app/src/main/java/ir/exam/app/ui/bank/ReferenceBankMapper.kt")
        assertTrue("optionImages = optionImagesForDraft" in mapper)
        assertTrue("val qImages = questionImageUrls.take(questionImageLimit)" in mapper)
        assertTrue("id == 417003790L" in models)
        assertTrue("17 else 16" in models)
        val dialog = src("app/src/main/java/ir/exam/app/ui/bank/ReferenceBankDialog.kt")
        assertTrue("question.optionImageUrlsAt(i).forEach" in dialog)
        assertTrue("question.shardIsStale" in dialog)
        val screen = src("app/src/main/java/ir/exam/app/ui/bank/QuestionBankScreen.kt")
        assertTrue("q.optionImages.orEmpty().getOrNull(index)" in screen)
        val ref = src("site/src/refbank.js")
        assertTrue("p.option_images" in ref)
        assertTrue("q.optionImages = q.type === 'multiple'" in ref)
        val uploader = src("scripts/upload_reference_bank.py")
        assertTrue("\"--only\"" in uploader)
        val guard = src("scripts/check_reference_bank_option_images.py")
        assertTrue("--selftest" in guard)
        assertTrue("--shard" in guard)
    }
    @Test
    fun mapperKeepsTenQuestionImagesAndExcludesOptionAndAnswerImages() {
        val questionImages = (1..10).map { base + "stem-$it.webp" }
        val answerImage = base + "answer-only.webp"
        val optionsImages = listOf(base + "option-one.webp", base + "option-two.webp")
        val question = ReferenceBankQuestion(
            id = 412000010,
            type = "multiple",
            options = listOf("الف", "ب"),
            qHtml = "<div>صورت " + questionImages.joinToString("") { "<img src=\"$it\">" } + "</div>",
            answerHtml = "<div>پاسخ <img src=\"$answerImage\"></div>",
            optionImages = optionsImages,
            imageUrls = questionImages + optionsImages + answerImage,
            correctIndex = 0
        )
        for (includeAnswer in listOf(true, false)) {
            val draft = question.toBankQuestionOption(includeAnswer).question
            assertEquals(questionImages, draft.images.map { it.uri })
            assertEquals(optionsImages, draft.optionImages)
            assertTrue(draft.images.none { it.uri in optionsImages || it.uri == answerImage })
            assertEquals(if (includeAnswer) listOf(answerImage) else emptyList<String>(), draft.answerImages)
        }
    }

}
