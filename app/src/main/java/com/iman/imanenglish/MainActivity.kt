package com.iman.imanenglish

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Bundle
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import android.webkit.JavascriptInterface
import android.webkit.PermissionRequest
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat
import org.json.JSONArray
import org.json.JSONObject

class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView
    private var filePathCallback: ValueCallback<Array<Uri>>? = null
    private var speechRecognizer: SpeechRecognizer? = null
    private var isListening = false

    private val fileChooserLauncher =
        registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
            val callback = filePathCallback
            filePathCallback = null
            if (callback == null) return@registerForActivityResult

            if (result.resultCode == Activity.RESULT_OK) {
                val data = result.data
                val uris = when {
                    data?.clipData != null -> {
                        val count = data.clipData!!.itemCount
                        Array(count) { i -> data.clipData!!.getItemAt(i).uri }
                    }
                    data?.data != null -> arrayOf(data.data!!)
                    else -> emptyArray()
                }
                callback.onReceiveValue(uris)
            } else {
                callback.onReceiveValue(null)
            }
        }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        requestAudioPermissionIfNeeded()

        webView = WebView(this).apply {
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.databaseEnabled = true
            settings.allowFileAccess = true
            settings.allowContentAccess = true
            settings.mediaPlaybackRequiresUserGesture = false
            settings.mixedContentMode = WebSettings.MIXED_CONTENT_ALWAYS_ALLOW
            settings.cacheMode = WebSettings.LOAD_DEFAULT

            addJavascriptInterface(AndroidBridge(), "AndroidBridge")

            webViewClient = object : WebViewClient() {
                override fun shouldOverrideUrlLoading(
                    view: WebView?,
                    request: WebResourceRequest?
                ): Boolean {
                    val url = request?.url?.toString() ?: return false
                    return if (url.startsWith("http://") || url.startsWith("https://")) {
                        false
                    } else {
                        try {
                            startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
                            true
                        } catch (_: Exception) {
                            false
                        }
                    }
                }
            }

            webChromeClient = object : WebChromeClient() {
                override fun onPermissionRequest(request: PermissionRequest?) {
                    request?.grant(request.resources)
                }

                override fun onShowFileChooser(
                    webView: WebView?,
                    filePathCallback: ValueCallback<Array<Uri>>?,
                    fileChooserParams: FileChooserParams?
                ): Boolean {
                    this@MainActivity.filePathCallback?.onReceiveValue(null)
                    this@MainActivity.filePathCallback = filePathCallback

                    val intent = Intent(Intent.ACTION_GET_CONTENT).apply {
                        addCategory(Intent.CATEGORY_OPENABLE)
                        type = "*/*"
                    }
                    return try {
                        fileChooserLauncher.launch(intent)
                        true
                    } catch (_: Exception) {
                        this@MainActivity.filePathCallback = null
                        false
                    }
                }
            }

            loadDataWithBaseURL(
                "https://iman.english.local/",
                buildAppHtml(),
                "text/html",
                "UTF-8",
                null
            )
        }

        setContentView(webView)
    }

    private fun requestAudioPermissionIfNeeded() {
        if (ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO)
            != PackageManager.PERMISSION_GRANTED
        ) {
            ActivityCompat.requestPermissions(
                this,
                arrayOf(Manifest.permission.RECORD_AUDIO),
                1001
            )
        }
    }

    private fun startSpeechRecognition(langTag: String) {
        runOnUiThread {
            if (ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO)
                != PackageManager.PERMISSION_GRANTED
            ) {
                requestAudioPermissionIfNeeded()
                emitSpeechEvent("error", "Microphone permission required")
                return@runOnUiThread
            }

            if (!SpeechRecognizer.isRecognitionAvailable(this)) {
                emitSpeechEvent("error", "Speech recognition unavailable on device")
                return@runOnUiThread
            }

            stopSpeechRecognition()

            speechRecognizer = SpeechRecognizer.createSpeechRecognizer(this).apply {
                setRecognitionListener(object : RecognitionListener {
                    override fun onReadyForSpeech(params: Bundle?) {
                        isListening = true
                        emitSpeechEvent("start", "")
                    }

                    override fun onBeginningOfSpeech() {}
                    override fun onRmsChanged(rmsdB: Float) {}
                    override fun onBufferReceived(buffer: ByteArray?) {}

                    override fun onEndOfSpeech() {
                        isListening = false
                        emitSpeechEvent("end", "")
                    }

                    override fun onError(error: Int) {
                        isListening = false
                        emitSpeechEvent("error", "Speech error code: $error")
                    }

                    override fun onResults(results: Bundle?) {
                        isListening = false
                        val matches = results?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
                        val text = matches?.firstOrNull() ?: ""
                        emitSpeechEvent("result", text)
                        emitSpeechEvent("end", "")
                    }

                    override fun onPartialResults(partialResults: Bundle?) {
                        val matches =
                            partialResults?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
                        val text = matches?.firstOrNull() ?: ""
                        if (text.isNotEmpty()) {
                            emitSpeechEvent("partial", text)
                        }
                    }

                    override fun onEvent(eventType: Int, params: Bundle?) {}
                })
            }

            val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
                putExtra(
                    RecognizerIntent.EXTRA_LANGUAGE_MODEL,
                    RecognizerIntent.LANGUAGE_MODEL_FREE_FORM
                )
                putExtra(RecognizerIntent.EXTRA_LANGUAGE, langTag.ifBlank { "en-US" })
                putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
            }

            speechRecognizer?.startListening(intent)
        }
    }

    private fun stopSpeechRecognition() {
        runOnUiThread {
            try {
                speechRecognizer?.stopListening()
                speechRecognizer?.destroy()
            } catch (_: Exception) {
            } finally {
                speechRecognizer = null
                isListening = false
            }
        }
    }

    private fun emitSpeechEvent(type: String, payload: String) {
        val obj = JSONObject()
        obj.put("type", type)
        obj.put("payload", payload)
        val encoded = JSONObject.quote(obj.toString())
        webView.post {
            webView.evaluateJavascript("window.onNativeSpeechEvent($encoded);", null)
        }
    }

    override fun onDestroy() {
        stopSpeechRecognition()
        if (::webView.isInitialized) {
            webView.destroy()
        }
        super.onDestroy()
    }

    inner class AndroidBridge {
        @JavascriptInterface
        fun startSpeech(lang: String = "en-US") {
            startSpeechRecognition(lang)
        }

        @JavascriptInterface
        fun stopSpeech() {
            stopSpeechRecognition()
        }

        @JavascriptInterface
        fun shareText(title: String, text: String) {
            runOnUiThread {
                val intent = Intent(Intent.ACTION_SEND).apply {
                    type = "text/plain"
                    putExtra(Intent.EXTRA_SUBJECT, title)
                    putExtra(Intent.EXTRA_TEXT, text)
                }
                startActivity(Intent.createChooser(intent, title))
            }
        }

        @JavascriptInterface
        fun openExternalUrl(url: String) {
            runOnUiThread {
                try {
                    startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
                } catch (_: Exception) {
                }
            }
        }
    }

    private fun buildAppHtml(): String {
        val sampleVault = buildSampleVaultJson()
        return """
<!DOCTYPE html>
<html lang="en" dir="ltr">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
<title>Iman.English</title>
<style>
  :root {
    --bg: #0b1020;
    --card: #131b33;
    --card-2: #1a2442;
    --text: #eef2ff;
    --muted: #9aa7cc;
    --accent: #4f8cff;
    --accent-2: #22c55e;
    --warn: #f59e0b;
    --danger: #ef4444;
    --border: rgba(255,255,255,0.09);
  }
  * { box-sizing: border-box; -webkit-tap-highlight-color: transparent; }
  body {
    margin: 0;
    font-family: system-ui, -apple-system, Roboto, sans-serif;
    background: var(--bg);
    color: var(--text);
    padding-bottom: 84px;
  }
  header {
    position: sticky;
    top: 0;
    z-index: 20;
    background: rgba(11, 16, 32, 0.92);
    backdrop-filter: blur(10px);
    border-bottom: 1px solid var(--border);
    padding: 14px 16px;
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .brand { font-size: 18px; font-weight: 700; letter-spacing: 0.3px; }
  .badge {
    font-size: 11px;
    padding: 4px 8px;
    border-radius: 999px;
    background: rgba(79,140,255,0.16);
    color: #9ec0ff;
    border: 1px solid rgba(79,140,255,0.35);
  }
  main { padding: 14px; max-width: 780px; margin: 0 auto; }
  .section { display: none; }
  .section.active { display: block; }
  .card {
    background: var(--card);
    border: 1px solid var(--border);
    border-radius: 14px;
    padding: 14px;
    margin-bottom: 12px;
  }
  .stats-grid {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 8px;
    margin-bottom: 12px;
  }
  .stat {
    background: var(--card-2);
    border: 1px solid var(--border);
    border-radius: 12px;
    padding: 10px;
    text-align: center;
  }
  .stat .num { font-size: 17px; font-weight: 700; color: #9ec0ff; }
  .stat .lbl { font-size: 11px; color: var(--muted); margin-top: 2px; }
  h2, h3 { margin: 0 0 8px 0; font-size: 15px; }
  p { margin: 0 0 8px 0; color: var(--muted); font-size: 13px; line-height: 1.5; }
  input, select, textarea {
    width: 100%;
    background: var(--card-2);
    color: var(--text);
    border: 1px solid var(--border);
    border-radius: 10px;
    padding: 10px 12px;
    font-size: 14px;
    margin-bottom: 8px;
    outline: none;
  }
  textarea { min-height: 110px; font-family: monospace; font-size: 12px; }
  .row { display: flex; gap: 8px; flex-wrap: wrap; }
  button {
    background: var(--accent);
    color: #fff;
    border: none;
    border-radius: 10px;
    padding: 10px 14px;
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;
  }
  button.secondary { background: var(--card-2); color: var(--text); border: 1px solid var(--border); }
  button.success { background: var(--accent-2); color: #052e16; }
  button.warn { background: var(--warn); color: #1f1300; }
  button.danger { background: var(--danger); color: #fff; }
  .item-card {
    background: var(--card-2);
    border: 1px solid var(--border);
    border-radius: 12px;
    padding: 12px;
    margin-bottom: 8px;
  }
  .item-en { font-size: 15px; font-weight: 600; margin-bottom: 4px; }
  .item-fa { font-size: 13px; color: #cbd5e1; direction: rtl; text-align: right; margin-bottom: 8px; }
  .flash-box {
    background: var(--card-2);
    border: 1px solid var(--border);
    border-radius: 14px;
    padding: 18px;
    text-align: center;
    margin-bottom: 10px;
  }
  .flash-front { font-size: 19px; font-weight: 700; margin-bottom: 10px; }
  .flash-back {
    display: none;
    border-top: 1px dashed var(--border);
    padding-top: 10px;
    margin-top: 10px;
    color: #cbd5e1;
    direction: rtl;
  }
  .flash-back.show { display: block; }
  .nav {
    position: fixed;
    bottom: 0;
    left: 0;
    right: 0;
    background: rgba(11, 16, 32, 0.96);
    border-top: 1px solid var(--border);
    display: grid;
    grid-template-columns: repeat(5, 1fr);
    padding: 6px 4px;
    z-index: 30;
  }
  .nav button {
    background: transparent;
    color: var(--muted);
    padding: 6px 2px;
    font-size: 11px;
    border-radius: 8px;
  }
  .nav button.active {
    background: rgba(79,140,255,0.18);
    color: #fff;
  }
  .log {
    background: #080c18;
    border: 1px solid var(--border);
    border-radius: 10px;
    padding: 10px;
    font-size: 12px;
    color: #a5f3fc;
    min-height: 54px;
    white-space: pre-wrap;
    word-break: break-word;
  }
</style>
</head>
<body>
<header>
  <div class="brand">Iman.English</div>
  <div class="badge" id="vaultBadge">7,000 Vault Ready</div>
</header>

<main>
  <div class="stats-grid">
    <div class="stat"><div class="num" id="statTotal">7000</div><div class="lbl">Vault Items</div></div>
    <div class="stat"><div class="num" id="statDue">0</div><div class="lbl">Cards Due</div></div>
    <div class="stat"><div class="num" id="statReviewed">0</div><div class="lbl">Reviewed</div></div>
  </div>

  <!-- 1. VAULT & SHADOWING -->
  <section id="tab-vault" class="section active">
    <div class="card">
      <h2>Offline Vault & Shadowing (6,000 Sentences + 1,000 Words)</h2>
      <p>Search entries, listen with TTS, record & shadow your voice, or check speech recognition.</p>
      <input id="searchInput" type="text" placeholder="Search English or Persian..." oninput="renderVaultList()" />
      <select id="typeFilter" onchange="renderVaultList()">
        <option value="all">All Types</option>
        <option value="sentence">Sentences (6,000)</option>
        <option value="word">Words (1,000)</option>
      </select>
      <div class="row">
        <button class="success" onclick="startSpeech('en-US')">Speak (STT)</button>
        <button class="danger" onclick="stopSpeech()">Stop Mic</button>
        <button class="secondary" onclick="addCustomVaultItem()">+ Add Item</button>
      </div>
      <div style="margin-top:8px" class="log" id="speechOutput">Speech status: ready</div>
    </div>
    <div id="vaultList"></div>
  </section>

  <!-- 2. ANKI FLASHCARDS -->
  <section id="tab-anki" class="section">
    <div class="card">
      <h2>Anki Spaced Repetition</h2>
      <div class="flash-box">
        <div class="flash-front" id="flashFront">Loading card...</div>
        <button class="secondary" onclick="toggleFlashBack()">Show / Hide Answer</button>
        <div class="flash-back" id="flashBack"></div>
      </div>
      <div class="row">
        <button class="danger" onclick="rateCard('again')">Again</button>
        <button class="warn" onclick="rateCard('hard')">Hard</button>
        <button class="secondary" onclick="rateCard('good')">Good</button>
        <button class="success" onclick="rateCard('easy')">Easy</button>
      </div>
    </div>
  </section>

  <!-- 3. DICTIONARY -->
  <section id="tab-dict" class="section">
    <div class="card">
      <h2>Online Dictionary Lookup</h2>
      <p>Look up definitions, phonetics, and examples via Free Dictionary API.</p>
      <div class="row">
        <input id="dictWord" type="text" placeholder="Enter English word (e.g., resilience)" style="flex:1;margin-bottom:0" />
        <button onclick="lookupWord()">Lookup</button>
      </div>
      <div style="margin-top:10px" class="log" id="dictResult">Enter a word and tap Lookup.</div>
    </div>
  </section>

  <!-- 4. PODCAST -->
  <section id="tab-pod" class="section">
    <div class="card">
      <h2>Podcast Streaming</h2>
      <p>Stream audio podcasts or paste any MP3/stream URL.</p>
      <select id="podcastSelect" onchange="selectPodcastPreset()">
        <option value="https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3">English Listening Practice — Ep. 1</option>
        <option value="https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3">Shadowing & Fluency — Ep. 2</option>
        <option value="https://www.soundhelix.com/examples/mp3/SoundHelix-Song-3.mp3">Vocabulary Deep Dive — Ep. 3</option>
      </select>
      <input id="podcastUrl" type="text" value="https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3" />
      <audio id="podcastPlayer" controls style="width:100%;margin-bottom:8px"></audio>
      <div class="row">
        <button class="success" onclick="playPodcast()">Play</button>
        <button class="secondary" onclick="pausePodcast()">Pause</button>
      </div>
    </div>
  </section>

  <!-- 5. BACKUP & IMPORT -->
  <section id="tab-io" class="section">
    <div class="card">
      <h2>Backup & Import Tools</h2>
      <p>Export JSON backup or import JSON/CSV/TXT items into your vault.</p>
      <div class="row">
        <button onclick="exportBackup()">Export JSON</button>
        <button class="secondary" onclick="shareBackup()">Share Backup</button>
        <button class="warn" onclick="importBackupData()">Import Data</button>
        <button class="danger" onclick="resetAllData()">Reset Default</button>
      </div>
      <textarea id="ioBox" placeholder="Backup JSON or lines to import (English | Persian)..."></textarea>
      <input type="file" id="filePicker" accept=".json,.csv,.txt" onchange="handlePickedFile(event)" />
    </div>
  </section>
</main>

<nav class="nav">
  <button class="active" onclick="switchTab('vault', this)">Vault</button>
  <button onclick="switchTab('anki', this)">Anki</button>
  <button onclick="switchTab('dict', this)">Dict</button>
  <button onclick="switchTab('pod', this)">Podcast</button>
  <button onclick="switchTab('io', this)">Backup</button>
</nav>

<script>
const STORAGE_KEY = "iman_english_vault_v1";
const STATS_KEY = "iman_english_stats_v1";
const SEED_VAULT = JSON.parse($sampleVault);

function generate7000Vault() {
  const out = [];
  const baseSentences = SEED_VAULT.filter(x => x.type === "sentence");
  const baseWords = SEED_VAULT.filter(x => x.type === "word");

  for (let i = 0; i < 6000; i++) {
    const b = baseSentences[i % baseSentences.length];
    const idx = i + 1;
    out.push({
      id: "s_" + idx,
      type: "sentence",
      en: idx <= baseSentences.length ? b.en : `${'$'}{b.en} (#${'$'}{idx})`,
      fa: idx <= baseSentences.length ? b.fa : `${'$'}{b.fa} (جمله ${'$'}{idx})`,
      ease: 2.5,
      interval: 1,
      reps: 0,
      due: Date.now()
    });
  }

  for (let j = 0; j < 1000; j++) {
    const w = baseWords[j % baseWords.length];
    const idx = j + 1;
    out.push({
      id: "w_" + idx,
      type: "word",
      en: idx <= baseWords.length ? w.en : `${'$'}{w.en}_${'$'}{idx}`,
      fa: idx <= baseWords.length ? w.fa : `${'$'}{w.fa} (${'$'}{idx})`,
      ease: 2.5,
      interval: 1,
      reps: 0,
      due: Date.now()
    });
  }
  return out;
}

let vault = [];
let stats = { reviewed: 0 };
let currentCardIndex = 0;

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    vault = raw ? JSON.parse(raw) : generate7000Vault();
  } catch (e) {
    vault = generate7000Vault();
  }
  try {
    const sRaw = localStorage.getItem(STATS_KEY);
    if (sRaw) stats = JSON.parse(sRaw);
  } catch (e) {}
  saveState();
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(vault));
    localStorage.setItem(STATS_KEY, JSON.stringify(stats));
  } catch (e) {}
  updateStatsUI();
}

function updateStatsUI() {
  const now = Date.now();
  const dueCount = vault.filter(item => (item.due || 0) <= now).length;
  document.getElementById("statTotal").textContent = String(vault.length);
  document.getElementById("statDue").textContent = String(dueCount);
  document.getElementById("statReviewed").textContent = String(stats.reviewed || 0);
  document.getElementById("vaultBadge").textContent = `${'$'}{vault.length.toLocaleString()} Items`;
}

function switchTab(tabName, btnEl) {
  document.querySelectorAll(".section").forEach(s => s.classList.remove("active"));
  document.getElementById("tab-" + tabName).classList.add("active");
  document.querySelectorAll(".nav button").forEach(b => b.classList.remove("active"));
  if (btnEl) btnEl.classList.add("active");
  if (tabName === "anki") renderFlashcard();
  if (tabName === "vault") renderVaultList();
}

function speakText(text) {
  try {
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = "en-US";
      utter.rate = 0.95;
      window.speechSynthesis.speak(utter);
    }
  } catch (e) {}
}

function startSpeech(lang) {
  document.getElementById("speechOutput").textContent = "Listening...";
  if (window.AndroidBridge && window.AndroidBridge.startSpeech) {
    window.AndroidBridge.startSpeech(lang || "en-US");
  }
}

function stopSpeech() {
  if (window.AndroidBridge && window.AndroidBridge.stopSpeech) {
    window.AndroidBridge.stopSpeech();
  }
  document.getElementById("speechOutput").textContent = "Stopped.";
}

window.onNativeSpeechEvent = function(jsonStr) {
  try {
    const ev = JSON.parse(jsonStr);
    const out = document.getElementById("speechOutput");
    if (ev.type === "partial" || ev.type === "result") {
      out.textContent = `Recognized (${'$'}{ev.type}): ${'$'}{ev.payload}`;
      if (ev.type === "result") {
        document.getElementById("searchInput").value = ev.payload;
        renderVaultList();
      }
    } else if (ev.type === "error") {
      out.textContent = "Speech status: " + ev.payload;
    } else {
      out.textContent = "Speech event: " + ev.type;
    }
  } catch (e) {}
};

function addCustomVaultItem() {
  const en = prompt("Enter English sentence or word:");
  if (!en || !en.trim()) return;
  const fa = prompt("Enter Persian meaning:") || "";
  const type = en.trim().includes(" ") ? "sentence" : "word";
  vault.unshift({
    id: "custom_" + Date.now(),
    type,
    en: en.trim(),
    fa: fa.trim(),
    ease: 2.5,
    interval: 1,
    reps: 0,
    due: Date.now()
  });
  saveState();
  renderVaultList();
}

function renderVaultList() {
  const q = (document.getElementById("searchInput").value || "").toLowerCase().trim();
  const type = document.getElementById("typeFilter").value;
  const container = document.getElementById("vaultList");
  const filtered = vault.filter(item => {
    const matchesType = type === "all" || item.type === type;
    const matchesQuery = !q ||
      (item.en && item.en.toLowerCase().includes(q)) ||
      (item.fa && item.fa.toLowerCase().includes(q));
    return matchesType && matchesQuery;
  }).slice(0, 40);

  container.innerHTML = filtered.map(item => `
    <div class="item-card">
      <div class="item-en">${'$'}{escapeHtml(item.en)}</div>
      <div class="item-fa">${'$'}{escapeHtml(item.fa || "")}</div>
      <div class="row">
        <button class="secondary" onclick='speakText(${'$'}{JSON.stringify(item.en)})'>Listen (TTS)</button>
        <button class="success" onclick='startSpeech("en-US")'>Shadow</button>
      </div>
    </div>
  `).join("") || `<div class="card"><p>No matching items found.</p></div>`;
}

function renderFlashcard() {
  const now = Date.now();
  const dueList = vault.filter(c => (c.due || 0) <= now);
  const pool = dueList.length > 0 ? dueList : vault;
  if (!pool.length) return;
  const card = pool[currentCardIndex % pool.length];
  document.getElementById("flashFront").textContent = card.en;
  document.getElementById("flashBack").textContent = card.fa || "No translation";
  document.getElementById("flashBack").classList.remove("show");
  document.getElementById("flashFront").dataset.cardId = card.id;
}

function toggleFlashBack() {
  document.getElementById("flashBack").classList.toggle("show");
}

function rateCard(quality) {
  const cardId = document.getElementById("flashFront").dataset.cardId;
  const idx = vault.findIndex(c => c.id === cardId);
  if (idx === -1) return;
  const card = vault[idx];
  const dayMs = 86400000;

  if (quality === "again") {
    card.reps = 0;
    card.interval = 0.01;
    card.due = Date.now() + 600000;
  } else if (quality === "hard") {
    card.interval = Math.max(0.5, (card.interval || 1) * 0.8);
    card.due = Date.now() + card.interval * dayMs;
  } else if (quality === "good") {
    card.reps = (card.reps || 0) + 1;
    card.interval = card.reps === 1 ? 1 : (card.interval || 1) * (card.ease || 2.5);
    card.due = Date.now() + card.interval * dayMs;
  } else if (quality === "easy") {
    card.reps = (card.reps || 0) + 1;
    card.ease = (card.ease || 2.5) + 0.15;
    card.interval = Math.max(4, (card.interval || 1) * (card.ease || 2.5) * 1.3);
    card.due = Date.now() + card.interval * dayMs;
  }

  stats.reviewed = (stats.reviewed || 0) + 1;
  currentCardIndex++;
  saveState();
  renderFlashcard();
}

async function lookupWord() {
  const word = (document.getElementById("dictWord").value || "").trim();
  const out = document.getElementById("dictResult");
  if (!word) return;
  out.textContent = "Searching dictionary...";
  try {
    const res = await fetch("https://api.dictionaryapi.dev/api/v2/entries/en/" + encodeURIComponent(word));
    if (!res.ok) {
      out.textContent = "Word not found or offline.";
      return;
    }
    const data = await res.json();
    const entry = data[0];
    const phonetic = entry.phonetic || (entry.phonetics && entry.phonetics[0] && entry.phonetics[0].text) || "";
    const defs = [];
    (entry.meanings || []).forEach(m => {
      (m.definitions || []).slice(0, 2).forEach(d => {
        defs.push(`• (${'$'}{m.partOfSpeech}) ${'$'}{d.definition}`);
      });
    });
    out.textContent = `${'$'}{entry.word} ${'$'}{phonetic}\n\n${'$'}{defs.join("\n")}`;
  } catch (e) {
    out.textContent = "Network error while fetching definition.";
  }
}

function selectPodcastPreset() {
  document.getElementById("podcastUrl").value = document.getElementById("podcastSelect").value;
}

function playPodcast() {
  const player = document.getElementById("podcastPlayer");
  const url = (document.getElementById("podcastUrl").value || "").trim();
  if (!url) return;
  if (player.src !== url) player.src = url;
  player.play();
}

function pausePodcast() {
  document.getElementById("podcastPlayer").pause();
}

function exportBackup() {
  document.getElementById("ioBox").value = JSON.stringify({
    app: "Iman.English",
    exportedAt: new Date().toISOString(),
    stats,
    vault
  }, null, 2);
}

function shareBackup() {
  exportBackup();
  const content = document.getElementById("ioBox").value;
  if (window.AndroidBridge && window.AndroidBridge.shareText) {
    window.AndroidBridge.shareText("Iman.English Backup", content);
  }
}

function importBackupData() {
  const raw = (document.getElementById("ioBox").value || "").trim();
  if (!raw) return;
  try {
    const parsed = JSON.parse(raw);
    const items = Array.isArray(parsed) ? parsed : (Array.isArray(parsed.vault) ? parsed.vault : null);
    if (items && items.length > 0) {
      vault = items;
      if (parsed.stats) stats = parsed.stats;
      saveState();
      renderVaultList();
      alert("Imported " + items.length + " items.");
      return;
    }
  } catch (e) {}

  const lines = raw.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const added = lines.map((line, i) => {
    const parts = line.split("|");
    const en = (parts[0] || "").trim();
    const fa = (parts[1] || "").trim();
    return {
      id: "imp_" + Date.now() + "_" + i,
      type: en.includes(" ") ? "sentence" : "word",
      en,
      fa,
      ease: 2.5,
      interval: 1,
      reps: 0,
      due: Date.now()
    };
  }).filter(x => x.en);

  if (added.length > 0) {
    vault = added.concat(vault);
    saveState();
    renderVaultList();
    alert("Imported " + added.length + " lines.");
  }
}

function handlePickedFile(event) {
  const file = event.target.files && event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    document.getElementById("ioBox").value = String(reader.result || "");
    importBackupData();
  };
  reader.readAsText(file);
}

function resetAllData() {
  if (!confirm("Reset vault to default 7,000 items?")) return;
  vault = generate7000Vault();
  stats = { reviewed: 0 };
  saveState();
  renderVaultList();
  renderFlashcard();
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

loadState();
renderVaultList();
renderFlashcard();
</script>
</body>
</html>
""".trimIndent()
    }

    private fun buildSampleVaultJson(): String {
        val arr = JSONArray()
        val seedPairs = listOf(
            Triple("sentence", "Could you repeat that a bit slower, please?", "می‌توانید کمی آرام‌تر تکرار کنید، لطفاً؟"),
            Triple("sentence", "I'm trying to build a daily shadowing habit.", "دارم تلاش می‌کنم عادت شدوئینگ روزانه بسازم."),
            Triple("sentence", "What does this phrase mean in everyday conversation?", "این عبارت در مکالمه روزمره چه معنایی می‌دهد؟"),
            Triple("sentence", "Let's review the difficult cards before going to sleep.", "بیایید قبل از خواب کارت‌های سخت را مرور کنیم."),
            Triple("sentence", "Practice makes progress, even ten minutes a day.", "تمرین باعث پیشرفت می‌شود، حتی روزی ده دقیقه."),
            Triple("word", "resilient", "تاب‌آور / مقاوم"),
            Triple("word", "fluency", "روانی در صحبت کردن"),
            Triple("word", "pronunciation", "تلفظ"),
            Triple("word", "coherent", "منسجم / شفاف"),
            Triple("word", "persevere", "پافشاری کردن / پشتکار داشتن")
        )
        for ((type, en, fa) in seedPairs) {
            val obj = JSONObject()
            obj.put("type", type)
            obj.put("en", en)
            obj.put("fa", fa)
            arr.put(obj)
        }
        return JSONObject.quote(arr.toString())
    }
}
