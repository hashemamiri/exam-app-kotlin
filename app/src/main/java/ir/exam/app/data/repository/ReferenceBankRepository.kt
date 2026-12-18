package ir.exam.app.data.repository

import ir.exam.app.core.network.RelayHttp
import ir.exam.app.core.network.BankDiagnostics
import ir.exam.app.core.network.BankDiagnostics.Stage
import ir.exam.app.domain.bank.ReferenceBankContract
import ir.exam.app.domain.bank.ReferenceBankQuestion
import ir.exam.app.domain.bank.ReferenceBankRow
import ir.exam.app.domain.bank.withFormulaTokens
import java.io.File
import java.io.IOException
import java.io.InputStream
import java.io.PushbackInputStream
import kotlin.coroutines.CoroutineContext
import kotlin.coroutines.coroutineContext
import kotlinx.coroutines.ensureActive
import kotlinx.serialization.ExperimentalSerializationApi
import kotlinx.serialization.json.DecodeSequenceMode
import kotlinx.serialization.json.decodeFromStream
import kotlinx.serialization.json.decodeToSequence
import java.util.Collections
import java.util.concurrent.ConcurrentHashMap
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import okhttp3.Cache
import okhttp3.CacheControl
import okhttp3.OkHttpClient
import okhttp3.Request

/**
 * V360 — خواندن فقط‌خواندنی بانک مرجع از همان ذخیرهٔ شیء.
 *
 * هیچ کلید سرویس، توکن یا رمزی در این کلاس نیست؛ فایل‌ها عمومی‌اند و
 * از نشانی BASE خوانده می‌شوند. شکست شبکه به لایهٔ رابط برگردانده می‌شود
 * تا پیام فارسی نشان دهد، نه خطای خام.
 *
 * V370 — سه تغییر کارایی:
 *  • کش دیسکی OkHttp (۵ دقیقه + ETag). نشانی شارد با ?v= نسخه‌دار است، پس
 *    دادهٔ کهنه پایدار نمی‌ماند؛ فقط دانلود تکراری حذف می‌شود.
 *  • شارد صفحه‌ای: با idx فقط تکه‌های همان صفحه خوانده می‌شوند.
 *  • پاییزگاه: هر خطای idx/صفحه ⇒ شارد کامل، مثل پیش.
 */
