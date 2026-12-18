package ir.exam.app

import ir.exam.app.core.network.BankDiagnostics
import ir.exam.app.data.repository.ReferenceBankRepository
import ir.exam.app.domain.bank.ReferenceBankContract
import ir.exam.app.domain.bank.ReferenceBankRow
import ir.exam.app.domain.bank.withFormulaTokens
import java.io.IOException
import java.util.concurrent.atomic.AtomicInteger
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.Job
import kotlinx.coroutines.withContext
import kotlinx.coroutines.CancellationException
import kotlinx.serialization.json.Json
import kotlinx.serialization.encodeToString
import okhttp3.Interceptor
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Protocol
import okhttp3.Response
import okhttp3.ResponseBody
import okhttp3.ResponseBody.Companion.toResponseBody
import okio.Buffer
import okio.BufferedSource
import okio.Source
import okio.Timeout
import okio.buffer
import org.junit.Assert.*
import org.junit.Before
import org.junit.Test

/** Real repository/serializers; injected terminal transport never opens a socket. */
class ReferenceBankCatalogMemoryTest {
    private val json = Json { ignoreUnknownKeys = true }
    private val row = """{"id":421000001,"grade":11,"track":"","subject":"تاریخ (۲)","chapter":"فصل ۱","topic":"موضوع","area":"بخش","type_fa":"تستی","type":"multiple","difficulty":2,"difficulty_fa":"متوسط","score":1.25,"text":"متن \\"آزمایشی\\"","has_image":true,"image_count":2,"image_urls":["https://fixture.invalid/a","https://fixture.invalid/b"],"eligible_tracks":["انسانی"],"shared_bank":"history2-humanities-g11-4b31413f91a358a7"}""".replace("\\\\\"", "\\\"")
    private val calls = mutableListOf<String>()
    @Before fun clear() { calls.clear(); BankDiagnostics.clearForTesting() }
    private fun body(raw: String) = raw.toResponseBody("application/json".toMediaType())
    private fun repo(handler: (Interceptor.Chain, String) -> Pair<Int, ResponseBody>): ReferenceBankRepository {
        val client = OkHttpClient.Builder().addInterceptor { chain ->
            calls += chain.request().url.toString()
            val path = chain.request().url.encodedPath.removePrefix("/")
            val (code, content) = handler(chain, path)
            Response.Builder().request(chain.request()).protocol(Protocol.HTTP_1_1).code(code).message("fixture").body(content).build()
        }.build()
        return ReferenceBankRepository(base = "https://fixture.invalid", clientOverride = client)
    }

