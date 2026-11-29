package com.iman.english

import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.database.sqlite.SQLiteDatabase
import android.database.sqlite.SQLiteOpenHelper
import android.media.MediaPlayer
import android.os.Bundle
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.spring
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONArray
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder
import java.util.Locale

data class StudyCard(
    val id: Int,
    val english: String,
    val persian: String,
    val category: String,
    val isLearned: Boolean
)

data class PodcastEpisode(
    val number: Int,
    val title: String,
    val subtitle: String,
    val audioUrl: String
)

data class WordAnalysis(
    val expectedWord: String,
    val status: WordStatus
)

enum class WordStatus {
    MATCH, MISSING, MISMATCH
}

class ImanDbHelper(context: Context) : SQLiteOpenHelper(context, "iman_english_10k.db", null, 1) {
    override fun onCreate(db: SQLiteDatabase) {
        db.execSQL(
            """
            CREATE TABLE cards (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                english TEXT NOT NULL,
                persian TEXT NOT NULL,
                category TEXT NOT NULL,
                is_learned INTEGER DEFAULT 0
            )
            """.trimIndent()
        )
        db.execSQL("CREATE INDEX idx_category ON cards(category)")
        db.execSQL("CREATE INDEX idx_learned ON cards(is_learned)")
    }

    override fun onUpgrade(db: SQLiteDatabase, oldVersion: Int, newVersion: Int) {
        db.execSQL("DROP TABLE IF EXISTS cards")
        onCreate(db)
    }

    fun ensureSeeded() {
        val count = getTotalCount()
        if (count >= 10000) return

        val generated = OfflineData.generateAllCards()
        val db = writableDatabase
        db.beginTransaction()
        try {
            db.delete("cards", null, null)
            for (item in generated) {
                val values = ContentValues().apply {
                    put("english", item.first)
                    put("persian", item.second)
                    put("category", item.third)
                    put("is_learned", 0)
                }
                db.insert("cards", null, values)
            }
            db.setTransactionSuccessful()
        } finally {
            db.endTransaction()
        }
    }

    fun getTotalCount(): Int {
        val cursor = readableDatabase.rawQuery("SELECT COUNT(*) FROM cards", null)
        cursor.use {
            return if (it.moveToFirst()) it.getInt(0) else 0
        }
    }

    fun getLearnedCount(): Int {
        val cursor = readableDatabase.rawQuery("SELECT COUNT(*) FROM cards WHERE is_learned = 1", null)
        cursor.use {
            return if (it.moveToFirst()) it.getInt(0) else 0
        }
    }

    fun getCards(category: String = "All", onlyUnlearned: Boolean = false, query: String = ""): List<StudyCard> {
        val whereClauses = mutableListOf<String>()
        val args = mutableListOf<String>()

        if (category != "All") {
            whereClauses.add("category = ?")
            args.add(category)
        }
        if (onlyUnlearned) {
            whereClauses.add("is_learned = 0")
        }
        if (query.isNotBlank()) {
            whereClauses.add("(english LIKE ? OR persian LIKE ?)")
            val pattern = "%${query.trim()}%"
            args.add(pattern)
            args.add(pattern)
        }

        val whereSql = if (whereClauses.isEmpty()) "" else "WHERE ${whereClauses.joinToString(" AND ")}"
        val cursor = readableDatabase.rawQuery(
            "SELECT id, english, persian, category, is_learned FROM cards $whereSql ORDER BY id ASC LIMIT 250",
            args.toTypedArray()
        )

        val result = mutableListOf<StudyCard>()
        cursor.use {
            while (it.moveToNext()) {
                result.add(
                    StudyCard(
                        id = it.getInt(0),
                        english = it.getString(1),
                        persian = it.getString(2),
                        category = it.getString(3),
                        isLearned = it.getInt(4) == 1
                    )
                )
            }
        }
        return result
    }

    fun setLearned(id: Int, learned: Boolean) {
        val values = ContentValues().apply {
            put("is_learned", if (learned) 1 else 0)
        }
        writableDatabase.update("cards", values, "id = ?", arrayOf(id.toString()))
    }
}

