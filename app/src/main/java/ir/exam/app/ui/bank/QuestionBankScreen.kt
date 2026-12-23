package ir.exam.app.ui.bank

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.layout.wrapContentWidth
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Visibility
import androidx.compose.material.icons.outlined.FilterList
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Button
import androidx.compose.material3.Checkbox
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Surface
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.RadioButton
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import coil.compose.AsyncImage
import ir.exam.app.ui.app.NeumorphicPanel
import ir.exam.app.domain.bank.BankPicker
import ir.exam.app.ui.builder.BankCategoryOption
import ir.exam.app.ui.builder.BankQuestionOption
import ir.exam.app.ui.builder.QuestionDraft
import ir.exam.app.ui.builder.QuestionType
import ir.exam.app.ui.math.NativeMathText

@OptIn(ExperimentalMaterial3Api::class, ExperimentalLayoutApi::class)
@Composable
fun QuestionBankScreen(
    askTick: Int = 0,
    onUseInExam: (List<BankQuestionOption>) -> Unit
) {
    val context = LocalContext.current
    val viewModel = remember(context.applicationContext) {
        QuestionBankViewModel(context.applicationContext)
    }
    val state by viewModel.state.collectAsState()
    // V430 — «سایر موارد» بانک شخصی داخل یک پنجرهٔ پاپ‌آپ فیلترشو.
    var filtersOpen by remember { mutableStateOf(false) }
    // V430.2 — پنجرهٔ «انتخاب بانک سؤال»: مرجع / مدرسه / شخصی. داخل همین صفحه رسم می‌شود تا
    // هیچ وابستگی‌ای به بستهٔ دیگر نداشته باشیم.
    var sourcePickerOpen by remember { mutableStateOf(false) }
    LaunchedEffect(askTick) {
        if (askTick > 0) sourcePickerOpen = true
    }
    var editing by remember { mutableStateOf<BankQuestionOption?>(null) }
    var deleting by remember { mutableStateOf<BankQuestionOption?>(null) }
    var newCategory by remember { mutableStateOf(false) }
    var deleteCategory by remember { mutableStateOf<BankCategoryOption?>(null) }

    PullToRefreshBox(
        isRefreshing = state.refreshing, // V227
        onRefresh = viewModel::refresh,
        modifier = Modifier.fillMaxSize()
    ) {
    // V56.1 — تبلت: فهرست بانک سؤال وسط صفحه با سقف پهنا.
    val tabletBank = ir.exam.app.core.ui.LocalTabletLayout.current
    LazyColumn(
        Modifier
            .fillMaxSize()
            .then(
                if (tabletBank) Modifier.wrapContentWidth(Alignment.CenterHorizontally).widthIn(max = 760.dp)
                else Modifier
            )
            .padding(horizontal = 16.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        item {
            OutlinedTextField(
                value = state.query,
                onValueChange = viewModel::setQuery,
                label = { Text("جست‌وجوی متن یا درس") },
                modifier = Modifier.fillMaxWidth()
            )
        }
        item {
            FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                FilterChip(
                    selected = state.categoryId == null,
                    onClick = { viewModel.selectCategory(null) },
                    label = { Text("همه (${state.questions.size})", maxLines = 1) }
                )
                OutlinedButton(onClick = { newCategory = true }) { Text("دسته جدید", maxLines = 1) }
                // V263 — بانک مدرسه (سؤال‌های اشتراکی همکاران هم‌مدرسه؛ آینهٔ سایت V230)
                OutlinedButton(
                    onClick = { viewModel.openSchoolBank(true) },
                    modifier = Modifier.semantics { contentDescription = "بانک مدرسه" }
                ) { Text("بانک مدرسه") }
                // V430 — گزینهٔ بانک مرجع و دکمهٔ فیلترِ آن از پنجرهٔ بانک شخصی حذف شدند؛ انتخاب
                // منبع از منوی سه‌گزینهٔ کارت «بانک سؤال» انجام می‌شود. سطح دشواری و دسته‌ها هم
                // به یک پنجرهٔ پاپ‌آپ فیلترشو منتقل شدند.
                OutlinedButton(
                    onClick = { filtersOpen = true },
                    modifier = Modifier.semantics { contentDescription = "فیلتر بانک شخصی" }
                ) {
                    Icon(Icons.Outlined.FilterList, contentDescription = null, modifier = Modifier.size(16.dp))
                    Text(" فیلترها", maxLines = 1)
                }
            }
        }
        if (state.loading || state.actionLoading) item { CircularProgressIndicator() }
        state.message?.let { item { Text(it, color = MaterialTheme.colorScheme.primary) } }
        state.error?.let { item { Text(it, color = MaterialTheme.colorScheme.error) } }
        when {
            !state.loading && state.visibleQuestions.isEmpty() -> item {
                Text("سؤالی با این فیلتر یافت نشد.")
            }
            else -> items(state.visibleQuestions, key = { it.id }) { item ->
                // V257 — کارت سؤال بانک: سربرگ (نوع/بارم/درس)، متن، پیش‌نمایش گزینه‌ها، دسته‌ها، ردیف اقدام‌ها.
                BankQuestionCard(
                    item = item,
                    onUse = { onUseInExam(listOf(item)) },
                    onEdit = { editing = item },
                    onDelete = { deleting = item },
                    onShare = { shared -> viewModel.setShared(item.id, shared) }
                )
            }
        }
    }
    }

    // V430.2 — منوی سه‌گزینه‌ای بانک سؤال (وقتی کارت «بانک سؤال» از بخش کارت‌ها زده می‌شود)
    if (sourcePickerOpen) {
        AlertDialog(
            onDismissRequest = { sourcePickerOpen = false },
            title = { Text("انتخاب بانک سؤال") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    OutlinedButton(
                        onClick = {
                            sourcePickerOpen = false
                            viewModel.openReferenceBank(true)
                        },
                        modifier = Modifier.fillMaxWidth()
                    ) { Text("بانک مرجع") }
                    OutlinedButton(
                        onClick = {
                            sourcePickerOpen = false
                            viewModel.openSchoolBank(true)
                        },
                        modifier = Modifier.fillMaxWidth()
                    ) { Text("بانک مدرسه") }
                    OutlinedButton(
                        onClick = { sourcePickerOpen = false },
                        modifier = Modifier.fillMaxWidth()
                    ) { Text("بانک شخصی") }
                }
            },
            confirmButton = {},
            dismissButton = { TextButton(onClick = { sourcePickerOpen = false }) { Text("انصراف") } }
        )
    }

    // V430 — «سایر موارد» بانک شخصی: سطح دشواری و دسته‌ها در یک پنجرهٔ پاپ‌آپ فیلترشو.

    if (filtersOpen) {
        AlertDialog(
            onDismissRequest = { filtersOpen = false },
            title = { Text("فیلتر بانک شخصی") },
            text = {
                Column(
                    modifier = Modifier
                        .heightIn(max = 420.dp)
                        .verticalScroll(rememberScrollState()),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Text("سطح دشواری", style = MaterialTheme.typography.titleSmall)
                    FlowRow(
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                        verticalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        FilterChip(
                            selected = state.difficulty == null,
                            onClick = { viewModel.selectDifficulty(null) },
                            label = { Text("همهٔ سطح‌ها") }
                        )
                        BankPicker.DIFFICULTY_LABELS.forEachIndexed { level, label ->
                            FilterChip(
                                selected = state.difficulty == level,
                                onClick = { viewModel.selectDifficulty(level) },
                                label = { Text(label, maxLines = 1) }
                            )
                        }
                    }
                    if (state.categories.isNotEmpty()) {
                        Text("دسته‌ها", style = MaterialTheme.typography.titleSmall)
                        FlowRow(
                            horizontalArrangement = Arrangement.spacedBy(5.dp),
                            verticalArrangement = Arrangement.spacedBy(5.dp)
                        ) {
                            FilterChip(
                                selected = state.categoryId == null,
                                onClick = { viewModel.selectCategory(null) },
                                label = { Text("همهٔ دسته‌ها", maxLines = 1) }
                            )
                            state.categories.sortedBy { state.categoryPath(it.id) }.forEach { category ->
                                FilterChip(
                                    selected = state.categoryId == category.id,
                                    onClick = { viewModel.selectCategory(category.id) },
                                    label = {
                                        Text(
                                            "› ".repeat((state.categoryDepth(category.id) - 1).coerceAtLeast(0)) +
                                                "${category.name} (${category.count})",
                                            maxLines = 1
                                        )
                                    }
                                )
                            }
                        }
                        state.categoryId?.let { id ->
                            state.categories.firstOrNull { it.id == id }?.let { category ->
                                TextButton(onClick = { filtersOpen = false; deleteCategory = category }) {
                                    Text("حذف دسته «${category.name}»")
                                }
                            }
                        }
                    }
                }
            },
            confirmButton = {
                TextButton(onClick = { filtersOpen = false }) {
                    Text("نمایش ${state.visibleQuestions.size} سؤال")
                }
            },
            dismissButton = {
                TextButton(
                    onClick = {
                        viewModel.setQuery("")
                        viewModel.selectDifficulty(null)
                        viewModel.selectCategory(null)
                    }
                ) { Text("پاک‌کردن فیلترها") }
            }
        )
    }

    // V263 — پنجرهٔ تمام‌صفحهٔ بانک مدرسه
    if (state.schoolOpen) {
        androidx.compose.ui.window.Dialog(
            onDismissRequest = { viewModel.openSchoolBank(false) },
            properties = androidx.compose.ui.window.DialogProperties(usePlatformDefaultWidth = false)
        ) {
            Surface(Modifier.fillMaxSize(), color = MaterialTheme.colorScheme.background) {
                Column(Modifier.fillMaxSize().padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                        Text("بانک مدرسه", style = MaterialTheme.typography.titleMedium, modifier = Modifier.weight(1f))
                        TextButton(onClick = viewModel::loadSchoolBank) { Text("به‌روزرسانی") }
                        TextButton(onClick = { viewModel.openSchoolBank(false) }) { Text("بستن") }
                    }
                    Text(
                        "سؤال‌هایی که همکاران هم‌مدرسهٔ شما به اشتراک گذاشته‌اند. برای اشتراک سؤال‌های خودتان، در کارت سؤال «اشتراک با مدرسه» را روشن کنید.",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    if (state.schoolLoading || state.actionLoading) CircularProgressIndicator()
                    state.message?.let { Text(it, color = MaterialTheme.colorScheme.primary) }
                    state.error?.let { Text(it, color = MaterialTheme.colorScheme.error) }
                    LazyColumn(Modifier.fillMaxSize(), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        if (!state.schoolLoading && state.schoolItems.isEmpty()) item { Text("هنوز سؤال اشتراکی در مدرسهٔ شما ثبت نشده است.") }
                        items(state.schoolItems, key = { it.id }) { item ->
                            SchoolBankCard(item = item, onCopy = { viewModel.copyFromSchool(item.id) })
                        }
                    }
                }
            }
        }
    }

    if (state.referenceOpen) {
        ReferenceBankDialog(
            state = state,
            viewModel = viewModel,
            onAdd = onUseInExam,
            onDismiss = { viewModel.openReferenceBank(false) }
        )
    }

    if (newCategory) {
        var name by remember { mutableStateOf("") }
        // V358 — والد اختیاری؛ فقط دسته‌هایی که جا برای فرزند دارند
        var parent by remember { mutableStateOf<Long?>(null) }
        val parents = state.categories.filter { state.categoryDepth(it.id) < BankPicker.MAX_DEPTH }
            .sortedBy { state.categoryPath(it.id) }
        AlertDialog(
            onDismissRequest = { newCategory = false },
            title = { Text("دسته جدید") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(name, { name = it.take(100) }, label = { Text("نام دسته") })
                    Text("سه سطح: درس، فصل، مبحث.", style = MaterialTheme.typography.bodySmall)
                    FilterChip(
                        selected = parent == null,
                        onClick = { parent = null },
                        label = { Text("سطح اول (درس)") }
                    )
                    parents.forEach { c ->
                        FilterChip(
                            selected = parent == c.id,
                            onClick = { parent = c.id },
                            label = { Text("زیرِ " + state.categoryPath(c.id)) }
                        )
                    }
                }
            },
            confirmButton = {
                Button(
                    onClick = { viewModel.addCategory(name, parent); newCategory = false },
                    enabled = name.isNotBlank()
                ) { Text("ساخت") }
            },
            dismissButton = { TextButton(onClick = { newCategory = false }) { Text("انصراف") } }
        )
    }

    deleteCategory?.let { category ->
        AlertDialog(
            onDismissRequest = { deleteCategory = null },
            title = { Text("حذف دسته") },
            text = { Text("دسته «${category.name}» چگونه حذف شود؟") },
            confirmButton = {
                Column {
                    Button(onClick = {
                        viewModel.deleteCategory(category.id, false)
                        deleteCategory = null
                    }) { Text("دسته حذف شود؛ سؤال‌ها بمانند") }
                    TextButton(onClick = {
                        viewModel.deleteCategory(category.id, true)
                        deleteCategory = null
                    }) { Text("سؤال‌های بدون دسته دیگر هم حذف شوند") }
                }
            },
            dismissButton = { TextButton(onClick = { deleteCategory = null }) { Text("انصراف") } }
        )
    }

    editing?.let { item ->
        BankQuestionEditorDialog(
            item = item,
            categories = state.categories,
            onDismiss = { editing = null },
            onSave = { question, subject, categoryIds ->
                viewModel.updateQuestion(item, question, subject, categoryIds)
                editing = null
            }
        )
    }

    deleting?.let { item ->
        AlertDialog(
            onDismissRequest = { deleting = null },
            title = { Text("حذف سؤال") },
            text = { Text("این سؤال از بانک حذف شود؟ این کار به آزمون‌های قبلی آسیبی نمی‌زند.") },
            confirmButton = {
                Button(onClick = { viewModel.deleteQuestion(item.id); deleting = null }) { Text("حذف") }
            },
            dismissButton = { TextButton(onClick = { deleting = null }) { Text("انصراف") } }
        )
    }
}