class ReferenceBankRepository(
    private val base: String = ReferenceBankContract.BASE,
    cacheDir: File? = null,
    // Optional transport injection for isolated tests; production keeps the shared RelayHttp client.
    clientOverride: OkHttpClient? = null
) {
    private val json = Json { ignoreUnknownKeys = true }

    /** V370 — کشِ دیسکی فقط وقتی مسیر داده شد فعال است (در آزمون‌ها null است). */
    private val client: OkHttpClient = clientOverride ?: if (cacheDir == null) {
        // V422 — شارد بانک مرجع چند مگابایتی است و در دادهٔ همراه اول کند خوانده می‌شود؛
        // سقف انتظار خواندن ۳۰ ثانیه برای همین درخواست‌ها کم بود و «خطا در سرور» می‌داد.
        RelayHttp.withLongRead(45_000L)
    } else {
        RelayHttp.withLongRead(45_000L).newBuilder()
            .cache(Cache(File(cacheDir, CACHE_DIR).apply { mkdirs() }, CACHE_BYTES))
            .addNetworkInterceptor { chain ->
                val response = chain.proceed(chain.request())
                response.newBuilder()
                    .header("Cache-Control", "public, max-age=" + CACHE_MAX_AGE_S)
                    .build()
            }
            .build()
    }

    private val idxCache = ConcurrentHashMap<Int, ShardIndex>()
    private val idxTried: MutableSet<Int> = Collections.synchronizedSet(mutableSetOf())

    @Serializable
    private data class ShardIndex(val v: String = "", val ids: Map<String, Int> = emptyMap())

    private suspend fun fetch(path: String): String = withContext(Dispatchers.IO) {
        // V360.9 — کلید نسخه، تا پاسخ کش‌شدۀ لبه/مرورگر برنگردد.
        val url = base.trimEnd('/') + "/" + ReferenceBankContract.shardUrl(path)
        val request = Request.Builder().url(url).get().build()
        try {
            BankDiagnostics.trace(Stage.HTTP_EXECUTE, path) { span ->
                client.newCall(request).execute().use { response ->
                    span.status(response.code)
                    if (!response.isSuccessful) error("دریافت فهرست بانک ناموفق بود (HTTP ${response.code})")
                    BankDiagnostics.trace(Stage.HTTP_BODY, path) { response.body?.string().orEmpty() }
                }
            }
        } catch (network: IOException) {
            // V422 — پاییزگاه «کش روی دستگاه»: اگر شبکهٔ اپراتور لحظه‌ای قطع یا کند شد، همان
            // شاردِ ذخیره‌شده سرو می‌شود. نشانی شارد نسخه‌دار است (?v=…&h=…)، پس دادهٔ کهنه در
            // جای اشتباه نمی‌نشیند؛ نسخهٔ تازه به‌محض سالم شدن شبکه جای آن را می‌گیرد.
            BankDiagnostics.trace(Stage.HTTP_CACHE, path) { serveFromCache(url) ?: throw network }
        }
    }

    /** V422 — خواندن اجباری از کش دیسکی؛ `null` اگر نسخهٔ ذخیره‌شده‌ای نباشد. */
    private fun serveFromCache(url: String): String? = runCatching {
        val forced = Request.Builder()
            .url(url)
            .cacheControl(CacheControl.FORCE_CACHE)
            .get()
            .build()
        client.newCall(forced).execute().use { response ->
            if (response.isSuccessful) response.body?.string()?.takeIf { it.isNotBlank() } else null
        }
    }.getOrNull()

    /** V370 — نسخهٔ «شاید نباشد»ی خواندن: idx و صفحه‌ها همیشه موجود نیستند. */
    private suspend fun fetchOrNull(path: String): String? = withContext(Dispatchers.IO) {
        val url = base.trimEnd('/') + "/" + ReferenceBankContract.shardUrl(path)
        val request = Request.Builder().url(url).get().build()
        runCatching {
            BankDiagnostics.trace(Stage.HTTP_EXECUTE, path) { span ->
                client.newCall(request).execute().use { response ->
                    span.status(response.code)
                    if (response.isSuccessful) BankDiagnostics.trace(Stage.HTTP_BODY, path) { response.body?.string().orEmpty() } else null
                }
            }
        }.getOrNull()
    }

    /** Same public objects as the website; stream catalogs rather than buffering complete bodies. */
    suspend fun catalog(grade: Int, track: String = ""): List<ReferenceBankRow> = withContext(Dispatchers.IO) {
        if (grade >= 10) shardedCatalog(grade, track)?.let { return@withContext it }
        val rows = ArrayList<ReferenceBankRow>()
        readCatalog(ReferenceBankContract.catalogPath(grade), false, rows, CatalogStrings(), coroutineContext)
        BankDiagnostics.trace(Stage.CATALOG_NORMALIZE, ReferenceBankContract.catalogPath(grade)) { rows }
    }

    @Serializable
    private data class CatalogShard(
        val grade: Int = 0, val track: String = "", val subject: String = "",
        val rows: List<ReferenceBankRow> = emptyList()
    )

    /** Per-load canonical copies of repeated metadata only. Never intern text, IDs or image URLs. */
    private class CatalogStrings {
        private val strings = HashMap<String, String>()
        private val memberships = HashMap<List<String>, List<String>>()
        private fun shared(value: String): String = strings[value] ?: value.also {
            if (strings.size < 8192 && value.length <= 512) strings[value] = value
        }
        private fun sharedTracks(value: List<String>): List<String> = memberships[value] ?: value.also {
            if (memberships.size < 64 && value.size <= 16) memberships[value] = value
        }
        fun normalize(row: ReferenceBankRow, inheritedTrack: String = ""): ReferenceBankRow {
            val track = if (row.track.isBlank() && inheritedTrack.isNotBlank()) inheritedTrack else row.track
            val tracks = row.eligibleTracks.map(::shared)
            return row.copy(
                track = shared(track), subject = shared(row.subject), chapter = shared(row.chapter),
                topic = shared(row.topic), area = shared(row.area), typeFa = shared(row.typeFa),
                type = shared(row.type), difficultyFa = shared(row.difficultyFa),
                sharedBank = shared(row.sharedBank), eligibleTracks = sharedTracks(tracks)
            ).withFormulaTokens()
        }
    }

    @OptIn(ExperimentalSerializationApi::class)
    private fun decodeShard(
        input: InputStream, path: String, out: MutableList<ReferenceBankRow>,
        strings: CatalogStrings, context: CoroutineContext
    ) = BankDiagnostics.trace(Stage.CATALOG_DECODE, path, streamedBody = true) {
        val stream = PushbackInputStream(input, 1)
        var first = stream.read()
        while (first == 32 || first == 9 || first == 10 || first == 13) first = stream.read()
        if (first >= 0) stream.unread(first)
        if (first == '['.code) {
            // No whole-body String, JSON tree, per-shard list, or second complete normalized list.
            json.decodeToSequence<ReferenceBankRow>(stream, DecodeSequenceMode.ARRAY_WRAPPED).forEach { row ->
                context.ensureActive()
                out.add(strings.normalize(row))
            }
        } else {
            // Retain the legacy wrapped-object format and its inherited shard.track behavior.
            val shard = json.decodeFromStream<CatalogShard>(stream)
            shard.rows.forEach { row ->
                context.ensureActive()
                out.add(strings.normalize(row, shard.track))
            }
        }
    }

    /** A missing optional part is 404 only; never convert failed/invalid parts into a partial bank. */
    private fun readCatalog(
        path: String, optionalPart: Boolean, out: MutableList<ReferenceBankRow>,
        strings: CatalogStrings, context: CoroutineContext
    ): Boolean {
        val url = base.trimEnd('/') + "/" + ReferenceBankContract.shardUrl(path)
        val request = Request.Builder().url(url).get().build()
        val checkpoint = out.size
        fun read(requestToRead: Request, cacheOnly: Boolean = false): Boolean =
            BankDiagnostics.trace(Stage.HTTP_EXECUTE, path) { span ->
                context.ensureActive()
                client.newCall(requestToRead).execute().use { response ->
                    span.status(response.code)
                    if (optionalPart && response.code == 404) false
                    else if (cacheOnly && !response.isSuccessful) false
                    else {
                        if (!response.isSuccessful) error("دریافت فهرست بانک ناموفق بود (HTTP ${response.code})")
                        val body = response.body ?: error("پاسخ فهرست بانک خالی است")
                        BankDiagnostics.trace(Stage.HTTP_BODY, path) {
                            decodeShard(body.byteStream(), path, out, strings, context)
                        }
                        true
                    }
                }
            }
        try {
            return read(request)
        } catch (network: IOException) {
            // The old catalog cache fallback is retained, but it too reads a stream, never a String.
            out.subList(checkpoint, out.size).clear()
            if (optionalPart) throw network
            val forced = request.newBuilder().cacheControl(CacheControl.FORCE_CACHE).build()
            val cached = BankDiagnostics.trace(Stage.HTTP_CACHE, path) {
                try { read(forced, cacheOnly = true) } catch (_: IOException) {
                    out.subList(checkpoint, out.size).clear()
                    false
                }
            }
            if (cached) return true
            throw network
        }
    }

    private suspend fun shardedCatalog(grade: Int, track: String): List<ReferenceBankRow>? {
        // One active response and one decoded row at a time: Android may have only a 192 MiB heap.
        // Like the site, return all available parts in order; track/subject filters stay in UIState.
        val rows = ArrayList<ReferenceBankRow>()
        val strings = CatalogStrings()
        var found = false
        for (part in 1..CATALOG_MAX_PARTS) {
            coroutineContext.ensureActive()
            if (readCatalog(ReferenceBankContract.catalogShardPath(grade, part), true, rows, strings, coroutineContext)) found = true
        }
        // All rows have already been normalized while decoding; report completion without copying them.
        return if (found) BankDiagnostics.trace(Stage.CATALOG_NORMALIZE, ReferenceBankContract.catalogPath(grade)) { rows } else null
    }

    /** V370 — فهرست شناسه → صفحه، یک‌بار در هر نشست؛ نبودنش یعنی شارد صفحه‌ای نیست. */
    private suspend fun questionIndex(grade: Int): ShardIndex? {
        idxCache[grade]?.let { return it }
        if (grade in idxTried) return null
        idxTried.add(grade)
        val raw = fetchOrNull(ReferenceBankContract.questionIndexPath(grade)) ?: return null
        val index = runCatching {
            BankDiagnostics.trace(Stage.QUESTION_INDEX, ReferenceBankContract.questionIndexPath(grade)) { json.decodeFromString<ShardIndex>(raw) }
        }.getOrNull() ?: return null
        if (index.v != ReferenceBankContract.PAGED_VERSION || index.ids.isEmpty()) return null
        idxCache[grade] = index
        return index
    }

    /** V370 — فقط تکه‌هایی خوانده می‌شوند که شناسه‌ای از [ids] در آن‌ها هست. */
    private suspend fun questionsFromPages(grade: Int, index: ShardIndex, ids: Collection<Long>): Map<String, ReferenceBankQuestion>? {
        val byPage = mutableMapOf<Int, MutableList<String>>()
        ids.forEach { id ->
            val key = id.toString()
            val page = index.ids[key] ?: return@forEach
            byPage.getOrPut(page) { mutableListOf() }.add(key)
        }
        if (byPage.isEmpty()) return emptyMap()
        val out = mutableMapOf<String, ReferenceBankQuestion>()
        for ((page, wanted) in byPage) {
            val raw = fetchOrNull(ReferenceBankContract.questionPagePath(grade, page)) ?: return null
            val part = runCatching {
                BankDiagnostics.trace(Stage.QUESTION_DECODE, ReferenceBankContract.questionPagePath(grade, page)) {
                    json.decodeFromString<Map<String, ReferenceBankQuestion>>(raw)
                }
            }.getOrNull() ?: return null
            BankDiagnostics.trace(Stage.QUESTION_NORMALIZE, ReferenceBankContract.questionPagePath(grade, page)) {
                wanted.forEach { id -> part[id]?.let { out[id] = it.withFormulaTokens() } }
            }
        }
        return out
    }

    /**
     * V370 — [ids] تهی/null یعنی شارد کامل. هر شکستی در مسیر صفحه‌ای، به شارد
     * کامل برمی‌گردد تا نبودِ یک تکهٔ بارگذاری‌نشده سؤال‌ها را ناپدید نکند.
     */
    suspend fun questions(grade: Int, ids: Collection<Long>? = null): Map<String, ReferenceBankQuestion> =
        withContext(Dispatchers.IO) {
            if (ids != null) {
                val index = questionIndex(grade)
                if (index != null) {
                    questionsFromPages(grade, index, ids)?.let { return@withContext it }
                }
            }
            val raw = fetch(ReferenceBankContract.questionsPath(grade))
            val path = ReferenceBankContract.questionsPath(grade)
            val questions = BankDiagnostics.trace(Stage.QUESTION_DECODE, path) { json.decodeFromString<Map<String, ReferenceBankQuestion>>(raw) }
            BankDiagnostics.trace(Stage.QUESTION_NORMALIZE, path) { questions.mapValues { (_, question) -> question.withFormulaTokens() } }
        }

    fun imageUrl(file: String): String = ReferenceBankContract.imageUrl(base, file)

    private companion object {
        /** V370 — کش دیسکی شاردها: ۹۶ مگابایت و پنج دقیقه؛ نسخه‌دار با ?v=. */
        const val CACHE_DIR = "refbank_http"
        const val CACHE_BYTES = 96L * 1024 * 1024
        const val CACHE_MAX_AGE_S = 300

        /** V377 — پایهٔ دهم ۲۲ تکه دارد؛ سقف پیشین (۸) درس‌های آخر را جا می‌گذاشت. */
        const val CATALOG_MAX_PARTS = 32
    }
}
