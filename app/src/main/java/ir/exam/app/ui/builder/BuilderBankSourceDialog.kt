package ir.exam.app.ui.builder

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.Checkbox
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import ir.exam.app.core.network.UserFacingError
import ir.exam.app.data.repository.SupabaseExamBuilderRepository
import ir.exam.app.ui.bank.BankQuestionContent
import kotlinx.coroutines.ensureActive

/** All builder bank entry points land here before any bank-specific request. */
@Composable
internal fun BuilderBankSourceDialog(
    onDismiss: () -> Unit,
    onReference: () -> Unit,
    onSchool: () -> Unit,
    onPersonal: () -> Unit
) {
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("انتخاب بانک سؤال") },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                OutlinedButton(onClick = onReference, modifier = Modifier.fillMaxWidth()) { Text("🏛 بانک مرجع") }
                OutlinedButton(onClick = onSchool, modifier = Modifier.fillMaxWidth()) { Text("🏫 بانک مدرسه") }
                OutlinedButton(onClick = onPersonal, modifier = Modifier.fillMaxWidth()) { Text("👤 بانک شخصی") }
            }
        },
        confirmButton = {},
        dismissButton = { TextButton(onClick = onDismiss) { Text("انصراف") } }
    )
}

/** Read only the existing, server-authorized school RPC, then copy into the current draft.
 * No source-bank mutation or widening of school membership. LaunchedEffect is cancelled on dismiss.
 */
@Composable
internal fun BuilderSchoolBankDialog(onDismiss: () -> Unit, onAdd: (List<QuestionDraft>) -> Unit) {
    val context = LocalContext.current.applicationContext
    val repository = remember(context) { SupabaseExamBuilderRepository(context) }
    var items by remember { mutableStateOf<List<SchoolBankItem>>(emptyList()) }
    var selected by remember { mutableStateOf<Set<Long>>(emptySet()) }
    var query by remember { mutableStateOf("") }
    var loading by remember { mutableStateOf(true) }
    var error by remember { mutableStateOf<String?>(null) }
    var generation by remember { mutableStateOf(0) }
    var preview by remember { mutableStateOf<SchoolBankItem?>(null) }
    LaunchedEffect(generation) {
        loading = true
        error = null
        val result = repository.schoolBank()
        coroutineContext.ensureActive()
        result.onSuccess { fresh -> items = fresh; selected = selected.intersect(fresh.map { it.id }.toSet()) }.onFailure { error = UserFacingError.of(it, "دریافت بانک مدرسه ناموفق بود.") }
        loading = false
    }
    Dialog(onDismissRequest = onDismiss, properties = DialogProperties(usePlatformDefaultWidth = false)) {
        Surface(Modifier.fillMaxSize(), color = MaterialTheme.colorScheme.background) {
            Column(Modifier.fillMaxSize().padding(14.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Row(Modifier.fillMaxWidth()) {
                    Text("بانک مدرسه", modifier = Modifier.weight(1f), style = MaterialTheme.typography.titleMedium)
                    TextButton(onClick = onDismiss) { Text("بستن") }
                }
                Text("سؤال‌های اشتراکی همکاران مدرسه؛ افزودن، نسخه‌ای مستقل در همین آزمون می‌سازد.")
                OutlinedTextField(value = query, onValueChange = { query = it }, label = { Text("جست‌وجو در بانک مدرسه") }, modifier = Modifier.fillMaxWidth(), singleLine = true)
                Button(onClick = { onAdd(items.filter { it.id in selected }.map { it.question }) }, enabled = !loading && error == null && selected.isNotEmpty()) {
                    Text("افزودن انتخاب‌شده‌ها (${selected.size})")
                }
                if (loading) CircularProgressIndicator()
                error?.let {
                    Text(it, color = MaterialTheme.colorScheme.error)
                    TextButton(onClick = { generation++ }) { Text("تلاش دوباره") }
                }
                val visible = items.filter { query.isBlank() || (it.question.text + " " + it.subject.orEmpty() + " " + it.teacher).contains(query.trim(), ignoreCase = true) }
                LazyColumn(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    if (!loading && error == null && visible.isEmpty()) item { Text(if (items.isEmpty()) "سؤال اشتراکی در مدرسهٔ شما وجود ندارد." else "موردی پیدا نشد.") }
                    items(visible, key = { it.id }) { item ->
                        Surface(tonalElevation = 2.dp, shape = MaterialTheme.shapes.medium, modifier = Modifier.fillMaxWidth()) {
                            Column(Modifier.padding(12.dp)) {
                                Row(Modifier.fillMaxWidth()) {
                                    Checkbox(checked = item.id in selected, onCheckedChange = { checked -> selected = if (checked) selected + item.id else selected - item.id })
                                    Text(item.question.text.take(180), modifier = Modifier.weight(1f))
                                }
                                Text(listOfNotNull(item.subject, item.teacher.takeIf { it.isNotBlank() }).joinToString(" · "), style = MaterialTheme.typography.bodySmall)
                                Row {
                                    TextButton(onClick = { preview = item }) { Text("پیش‌نمایش") }
                                    TextButton(onClick = { onAdd(listOf(item.question)) }) { Text("افزودن به آزمون") }
                                }
                            }
                        }
                    }
                }
            }
        }
    }
    preview?.let { item ->
        AlertDialog(
            onDismissRequest = { preview = null },
            title = { Text("پیش‌نمایش سؤال مدرسه") },
            text = { BankQuestionContent(item.question) },
            confirmButton = { TextButton(onClick = { onAdd(listOf(item.question)) }) { Text("افزودن به آزمون") } },
            dismissButton = { TextButton(onClick = { preview = null }) { Text("بستن") } }
        )
    }
}
