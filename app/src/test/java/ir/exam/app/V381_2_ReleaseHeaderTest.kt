package ir.exam.app

import java.io.File
import org.junit.Assert.*
import org.junit.Test

class V381_2_ReleaseHeaderTest {
    private val header = Regex("^V\\d{3}(\\.\\d+)?\\b")
    private fun root(): File {
        var dir = File(System.getProperty("user.dir") ?: ".").absoluteFile
        while (!File(dir, "settings.gradle.kts").isFile) {
            dir = dir.parentFile ?: error("Repository root not found")
        }
        return dir
    }
    @Test fun acceptsHistoricalAndFutureReleaseNumbers() {
        for (value in listOf("V360 (اپ 1.03.82)", "V381.2 (اپ 1.04.12 و سایت)", "V499 (اپ 2.00.00)")) {
            assertTrue(value, header.containsMatchIn(value))
        }
    }
    @Test fun rejectsMalformedHeaders() {
        for (value in listOf("", "V36 (اپ)", "381 (اپ)", "prefix V381 (اپ)", "V381x (اپ)")) {
            assertFalse(value, header.containsMatchIn(value))
        }
    }
    @Test fun actualHeaderStillIncludesActualAppVersion() {
        val version = File(root(), "text/APP_VERSION.txt").readText().trim()
        val first = File(root(), "text/CHANGELOG_FA.txt").readLines().first()
        assertTrue(header.containsMatchIn(first))
        assertTrue(first.contains("اپ $version"))
    }
}
