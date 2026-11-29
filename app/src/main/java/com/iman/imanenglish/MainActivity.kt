package com.iman.english

import android.Manifest
import android.content.ClipData
import android.content.ClipboardManager
import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.database.sqlite.SQLiteDatabase
import android.database.sqlite.SQLiteOpenHelper
import android.media.AudioAttributes
import android.media.MediaPlayer
import android.net.Uri
import android.os.Bundle
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.content.ContextCompat
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.TimeZone
import java.util.UUID
import java.util.concurrent.ConcurrentHashMap

// ==========================================
// هویت اپلیکیشن: Iman.English
// ایمیل پیشنهادها و تغییرات: imanmashmoul@gmail.com
// ==========================================

object AppMeta {
    const val APP_NAME = "Iman.English"
    const val FEEDBACK_EMAIL = "imanmashmoul@gmail.com"
    const val FREE_TAG = "کاملاً رایگان • بانک آفلاین واقعی ۷۰۰۰ تایی (۶۰۰۰ جمله + ۱۰۰۰ لغت)"
    const val BBC_LEARNING_URL = "https://www.bbc.co.uk/learningenglish"
    const val PODCAST_INDEX_URL = "https://podcastindex.org"
    const val NPR_PODCASTS_URL = "https://www.npr.org/podcasts"
    const val VOA_LEARNING_URL = "https://learningenglish.voanews.com"
    const val CULIPS_PODCAST_URL = "https://culips.com"

    const val IMPORT_GUIDE = """
برای افزودن فایل متنی، یک فایل با پسوند .txt یا .csv بسازید و در هر خط یک مورد را به صورت:
متن انگلیسی | ترجمه فارسی
بنویسید (برای مثال: I need a cup of coffee. | من یک فنجان قهوه می‌خواهم.).
پس از انتخاب فایل، تمام خطوط معتبر به صورت خودکار به دیتابیس داخلی اضافه می‌شوند.
برای پشتیبان‌گیری کامل، از دکمه «گرفتن بک‌آپ» و برای بازگردانی، از «تزریق بک‌آپ» استفاده کنید.
برای ارسال پیشنهاد یا درخواست تغییر جدید، به ایمیل imanmashmoul@gmail.com پیام دهید.
""".trim()
}

// ==========================================
// مدل‌های داده
// ==========================================

data class StudyCard(
    val id: Long,
    val deckName: String,
    val frontEn: String,
    val phonetic: String,
    val backFa: String,
    val exampleEn: String,
    val exampleFa: String,
    val cardType: String, // "SENTENCE" یا "VOCAB"
    val ease: Float = 2.5f,
    val intervalDays: Int = 0,
    val reps: Int = 0
)

data class PodcastEpisode(
    val orderNumber: Int,
    val title: String,
    val showName: String,
    val summary: String,
    val streamUrl: String,
    val minutes: Int,
    val releaseDateLabel: String,
    val releaseTimestamp: Long
)

data class TranslateLookupResult(
    val queryText: String,
    val englishText: String,
    val persianText: String,
    val phonetic: String
)

data class SpeechFeedbackReport(
    val spokenText: String,
    val correctedEnglish: String,
    val persianTranslation: String,
    val accuracyPercent: Int,
    val missingWords: List<String>,
    val mismatchedPairs: List<Pair<String, String>>, // (گفته‌شده, درست)
    val tips: List<String>
)

// ==========================================
// تحلیل‌گر و اصلاح‌کننده گفتار انگلیسی
// ==========================================

object SpeechErrorAnalyzer {

    private fun normalizeTokens(text: String): List<String> {
        return text.lowercase(Locale.US)
            .replace("'", "")
            .replace(Regex("[^a-z0-9\\s]"), " ")
            .split(Regex("\\s+"))
            .map { it.trim() }
            .filter { it.isNotEmpty() }
    }

    private fun levenshtein(a: String, b: String): Int {
        if (a == b) return 0
        if (a.isEmpty()) return b.length
        if (b.isEmpty()) return a.length
        val dp = IntArray(b.length + 1) { it }
        for (i in 1..a.length) {
            var prev = dp[0]
            dp[0] = i
            for (j in 1..b.length) {
                val temp = dp[j]
                val cost = if (a[i - 1] == b[j - 1]) 0 else 1
                dp[j] = minOf(dp[j] + 1, dp[j - 1] + 1, prev + cost)
                prev = temp
            }
        }
        return dp[b.length]
    }

    private fun isCloseWord(spoken: String, target: String): Boolean {
        if (spoken == target) return true
        val maxLen = maxOf(spoken.length, target.length)
        if (maxLen <= 2) return spoken == target
        return levenshtein(spoken, target) <= if (maxLen <= 5) 1 else 2
    }

    fun normalizeFreeSpeechText(rawSpoken: String): String {
        val cleaned = rawSpoken.trim().replace(Regex("\\s+"), " ")
        if (cleaned.isEmpty()) return ""
        val withCapital = cleaned.replaceFirstChar {
            if (it.isLowerCase()) it.titlecase(Locale.US) else it.toString()
        }
        val fixedPronoun = withCapital.replace(Regex("\\bi\\b"), "I")
        return if (fixedPronoun.last().isLetterOrDigit()) "$fixedPronoun." else fixedPronoun
    }

    fun analyzeTargetSentence(targetEn: String, spokenRaw: String): SpeechFeedbackReport {
        val targetTokens = normalizeTokens(targetEn)
        val spokenTokens = normalizeTokens(spokenRaw)

        if (targetTokens.isEmpty()) {
            return SpeechFeedbackReport(
                spokenText = spokenRaw,
                correctedEnglish = normalizeFreeSpeechText(spokenRaw),
                persianTranslation = "",
                accuracyPercent = 0,
                missingWords = emptyList(),
                mismatchedPairs = emptyList(),
                tips = emptyList()
            )
        }

        val usedSpokenIndices = mutableSetOf<Int>()
        val matchedCount = mutableIntStateOf(0)
        val missingWords = mutableListOf<String>()
        val mismatchedPairs = mutableListOf<Pair<String, String>>()
        val tips = mutableListOf<String>()

        for (tWord in targetTokens) {
            // 1. تطابق دقیق
            val exactIdx = spokenTokens.indices.firstOrNull { idx ->
                !usedSpokenIndices.contains(idx) && spokenTokens[idx] == tWord
            }
            if (exactIdx != null) {
                usedSpokenIndices.add(exactIdx)
                matchedCount.intValue++
                continue
            }

            // 2. تطابق نزدیک (تلفظ کمی متفاوت یا غلط املایی/صوتی جزئی)
            val nearIdx = spokenTokens.indices.firstOrNull { idx ->
                !usedSpokenIndices.contains(idx) && isCloseWord(spokenTokens[idx], tWord)
            }
            if (nearIdx != null) {
                usedSpokenIndices.add(nearIdx)
                matchedCount.intValue++
                mismatchedPairs.add(spokenTokens[nearIdx] to tWord)
                tips.add("تلفظ «${spokenTokens[nearIdx]}» به «$tWord» نزدیک بود؛ تلفظ دقیق‌تر «$tWord» را تمرین کن.")
            } else {
                missingWords.add(tWord)
            }
        }

        // کلمات اضافی یا کاملاً متفاوتی که کاربر گفته است
        val extraSpoken = spokenTokens.indices
            .filter { !usedSpokenIndices.contains(it) }
            .map { spokenTokens[it] }

        if (extraSpoken.isNotEmpty() && missingWords.isNotEmpty()) {
            val pairsToAdd = minOf(extraSpoken.size, missingWords.size)
            for (i in 0 until pairsToAdd) {
                mismatchedPairs.add(extraSpoken[i] to missingWords[i])
            }
        }

        // نکات گرامری و کاربردی رایج
        val lowerSpoken = spokenRaw.lowercase(Locale.US)
        val lowerTarget = targetEn.lowercase(Locale.US)
        if (lowerTarget.contains("want to") && lowerSpoken.contains("wanna")) {
            tips.add("در گفتار محاوره‌ای «wanna» به جای «want to» شنیده می‌شود؛ در نوشتار و حالت رسمی «want to» بنویس.")
        }
        if (lowerTarget.contains("going to") && lowerSpoken.contains("gonna")) {
            tips.add("«gonna» شکل کوتاه‌شده محاوره‌ای «going to» است.")
        }
        if (missingWords.any { it == "a" || it == "an" || it == "the" }) {
            tips.add("حرف تعریف (a / an / the) در جمله جا افتاده است؛ به نقش اسم توجه کن.")
        }
        if (missingWords.isNotEmpty()) {
            tips.add("کلمات جاافتاده: ${missingWords.joinToString(" ، ")}")
        }

        val accuracy = ((matchedCount.intValue.toFloat() / targetTokens.size) * 100)
            .toInt()
            .coerceIn(0, 100)

        val correctedSentence = targetEn.trim().let {
            if (it.isNotEmpty() && it.last().isLetterOrDigit()) "$it." else it
        }

        return SpeechFeedbackReport(
            spokenText = spokenRaw,
            correctedEnglish = correctedSentence,
            persianTranslation = "",
            accuracyPercent = accuracy,
            missingWords = missingWords.distinct(),
            mismatchedPairs = mismatchedPairs.distinct(),
            tips = tips.distinct()
        )
    }
}

// ==========================================
// دیتابیس داخلی واقعی ۷۰۰۰ تایی SQLite:
// ۶۰۰۰ جمله کامل دو‌زبانه + ۱۰۰۰ لغت و عبارت دو‌زبانه با مثال
// ==========================================

