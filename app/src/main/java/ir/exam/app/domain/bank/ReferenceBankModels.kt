package ir.exam.app.domain.bank

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

/**
 * V360 — قرارداد بانک سؤال مرجع.
 *
 * قید کاربر: سؤالها و تصویرها در همان ذخیرهٔ S3سازگار فعلی بمانند و
 * هیچ حجمی به APK یا باندل سایت اضافه نشود. اپ فقط شارد فهرست پایه را
 * میگیرد؛ متن کامل و تصویرها هنگام نیاز خوانده میشوند.
 *
 * تصمیمهای کاربر:
 *  • «تشریحی کوتاه» → «تشریحی»؛ «درسنامه» حذف.
 *  • دشواری چهار سطح دارد؛ «خیلی دشوار» = ۴.
 *  • هیچ فیلد منبع، مجوز یا ارجاع حقوقی نگهداری نمیشود.
 *  • V360.3 — پاسخ و تصویر پاسخ فقط در بخش پاسخ قرار میگیرند.
 */
object ReferenceBankContract {
    const val BASE = "https://azmoon-media.s3.ir-thr-at1.arvanstorage.ir/reference-bank"
    const val MIN_GRADE = 1
    const val MAX_GRADE = 12
    const val PAGE_SIZE = 25

    /** Display-only alias. Canonical subject/filter/draft values stay unchanged. */
    fun subjectDisplayLabel(grade: Int, subject: String): String =
        if (grade == 11 && subject.trim() == "زبان انگلیسی") "انگلیسی (۲)" else subject

    /** V360.9 — کلید نسخهٔ شارد؛ کش لبه و مرورگر را دور میزند. */
    const val SHARD_VERSION = "physics-g10-shared-v1"

    /** نشانی شارد تازه، بدون کش کهنه. */
    private const val G10_MATH_REVISION = "math1-g10-6d8216b2f527b521-v1"
    private const val G10_CHEM_REVISION = "chem1-g10-bf6df238de00adf7-v1"
    private const val G10_HUMANITIES_REVISION = "humanities-2d54f212b684d5c3-v1"
    private const val G10_LANGUAGE_REVISION = "languages-6aa123f7d2a886de-v1"

    /** V401 — بانک تاریخ (۱): کلید کش شارد را عوض می‌کند تا idx/کاتالوگ قدیمی سرو نشود. */
    private const val G10_TARIH_REVISION = "tarih-g10-6d7e302c6a7caec-v1"

    /** V402 — بانک مشترک جغرافیای ایران (چهار رشته). */
    private const val G10_GEOGRAPHY_REVISION = "geography-g10-5ef2981d5ec6c254-v1"

    /** V403 — بانک مشترک نگارش (١) (چهار رشته). */
    private const val G10_NEGAREH_REVISION = "writing-g10-0ea587836fba1934-v1"

    /** V404/V405 — اقتصاد: g10 فقط انسانی، g11 یازدهم معارف؛ نسخهٔ v2 (ردیف‌های g10 عوض شد + g11 تازه). */
    private const val G10_ECON_REVISION = "economics-g10-1e4ac59b1902851b-v2"
    private const val G10_ARABIC_REVISION = "arabic-g10-e229a2fe0c5e2fb2-v1"
    private const val G11_CALCULUS_REVISION = "calculus-g11-9db169923c1bc3ab-v1"
    private const val G11_GEOMETRY_REVISION = "geometry-g11-75b086057db46e22-v1"
    private const val G11_PHYSICS_REVISION = "physics-g11-8a603abd1dc64308-v1"
    private const val G11_STATISTICS_REVISION = "statistics-g11-602a47045cd439b0-v1"
    private const val G11_PHYSICS_SCIENCE_REVISION = "physics-science-g11-e353d351b2c51fcb-v1"
    private const val G11_MATH_SCIENCE_REVISION = "math-science-g11-578deb98d4cfef4b-v1"
    private const val G11_BIOLOGY_SCIENCE_REVISION = "biology-science-g11-e95aeee5ca1c6e1d-v1"
    private const val G11_CHEMISTRY_SCIENCE_REVISION = "chemistry-science-g11-d26bc2ea1fc73ebb-v1"
    private const val G11_ENVIRONMENT_REVISION = "environment-g11-1516495c4f1dec2a-v1"
    private const val G11_GEOLOGY_REVISION = "geology-g11-a17fbf9cb9d59f82-v1"
    private const val G11_ENGLISH_REVISION = "english-g11-df200f4ec1dfc45d-v1"
    private const val G11_FARSI_WRITING_REVISION = "farsi-negarsh-g11-v418-v1"
    private const val G11_DINI_ARABIC_REVISION = "dini-arabic-g11-v419-v1"
    private const val G11_HUMANITIES_REVISION = "humanities-g11-v420-v1"
    private const val G11_HUMANITIES_ONLY_REVISION = "humanities-only-g11-v421-v1"
    private const val G11_PSYCHOLOGY_AHKAM2_REVISION = "psychology-ahkam2-g11-v427-v1"
    private const val G12_REVISION = "grade12-v428-v1"
    fun shardUrl(path: String): String = path + "?v=" + SHARD_VERSION +
        (if (Regex("^(catalog|questions)/g10[.-]").containsMatchIn(path))
            "&m=" + G10_MATH_REVISION + "&h=" + G10_HUMANITIES_REVISION + "&c=" + G10_CHEM_REVISION + "&r=" + G10_LANGUAGE_REVISION + "&t=" + G10_TARIH_REVISION + "&g=" + G10_GEOGRAPHY_REVISION + "&n=" + G10_NEGAREH_REVISION + "&e=" + G10_ECON_REVISION + "&a=" + G10_ARABIC_REVISION else "") +
        (if (Regex("^(catalog|questions)/g11[.-]").containsMatchIn(path))
            "&e=" + G10_ECON_REVISION + "&s=" + G11_CALCULUS_REVISION + "&j=" + G11_GEOMETRY_REVISION + "&p=" + G11_PHYSICS_REVISION + "&z=" + G11_STATISTICS_REVISION + "&b=" + G11_PHYSICS_SCIENCE_REVISION + "&u=" + G11_MATH_SCIENCE_REVISION + "&y=" + G11_BIOLOGY_SCIENCE_REVISION + "&k=" + G11_CHEMISTRY_SCIENCE_REVISION + "&v415=" + G11_ENVIRONMENT_REVISION + "&v416=" + G11_GEOLOGY_REVISION + "&v417=" + G11_ENGLISH_REVISION + "&v418=" + G11_FARSI_WRITING_REVISION + "&v419=" + G11_DINI_ARABIC_REVISION + "&v420=" + G11_HUMANITIES_REVISION + "&v421=" + G11_HUMANITIES_ONLY_REVISION + "&v427=" + G11_PSYCHOLOGY_AHKAM2_REVISION else "") +
        (if (Regex("^(catalog|questions)/g12[.-]").containsMatchIn(path)) "&v428=" + G12_REVISION else "")