    @Test fun `every modeled field and ordering survive streaming`() = runBlocking {
        val second = row.replace("421000001", "421000002").replace("متن", "متن دوم")
        val raw = "[$row,$second]"
        val expected = json.decodeFromString<List<ReferenceBankRow>>(raw).map { it.withFormulaTokens() }
        val r = repo { _, path -> if (path == "catalog/g11-s1.json") 200 to body(raw) else 404 to body("") }
        assertEquals(expected, r.catalog(11))
        assertEquals(32, calls.size)
    }
    @Test fun `legacy envelope inherits only blank track and preserves all fields`() = runBlocking {
        val second = row.replace("421000001", "421000002").replace("\"track\":\"\"", "\"track\":\"علوم تجربی\"")
        val raw = """{"track":"انسانی","rows":[$row,$second]}"""
        val r = repo { _, path -> if (path == "catalog/g11-s1.json") 200 to body(raw) else 404 to body("") }
        val rows = r.catalog(11)
        assertEquals("انسانی", rows[0].track)
        assertEquals("علوم تجربی", rows[1].track)
        assertEquals(listOf("انسانی"), rows[1].eligibleTracks)
    }
    @Test fun `empty existing part is not missing and does not trigger whole catalog`() = runBlocking {
        val r = repo { _, path -> if (path == "catalog/g11-s1.json") 200 to body("[]") else 404 to body("") }
        assertTrue(r.catalog(11).isEmpty())
        assertEquals(32, calls.size)
        assertFalse(calls.any { it.contains("/g11.json?") })
    }
    @Test fun `last published part is not skipped and rows are not filtered or deduplicated`() = runBlocking {
        val r = repo { _, path -> if (path == "catalog/g11-s23.json") 200 to body("[$row,$row]") else 404 to body("") }
        val rows = r.catalog(11, "علوم تجربی")
        assertEquals(2, rows.size)
        assertEquals(rows[0], rows[1])
        assertEquals(32, calls.size)
    }
    @Test fun `versioned public path matches the existing website contract`() = runBlocking {
        val r = repo { _, path -> if (path == "catalog/g11-s1.json") 200 to body("[$row]") else 404 to body("") }
        r.catalog(11)
        assertEquals("https://fixture.invalid/" + ReferenceBankContract.shardUrl("catalog/g11-s1.json"), calls.first())
    }
    @Test fun `only one response is active and every body closes`() = runBlocking {
        val active = AtomicInteger(); val peak = AtomicInteger(); val closed = AtomicInteger()
        val r = repo { _, _ ->
            val now = active.incrementAndGet(); peak.updateAndGet { maxOf(it, now) }
            200 to object : ResponseBody() {
                private val content = Buffer().writeUtf8("[$row]")
                override fun contentType() = "application/json".toMediaType()
                override fun contentLength() = content.size
                override fun source(): BufferedSource = content
                override fun close() { super.close(); active.decrementAndGet(); closed.incrementAndGet() }
            }
        }
        assertEquals(32, r.catalog(11).size)
        assertEquals(1, peak.get()); assertEquals(0, active.get()); assertEquals(32, closed.get())
    }
    @Test fun `common metadata is shared without changing its contents`() = runBlocking {
        val r = repo { _, path -> if (path == "catalog/g11-s1.json") 200 to body("[$row,$row]") else 404 to body("") }
        val rows = r.catalog(11)
        assertSame(rows[0].subject, rows[1].subject)
        assertSame(rows[0].chapter, rows[1].chapter)
        assertSame(rows[0].eligibleTracks, rows[1].eligibleTracks)
        assertEquals(2, rows[1].imageCount)
    }
    @Test fun `bad later part fails instead of returning partial rows`() = runBlocking {
        val r = repo { _, path -> when (path) {
            "catalog/g11-s1.json" -> 200 to body("[$row]")
            "catalog/g11-s19.json" -> 503 to body("private-message")
            else -> 404 to body("")
        } }
        try { r.catalog(11); fail("partial success is forbidden") } catch (error: IllegalStateException) { assertTrue(error.message!!.contains("503")) }
        assertEquals(19, calls.size)
        assertFalse(BankDiagnostics.report().contains("private-message"))
    }
    @Test fun `malformed array fails rather than exposing partial rows`() = runBlocking {
        val r = repo { _, _ -> 200 to body("[$row,{") }
        try { r.catalog(11); fail("malformed data accepted") } catch (_: kotlinx.serialization.SerializationException) { }
        assertTrue(BankDiagnostics.report().contains("FAIL CATALOG_DECODE"))
    }
    @Test fun `stream body IO is reported as IO not a data schema failure`() = runBlocking {
        val r = repo { _, _ -> 200 to object : ResponseBody() {
            override fun contentType() = "application/json".toMediaType()
            override fun contentLength() = -1L
            override fun source(): BufferedSource = object : Source {
                override fun read(sink: Buffer, byteCount: Long): Long { throw IOException("private-transport-message") }
                override fun timeout() = Timeout.NONE
                override fun close() { }
            }.buffer()
        } }
        try { r.catalog(11); fail() } catch (_: IOException) { }
        assertTrue(BankDiagnostics.report().contains("FAIL HTTP_BODY"))
        assertFalse(BankDiagnostics.report().contains("FAIL CATALOG_DECODE"))
        assertFalse(BankDiagnostics.report().contains("private-transport-message"))
    }
    @Test fun `primary catalog streams cached fallback without duplicating partial rows`() = runBlocking {
        val raw = "[" + row.replace("\"grade\":11", "\"grade\":1") + "," + " ".repeat(32000)
        val r = repo { chain, _ ->
            if (chain.request().cacheControl.onlyIfCached) 200 to body("[" + row.replace("\"grade\":11", "\"grade\":1") + "]")
            else 200 to object : ResponseBody() {
                private val bytes = Buffer().writeUtf8(raw)
                override fun contentType() = "application/json".toMediaType()
                override fun contentLength() = -1L
                override fun source(): BufferedSource = object : Source {
                    override fun read(sink: Buffer, byteCount: Long): Long {
                        if (bytes.exhausted()) throw IOException("private-cut")
                        return bytes.read(sink, minOf(byteCount, 512))
                    }
                    override fun timeout() = Timeout.NONE
                    override fun close() { }
                }.buffer()
            }
        }
        val rows = r.catalog(1)
        assertEquals(1, rows.size)
        assertEquals(2, calls.size)
        assertTrue(BankDiagnostics.report().contains("HTTP_CACHE"))
    }
    @Test fun `formula normalization matches the old reader exactly`() = runBlocking {
        val source = ReferenceBankRow(id = 421000009, grade = 11, text = "مقدار \\(x^2+1\\) و \\[a+b\\]", imageUrls = listOf("https://fixture.invalid/original.webp"))
        val raw = json.encodeToString(listOf(source))
        val r = repo { _, path -> if (path == "catalog/g11-s1.json") 200 to body(raw) else 404 to body("") }
        assertEquals(listOf(source.withFormulaTokens()), r.catalog(11))
    }
    @Test fun `trailing invalid data is rejected`() = runBlocking {
        val r = repo { _, _ -> 200 to body("[$row] private-trailing-garbage") }
        try { r.catalog(11); fail("trailing invalid data accepted") } catch (_: kotlinx.serialization.SerializationException) { }
    }
    @Test fun `different metadata strings are never merged semantically`() = runBlocking {
        val raw = "[" + (0 until 9000).joinToString(",") { i ->
            row.replace("421000001", (421000001L + i).toString()).replace("موضوع", "موضوع متفاوت $i")
        } + "]"
        val r = repo { _, path -> if (path == "catalog/g11-s1.json") 200 to body(raw) else 404 to body("") }
        val rows = r.catalog(11)
        assertEquals(9000, rows.size)
        assertEquals(9000, rows.map { it.topic }.toSet().size)
        assertEquals("موضوع متفاوت 8999", rows.last().topic)
    }
    @Test fun `cancelled stream closes response and returns no partial success`() = runBlocking {
        val job = Job()
        var closed = false
        val r = repo { _, _ -> 200 to object : ResponseBody() {
            private val bytes = Buffer().writeUtf8("[$row]")
            override fun contentType() = "application/json".toMediaType()
            override fun contentLength() = -1L
            override fun source(): BufferedSource = object : Source {
                override fun read(sink: Buffer, byteCount: Long): Long {
                    job.cancel()
                    return bytes.read(sink, byteCount)
                }
                override fun timeout() = Timeout.NONE
                override fun close() { closed = true }
            }.buffer()
        } }
        try { withContext(job) { r.catalog(11) }; fail("cancelled result escaped") } catch (_: CancellationException) { }
        assertTrue(closed)
        assertEquals(1, calls.size)
        assertFalse(BankDiagnostics.report().contains("FAIL"))
    }
    @Test fun `heap failure does not trigger a second download or whole catalog fallback`() = runBlocking {
        val error = OutOfMemoryError("private")
        val r = repo { _, _ -> throw error }
        try { r.catalog(11); fail() } catch (caught: OutOfMemoryError) {
            // Coroutine stack-trace recovery may copy the exception across withContext.
            // It must still be the original heap failure, not a replacement or swallowed error.
            assertEquals(error.javaClass, caught.javaClass)
            assertEquals(error.message, caught.message)
            assertSame(error, generateSequence<Throwable>(caught) { it.cause }.take(8).last())
        }
        assertEquals(1, calls.size)
        assertFalse(calls.any { it.contains("/g11.json?") })
    }
    @Test fun `missing all parts retains the whole catalog fallback`() = runBlocking {
        val r = repo { _, path -> if (path == "catalog/g11.json") 200 to body("[$row]") else 404 to body("") }
        assertEquals(1, r.catalog(11).size)
        assertEquals(33, calls.size)
    }
}