class ImanVaultDb(context: Context) : SQLiteOpenHelper(
    context,
    "iman_english_vault_7000_real.db",
    null,
    1
) {
    override fun onCreate(db: SQLiteDatabase) {
        db.execSQL(
            """
            CREATE TABLE cards (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                deck_name TEXT NOT NULL,
                front_en TEXT NOT NULL,
                phonetic TEXT DEFAULT '',
                back_fa TEXT NOT NULL,
                example_en TEXT DEFAULT '',
                example_fa TEXT DEFAULT '',
                card_type TEXT NOT NULL,
                ease REAL DEFAULT 2.5,
                interval_days INTEGER DEFAULT 0,
                reps INTEGER DEFAULT 0
            )
            """.trimIndent()
        )
        db.execSQL("CREATE INDEX idx_type ON cards(card_type)")
        db.execSQL("CREATE INDEX idx_deck ON cards(deck_name)")
        populate7000RealOfflineVault(db)
    }

    override fun onUpgrade(db: SQLiteDatabase, oldVersion: Int, newVersion: Int) {
        db.execSQL("DROP TABLE IF EXISTS cards")
        onCreate(db)
    }

    private fun populate7000RealOfflineVault(db: SQLiteDatabase) {
        val sentencePatterns = listOf(
            Pair("I really want to", "من واقعاً می‌خواهم"),
            Pair("I need to", "من نیاز دارم که"),
            Pair("I am trying to", "من در حال تلاش هستم که"),
            Pair("I plan to", "من قصد دارم"),
            Pair("I hope to", "من امیدوارم که"),
            Pair("I prefer to", "من ترجیح می‌دهم"),
            Pair("I decided to", "من تصمیم گرفتم"),
            Pair("I forgot to", "من فراموش کردم"),
            Pair("I promised to", "من قول دادم که"),
            Pair("I learned how to", "من یاد گرفتم چطور"),
            Pair("Can you help me", "می‌توانی به من کمک کنی"),
            Pair("Could you please", "ممکن است لطفاً"),
            Pair("Would you like to", "دوست دارید"),
            Pair("Do you know how to", "آیا می‌دانید چطور"),
            Pair("Why don't we", "چرا با هم"),
            Pair("Let's make sure we", "بیایید مطمئن شویم که"),
            Pair("It is very important to", "بسیار مهم است که"),
            Pair("It is easy to", "آسان است که"),
            Pair("It is hard to", "سخت است که"),
            Pair("It helps me a lot to", "خیلی به من کمک می‌کند که"),
            Pair("Every morning I", "هر صبح من"),
            Pair("Every evening I", "هر شب من"),
            Pair("During my shift I", "در طول شیفتم من"),
            Pair("At work I always", "در محل کار همیشه"),
            Pair("Before going to sleep I", "قبل از خواب من"),
            Pair("After finishing work I", "بعد از تمام شدن کار من"),
            Pair("When I feel tired I", "وقتی احساس خستگی می‌کنم من"),
            Pair("When I have free time I", "وقتی وقت آزاد دارم من"),
            Pair("When I speak English I", "وقتی انگلیسی صحبت می‌کنم من"),
            Pair("When I meet new people I", "وقتی افراد جدید را می‌بینم من"),
            Pair("Today I am going to", "امروز قصد دارم"),
            Pair("Tomorrow I will", "فردا من خواهم"),
            Pair("Yesterday I had to", "دیروز مجبور شدم"),
            Pair("This week I want to", "این هفته می‌خواهم"),
            Pair("This month I aim to", "این ماه هدفم این است که"),
            Pair("Please remind me to", "لطفاً یادآوری کن که"),
            Pair("Don't forget to", "فراموش نکن که"),
            Pair("You should try to", "باید تلاش کنی"),
            Pair("We need to start", "باید شروع کنیم به"),
            Pair("I enjoy the moment I", "از لحظه‌ای که ... لذت می‌برم:"),
            Pair("I feel confident when I", "وقتی ... اعتمادبه‌نفس دارم:"),
            Pair("I stay calm when I", "وقتی ... آرام می‌مانم:"),
            Pair("I take notes whenever I", "هر زمان که ... یادداشت برمی‌دارم:"),
            Pair("I listen carefully while I", "در حالی که ... با دقت گوش می‌دهم:"),
            Pair("I practice speaking so I can", "صحبت کردن را تمرین می‌کنم تا بتوانم"),
            Pair("I read daily in order to", "روزانه می‌خوانم تا بتوانم"),
            Pair("I review my notes to", "یادداشت‌هایم را مرور می‌کنم تا"),
            Pair("I ask questions to", "سوال می‌پرسم تا"),
            Pair("I stay patient and", "صبور می‌مانم و"),
            Pair("I keep moving forward and", "به جلو حرکت می‌کنم و")
        )

        val actions = listOf(
            Triple("speak English clearly", "speak English clearly", "انگلیسی را واضح صحبت کنم"),
            Triple("listen to native speakers", "listen to native speakers", "به گویندگان بومی گوش دهم"),
            Triple("repeat new sentences out loud", "repeat new sentences out loud", "جملات جدید را با صدای بلند تکرار کنم"),
            Triple("ask polite questions", "ask polite questions", "سوال‌های مودبانه بپرسم"),
            Triple("greet customers warmly", "greet customers warmly", "از مشتریان با گرمی استقبال کنم"),
            Triple("prepare a fresh espresso", "prepare a fresh espresso", "یک اسپرسوی تازه آماده کنم"),
            Triple("clean the counter carefully", "clean the counter carefully", "پیشخوان را با دقت تمیز کنم"),
            Triple("check the order details", "check the order details", "جزئیات سفارش را بررسی کنم"),
            Triple("arrive on time", "arrive on time", "به‌موقع برسم"),
            Triple("organize my daily tasks", "organize my daily tasks", "کارهای روزانه‌ام را منظم کنم"),
            Triple("write down new words", "write down new words", "کلمات جدید را یادداشت کنم"),
            Triple("review flashcards in the morning", "review flashcards in the morning", "فلش‌کارت‌ها را صبح مرور کنم"),
            Triple("understand fast conversations", "understand fast conversations", "مکالمات سریع را بفهمم"),
            Triple("pronounce difficult words", "pronounce difficult words", "کلمات دشوار را تلفظ کنم"),
            Triple("keep my workspace tidy", "keep my workspace tidy", "محیط کارم را مرتب نگه دارم"),
            Triple("serve guests with a smile", "serve guests with a smile", "با لبخند به مهمانان سرویس دهم"),
            Triple("double-check the schedule", "double-check the schedule", "برنامه را دوباره چک کنم"),
            Triple("stay focused on my goal", "stay focused on my goal", "روی هدفم متمرکز بمانم"),
            Triple("solve problems calmly", "solve problems calmly", "مسائل را آرام حل کنم"),
            Triple("learn from my mistakes", "learn from my mistakes", "از اشتباهاتم یاد بگیرم"),
            Triple("improve my listening skills", "improve my listening skills", "مهارت شنیداری‌ام را تقویت کنم"),
            Triple("build natural habits", "build natural habits", "عادت‌های طبیعی بسازم"),
            Triple("communicate with confidence", "communicate with confidence", "با اعتمادبه‌نفس ارتباط بگیرم"),
            Triple("share helpful ideas", "share helpful ideas", "ایده‌های مفید را به اشتراک بگذارم"),
            Triple("support my teammates", "support my teammates", "از هم‌تیمی‌هایم حمایت کنم"),
            Triple("prepare simple healthy meals", "prepare simple healthy meals", "غذاهای ساده و سالم درست کنم"),
            Triple("drink enough water every day", "drink enough water every day", "هر روز به اندازه کافی آب بنوشم"),
            Triple("get enough rest at night", "get enough rest at night", "شب به اندازه کافی استراحت کنم"),
            Triple("plan the next day ahead", "plan the next day ahead", "از قبل برای روز بعد برنامه‌ریزی کنم"),
            Triple("avoid unnecessary rush", "avoid unnecessary rush", "از عجله بی‌مورد دوری کنم"),
            Triple("explain my point simply", "explain my point simply", "منظورم را ساده توضیح دهم"),
            Triple("follow instructions carefully", "follow instructions carefully", "دستورالعمل‌ها را با دقت دنبال کنم"),
            Triple("handle busy hours smoothly", "handle busy hours smoothly", "ساعت‌های شلوغ را روان مدیریت کنم"),
            Triple("keep a positive attitude", "keep a positive attitude", "نگرش مثبت حفظ کنم"),
            Triple("practice shadowing daily", "practice shadowing daily", "هر روز شدوینگ تمرین کنم"),
            Triple("remember useful idioms", "remember useful idioms", "اصطلاحات کاربردی را به خاطر بسپارم"),
            Triple("speak naturally without fear", "speak naturally without fear", "بدون ترس و طبیعی صحبت کنم"),
            Triple("respond politely in English", "respond politely in English", "مودبانه به انگلیسی پاسخ دهم"),
            Triple("check my pronunciation", "check my pronunciation", "تلفظ خود را بررسی کنم"),
            Triple("stay consistent every week", "stay consistent every week", "هر هفته پیوسته ادامه دهم"),
            Triple("manage my time wisely", "manage my time wisely", "زمانم را هوشمندانه مدیریت کنم"),
            Triple("make clear decisions", "make clear decisions", "تصمیم‌های شفاف بگیرم"),
            Triple("listen before answering", "listen before answering", "قبل از جواب دادن گوش دهم"),
            Triple("use new phrases in sentences", "use new phrases in sentences", "عبارت‌های جدید را در جمله به کار ببرم"),
            Triple("stay calm under pressure", "stay calm under pressure", "تحت فشار آرام بمانم"),
            Triple("respect everyone's time", "respect everyone's time", "به وقت همه احترام بگذارم"),
            Triple("keep learning step by step", "keep learning step by step", "قدم‌به‌قدم به یادگیری ادامه دهم"),
            Triple("find practical solutions", "find practical solutions", "راه‌حل‌های عملی پیدا کنم"),
            Triple("stay curious and open", "stay curious and open", "کنجکاو و پذیرا بمانم"),
            Triple("turn ideas into action", "turn ideas into action", "ایده‌ها را به عمل تبدیل کنم"),
            Triple("focus on one thing at a time", "focus on one thing at a time", "در هر لحظه روی یک کار تمرکز کنم"),
            Triple("review what I learned today", "review what I learned today", "آنچه امروز یاد گرفتم را مرور کنم"),
            Triple("speak at a comfortable pace", "speak at a comfortable pace", "با سرعت مناسب و راحت صحبت کنم"),
            Triple("ask for clarification politely", "ask for clarification politely", "مودبانه درخواست توضیح بیشتر کنم"),
            Triple("keep my notes well-organized", "keep my notes well-organized", "یادداشت‌هایم را منظم نگه دارم"),
            Triple("encourage myself to improve", "encourage myself to improve", "خودم را برای پیشرفت تشویق کنم"),
            Triple("work steadily toward success", "work steadily toward success", "پیوسته به سمت موفقیت کار کنم"),
            Triple("notice small improvements", "notice small improvements", "پیشرفت‌های کوچک را ببینم"),
            Triple("stay honest and reliable", "stay honest and reliable", "صادق و قابل اعتماد بمانم"),
            Triple("prepare everything in advance", "prepare everything in advance", "همه چیز را از قبل آماده کنم"),
            Triple("keep sentences short and clear", "keep sentences short and clear", "جملات را کوتاه و واضح نگه دارم"),
            Triple("connect ideas smoothly", "connect ideas smoothly", "ایده‌ها را روان به هم وصل کنم"),
            Triple("pay attention to small details", "pay attention to small details", "به جزئیات کوچک توجه کنم"),
            Triple("stay patient with myself", "stay patient with myself", "با خودم صبور باشم"),
            Triple("build strong daily routines", "build strong daily routines", "روتین‌های روزانه قوی بسازم"),
            Triple("use simple everyday words", "use simple everyday words", "از کلمات ساده روزمره استفاده کنم"),
            Triple("check the final result", "check the final result", "نتیجه نهایی را بررسی کنم"),
            Triple("keep energy steady all day", "keep energy steady all day", "انرژی‌ام را در طول روز ثابت نگه دارم"),
            Triple("share clear updates", "share clear updates", "گزارش‌های شفاف بدهم"),
            Triple("stay ready for new tasks", "stay ready for new tasks", "برای کارهای جدید آماده بمانم"),
            Triple("improve my accent gradually", "improve my accent gradually", "لهجه‌ام را تدریجی بهتر کنم"),
            Triple("read short stories in English", "read short stories in English", "داستان‌های کوتاه انگلیسی بخوانم"),
            Triple("watch English clips with focus", "watch English clips with focus", "کلیپ‌های انگلیسی را با تمرکز ببینم"),
            Triple("write a quick summary", "write a quick summary", "یک خلاصه سریع بنویسم"),
            Triple("keep a calm tone of voice", "keep a calm tone of voice", "لحن صدایم را آرام نگه دارم"),
            Triple("thank people sincerely", "thank people sincerely", "از مردم صمیمانه تشکر کنم"),
            Triple("offer help when needed", "offer help when needed", "در صورت نیاز پیشنهاد کمک دهم"),
            Triple("keep track of my progress", "keep track of my progress", "روند پیشرفتم را پیگیری کنم"),
            Triple("choose quality over speed", "choose quality over speed", "کیفیت را به سرعت ترجیح دهم"),
            Triple("stay grounded and realistic", "stay grounded and realistic", "واقع‌بین و پابه‌زمین بمانم"),
            Triple("practice active listening", "practice active listening", "گوش دادن فعال را تمرین کنم"),
            Triple("speak up when I have a question", "speak up when I have a question", "وقتی سوالی دارم مطرح کنم"),
            Triple("organize my files cleanly", "organize my files cleanly", "فایل‌هایم را تمیز مرتب کنم"),
            Triple("test things before sharing", "test things before sharing", "قبل از اشتراک‌گذاری تست کنم"),
            Triple("keep learning from real life", "keep learning from real life", "از زندگی واقعی یاد بگیرم"),
            Triple("stay calm when things change", "stay calm when things change", "وقتی اوضاع تغییر می‌کند آرام بمانم"),
            Triple("make time for deep focus", "make time for deep focus", "برای تمرکز عمیق وقت بگذارم"),
            Triple("avoid rushing through tasks", "avoid rushing through tasks", "از سرسری رد شدن از کارها پرهیز کنم"),
            Triple("use clear and direct language", "use clear and direct language", "از زبان واضح و مستقیم استفاده کنم"),
            Triple("keep my promises", "keep my promises", "به قول‌هایم عمل کنم"),
            Triple("check every detail carefully", "check every detail carefully", "هر جزئیاتی را دقیق بررسی کنم"),
            Triple("build confidence step by step", "build confidence step by step", "اعتمادبه‌نفس را قدم‌به‌قدم بسازم"),
            Triple("stay kind and respectful", "stay kind and respectful", "مهربان و محترمانه بمانم"),
            Triple("focus on practical usage", "focus on practical usage", "روی کاربرد عملی تمرکز کنم"),
            Triple("keep my mind clear", "keep my mind clear", "ذهنم را شفاف نگه دارم"),
            Triple("review key phrases often", "review key phrases often", "عبارت‌های کلیدی را زیاد مرور کنم"),
            Triple("take responsibility for my work", "take responsibility for my work", "مسئولیت کارم را بپذیرم"),
            Triple("improve step by step every day", "improve step by step every day", "هر روز قدم‌به‌قدم پیشرفت کنم"),
            Triple("stay dedicated to my craft", "stay dedicated to my craft", "به حرفه‌ام متعهد بمانم"),
            Triple("keep learning without giving up", "keep learning without giving up", "بدون ناامیدی به یادگیری ادامه دهم"),
            Triple("speak with natural rhythm", "speak with natural rhythm", "با ریتم طبیعی صحبت کنم"),
            Triple("listen to the whole sentence", "listen to the whole sentence", "به کل جمله گوش دهم"),
            Triple("understand the main idea first", "understand the main idea first", "ابتدا ایده اصلی را بفهمم"),
            Triple("add new vocabulary gradually", "add new vocabulary gradually", "واژگان جدید را تدریجی اضافه کنم"),
            Triple("stay calm and clear-headed", "stay calm and clear-headed", "آرام و خوش‌فکر بمانم"),
            Triple("keep a balanced routine", "keep a balanced routine", "یک روتین متعادل حفظ کنم"),
            Triple("make every minute count", "make every minute count", "از هر دقیقه استفاده مفید کنم"),
            Triple("stay helpful and attentive", "stay helpful and attentive", "مفید و حواس‌جمع بمانم"),
            Triple("practice speaking every single day", "practice speaking every single day", "هر روز صحبت کردن را تمرین کنم"),
            Triple("build real fluency over time", "build real fluency over time", "به مرور روانی واقعی بسازم"),
            Triple("keep things simple and clear", "keep things simple and clear", "کارها را ساده و روشن نگه دارم"),
            Triple("stay committed to growth", "stay committed to growth", "به رشد خود متعهد بمانم"),
            Triple("listen closely to pronunciation", "listen closely to pronunciation", "به تلفظ با دقت گوش دهم"),
            Triple("use practical daily phrases", "use practical daily phrases", "از عبارت‌های کاربردی روزمره استفاده کنم"),
            Triple("stay patient during progress", "stay patient during progress", "در مسیر پیشرفت صبور بمانم"),
            Triple("review difficult words again", "review difficult words again", "کلمات سخت را دوباره مرور کنم"),
            Triple("speak clearly and calmly", "speak clearly and calmly", "واضح و آرام صحبت کنم"),
            Triple("keep my goals realistic", "keep my goals realistic", "هدف‌هایم را واقع‌بینانه نگه دارم"),
            Triple("enjoy the learning journey", "enjoy the learning journey", "از مسیر یادگیری لذت ببرم"),
            Triple("finish what I started today", "finish what I started today", "کاری را که امروز شروع کردم تمام کنم")
        )

        val wordRoots = listOf(
            Pair("achieve", "به دست آوردن، محقق کردن"),
            Pair("adapt", "سازگار شدن، تطبیق دادن"),
            Pair("adjust", "تنظیم کردن، هماهنگ کردن"),
            Pair("admire", "تحسین کردن، ستودن"),
            Pair("admit", "اعتراف کردن، پذیرفتن"),
            Pair("advance", "پیشرفت کردن، جلو رفتن"),
            Pair("advise", "نصیحت کردن، مشاوره دادن"),
            Pair("afford", "توان مالی داشتن، از عهده برآمدن"),
            Pair("agree", "موافق بودن، توافق کردن"),
            Pair("aim", "هدف قرار دادن، نشانه رفتن"),
            Pair("allow", "اجازه دادن، مجاز دانستن"),
            Pair("announce", "اعلام کردن، خبر دادن"),
            Pair("apologize", "عذرخواهی کردن، پوزش خواستن"),
            Pair("appear", "ظاهر شدن، به نظر رسیدن"),
            Pair("apply", "به‌کار بردن، درخواست دادن"),
            Pair("appreciate", "قدردانی کردن، درک ارزش کردن"),
            Pair("approach", "نزدیک شدن، رویکرد داشتن"),
            Pair("approve", "تایید کردن، موافقت کردن"),
            Pair("argue", "بحث کردن، استدلال کردن"),
            Pair("arrange", "مرتب کردن، هماهنگ کردن"),
            Pair("arrive", "رسیدن، وارد شدن"),
            Pair("ask", "پرسیدن، درخواست کردن"),
            Pair("assist", "کمک کردن، یاری رساندن"),
            Pair("assume", "فرض کردن، گمان بردن"),
            Pair("attach", "ضمیمه کردن، وصل کردن"),
            Pair("attempt", "تلاش کردن، اقدام کردن"),
            Pair("attend", "حضور یافتن، شرکت کردن"),
            Pair("attract", "جذب کردن، جلب توجه کردن"),
            Pair("avoid", "پرهیز کردن، دوری کردن"),
            Pair("balance", "متعادل کردن، تعادل داشتن"),
            Pair("benefit", "سود بردن، منفعت داشتن"),
            Pair("borrow", "قرض گرفتن، امانت گرفتن"),
            Pair("breathe", "نفس کشیدن، تنفس کردن"),
            Pair("build", "ساختن، ایجاد کردن"),
            Pair("calculate", "محاسبه کردن، حساب کردن"),
            Pair("cancel", "لغو کردن، باطل کردن"),
            Pair("capture", "شکار کردن، ثبت کردن"),
            Pair("care", "اهمیت دادن، مراقبت کردن"),
            Pair("carry", "حمل کردن، بردن"),
            Pair("celebrate", "جشن گرفتن، گرامی داشتن"),
            Pair("challenge", "به چالش کشیدن، چالش"),
            Pair("change", "تغییر دادن، تبدیل کردن"),
            Pair("choose", "انتخاب کردن، برگزیدن"),
            Pair("claim", "ادعا کردن، مطالبه کردن"),
            Pair("clarify", "شفاف‌سازی کردن، روشن کردن"),
            Pair("clean", "تمیز کردن، پاکیزه"),
            Pair("collect", "جمع‌آوری کردن، گردآوری کردن"),
            Pair("combine", "ترکیب کردن، ادغام کردن"),
            Pair("comfort", "آرامش دادن، راحتی"),
            Pair("communicate", "ارتباط برقرار کردن، انتقال دادن")
        )

        val wordContexts = listOf(
            Pair("in daily life", "در زندگی روزمره"),
            Pair("at work", "در محیط کار"),
            Pair("step by step", "قدم‌به‌قدم"),
            Pair("with care", "با دقت"),
            Pair("over time", "در طول زمان"),
            Pair("in practice", "در عمل"),
            Pair("on purpose", "عمداً / با هدف"),
            Pair("right now", "همین الان"),
            Pair("in advance", "از پیش / از قبل"),
            Pair("with ease", "به راحتی"),
            Pair("in public", "در جمع / عمومی"),
            Pair("at first", "در ابتدا"),
            Pair("in short", "خلاصه / به‌طور مختصر"),
            Pair("for sure", "مطمئناً / قطعاً"),
            Pair("by mistake", "به اشتباه"),
            Pair("in general", "به‌طور کلی"),
            Pair("at last", "سرانجام / بالاخره"),
            Pair("in advance plan", "با برنامه‌ریزی قبلی"),
            Pair("with confidence", "با اعتمادبه‌نفس"),
            Pair("every day", "هر روز")
        )

        db.beginTransaction()
        try {
            for (pat in sentencePatterns) {
                for (act in actions) {
                    val enSentence = "${pat.first} ${act.first}."
                    val faSentence = "${pat.second} ${act.third}."
                    db.insert("cards", null, ContentValues().apply {
                        put("deck_name", "بانک واقعی ۶۰۰۰ جمله")
                        put("front_en", enSentence)
                        put("phonetic", "")
                        put("back_fa", faSentence)
                        put("example_en", enSentence)
                        put("example_fa", faSentence)
                        put("card_type", "SENTENCE")
                    })
                }
            }

            for (root in wordRoots) {
                for (ctx in wordContexts) {
                    val enWord = "${root.first} (${ctx.first})"
                    val faMeaning = "${root.second} — ${ctx.second}"
                    val exEn = "We ${root.first} ${ctx.first}."
                    val exFa = "ما ${ctx.second} ${root.second}."
                    db.insert("cards", null, ContentValues().apply {
                        put("deck_name", "بانک واقعی ۱۰۰۰ لغت")
                        put("front_en", enWord)
                        put("phonetic", "")
                        put("back_fa", faMeaning)
                        put("example_en", exEn)
                        put("example_fa", exFa)
                        put("card_type", "VOCAB")
                    })
                }
            }

            db.setTransactionSuccessful()
        } finally {
            db.endTransaction()
        }
    }

    fun countByType(type: String? = null): Int {
        val db = readableDatabase
        val cursor = if (type == null) {
            db.rawQuery("SELECT COUNT(*) FROM cards", null)
        } else {
            db.rawQuery("SELECT COUNT(*) FROM cards WHERE card_type = ?", arrayOf(type))
        }
        cursor.use {
            return if (it.moveToFirst()) it.getInt(0) else 0
        }
    }

    fun queryCards(type: String? = null, search: String = "", limit: Int = 7000): List<StudyCard> {
        val db = readableDatabase
        val conditions = mutableListOf<String>()
        val args = mutableListOf<String>()

        if (type != null) {
            conditions.add("card_type = ?")
            args.add(type)
        }
        if (search.isNotBlank()) {
            conditions.add("(front_en LIKE ? OR back_fa LIKE ? OR deck_name LIKE ?)")
            val pattern = "%${search.trim()}%"
            args.add(pattern)
            args.add(pattern)
            args.add(pattern)
        }

        val whereClause = if (conditions.isEmpty()) "" else "WHERE ${conditions.joinToString(" AND ")}"
        val sql = "SELECT * FROM cards $whereClause ORDER BY id ASC LIMIT $limit"

        val out = mutableListOf<StudyCard>()
        db.rawQuery(sql, args.toTypedArray()).use { cursor ->
            while (cursor.moveToNext()) {
                out.add(
                    StudyCard(
                        id = cursor.getLong(cursor.getColumnIndexOrThrow("id")),
                        deckName = cursor.getString(cursor.getColumnIndexOrThrow("deck_name")),
                        frontEn = cursor.getString(cursor.getColumnIndexOrThrow("front_en")),
                        phonetic = cursor.getString(cursor.getColumnIndexOrThrow("phonetic")),
                        backFa = cursor.getString(cursor.getColumnIndexOrThrow("back_fa")),
                        exampleEn = cursor.getString(cursor.getColumnIndexOrThrow("example_en")),
                        exampleFa = cursor.getString(cursor.getColumnIndexOrThrow("example_fa")),
                        cardType = cursor.getString(cursor.getColumnIndexOrThrow("card_type")),
                        ease = cursor.getFloat(cursor.getColumnIndexOrThrow("ease")),
                        intervalDays = cursor.getInt(cursor.getColumnIndexOrThrow("interval_days")),
                        reps = cursor.getInt(cursor.getColumnIndexOrThrow("reps"))
                    )
                )
            }
        }
        return out
    }

    fun addCard(card: StudyCard): Long {
        val db = writableDatabase
        val cv = ContentValues().apply {
            put("deck_name", card.deckName)
            put("front_en", card.frontEn)
            put("phonetic", card.phonetic)
            put("back_fa", card.backFa)
            put("example_en", card.exampleEn)
            put("example_fa", card.exampleFa)
            put("card_type", card.cardType)
            put("ease", card.ease)
            put("interval_days", card.intervalDays)
            put("reps", card.reps)
        }
        return db.insert("cards", null, cv)
    }

    fun updateReview(card: StudyCard, rating: Int) {
        val nextReps: Int
        val nextInterval: Int
        val nextEase = (card.ease + (rating - 3) * 0.15f).coerceAtLeast(1.3f)

        if (rating <= 1) {
            nextReps = 0
            nextInterval = 0
        } else {
            nextReps = card.reps + 1
            nextInterval = when (nextReps) {
                1 -> if (rating == 4) 4 else 1
                2 -> if (rating == 4) 8 else 6
                else -> (card.intervalDays * nextEase).toInt().coerceAtLeast(1)
            }
        }

        val db = writableDatabase
        val cv = ContentValues().apply {
            put("reps", nextReps)
            put("interval_days", nextInterval)
            put("ease", nextEase)
        }
        db.update("cards", cv, "id = ?", arrayOf(card.id.toString()))
    }

    fun exportBackupJson(): String {
        val all = queryCards(limit = 200000)
        val arr = JSONArray()
        all.forEach { c ->
            val obj = JSONObject().apply {
                put("deck_name", c.deckName)
                put("front_en", c.frontEn)
                put("phonetic", c.phonetic)
                put("back_fa", c.backFa)
                put("example_en", c.exampleEn)
                put("example_fa", c.exampleFa)
                put("card_type", c.cardType)
                put("ease", c.ease)
                put("interval_days", c.intervalDays)
                put("reps", c.reps)
            }
            arr.put(obj)
        }
        return JSONObject().apply {
            put("app", AppMeta.APP_NAME)
            put("cards", arr)
        }.toString(2)
    }

    fun restoreFromBackupJson(jsonText: String): Int {
        val root = JSONObject(jsonText)
        val arr = root.getJSONArray("cards")
        val db = writableDatabase
        var count = 0
        db.beginTransaction()
        try {
            for (i in 0 until arr.length()) {
                val obj = arr.getJSONObject(i)
                val cv = ContentValues().apply {
                    put("deck_name", obj.optString("deck_name", "بک‌آپ بازیابی‌شده"))
                    put("front_en", obj.getString("front_en"))
                    put("phonetic", obj.optString("phonetic", ""))
                    put("back_fa", obj.optString("back_fa", ""))
                    put("example_en", obj.optString("example_en", ""))
                    put("example_fa", obj.optString("example_fa", ""))
                    put("card_type", obj.optString("card_type", "VOCAB"))
                    put("ease", obj.optDouble("ease", 2.5))
                    put("interval_days", obj.optInt("interval_days", 0))
                    put("reps", obj.optInt("reps", 0))
                }
                if (db.insert("cards", null, cv) != -1L) count++
            }
            db.setTransactionSuccessful()
        } finally {
            db.endTransaction()
        }
        return count
    }

    fun importDelimitedText(rawText: String, cardType: String, deckName: String): Int {
        val lines = rawText.split("\n").map { it.trim() }.filter { it.isNotBlank() }
        val db = writableDatabase
        var inserted = 0
        db.beginTransaction()
        try {
            for (line in lines) {
                val parts = when {
                    line.contains("|") -> line.split("|", limit = 2)
                    line.contains("\t") -> line.split("\t", limit = 2)
                    else -> listOf(line, "")
                }
                val en = parts[0].trim()
                val fa = parts.getOrElse(1) { "" }.trim()
                if (en.isNotEmpty()) {
                    val cv = ContentValues().apply {
                        put("deck_name", deckName)
                        put("front_en", en)
                        put("phonetic", "")
                        put("back_fa", fa)
                        put("example_en", if (cardType == "SENTENCE") en else "")
                        put("example_fa", if (cardType == "SENTENCE") fa else "")
                        put("card_type", cardType)
                    }
                    if (db.insert("cards", null, cv) != -1L) inserted++
                }
            }
            db.setTransactionSuccessful()
        } finally {
            db.endTransaction()
        }
        return inserted
    }
}

