package dev.escalation

import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageInstaller
import android.content.pm.PackageManager
import android.os.Handler
import android.os.Looper
import android.util.Log
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.Executors

/**
 * In-app updates from the public GitHub releases: checks the latest release, downloads its APK
 * into the app's cache, hands it to Android's installer and deletes it again. Nothing is left in
 * Downloads. Android refuses an APK signed with another key, and this class checks that too.
 *
 * Adapted from the android-app-github updater for this WebView app: no Compose or coroutines,
 * so work runs on one background thread and the state goes to [listener] on the main thread.
 */
object Updater {
    private const val LATEST = "https://api.github.com/repos/Ven-triloquist/escalation/releases/latest"
    const val RELEASES = "https://github.com/Ven-triloquist/escalation/releases/latest"

    data class Release(val version: String, val notes: String, val apkUrl: String, val size: Long)

    sealed interface State {
        data object Idle : State
        data object Checking : State
        data object UpToDate : State
        data class Available(val release: Release) : State
        data class Downloading(val release: Release, val percent: Int) : State
        data object Installing : State
        data class Failed(val message: String) : State
    }

    /** The current state. Change it only through [emit], on the main thread. */
    var state: State = State.Idle
        private set

    /** MainActivity shows dialogs for the states; null while no screen is open. */
    var listener: ((State) -> Unit)? = null

    private val main = Handler(Looper.getMainLooper())
    private val worker = Executors.newSingleThreadExecutor()
    private var lastRelease: Release? = null

    private fun emit(s: State) {
        main.post {
            state = s
            listener?.invoke(s)
        }
    }

    val busy: Boolean get() = state is State.Downloading || state == State.Installing || state == State.Checking

    fun installed(ctx: Context): String =
        runCatching { ctx.packageManager.getPackageInfo(ctx.packageName, 0).versionName }.getOrNull() ?: "0"

    /** True if [remote] (e.g. "0.5.0") is higher than [local] ("0.4.0"). */
    fun newer(remote: String, local: String): Boolean {
        val r = remote.split('.').map { it.toIntOrNull() ?: 0 }
        val l = local.split('.').map { it.toIntOrNull() ?: 0 }
        for (i in 0 until maxOf(r.size, l.size)) {
            val a = r.getOrElse(i) { 0 }
            val b = l.getOrElse(i) { 0 }
            if (a != b) return a > b
        }
        return false
    }

    /** Asks GitHub for the latest release. [quiet]: launch check, keeps "up to date" and errors out of sight. */
    fun check(ctx: Context, quiet: Boolean = false) {
        val app = ctx.applicationContext
        if (busy) return
        if (!quiet) emit(State.Checking)
        worker.execute {
            val result = runCatching { fetchLatest() }
            val rel = result.getOrNull()
            // Only a check that got an answer counts, so being offline does not skip the next 12 hours.
            if (rel != null) app.getSharedPreferences("app", Context.MODE_PRIVATE).edit().putLong("updateCheckedAt", System.currentTimeMillis()).apply()
            when {
                rel == null -> {
                    Log.i("Updater", "update check failed: ${result.exceptionOrNull()?.message}")
                    emit(if (quiet) State.Idle else State.Failed(result.exceptionOrNull()?.message ?: "?"))
                }
                newer(rel.version, installed(app)) -> {
                    lastRelease = rel
                    Log.i("Updater", "update available: ${rel.version} (installed ${installed(app)})")
                    emit(State.Available(rel))
                }
                else -> emit(if (quiet) State.Idle else State.UpToDate)
            }
        }
    }

    /** At most every 12 hours when the app is opened. */
    fun checkNowAndThen(ctx: Context) {
        val at = ctx.getSharedPreferences("app", Context.MODE_PRIVATE).getLong("updateCheckedAt", 0)
        if (System.currentTimeMillis() - at > 12 * 3600_000L) check(ctx, quiet = true)
    }

    private fun fetchLatest(): Release {
        val c = URL(LATEST).openConnection() as HttpURLConnection
        c.setRequestProperty("Accept", "application/vnd.github+json")
        c.setRequestProperty("User-Agent", "Escalation-app")
        c.connectTimeout = 15_000
        c.readTimeout = 15_000
        try {
            if (c.responseCode != 200) throw Exception("GitHub answered ${c.responseCode}")
            val o = JSONObject(c.inputStream.bufferedReader().use { it.readText() })
            val arr: JSONArray = o.getJSONArray("assets")
            val assets = (0 until arr.length()).map { arr.getJSONObject(it) }
            val apk = assets.firstOrNull { it.optString("name").endsWith(".apk") } ?: throw Exception("no APK in the latest release")
            return Release(
                version = o.getString("tag_name").removePrefix("v"),
                notes = o.optString("body"),
                apkUrl = apk.getString("browser_download_url"),
                size = apk.optLong("size"),
            )
        } finally {
            c.disconnect()
        }
    }