@Composable
private fun BankQuestionEditorDialog(
    item: BankQuestionOption,
    categories: List<BankCategoryOption>,
    onDismiss: () -> Unit,
    onSave: (QuestionDraft, String, Set<Long>) -> Unit
) {
    var question by remember(item.id) { mutableStateOf(item.question) }
    var subject by remember(item.id) { mutableStateOf(item.subject.orEmpty()) }
    var selectedCategories by remember(item.id) { mutableStateOf(item.categoryIds) }
    var score by remember(item.id) { mutableStateOf(item.question.score.toString()) }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("ویرایش سؤال بانک") },
        text = {
            LazyColumn(
                Modifier.heightIn(max = 560.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                item {
                    Text("نوع سؤال: ${question.type.faLabel()}")
                    OutlinedTextField(
                        value = subject,
                        onValueChange = { subject = it.take(250) },
                        label = { Text("درس") },
                        modifier = Modifier.fillMaxWidth()
                    )
                    OutlinedTextField(
                        value = question.text,
                        onValueChange = { question = question.copy(text = it.take(10_000)) },
                        label = { Text("متن سؤال") },
                        minLines = 3,
                        modifier = Modifier.fillMaxWidth()
                    )
                    OutlinedTextField(
                        value = score,
                        onValueChange = { score = it.filter { c -> c.isDigit() || c == '.' }.take(8) },
                        label = { Text("بارم") }
                    )
                }
                item { TypeSpecificBankFields(question) { question = it } }
                if (categories.isNotEmpty()) {
                    item {
                        Text("دسته‌ها")
                        categories.forEach { category ->
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Checkbox(
                                    checked = category.id in selectedCategories,
                                    onCheckedChange = { checked ->
                                        selectedCategories = if (checked) {
                                            selectedCategories + category.id
                                        } else {
                                            selectedCategories - category.id
                                        }
                                    }
                                )
                                Text(category.name)
                            }
                        }
                    }
                }
            }
        },
        confirmButton = {
            Button(
                onClick = {
                    onSave(
                        question.copy(score = score.toDoubleOrNull()?.coerceAtLeast(0.0) ?: question.score),
                        subject,
                        selectedCategories
                    )
                },
                enabled = question.text.isNotBlank()
            ) { Text("ذخیره تغییرات") }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("انصراف") } }
    )
}