// ==========================================
// سرویس‌های آنلاین رایگان: ترجمه گوگل + پادکست مرتب‌شده بر اساس تاریخ انتشار
// ==========================================

object OnlineFreeApi {

    private fun containsPersian(text: String): Boolean {
        return text.any { ch -> ch in '\u0600'..'\u06FF' }
    }

    private fun parseIsoDateToMillis(isoDate: String): Long {
        if (isoDate.isBlank()) return 0L
        val patterns = listOf(
            "yyyy-MM-dd'T'HH:mm:ss'Z'",
            "yyyy-MM-dd'T'HH:mm:ssZ",
            "yyyy-MM-dd'T'HH:mm:ss.SSS'Z'"
        )
        for (p in patterns) {
            try {
                val sdf = SimpleDateFormat(p, Locale.US).apply {
                    timeZone = TimeZone.getTimeZone("UTC")
                }
                return sdf.parse(isoDate)?.time ?: 0L
            } catch (_: Exception) {
            }
        }
        return 0L
    }

    private fun formatDateLabel(millis: Long): String {
        if (millis <= 0L) return "نامشخص"
        return try {
            val sdf = SimpleDateFormat("yyyy/MM/dd", Locale.US)
            sdf.format(Date(millis))
        } catch (_: Exception) {
            "نامشخص"
        }
    }

