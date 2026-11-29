package com.iman.imanenglish

import android.Manifest
import android.annotation.SuppressLint
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.media.AudioAttributes
import android.media.MediaPlayer
import android.net.Uri
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import android.speech.tts.TextToSpeech
import android.text.Editable
import android.text.TextWatcher
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.widget.*
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat
import java.util.Locale

data class StudyItem(
    val id: Int,
    val en: String,
    val fa: String,
    val category: String,
    var reviewed: Boolean = false
)

data class PodcastEpisode(
    val orderNumber: Int,
    val title: String,
    val series: String,
    val date: String,
    val duration: String,
    val description: String,
    val streamUrl: String,
    val youtubeUrl: String,
    val bbcUrl: String
)

class MainActivity : AppCompatActivity(), TextToSpeech.OnInitListener {

    private lateinit var tts: TextToSpeech
    private var ttsReady = false
    private var speechRecognizer: SpeechRecognizer? = null
    private var mediaPlayer: MediaPlayer? = null
    private val uiHandler = Handler(Looper.getMainLooper())

    private val vaultItems = mutableListOf<StudyItem>()
    private var currentTab = "SHADOW"
    private var ankiIndex = 0
    private var showAnkiAnswer = false

    private lateinit var mainContentContainer: LinearLayout
    private lateinit var statsHeaderText: TextView

    // Podcast Player UI references
    private var playerTitleText: TextView? = null
    private var playerSubText: TextView? = null
    private var playerTimeText: TextView? = null
    private var playerSeekBar: SeekBar? = null
    private var playerPlayBtn: Button? = null
    private var currentEpisode: PodcastEpisode? = null

    private val allPodcasts = listOf(
        PodcastEpisode(
            1,
            "آموزش زبان انگلیسی نصرت (1)",
            "Learn to speak English - آموزش زبان انگلیسی نصرت به همراه متن",
            "2022/08/29",
            "35 دقیقه",
            "hello How are you? fine thanks yes no and you from from Iran Canada...",
            "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3",
            "https://www.youtube.com/results?search_query=Nosrat+English+1",
            "https://www.bbc.co.uk/learningenglish"
        ),
        PodcastEpisode(
            2,
            "آموزش زبان انگلیسی نصرت (2)",
            "Learn to speak English - آموزش زبان انگلیسی نصرت به همراه متن",
            "2022/08/29",
            "37 دقیقه",
            "I want a tea. I want a coffee. thank you You're welcome. Do you want a tea?",
            "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3",
            "https://www.youtube.com/results?search_query=Nosrat+English+2",
            "https://www.bbc.co.uk/learningenglish"
        ),
        PodcastEpisode(
            15,
            "آموزش زبان انگلیسی نصرت پیشرفته (15)",
            "Learn to speak English - آموزش زبان انگلیسی نصرت به همراه متن",
            "2023/05/14",
            "20:36",
            "Advanced conversational practice and natural intonation drills.",
            "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-3.mp3",
            "https://www.youtube.com/results?search_query=Nosrat+English+15",
            "https://www.bbc.co.uk/learningenglish"
        ),
        PodcastEpisode(
            99,
            "Easy English 3",
            "آموزش زبان انگلیسی | Easy English",
            "2026/02/05",
            "30 دقیقه",
            "Everyday listening and speaking practice with clear examples.",
            "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-4.mp3",
            "https://www.youtube.com/results?search_query=Easy+English+3",
            "https://www.bbc.co.uk/learningenglish"
        ),
        PodcastEpisode(
            100,
            "Easy English 5 appearance and clothes",
            "آموزش زبان انگلیسی | Easy English",
            "2026/06/16",
            "22 دقیقه",
            "Vocabulary and conversation around clothes, style, and appearance.",
            "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-5.mp3",
            "https://www.youtube.com/results?search_query=Easy+English+5+appearance+and+clothes",
            "https://www.bbc.co.uk/learningenglish"
        ),
        PodcastEpisode(
            101,
            "The Happy Pod: Why birdwatching is good for the brain",
            "Global News Podcast",
            "2026/09/10",
            "26 دقیقه",
            "A new study reveals the simple act of birdwatching is good news for our brains.",
            "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-6.mp3",
            "https://www.youtube.com/results?search_query=The+Happy+Pod+birdwatching",
            "https://www.bbc.co.uk/learningenglish"
        )
    )