    /** V370 — نسخهٔ قالب شارد صفحه‌ای؛ idx با نسخهٔ دیگر یعنی شارد کامل خوانده شود. */
    const val PAGED_VERSION = "v3701"

    /** V372 — تصویر «تکه‌ای»: در هر دو بُعد ریز، یا مساحت ناچیز (نمونه: «؟» ۱۶×۳۲). */
    const val MIN_IMAGE_SIDE = 40
    const val MIN_IMAGE_AREA = 1200

    fun isTinyImage(width: Int, height: Int): Boolean =
        width > 0 && height > 0 &&
            ((width < MIN_IMAGE_SIDE && height < MIN_IMAGE_SIDE) || width * height < MIN_IMAGE_AREA)

    /** V370 — هر صفحه ~۵۰ سؤال؛ همان اندازه‌ای که سازندهٔ شارد می‌سازد. */
    const val PAGE_CHUNK = 50

    /** فهرست کوچک: شناسهٔ سؤال → شمارهٔ صفحه. */
    fun questionIndexPath(grade: Int): String = "questions/g" + grade + ".idx.json"

    /** یک صفحه از شارد سؤال. */
    fun questionPagePath(grade: Int, page: Int): String = "questions/g" + grade + ".p" + page + ".json"

    /** V360.3 — پایههای ۱ تا ۹ رشته ندارند؛ فیلد رشته فقط از پایهٔ ۱۰ میآید. */
    const val TRACK_MIN_GRADE = 10

    const val STEP_GRADE = 0
    const val STEP_TRACK = 1
    const val STEP_SUBJECT = 2
    const val STEP_CHAPTER = 3
    const val STEP_TYPE = 4
    const val STEP_DIFFICULTY = 5

    val DIFFICULTY_LABELS = listOf("تعییننشده", "ساده", "متوسط", "دشوار", "خیلی دشوار")

    val TYPE_MAP = mapOf(
        "تستی" to "multiple",
        "تشریحی" to "essay",
        "تشریحیکوتاه" to "essay",
        "جایخالی" to "fill",
        "کوتاهپاسخ" to "fill",
        "صحیح/غلط" to "truefalse",
        "دستهبندی" to "matching",
        "مرتبسازی" to "matching"
    )
    val DROPPED_TYPES = setOf("درسنامه")

    // V376 — «علوم و معارف اسلامی» در دادهٔ پایهٔ دهم هست ولی در این فهرست نبود.
    val TRACKS = listOf("", "عمومی", "ریاضی فیزیک", "علوم تجربی", "انسانی", "علوم و معارف اسلامی", "هنرستان", "معارف")

    /** V376 — نام‌های هم‌خوان: داده با نام کامل می‌آید، کاربر ممکن است کوتاه بگوید. */
    private val TRACK_ALIASES = mapOf(
        "معارف" to "علوم و معارف اسلامی",
        "علوم و معارف" to "علوم و معارف اسلامی",
        "ادبیات و علوم انسانی" to "انسانی",
        "علوم انسانی" to "انسانی",
        "تجربی" to "علوم تجربی"
    )