private val AccentIndigo = Color(0xFF4F46E5)
private val AccentCyan = Color(0xFF06B6D4)
private val AccentEmerald = Color(0xFF10B981)
private val AccentAmber = Color(0xFFF59E0B)
private val AccentRose = Color(0xFFF43F5E)

private val DarkColorScheme = darkColorScheme(
    primary = AccentIndigo,
    secondary = AccentCyan,
    tertiary = AccentEmerald,
    background = Color(0xFF090D16),
    surface = Color(0xFF111827),
    surfaceVariant = Color(0xFF1E293B),
    onPrimary = Color.White,
    onBackground = Color(0xFFF8FAFC),
    onSurface = Color(0xFFF8FAFC),
    onSurfaceVariant = Color(0xFF94A3B8)
)

private val LightColorScheme = lightColorScheme(
    primary = AccentIndigo,
    secondary = Color(0xFF0284C7),
    tertiary = Color(0xFF059669),
    background = Color(0xFFF4F7FB),
    surface = Color.White,
    surfaceVariant = Color(0xFFE2E8F0),
    onPrimary = Color.White,
    onBackground = Color(0xFF0F172A),
    onSurface = Color(0xFF0F172A),
    onSurfaceVariant = Color(0xFF475569)
)

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            var isDark by remember { mutableStateOf(true) }
            MaterialTheme(colorScheme = if (isDark) DarkColorScheme else LightColorScheme) {
                CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Rtl) {
                    ImanEnglishApp(isDark = isDark, onToggleTheme = { isDark = !isDark })
                }
            }
        }
    }
}

private enum class AppTab(val label: String, val icon: ImageVector) {
    CARDS("کارت‌ها", Icons.Rounded.Style),
    SPEAKING("اسپیکینگ", Icons.Rounded.RecordVoiceOver),
    TRANSLATE("ترجمه", Icons.Rounded.Translate),
    PODCAST("پادکست", Icons.Rounded.Headphones)
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ImanEnglishApp(isDark: Boolean, onToggleTheme: () -> Unit) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val dbHelper = remember { ImanDbHelper(context) }

    var isSeeding by remember { mutableStateOf(true) }
    var totalCount by remember { mutableIntStateOf(0) }
    var learnedCount by remember { mutableIntStateOf(0) }
    var currentTab by remember { mutableStateOf(AppTab.CARDS) }

    fun refreshStats() {
        totalCount = dbHelper.getTotalCount()
        learnedCount = dbHelper.getLearnedCount()
    }

    LaunchedEffect(Unit) {
        withContext(Dispatchers.IO) {
            dbHelper.ensureSeeded()
        }
        refreshStats()
        isSeeding = false
    }

    Scaffold(
        topBar = {
            TopAppBar(
                title = {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Box(
                            modifier = Modifier
                                .size(38.dp)
                                .clip(RoundedCornerShape(12.dp))
                                .background(Brush.linearGradient(listOf(AccentIndigo, AccentCyan))),
                            contentAlignment = Alignment.Center
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.AutoAwesome,
                                contentDescription = null,
                                tint = Color.White,
                                modifier = Modifier.size(20.dp)
                            )
                        }
                        Spacer(modifier = Modifier.width(10.dp))
                        Column {
                            Text(
                                text = "Iman.English",
                                fontWeight = FontWeight.Bold,
                                fontSize = 18.sp
                            )
                            Text(
                                text = if (isSeeding) "در حال آماده‌سازی ۱۰,۰۰۰ کارت..." else "$learnedCount از $totalCount کارت یادگرفته شده",
                                fontSize = 11.sp,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                    }
                },
                actions = {
                    IconButton(onClick = onToggleTheme) {
                        Icon(
                            imageVector = if (isDark) Icons.Rounded.LightMode else Icons.Rounded.DarkMode,
                            contentDescription = "تغییر تم"
                        )
                    }
                },
                colors = TopAppBarDefaults.topAppBarColors(
                    containerColor = MaterialTheme.colorScheme.background
                )
            )
        },
        bottomBar = {
            NavigationBar(
                containerColor = MaterialTheme.colorScheme.surface,
                tonalElevation = 6.dp
            ) {
                AppTab.entries.forEach { tab ->
                    NavigationBarItem(
                        selected = currentTab == tab,
                        onClick = { currentTab = tab },
                        icon = { Icon(imageVector = tab.icon, contentDescription = tab.label) },
                        label = { Text(tab.label, fontSize = 11.sp, fontWeight = FontWeight.Medium) }
                    )
                }
            }
        }
    ) { innerPadding ->
        Box(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding)
                .background(MaterialTheme.colorScheme.background)
        ) {
            if (isSeeding) {
                Column(
                    modifier = Modifier.align(Alignment.Center),
                    horizontalAlignment = Alignment.CenterHorizontally
                ) {
                    CircularProgressIndicator(color = AccentCyan)
                    Spacer(modifier = Modifier.height(14.dp))
                    Text("در حال ساخت دیتابیس ۱۰,۰۰۰ کارتی...", fontWeight = FontWeight.SemiBold)
                }
            } else {
                when (currentTab) {
                    AppTab.CARDS -> CardsSection(
                        dbHelper = dbHelper,
                        totalCount = totalCount,
                        learnedCount = learnedCount,
                        onStatsChanged = { refreshStats() }
                    )
                    AppTab.SPEAKING -> SpeakingSection(dbHelper = dbHelper)
                    AppTab.TRANSLATE -> TranslateSection()
                    AppTab.PODCAST -> PodcastSection()
                }
            }
        }
    }
}