@Composable
private fun TypeSpecificBankFields(
    question: QuestionDraft,
    onChange: (QuestionDraft) -> Unit
) {
    when (question.type) {
        QuestionType.MULTIPLE_CHOICE -> Column(verticalArrangement = Arrangement.spacedBy(5.dp)) {
            question.options.forEachIndexed { index, option ->
                Row(verticalAlignment = Alignment.CenterVertically) {
                    RadioButton(
                        selected = question.correctIndex == index,
                        onClick = { onChange(question.copy(correctIndex = index)) }
                    )
                    OutlinedTextField(
                        value = option,
                        onValueChange = { value ->
                            onChange(question.copy(options = question.options.toMutableList().also { it[index] = value }))
                        },
                        label = { Text("گزینه ${index + 1}") },
                        modifier = Modifier.weight(1f)
                    )
                }
            }
        }
        QuestionType.TRUE_FALSE -> Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            FilterChip(
                selected = question.expectedText == "true",
                onClick = { onChange(question.copy(expectedText = "true")) },
                label = { Text("صحیح") }
            )
            FilterChip(
                selected = question.expectedText == "false",
                onClick = { onChange(question.copy(expectedText = "false")) },
                label = { Text("غلط") }
            )
        }
        QuestionType.FILL_BLANK -> Column {
            OutlinedTextField(
                value = question.expectedText,
                onValueChange = { onChange(question.copy(expectedText = it)) },
                label = { Text("پاسخ‌های قابل قبول با |") },
                modifier = Modifier.fillMaxWidth()
            )
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text("حساس به حروف", Modifier.weight(1f))
                Switch(
                    checked = question.caseSensitive,
                    onCheckedChange = { onChange(question.copy(caseSensitive = it)) }
                )
            }
        }
        QuestionType.NUMERIC -> Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            OutlinedTextField(
                value = question.expectedNumber,
                onValueChange = { onChange(question.copy(expectedNumber = it)) },
                label = { Text("پاسخ عددی") },
                modifier = Modifier.weight(1f)
            )
            OutlinedTextField(
                value = question.tolerance,
                onValueChange = { onChange(question.copy(tolerance = it)) },
                label = { Text("تلورانس") },
                modifier = Modifier.weight(1f)
            )
        }
        QuestionType.MATCHING -> {
            Text("متن و جفت‌های matching حفظ می‌شوند؛ ویرایش ساختاری کامل پس از افزودن به آزمون انجام می‌شود.")
        }
        QuestionType.ESSAY -> Text("سؤال تشریحی پاسخ کلیدی اجباری ندارد.")
    }
}