    fun trackKey(track: String): String {
        val clean = track.replace("\u200c", "").trim()
        return TRACK_ALIASES[clean] ?: clean
    }

    fun sameTrack(rowTrack: String, wanted: String): Boolean =
        wanted.isBlank() || trackKey(rowTrack) == trackKey(wanted)

    // Physics G10 only: explicit shared-bank marker + both approved track names.
    // Unmarked legacy rows retain the exact old matching behaviour.
    private const val PHYSICS_SHARED_BANK = "physics-g10-28c2bddb7c62d676"
    private val PHYSICS_SHARED_TRACKS = setOf("ریاضی فیزیک", "علوم تجربی")

    // V387: ریاضی (1) دهم فقط بین ریاضی-فیزیک و علوم تجربی مشترک است.
    private const val MATH1_SHARED_BANK = "math1-g10-6d8216b2f527b521"
    private val MATH1_SHARED_TRACKS = setOf("ریاضی فیزیک", "علوم تجربی")

    // V388: شیمی (1) دهم فقط بین ریاضی-فیزیک و علوم تجربی مشترک است.
    private const val CHEM1_SHARED_BANK = "chem1-g10-bf6df238de00adf7"
    private val CHEM1_SHARED_TRACKS = setOf("ریاضی فیزیک", "علوم تجربی")

    // Explicit subject + release marker + exact four memberships; no legacy broadening.
    // V402: جغرافیای ایران به بانک‌های تأییدشدهٔ چهار رشته پیوست.
    // V403: نگارش (١) به بانک‌های تأییدشدهٔ چهار رشته پیوست.
    private val LANGUAGE_SHARED_BANKS = mapOf(
        "فارسی (1)" to "persian-g10-6aa123f7d2a886de",
        "انگلیسی (1)" to "english-g10-6aa123f7d2a886de",
        "جغرافیای ایران" to "geography-g10-5ef2981d5ec6c254",
        "نگارش (١)" to "writing-g10-0ea587836fba1934"
    )
    private val LANGUAGE_SHARED_TRACKS = setOf("ریاضی فیزیک", "علوم تجربی", "انسانی", "علوم و معارف اسلامی")

    // V384: only these explicit G10 banks are shared between humanities and Islamic studies.
    // V405 — «اقتصاد» خارج شد: g10 با track صریح «انسانی»، g11 با track صریح «علوم و معارف اسلامی».
    private val HUMANITIES_SHARED_BANKS = mapOf(
        "جامعه شناسی (1)" to "sociology-g10-45a1a56211a75e93",
        "ریاضی و آمار (1)" to "math-statistics-g10-45a1a56211a75e93",
        "علوم و فنون ادبی (1)" to "literary-sciences-g10-45a1a56211a75e93"
    )
    private val HUMANITIES_SHARED_TRACKS = setOf("انسانی", "علوم و معارف اسلامی")

    // V427: only these new banks get their explicitly approved grade11 membership.
    private const val G11_PSYCHOLOGY_BANK = "psychology-shared-g11-e8e69ae013f00a12"
    private const val G11_AHKAM2_BANK = "ahkam2-maaref-g11-733bf835f86e36f1"

    // V428: بانک‌های مشترک پایهٔ دوازدهم — نام دقیق بانک، درس و عضویت رشته‌ها.
    // بانک‌های تک‌رشته‌ای دوازدهم track صریح دارند و اینجا نمی‌آیند.
    private val G12_ALL_TRACKS = setOf("ریاضی فیزیک", "علوم تجربی", "انسانی", "علوم و معارف اسلامی")
    private val G12_SCIENCE_TRACKS = setOf("ریاضی فیزیک", "علوم تجربی")
    private val G12_HUMANITIES_TRACKS = setOf("انسانی", "علوم و معارف اسلامی")
    private val G12_SHARED_BANKS: Map<String, Pair<String, Set<String>>> = mapOf(
        "farsi3-g12-5be1fc240ec99d99" to ("فارسی (۳)" to G12_ALL_TRACKS),
        "english3-g12-0f8218bce31c7b6f" to ("انگلیسی (۳)" to G12_ALL_TRACKS),
        "health-g12-b8c292674c44a981" to ("سلامت و بهداشت" to G12_ALL_TRACKS),
        "dini3-g12-788bdf95d11a680c" to ("دین و زندگی (۳)" to G12_SCIENCE_TRACKS),
        "arabic3-g12-bb5b087c9fdd0f6d" to ("عربی، زبان قرآن (۳)" to G12_SCIENCE_TRACKS),
        "identity-g12-1b501778dfbd5059" to ("هویت اجتماعی" to G12_SCIENCE_TRACKS),
        "philosophy2-g12-024c9962c67fbfa7" to ("فلسفه (۲)" to G12_HUMANITIES_TRACKS),
        "mathstats3-g12-21ad13ddc958c8ce" to ("ریاضی و آمار (۳)" to G12_HUMANITIES_TRACKS),
        "literary3-g12-0f39af01bbde013d" to ("علوم و فنون ادبی (۳)" to G12_HUMANITIES_TRACKS)
    )