    private fun dir(ctx: Context) = File(ctx.cacheDir, "updates")

    /** Removes downloaded APKs (after an install, a cancel or a failure). */
    fun cleanup(ctx: Context) {
        dir(ctx).deleteRecursively()
    }

    /** Downloads the release and starts the install. Android asks you to confirm. */
    fun update(ctx: Context, rel: Release) {
        val app = ctx.applicationContext
        lastRelease = rel
        emit(State.Downloading(rel, 0))
        worker.execute {
            try {
                val file = download(app, rel)
                verify(app, file)
                emit(State.Installing)
                Log.i("Updater", "update ${rel.version} downloaded (${file.length() / 1024} KB); starting install")
                install(app, file)
            } catch (e: Exception) {
                Log.i("Updater", "update failed: ${e.message}")
                cleanup(app)
                emit(State.Failed(e.message ?: e.javaClass.simpleName))
            }
        }
    }

    private fun download(ctx: Context, rel: Release): File {
        cleanup(ctx)
        val d = dir(ctx).apply { mkdirs() }
        val file = File(d, "Escalation-${rel.version}.apk")
        val c = URL(rel.apkUrl).openConnection() as HttpURLConnection
        c.setRequestProperty("User-Agent", "Escalation-app")
        c.connectTimeout = 15_000
        c.readTimeout = 30_000
        try {
            if (c.responseCode != 200) throw Exception("download failed: ${c.responseCode}")
            val total = c.contentLengthLong.takeIf { it > 0 } ?: rel.size
            var done = 0L
            var shown = -1
            c.inputStream.use { input ->
                file.outputStream().use { out ->
                    val buf = ByteArray(64 * 1024)
                    while (true) {
                        val n = input.read(buf)
                        if (n < 0) break
                        out.write(buf, 0, n)
                        done += n
                        val pct = if (total > 0) (done * 100 / total).toInt() else 0
                        if (pct != shown) {
                            shown = pct
                            emit(State.Downloading(rel, pct))
                        }
                    }
                }
            }
        } finally {
            c.disconnect()
        }
        return file
    }

    /** Same app, higher version, signed with the same key as the installed app. */
    private fun verify(ctx: Context, file: File) {
        val pm = ctx.packageManager
        val info = pm.getPackageArchiveInfo(file.path, PackageManager.GET_SIGNING_CERTIFICATES)
            ?: throw Exception("the download is not a valid app")
        if (info.packageName != ctx.packageName) throw Exception("the download is another app (${info.packageName})")
        val mine = pm.getPackageInfo(ctx.packageName, 0).longVersionCode
        if (info.longVersionCode <= mine) throw Exception("the download is not newer than this version")
        val certs = info.signingInfo?.apkContentsSigners ?: throw Exception("the download is not signed")
        if (certs.none { pm.hasSigningCertificate(ctx.packageName, it.toByteArray(), PackageManager.CERT_INPUT_RAW_X509) }) {
            throw Exception("the download is signed with another key")
        }
    }

    private fun install(ctx: Context, file: File) {
        val installer = ctx.packageManager.packageInstaller
        val params = PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL).apply {
            setAppPackageName(ctx.packageName)
            setSize(file.length())
            // After the first update through the app, Android may skip the confirmation screen.
            setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED)
        }
        val id = installer.createSession(params)
        installer.openSession(id).use { session ->
            session.openWrite("app.apk", 0, file.length()).use { out ->
                file.inputStream().use { it.copyTo(out) }
                session.fsync(out)
            }
            val pi = PendingIntent.getBroadcast(
                ctx, id, Intent(ctx, UpdateReceiver::class.java),
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_MUTABLE,
            )
            session.commit(pi.intentSender)
        }
    }

    internal fun onResult(ctx: Context, intent: Intent) {
        val status = intent.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE)
        when (status) {
            PackageInstaller.STATUS_PENDING_USER_ACTION -> {
                // Android's own "Do you want to update this app?" screen.
                val confirm = intent.getParcelableExtra(Intent.EXTRA_INTENT, Intent::class.java)
                confirm?.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                if (confirm != null) ctx.startActivity(confirm)
            }
            PackageInstaller.STATUS_SUCCESS -> {
                Log.i("Updater", "update installed")
                cleanup(ctx)
                emit(State.Idle)
            }
            PackageInstaller.STATUS_FAILURE_ABORTED -> {
                Log.i("Updater", "update cancelled")
                cleanup(ctx)
                emit(State.Idle)
            }
            else -> {
                val msg = intent.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE) ?: "status $status"
                Log.i("Updater", "update failed: $msg")
                cleanup(ctx)
                emit(State.Failed(msg))
            }
        }
    }
}

/** Receives the installer's answer for an update started by [Updater]. */
class UpdateReceiver : BroadcastReceiver() {
    override fun onReceive(ctx: Context, intent: Intent) {
        Updater.onResult(ctx, intent)
    }
}
