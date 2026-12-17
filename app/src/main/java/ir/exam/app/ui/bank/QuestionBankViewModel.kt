package ir.exam.app.ui.bank

import ir.exam.app.core.cache.SessionCache
import ir.exam.app.core.ui.PullRefreshGate
import ir.exam.app.core.network.UserFacingError
import android.content.Context
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import ir.exam.app.data.repository.SupabaseExamBuilderRepository
import ir.exam.app.data.repository.ReferenceBankRepository
import ir.exam.app.domain.bank.BankPicker
import ir.exam.app.domain.bank.ReferenceBankSelectionPolicy
import ir.exam.app.domain.bank.ReferenceBankContract
import ir.exam.app.domain.bank.ReferenceBankQuestion
import ir.exam.app.domain.bank.ReferenceBankMedia
import ir.exam.app.domain.bank.ReferenceBankRow
import ir.exam.app.ui.builder.BankCategoryOption
import ir.exam.app.ui.builder.BankQuestionOption
import ir.exam.app.ui.builder.QuestionDraft
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import kotlinx.coroutines.Job
import kotlinx.coroutines.cancel
import ir.exam.app.domain.bank.ReferenceBankFilterFacets
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.ensureActive
import kotlin.coroutines.coroutineContext

data class QuestionBankUiState(
    val loading: Boolean = true,
    val refreshing: Boolean = false, // V227 — فقط برای نشانگر «کشیدن برای بازخوانی»
    val actionLoading: Boolean = false,
    val questions: List<BankQuestionOption> = emptyList(),
    val categories: List<BankCategoryOption> = emptyList(),
    val query: String = "",
    val categoryId: Long? = null,
    // V358 — پالایش دشواری؛ null یعنی همهٔ سطح‌ها، صفر یعنی تعیین‌نشده‌ها
    val difficulty: Int? = null,
    val message: String? = null,
    val error: String? = null,
    // V263 — بانک مدرسه
    val schoolOpen: Boolean = false,
    val schoolLoading: Boolean = false,
    val schoolItems: List<ir.exam.app.ui.builder.SchoolBankItem> = emptyList(),
    // V360 — بانک مرجع، فقط‌خواندنی از روی فضای ابری
    val referenceOpen: Boolean = false,
    /** V360.5 — صفر یعنی «همهٔ پایه ها»؛ پیش‌فرض همهٔ کشوها روی «همه» است. */
    val referenceGrade: Int = 0,
    val referenceTrack: String = "",
    val referenceSubject: String = "",
    val referenceChapter: String = "",
    val referenceType: String = "",
    val referenceDifficulty: Int? = null,
    /** V369 — «همه» (خالی)، «1» = با تصویر، «0» = بدون تصویر. */
    val referenceImageFilter: String = "",
    val referenceQuery: String = "",
    val referencePage: Int = 0,
    val referencePageSize: Int = ReferenceBankContract.PAGE_SIZE,
    val referenceRows: List<ReferenceBankRow> = emptyList(),
    val referenceLoading: Boolean = false,
    val referenceError: String? = null,
    val referencePreview: ReferenceBankQuestion? = null,
    val referenceDetails: Map<Long, ReferenceBankQuestion> = emptyMap(),
    val referenceDetailsLoading: Boolean = false,
    val referenceDetailsError: String? = null,
    val referenceAnswerOverrides: Map<Long, Boolean> = emptyMap(),
    // V360.5 — پنجرهٔ کشویی و افزودن گروهی
    val referenceResultsOpen: Boolean = false,
    val referenceIncludeAnswer: Boolean = true,
    val referencePicked: Set<Long> = emptySet(),
    val referenceCatalogMissing: Boolean = false,
    val referenceLoadedNote: String? = null
) {

    /** پالایش محلی؛ پس از تأیید فیلتر، محتوای شارد پایه خودکار بارگیری می‌شود. */
    val referenceFiltered: List<ReferenceBankRow>
        get() = referenceRows.filter { r ->
            ReferenceBankSelectionPolicy.isSelectable(r.id, r.grade, referenceGrade) &&
                (referenceGrade == 0 || r.grade == referenceGrade) &&
                ReferenceBankContract.rowMatchesTrack(r, referenceTrack) &&
                (referenceSubject.isBlank() || r.subject.trim() == referenceSubject) &&
                (referenceChapter.isBlank() || r.chapter.trim() == referenceChapter) &&
                (referenceType.isBlank() || r.typeFa == referenceType) &&
                (referenceDifficulty == null || r.difficulty == referenceDifficulty) &&
                // V369 — «با تصویر / بدون تصویر»
                // V377 — «با تصویر» یعنی تصویر صورت سؤال؛ تصویر گزینه شمرده نمی‌شود.
                (referenceImageFilter.isBlank() ||
                    if (referenceImageFilter == "1") r.hasQuestionImage()
                    else !r.hasQuestionImage()) &&
                (referenceQuery.isBlank() || r.text.contains(referenceQuery, ignoreCase = true) ||
                    referenceDetails[r.id]?.let { q ->
                        (q.displayText + " " + q.options.joinToString(" ")).contains(referenceQuery, ignoreCase = true)
                    } == true)
        }

    val referencePages: Int
        get() = ((referenceFiltered.size + referencePageSize - 1) / referencePageSize).coerceAtLeast(1)

    val referencePageRows: List<ReferenceBankRow>
        get() = referenceFiltered.drop(referencePage * referencePageSize).take(referencePageSize)

    /** V360.5 — رشته فقط از پایهٔ ۱۰ به بعد دیده می شود. */
    val referenceTracksVisible: Boolean
        get() = referenceGrade >= ReferenceBankContract.TRACK_MIN_GRADE

    private val referenceOptionRows: List<ReferenceBankRow>
        get() = if (referenceRows.isEmpty()) ReferenceBankFilterFacets.rows else referenceRows

    val referenceTrackOptions: List<String>
        get() = if (!referenceTracksVisible) emptyList() else referenceOptionRows.filter { ReferenceBankSelectionPolicy.isSelectable(it.id, it.grade, referenceGrade) }
            .asSequence().filter { it.grade == referenceGrade }
            .flatMap { ReferenceBankContract.rowTracks(it).asSequence() }.filter { it.isNotBlank() }
            .distinct().sorted().toList()

    /** فقط نام درس‌های موجود در دادهٔ همان پایه و رشته. */
    val referenceSubjectOptions: List<String>
        get() {
            if (referenceGrade == 0) return emptyList()
            return referenceOptionRows.filter { ReferenceBankSelectionPolicy.isSelectable(it.id, it.grade, referenceGrade) }
                .filter { it.grade == referenceGrade && ReferenceBankContract.rowMatchesTrack(it, referenceTrack) }
                .map { it.subject.trim() }.filter { it.isNotBlank() }.distinct().sorted()
        }

    /** فصلها فقط پس از انتخاب درس پر میشوند. */
    val referenceChapterOptions: List<String>
        get() {
            if (referenceSubject.isBlank()) return emptyList()
            return referenceOptionRows.filter { ReferenceBankSelectionPolicy.isSelectable(it.id, it.grade, referenceGrade) }
                .filter { (referenceGrade == 0 || it.grade == referenceGrade) && ReferenceBankContract.rowMatchesTrack(it, referenceTrack) }
                .filter { it.subject.trim() == referenceSubject }
                .map { it.chapter.trim() }.filter { it.isNotBlank() }.distinct().sorted()
        }

    /** نوع سؤال و دشواری به پایه وابسته نیستند؛ همیشه همهٔ گزینه ها را دارند. */
    val referenceTypeOptions: List<String>
        get() {
            val base = listOf("تستی", "تشریحی", "جایخالی", "صحیح/غلط", "دستهبندی", "مرتبسازی", "کوتاهپاسخ")
            val fromRows = referenceOptionRows.filter { ReferenceBankSelectionPolicy.isSelectable(it.id, it.grade, referenceGrade) }.map { it.typeFa }.filter { it.isNotBlank() }
            return (base + fromRows).distinct().sorted()
        }

    val referencePickedCount: Int
        get() = referencePicked.count { id ->
            ReferenceBankSelectionPolicy.isSelectable(id, referenceRows.firstOrNull { it.id == id }?.grade ?: 0, referenceGrade)
        }

    /** V358 — همان منطق سایت؛ انتخاب یک فصل، زیرمجموعه‌هایش را هم می‌گیرد. */
    val visibleQuestions: List<BankQuestionOption>
        get() {
            val allowed = BankPicker.filterItems(
                questions.map { it.toPickerItem() },
                categories.map { BankPicker.Category(it.id.toString(), it.name, it.parentId?.toString()) },
                BankPicker.FilterOpts(
                    text = query,
                    categoryId = categoryId?.toString(),
                    difficulty = difficulty
                )
            ).map { it.id }.toSet()
            return questions.filter { it.id.toString() in allowed }
        }

    /** مسیر کامل دسته برای نمایش در پالایشگر. */
    fun categoryPath(id: Long): String =
        BankPicker.categoryPath(categories.map { BankPicker.Category(it.id.toString(), it.name, it.parentId?.toString()) }, id.toString())

    fun categoryDepth(id: Long): Int =
        BankPicker.depthOf(categories.map { BankPicker.Category(it.id.toString(), it.name, it.parentId?.toString()) }, id.toString())
}