@Composable
fun CardsSection(
    dbHelper: ImanDbHelper,
    totalCount: Int,
    learnedCount: Int,
    onStatsChanged: () -> Unit
) {
    var selectedCategory by remember { mutableStateOf("All") }
    var onlyUnlearned by remember { mutableStateOf(false) }
    var searchQuery by remember { mutableStateOf("") }
    var cards by remember { mutableStateOf<List<StudyCard>>(emptyList()) }
    var revealedIds by remember { mutableStateOf<Set<Int>>(emptySet()) }

    LaunchedEffect(selectedCategory, onlyUnlearned, searchQuery, learnedCount) {
        cards = withContext(Dispatchers.IO) {
            dbHelper.getCards(selectedCategory, onlyUnlearned, searchQuery)
        }
    }

    val progress = if (totalCount > 0) learnedCount.toFloat() / totalCount.toFloat() else 0f

    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(horizontal = 16.dp)
    ) {
        Card(
            shape = RoundedCornerShape(22.dp),
            colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
            modifier = Modifier.fillMaxWidth()
        ) {
            Column(modifier = Modifier.padding(16.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text("پیشرفت کل مخزن آفلاین", fontWeight = FontWeight.Bold, fontSize = 14.sp)
                    Text("${(progress * 100).toInt()}%", color = AccentEmerald, fontWeight = FontWeight.Bold)
                }
                Spacer(modifier = Modifier.height(8.dp))
                LinearProgressIndicator(
                    progress = { progress },
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(8.dp)
                        .clip(CircleShape),
                    color = AccentEmerald,
                    trackColor = MaterialTheme.colorScheme.surfaceVariant
                )
            }
        }

        Spacer(modifier = Modifier.height(10.dp))

        OutlinedTextField(
            value = searchQuery,
            onValueChange = { searchQuery = it },
            modifier = Modifier.fillMaxWidth(),
            placeholder = { Text("جستجو در جملات و واژگان...") },
            leadingIcon = { Icon(Icons.Rounded.Search, contentDescription = null) },
            trailingIcon = {
                if (searchQuery.isNotEmpty()) {
                    IconButton(onClick = { searchQuery = "" }) {
                        Icon(Icons.Rounded.Close, contentDescription = "پاک کردن")
                    }
                }
            },
            singleLine = true,
            shape = RoundedCornerShape(16.dp)
        )

        Spacer(modifier = Modifier.height(10.dp))

        Row(
            modifier = Modifier
                .fillMaxWidth()
                .horizontalScroll(rememberScrollState()),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            val categories = listOf(
                "All" to "همه (${totalCount})",
                "Sentence" to "جملات (۸,۵۰۰)",
                "Vocabulary" to "واژگان (۱,۵۰۰)"
            )
            categories.forEach { (key, title) ->
                FilterChip(
                    selected = selectedCategory == key,
                    onClick = { selectedCategory = key },
                    label = { Text(title, fontSize = 12.sp) }
                )
            }
            FilterChip(
                selected = onlyUnlearned,
                onClick = { onlyUnlearned = !onlyUnlearned },
                label = { Text("فقط مانده‌ها", fontSize = 12.sp) },
                leadingIcon = {
                    Icon(Icons.Rounded.FilterList, contentDescription = null, modifier = Modifier.size(16.dp))
                }
            )
        }

        Spacer(modifier = Modifier.height(10.dp))

        LazyColumn(
            verticalArrangement = Arrangement.spacedBy(10.dp),
            contentPadding = PaddingValues(bottom = 16.dp)
        ) {
            items(cards, key = { it.id }) { card ->
                val isRevealed = card.id in revealedIds
                Card(
                    shape = RoundedCornerShape(20.dp),
                    colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                    modifier = Modifier
                        .fillMaxWidth()
                        .clickable {
                            revealedIds = if (isRevealed) revealedIds - card.id else revealedIds + card.id
                        }
                ) {
                    Column(modifier = Modifier.padding(16.dp)) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Surface(
                                color = if (card.category == "Sentence") AccentIndigo.copy(alpha = 0.16f) else AccentCyan.copy(alpha = 0.16f),
                                shape = RoundedCornerShape(8.dp)
                            ) {
                                Text(
                                    text = if (card.category == "Sentence") "جمله" else "واژه و عبارت",
                                    color = if (card.category == "Sentence") AccentIndigo else AccentCyan,
                                    fontSize = 11.sp,
                                    fontWeight = FontWeight.SemiBold,
                                    modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp)
                                )
                            }

                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Text(
                                    text = if (card.isLearned) "یادگرفته شده" else "در حال یادگیری",
                                    fontSize = 11.sp,
                                    color = if (card.isLearned) AccentEmerald else MaterialTheme.colorScheme.onSurfaceVariant
                                )
                                Checkbox(
                                    checked = card.isLearned,
                                    onCheckedChange = { checked ->
                                        dbHelper.setLearned(card.id, checked)
                                        onStatsChanged()
                                    }
                                )
                            }
                        }

                        CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Ltr) {
                            Text(
                                text = card.english,
                                fontSize = 17.sp,
                                fontWeight = FontWeight.Bold,
                                textAlign = TextAlign.Left,
                                modifier = Modifier.fillMaxWidth()
                            )
                        }

                        Spacer(modifier = Modifier.height(6.dp))

                        AnimatedVisibility(visible = isRevealed) {
                            Text(
                                text = card.persian,
                                fontSize = 14.sp,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                                modifier = Modifier.padding(top = 4.dp)
                            )
                        }

                        if (!isRevealed) {
                            Text(
                                text = "برای دیدن معنی فارسی ضربه بزنید",
                                fontSize = 11.sp,
                                color = AccentCyan,
                                modifier = Modifier.padding(top = 4.dp)
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun SpeakingSection(dbHelper: ImanDbHelper) {
    val context = LocalContext.current
    val practiceCards = remember {
        dbHelper.getCards("Sentence", false, "").take(100)
    }
    var index by remember { mutableIntStateOf(0) }
    var spokenText by remember { mutableStateOf("") }
    var isListening by remember { mutableStateOf(false) }
    var freeMode by remember { mutableStateOf(false) }
    var analysis by remember { mutableStateOf<List<WordAnalysis>>(emptyList()) }

    val currentCard = practiceCards.getOrNull(index) ?: StudyCard(
        0,
        "I really want to speak English clearly.",
        "من واقعاً می‌خواهم انگلیسی را واضح صحبت کنم.",
        "Sentence",
        false
    )

    fun analyzeSpeech(target: String, actual: String): List<WordAnalysis> {
        val targetTokens = target.lowercase()
            .replace(Regex("[^a-z0-9'\\s]"), "")
            .split(Regex("\\s+"))
            .filter { it.isNotBlank() }

        val actualTokens = actual.lowercase()
            .replace(Regex("[^a-z0-9'\\s]"), "")
            .split(Regex("\\s+"))
            .filter { it.isNotBlank() }
            .toSet()

        return targetTokens.map { word ->
            if (word in actualTokens) {
                WordAnalysis(word, WordStatus.MATCH)
            } else {
                WordAnalysis(word, WordStatus.MISSING)
            }
        }
    }

    val recognizer = remember {
        if (SpeechRecognizer.isRecognitionAvailable(context)) {
            SpeechRecognizer.createSpeechRecognizer(context)
        } else null
    }

    DisposableEffect(recognizer) {
        onDispose { recognizer?.destroy() }
    }

    fun startListening() {
        if (recognizer == null) {
            spokenText = "تشخیص گفتار روی این دستگاه در دسترس نیست."
            return
        }
        val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
            putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            putExtra(RecognizerIntent.EXTRA_LANGUAGE, "en-US")
            putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
        }
        recognizer.setRecognitionListener(object : RecognitionListener {
            override fun onReadyForSpeech(params: Bundle?) { isListening = true }
            override fun onBeginningOfSpeech() {}
            override fun onRmsChanged(rmsdB: Float) {}
            override fun onBufferReceived(buffer: ByteArray?) {}
            override fun onEndOfSpeech() { isListening = false }
            override fun onError(error: Int) {
                isListening = false
                spokenText = "صدایی دریافت نشد؛ دوباره تلاش کنید."
            }
            override fun onResults(results: Bundle?) {
                isListening = false
                val matches = results?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
                val recognized = matches?.firstOrNull().orEmpty()
                spokenText = recognized
                if (!freeMode) {
                    analysis = analyzeSpeech(currentCard.english, recognized)
                }
            }
            override fun onPartialResults(partialResults: Bundle?) {
                val matches = partialResults?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
                val partial = matches?.firstOrNull()
                if (!partial.isNullOrBlank()) {
                    spokenText = partial
                }
            }
            override fun onEvent(eventType: Int, params: Bundle?) {}
        })
        recognizer.startListening(intent)
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text("تمرین شادوینگ و تحلیل گفتار", fontWeight = FontWeight.Bold, fontSize = 16.sp)
            FilterChip(
                selected = freeMode,
                onClick = {
                    freeMode = !freeMode
                    analysis = emptyList()
                },
                label = { Text(if (freeMode) "حالت آزاد" else "تطبیق با جمله", fontSize = 12.sp) }
            )
        }

        if (!freeMode) {
            Card(
                shape = RoundedCornerShape(22.dp),
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(modifier = Modifier.padding(18.dp)) {
                    Text("جمله هدف برای تکرار:", fontSize = 12.sp, color = AccentCyan)
                    Spacer(modifier = Modifier.height(6.dp))
                    CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Ltr) {
                        Text(
                            text = currentCard.english,
                            fontSize = 19.sp,
                            fontWeight = FontWeight.Bold,
                            textAlign = TextAlign.Left,
                            modifier = Modifier.fillMaxWidth()
                        )
                    }
                    Spacer(modifier = Modifier.height(8.dp))
                    Text(currentCard.persian, fontSize = 14.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)

                    Spacer(modifier = Modifier.height(14.dp))
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        OutlinedButton(onClick = {
                            if (index > 0) {
                                index--
                                spokenText = ""
                                analysis = emptyList()
                            }
                        }) {
                            Text("قبلی")
                        }
                        Button(onClick = {
                            if (index < practiceCards.lastIndex) {
                                index++
                                spokenText = ""
                                analysis = emptyList()
                            }
                        }) {
                            Text("جمله بعدی")
                        }
                    }
                }
            }
        }

        Card(
            shape = RoundedCornerShape(22.dp),
            colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
            modifier = Modifier.fillMaxWidth()
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(18.dp),
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                Box(
                    modifier = Modifier
                        .size(72.dp)
                        .clip(CircleShape)
                        .background(if (isListening) AccentRose else AccentIndigo)
                        .clickable { startListening() },
                    contentAlignment = Alignment.Center
                ) {
                    Icon(
                        imageVector = if (isListening) Icons.Rounded.GraphicEq else Icons.Rounded.Mic,
                        contentDescription = "شروع ضبط صدا",
                        tint = Color.White,
                        modifier = Modifier.size(34.dp)
                    )
                }
                Spacer(modifier = Modifier.height(10.dp))
                Text(
                    text = if (isListening) "در حال گوش دادن... واضح صحبت کنید" else "برای صحبت کردن ضربه بزنید",
                    fontSize = 13.sp,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )

                if (spokenText.isNotBlank()) {
                    Spacer(modifier = Modifier.height(14.dp))
                    CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Ltr) {
                        Text(
                            text = spokenText,
                            fontSize = 16.sp,
                            fontWeight = FontWeight.SemiBold,
                            textAlign = TextAlign.Left,
                            modifier = Modifier.fillMaxWidth()
                        )
                    }
                }
            }
        }

        if (!freeMode && analysis.isNotEmpty()) {
            val missingWords = analysis.filter { it.status == WordStatus.MISSING }.map { it.expectedWord }
            Card(
                shape = RoundedCornerShape(22.dp),
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(modifier = Modifier.padding(16.dp)) {
                    Text("تحلیل کلمه‌به‌کلمه تلفظ:", fontWeight = FontWeight.Bold, fontSize = 14.sp)
                    Spacer(modifier = Modifier.height(10.dp))

                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        analysis.forEach { item ->
                            val bg = if (item.status == WordStatus.MATCH)
                                AccentEmerald.copy(alpha = 0.18f)
                            else
                                AccentRose.copy(alpha = 0.18f)
                            val fg = if (item.status == WordStatus.MATCH) AccentEmerald else AccentRose
                            Surface(color = bg, shape = RoundedCornerShape(10.dp)) {
                                Text(
                                    text = item.expectedWord,
                                    color = fg,
                                    fontWeight = FontWeight.Bold,
                                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp)
                                )
                            }
                        }
                    }

                    if (missingWords.isNotEmpty()) {
                        Spacer(modifier = Modifier.height(12.dp))
                        Text(
                            text = "کلمات جاافتاده یا نامفهوم: ${missingWords.joinToString(", ")}",
                            color = AccentAmber,
                            fontSize = 13.sp,
                            fontWeight = FontWeight.Medium
                        )
                    } else {
                        Spacer(modifier = Modifier.height(12.dp))
                        Text(
                            text = "عالی بود! تمام کلمات جمله با موفقیت تشخیص داده شدند.",
                            color = AccentEmerald,
                            fontSize = 13.sp,
                            fontWeight = FontWeight.SemiBold
                        )
                    }
                }
            }
        }
    }
}