    fun rowTracks(row: ReferenceBankRow): List<String> {
        val eligible = row.eligibleTracks.map(::trackKey)
        return if (row.grade == 10 && row.subject.trim() == "فیزیک (1)" &&
            row.sharedBank == PHYSICS_SHARED_BANK && row.track.isBlank() &&
            eligible.size == 2 && eligible.toSet() == PHYSICS_SHARED_TRACKS
        ) eligible else if (row.grade == 10 && row.subject.trim() == "ریاضی (1)" &&
            row.sharedBank == MATH1_SHARED_BANK && row.track.isBlank() &&
            eligible.size == 2 && eligible.toSet() == MATH1_SHARED_TRACKS
        ) eligible else if (row.grade == 10 && row.subject.trim() == "شیمی (1)" &&
            row.sharedBank == CHEM1_SHARED_BANK && row.track.isBlank() &&
            eligible.size == 2 && eligible.toSet() == CHEM1_SHARED_TRACKS
        ) eligible else if (row.grade == 10 && row.subject.trim() == "عربی، زبان قرآن (۱)" &&
            row.sharedBank == "arabic-g10-e229a2fe0c5e2fb2" && row.track.isBlank() &&
            eligible.size == 2 && eligible.toSet() == setOf("ریاضی فیزیک", "علوم تجربی")
        ) eligible else if (row.grade == 10 && row.track.isBlank() &&
            LANGUAGE_SHARED_BANKS[row.subject.trim()]?.let { it == row.sharedBank } == true &&
            eligible.size == 4 && eligible.toSet() == LANGUAGE_SHARED_TRACKS
        ) eligible else if (row.grade == 11 && row.subject.trim() == "انسان و محیط زیست" &&
            row.sharedBank == "environment-g11-1516495c4f1dec2a" && row.track.isBlank() &&
            eligible.size == 4 && eligible.toSet() == LANGUAGE_SHARED_TRACKS
        ) eligible else if (row.grade == 11 && row.subject.trim() == "زمین‌شناسی" &&
            row.sharedBank == "geology-g11-a17fbf9cb9d59f82" && row.track.isBlank() &&
            eligible.size == 2 && eligible.toSet() == setOf("ریاضی فیزیک", "علوم تجربی")
        ) eligible else if (row.grade == 11 && row.subject.trim() == "زبان انگلیسی" &&
            row.sharedBank == "english-g11-df200f4ec1dfc45d" && row.track.isBlank() &&
            eligible.size == 4 && eligible.toSet() == setOf("ریاضی فیزیک", "علوم تجربی", "انسانی", "علوم و معارف اسلامی")
        ) eligible else if (row.grade == 11 && row.track.isBlank() &&
            ((row.subject.trim() == "فارسی (۲)" && row.sharedBank == "farsi2-g11-f8e259956363d28e") ||
             (row.subject.trim() == "نگارش (۲)" && row.sharedBank == "negarsh2-g11-8568ae88799a282f")) &&
            eligible.size == 4 && eligible.toSet() == LANGUAGE_SHARED_TRACKS
        ) eligible else if (row.grade == 11 && row.track.isBlank() &&
            ((row.subject.trim() == "دین و زندگی (۲)" && row.sharedBank == "dini2-g11-bb0bf906070ac2e7") ||
             (row.subject.trim() == "عربی، زبان قرآن (۲)" && row.sharedBank == "arabic2-g11-09decd28d32dfcad")) &&
            eligible.size == 2 && eligible.toSet() == setOf("ریاضی فیزیک", "علوم تجربی")
        ) eligible else if (row.grade == 11 && row.track.isBlank() &&
            ((row.subject.trim() == "فلسفه" && row.sharedBank == "philosophy-g11-b7cbcd2a85985905") ||
             (row.subject.trim() == "ریاضی و آمار (۲)" && row.sharedBank == "mathstats2-g11-6c1d3ca50e8a62a9") ||
             (row.subject.trim() == "علوم و فنون ادبی (۲)" && row.sharedBank == "literary2-g11-69bd38839b544e45")) &&
            eligible.size == 2 && eligible.toSet() == setOf("انسانی", "علوم و معارف اسلامی")
        ) eligible else if (row.grade == 11 && row.track.isBlank() &&
            ((row.subject.trim() == "عربی، زبان قرآن (۲)" && row.sharedBank == "arabic2-humanities-g11-9cc1429668e12874") ||
             (row.subject.trim() == "تاریخ (۲)" && row.sharedBank == "history2-humanities-g11-4b31413f91a358a7") ||
             (row.subject.trim() == "جامعه‌شناسی (۲)" && row.sharedBank == "sociology2-humanities-g11-545c3b8050f3a76e") ||
             (row.subject.trim() == "جغرافیا (۲)" && row.sharedBank == "geography2-humanities-g11-882759454f2dff64")) &&
            eligible == listOf("انسانی")
        ) eligible else if (row.grade == 11 && row.track.isBlank() &&
            row.subject.trim() == "روان‌شناسی" && row.sharedBank == G11_PSYCHOLOGY_BANK &&
            eligible.size == 2 && eligible.toSet() == setOf("انسانی", "علوم و معارف اسلامی")
        ) eligible else if (row.grade == 11 && row.track.isBlank() &&
            row.subject.trim() == "احکام (۲)" && row.sharedBank == G11_AHKAM2_BANK &&
            eligible == listOf("علوم و معارف اسلامی")
        ) eligible else if (row.grade == 12 && row.track.isBlank() &&
            G12_SHARED_BANKS[row.sharedBank]?.let { (subject, tracks) ->
                subject == row.subject.trim() && eligible.size == tracks.size && eligible.toSet() == tracks
            } == true
        ) eligible else if (row.grade == 10 && row.track.isBlank() &&
            HUMANITIES_SHARED_BANKS[row.subject.trim()]?.let { it == row.sharedBank } == true &&
            eligible.size == 2 && eligible.toSet() == HUMANITIES_SHARED_TRACKS
        ) eligible else listOf(trackKey(row.track))
    }