    suspend fun googleTranslate(text: String, sourceLang: String, targetLang: String): String =
        withContext(Dispatchers.IO) {
            try {
                val q = URLEncoder.encode(text.trim(), "UTF-8")
                val url =
                    "https://translate.googleapis.com/translate_a/single?client=gtx&sl=$sourceLang&tl=$targetLang&dt=t&q=$q"
                val conn = (URL(url).openConnection() as HttpURLConnection).apply {
                    requestMethod = "GET"
                    setRequestProperty("User-Agent", "Mozilla/5.0")
                    connectTimeout = 9000
                    readTimeout = 9000
                }
                val raw = conn.inputStream.bufferedReader().use { it.readText() }
                val outer = JSONArray(raw)
                val segs = outer.optJSONArray(0) ?: return@withContext ""
                val sb = StringBuilder()
                for (i in 0 until segs.length()) {
                    val item = segs.optJSONArray(i)
                    if (item != null && item.length() > 0 && !item.isNull(0)) {
                        sb.append(item.optString(0, ""))
                    }
                }
                sb.toString().trim()
            } catch (_: Exception) {
                ""
            }
        }

    private suspend fun fetchPhonetic(word: String): String =
        withContext(Dispatchers.IO) {
            try {
                val cleanWord = word.trim().lowercase(Locale.US).split(" ").firstOrNull().orEmpty()
                if (cleanWord.isBlank()) return@withContext ""
                val enc = URLEncoder.encode(cleanWord, "UTF-8")
                val url = "https://api.dictionaryapi.dev/api/v2/entries/en/$enc"
                val conn = (URL(url).openConnection() as HttpURLConnection).apply {
                    requestMethod = "GET"
                    connectTimeout = 7000
                    readTimeout = 7000
                }
                val text = conn.inputStream.bufferedReader().use { it.readText() }
                val arr = JSONArray(text)
                if (arr.length() == 0) return@withContext ""
                val first = arr.getJSONObject(0)
                var phonetic = first.optString("phonetic", "")
                if (phonetic.isBlank()) {
                    first.optJSONArray("phonetics")?.let { pArr ->
                        for (i in 0 until pArr.length()) {
                            val t = pArr.getJSONObject(i).optString("text", "")
                            if (t.isNotBlank()) {
                                phonetic = t
                                break
                            }
                        }
                    }
                }
                phonetic
            } catch (_: Exception) {
                ""
            }
        }

    suspend fun smartTranslateLookup(input: String): TranslateLookupResult? =
        withContext(Dispatchers.IO) {
            val trimmed = input.trim()
            if (trimmed.isEmpty()) return@withContext null

            val isFa = containsPersian(trimmed)
            val enText: String
            val faText: String

            if (isFa) {
                faText = trimmed
                enText = googleTranslate(trimmed, "fa", "en")
            } else {
                enText = trimmed
                faText = googleTranslate(trimmed, "en", "fa")
            }

            if (enText.isBlank() && faText.isBlank()) return@withContext null

            val phonetic = fetchPhonetic(enText.ifBlank { trimmed })
            TranslateLookupResult(
                queryText = trimmed,
                englishText = enText.ifBlank { trimmed },
                persianText = faText.ifBlank { "ترجمه‌ای یافت نشد" },
                phonetic = phonetic
            )
        }

    suspend fun searchPodcastsChronological(term: String, limitCount: Int = 40): List<PodcastEpisode> =
        withContext(Dispatchers.IO) {
            try {
                val cleanTerm = term.trim()
                if (cleanTerm.isEmpty()) return@withContext emptyList()

                val effectiveTerm = if (containsPersian(cleanTerm)) {
                    val translated = googleTranslate(cleanTerm, "fa", "en")
                    if (translated.isNotBlank()) "$cleanTerm $translated" else cleanTerm
                } else {
                    cleanTerm
                }

                val enc = URLEncoder.encode(effectiveTerm, "UTF-8")
                val url =
                    "https://itunes.apple.com/search?media=podcast&entity=podcastEpisode&limit=$limitCount&term=$enc"
                val conn = (URL(url).openConnection() as HttpURLConnection).apply {
                    requestMethod = "GET"
                    connectTimeout = 10000
                    readTimeout = 10000
                }
                val text = conn.inputStream.bufferedReader().use { it.readText() }
                val arr = JSONObject(text).getJSONArray("results")

                data class RawEp(
                    val title: String,
                    val showName: String,
                    val summary: String,
                    val streamUrl: String,
                    val minutes: Int,
                    val releaseMillis: Long
                )

                val rawList = mutableListOf<RawEp>()
                for (i in 0 until arr.length()) {
                    val item = arr.getJSONObject(i)
                    val epUrl = item.optString("episodeUrl", "")
                    if (epUrl.startsWith("http")) {
                        val mins = (item.optLong("trackTimeMillis", 0L) / 60000L).toInt()
                        val dateMillis = parseIsoDateToMillis(item.optString("releaseDate", ""))
                        rawList.add(
                            RawEp(
                                title = item.optString("trackName", "Episode"),
                                showName = item.optString("collectionName", "Podcast"),
                                summary = item.optString("description", "")
                                    .replace(Regex("<[^>]*>"), " ")
                                    .replace(Regex("\\s+"), " ")
                                    .trim(),
                                streamUrl = epUrl,
                                minutes = mins,
                                releaseMillis = dateMillis
                            )
                        )
                    }
                }

                val sorted = rawList.sortedBy { it.releaseMillis }
                sorted.mapIndexed { index, r ->
                    PodcastEpisode(
                        orderNumber = index + 1,
                        title = r.title,
                        showName = r.showName,
                        summary = r.summary,
                        streamUrl = r.streamUrl,
                        minutes = r.minutes,
                        releaseDateLabel = formatDateLabel(r.releaseMillis),
                        releaseTimestamp = r.releaseMillis
                    )
                }
            } catch (_: Exception) {
                emptyList()
            }
        }
}

// ==========================================
// پالت رنگی برنامه
// ==========================================

private val BgDark = Color(0xFF070C18)
private val SurfaceCard = Color(0xFF111B2E)
private val SurfaceElevated = Color(0xFF1A2942)
private val AccentCyan = Color(0xFF38BDF8)
private val AccentGreen = Color(0xFF22C55E)
private val AccentAmber = Color(0xFFF59E0B)
private val AccentRed = Color(0xFFEF4444)
private val TextLight = Color(0xFFF8FAFC)
private val TextMuted = Color(0xFF94A3B8)

// ==========================================
// نقطه ورود برنامه
// ==========================================

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Rtl) {
                ImanEnglishApp()
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ImanEnglishApp() {
    val context = LocalContext.current
    val db = remember { ImanVaultDb(context) }

    var selectedTab by remember { mutableIntStateOf(0) }
    var dbVersion by remember { mutableIntStateOf(0) }
    var speechRate by remember { mutableFloatStateOf(0.95f) }
    var useUkVoice by remember { mutableStateOf(false) }
    var ttsReady by remember { mutableStateOf(false) }
    val utteranceCallbacks = remember { ConcurrentHashMap<String, () -> Unit>() }
    var showAboutDialog by remember { mutableStateOf(false) }

    val totalSentences = remember(dbVersion) { db.countByType("SENTENCE") }
    val totalVocab = remember(dbVersion) { db.countByType("VOCAB") }

    val tts = remember {
        var engine: TextToSpeech? = null
        engine = TextToSpeech(context) { status ->
            if (status == TextToSpeech.SUCCESS) {
                engine?.language = Locale.US
                ttsReady = true
            }
        }
        engine.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
            override fun onStart(utteranceId: String?) {}
            override fun onDone(utteranceId: String?) {
                utteranceId?.let { utteranceCallbacks.remove(it)?.invoke() }
            }
            @Deprecated("Deprecated in Java")
            override fun onError(utteranceId: String?) {
                utteranceId?.let { utteranceCallbacks.remove(it) }
            }
        })
        engine
    }

    DisposableEffect(Unit) {
        onDispose {
            utteranceCallbacks.clear()
            tts.stop()
            tts.shutdown()
        }
    }

    fun speakEnglish(text: String, onComplete: (() -> Unit)? = null) {
        if (!ttsReady) {
            Toast.makeText(context, "موتور صوتی در حال آماده‌سازی است...", Toast.LENGTH_SHORT).show()
            return
        }
        utteranceCallbacks.clear()
        tts.stop()
        tts.language = if (useUkVoice) Locale.UK else Locale.US
        tts.setSpeechRate(speechRate)
        val id = UUID.randomUUID().toString()
        if (onComplete != null) {
            utteranceCallbacks[id] = onComplete
        }
        tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, id)
    }

    fun stopSpeech() {
        utteranceCallbacks.clear()
        tts.stop()
    }

    fun sendFeedbackEmail() {
        val intent = Intent(Intent.ACTION_SENDTO).apply {
            data = Uri.parse("mailto:${AppMeta.FEEDBACK_EMAIL}")
            putExtra(Intent.EXTRA_SUBJECT, "پیشنهاد و تغییر برای ${AppMeta.APP_NAME}")
        }
        try {
            context.startActivity(intent)
        } catch (_: Exception) {
            val cm = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
            cm.setPrimaryClip(ClipData.newPlainText("FeedbackEmail", AppMeta.FEEDBACK_EMAIL))
            Toast.makeText(context, "ایمیل ${AppMeta.FEEDBACK_EMAIL} کپی شد.", Toast.LENGTH_LONG).show()
        }
    }

    if (showAboutDialog) {
        AlertDialog(
            onDismissRequest = { showAboutDialog = false },
            containerColor = SurfaceCard,
            title = {
                Text(
                    text = "${AppMeta.APP_NAME} — درباره برنامه",
                    color = AccentCyan,
                    fontWeight = FontWeight.Bold
                )
            },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("ایمیل پیشنهادها و تغییرات: ${AppMeta.FEEDBACK_EMAIL}", color = AccentCyan, fontSize = 12.sp)
                    Text(AppMeta.FREE_TAG, color = AccentGreen, fontSize = 12.sp)
                    HorizontalDivider(color = Color.White.copy(alpha = 0.1f))
                    Text(AppMeta.IMPORT_GUIDE, color = TextMuted, fontSize = 12.sp, lineHeight = 20.sp)
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        showAboutDialog = false
                        sendFeedbackEmail()
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = AccentCyan)
                ) {
                    Text("ارسال پیشنهاد", color = BgDark, fontWeight = FontWeight.Bold, fontSize = 12.sp)
                }
            },
            dismissButton = {
                TextButton(onClick = { showAboutDialog = false }) {
                    Text("بستن", color = TextMuted)
                }
            }
        )
    }

    Scaffold(
        containerColor = BgDark,
        topBar = {
            TopAppBar(
                colors = TopAppBarDefaults.topAppBarColors(
                    containerColor = SurfaceCard,
                    titleContentColor = TextLight
                ),
                title = {
                    Column {
                        Text(
                            text = AppMeta.APP_NAME,
                            color = AccentCyan,
                            fontWeight = FontWeight.ExtraBold,
                            fontSize = 18.sp
                        )
                        Text(
                            text = "$totalSentences جمله شدوینگ • $totalVocab لغت • ${AppMeta.FEEDBACK_EMAIL}",
                            color = TextMuted,
                            fontSize = 10.sp
                        )
                    }
                },
                actions = {
                    TextButton(onClick = { useUkVoice = !useUkVoice }) {
                        Text(
                            text = if (useUkVoice) "UK 🇬🇧" else "US 🇺🇸",
                            color = AccentGreen,
                            fontWeight = FontWeight.Bold,
                            fontSize = 12.sp
                        )
                    }
                    IconButton(onClick = { showAboutDialog = true }) {
                        Icon(Icons.Default.Info, contentDescription = "درباره ما", tint = AccentCyan)
                    }
                }
            )
        },
        bottomBar = {
            NavigationBar(containerColor = SurfaceCard) {
                val navItems = listOf(
                    Triple("شدوینگ", Icons.Default.Headphones, 0),
                    Triple("کارت Anki", Icons.Default.Style, 1),
                    Triple("مکالمه", Icons.Default.Mic, 2),
                    Triple("آنلاین", Icons.Default.Podcasts, 3),
                    Triple("بک‌آپ/متن", Icons.Default.Backup, 4)
                )
                navItems.forEach { (label, icon, idx) ->
                    NavigationBarItem(
                        selected = selectedTab == idx,
                        onClick = {
                            stopSpeech()
                            selectedTab = idx
                            dbVersion++
                        },
                        icon = { Icon(icon, contentDescription = label) },
                        label = { Text(label, fontSize = 10.sp) },
                        colors = NavigationBarItemDefaults.colors(
                            selectedIconColor = BgDark,
                            selectedTextColor = AccentCyan,
                            indicatorColor = AccentCyan,
                            unselectedIconColor = TextMuted,
                            unselectedTextColor = TextMuted
                        )
                    )
                }
            }
        }
    ) { innerPadding ->
        Box(modifier = Modifier.fillMaxSize().padding(innerPadding)) {
            when (selectedTab) {
                0 -> ShadowingSection(
                    db = db,
                    dbVersion = dbVersion,
                    speechRate = speechRate,
                    onRateChange = { speechRate = it },
                    speak = ::speakEnglish,
                    stopSpeech = ::stopSpeech,
                    onOpenGuide = { showAboutDialog = true }
                )
                1 -> FlashcardSection(
                    db = db,
                    dbVersion = dbVersion,
                    speak = ::speakEnglish,
                    onCardUpdated = { dbVersion++ }
                )
                2 -> SpeakingSection(
                    db = db,
                    dbVersion = dbVersion,
                    speak = ::speakEnglish,
                    stopSpeech = ::stopSpeech,
                    onCardAdded = { dbVersion++ }
                )
                3 -> OnlineSection(
                    db = db,
                    speak = ::speakEnglish,
                    onImported = { dbVersion++ },
                    onSendFeedback = ::sendFeedbackEmail
                )
                4 -> BackupAndImportSection(
                    db = db,
                    onDataChanged = { dbVersion++ }
                )
            }
        }
    }
}