@Composable
fun TranslateSection() {
    val scope = rememberCoroutineScope()
    var inputText by remember { mutableStateOf("") }
    var translatedText by remember { mutableStateOf("") }
    var targetLang by remember { mutableStateOf("fa") }
    var isLoading by remember { mutableStateOf(false) }

    fun translateNow() {
        if (inputText.isBlank()) return
        isLoading = true
        scope.launch {
            val result = withContext(Dispatchers.IO) {
                try {
                    val encoded = URLEncoder.encode(inputText.trim(), "UTF-8")
                    val url = URL("https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=$targetLang&dt=t&q=$encoded")
                    val conn = (url.openConnection() as HttpURLConnection).apply {
                        requestMethod = "GET"
                        connectTimeout = 8000
                        readTimeout = 8000
                    }
                    val body = conn.inputStream.bufferedReader().use { it.readText() }
                    val root = JSONArray(body)
                    val segments = root.getJSONArray(0)
                    buildString {
                        for (i in 0 until segments.length()) {
                            append(segments.getJSONArray(i).getString(0))
                        }
                    }
                } catch (_: Exception) {
                    "خطا در ارتباط با سرویس ترجمه. اتصال اینترنت را بررسی کنید."
                }
            }
            translatedText = result
            isLoading = false
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Text("مترجم آنلاین هوشمند", fontWeight = FontWeight.Bold, fontSize = 16.sp)

        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            FilterChip(
                selected = targetLang == "fa",
                onClick = { targetLang = "fa" },
                label = { Text("ترجمه به فارسی") }
            )
            FilterChip(
                selected = targetLang == "en",
                onClick = { targetLang = "en" },
                label = { Text("ترجمه به انگلیسی") }
            )
        }

        OutlinedTextField(
            value = inputText,
            onValueChange = { inputText = it },
            modifier = Modifier
                .fillMaxWidth()
                .height(140.dp),
            placeholder = { Text("متن خود را وارد کنید...") },
            shape = RoundedCornerShape(18.dp)
        )

        Button(
            onClick = { translateNow() },
            enabled = !isLoading,
            modifier = Modifier
                .fillMaxWidth()
                .height(48.dp),
            shape = RoundedCornerShape(14.dp)
        ) {
            if (isLoading) {
                CircularProgressIndicator(modifier = Modifier.size(20.dp), strokeWidth = 2.dp, color = Color.White)
            } else {
                Text("ترجمه کن", fontWeight = FontWeight.Bold)
            }
        }

        if (translatedText.isNotBlank()) {
            Card(
                shape = RoundedCornerShape(18.dp),
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                modifier = Modifier.fillMaxWidth()
            ) {
                Text(
                    text = translatedText,
                    fontSize = 16.sp,
                    modifier = Modifier.padding(16.dp)
                )
            }
        }
    }
}