    fun rowMatchesTrack(row: ReferenceBankRow, wanted: String): Boolean =
        wanted.isBlank() || rowTracks(row).any { sameTrack(it, wanted) }

    /**
     * V377 — شمار تصویرهای «صورت سؤال» در یک سطر فهرست.
     *
     * دو واقعیت داده: در فهرست پایهٔ دهم `has_image` همیشه false و `image_count`
     * صفر است ولی `image_urls` پر است؛ و در ردیف‌های قدیمی `image_urls` نشانی
     * تصویر گزینه را هم دارد. پس مبنای فیلتر «با تصویر»، خودِ نشانی‌ها هستند.
     */
    fun questionImageCount(row: ReferenceBankRow): Int =
        row.imageUrls.count { it.isNotBlank() }.let { if (it > 0) it else row.imageCount.coerceAtLeast(0) }

    private val PRIMARY_SUBJECTS = listOf(
        "فارسی", "ریاضی", "علوم تجربی", "قرآن و تعلیمات اسلامی",
        "مطالعات اجتماعی", "هنر", "تربیت بدنی"
    )
    private val MIDDLE_SUBJECTS = listOf(
        "فارسی", "ریاضی", "علوم تجربی", "عربی", "انگلیسی",
        "مطالعات اجتماعی", "قرآن و تعلیمات اسلامی", "کامپیوتر", "هنر", "تربیت بدنی"
    )
    private val TRACK_SUBJECTS = mapOf(
        "عمومی" to listOf(
            "فارسی", "ریاضی", "فیزیک", "شیمی", "زیستشناسی", "عربی", "انگلیسی",
            "دین و زندگی", "تاریخ", "جغرافیا", "علوم اجتماعی", "فلسفه و منطق"
        ),
        "ریاضی فیزیک" to listOf(
            "ریاضی", "فیزیک", "شیمی", "فارسی", "عربی", "انگلیسی", "دین و زندگی"
        ),
        "علوم تجربی" to listOf(
            "زیستشناسی", "فیزیک", "شیمی", "ریاضی", "فارسی", "عربی", "انگلیسی", "دین و زندگی"
        ),
        "انسانی" to listOf(
            "فارسی", "عربی", "تاریخ", "جغرافیا", "علوم اجتماعی", "فلسفه و منطق",
            "اقتصاد", "ریاضی", "انگلیسی", "دین و زندگی"
        ),
        "هنرستان" to listOf(
            "فنی و حرفهای", "کاردانش", "ریاضی", "فارسی", "دین و زندگی"
        )
    )
    private val ALL_HIGH_SUBJECTS = TRACK_SUBJECTS.values.flatten().distinct().sorted()

    /** پایههای ۱ تا ۹ فیلد رشته ندارند؛ فهرست درسها ثابت و بسیار کوچک است. */
    // V376 — پایهٔ دهم هیچ سؤال «عمومی» ندارد؛ پیشنهاد آن کاربر را به صفر سطر می‌برد.
    fun tracksFor(grade: Int): List<String> {
        if (grade < TRACK_MIN_GRADE) return emptyList()
        return TRACKS.filter { !(grade == 10 && it == "عمومی") }
    }

    /** فهرست درسهای همان پایه/رشته؛ وقتی شاردی بارگذاری نشده هم فیلتر خالی نمیماند. */
    fun subjectsFor(grade: Int, track: String = ""): List<String> = when {
        grade in 1..6 -> PRIMARY_SUBJECTS
        grade in 7..9 -> MIDDLE_SUBJECTS
        grade in 10..12 -> if (track.isBlank()) ALL_HIGH_SUBJECTS
            else TRACK_SUBJECTS[track] ?: ALL_HIGH_SUBJECTS
        else -> emptyList()
    }

