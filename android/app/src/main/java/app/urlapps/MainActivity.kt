package app.urlapps

import android.Manifest
import android.annotation.SuppressLint
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Bundle
import android.util.Base64
import android.webkit.PermissionRequest
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.ComponentActivity
import androidx.activity.addCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.lifecycle.lifecycleScope
import androidx.webkit.JavaScriptReplyProxy
import androidx.webkit.WebViewAssetLoader
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import com.google.mlkit.genai.common.DownloadStatus
import com.google.mlkit.genai.common.FeatureStatus
import com.google.mlkit.genai.prompt.Generation
import com.google.mlkit.genai.prompt.TextPart
import com.google.mlkit.genai.prompt.generateContentRequest
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Job
import kotlinx.coroutines.launch
import org.json.JSONObject

/**
 * Shows the builder that is packed inside this app, and answers its questions with Gemini Nano.
 *
 * Only the builder's own page can reach the model. The preview runs each app in a sandboxed frame,
 * which has no origin of its own, so the rule below never matches it.
 */
class MainActivity : ComponentActivity() {
  private val home = "https://appassets.androidplatform.net"
  private val model by lazy { Generation.getClient() }
  private val jobs = mutableMapOf<Int, Job>()
  private lateinit var web: WebView

  private var pickedFile: ValueCallback<Array<Uri>>? = null
  private val pickFile = registerForActivityResult(ActivityResultContracts.GetContent()) { uri ->
    pickedFile?.onReceiveValue(if (uri == null) null else arrayOf(uri))
    pickedFile = null
  }

  private var asking: PermissionRequest? = null
  private val askPermission = registerForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { settle() }

  /** Passes on to the page whichever of the camera and microphone the person has allowed. */
  private fun settle() {
    val request = asking ?: return
    asking = null
    val allowed = request.resources.filter { r -> needs[r]?.let { checkSelfPermission(it) == PackageManager.PERMISSION_GRANTED } == true }
    if (allowed.isEmpty()) request.deny() else request.grant(allowed.toTypedArray())
  }

  private val needs = mapOf(
    PermissionRequest.RESOURCE_VIDEO_CAPTURE to Manifest.permission.CAMERA,
    PermissionRequest.RESOURCE_AUDIO_CAPTURE to Manifest.permission.RECORD_AUDIO,
  )

  private var saving: Pair<ByteArray, (String) -> Unit>? = null
  private val saveFile = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
    val (bytes, done) = saving ?: return@registerForActivityResult
    saving = null
    val uri = result.data?.data
    val ok = uri != null && runCatching { contentResolver.openOutputStream(uri)!!.use { it.write(bytes) } }.isSuccess
    done(if (ok) "saved" else "not saved")
  }

  @SuppressLint("SetJavaScriptEnabled")
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    web = WebView(this)
    setContentView(web)
    web.settings.javaScriptEnabled = true
    web.settings.domStorageEnabled = true
    web.settings.mediaPlaybackRequiresUserGesture = false

    val files = WebViewAssetLoader.Builder().addPathHandler("/", WebViewAssetLoader.AssetsPathHandler(this)).build()
    web.webViewClient = object : WebViewClient() {
      override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? =
        files.shouldInterceptRequest(request.url)

      override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
        val url = request.url
        if (url.toString().startsWith("$home/")) return false
        if (request.isForMainFrame && url.scheme == "https") runCatching { startActivity(Intent(Intent.ACTION_VIEW, url)) }
        return request.isForMainFrame
      }
    }
    // Back leaves a full page first, and the app only from the builder.
    onBackPressedDispatcher.addCallback(this) { if (web.canGoBack()) web.goBack() else finish() }
    web.webChromeClient = object : WebChromeClient() {
      override fun onPermissionRequest(request: PermissionRequest) {
        val wanted = request.resources.mapNotNull { needs[it] }
        if (request.origin.toString().trimEnd('/') != home || wanted.isEmpty()) return request.deny()
        asking?.deny()
        asking = request
        askPermission.launch(wanted.toTypedArray())
      }

      override fun onPermissionRequestCanceled(request: PermissionRequest) {
        if (asking == request) asking = null
      }

      override fun onShowFileChooser(view: WebView, done: ValueCallback<Array<Uri>>, params: FileChooserParams): Boolean {
        pickedFile?.onReceiveValue(null)
        pickedFile = done
        pickFile.launch("*/*")
        return true
      }
    }
    if (WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
      WebViewCompat.addWebMessageListener(web, "nano", setOf(home)) { _, message, _, isMainFrame, reply ->
        val text = message.data
        if (isMainFrame && text != null) answer(JSONObject(text), reply)
      }
    }
    web.loadUrl("$home/index.html")
  }

  private fun answer(question: JSONObject, reply: JavaScriptReplyProxy) {
    val id = question.getInt("id")
    fun send(key: String, value: String) = reply.postMessage(JSONObject().put("id", id).put(key, value).toString())
    when (question.getString("op")) {
      "stop" -> jobs.remove(id)?.cancel()
      "save" -> {
        saving = Base64.decode(question.getString("base64"), Base64.DEFAULT) to { result -> send("text", result) }
        val intent = Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
          .setType(question.optString("type").substringBefore(';').ifEmpty { "application/octet-stream" })
          .putExtra(Intent.EXTRA_TITLE, question.getString("name"))
        saveFile.launch(intent)
      }
      else -> jobs[id] = lifecycleScope.launch {
        try {
          when (question.getString("op")) {
            "status" -> send("status", when (model.checkStatus()) {
              FeatureStatus.AVAILABLE -> "available"
              FeatureStatus.DOWNLOADABLE -> "downloadable"
              FeatureStatus.DOWNLOADING -> "downloading"
              else -> "none"
            })
            "download" -> download { send("progress", it) }.also { send("text", "ready") }
            "ask" -> send("text", ask(question))
          }
        } catch (e: CancellationException) {
          throw e
        } catch (e: Exception) {
          send("error", e.message ?: e.javaClass.simpleName)
        } finally {
          jobs.remove(id)
        }
      }
    }
  }

  private suspend fun download(progress: (String) -> Unit) {
    model.download().collect { status ->
      when (status) {
        is DownloadStatus.DownloadProgress -> progress("${status.totalBytesDownloaded / 1_000_000} MB")
        is DownloadStatus.DownloadFailed -> throw status.e
        else -> Unit
      }
    }
  }

  private suspend fun ask(question: JSONObject): String {
    // Rules go in the same text as the question: separate system instructions need Gemini Nano 3 or newer.
    val text = question.getString("system") + "\n\n" + question.getString("prompt")
    val wanted = question.optInt("max", 1400)
    // The question and the answer share one limit, usually about 4,000 tokens.
    val room = model.getTokenLimit() - model.countTokens(generateContentRequest(TextPart(text)) {}).totalTokens
    if (room < 200) throw IllegalStateException("That is too long for Gemini Nano")
    val request = generateContentRequest(TextPart(text)) {
      temperature = if (wanted < 50) 0f else 0.6f
      topK = if (wanted < 50) 1 else 40
      maxOutputTokens = minOf(wanted, room)
    }
    return model.generateContent(request).candidates.firstOrNull()?.text.orEmpty()
  }

  override fun onDestroy() {
    model.close()
    web.destroy()
    super.onDestroy()
  }
}
