package ir.exam.app

import ir.exam.app.domain.bank.ReferenceBankQuestion
import ir.exam.app.ui.bank.toBankQuestionOption
import ir.exam.app.ui.builder.QuestionType
import java.io.File
import kotlinx.serialization.decodeFromString
import kotlinx.serialization.json.Json
import org.junit.Assert.*
import org.junit.Test

/** Actual source fixtures in CI; all 4420 payloads when -Denglish.payload is supplied locally. */
class V417_EnglishPayloadTest {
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
        val relative = payloadFile("app/src/test/resources/v417_english_payloads.json")
        assertTrue(relative.isFile)
        assertEquals(relative.canonicalFile, payloadFile(relative.absolutePath).canonicalFile)
    }
    @Test fun realPayloadsKeepChoicesKeysFormulasAndImageRoles() {
        val all = System.getProperty("english.payload")
        val raw = if (all != null) payloadFile(all).readText() else
            javaClass.getResource("/v417_english_payloads.json")!!.readText()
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
            if (p.typeFa == "درسنامه / نکته آموزشی") {
                notes++
                assertEquals("", d.answerExplanation)
                assertNull(d.correctIndex)
            }
        }
        assertEquals(17, rows.getValue("417003790").toBankQuestionOption(true).question.images.size)
        assertEquals(setOf(4), shapes.keys)
        assertEquals(9, notes)
        if (all != null) {
            assertEquals(4420, rows.size)
            assertEquals(mapOf(4 to 3033), shapes)
            assertEquals(9, notes)
        }
    }
}