/** V358 — پل میان مدل بانک و پیمانهٔ مشترک انتخاب. */
internal fun BankQuestionOption.toPickerItem(): BankPicker.Item = BankPicker.Item(
    id = id.toString(),
    subject = subject.orEmpty(),
    text = question.text,
    topic = question.topic,
    difficulty = question.difficulty,
    grade = question.grade,
    catIds = categoryIds.map { it.toString() }
)

/** V214 — بستهٔ حافظهٔ موقت بانک سؤال */
private data class BankCache(val questions: List<BankQuestionOption>, val categories: List<BankCategoryOption>)
private const val CACHE_KEY = "bank.snapshot"

class QuestionBankViewModel(
    context: Context,
    private val repository: SupabaseExamBuilderRepository =
        SupabaseExamBuilderRepository(context.applicationContext),
    // V370 — کش دیسکی شاردها در cacheDir؛ بدون آن هر باز کردن بانک همه‌چیز را از نو می‌گرفت.
    private val referenceRepository: ReferenceBankRepository =
        ReferenceBankRepository(cacheDir = context.applicationContext.cacheDir),
    private val loadPersonalOnInit: Boolean = true
) : ViewModel() {
    private val _state = MutableStateFlow(QuestionBankUiState())
    private val referenceQuestionCache = mutableMapOf<Int, Map<String, ReferenceBankQuestion>>()
    /** V389 — زنجیرهٔ گرم‌شدن تدریجی صفحات؛ با تغییر فیلتر/پایه باطل می‌شود. */
    private var referenceWarmJob: Job? = null
    private var referenceWarmGeneration = 0
    val state = _state.asStateFlow()

    init { if (loadPersonalOnInit) load() }

    /** Standalone reference host owns this VM; no personal-bank RPC or work after dismissal. */
    fun closeReferenceSession() { viewModelScope.cancel() }

    // V227 — بازخوانی با کشیدن صفحه: پرچم جداگانهٔ refreshing (نه loading که با حافظهٔ موقت false می‌ماند و نه actionLoading)؛
    // یک بازخوانی هم‌زمان، حداقل ۵۰۰ms نمایش تا نشانگر Material3 بین حالت‌ها گیر نکند.
    // V229 — منطق مشترک در PullRefreshGate (تست واحد V229_PullRefreshGateTest)
    private val refreshGate = PullRefreshGate(viewModelScope)
    fun refresh() {
        refreshGate.run({ r -> _state.update { it.copy(refreshing = r) } }) { load().join() }
    }

    fun load() = viewModelScope.launch {
        // V214 — بانک قبلی (حافظهٔ موقت) فوراً نشان داده می‌شود؛ نسخهٔ تازه جایگزین می‌شود.
        val cached = SessionCache.get<BankCache>(CACHE_KEY)
        _state.update { it.copy(loading = cached == null, questions = cached?.questions ?: it.questions, categories = cached?.categories ?: it.categories, error = null) }
        repository.refreshBank()
            .onSuccess { snapshot ->
                SessionCache.put(CACHE_KEY, BankCache(snapshot.questions, snapshot.categories))
                _state.update {
                    it.copy(
                        loading = false,
                        questions = snapshot.questions,
                        categories = snapshot.categories
                    )
                }
            }
            .onFailure { error ->
                _state.update { it.copy(loading = false, error = if (cached == null) safeBankError(error) else null) }
            }
    }

    fun setQuery(value: String) {
        _state.update { it.copy(query = value.take(200), error = null) }
    }

    fun selectCategory(id: Long?) {
        _state.update { it.copy(categoryId = id, error = null) }
    }

    /** V358 — null یعنی همهٔ سطح‌ها. */
    fun selectDifficulty(level: Int?) {
        _state.update { it.copy(difficulty = level?.takeIf { d -> d in 0..4 }, error = null) }
    }

    fun addCategory(name: String, parentId: Long? = null) = action("دسته ساخته شد.") {
        repository.addBankCategory(name, parentId).getOrThrow()
    }

    /** V358 — جابه‌جایی دسته؛ سرور حلقه و سرریز ژرفا را رد می‌کند. */
    fun moveCategory(id: Long, parentId: Long?) = action("دسته جابه‌جا شد.") {
        repository.moveBankCategory(id, parentId).getOrThrow()
    }

    fun deleteCategory(id: Long, deleteQuestions: Boolean) = action("دسته حذف شد.") {
        repository.deleteBankCategory(id, deleteQuestions).getOrThrow()
    }

    fun updateQuestion(
        item: BankQuestionOption,
        question: QuestionDraft,
        subject: String,
        categoryIds: Set<Long>
    ) = action("سؤال بانک بروزرسانی شد.") {
        repository.updateBankQuestion(item.id, question, subject, categoryIds, examTitle = item.examTitle).getOrThrow()
    }

    fun deleteQuestion(id: Long) = action("سؤال از بانک حذف شد.") {
        repository.deleteFromBank(id).getOrThrow()
    }

    /** V263 — اشتراک سؤال با همکاران هم‌مدرسه */
    fun setShared(id: Long, shared: Boolean) = action(if (shared) "سؤال با همکاران مدرسه به اشتراک گذاشته شد." else "اشتراک سؤال برداشته شد.") {
        repository.setBankShared(id, shared).getOrThrow()
    }

    /** V263 — باز/بسته کردن بانک مدرسه و بارگذاری سؤال‌های اشتراکی همکاران */
    fun openSchoolBank(open: Boolean) {
        _state.update { it.copy(schoolOpen = open, error = null) }
        if (open) loadSchoolBank()
    }

    fun loadSchoolBank() = viewModelScope.launch {
        _state.update { it.copy(schoolLoading = true) }
        repository.schoolBank()
            .onSuccess { items -> _state.update { it.copy(schoolLoading = false, schoolItems = items) } }
            .onFailure { error -> _state.update { it.copy(schoolLoading = false, error = safeBankError(error)) } }
    }

    fun copyFromSchool(id: Long) = action("سؤال به بانک شما افزوده شد.") {
        repository.copyFromSchoolBank(id).getOrThrow()
        repository.schoolBank().onSuccess { items -> _state.update { it.copy(schoolItems = items) } }
    }

    // ------------------------------------------------------------------
    // V360 — بانک مرجع
    // ------------------------------------------------------------------

    fun openReferenceBank(open: Boolean) {
        invalidateReferenceWarm()
        _state.update {
            it.copy(
                referenceOpen = open,
                referenceError = null,
                referenceResultsOpen = if (open) false else it.referenceResultsOpen
            )
        }
        // V424: all filter options are local; fetch only after confirmation.
    }

    /** V390 — هر تغییر فیلتر، پیش‌بارگذاری «یک صفحه جلوتر» را باطل می‌کند. */
    private fun invalidateReferenceWarm() {
        referenceWarmGeneration++
        referenceWarmJob?.cancel()
        referenceWarmJob = null
        referenceCatalogGeneration++
        referenceCatalogJob?.cancel()
        referenceDetailsJob?.cancel()
        _state.update { it.copy(referenceLoading = false, referenceDetailsLoading = false) }
    }

    fun setReferenceGrade(grade: Int) {
        val g = grade.coerceIn(0, ReferenceBankContract.MAX_GRADE)
        invalidateReferenceWarm()
        _state.update {
            it.copy(
                referenceGrade = g,
                referenceTrack = "",
                referenceSubject = "",
                referenceChapter = "",
                referencePage = 0,
                referenceRows = emptyList(),
                referenceDetails = emptyMap(),
                referenceDetailsError = null,
                referenceAnswerOverrides = emptyMap(),
                referencePicked = emptySet(),
                referenceCatalogMissing = false,
                referenceLoadedNote = null,
                referenceError = null
            )
        }
        referenceCatalogLoadedGrade = null
    }

    fun setReferenceTrack(value: String) {
        invalidateReferenceWarm()
        _state.update {
            it.copy(referenceTrack = value, referenceSubject = "", referenceChapter = "", referencePage = 0)
        }
    }

    fun setReferenceSubject(value: String) {
        invalidateReferenceWarm()
        _state.update { it.copy(referenceSubject = value, referenceChapter = "", referencePage = 0) }
    }

    fun setReferenceChapter(value: String) {
        invalidateReferenceWarm()
        _state.update { it.copy(referenceChapter = value, referencePage = 0) }
    }
    fun setReferenceType(value: String) {
        invalidateReferenceWarm()
        _state.update { it.copy(referenceType = value, referencePage = 0) }
    }
    fun setReferenceDifficulty(value: Int?) {
        invalidateReferenceWarm()
        _state.update { it.copy(referenceDifficulty = value, referencePage = 0) }
    }
    fun setReferenceImageFilter(value: String) {
        invalidateReferenceWarm()
        _state.update { it.copy(referenceImageFilter = value, referencePage = 0) }
    }
    fun setReferenceQuery(value: String) = _state.update { it.copy(referenceQuery = value.take(200), referencePage = 0) }
    fun setReferencePageSize(value: Int) {
        invalidateReferenceWarm()
        _state.update { it.copy(referencePageSize = value.coerceIn(10, 100), referencePage = 0) }
    }
    fun nextReferencePage() {
        _state.update { it.copy(referencePage = (it.referencePage + 1).coerceAtMost(it.referencePages - 1)) }
        loadReferenceQuestionDetails()
    }
    fun prevReferencePage() {
        _state.update { it.copy(referencePage = (it.referencePage - 1).coerceAtLeast(0)) }
        loadReferenceQuestionDetails()
    }

    fun setReferenceIncludeAnswer(value: Boolean) = _state.update { it.copy(referenceIncludeAnswer = value) }

    fun toggleReferenceAnswer(id: Long) = _state.update { st ->
        val included = st.referenceAnswerOverrides[id] ?: st.referenceIncludeAnswer
        st.copy(referenceAnswerOverrides = st.referenceAnswerOverrides + (id to !included))
    }

    fun referenceAnswerIncluded(id: Long): Boolean =
        _state.value.referenceAnswerOverrides[id] ?: _state.value.referenceIncludeAnswer

    /** V360.5 — آیکن فیلتر، همان پنجرهٔ کشویی را برمیگرداند. */
    fun openReferenceFilter() {
        invalidateReferenceWarm()
        _state.update { it.copy(referenceResultsOpen = false) }
    }

    /** V390 — تأیید فیلتر: صفحهٔ اول بلافاصله؛ فقط یک صفحه جلوتر پیش‌بارگذاری می‌شود. */
    fun applyReferenceFilter() {
        invalidateReferenceWarm()
        _state.update { it.copy(referenceResultsOpen = true, referencePage = 0, referenceError = null) }
        if (referenceCatalogLoadedGrade == _state.value.referenceGrade) loadReferenceQuestionDetails()
        else loadReferenceCatalog()
    }

    /** V389 — بارگذاری جزئیات یک صفحه؛ پایه‌های همان صفحه هم‌زمان خوانده می‌شوند. */
    private suspend fun loadReferencePageDetails(pageIndex: Int, foreground: Boolean): Boolean {
        val snapshot = _state.value
        val generation = referenceWarmGeneration
        if (!snapshot.referenceResultsOpen || snapshot.referenceLoading) return false
        // V369 — فقط پایه‌های همین صفحه؛ قبلاً با «همهٔ پایه‌ها» هر ۱۲ شارد خوانده می‌شد.
        val pageRows = snapshot.referenceFiltered
            .drop(pageIndex * snapshot.referencePageSize)
            .take(snapshot.referencePageSize)
        if (pageRows.isEmpty()) return true
        val rowsByGrade = pageRows.groupBy { it.grade }
        val grades = rowsByGrade.keys.sorted()
        // V370 — شارد صفحه‌ای: «کمبود» یعنی هنوز همهٔ شناسه‌های این صفحه در حافظه نیستند.
        val missing = grades.filter { grade ->
            val have = referenceQuestionCache[grade]
            rowsByGrade[grade].orEmpty().any { have?.containsKey(it.id.toString()) != true }
        }
        if (foreground) _state.update { it.copy(referenceDetailsLoading = true, referenceDetailsError = null) }
        val failures = mutableListOf<String>()
        coroutineScope {
            missing.map { grade -> async {
                val needIds = rowsByGrade[grade].orEmpty().map { it.id }
                runCatching { referenceRepository.questions(grade, needIds) }
                    .onSuccess { fetched ->
                        coroutineContext.ensureActive()
                        if (generation != referenceWarmGeneration) return@onSuccess
                        referenceQuestionCache[grade] = referenceQuestionCache[grade].orEmpty() + fetched
                    }
                    .onFailure { failures += safeBankError(it) }
            } }.awaitAll()
        }
        coroutineContext.ensureActive()
        if (generation != referenceWarmGeneration || !_state.value.referenceResultsOpen) return false
        val details = mutableMapOf<Long, ReferenceBankQuestion>()
        grades.forEach { grade ->
            val shard = referenceQuestionCache[grade].orEmpty()
            pageRows.asSequence().filter { it.grade == grade }.forEach { row ->
                shard[row.id.toString()]?.let { details[row.id] = it }
            }
        }
        _state.update {
            it.copy(
                referenceDetails = it.referenceDetails + details,
                referenceDetailsLoading = if (foreground) false else it.referenceDetailsLoading,
                referenceDetailsError = if (foreground) failures.firstOrNull() else it.referenceDetailsError
            )
        }
        return failures.isEmpty()
    }

    private var referenceDetailsJob: Job? = null
    fun loadReferenceQuestionDetails() {
        referenceDetailsJob?.cancel()
        referenceDetailsJob = viewModelScope.launch {
            val page = _state.value.referencePage
            if (!loadReferencePageDetails(pageIndex = page, foreground = true)) return@launch
            prefetchReferencePage(page + 1)
        }
    }

    /**
     * V390 — فقط یک صفحه جلوتر: پس از نمایش صفحهٔ جاری، صفحهٔ بعد یک‌بار و بی‌صدا
     * در پس‌زمینه خوانده می‌شود. نسل فعلی نگهبان است؛ با هر تغییر فیلتر پیش‌بارگذاری
     * در حالِ اجرا باطل می‌شود — نه حلقهٔ همهٔ صفحات که اپ را می‌گرفت.
     */
    private fun prefetchReferencePage(pageIndex: Int) {
        referenceWarmJob?.cancel()
        referenceWarmJob = null
        if (pageIndex >= _state.value.referencePages) return
        val generation = referenceWarmGeneration
        referenceWarmJob = viewModelScope.launch {
            if (generation != referenceWarmGeneration) return@launch
            loadReferencePageDetails(pageIndex = pageIndex, foreground = false)
        }
    }

    fun toggleReferencePick(id: Long) = _state.update { st ->
        if (!ReferenceBankSelectionPolicy.isSelectable(id, st.referenceRows.firstOrNull { it.id == id }?.grade ?: 0, st.referenceGrade)) {
            return@update st.copy(referencePicked = st.referencePicked - id)
        }
        val next = if (id in st.referencePicked) st.referencePicked - id else st.referencePicked + id
        st.copy(referencePicked = next)
    }

    fun toggleReferencePagePicks() = _state.update { st ->
        val ids = st.referencePageRows.map { it.id }.toSet()
        val all = ids.all { it in st.referencePicked }
        st.copy(referencePicked = if (all) st.referencePicked - ids else st.referencePicked + ids)
    }

    fun clearReferencePicks() = _state.update { it.copy(referencePicked = emptySet()) }

    /** V360.5 — پایهٔ «همه» یعنی فقط شاردهایی که واقعاً بارگذاری شدهاند. */
    private var referenceCatalogLoadedGrade: Int? = null
    private var referenceCatalogGeneration = 0
    private var referenceCatalogJob: Job? = null

    fun loadReferenceCatalog() {
        if (!_state.value.referenceResultsOpen) return
        val generation = ++referenceCatalogGeneration
        referenceCatalogJob?.cancel()
        referenceCatalogJob = viewModelScope.launch {
            _state.update { it.copy(referenceLoading = true, referenceError = null) }
            val grade = _state.value.referenceGrade
            if (grade == 0) {
                val merged = mutableListOf<ReferenceBankRow>()
                val loaded = mutableListOf<Int>()
                for (g in ReferenceBankContract.MIN_GRADE..ReferenceBankContract.MAX_GRADE) {
                    coroutineContext.ensureActive()
                    runCatching { referenceRepository.catalog(g) }.onSuccess { rows ->
                        if (rows.isNotEmpty()) { merged.addAll(rows); loaded.add(g) }
                    }
                }
                coroutineContext.ensureActive()
                if (generation != referenceCatalogGeneration) return@launch
                _state.update {
                    it.copy(
                        referenceLoading = false,
                        referenceRows = merged,
                        referencePage = 0,
                        referenceCatalogMissing = merged.isEmpty(),
                        referenceLoadedNote = if (loaded.isEmpty()) "هیچ پایهای بارگذاری نشده است."
                            else null
                    )
                }
            } else {
                runCatching { referenceRepository.catalog(grade, _state.value.referenceTrack) }
                    .onSuccess { rows ->
                        if (generation != referenceCatalogGeneration) return@onSuccess
                        _state.update {
                            it.copy(referenceLoading = false, referenceRows = rows, referencePage = 0,
                                referenceCatalogMissing = rows.isEmpty(),
                                referenceLoadedNote = if (rows.isEmpty()) "فهرست این پایه هنوز بارگذاری نشده است." else null)
                        }
                    }
                    .onFailure { e ->
                        if (generation != referenceCatalogGeneration) return@onFailure
                        _state.update {
                            it.copy(referenceLoading = false, referenceRows = emptyList(),
                                referenceCatalogMissing = true,
                                referenceLoadedNote = "فهرست این پایه هنوز بارگذاری نشده است.",
                                referenceError = safeBankError(e))
                        }
                    }
            }
            coroutineContext.ensureActive()
            if (generation == referenceCatalogGeneration && _state.value.referenceResultsOpen && _state.value.referenceError == null) {
                referenceCatalogLoadedGrade = grade
                loadReferenceQuestionDetails()
            }
        }
    }

    private fun rowGrade(row: ReferenceBankRow): Int =
        row.grade.coerceIn(ReferenceBankContract.MIN_GRADE, ReferenceBankContract.MAX_GRADE)

    private suspend fun referenceQuestion(grade: Int, id: Long): ReferenceBankQuestion? {
        // V370 — اگر شارد صفحه‌ای باشد، فقط تکهٔ همین سؤال خوانده می‌شود، نه کل پایه.
        referenceQuestionCache[grade]?.get(id.toString())?.let { return it }
        val fetched = referenceRepository.questions(grade, listOf(id))
        referenceQuestionCache[grade] = referenceQuestionCache[grade].orEmpty() + fetched
        return fetched[id.toString()]
    }

    fun previewReference(row: ReferenceBankRow) = viewModelScope.launch {
        if (!ReferenceBankSelectionPolicy.isSelectable(row.id, row.grade, _state.value.referenceGrade)) {
            _state.update { it.copy(referencePreview = null, referenceError = "این سؤال قرنطینه است و قابل انتخاب نیست.") }
            return@launch
        }
        runCatching { referenceQuestion(rowGrade(row), row.id) }
            .onSuccess { q -> _state.update { it.copy(referencePreview = q?.takeIf { ReferenceBankSelectionPolicy.isSelectable(it.id, it.grade, rowGrade(row)) }, referenceError = if (q == null || !ReferenceBankSelectionPolicy.isSelectable(q.id, q.grade, rowGrade(row))) "محتوای این سؤال یافت نشد." else null) } }
            .onFailure { e -> _state.update { it.copy(referenceError = safeBankError(e)) } }
    }

    fun dismissReferencePreview() = _state.update { it.copy(referencePreview = null) }

    /** افزودن یک سؤال؛ پاسخ فقط با انتخاب کاربر و فقط در بخش پاسخ. */
    fun addReference(row: ReferenceBankRow, onAdd: (List<BankQuestionOption>) -> Unit, onDone: () -> Unit = {}) = viewModelScope.launch {
        if (!ReferenceBankSelectionPolicy.isSelectable(row.id, row.grade, _state.value.referenceGrade)) {
            _state.update { it.copy(referencePreview = null, referenceError = "این سؤال قرنطینه است و قابل انتخاب نیست.") }
            return@launch
        }
        runCatching { referenceQuestion(rowGrade(row), row.id) }
            .onSuccess { q ->
                if (q == null || !ReferenceBankSelectionPolicy.isSelectable(q.id, q.grade, rowGrade(row))) _state.update { it.copy(referenceError = "محتوای این سؤال قابل انتخاب نیست.") }
                else { onAdd(listOf(q.toBankQuestionOption(referenceAnswerIncluded(row.id)))); onDone() }
            }
            .onFailure { e -> _state.update { it.copy(referenceError = safeBankError(e)) } }
    }

    /** V360.5 — افزودن گروهی؛ اگر پایه «همه» باشد، شارد هر پایه جداگانه خوانده می شود. */
    fun addReferenceMany(onAdd: (List<BankQuestionOption>) -> Unit, onDone: () -> Unit = {}) = viewModelScope.launch {
        val picked = _state.value.referenceFiltered.filter { it.id in _state.value.referencePicked }
        if (picked.isEmpty()) {
            _state.update { it.copy(referenceError = "نخست سؤال ها را انتخاب کنید.") }
            return@launch
        }
        _state.update { it.copy(referenceLoading = true, referenceError = null) }
        val items = mutableListOf<BankQuestionOption>()
        picked.groupBy { rowGrade(it) }.forEach { (grade, rows) ->
            // V370 — برای «افزودن گروهی» هم فقط تکه‌های همان شناسه‌های انتخاب‌شده می‌آید.
            val cached = referenceQuestionCache[grade]
            val need = rows.map { it.id }.filter { cached?.containsKey(it.toString()) != true }
            runCatching {
                if (need.isEmpty()) emptyMap() else referenceRepository.questions(grade, need)
            }.onSuccess { fetched ->
                val all = cached.orEmpty() + fetched
                referenceQuestionCache[grade] = all
                rows.forEach { row -> all[row.id.toString()]?.let { q ->
                    if (ReferenceBankSelectionPolicy.isSelectable(row.id, row.grade, grade) &&
                        ReferenceBankSelectionPolicy.isSelectable(q.id, q.grade, grade)) {
                        items += q.toBankQuestionOption(referenceAnswerIncluded(row.id))
                    }
                } }
            }
        }
        _state.update {
            it.copy(referenceLoading = false,
                referenceError = if (items.isEmpty()) "محتوای سؤال ها در دسترس نیست." else null)
        }
        if (items.isNotEmpty()) { onAdd(items); onDone() }
    }

    private fun action(success: String, block: suspend () -> Unit) = viewModelScope.launch {
        _state.update { it.copy(actionLoading = true, error = null, message = null) }
        runCatching { block() }
            .onSuccess {
                repository.refreshBank()
                    .onSuccess { snapshot ->
                        _state.update {
                            it.copy(
                                actionLoading = false,
                                questions = snapshot.questions,
                                categories = snapshot.categories,
                                message = success
                            )
                        }
                    }
                    .onFailure { error ->
                        _state.update { it.copy(actionLoading = false, error = safeBankError(error)) }
                    }
            }
            .onFailure { error ->
                _state.update { it.copy(actionLoading = false, error = safeBankError(error)) }
            }
    }
}

private fun safeBankError(error: Throwable): String = UserFacingError.of(error, "عملیات بانک سؤال ناموفق بود.") // V209 — بدون متن فنی