private fun QuestionType.faLabel(): String = when (this) {
    QuestionType.ESSAY -> "تشریحی"
    QuestionType.MULTIPLE_CHOICE -> "چندگزینه‌ای"
    QuestionType.TRUE_FALSE -> "صحیح/غلط"
    QuestionType.FILL_BLANK -> "جای خالی"
    QuestionType.NUMERIC -> "عددی"
    QuestionType.MATCHING -> "جورکردنی"
}

/** V257 — کارت سؤال بانک (اپ) هم‌طرح کارت‌های سایت: سربرگ چیپ‌ها، متن با فرمول، گزینه‌ها، دسته‌ها، اقدام‌ها. */
@Composable
private fun BankQuestionCard(
    item: BankQuestionOption,
    onUse: () -> Unit,
    onEdit: () -> Unit,
    onDelete: () -> Unit,
    onShare: ((Boolean) -> Unit)? = null // V263
) {
    val q = item.question
    // V259 — کارت فشرده: نوع/بارم، عنوان آزمون و درس؛ محتوای سؤال فقط با آیکن چشم (پنجره) نمایش داده می‌شود.
    var preview by remember(item.id) { mutableStateOf(false) }
    NeumorphicPanel(
        modifier = Modifier.fillMaxWidth(),
        radius = 22.dp,
        depth = 9.dp,
        contentPadding = androidx.compose.foundation.layout.PaddingValues(14.dp)
    ) {
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Row(
                Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(6.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                BankChip(q.type.faLabel(), accent = true)
                BankChip("بارم ${q.score}")
                androidx.compose.foundation.layout.Spacer(Modifier.weight(1f))
                IconButton(onClick = { preview = true }, modifier = Modifier.size(36.dp)) {
                    Icon(
                        Icons.Outlined.Visibility,
                        contentDescription = "نمایش محتوای سؤال",
                        tint = MaterialTheme.colorScheme.primary
                    )
                }
            }
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                Column(Modifier.weight(1f)) {
                    Text("عنوان آزمون", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    Text(item.examTitle.orEmpty().ifBlank { "—" }, style = MaterialTheme.typography.bodyMedium, maxLines = 1)
                }
                Column(Modifier.weight(1f)) {
                    Text("درس", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    Text(item.subject.orEmpty().ifBlank { "بدون درس" }, style = MaterialTheme.typography.bodyMedium, maxLines = 1)
                }
            }
            if (item.categoryNames.isNotEmpty()) {
                Row(horizontalArrangement = Arrangement.spacedBy(5.dp)) {
                    item.categoryNames.take(4).forEach { BankChip(it) }
                }
            }
            HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
            FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                Button(onClick = onUse) { Text("افزودن به آزمون", maxLines = 1) }
                OutlinedButton(onClick = onEdit) { Text("ویرایش", maxLines = 1) }
                TextButton(onClick = onDelete) { Text("حذف", color = MaterialTheme.colorScheme.error) }
            }
            // V263 — اشتراک با همکاران هم‌مدرسه
            if (onShare != null) {
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                    Text("اشتراک با مدرسه", style = MaterialTheme.typography.bodySmall, modifier = Modifier.weight(1f))
                    androidx.compose.material3.Switch(
                        checked = item.shared,
                        onCheckedChange = { onShare(it) },
                        modifier = Modifier.semantics { contentDescription = "اشتراک با مدرسه" }
                    )
                }
            }
        }
    }
    if (preview) {
        AlertDialog(
            onDismissRequest = { preview = false },
            title = { Text(q.type.faLabel() + " — بارم ${q.score}") },
            confirmButton = { TextButton(onClick = { preview = false }) { Text("بستن") } },
            text = { BankQuestionContent(q) }
        )
    }
}