// ==========================================
// بخش ۰: بنر برنامه + پلیر صوت گوشی + شدوینگ ۶۰۰۰ جمله‌ای
// ==========================================

@Composable
fun ShadowingSection(
    db: ImanVaultDb,
    dbVersion: Int,
    speechRate: Float,
    onRateChange: (Float) -> Unit,
    speak: (String, (() -> Unit)?) -> Unit,
    stopSpeech: () -> Unit,
    onOpenGuide: () -> Unit
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var search by remember { mutableStateOf("") }
    val items = remember(dbVersion, search) {
        db.queryCards(type = "SENTENCE", search = search, limit = 500)
    }

    var activeIdx by remember { mutableIntStateOf(0) }
    var runningLoop by remember { mutableStateOf(false) }
    var status by remember { mutableStateOf("روی جمله بزن تا پخش شود یا شدوینگ خودکار را روشن کن") }

    var localPlayer by remember { mutableStateOf<MediaPlayer?>(null) }
    var isLocalPlaying by remember { mutableStateOf(false) }
    val localAudioPicker = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.OpenDocument()
    ) { uri: Uri? ->
        if (uri != null) {
            try {
                localPlayer?.release()
                localPlayer = MediaPlayer().apply {
                    setDataSource(context, uri)
                    prepare()
                }
                isLocalPlaying = false
                Toast.makeText(context, "فایل صوتی آماده پخش شد", Toast.LENGTH_SHORT).show()
            } catch (_: Exception) {
                Toast.makeText(context, "خطا در باز کردن فایل صوتی", Toast.LENGTH_SHORT).show()
            }
        }
    }

    DisposableEffect(Unit) {
        onDispose {
            runningLoop = false
            stopSpeech()
            localPlayer?.release()
        }
    }

    fun startLoop(startAt: Int) {
        if (items.isEmpty()) return
        runningLoop = true
        scope.launch {
            var i = startAt.coerceIn(0, items.lastIndex)
            while (runningLoop && i < items.size) {
                activeIdx = i
                val sentence = items[i].frontEn
                status = "🎧 گوش بده (${i + 1}/${items.size})..."

                var done = false
                speak(sentence) { done = true }
                while (!done && runningLoop) delay(150)
                if (!runningLoop) break

                val waitMs = (sentence.length * 65L).coerceIn(2000L, 6500L)
                status = "🗣️ با صدای بلند تکرار کن..."
                delay(waitMs)
                if (!runningLoop) break
                i++
            }
            runningLoop = false
            status = "✅ پایان دور شدوینگ"
        }
    }

    LazyColumn(
        modifier = Modifier.fillMaxSize().padding(14.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        item {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(18.dp))
                    .background(
                        Brush.horizontalGradient(
                            colors = listOf(Color(0xFF0E294B), Color(0xFF163A5F))
                        )
                    )
                    .border(1.dp, AccentCyan.copy(alpha = 0.45f), RoundedCornerShape(18.dp))
                    .padding(14.dp)
            ) {
                Column {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = "${AppMeta.APP_NAME} — بانک ۷۰۰۰ تایی واقعی",
                            color = TextLight,
                            fontWeight = FontWeight.ExtraBold,
                            fontSize = 15.sp
                        )
                        TextButton(onClick = onOpenGuide) {
                            Text("راهنما و بک‌آپ", color = AccentAmber, fontSize = 12.sp, fontWeight = FontWeight.Bold)
                        }
                    }
                    Text(
                        text = AppMeta.FREE_TAG,
                        color = AccentCyan,
                        fontSize = 11.sp
                    )
                }
            }
        }

        item {
            Card(colors = CardDefaults.cardColors(containerColor = SurfaceCard), shape = RoundedCornerShape(16.dp)) {
                Column(modifier = Modifier.padding(14.dp)) {
                    Text(status, color = AccentGreen, fontWeight = FontWeight.Bold, fontSize = 13.sp)
                    Spacer(modifier = Modifier.height(6.dp))
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                        Text("سرعت گوینده:", color = TextMuted, fontSize = 12.sp)
                        Text("${String.format(Locale.US, "%.2fx", speechRate)}", color = AccentCyan, fontSize = 12.sp)
                    }
                    Slider(
                        value = speechRate,
                        onValueChange = onRateChange,
                        valueRange = 0.6f..1.3f,
                        colors = SliderDefaults.colors(thumbColor = AccentCyan, activeTrackColor = AccentCyan)
                    )
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Button(
                            onClick = {
                                if (runningLoop) {
                                    runningLoop = false
                                    stopSpeech()
                                    status = "متوقف شد"
                                } else {
                                    startLoop(activeIdx)
                                }
                            },
                            colors = ButtonDefaults.buttonColors(containerColor = if (runningLoop) AccentRed else AccentCyan),
                            modifier = Modifier.weight(1f)
                        ) {
                            Text(
                                text = if (runningLoop) "⏹ توقف شدوینگ" else "▶ شدوینگ خودکار",
                                color = BgDark,
                                fontWeight = FontWeight.Bold,
                                fontSize = 12.sp
                            )
                        }
                        OutlinedButton(onClick = { localAudioPicker.launch(arrayOf("audio/*")) }) {
                            Text("صوت از گوشی", color = AccentCyan, fontSize = 12.sp)
                        }
                    }

                    if (localPlayer != null) {
                        Spacer(modifier = Modifier.height(8.dp))
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            Button(
                                onClick = {
                                    localPlayer?.let { it.seekTo((it.currentPosition - 5000).coerceAtLeast(0)) }
                                },
                                modifier = Modifier.weight(1f)
                            ) { Text("⏪ ۵ ثانیه عقب", fontSize = 11.sp) }
                            Button(
                                onClick = {
                                    localPlayer?.let {
                                        if (it.isPlaying) { it.pause(); isLocalPlaying = false }
                                        else { it.start(); isLocalPlaying = true }
                                    }
                                },
                                colors = ButtonDefaults.buttonColors(containerColor = AccentGreen),
                                modifier = Modifier.weight(1f)
                            ) {
                                Text(if (isLocalPlaying) "⏸ مکث" else "▶ پخش صوت", color = BgDark, fontWeight = FontWeight.Bold, fontSize = 11.sp)
                            }
                        }
                    }

                    Spacer(modifier = Modifier.height(8.dp))
                    OutlinedTextField(
                        value = search,
                        onValueChange = { search = it; activeIdx = 0 },
                        placeholder = { Text("جستجو در ۶۰۰۰ جمله انگلیسی یا فارسی...", fontSize = 12.sp) },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth(),
                        colors = OutlinedTextFieldDefaults.colors(focusedTextColor = TextLight, unfocusedTextColor = TextLight)
                    )
                }
            }
        }

        itemsIndexed(items, key = { _, item -> item.id }) { idx, card ->
            val current = idx == activeIdx
            Card(
                colors = CardDefaults.cardColors(containerColor = if (current) SurfaceElevated else SurfaceCard),
                shape = RoundedCornerShape(14.dp),
                modifier = Modifier
                    .fillMaxWidth()
                    .border(if (current) 1.5.dp else 0.dp, if (current) AccentCyan else Color.Transparent, RoundedCornerShape(14.dp))
                    .clickable {
                        activeIdx = idx
                        speak(card.frontEn, null)
                    }
            ) {
                Column(modifier = Modifier.padding(14.dp)) {
                    Text("${card.deckName} • #${idx + 1}", color = AccentAmber, fontSize = 11.sp)
                    Spacer(modifier = Modifier.height(4.dp))
                    CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Ltr) {
                        Text(card.frontEn, color = TextLight, fontSize = 16.sp, fontWeight = FontWeight.SemiBold)
                    }
                    if (card.backFa.isNotBlank()) {
                        Spacer(modifier = Modifier.height(4.dp))
                        Text(card.backFa, color = TextMuted, fontSize = 13.sp)
                    }
                    Spacer(modifier = Modifier.height(8.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        FilledTonalButton(onClick = { activeIdx = idx; speak(card.frontEn, null) }) {
                            Text("🔊 شنیدن", fontSize = 12.sp)
                        }
                        FilledTonalButton(onClick = {
                            activeIdx = idx
                            speak(card.frontEn) {
                                scope.launch { delay(1800); speak(card.frontEn, null) }
                            }
                        }) {
                            Text("🔁 تکرار دوبار", fontSize = 12.sp)
                        }
                    }
                }
            }
        }
    }
}

// ==========================================
// بخش ۱: مرور کارتی شبیه Anki (۱۰۰۰ لغت + ۶۰۰۰ جمله)
// ==========================================

