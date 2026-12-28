package dev.escalation

import android.annotation.SuppressLint
import android.app.Activity
import android.app.AlertDialog
import android.content.Intent
import android.graphics.Color
import android.net.Uri
import android.os.Bundle
import android.view.WindowInsets
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import androidx.webkit.WebViewAssetLoader
import java.util.Locale

/**
 * Escalation for Android: the shared web game (repo web/ folder, packed into assets/web)
 * shown in a WebView. It is served from https://appassets.androidplatform.net so the save
 * game (localStorage) has a stable origin and the cloud sync can call the sync server.
 */
class MainActivity : Activity() {

    private lateinit var web: WebView

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        val loader = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()

        web = WebView(this).apply {
            setBackgroundColor(BLUE)
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.allowFileAccess = false
            settings.allowContentAccess = false
            settings.setSupportMultipleWindows(false)
            // Lets the game know it runs in the app, so it offers sync and says "Saved on this phone".
            settings.userAgentString = settings.userAgentString + " EscalationApp/android"
            webViewClient = object : WebViewClient() {
                override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? =
                    loader.shouldInterceptRequest(request.url)

                override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                    val url = request.url
                    if (url.host == WebViewAssetLoader.DEFAULT_DOMAIN) return false
                    // The game's "Check for updates" link: check and update inside the app instead.
                    if (url.toString().startsWith("https://github.com/Ven-triloquist/escalation/releases")) {
                        userAsked = true
                        if (Updater.busy) showUpdate(Updater.state) else Updater.check(this@MainActivity)
                        return true
                    }
                    // Practice links open in a browser tab on top of the game, so back returns to it. A null session is how a
                    // Custom Tab is asked for without the androidx.browser library; other browsers just open the page.
                    if (url.scheme == "https" || url.scheme == "http") {
                        val tab = Bundle().apply { putBinder("android.support.customtabs.extra.SESSION", null) }
                        runCatching { startActivity(Intent(Intent.ACTION_VIEW, url).putExtras(tab)) }
                    }
                    return true
                }
            }
        }

        // Android 15 draws apps edge to edge: keep the game clear of the status bar, cutout and keyboard.
        val root = FrameLayout(this).apply {
            setBackgroundColor(BLUE)
            addView(web, FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT))
            setOnApplyWindowInsetsListener { v, insets ->
                val b = insets.getInsets(WindowInsets.Type.systemBars() or WindowInsets.Type.displayCutout() or WindowInsets.Type.ime())
                v.setPadding(b.left, b.top, b.right, b.bottom)
                WindowInsets.CONSUMED
            }
        }
        setContentView(root)

        if (savedInstanceState == null || web.restoreState(savedInstanceState) == null) {
            web.loadUrl("https://${WebViewAssetLoader.DEFAULT_DOMAIN}/assets/web/index.html")
        }

        // Updates: remove a leftover download, then a quiet check at most every 12 hours.
        Updater.listener = this::showUpdate
        if (!Updater.busy) Updater.cleanup(this)
        Updater.checkNowAndThen(this)
    }

    /* ---------- updates ---------- */

    private var dialog: AlertDialog? = null
    private var dialogIsProgress = false
    // True after a tap on "Check for updates": then "up to date" and check errors are shown too.
    private var userAsked = false

    private fun showDialog(b: AlertDialog.Builder, progress: Boolean = false) {
        dialog?.dismiss()
        dialogIsProgress = progress
        dialog = b.show()
    }

    private fun builder() = AlertDialog.Builder(this)

    /** The release notes from CHANGELOG.md, without the Markdown marks. */
    private fun notes(raw: String): String {
        val text = raw.replace("**", "").lines().joinToString("\n") { if (it.startsWith("- ")) "• " + it.drop(2) else it }.trim()
        return if (text.length > 1500) text.take(1500).trimEnd() + "…" else text
    }

    private fun mb(bytes: Long) = String.format(Locale.ROOT, "%.1f", bytes / 1048576.0)

    private fun openReleases() {
        runCatching { startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(Updater.RELEASES))) }
    }

    private fun showUpdate(s: Updater.State) {
        if (isFinishing || isDestroyed) return
        when (s) {
            is Updater.State.Idle -> { if (!dialogIsProgress) return; dialog?.dismiss(); dialog = null }
            is Updater.State.Checking -> if (userAsked) showDialog(builder().setMessage(R.string.upd_checking), progress = true)
            is Updater.State.Available -> {
                userAsked = false
                showDialog(
                    builder()
                        .setTitle(getString(R.string.upd_available_title, s.release.version))
                        .setMessage(getString(R.string.upd_available_msg, Updater.installed(this), notes(s.release.notes)))
                        .setPositiveButton(R.string.upd_install) { _, _ -> Updater.update(this, s.release) }
                        .setNegativeButton(R.string.upd_later, null)
                )
            }
            is Updater.State.Downloading -> {
                val msg = getString(R.string.upd_downloading_msg, s.percent, mb(s.release.size))
                val d = dialog
                if (dialogIsProgress && d != null && d.isShowing) d.setMessage(msg)
                else showDialog(builder().setTitle(getString(R.string.upd_downloading_title, s.release.version)).setMessage(msg).setCancelable(false), progress = true)
            }
            is Updater.State.Installing -> showDialog(builder().setMessage(R.string.upd_installing).setPositiveButton(R.string.upd_ok, null), progress = true)
            is Updater.State.UpToDate -> {
                if (!userAsked) return
                userAsked = false
                showDialog(builder().setMessage(getString(R.string.upd_uptodate, Updater.installed(this))).setPositiveButton(R.string.upd_ok, null))
            }
            is Updater.State.Failed -> {
                userAsked = false
                showDialog(
                    builder()
                        .setTitle(R.string.upd_failed_title)
                        .setMessage(getString(R.string.upd_failed_msg, s.message))
                        .setPositiveButton(R.string.upd_retry) { _, _ -> userAsked = true; Updater.check(this) }
                        .setNeutralButton(R.string.upd_github) { _, _ -> openReleases() }
                        .setNegativeButton(R.string.upd_close, null)
                )
            }
        }
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        web.saveState(outState)
    }

    // Back closes what the game opened (the job sheet adds a history entry); otherwise it leaves the app.
    // The app targets SDK 35 without enableOnBackInvokedCallback, so onBackPressed still receives the gesture.
    @Deprecated("Deprecated in Java")
    override fun onBackPressed() {
        if (web.canGoBack()) web.goBack() else super.onBackPressed()
    }

    override fun onResume() {
        super.onResume()
        web.onResume()
        Updater.listener = this::showUpdate
    }

    override fun onPause() {
        web.onPause()
        super.onPause()
    }

    override fun onDestroy() {
        dialog?.dismiss()
        dialog = null
        Updater.listener = null
        web.destroy()
        super.onDestroy()
    }

    private companion object {
        val BLUE = Color.rgb(0x1F, 0x45, 0xD3)
    }
}