/** V263 — کارت سؤال بانک مدرسه: نوع/بارم/درس، نام همکار، چشم، «افزودن» (غیرفعال اگر قبلاً کپی شده). */
@Composable
private fun SchoolBankCard(item: ir.exam.app.ui.builder.SchoolBankItem, onCopy: () -> Unit) {
    val q = item.question
    var preview by remember(item.id) { mutableStateOf(false) }
    NeumorphicPanel(
        modifier = Modifier.fillMaxWidth(),
        radius = 22.dp,
        depth = 9.dp,
        contentPadding = androidx.compose.foundation.layout.PaddingValues(14.dp)
    ) {
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
                BankChip(q.type.faLabel(), accent = true)
                BankChip("بارم ${q.score}")
                androidx.compose.foundation.layout.Spacer(Modifier.weight(1f))
                IconButton(onClick = { preview = true }, modifier = Modifier.size(36.dp)) {
                    Icon(Icons.Outlined.Visibility, contentDescription = "نمایش محتوای سؤال", tint = MaterialTheme.colorScheme.primary)
                }
            }
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                Column(Modifier.weight(1f)) {
                    Text("همکار", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    Text(item.teacher.ifBlank { "—" }, style = MaterialTheme.typography.bodyMedium, maxLines = 1)
                }
                Column(Modifier.weight(1f)) {
                    Text("درس", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    Text(item.subject.orEmpty().ifBlank { "بدون درس" }, style = MaterialTheme.typography.bodyMedium, maxLines = 1)
                }
            }
            NativeMathText(q.text.ifBlank { "بدون متن" }, maxLines = 2)
            HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
                Button(onClick = onCopy, enabled = !item.already) { Text(if (item.already) "در بانک شما هست" else "افزودن به بانک من") }
            }
        }
    }
    if (preview) {
        AlertDialog(
            onDismissRequest = { preview = false },
            title = { Text(q.type.faLabel() + " — بارم ${q.score}") },
            confirmButton = { TextButton(onClick = { preview = false }) { Text("بستن") } },
            text = { BankQuestionContent(q) }
        )
    }
}