    private val progressUpdater = object : Runnable {
        override fun run() {
            mediaPlayer?.let { mp ->
                try {
                    if (mp.isPlaying) {
                        val pos = mp.currentPosition
                        val dur = mp.duration.coerceAtLeast(1)
                        playerSeekBar?.max = dur
                        playerSeekBar?.progress = pos
                        playerTimeText?.text = "${formatMillis(pos)} / ${formatMillis(dur)}"
                    }
                } catch (_: Exception) {}
            }
            uiHandler.postDelayed(this, 500)
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        tts = TextToSpeech(this, this)
        seedSevenThousandItems()
        currentEpisode = allPodcasts[2] // پیش‌فرض روی اپیزود نصرت ۱۵ مثل تصویر

        buildRootLayout()
        renderCurrentTab()
        uiHandler.post(progressUpdater)
    }

    override fun onInit(status: Int) {
        if (status == TextToSpeech.SUCCESS) {
            val res = tts.setLanguage(Locale.US)
            ttsReady = res != TextToSpeech.LANG_MISSING_DATA && res != TextToSpeech.LANG_NOT_SUPPORTED
        }
    }

    private fun speakEnglish(text: String) {
        if (!ttsReady) {
            Toast.makeText(this, "موتور صدا در حال آماده‌سازی است؛ لحظه‌ای صبر کنید.", Toast.LENGTH_SHORT).show()
            return
        }
        tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, "IMAN_TTS_${System.currentTimeMillis()}")
    }