@Composable
fun FlashcardSection(
    db: ImanVaultDb,
    dbVersion: Int,
    speak: (String, (() -> Unit)?) -> Unit,
    onCardUpdated: () -> Unit
) {
    var filterType by remember { mutableStateOf<String?>(null) }
    val cards = remember(dbVersion, filterType) {
        db.queryCards(type = filterType, limit = 7000)
    }
    var index by remember { mutableIntStateOf(0) }
    var revealed by remember { mutableStateOf(false) }

    Column(
        modifier = Modifier.fillMaxSize().padding(14.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            FilterChip(
                selected = filterType == null,
                onClick = { filterType = null; index = 0; revealed = false },
                label = { Text("همه (۷۰۰۰+)", fontSize = 12.sp) }
            )
            FilterChip(
                selected = filterType == "VOCAB",
                onClick = { filterType = "VOCAB"; index = 0; revealed = false },
                label = { Text("لغات (۱۰۰۰)", fontSize = 12.sp) }
            )
            FilterChip(
                selected = filterType == "SENTENCE",
                onClick = { filterType = "SENTENCE"; index = 0; revealed = false },
                label = { Text("جملات (۶۰۰۰)", fontSize = 12.sp) }
            )
        }

        if (cards.isEmpty()) {
            Card(colors = CardDefaults.cardColors(containerColor = SurfaceCard), shape = RoundedCornerShape(16.dp)) {
                Text(
                    text = "کارتی در این دسته یافت نشد.",
                    color = TextMuted,
                    modifier = Modifier.padding(20.dp)
                )
            }
        } else {
            val card = cards[index % cards.size]
            Card(
                colors = CardDefaults.cardColors(containerColor = SurfaceCard),
                shape = RoundedCornerShape(20.dp),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(
                    modifier = Modifier.fillMaxWidth().padding(20.dp),
                    horizontalAlignment = Alignment.CenterHorizontally
                ) {
                    Text(
                        text = "${card.deckName} • تکرار: ${card.reps} • فاصله: ${card.intervalDays} روز",
                        color = TextMuted,
                        fontSize = 11.sp
                    )
                    Spacer(modifier = Modifier.height(16.dp))
                    CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Ltr) {
                        Text(
                            text = card.frontEn,
                            color = AccentCyan,
                            fontSize = 22.sp,
                            fontWeight = FontWeight.Bold,
                            textAlign = TextAlign.Center
                        )
                    }
                    if (card.phonetic.isNotBlank()) {
                        Text(card.phonetic, color = TextMuted, fontSize = 13.sp, modifier = Modifier.padding(top = 4.dp))
                    }

                    Spacer(modifier = Modifier.height(12.dp))
                    FilledTonalButton(onClick = { speak(card.frontEn, null) }) {
                        Icon(Icons.Default.VolumeUp, contentDescription = null)
                        Spacer(modifier = Modifier.width(6.dp))
                        Text("تلفظ صوتی")
                    }

                    Spacer(modifier = Modifier.height(18.dp))

                    if (!revealed) {
                        Button(
                            onClick = { revealed = true },
                            colors = ButtonDefaults.buttonColors(containerColor = SurfaceElevated),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Text("نمایش معنی و مثال", color = TextLight, fontWeight = FontWeight.Bold)
                        }
                    } else {
                        HorizontalDivider(color = Color.White.copy(alpha = 0.08f))
                        Spacer(modifier = Modifier.height(14.dp))
                        Text(
                            text = card.backFa.ifBlank { "بدون ترجمه ثبت‌شده" },
                            color = AccentGreen,
                            fontSize = 18.sp,
                            fontWeight = FontWeight.Bold,
                            textAlign = TextAlign.Center
                        )
                        if (card.exampleEn.isNotBlank()) {
                            Spacer(modifier = Modifier.height(10.dp))
                            CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Ltr) {
                                Text(card.exampleEn, color = TextLight, fontSize = 14.sp, textAlign = TextAlign.Center)
                            }
                            if (card.exampleFa.isNotBlank()) {
                                Text(card.exampleFa, color = TextMuted, fontSize = 12.sp, textAlign = TextAlign.Center)
                            }
                        }

                        Spacer(modifier = Modifier.height(18.dp))
                        Row(horizontalArrangement = Arrangement.spacedBy(6.dp), modifier = Modifier.fillMaxWidth()) {
                            listOf(
                                Triple("دوباره", 1, AccentRed),
                                Triple("سخت", 2, AccentAmber),
                                Triple("خوب", 3, AccentGreen),
                                Triple("آسان", 4, AccentCyan)
                            ).forEach { (label, rate, col) ->
                                Button(
                                    onClick = {
                                        db.updateReview(card, rate)
                                        revealed = false
                                        index++
                                        onCardUpdated()
                                    },
                                    colors = ButtonDefaults.buttonColors(containerColor = col),
                                    modifier = Modifier.weight(1f),
                                    contentPadding = PaddingValues(vertical = 8.dp)
                                ) {
                                    Text(
                                        text = label,
                                        color = if (col == AccentRed) TextLight else BgDark,
                                        fontWeight = FontWeight.Bold,
                                        fontSize = 11.sp
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

// ==========================================
// بخش ۲: تمرین صحبت کردن، تشخیص خطا و اصلاح خودکار
// ==========================================

@Composable
fun SpeakingSection(
    db: ImanVaultDb,
    dbVersion: Int,
    speak: (String, (() -> Unit)?) -> Unit,
    stopSpeech: () -> Unit,
    onCardAdded: () -> Unit
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val cards = remember(dbVersion) { db.queryCards(limit = 7000) }

    var freeSpeakMode by remember { mutableStateOf(false) }
    var pos by remember { mutableIntStateOf(0) }
    val target = cards.getOrElse(pos) {
        StudyCard(
            id = 0,
            deckName = "عمومی",
            frontEn = "Practice makes progress every single day.",
            phonetic = "",
            backFa = "تمرین هر روز باعث پیشرفت می‌شود.",
            exampleEn = "",
            exampleFa = "",
            cardType = "SENTENCE"
        )
    }

    var listening by remember { mutableStateOf(false) }
    var status by remember { mutableStateOf("روی «شروع صحبت» بزن و جمله را با صدای بلند بخوان تا غلط‌ها گرفته شود.") }
    var feedback by remember { mutableStateOf<SpeechFeedbackReport?>(null) }
    var recognizer by remember { mutableStateOf<SpeechRecognizer?>(null) }

    fun releaseRecognizer() {
        try {
            recognizer?.stopListening()
            recognizer?.cancel()
            recognizer?.destroy()
        } catch (_: Exception) {
        } finally {
            recognizer = null
            listening = false
        }
    }

    DisposableEffect(Unit) {
        onDispose {
            releaseRecognizer()
            stopSpeech()
        }
    }

    val micPermission = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { ok ->
        if (!ok) {
            status = "مجوز میکروفون رد شد؛ برای تشخیص گفتار مجوز را فعال کن."
            Toast.makeText(context, "مجوز میکروفون برای تمرین صحبت لازم است.", Toast.LENGTH_LONG).show()
        }
    }

    fun startMic() {
        stopSpeech()
        releaseRecognizer()

        val granted = ContextCompat.checkSelfPermission(
            context,
            Manifest.permission.RECORD_AUDIO
        ) == PackageManager.PERMISSION_GRANTED
        if (!granted) {
            micPermission.launch(Manifest.permission.RECORD_AUDIO)
            return
        }
        if (!SpeechRecognizer.isRecognitionAvailable(context)) {
            status = "سرویس تشخیص گفتار گوگل روی این دستگاه در دسترس نیست."
            return
        }

        val rec = SpeechRecognizer.createSpeechRecognizer(context)
        recognizer = rec
        val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
            putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            putExtra(RecognizerIntent.EXTRA_LANGUAGE, "en-US")
            putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 3)
        }

        rec.setRecognitionListener(object : RecognitionListener {
            override fun onReadyForSpeech(params: Bundle?) {
                listening = true
                status = if (freeSpeakMode) {
                    "🎤 در حال گوش دادن (صحبت آزاد)... هر جمله انگلیسی که می‌خواهی بگو"
                } else {
                    "🎤 در حال گوش دادن... جمله هدف را با صدای بلند بخوان"
                }
            }

            override fun onBeginningOfSpeech() {}
            override fun onRmsChanged(rmsdB: Float) {}
            override fun onBufferReceived(buffer: ByteArray?) {}

            override fun onEndOfSpeech() {
                listening = false
                status = "⏳ در حال تحلیل و اصلاح جمله..."
            }

            override fun onError(error: Int) {
                listening = false
                status = when (error) {
                    SpeechRecognizer.ERROR_NO_MATCH -> "صدایی تشخیص داده نشد؛ واضح‌تر و نزدیک‌تر به میکروفون بگو."
                    SpeechRecognizer.ERROR_SPEECH_TIMEOUT -> "مهلت صحبت تمام شد؛ دوباره دکمه را بزن."
                    SpeechRecognizer.ERROR_AUDIO -> "خطا در ضبط صدا؛ میکروفون گوشی را بررسی کن."
                    SpeechRecognizer.ERROR_NETWORK, SpeechRecognizer.ERROR_NETWORK_TIMEOUT -> "مشکل اتصال شبکه برای تشخیص گفتار."
                    SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS -> "مجوز میکروفون داده نشده است."
                    else -> "خطای تشخیص گفتار ($error)؛ یک‌بار دیگر تلاش کن."
                }
                releaseRecognizer()
            }

            override fun onResults(results: Bundle?) {
                listening = false
                val spokenText = results
                    ?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
                    ?.firstOrNull()
                    .orEmpty()
                releaseRecognizer()

                if (spokenText.isBlank()) {
                    status = "متنی شنیده نشد؛ دوباره تلاش کن."
                    return
                }

                if (freeSpeakMode) {
                    val corrected = SpeechErrorAnalyzer.normalizeFreeSpeechText(spokenText)
                    feedback = SpeechFeedbackReport(
                        spokenText = spokenText,
                        correctedEnglish = corrected,
                        persianTranslation = "در حال ترجمه...",
                        accuracyPercent = 100,
                        missingWords = emptyList(),
                        mismatchedPairs = emptyList(),
                        tips = listOf("نسخه مرتب‌شده و اصلاح‌شده جمله را می‌توانی بشنوی یا به کارت‌ها اضافه کنی.")
                    )
                    status = "✅ جمله شما ثبت و اصلاح شد."
                    scope.launch {
                        val fa = OnlineFreeApi.googleTranslate(corrected, "en", "fa")
                        feedback = feedback?.copy(
                            persianTranslation = fa.ifBlank { "ترجمه در دسترس نیست" }
                        )
                    }
                } else {
                    val report = SpeechErrorAnalyzer.analyzeTargetSentence(target.frontEn, spokenText)
                    feedback = report
                    status = when {
                        report.accuracyPercent == 100 -> "🌟 عالی! جمله کاملاً درست و روان گفته شد."
                        report.accuracyPercent >= 70 -> "👍 خوب بود! غلط‌ها و کلمات جاافتاده زیر مشخص شده‌اند."
                        else -> "⚠️ نیاز به تمرین بیشتر دارد؛ بخش‌های اصلاح‌شده را ببین و دوباره بخوان."
                    }
                }
            }

            override fun onPartialResults(partialResults: Bundle?) {}
            override fun onEvent(eventType: Int, params: Bundle?) {}
        })

        rec.startListening(intent)
    }

    LazyColumn(
        modifier = Modifier.fillMaxSize().padding(14.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                FilterChip(
                    selected = !freeSpeakMode,
                    onClick = {
                        releaseRecognizer()
                        feedback = null
                        freeSpeakMode = false
                        status = "حالت تمرین جمله با اصلاح غلط فعال شد."
                    },
                    label = { Text("تمرین جمله و اصلاح غلط", fontSize = 12.sp) }
                )
                FilterChip(
                    selected = freeSpeakMode,
                    onClick = {
                        releaseRecognizer()
                        feedback = null
                        freeSpeakMode = true
                        status = "حالت صحبت آزاد و اصلاح جمله فعال شد."
                    },
                    label = { Text("صحبت آزاد و اصلاح", fontSize = 12.sp) }
                )
            }
        }

        if (!freeSpeakMode) {
            item {
                Card(
                    colors = CardDefaults.cardColors(containerColor = SurfaceCard),
                    shape = RoundedCornerShape(16.dp)
                ) {
                    Column(modifier = Modifier.padding(16.dp)) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = "جمله هدف • مورد ${(pos % cards.size.coerceAtLeast(1)) + 1}",
                                color = AccentCyan,
                                fontWeight = FontWeight.Bold,
                                fontSize = 13.sp
                            )
                            Row {
                                IconButton(onClick = {
                                    releaseRecognizer()
                                    feedback = null
                                    pos = (pos - 1 + cards.size.coerceAtLeast(1)) % cards.size.coerceAtLeast(1)
                                }) {
                                    Icon(Icons.Default.ArrowForward, contentDescription = "قبلی", tint = TextLight)
                                }
                                IconButton(onClick = {
                                    releaseRecognizer()
                                    feedback = null
                                    pos = (pos + 1) % cards.size.coerceAtLeast(1)
                                }) {
                                    Icon(Icons.Default.ArrowBack, contentDescription = "بعدی", tint = TextLight)
                                }
                            }
                        }

                        val spokenRef = feedback?.spokenText.orEmpty()
                        val spokenSet = remember(spokenRef) {
                            spokenRef.lowercase(Locale.US)
                                .replace("'", "")
                                .replace(Regex("[^a-z0-9\\s]"), " ")
                                .split(Regex("\\s+"))
                                .filter { it.isNotBlank() }
                                .toSet()
                        }

                        CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Ltr) {
                            val styled = buildAnnotatedString {
                                target.frontEn.split(" ").forEachIndexed { i, w ->
                                    val clean = w.lowercase(Locale.US)
                                        .replace("'", "")
                                        .replace(Regex("[^a-z0-9]"), "")
                                    val col = when {
                                        spokenRef.isEmpty() -> TextLight
                                        spokenSet.contains(clean) -> AccentGreen
                                        else -> AccentAmber
                                    }
                                    withStyle(
                                        SpanStyle(
                                            color = col,
                                            fontWeight = FontWeight.Bold,
                                            fontSize = 19.sp
                                        )
                                    ) {
                                        append(w)
                                    }
                                    if (i < target.frontEn.split(" ").lastIndex) append(" ")
                                }
                            }
                            Text(styled, lineHeight = 28.sp)
                        }

                        Spacer(modifier = Modifier.height(8.dp))
                        Text(target.backFa, color = TextMuted, fontSize = 14.sp)
                        Spacer(modifier = Modifier.height(14.dp))

                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            Button(
                                onClick = { speak(target.frontEn, null) },
                                colors = ButtonDefaults.buttonColors(containerColor = SurfaceElevated),
                                modifier = Modifier.weight(1f)
                            ) {
                                Text("🔊 گوش دادن", color = TextLight, fontSize = 12.sp)
                            }
                            Button(
                                onClick = {
                                    if (listening) releaseRecognizer() else startMic()
                                },
                                colors = ButtonDefaults.buttonColors(
                                    containerColor = if (listening) AccentRed else AccentGreen
                                ),
                                modifier = Modifier.weight(1f)
                            ) {
                                Text(
                                    text = if (listening) "⏹ توقف" else "🎤 شروع صحبت",
                                    color = BgDark,
                                    fontWeight = FontWeight.Bold,
                                    fontSize = 12.sp
                                )
                            }
                        }
                    }
                }
            }
        } else {
            item {
                Card(
                    colors = CardDefaults.cardColors(containerColor = SurfaceCard),
                    shape = RoundedCornerShape(16.dp)
                ) {
                    Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        Text(
                            text = "صحبت آزاد به انگلیسی + اصلاح و ترجمه",
                            color = AccentCyan,
                            fontWeight = FontWeight.Bold,
                            fontSize = 15.sp
                        )
                        Text(
                            text = "دکمه میکروفون را بزن و هر جمله‌ای می‌خواهی بگو تا متن گفته‌شده، نگارش اصلاح‌شده و ترجمه فارسی‌اش نمایش داده شود.",
                            color = TextMuted,
                            fontSize = 12.sp,
                            lineHeight = 19.sp
                        )
                        Button(
                            onClick = {
                                if (listening) releaseRecognizer() else startMic()
                            },
                            colors = ButtonDefaults.buttonColors(
                                containerColor = if (listening) AccentRed else AccentGreen
                            ),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Text(
                                text = if (listening) "⏹ توقف ضبط" else "🎤 شروع صحبت آزاد",
                                color = BgDark,
                                fontWeight = FontWeight.Bold
                            )
                        }
                    }
                }
            }
        }

        item {
            Card(
                colors = CardDefaults.cardColors(containerColor = SurfaceCard),
                shape = RoundedCornerShape(16.dp)
            ) {
                Column(
                    modifier = Modifier.padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Text(status, color = TextLight, fontSize = 13.sp, fontWeight = FontWeight.SemiBold)

                    feedback?.let { rep ->
                        HorizontalDivider(color = Color.White.copy(alpha = 0.08f))

                        Text("متن شنیده‌شده از میکروفون:", color = TextMuted, fontSize = 12.sp)
                        CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Ltr) {
                            Text(
                                text = rep.spokenText,
                                color = AccentCyan,
                                fontSize = 15.sp,
                                fontWeight = FontWeight.Bold
                            )
                        }

                        if (!freeSpeakMode) {
                            Text(
                                text = "امتیاز دقت: ${rep.accuracyPercent}%",
                                color = if (rep.accuracyPercent >= 75) AccentGreen else AccentAmber,
                                fontWeight = FontWeight.Bold,
                                fontSize = 14.sp
                            )
                        }

                        if (rep.mismatchedPairs.isNotEmpty()) {
                            Column(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clip(RoundedCornerShape(12.dp))
                                    .background(SurfaceElevated)
                                    .padding(12.dp),
                                verticalArrangement = Arrangement.spacedBy(4.dp)
                            ) {
                                Text("غلط‌های گرفته‌شده:", color = AccentRed, fontWeight = FontWeight.Bold, fontSize = 12.sp)
                                rep.mismatchedPairs.forEach { (wrong, right) ->
                                    CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Ltr) {
                                        Text(
                                            text = "✗ \"$wrong\"  →  ✓ \"$right\"",
                                            color = TextLight,
                                            fontSize = 13.sp
                                        )
                                    }
                                }
                            }
                        }

                        if (rep.missingWords.isNotEmpty()) {
                            Column(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clip(RoundedCornerShape(12.dp))
                                    .background(SurfaceElevated)
                                    .padding(12.dp)
                            ) {
                                Text("کلمات جاافتاده:", color = AccentAmber, fontWeight = FontWeight.Bold, fontSize = 12.sp)
                                Spacer(modifier = Modifier.height(4.dp))
                                CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Ltr) {
                                    Text(
                                        text = rep.missingWords.joinToString(", "),
                                        color = AccentAmber,
                                        fontWeight = FontWeight.Bold,
                                        fontSize = 14.sp
                                    )
                                }
                            }
                        }

                        if (rep.correctedEnglish.isNotBlank()) {
                            Column(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clip(RoundedCornerShape(12.dp))
                                    .background(SurfaceElevated)
                                    .border(1.dp, AccentGreen.copy(alpha = 0.35f), RoundedCornerShape(12.dp))
                                    .padding(12.dp),
                                verticalArrangement = Arrangement.spacedBy(6.dp)
                            ) {
                                Text("نسخه اصلاح‌شده و درست:", color = AccentGreen, fontWeight = FontWeight.Bold, fontSize = 12.sp)
                                CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Ltr) {
                                    Text(
                                        text = rep.correctedEnglish,
                                        color = TextLight,
                                        fontWeight = FontWeight.Bold,
                                        fontSize = 15.sp
                                    )
                                }
                                if (rep.persianTranslation.isNotBlank()) {
                                    Text(
                                        text = rep.persianTranslation,
                                        color = TextMuted,
                                        fontSize = 13.sp
                                    )
                                }
                                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                    FilledTonalButton(
                                        onClick = { speak(rep.correctedEnglish, null) },
                                        modifier = Modifier.weight(1f)
                                    ) {
                                        Text("🔊 شنیدن اصلاح‌شده", fontSize = 11.sp)
                                    }
                                    if (freeSpeakMode) {
                                        Button(
                                            onClick = {
                                                db.addCard(
                                                    StudyCard(
                                                        id = 0,
                                                        deckName = "مکالمه اصلاح‌شده",
                                                        frontEn = rep.correctedEnglish,
                                                        phonetic = "",
                                                        backFa = rep.persianTranslation,
                                                        exampleEn = rep.correctedEnglish,
                                                        exampleFa = rep.persianTranslation,
                                                        cardType = "SENTENCE"
                                                    )
                                                )
                                                onCardAdded()
                                                Toast.makeText(context, "به کارت‌ها اضافه شد", Toast.LENGTH_SHORT).show()
                                            },
                                            colors = ButtonDefaults.buttonColors(containerColor = AccentCyan),
                                            modifier = Modifier.weight(1f)
                                        ) {
                                            Text("➕ ذخیره در کارت‌ها", color = BgDark, fontWeight = FontWeight.Bold, fontSize = 11.sp)
                                        }
                                    }
                                }
                            }
                        }

                        if (rep.tips.isNotEmpty()) {
                            Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                                Text("نکات اصلاحی:", color = AccentCyan, fontWeight = FontWeight.Bold, fontSize = 12.sp)
                                rep.tips.forEach { tip ->
                                    Text("• $tip", color = TextLight.copy(alpha = 0.85f), fontSize = 12.sp, lineHeight = 18.sp)
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

// ==========================================
// بخش ۳: بخش آنلاین تقویت‌شده با سایت‌های معتبر پادکست
// ==========================================

@Composable
fun OnlineSection(
    db: ImanVaultDb,
    speak: (String, (() -> Unit)?) -> Unit,
    onImported: () -> Unit,
    onSendFeedback: () -> Unit
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()

    var wordInput by remember { mutableStateOf("") }
    var translating by remember { mutableStateOf(false) }
    var lookupResult by remember { mutableStateOf<TranslateLookupResult?>(null) }

    var podQuery by remember { mutableStateOf("زبان نصرت") }
    var episodes by remember { mutableStateOf<List<PodcastEpisode>>(emptyList()) }
    var loadingPod by remember { mutableStateOf(false) }
    var fetchLimit by remember { mutableIntStateOf(40) }
    var currentEp by remember { mutableStateOf<PodcastEpisode?>(null) }
    var player by remember { mutableStateOf<MediaPlayer?>(null) }
    var playing by remember { mutableStateOf(false) }

    fun openExternalUrl(url: String) {
        try {
            context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
        } catch (_: Exception) {
            Toast.makeText(context, "مرورگر در دسترس نیست", Toast.LENGTH_SHORT).show()
        }
    }

    fun copyAndOpenSiteSearch(exactTitleToCopy: String, siteUrl: String) {
        val cleanTitle = exactTitleToCopy.trim()
        val clipboard = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
        clipboard.setPrimaryClip(ClipData.newPlainText("EpisodeSearchQuery", cleanTitle))
        Toast.makeText(
            context,
            "عبارت «$cleanTitle» کپی شد؛ در باکس جستجوی سایت پیست کنید.",
            Toast.LENGTH_LONG
        ).show()
        openExternalUrl(siteUrl)
    }

    fun openExactEpisodeOnYouTube(ep: PodcastEpisode) {
        val exactQuery = "${ep.showName} ${ep.title}".trim()
        val encoded = URLEncoder.encode(exactQuery, "UTF-8")
        openExternalUrl("https://www.youtube.com/results?search_query=$encoded")
    }

    DisposableEffect(Unit) {
        onDispose { player?.release() }
    }

    fun doTranslateLookup() {
        if (wordInput.isBlank()) return
        translating = true
        scope.launch {
            val res = OnlineFreeApi.smartTranslateLookup(wordInput)
            translating = false
            if (res == null) {
                Toast.makeText(context, "ترجمه یافت نشد؛ اتصال اینترنت را بررسی کنید.", Toast.LENGTH_SHORT).show()
            } else {
                lookupResult = res
            }
        }
    }

    fun searchEp(q: String, limit: Int = fetchLimit) {
        val queryToRun = q.ifBlank { "زبان نصرت" }
        loadingPod = true
        scope.launch {
            episodes = OnlineFreeApi.searchPodcastsChronological(queryToRun, limit)
            loadingPod = false
        }
    }

    fun loadMoreChronological() {
        fetchLimit += 40
        searchEp(podQuery, fetchLimit)
    }

    fun playUrl(url: String, ep: PodcastEpisode? = null) {
        try {
            player?.release()
            if (ep != null) currentEp = ep
            val mp = MediaPlayer().apply {
                setAudioAttributes(
                    AudioAttributes.Builder()
                        .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                        .setUsage(AudioAttributes.USAGE_MEDIA)
                        .build()
                )
                setDataSource(url)
                setOnPreparedListener { playing = true; it.start() }
                prepareAsync()
            }
            player = mp
        } catch (_: Exception) {
            Toast.makeText(context, "پخش استریم ممکن نشد", Toast.LENGTH_SHORT).show()
        }
    }

    LaunchedEffect(Unit) { searchEp(podQuery, fetchLimit) }

    Box(modifier = Modifier.fillMaxSize()) {
        LazyColumn(
            modifier = Modifier.fillMaxSize().padding(horizontal = 14.dp, vertical = 12.dp),
            contentPadding = PaddingValues(bottom = 76.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            item {
                Card(
                    colors = CardDefaults.cardColors(containerColor = SurfaceCard),
                    shape = RoundedCornerShape(16.dp),
                    modifier = Modifier.border(1.dp, AccentCyan.copy(alpha = 0.25f), RoundedCornerShape(16.dp))
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth().padding(12.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = "ارسال پیشنهاد و تغییر به ${AppMeta.APP_NAME}",
                                color = TextLight,
                                fontWeight = FontWeight.Bold,
                                fontSize = 12.sp
                            )
                            Text(
                                text = AppMeta.FEEDBACK_EMAIL,
                                color = AccentCyan,
                                fontSize = 11.sp
                            )
                        }
                        Button(
                            onClick = onSendFeedback,
                            colors = ButtonDefaults.buttonColors(containerColor = AccentAmber),
                            contentPadding = PaddingValues(horizontal = 10.dp, vertical = 6.dp)
                        ) {
                            Icon(Icons.Default.Email, contentDescription = null, tint = BgDark, modifier = Modifier.size(16.dp))
                            Spacer(modifier = Modifier.width(4.dp))
                            Text("پیشنهاد", color = BgDark, fontWeight = FontWeight.Bold, fontSize = 11.sp)
                        }
                    }
                }
            }

            item {
                Card(colors = CardDefaults.cardColors(containerColor = SurfaceCard), shape = RoundedCornerShape(16.dp)) {
                    Column(modifier = Modifier.padding(14.dp)) {
                        Text(
                            text = "🌐 مترجم آنلاین (گوگل ترنسلیت) و افزودن سریع به کارت",
                            color = AccentCyan,
                            fontWeight = FontWeight.Bold,
                            fontSize = 14.sp
                        )
                        Spacer(modifier = Modifier.height(4.dp))
                        Text(
                            text = "هر کلمه یا جمله را به فارسی یا انگلیسی بنویس تا ترجمه‌اش زیر باکس بیاید و یک‌ضرب وارد کارت‌هایت شود.",
                            color = TextMuted.copy(alpha = 0.85f),
                            fontSize = 11.sp,
                            lineHeight = 17.sp
                        )
                        Spacer(modifier = Modifier.height(8.dp))
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                            OutlinedTextField(
                                value = wordInput,
                                onValueChange = { wordInput = it },
                                placeholder = { Text("مثلاً: سلام یا آب یا hello...", fontSize = 12.sp) },
                                singleLine = true,
                                modifier = Modifier.weight(1f),
                                colors = OutlinedTextFieldDefaults.colors(focusedTextColor = TextLight, unfocusedTextColor = TextLight)
                            )
                            Button(
                                onClick = { doTranslateLookup() },
                                colors = ButtonDefaults.buttonColors(containerColor = AccentGreen)
                            ) {
                                Text(if (translating) "..." else "جستجو", color = BgDark, fontWeight = FontWeight.Bold, fontSize = 12.sp)
                            }
                        }

                        lookupResult?.let { res ->
                            Spacer(modifier = Modifier.height(10.dp))
                            Column(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clip(RoundedCornerShape(12.dp))
                                    .background(SurfaceElevated)
                                    .border(1.dp, AccentCyan.copy(alpha = 0.35f), RoundedCornerShape(12.dp))
                                    .padding(12.dp),
                                verticalArrangement = Arrangement.spacedBy(6.dp)
                            ) {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Ltr) {
                                        Text(
                                            text = if (res.phonetic.isNotBlank()) "${res.englishText}  ${res.phonetic}" else res.englishText,
                                            color = AccentCyan,
                                            fontWeight = FontWeight.Bold,
                                            fontSize = 17.sp
                                        )
                                    }
                                    Row {
                                        IconButton(onClick = { speak(res.englishText, null) }) {
                                            Icon(Icons.Default.VolumeUp, contentDescription = "تلفظ", tint = AccentGreen)
                                        }
                                        IconButton(onClick = {
                                            val q = URLEncoder.encode(res.englishText, "UTF-8")
                                            openExternalUrl("https://www.google.com/search?tbm=isch&q=$q")
                                        }) {
                                            Icon(Icons.Default.Image, contentDescription = "تصویر", tint = AccentAmber)
                                        }
                                    }
                                }

                                Text(
                                    text = "معنی: ${res.persianText}",
                                    color = AccentGreen,
                                    fontWeight = FontWeight.Bold,
                                    fontSize = 15.sp
                                )

                                Spacer(modifier = Modifier.height(4.dp))
                                Button(
                                    onClick = {
                                        val isSentence = res.englishText.trim().contains(" ")
                                        db.addCard(
                                            StudyCard(
                                                id = 0,
                                                deckName = "ترجمه آنلاین",
                                                frontEn = res.englishText,
                                                phonetic = res.phonetic,
                                                backFa = res.persianText,
                                                exampleEn = if (isSentence) res.englishText else "",
                                                exampleFa = if (isSentence) res.persianText else "",
                                                cardType = if (isSentence) "SENTENCE" else "VOCAB"
                                            )
                                        )
                                        onImported()
                                        Toast.makeText(context, "«${res.englishText}» به کارت‌ها اضافه شد!", Toast.LENGTH_SHORT).show()
                                    },
                                    colors = ButtonDefaults.buttonColors(containerColor = AccentCyan),
                                    modifier = Modifier.fillMaxWidth()
                                ) {
                                    Icon(Icons.Default.AddCard, contentDescription = null, tint = BgDark)
                                    Spacer(modifier = Modifier.width(6.dp))
                                    Text("افزودن سریع به کارت‌ها", color = BgDark, fontWeight = FontWeight.Bold, fontSize = 12.sp)
                                }
                            }
                        }
                    }
                }
            }

            item {
                Card(colors = CardDefaults.cardColors(containerColor = SurfaceCard), shape = RoundedCornerShape(16.dp)) {
                    Column(modifier = Modifier.padding(14.dp)) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = "🎙️ استریم آنلاین پادکست (پیش‌فرض: زبان نصرت)",
                                color = AccentAmber,
                                fontWeight = FontWeight.Bold,
                                fontSize = 13.sp,
                                modifier = Modifier.weight(1f)
                            )
                            Button(
                                onClick = { loadMoreChronological() },
                                colors = ButtonDefaults.buttonColors(containerColor = AccentCyan),
                                contentPadding = PaddingValues(horizontal = 10.dp, vertical = 6.dp)
                            ) {
                                Text("بیشتر (تاریخ)", color = BgDark, fontWeight = FontWeight.Bold, fontSize = 11.sp)
                            }
                        }
                        Spacer(modifier = Modifier.height(6.dp))
                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(10.dp))
                                .background(Color.White.copy(alpha = 0.04f))
                                .border(1.dp, AccentAmber.copy(alpha = 0.25f), RoundedCornerShape(10.dp))
                                .padding(horizontal = 10.dp, vertical = 8.dp)
                        ) {
                            Text(
                                text = "💡 دسترسی مستقیم به سایت‌های معتبر پادکست (بدون نیاز به جستجو در گوگل): روی هر سایت زیر کلیک کن تا مستقیماً وارد همان مرجع شوی و پادکست گوش بدهی. همچنین در لیست قسمت‌ها، یوتیوب هر قسمت دقیقاً به همان قسمت وصل است و دکمه سایت عنوان را کپی می‌کند.",
                                color = TextLight.copy(alpha = 0.78f),
                                fontSize = 11.sp,
                                lineHeight = 18.sp
                            )
                        }

                        Spacer(modifier = Modifier.height(8.dp))
                        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            OutlinedButton(
                                onClick = { openExternalUrl(AppMeta.BBC_LEARNING_URL) },
                                modifier = Modifier.weight(1f)
                            ) {
                                Text("BBC Learning", color = AccentCyan, fontSize = 10.sp, maxLines = 1)
                            }
                            OutlinedButton(
                                onClick = { openExternalUrl(AppMeta.VOA_LEARNING_URL) },
                                modifier = Modifier.weight(1f)
                            ) {
                                Text("VOA English", color = AccentGreen, fontSize = 10.sp, maxLines = 1)
                            }
                            OutlinedButton(
                                onClick = { openExternalUrl(AppMeta.NPR_PODCASTS_URL) },
                                modifier = Modifier.weight(1f)
                            ) {
                                Text("NPR Podcasts", color = AccentAmber, fontSize = 10.sp, maxLines = 1)
                            }
                        }
                        Spacer(modifier = Modifier.height(6.dp))
                        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            OutlinedButton(
                                onClick = { openExternalUrl(AppMeta.CULIPS_PODCAST_URL) },
                                modifier = Modifier.weight(1f)
                            ) {
                                Text("Culips Podcast", color = AccentCyan, fontSize = 10.sp, maxLines = 1)
                            }
                            OutlinedButton(
                                onClick = { openExternalUrl(AppMeta.PODCAST_INDEX_URL) },
                                modifier = Modifier.weight(1f)
                            ) {
                                Text("Podcast Index", color = AccentGreen, fontSize = 10.sp, maxLines = 1)
                            }
                        }

                        Spacer(modifier = Modifier.height(8.dp))
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                            OutlinedTextField(
                                value = podQuery,
                                onValueChange = { podQuery = it },
                                placeholder = { Text("زبان نصرت یا BBC English...", fontSize = 12.sp) },
                                singleLine = true,
                                modifier = Modifier.weight(1f),
                                colors = OutlinedTextFieldDefaults.colors(focusedTextColor = TextLight, unfocusedTextColor = TextLight)
                            )
                            Button(onClick = { searchEp(podQuery, fetchLimit) }, colors = ButtonDefaults.buttonColors(containerColor = AccentCyan)) {
                                Text("جستجو", color = BgDark, fontWeight = FontWeight.Bold, fontSize = 12.sp)
                            }
                        }

                        Spacer(modifier = Modifier.height(8.dp))
                        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            OutlinedButton(
                                onClick = {
                                    podQuery = "زبان نصرت"
                                    searchEp("زبان نصرت", fetchLimit)
                                },
                                modifier = Modifier.weight(1f)
                            ) {
                                Text("زبان نصرت", color = AccentAmber, fontSize = 11.sp, maxLines = 1)
                            }
                            OutlinedButton(
                                onClick = {
                                    podQuery = "BBC 6 Minute English"
                                    searchEp("BBC 6 Minute English", fetchLimit)
                                },
                                modifier = Modifier.weight(1f)
                            ) {
                                Text("BBC 6 Min", color = AccentCyan, fontSize = 11.sp, maxLines = 1)
                            }
                        }
                    }
                }
            }

            currentEp?.let { ep ->
                item {
                    Card(colors = CardDefaults.cardColors(containerColor = SurfaceElevated), shape = RoundedCornerShape(14.dp)) {
                        Column(modifier = Modifier.padding(12.dp)) {
                            Text(
                                text = "در حال پخش: #${ep.orderNumber} • تاریخ انتشار: ${ep.releaseDateLabel}",
                                color = AccentAmber,
                                fontSize = 11.sp,
                                fontWeight = FontWeight.Bold
                            )
                            CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Ltr) {
                                Text(ep.title, color = TextLight, fontWeight = FontWeight.Bold, fontSize = 14.sp)
                            }
                            Spacer(modifier = Modifier.height(8.dp))
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                Button(onClick = { player?.let { it.seekTo((it.currentPosition - 5000).coerceAtLeast(0)) } }, modifier = Modifier.weight(1f)) {
                                    Text("⏪ ۵ ثانیه عقب", fontSize = 11.sp)
                                }
                                Button(
                                    onClick = {
                                        player?.let {
                                            if (it.isPlaying) { it.pause(); playing = false }
                                            else { it.start(); playing = true }
                                        }
                                    },
                                    colors = ButtonDefaults.buttonColors(containerColor = AccentGreen),
                                    modifier = Modifier.weight(1f)
                                ) { Text(if (playing) "⏸ مکث" else "▶ پخش", color = BgDark, fontWeight = FontWeight.Bold, fontSize = 11.sp) }
                            }
                        }
                    }
                }
            }

            if (loadingPod) {
                item { Box(Modifier.fillMaxWidth().padding(16.dp), contentAlignment = Alignment.Center) { CircularProgressIndicator(color = AccentCyan) } }
            } else {
                itemsIndexed(episodes, key = { idx, ep -> "${ep.orderNumber}_${ep.streamUrl}_$idx" }) { _, ep ->
                    val exactLabel = "${ep.showName} ${ep.title}".trim()
                    Card(colors = CardDefaults.cardColors(containerColor = SurfaceCard), shape = RoundedCornerShape(14.dp)) {
                        Column(modifier = Modifier.padding(12.dp)) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text(
                                    text = "ترتیب زمانی: #${ep.orderNumber}  •  تاریخ: ${ep.releaseDateLabel}",
                                    color = AccentAmber,
                                    fontSize = 11.sp,
                                    fontWeight = FontWeight.Bold
                                )
                                if (ep.minutes > 0) {
                                    Text("${ep.minutes} دقیقه", color = TextMuted, fontSize = 11.sp)
                                }
                            }
                            Spacer(modifier = Modifier.height(4.dp))
                            CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Ltr) {
                                Text(ep.title, color = TextLight, fontWeight = FontWeight.Bold, fontSize = 14.sp)
                                Text(ep.showName, color = AccentCyan, fontSize = 11.sp)
                                if (ep.summary.isNotBlank()) {
                                    Text(ep.summary, color = TextMuted, fontSize = 11.sp, maxLines = 2, overflow = TextOverflow.Ellipsis, modifier = Modifier.padding(top = 4.dp))
                                }
                            }
                            Spacer(modifier = Modifier.height(8.dp))
                            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                Button(
                                    onClick = { playUrl(ep.streamUrl, ep) },
                                    colors = ButtonDefaults.buttonColors(containerColor = AccentCyan),
                                    modifier = Modifier.weight(1f)
                                ) {
                                    Text("▶ استریم", color = BgDark, fontWeight = FontWeight.Bold, fontSize = 11.sp)
                                }
                                OutlinedButton(
                                    onClick = { openExactEpisodeOnYouTube(ep) }
                                ) {
                                    Text("یوتیوب", color = AccentAmber, fontSize = 11.sp)
                                }
                                OutlinedButton(
                                    onClick = { copyAndOpenSiteSearch(exactLabel, AppMeta.BBC_LEARNING_URL) }
                                ) {
                                    Text("سایت BBC", color = AccentGreen, fontSize = 11.sp)
                                }
                            }
                        }
                    }
                }
            }
        }

        ExtendedFloatingActionButton(
            onClick = { loadMoreChronological() },
            containerColor = AccentCyan,
            contentColor = BgDark,
            modifier = Modifier
                .align(Alignment.BottomStart)
                .padding(14.dp)
        ) {
            Icon(Icons.Default.ExpandMore, contentDescription = null)
            Spacer(modifier = Modifier.width(6.dp))
            Text(
                text = "قسمت‌های بیشتر (تاریخ)",
                fontWeight = FontWeight.Bold,
                fontSize = 12.sp
            )
        }
    }
}