@Composable
fun PodcastSection() {
    val episodes = remember {
        listOf(
            PodcastEpisode(1, "Episode 01 — Daily Routines", "مکالمات روزمره و عادت‌های صبحگاهی", "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3"),
            PodcastEpisode(2, "Episode 02 — Cafe & Hospitality", "عبارت‌های کاربردی کافه و برخورد با مشتری", "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3"),
            PodcastEpisode(3, "Episode 03 — Shadowing Practice", "تمرین شنیداری و ریتم طبیعی صحبت کردن", "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-3.mp3"),
            PodcastEpisode(4, "Episode 04 — Confidence at Work", "ارتباط موثر و اعتمادبه‌نفس در محیط کار", "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-4.mp3")
        )
    }

    var activeEpisode by remember { mutableStateOf<PodcastEpisode?>(null) }
    var isPlaying by remember { mutableStateOf(false) }
    val mediaPlayer = remember { MediaPlayer() }

    DisposableEffect(mediaPlayer) {
        onDispose {
            try {
                if (mediaPlayer.isPlaying) mediaPlayer.stop()
                mediaPlayer.release()
            } catch (_: Exception) {
            }
        }
    }

    fun playEpisode(ep: PodcastEpisode) {
        try {
            if (activeEpisode?.number == ep.number && isPlaying) {
                mediaPlayer.pause()
                isPlaying = false
                return
            }
            mediaPlayer.reset()
            mediaPlayer.setDataSource(ep.audioUrl)
            mediaPlayer.prepareAsync()
            mediaPlayer.setOnPreparedListener {
                it.start()
                activeEpisode = ep
                isPlaying = true
            }
        } catch (_: Exception) {
            isPlaying = false
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        Text("پادکست‌های آموزشی (ترتیب زمانی)", fontWeight = FontWeight.Bold, fontSize = 16.sp)

        LazyColumn(verticalArrangement = Arrangement.spacedBy(10.dp)) {
            items(episodes, key = { it.number }) { ep ->
                val selected = activeEpisode?.number == ep.number && isPlaying
                Card(
                    shape = RoundedCornerShape(18.dp),
                    colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                    modifier = Modifier
                        .fillMaxWidth()
                        .clickable { playEpisode(ep) }
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(14.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(ep.title, fontWeight = FontWeight.Bold, fontSize = 14.sp)
                            Spacer(modifier = Modifier.height(4.dp))
                            Text(ep.subtitle, fontSize = 12.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        }
                        IconButton(onClick = { playEpisode(ep) }) {
                            Icon(
                                imageVector = if (selected) Icons.Rounded.PauseCircleFilled else Icons.Rounded.PlayCircleFilled,
                                contentDescription = null,
                                tint = AccentCyan,
                                modifier = Modifier.size(36.dp)
                            )
                        }
                    }
                }
            }
        }
    }
}