/** V259 — محتوای کامل سؤال بانک (متن با فرمول/شکل، گزینه‌ها، جورکردنی، پاسخ) در پنجرهٔ چشم. */
@Composable
internal fun BankQuestionContent(q: QuestionDraft) {
    Column(
        Modifier.verticalScroll(rememberScrollState()),
        verticalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        NativeMathText(q.text.ifBlank { "بدون متن" })
        val letters = listOf("الف", "ب", "ج", "د", "هـ", "و", "ز", "ح")
        when (q.type) {
            QuestionType.MULTIPLE_CHOICE -> q.options.forEachIndexed { index, option ->
                val correct = q.correctIndex == index
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.Top) {
                    Text(
                        (if (correct) "✓ " else "") + letters.getOrElse(index) { "${index + 1}" } + ")",
                        style = MaterialTheme.typography.bodySmall,
                        color = if (correct) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    NativeMathText(option.ifBlank { "—" }, modifier = Modifier.weight(1f))
                }
                // V360.8 — تصویر اختصاصی همین گزینه.
                q.optionImages.orEmpty().getOrNull(index)?.let { url ->
                    AsyncImage(
                        model = url,
                        contentDescription = "تصویر گزینه",
                        modifier = Modifier.fillMaxWidth().heightIn(max = 180.dp).padding(vertical = 4.dp),
                        contentScale = androidx.compose.ui.layout.ContentScale.Fit
                    )
                }
            }
            QuestionType.MATCHING -> {
                val n = maxOf(q.matchingLeft.size, q.matchingRight.size)
                for (i in 0 until n) {
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.Top) {
                        NativeMathText(q.matchingLeft.getOrNull(i).orEmpty().ifBlank { "—" }, modifier = Modifier.weight(1f))
                        Text("↔", style = MaterialTheme.typography.bodySmall)
                        NativeMathText(q.matchingRight.getOrNull(i).orEmpty().ifBlank { "—" }, modifier = Modifier.weight(1f))
                    }
                }
            }
            QuestionType.TRUE_FALSE -> Text(
                "پاسخ: " + when (q.expectedText) { "true" -> "صحیح"; "false" -> "غلط"; else -> "—" },
                style = MaterialTheme.typography.bodySmall
            )
            QuestionType.FILL_BLANK -> if (q.expectedText.isNotBlank()) Text("پاسخ‌های قابل قبول: ${q.expectedText}", style = MaterialTheme.typography.bodySmall)
            QuestionType.NUMERIC -> if (q.expectedNumber.isNotBlank()) Text("پاسخ عددی: ${q.expectedNumber}", style = MaterialTheme.typography.bodySmall)
            QuestionType.ESSAY -> Unit
        }
    }
}

@Composable
internal fun BankChip(text: String, accent: Boolean = false) {
    Surface(
        shape = RoundedCornerShape(999.dp),
        color = if (accent) MaterialTheme.colorScheme.primary.copy(alpha = 0.12f) else MaterialTheme.colorScheme.surfaceVariant,
        contentColor = if (accent) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurfaceVariant
    ) {
        Text(text, style = MaterialTheme.typography.labelSmall, modifier = Modifier.padding(horizontal = 9.dp, vertical = 3.dp), maxLines = 1)
    }
}