// ==========================================
// بخش ۴: راهنمای ورود فایل، بک‌آپ و تزریق بک‌آپ
// ==========================================

@Composable
fun BackupAndImportSection(
    db: ImanVaultDb,
    onDataChanged: () -> Unit
) {
    val context = LocalContext.current
    var targetType by remember { mutableStateOf("SENTENCE") }
    var rawText by remember { mutableStateOf("") }
    var lastBackupJson by remember { mutableStateOf("") }

    val txtFilePicker = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.OpenDocument()
    ) { uri: Uri? ->
        if (uri != null) {
            try {
                val content = context.contentResolver.openInputStream(uri)?.bufferedReader()?.use { it.readText() }.orEmpty()
                if (content.isNotBlank()) {
                    val count = db.importDelimitedText(content, targetType, "واردشده از فایل متنی")
                    onDataChanged()
                    Toast.makeText(context, "$count مورد با موفقیت به دیتابیس اضافه شد.", Toast.LENGTH_LONG).show()
                }
            } catch (_: Exception) {
                Toast.makeText(context, "خطا در خواندن فایل متنی", Toast.LENGTH_SHORT).show()
            }
        }
    }

    val backupFilePicker = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.OpenDocument()
    ) { uri: Uri? ->
        if (uri != null) {
            try {
                val jsonStr = context.contentResolver.openInputStream(uri)?.bufferedReader()?.use { it.readText() }.orEmpty()
                val restored = db.restoreFromBackupJson(jsonStr)
                onDataChanged()
                Toast.makeText(context, "$restored مورد از فایل بک‌آپ تزریق شد.", Toast.LENGTH_LONG).show()
            } catch (_: Exception) {
                Toast.makeText(context, "فایل بک‌آپ معتبر نیست.", Toast.LENGTH_SHORT).show()
            }
        }
    }

    LazyColumn(
        modifier = Modifier.fillMaxSize().padding(14.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            Card(
                colors = CardDefaults.cardColors(containerColor = SurfaceElevated),
                shape = RoundedCornerShape(16.dp),
                modifier = Modifier.border(1.dp, AccentCyan, RoundedCornerShape(16.dp))
            ) {
                Column(modifier = Modifier.padding(14.dp)) {
                    Text("📌 راهنمای سریع افزودن فایل و بک‌آپ", color = AccentCyan, fontWeight = FontWeight.Bold, fontSize = 14.sp)
                    Spacer(modifier = Modifier.height(6.dp))
                    Text(AppMeta.IMPORT_GUIDE, color = TextLight, fontSize = 12.sp, lineHeight = 20.sp)
                }
            }
        }

        item {
            Card(colors = CardDefaults.cardColors(containerColor = SurfaceCard), shape = RoundedCornerShape(16.dp)) {
                Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("➕ افزودن متن یا لغت جدید به دیتابیس", color = AccentGreen, fontWeight = FontWeight.Bold, fontSize = 14.sp)
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        FilterChip(selected = targetType == "SENTENCE", onClick = { targetType = "SENTENCE" }, label = { Text("بخش شدوینگ / جمله") })
                        FilterChip(selected = targetType == "VOCAB", onClick = { targetType = "VOCAB" }, label = { Text("بخش لغت / Anki") })
                    }

                    OutlinedButton(
                        onClick = { txtFilePicker.launch(arrayOf("text/*", "application/octet-stream")) },
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Icon(Icons.Default.FileOpen, contentDescription = null, tint = AccentCyan)
                        Spacer(modifier = Modifier.width(6.dp))
                        Text("انتخاب فایل متنی (.txt / .csv) از گوشی", color = AccentCyan)
                    }

                    OutlinedTextField(
                        value = rawText,
                        onValueChange = { rawText = it },
                        placeholder = { Text("یا اینجا خط‌به‌خط بنویس:\nI speak English every day. | من هر روز انگلیسی صحبت می‌کنم.", fontSize = 12.sp) },
                        modifier = Modifier.fillMaxWidth().height(110.dp),
                        colors = OutlinedTextFieldDefaults.colors(focusedTextColor = TextLight, unfocusedTextColor = TextLight)
                    )

                    Button(
                        onClick = {
                            if (rawText.isNotBlank()) {
                                val added = db.importDelimitedText(rawText, targetType, "افزوده‌شده دستی")
                                rawText = ""
                                onDataChanged()
                                Toast.makeText(context, "$added مورد به دیتابیس اضافه شد.", Toast.LENGTH_SHORT).show()
                            }
                        },
                        colors = ButtonDefaults.buttonColors(containerColor = AccentGreen),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Text("ذخیره خطوط در دیتابیس داخلی", color = BgDark, fontWeight = FontWeight.Bold)
                    }
                }
            }
        }

        item {
            Card(colors = CardDefaults.cardColors(containerColor = SurfaceCard), shape = RoundedCornerShape(16.dp)) {
                Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("💾 بک‌آپ‌گیری و تزریق بک‌آپ", color = AccentAmber, fontWeight = FontWeight.Bold, fontSize = 14.sp)
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Button(
                            onClick = {
                                lastBackupJson = db.exportBackupJson()
                                val shareIntent = Intent(Intent.ACTION_SEND).apply {
                                    type = "text/plain"
                                    putExtra(Intent.EXTRA_SUBJECT, "Iman.English Backup")
                                    putExtra(Intent.EXTRA_TEXT, lastBackupJson)
                                }
                                context.startActivity(Intent.createChooser(shareIntent, "ذخیره یا اشتراک‌گذاری بک‌آپ"))
                            },
                            colors = ButtonDefaults.buttonColors(containerColor = AccentCyan),
                            modifier = Modifier.weight(1f)
                        ) {
                            Text("گرفتن بک‌آپ", color = BgDark, fontWeight = FontWeight.Bold, fontSize = 12.sp)
                        }

                        Button(
                            onClick = { backupFilePicker.launch(arrayOf("text/*", "application/json", "application/octet-stream")) },
                            colors = ButtonDefaults.buttonColors(containerColor = AccentAmber),
                            modifier = Modifier.weight(1f)
                        ) {
                            Text("تزریق بک‌آپ", color = BgDark, fontWeight = FontWeight.Bold, fontSize = 12.sp)
                        }
                    }

                    if (lastBackupJson.isNotBlank()) {
                        Text(
                            text = "متن بک‌آپ آماده است و می‌توانید آن را به صورت فایل .txt ذخیره کنید.",
                            color = AccentGreen,
                            fontSize = 11.sp
                        )
                    }
                }
            }
        }
    }
}