    /**
     * V378 — درس‌های رسمی هر پایهٔ ۱ تا ۹ (فهرست رسمیِ برنامهٔ درسی)؛ همیشه
     * در فهرست درس فیلتر بانک مرجع دیده می‌شوند.
     */
    fun curriculumSubjects(grade: Int): List<String> = when (grade) {
        1 -> listOf("آموزش قرآن", "فارسی", "نگارش فارسی", "ریاضی", "علوم تجربی", "هنر", "تربیت بدنی")
        2 -> listOf("آموزش قرآن", "هدیه‌های آسمان", "فارسی", "نگارش فارسی",
            "ریاضی", "علوم تجربی", "هنر", "تربیت بدنی")
        3, 4, 5 -> listOf("آموزش قرآن", "هدیه‌های آسمان", "فارسی", "نگارش فارسی",
            "ریاضی", "علوم تجربی", "مطالعات اجتماعی", "هنر", "تربیت بدنی")
        6 -> listOf("آموزش قرآن", "هدیه‌های آسمان", "فارسی", "نگارش فارسی",
            "ریاضی", "علوم تجربی", "مطالعات اجتماعی", "تفکر و پژوهش", "کار و فناوری", "هنر", "تربیت بدنی")
        in 7..9 -> MIDDLE_SUBJECTS + "نگارش فارسی" + "کار و فناوری"
        else -> emptyList()
    }

    /**
     * V378 — نام‌های هم‌خانوادهٔ همان درس‌های رسمی که در دادهٔ پایه‌های ۱ تا ۹
     * آمده‌اند ولی نامشان دقیقاً برابر نیست؛ فقط وقتی در داده هستند به فهرست
     * درس‌ها اضافه می‌شوند. دادهٔ خارج از خانواده (نمونهٔ ثبت‌شده: «زبان
     * انگلیسی» در پایهٔ اول) هرگز نشان داده نمی‌شود؛ با «همهٔ درس‌ها» دیده می‌شود.
     */
    fun recognizedSubjects(grade: Int): Set<String> {
        if (grade !in 1..9) return emptySet()
        val variants = setOf(
            "قرآن", "قرآن و تعلیمات اسلامی", "هدیه آسمان", "پیام‌های آسمان", "علوم"
        ) + if (grade in 7..9) setOf("زبان انگلیسی") else emptySet()
        return curriculumSubjects(grade).toSet() + variants
    }

    fun catalogPath(grade: Int): String = "catalog/g$grade.json"

    /** V376 — فهرست تکه‌ای (catalog/gN-s1..sM.json) برای پایه‌هایی که فایل کامل بزرگ است. */
    fun catalogShardPath(grade: Int, part: Int): String = "catalog/g$grade-s$part.json"

    fun questionsPath(grade: Int): String = "questions/g$grade.json"
    fun imageUrl(base: String, file: String): String = base.trimEnd('/') + "/images/" + file
}

/**
 * V360.3 — جداسازی تصویرهای سؤال و پاسخ، بدون هیچ فایل تازهای روی فضای ابری.
 *
 * شاردهای منتشرشده تصویرها را یکجا در image_urls دارند؛ ولی q_html و
 * answer_html هر کدام همان تصویرهای خودشان را با برچسب img دارند. پس
 * تصویر پاسخ از روی answer_html شناخته میشود و هرگز وارد images سؤال
 * نمیشود. این منطق خالص کاتلین است و بدون اندروید تست میشود.
 */
object ReferenceBankMedia {
    fun imageUrlsFromHtml(html: String): List<String> {
        val out = mutableListOf<String>()
        var cursor = 0
        while (cursor < html.length) {
            val tag = html.indexOf("<img", cursor, ignoreCase = true)
            if (tag < 0) break
            val end = html.indexOf('>', tag)
            if (end < 0) break
            val chunk = html.substring(tag, end)
            val src = chunk.indexOf("src", ignoreCase = true)
            if (src >= 0) {
                var q = src + 3
                while (q < chunk.length && (chunk[q] == ' ' || chunk[q] == '=')) q++
                if (q < chunk.length && (chunk[q] == '"' || chunk[q] == '\'')) {
                    val quote = chunk[q]
                    val close = chunk.indexOf(quote, q + 1)
                    if (close > q + 1) out += chunk.substring(q + 1, close)
                }
            }
            cursor = end + 1
        }
        return out.distinct()
    }

