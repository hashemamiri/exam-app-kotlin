package ir.exam.app.core.network

import java.io.IOException
import java.util.ArrayDeque
import java.util.concurrent.CancellationException
import java.util.concurrent.atomic.AtomicLong
import kotlinx.serialization.SerializationException

/** Local, bounded, content-free bank evidence. Never reads messages, URLs, bodies or account data. */
object BankDiagnostics {
    enum class Stage { CATALOG_DECODE, CATALOG_NORMALIZE,
        QUESTION_INDEX, QUESTION_DECODE, QUESTION_NORMALIZE,
        HTTP_EXECUTE, HTTP_BODY, HTTP_CACHE }

    private const val LIMIT = 40
    private const val FAILURE_LIMIT = 8
    private val lock = Any()
    private val events = ArrayDeque<String>()
    private val failures = ArrayDeque<String>()
    private val ids = AtomicLong()
    private val bankPath = Regex("(?:catalog|questions)/g(?:[1-9]|1[0-2])(?:-s[1-9][0-9]?|\\.idx|\\.p[1-9][0-9]{0,5})?\\.json")

    // Unknown strings (including query strings and arbitrary URLs) never enter the report.
    private fun safePath(path: String): String = if (bankPath.matches(path)) path else "unrecognized-bank-path"

    private fun memory(): String {
        val r = Runtime.getRuntime()
        val mib = 1024L * 1024L
        return "heapMiB=${(r.totalMemory() - r.freeMemory()) / mib}/${r.maxMemory() / mib}"
    }

    private fun kind(error: Throwable): String = when (error) {
        is OutOfMemoryError -> "OutOfMemoryError"
        is SerializationException -> "SerializationException"
        is java.net.UnknownHostException -> "UnknownHostException"
        is java.net.SocketTimeoutException -> "SocketTimeoutException"
        is javax.net.ssl.SSLException -> "SSLException"
        is java.net.ConnectException -> "ConnectException"
        is java.io.InterruptedIOException -> "InterruptedIOException"
        is IOException -> "IOException"
        is IllegalArgumentException -> "IllegalArgumentException"
        is IllegalStateException -> "IllegalStateException"
        is StackOverflowError -> "StackOverflowError"
        else -> "OtherThrowable"
    }

    private fun append(line: String, failure: Boolean = false) = synchronized(lock) {
        if (events.size == LIMIT) events.removeFirst()
        events.addLast(line)
        if (failure) {
            if (failures.size == FAILURE_LIMIT) failures.removeFirst()
            failures.addLast(line)
        }
    }

    /** Diagnostics must never replace a result, change a thrown error, or start network work. */
    private inline fun bestEffort(block: () -> Unit) {
        try { block() } catch (_: Throwable) { /* Even logging allocation may fail under OOM. */ }
    }

    class Span internal constructor(private val id: Long, private val path: String) {
        fun status(code: Int) = bestEffort {
            append("#$id HTTP $path code=${if (code in 100..599) code else 0}")
        }
    }

    fun <T> trace(stage: Stage, path: String, streamedBody: Boolean = false, block: (Span) -> T): T {
        val id = ids.incrementAndGet()
        val clean = safePath(path)
        val start = System.nanoTime()
        val span = Span(id, clean)
        bestEffort { append("#$id BEGIN $stage $clean ${memory()}") }
        try {
            val value = block(span)
            bestEffort { append("#$id OK $stage $clean ms=${(System.nanoTime() - start) / 1_000_000L} ${memory()}") }
            return value
        } catch (error: Throwable) {
            bestEffort {
                if (error is CancellationException) append("#$id CANCEL $stage $clean")
                else {
                    val causes = generateSequence(error) { it.cause }.take(4).joinToString(">") { kind(it) }
                    // Streaming JSON can encounter transport IO while its decoder is active.
                    val failedStage = if (streamedBody && error is IOException) Stage.HTTP_BODY else stage
                    append("#$id FAIL $failedStage $clean ms=${(System.nanoTime() - start) / 1_000_000L} cause=$causes ${memory()}", failure = true)
                }
            }
            throw error
        }
    }

    fun report(): String = synchronized(lock) {
        if (events.isEmpty()) "هنوز عملیات بانک در این اجرای برنامه ثبت نشده است."
        else "bank-diagnostics-v1\nآخرین شکست‌ها (مستقل از رویدادهای اخیر):\n" +
            (if (failures.isEmpty()) "ثبت نشده" else failures.joinToString("\n")) +
            "\nرویدادهای اخیر:\n" + events.joinToString("\n")
    }

    internal fun clearForTesting() = synchronized(lock) { events.clear(); failures.clear() }
}
