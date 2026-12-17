package ir.exam.app

import ir.exam.app.core.network.BankDiagnostics
import ir.exam.app.core.network.BankDiagnostics.Stage
import java.io.File
import java.io.IOException
import java.util.concurrent.CancellationException
import java.util.concurrent.Executors
import org.junit.Assert.*
import org.junit.Before
import org.junit.Test

class BankDiagnosticsTest {
    @Before fun clear() { BankDiagnostics.clearForTesting() }

    @Test fun `trace preserves result and reports phase and heap`() {
        val value = Any()
        assertSame(value, BankDiagnostics.trace(Stage.CATALOG_DECODE, "catalog/g11-s23.json") { value })
        val report = BankDiagnostics.report()
        assertTrue(report.contains("OK CATALOG_DECODE catalog/g11-s23.json"))
        assertTrue(report.contains("heapMiB="))
    }

    @Test fun `trace rethrows same error and never copies message`() {
        val error = IllegalStateException("secret-token question-content account-email")
        try { BankDiagnostics.trace(Stage.HTTP_BODY, "catalog/g11-s1.json") { throw error }; fail() }
        catch (caught: Throwable) { assertSame(error, caught) }
        val report = BankDiagnostics.report()
        assertTrue(report.contains("FAIL HTTP_BODY"))
        assertTrue(report.contains("IllegalStateException"))
        assertFalse(report.contains("secret-token"))
        assertFalse(report.contains("question-content"))
        assertFalse(report.contains("account-email"))
    }

    @Test fun `paths are strict allowlist not arbitrary strings`() {
        listOf("https://secret.invalid/path", "catalog/g11.json?token=secret", "../secret", "questions/g11.p1.json\nsecret", "catalog/g111.json").forEach { path ->
            BankDiagnostics.trace(Stage.HTTP_EXECUTE, path) { it.status(503) }
        }
        val report = BankDiagnostics.report()
        assertFalse(report.contains("secret"))
        assertFalse(report.contains("g111"))
        assertTrue(report.contains("unrecognized-bank-path"))
    }

    @Test fun `catalog index and page paths survive without parameters`() {
        listOf("catalog/g11.json", "catalog/g11-s23.json", "questions/g11.idx.json", "questions/g11.p4025.json").forEach { path ->
            BankDiagnostics.trace(Stage.HTTP_EXECUTE, path) { it.status(404) }
            assertTrue(BankDiagnostics.report().contains("HTTP $path code=404"))
        }
        assertFalse(BankDiagnostics.report().contains("FAIL"))
    }

    @Test fun `wrapped causes are bounded and content free`() {
        var error: Throwable = IOException("sensitive-payload")
        repeat(10) { error = IllegalStateException("sensitive-payload", error) }
        try { BankDiagnostics.trace(Stage.HTTP_BODY, "catalog/g11.json") { throw error } } catch (_: Throwable) { }
        val line = BankDiagnostics.report().lineSequence().first { it.contains("cause=") }
        assertEquals(3, line.count { it == '>' })
        assertFalse(line.contains("sensitive"))
    }

    @Test fun `cancellation is rethrown and not a failure`() {
        val error = CancellationException("private")
        try { BankDiagnostics.trace(Stage.HTTP_BODY, "catalog/g11.json") { throw error } } catch (caught: Throwable) { assertSame(error, caught) }
        assertTrue(BankDiagnostics.report().contains("CANCEL"))
        assertFalse(BankDiagnostics.report().contains("FAIL"))
        assertFalse(BankDiagnostics.report().contains("private"))
    }

    @Test fun `out of memory classification does not require real heap exhaustion`() {
        val error = OutOfMemoryError("private text")
        try { BankDiagnostics.trace(Stage.CATALOG_DECODE, "catalog/g11-s23.json") { throw error } } catch (caught: Throwable) { assertSame(error, caught) }
        assertTrue(BankDiagnostics.report().contains("cause=OutOfMemoryError"))
        assertFalse(BankDiagnostics.report().contains("private"))
    }

    @Test fun `failure survives successful event churn and storage is bounded`() {
        repeat(12) { try { BankDiagnostics.trace(Stage.QUESTION_DECODE, "questions/g11.p1.json") { throw IOException() } } catch (_: IOException) { } }
        repeat(100) { BankDiagnostics.trace(Stage.HTTP_EXECUTE, "catalog/g11-s32.json") { it.status(404) } }
        val report = BankDiagnostics.report()
        val lines = report.lines().filter { it.startsWith("#") }
        assertEquals(48, lines.size)
        assertEquals(8, lines.count { it.contains("FAIL") })
        assertTrue(report.length < 12_000)
    }

    @Test fun `concurrent traces do not corrupt ring`() {
        val pool = Executors.newFixedThreadPool(4)
        try { val futures = (1..100).map { pool.submit { BankDiagnostics.trace(Stage.HTTP_EXECUTE, "catalog/g11-s1.json") { it.status(200) } } }; futures.forEach { it.get() } }
        finally { pool.shutdownNow() }
        assertEquals(40, BankDiagnostics.report().lines().count { it.startsWith("#") })
    }

    @Test fun `failure while logging does not replace original throwable`() {
        val error = object : IOException("private") {
            override val cause: Throwable? get() = throw IllegalStateException("private diagnostic failure")
        }
        try { BankDiagnostics.trace(Stage.HTTP_BODY, "catalog/g11.json") { throw error }; fail() }
        catch (caught: Throwable) { assertSame(error, caught) }
        assertFalse(BankDiagnostics.report().contains("private"))
    }

    @Test fun `support report includes bank evidence`() {
        var root: File? = File("").absoluteFile
        while (root != null && !File(root, "settings.gradle.kts").isFile) root = root.parentFile
        val source = File(root ?: error("repository root missing"), "app/src/main/java/ir/exam/app/core/network/SupabaseRouter.kt").readText()
        assertTrue(source.contains("lines += BankDiagnostics.report()"))
        assertTrue(source.contains("lines += NetworkFailureLog.report()"))
    }
}