    /**
     * V363 — متنِ نمایشی سؤال.
     *
     * ‏شاردهای پایه‌های ۶، ۷ و ۸ فیلد `text` را خالی ساخته‌اند و متن کامل
     * فقط داخل `q_html` است. فهرست بانک و سؤالی که به آزمون افزوده می‌شود
     * همین متن را می‌خوانند؛ پس بدون این پل، سطر و سؤال بی‌متن می‌شد، در حالی
     * که پیش‌نمایش (که `q_html` را می‌خواند) سالم بود.
     *
     * @param text متن آماده (اگر پر باشد همین مقدم است)
     * @param qHtml متن کامل HTML؛ فقط وقتی `text` خالی است خوانده می‌شود
     * @param limit صفر یعنی بدون برش؛ وگرنه «…» با رعایت مرز فرمول
     */
    fun displayText(text: String, qHtml: String, limit: Int = 0): String {
        val direct = text.trim()
        val value = if (direct.isNotEmpty()) direct else htmlToText(qHtml)
        if (limit <= 0 || value.length <= limit) return balanceMath(value)
        val cut = value.take(limit)
        val safe = if (cut.count { it == '$' } % 2 == 1)
            cut.substring(0, cut.lastIndexOf('$').coerceAtLeast(0)) else cut
        val head = if (safe.contains(' ')) safe.substringBeforeLast(' ') else safe
        val trimmed = (if (head.trim().length > limit / 2) head else safe).trimEnd()
        return balanceMath(trimmed + "…")
    }

    /** HTML → متنِ ساده؛ برخلاف [plainText] نیم‌فاصله را نمی‌شکند. */
    fun htmlToText(html: String): String {
        val sb = StringBuilder()
        var inTag = false
        for (c in html) {
            when {
                c == '<' -> { inTag = true; sb.append(' ') }
                c == '>' -> inTag = false
                !inTag -> sb.append(c)
            }
        }
        return sb.toString()
            .replace("&zwnj;", "\u200c")
            .replace("&nbsp;", " ")
            .replace("&amp;", "&")
            .replace("&lt;", "<")
            .replace("&gt;", ">")
            .replace("&quot;", "\"")
            .replace("&#39;", "'")
            .replace('\u00a0', ' ')
            .split(' ', '\n', '\t', '\r')
            .filter { it.isNotBlank() }
            .joinToString(" ")
            .trim()
    }

    /**
     * V363 — فرمولِ بازمانده را نصفه رها نکن.
     *
     * ‏۱۷ سؤال از ۱۶٬۳۹۱ سؤال پایهٔ هشتم در خودِ منبع وسط فرمول با «…» بریده
     * شده‌اند؛ در آن‌ها تعداد «$» فرد است و اگر همان‌طور نمایش داده شود نمادِ
     * نیمه‌کاره دیده می‌شود.
     */
    fun balanceMath(value: String): String {
        val trimmed = value.trimEnd()
        if (trimmed.count { it == '$' } % 2 == 0) return trimmed
        val last = trimmed.lastIndexOf('$')
        if (last <= 0) return trimmed
        val cut = trimmed.substring(0, last).trimEnd()
        return if (cut.isEmpty()) trimmed else cut + "…"
    }

    /** متن ساده برای «پاسخ / راهنما»؛ بدون هیچ وابستگی اندرویدی. */
    fun plainText(html: String): String {
        val sb = StringBuilder()
        var inTag = false
        for (c in html) {
            when {
                c == '<' -> { inTag = true; sb.append(' ') }
                c == '>' -> inTag = false
                !inTag -> sb.append(c)
            }
        }
        return sb.toString()
            .replace("&zwnj;", " ")
            .replace("&nbsp;", " ")
            .replace("&amp;", "&")
            .replace("&lt;", "<")
            .replace("&gt;", ">")
            .replace("&quot;", "\"")
            .replace("&#39;", "'")
            .replace('\u200c', ' ')
            .replace('\u00a0', ' ')
            .split(' ', '\n', '\t', '\r')
            .filter { it.isNotBlank() }
            .joinToString(" ")
            .trim()
    }

    /** جفت (تصویرهای سؤال، تصویرهای پاسخ). */
    fun splitImages(qHtml: String, answerHtml: String, all: List<String>): Pair<List<String>, List<String>> {
        val answer = imageUrlsFromHtml(answerHtml).filter { it in all }.distinct()
        val question = all.filterNot { it in answer }
        return question to answer
    }
}

@Serializable
data class ReferenceBankRow(
    val id: Long,
    val grade: Int = 1,
    val track: String = "",
    val subject: String = "",
    val chapter: String = "",
    val topic: String = "",
    val area: String = "",
    @SerialName("type_fa") val typeFa: String = "",
    val type: String = "essay",
    val difficulty: Int = 0,
    @SerialName("difficulty_fa") val difficultyFa: String = "",
    val score: Double = 1.0,
    val text: String = "",
    @SerialName("has_image") val hasImage: Boolean = false,
    @SerialName("image_count") val imageCount: Int = 0,
    @SerialName("image_urls") val imageUrls: List<String> = emptyList(),
    @SerialName("eligible_tracks") val eligibleTracks: List<String> = emptyList(),
    @SerialName("shared_bank") val sharedBank: String = ""
) {
    /**
     * V377 — تصویرهای «صورت سؤال».
     *
     * در فهرست پایهٔ دهم ستون has_image همیشه false و image_count صفر است، ولی
     * image_urls پر است؛ و در ردیف‌های قدیمی image_urls تصویر گزینه را هم دارد.
     * پس فیلتر «با تصویر» نباید به has_image تکیه کند.
     */
    fun questionImageCount(): Int = ReferenceBankContract.questionImageCount(this)

    fun hasQuestionImage(): Boolean = questionImageCount() > 0
}

