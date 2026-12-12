package ir.exam.app

import ir.exam.app.domain.bank.ReferenceBankQuestion
import ir.exam.app.ui.bank.toBankQuestionOption
import ir.exam.app.ui.builder.QuestionType
import java.io.File
import kotlinx.serialization.decodeFromString
import kotlinx.serialization.json.Json
import org.junit.Assert.*
import org.junit.Test

/** Actual source fixtures in CI; all 8206 payloads when -Dstatistics.payload is supplied locally. */
class V410_StatisticsPayloadTest {
    /** Absolute external payloads stay absolute; repository-relative paths use the actual repo root. */
    private fun payloadFile(path: String): File {
        val file = File(path)
        if (file.isAbsolute) return file
        val root = generateSequence(File(System.getProperty("user.dir")).absoluteFile) { it.parentFile }
            .firstOrNull { File(it, "settings.gradle.kts").isFile }
            ?: error("Repository root not found for relative payload path: $path")
        return File(root, path)
    }

    @Test fun payloadPathsSupportRepositoryRelativeAndAbsoluteInputs() {
        val relative = payloadFile("app/src/test/resources/v410_statistics_payloads.json")
        assertTrue(relative.isFile)
        assertEquals(relative.canonicalFile, payloadFile(relative.absolutePath).canonicalFile)
    }
    @Test fun realPayloadsKeepChoicesKeysFormulasAndImageRoles() {
        val all = System.getProperty("statistics.payload")
        val raw = if (all != null) payloadFile(all).readText() else
            javaClass.getResource("/v410_statistics_payloads.json")!!.readText()
        val rows = Json { ignoreUnknownKeys = true }.decodeFromString<Map<String, ReferenceBankQuestion>>(raw)
        val shapes = mutableMapOf<Int, Int>()
        var notes = 0
        for (p in rows.values) {
            val d = p.toBankQuestionOption(true).question
            val excluded = p.toBankQuestionOption(false).question
            assertEquals(p.id.toString(), p.options.size, d.options.size)
            assertEquals(p.correctIndex, d.correctIndex)
            assertEquals(p.questionImageUrls, d.images.map { it.uri })
            assertEquals(p.answerImageUrls, d.answerImages)
            assertTrue(excluded.answerImages.isEmpty())
            assertEquals("", excluded.answerExplanation)
            assertFalse(d.text.contains("\\("))
            assertFalse(d.text.contains("\\["))
            if (p.type == "multiple") {
                assertEquals(QuestionType.MULTIPLE_CHOICE, d.type)
                assertEquals(p.optionImageList, d.optionImages)
                assertTrue(p.correctIndex!! in p.options.indices)
                shapes[p.options.size] = (shapes[p.options.size] ?: 0) + 1
            } else {
                assertEquals(QuestionType.ESSAY, d.type)
                assertNull(d.correctIndex)
                assertEquals("", d.expectedText)
            }
            if (p.typeFa == "درسنامه") {
                notes++
                assertEquals("", d.answerExplanation)
                assertNull(d.correctIndex)
            }
        }
        assertTrue(shapes.keys.containsAll(listOf(3, 4, 5)))
        assertTrue(notes > 0)
        if (all != null) {
            assertEquals(8206, rows.size)
            assertEquals(mapOf(3 to 1, 4 to 7091, 5 to 20), shapes)
            assertEquals(140, notes)
        }
    }
}