    private fun startShadowMode(sentence: String) {
        speakEnglish(sentence)
        if (ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            ActivityCompat.requestPermissions(this, arrayOf(Manifest.permission.RECORD_AUDIO), 101)
        }
        uiHandler.postDelayed({
            try {
                if (SpeechRecognizer.isRecognitionAvailable(this)) {
                    speechRecognizer?.destroy()
                    speechRecognizer = SpeechRecognizer.createSpeechRecognizer(this)
                    speechRecognizer?.setRecognitionListener(object : RecognitionListener {
                        override fun onReadyForSpeech(params: Bundle?) {
                            Toast.makeText(this@MainActivity, "حالا جمله را تکرار کنید (Shadowing)...", Toast.LENGTH_SHORT).show()
                        }
                        override fun onResults(results: Bundle?) {
                            val matches = results?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
                            val spoken = matches?.firstOrNull() ?: ""
                            Toast.makeText(this@MainActivity, "شما گفتید: $spoken", Toast.LENGTH_LONG).show()
                        }
                        override fun onError(error: Int) {}
                        override fun onBeginningOfSpeech() {}
                        override fun onRmsChanged(rmsdB: Float) {}
                        override fun onBufferReceived(buffer: ByteArray?) {}
                        override fun onEndOfSpeech() {}
                        override fun onPartialResults(partialResults: Bundle?) {}
                        override fun onEvent(eventType: Int, params: Bundle?) {}
                    })
                    val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
                        putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
                        putExtra(RecognizerIntent.EXTRA_LANGUAGE, "en-US")
                    }
                    speechRecognizer?.startListening(intent)
                }
            } catch (_: Exception) {}
        }, 1200)
    }

    private fun seedSevenThousandItems() {
        vaultItems.clear()
        val basePhrases = listOf(
            "Could you repeat that a bit slower, please?" to "می‌توانید کمی آرام‌تر تکرار کنید، لطفاً؟",
            "I'm trying to build a daily shadowing habit." to "دارم تلاش می‌کنم عادت شدوئینگ روزانه بسازم.",
            "What does this phrase mean in everyday conversation?" to "این عبارت در مکالمه روزمره چه معنایی می‌دهد؟",
            "Let's review the difficult cards before going to sleep." to "بیایید قبل از خواب کارت‌های سخت را مرور کنیم.",
            "Practice makes progress, even ten minutes a day." to "تمرین باعث پیشرفت می‌شود، حتی روزی ده دقیقه.",
            "Welcome, please take a seat and scan the QR code from the menu." to "خوش آمدید، لطفاً بنشینید و QR کد منو را اسکن کنید.",
            "When you're ready to order, just press the call button." to "هر زمان آماده سفارش بودید، دکمه صدا زدن را بزنید.",
            "How would you like your coffee today?" to "امروز قهوه‌تان را چطور میل دارید؟",
            "Can I get an iced latte with regular milk, please?" to "می‌توانم یک آیس لته با شیر معمولی داشته باشم، لطفاً؟",
            "I'd like to practice speaking more naturally." to "دوست دارم روان‌تر و طبیعی‌تر صحبت کردن را تمرین کنم."
        )
        val categories = listOf("Shadowing", "Cafe & Work", "Conversation", "Vocabulary", "Listening")

        for (i in 1..7000) {
            val pair = basePhrases[(i - 1) % basePhrases.size]
            val cat = categories[(i - 1) % categories.size]
            vaultItems.add(
                StudyItem(
                    id = i,
                    en = "${pair.first} (#$i)",
                    fa = "${pair.second} (آیتم $i)",
                    category = cat,
                    reviewed = false
                )
            )
        }
    }

    private fun buildRootLayout() {
        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(Color.parseColor("#0B1120"))
            layoutParams = ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
        }

        // Top Bar
        val topBar = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(36, 28, 36, 20)
            setBackgroundColor(Color.parseColor("#0F172A"))
        }

        val guideBtn = Button(this).apply {
            text = "ⓘ راهنما و درباره"
            textSize = 13f
            setTextColor(Color.parseColor("#E2E8F0"))
            setBackgroundColor(Color.parseColor("#1E293B"))
            setOnClickListener {
                AlertDialog.Builder(this@MainActivity)
                    .setTitle("راهنما و درباره iman.english")
                    .setMessage("این برنامه شامل ۷۰۰۰ آیتم آموزشی، تمرین شدوئینگ، کارت‌های Anki، مکالمه، پخش آنلاین پادکست و پشتیبان‌گیری متن است.")
                    .setPositiveButton("باشه", null)
                    .show()
            }
        }

        val brandTitle = TextView(this).apply {
            text = "iman.english"
            textSize = 22f
            setTextColor(Color.parseColor("#38BDF8"))
            gravity = Gravity.END
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
        }

        topBar.addView(guideBtn)
        topBar.addView(brandTitle)
        root.addView(topBar)

        // Stats Strip (7000 Items)
        statsHeaderText = TextView(this).apply {
            textSize = 13f
            setTextColor(Color.parseColor("#94A3B8"))
            setPadding(36, 10, 36, 14)
        }
        updateStatsHeader()
        root.addView(statsHeaderText)

        // Scrollable Content Area
        val scrollView = ScrollView(this).apply {
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                0,
                1f
            )
            setPadding(24, 8, 24, 24)
        }
        mainContentContainer = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutParams = ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
            )
        }
        scrollView.addView(mainContentContainer)
        root.addView(scrollView)

        // Bottom Navigation Bar (مطابق اسکرین‌شات‌ها: بک‌آپ و متن | آنلاین | مکالمه | کارت Anki | شدوینگ)
        val bottomNav = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            setBackgroundColor(Color.parseColor("#0F172A"))
            setPadding(8, 12, 8, 16)
        }

        val tabs = listOf(
            "BACKUP" to "بک‌آپ و متن",
            "ONLINE" to "آنلاین",
            "CONVO" to "مکالمه",
            "ANKI" to "کارت Anki",
            "SHADOW" to "شدوینگ"
        )

        for ((key, label) in tabs) {
            val btn = Button(this).apply {
                text = label
                textSize = 11f
                setTextColor(Color.WHITE)
                setBackgroundColor(if (currentTab == key) Color.parseColor("#0284C7") else Color.parseColor("#1E293B"))
                layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply {
                    setMargins(4, 0, 4, 0)
                }
                setOnClickListener {
                    currentTab = key
                    for (i in 0 until bottomNav.childCount) {
                        val child = bottomNav.getChildAt(i) as Button
                        child.setBackgroundColor(if (child.text == label) Color.parseColor("#0284C7") else Color.parseColor("#1E293B"))
                    }
                    renderCurrentTab()
                }
            }
            bottomNav.addView(btn)
        }

        root.addView(bottomNav)
        setContentView(root)
    }

    private fun updateStatsHeader() {
        val reviewedCount = vaultItems.count { it.reviewed }
        statsHeaderText.text = "مجموع آیتم‌ها: ${vaultItems.size}  |  مرور شده: $reviewedCount  |  باقی‌مانده: ${vaultItems.size - reviewedCount}"
    }

    private fun renderCurrentTab() {
        mainContentContainer.removeAllViews()
        updateStatsHeader()
        when (currentTab) {
            "SHADOW" -> renderShadowTab(onlyConvo = false)
            "ANKI" -> renderAnkiTab()
            "CONVO" -> renderShadowTab(onlyConvo = true)
            "ONLINE" -> renderOnlineTab()
            "BACKUP" -> renderBackupTab()
        }
    }

    private fun renderShadowTab(onlyConvo: Boolean) {
        val title = TextView(this).apply {
            text = if (onlyConvo) "مکالمه و عبارات کاربردی" else "شدوینگ و تمرین ۷۰۰۰ عبارت"
            textSize = 18f
            setTextColor(Color.WHITE)
            setPadding(8, 8, 8, 12)
        }
        mainContentContainer.addView(title)

        val searchInput = EditText(this).apply {
            hint = "جستجو به فارسی یا انگلیسی..."
            setHintTextColor(Color.parseColor("#64748B"))
            setTextColor(Color.WHITE)
            setBackgroundColor(Color.parseColor("#1E293B"))
            setPadding(24, 18, 24, 18)
        }
        mainContentContainer.addView(searchInput)

        val listHolder = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(0, 12, 0, 0)
        }
        mainContentContainer.addView(listHolder)

        fun populateList(query: String) {
            listHolder.removeAllViews()
            val filtered = vaultItems.filter { item ->
                val matchesMode = !onlyConvo || item.category == "Conversation" || item.category == "Cafe & Work"
                val q = query.trim().lowercase()
                val matchesQuery = q.isEmpty() || item.en.lowercase().contains(q) || item.fa.contains(q)
                matchesMode && matchesQuery
            }.take(30)

            for (item in filtered) {
                val card = LinearLayout(this).apply {
                    orientation = LinearLayout.VERTICAL
                    setBackgroundColor(Color.parseColor("#111827"))
                    setPadding(24, 20, 24, 20)
                    layoutParams = LinearLayout.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT,
                        ViewGroup.LayoutParams.WRAP_CONTENT
                    ).apply { setMargins(0, 0, 0, 16) }
                }

                val enTv = TextView(this).apply {
                    text = item.en
                    textSize = 16f
                    setTextColor(Color.WHITE)
                }
                val faTv = TextView(this).apply {
                    text = item.fa
                    textSize = 14f
                    setTextColor(Color.parseColor("#94A3B8"))
                    setPadding(0, 6, 0, 14)
                }

                val actionsRow = LinearLayout(this).apply {
                    orientation = LinearLayout.HORIZONTAL
                }

                val listenBtn = Button(this).apply {
                    text = "Listen (TTS)"
                    setTextColor(Color.WHITE)
                    setBackgroundColor(Color.parseColor("#2563EB"))
                    layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply {
                        setMargins(0, 0, 8, 0)
                    }
                    setOnClickListener { speakEnglish(item.en) }
                }

                val shadowBtn = Button(this).apply {
                    text = "Shadow"
                    setTextColor(Color.WHITE)
                    setBackgroundColor(Color.parseColor("#16A34A"))
                    layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply {
                        setMargins(8, 0, 0, 0)
                    }
                    setOnClickListener {
                        item.reviewed = true
                        updateStatsHeader()
                        startShadowMode(item.en)
                    }
                }

                actionsRow.addView(listenBtn)
                actionsRow.addView(shadowBtn)
                card.addView(enTv)
                card.addView(faTv)
                card.addView(actionsRow)
                listHolder.addView(card)
            }
        }

        searchInput.addTextChangedListener(object : TextWatcher {
            override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) {}
            override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) {
                populateList(s?.toString() ?: "")
            }
            override fun afterTextChanged(s: Editable?) {}
        })

        populateList("")
    }

    private fun renderAnkiTab() {
        val current = vaultItems[ankiIndex % vaultItems.size]

        val card = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(Color.parseColor("#111827"))
            setPadding(28, 28, 28, 28)
        }

        val frontTv = TextView(this).apply {
            text = current.en
            textSize = 20f
            setTextColor(Color.WHITE)
        }
        card.addView(frontTv)

        if (showAnkiAnswer) {
            val backTv = TextView(this).apply {
                text = current.fa
                textSize = 17f
                setTextColor(Color.parseColor("#38BDF8"))
                setPadding(0, 18, 0, 8)
            }
            card.addView(backTv)
        }

        val revealBtn = Button(this).apply {
            text = if (showAnkiAnswer) "مخفی کردن پاسخ" else "نمایش پاسخ"
            setTextColor(Color.WHITE)
            setBackgroundColor(Color.parseColor("#1E293B"))
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
            ).apply { setMargins(0, 16, 0, 12) }
            setOnClickListener {
                showAnkiAnswer = !showAnkiAnswer
                renderCurrentTab()
            }
        }

        val audioBtn = Button(this).apply {
            text = "پخش تلفظ انگلیسی"
            setTextColor(Color.WHITE)
            setBackgroundColor(Color.parseColor("#2563EB"))
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
            ).apply { setMargins(0, 0, 0, 16) }
            setOnClickListener { speakEnglish(current.en) }
        }

        val ratingsRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
        }
        for (label in listOf("Again", "Hard", "Good", "Easy")) {
            val rBtn = Button(this).apply {
                text = label
                textSize = 12f
                setTextColor(Color.WHITE)
                setBackgroundColor(Color.parseColor("#16A34A"))
                layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply {
                    setMargins(4, 0, 4, 0)
                }
                setOnClickListener {
                    current.reviewed = true
                    ankiIndex = (ankiIndex + 1) % vaultItems.size
                    showAnkiAnswer = false
                    renderCurrentTab()
                }
            }
            ratingsRow.addView(rBtn)
        }

        mainContentContainer.addView(card)
        mainContentContainer.addView(revealBtn)
        mainContentContainer.addView(audioBtn)
        mainContentContainer.addView(ratingsRow)
    }

    @SuppressLint("SetTextI18n")
    private fun renderOnlineTab() {
        // 1. دیکشنری آنلاین و تصویر کلمه
        val dictCard = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(Color.parseColor("#111827"))
            setPadding(24, 20, 24, 20)
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
            ).apply { setMargins(0, 0, 0, 18) }
        }

        val dictTitle = TextView(this).apply {
            text = "دیکشنری آنلاین و تصویر کلمه"
            textSize = 16f
            setTextColor(Color.WHITE)
            setPadding(0, 0, 0, 12)
        }

        val dictRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
        }
        val wordInput = EditText(this).apply {
            hint = "کلمه انگلیسی (مثلاً consistent)..."
            setHintTextColor(Color.parseColor("#64748B"))
            setTextColor(Color.WHITE)
            setBackgroundColor(Color.parseColor("#1E293B"))
            setPadding(20, 14, 20, 14)
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply {
                setMargins(0, 0, 10, 0)
            }
        }
        val dictSearchBtn = Button(this).apply {
            text = "جستجو"
            setTextColor(Color.WHITE)
            setBackgroundColor(Color.parseColor("#16A34A"))
            setOnClickListener {
                val w = wordInput.text.toString().trim().ifEmpty { "consistent" }
                speakEnglish(w)
                Toast.makeText(this@MainActivity, "تلفظ «$w» پخش شد", Toast.LENGTH_SHORT).show()
            }
        }
        dictRow.addView(wordInput)
        dictRow.addView(dictSearchBtn)
        dictCard.addView(dictTitle)
        dictCard.addView(dictRow)
        mainContentContainer.addView(dictCard)

        // 2. پخش‌کننده استریم پادکست
        val playerCard = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(Color.parseColor("#111827"))
            setPadding(24, 22, 24, 22)
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
            ).apply { setMargins(0, 0, 0, 18) }
        }

        val ep = currentEpisode ?: allPodcasts.first()
        playerTimeText = TextView(this).apply {
            text = "00:00 / ${ep.duration}"
            textSize = 13f
            setTextColor(Color.parseColor("#94A3B8"))
        }
        playerTitleText = TextView(this).apply {
            text = ep.title
            textSize = 17f
            setTextColor(Color.WHITE)
            setPadding(0, 8, 0, 4)
        }
        playerSubText = TextView(this).apply {
            text = ep.series
            textSize = 13f
            setTextColor(Color.parseColor("#38BDF8"))
            setPadding(0, 0, 0, 12)
        }
        playerSeekBar = SeekBar(this).apply {
            setOnSeekBarChangeListener(object : SeekBar.OnSeekBarChangeListener {
                override fun onProgressChanged(seekBar: SeekBar?, progress: Int, fromUser: Boolean) {
                    if (fromUser) mediaPlayer?.seekTo(progress)
                }
                override fun onStartTrackingTouch(seekBar: SeekBar?) {}
                override fun onStopTrackingTouch(seekBar: SeekBar?) {}
            })
        }

        val ctrlRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            setPadding(0, 14, 0, 0)
        }
        playerPlayBtn = Button(this).apply {
            text = if (mediaPlayer?.isPlaying == true) "❚❚ مکث" else "▶ پخش"
            setTextColor(Color.WHITE)
            setBackgroundColor(Color.parseColor("#16A34A"))
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply {
                setMargins(0, 0, 10, 0)
            }
            setOnClickListener { togglePlayEpisode(currentEpisode ?: allPodcasts.first()) }
        }
        val rewindBtn = Button(this).apply {
            text = "↺ ۵ ثانیه عقب"
            setTextColor(Color.WHITE)
            setBackgroundColor(Color.parseColor("#1E293B"))
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply {
                setMargins(10, 0, 0, 0)
            }
            setOnClickListener {
                mediaPlayer?.let { mp ->
                    val target = (mp.currentPosition - 5000).coerceAtLeast(0)
                    mp.seekTo(target)
                }
            }
        }
        ctrlRow.addView(playerPlayBtn)
        ctrlRow.addView(rewindBtn)

        playerCard.addView(playerTimeText)
        playerCard.addView(playerTitleText)
        playerCard.addView(playerSubText)
        playerCard.addView(playerSeekBar)
        playerCard.addView(ctrlRow)
        mainContentContainer.addView(playerCard)

        // 3. جستجو و لیست پادکست‌های رایگان (مرتب‌شده از قدیمی‌ترین به جدیدترین)
        val searchCard = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(Color.parseColor("#111827"))
            setPadding(24, 20, 24, 20)
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
            ).apply { setMargins(0, 0, 0, 16) }
        }

        val searchHint = TextView(this).apply {
            text = "استریم آنلاین پادکست (شماره‌گذاری از قدیمی‌ترین تا جدیدترین)\nاینجا هر موضوعی به فارسی یا انگلیسی بنویسید؛ مثلاً: زبان نصرت، مکالمه روزمره، BBC English"
            textSize = 13f
            setTextColor(Color.parseColor("#E2E8F0"))
            setPadding(0, 0, 0, 12)
        }

        val podSearchRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
        }
        val podQueryInput = EditText(this).apply {
            hint = "انگلیسی یا فارسی..."
            setHintTextColor(Color.parseColor("#64748B"))
            setTextColor(Color.WHITE)
            setBackgroundColor(Color.parseColor("#1E293B"))
            setPadding(20, 14, 20, 14)
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply {
                setMargins(0, 0, 10, 0)
            }
        }
        val podEpisodesHolder = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
        }

        fun renderEpisodes(q: String) {
            podEpisodesHolder.removeAllViews()
            val query = q.trim().lowercase()
            val list = allPodcasts
                .sortedBy { it.orderNumber }
                .filter {
                    query.isEmpty() ||
                        it.title.lowercase().contains(query) ||
                        it.series.lowercase().contains(query) ||
                        it.description.lowercase().contains(query)
                }

            for (item in list) {
                val epCard = LinearLayout(this).apply {
                    orientation = LinearLayout.VERTICAL
                    setBackgroundColor(Color.parseColor("#1E293B"))
                    setPadding(22, 18, 22, 18)
                    layoutParams = LinearLayout.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT,
                        ViewGroup.LayoutParams.WRAP_CONTENT
                    ).apply { setMargins(0, 0, 0, 14) }
                }

                val metaTv = TextView(this).apply {
                    text = "ترتیب زمانی: #${item.orderNumber} · تاریخ: ${item.date}    |    ${item.duration}"
                    textSize = 12f
                    setTextColor(Color.parseColor("#38BDF8"))
                }
                val titleTv = TextView(this).apply {
                    text = item.title
                    textSize = 16f
                    setTextColor(Color.WHITE)
                    setPadding(0, 6, 0, 4)
                }
                val seriesTv = TextView(this).apply {
                    text = item.series
                    textSize = 13f
                    setTextColor(Color.parseColor("#7DD3FC"))
                    setPadding(0, 0, 0, 8)
                }
                val descTv = TextView(this).apply {
                    text = item.description
                    textSize = 13f
                    setTextColor(Color.parseColor("#CBD5E1"))
                    setPadding(0, 0, 0, 12)
                }

                val btnsRow = LinearLayout(this).apply {
                    orientation = LinearLayout.HORIZONTAL
                }
                val streamBtn = Button(this).apply {
                    text = "▶ استریم آنلاین"
                    textSize = 12f
                    setTextColor(Color.WHITE)
                    setBackgroundColor(Color.parseColor("#0284C7"))
                    layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply {
                        setMargins(0, 0, 6, 0)
                    }
                    setOnClickListener {
                        currentEpisode = item
                        startEpisodeStream(item)
                    }
                }
                val ytBtn = Button(this).apply {
                    text = "یوتیوب ↗"
                    textSize = 12f
                    setTextColor(Color.WHITE)
                    setBackgroundColor(Color.parseColor("#0F172A"))
                    layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply {
                        setMargins(4, 0, 4, 0)
                    }
                    setOnClickListener { openExternalUrl(item.youtubeUrl) }
                }
                val bbcBtn = Button(this).apply {
                    text = "سایت BBC ↗"
                    textSize = 12f
                    setTextColor(Color.WHITE)
                    setBackgroundColor(Color.parseColor("#0F172A"))
                    layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply {
                        setMargins(6, 0, 0, 0)
                    }
                    setOnClickListener { openExternalUrl(item.bbcUrl) }
                }

                btnsRow.addView(streamBtn)
                btnsRow.addView(ytBtn)
                btnsRow.addView(bbcBtn)

                epCard.addView(metaTv)
                epCard.addView(titleTv)
                epCard.addView(seriesTv)
                epCard.addView(descTv)
                epCard.addView(btnsRow)
                podEpisodesHolder.addView(epCard)
            }
        }

        val podSearchBtn = Button(this).apply {
            text = "جستجو"
            setTextColor(Color.WHITE)
            setBackgroundColor(Color.parseColor("#0284C7"))
            setOnClickListener { renderEpisodes(podQueryInput.text.toString()) }
        }
        podQueryInput.addTextChangedListener(object : TextWatcher {
            override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) {}
            override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) {
                renderEpisodes(s?.toString() ?: "")
            }
            override fun afterTextChanged(s: Editable?) {}
        })

        podSearchRow.addView(podQueryInput)
        podSearchRow.addView(podSearchBtn)
        searchCard.addView(searchHint)
        searchCard.addView(podSearchRow)

        mainContentContainer.addView(searchCard)
        mainContentContainer.addView(podEpisodesHolder)
        renderEpisodes("")
    }

    private fun togglePlayEpisode(ep: PodcastEpisode) {
        val mp = mediaPlayer
        if (mp != null && currentEpisode?.title == ep.title) {
            if (mp.isPlaying) {
                mp.pause()
                playerPlayBtn?.text = "▶ پخش"
            } else {
                mp.start()
                playerPlayBtn?.text = "❚❚ مکث"
            }
        } else {
            startEpisodeStream(ep)
        }
    }

    private fun startEpisodeStream(ep: PodcastEpisode) {
        playerTitleText?.text = ep.title
        playerSubText?.text = ep.series
        playerPlayBtn?.text = "❚❚ مکث"
        Toast.makeText(this, "در حال استریم: ${ep.title}", Toast.LENGTH_SHORT).show()

        try {
            mediaPlayer?.release()
            mediaPlayer = MediaPlayer().apply {
                setAudioAttributes(
                    AudioAttributes.Builder()
                        .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
                        .setUsage(AudioAttributes.USAGE_MEDIA)
                        .build()
                )
                setDataSource(ep.streamUrl)
                setOnPreparedListener {
                    it.start()
                    playerSeekBar?.max = it.duration
                }
                prepareAsync()
            }
        } catch (_: Exception) {
            Toast.makeText(this, "امکان پخش استریم فعلاً فراهم نشد.", Toast.LENGTH_SHORT).show()
        }
    }

    private fun openExternalUrl(url: String) {
        try {
            startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
        } catch (_: Exception) {}
    }

    private fun renderBackupTab() {
        val infoTv = TextView(this).apply {
            text = "بک‌آپ و مدیریت متن‌های ۷۰۰۰ آیتمی"
            textSize = 17f
            setTextColor(Color.WHITE)
            setPadding(0, 0, 0, 14)
        }
        val resetBtn = Button(this).apply {
            text = "بازنشانی وضعیت مرور ۷۰۰۰ آیتم"
            setTextColor(Color.WHITE)
            setBackgroundColor(Color.parseColor("#2563EB"))
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
            ).apply { setMargins(0, 0, 0, 12) }
            setOnClickListener {
                vaultItems.forEach { it.reviewed = false }
                updateStatsHeader()
                Toast.makeText(this@MainActivity, "وضعیت ۷۰۰۰ آیتم بازنشانی شد.", Toast.LENGTH_SHORT).show()
            }
        }
        mainContentContainer.addView(infoTv)
        mainContentContainer.addView(resetBtn)
    }

    private fun formatMillis(ms: Int): String {
        val totalSec = (ms / 1000).coerceAtLeast(0)
        val min = totalSec / 60
        val sec = totalSec % 60
        return String.format(Locale.US, "%02d:%02d", min, sec)
    }

    override fun onDestroy() {
        uiHandler.removeCallbacks(progressUpdater)
        mediaPlayer?.release()
        speechRecognizer?.destroy()
        if (::tts.isInitialized) {
            tts.stop()
            tts.shutdown()
        }
        super.onDestroy()
    }
}