@Serializable
data class ReferenceBankQuestion(
    val id: Long,
    val grade: Int = 1,
    val track: String = "",
    val subject: String = "",
    val chapter: String = "",
    val topic: String = "",
    @SerialName("type_fa") val typeFa: String = "",
    val type: String = "essay",
    val difficulty: Int = 0,
    @SerialName("difficulty_fa") val difficultyFa: String = "",
    val text: String = "",
    @SerialName("q_html") val qHtml: String = "",
    @SerialName("answer_html") val answerHtml: String = "",
    val options: List<String> = emptyList(),
    @SerialName("correct_index") val correctIndex: Int? = null,
    @SerialName("answer_text") val answerText: String = "",
    @SerialName("image_urls") val imageUrls: List<String> = emptyList(),
    /**
     * V360.9 — nullable است تا بتوان «شارد کهنه» (بدون این فیلد) را از
     * «سؤال بدون تصویر گزینه» (فیلد هست ولی همگی null) تشخیص داد.
     */
    @SerialName("option_images") val optionImages: List<String?>? = null,
    /**
     * V386 — HTML افزودهٔ گزینه‌ها؛ فقط روی سؤال‌های دارای گزینهٔ چندتصویری میآید.
     * null یا خالی یعنی رفتار قبلی: متنِ گزینه و حداکثر یک تصویر برای هر گزینه.
     */
    @SerialName("option_html") val optionHtml: List<String>? = null,
    @SerialName("shared_bank") val sharedBank: String = ""
) {
    /** V417: only the approved17-image note; every other source keeps cap16. */
    val questionImageLimit: Int
        get() = if (id == 417003790L && grade == 11 && subject == "زبان انگلیسی" &&
            sharedBank == "english-g11-df200f4ec1dfc45d" && type == "essay") 17 else 16

    val optionImageList: List<String?>
        get() = optionImages.orEmpty()

    /** HTML همان گزینهها به ترتیب منبع (متن و تصویر درهم). */
    val optionHtmlList: List<String>
        get() = optionHtml.orEmpty()

    /** تصویرهای همان گزینه: از option_html اگر آمده، وگرنه همان حداکثر یک تصویر قدیمی. */
    fun optionImageUrlsAt(index: Int): List<String> {
        val html = optionHtmlList.getOrNull(index)
        return if (html != null) ReferenceBankMedia.imageUrlsFromHtml(html)
        else listOfNotNull(optionImageList.getOrNull(index)?.takeIf { !it.isNullOrBlank() })
    }

    /** آیا شارد قدیمی است؟ یعنی فیلد option_images اصلاً وجود ندارد. */
    val shardIsStale: Boolean
        get() = optionImages == null

    /** فقط تصویرهای صورت سؤال؛ تصویر گزینهها و پاسخ هرگز اینجا نمیآیند. */
    val questionImageUrls: List<String>
        get() {
            // V374 — تعدادی از سؤال‌ها تصویرشان فقط در image_urls است و در متن
            // <img> ندارد (گزارش V373: ۹۵۳ سؤال). با برشِ «فقط q_html» این
            // تصویرها در بانک و در آزمون ساخته‌شده هیچ‌جا دیده نمی‌شدند. حالا
            // پیوست‌ها هم می‌آیند: بی‌تکرار، بی تصویر گزینه، بی تصویر پاسخ.
            val inQuestion = ReferenceBankMedia.imageUrlsFromHtml(qHtml)
            val inAnswer = ReferenceBankMedia.imageUrlsFromHtml(answerHtml)
            // V386 — option_html: تصاویر همهٔ گزینههای چندتصویری فقط گزینهایاند.
            val optionOnly = (optionImageList.filterNotNull() +
                optionHtmlList.flatMap { ReferenceBankMedia.imageUrlsFromHtml(it) })
                .filter { it.isNotBlank() }.distinct()
            return (inQuestion + imageUrls).distinct()
                .filterNot { it in inAnswer || it in optionOnly }
        }

    /** فقط تصویرهای پاسخ. */
    val answerImageUrls: List<String>
        get() = ReferenceBankMedia.imageUrlsFromHtml(answerHtml).filter { it in imageUrls }

    /** متنِ نمایشی؛ اگر `text` خالی باشد از `q_html` ساخته می‌شود (V363). */
    val displayText: String
        get() = ReferenceBankMedia.displayText(text, qHtml)

    val answerExplanation: String
        get() = ReferenceBankMedia.plainText(answerHtml).ifBlank { answerText }
}
