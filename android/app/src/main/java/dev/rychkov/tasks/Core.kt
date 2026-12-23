package dev.rychkov.tasks

import android.content.Context
import android.content.Intent
import mobile.Mobile
import java.net.HttpURLConnection
import java.net.URL
import java.util.TimeZone

object Core {
    const val OCCURRENCES_URL = "http://127.0.0.1:18081/api/v1/occurrences"
    private const val HEALTH_URL = "http://127.0.0.1:18081/healthz"
    private const val PREFS = "sync"
    private const val DEFAULTS = "defaults"

    @Volatile
    var serviceRunning = false

    class Server(val url: String, val token: String)

    fun server(context: Context): Server {
        val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        if (BuildConfig.SYNC_URL.isNotEmpty() && prefs.getString(DEFAULTS, "") != BuildConfig.SYNC_URL) {
            prefs.edit()
                .putString(DEFAULTS, BuildConfig.SYNC_URL)
                .putString("url", BuildConfig.SYNC_URL)
                .putString("token", BuildConfig.SYNC_TOKEN)
                .commit()
        }
        return Server(
            prefs.getString("url", "") ?: "",
            prefs.getString("token", "") ?: "",
        )
    }

    fun setServer(context: Context, server: Server) {
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
            .putString("url", server.url.trim().trimEnd('/'))
            .putString("token", server.token.trim())
            .commit()
    }

    fun start(context: Context): String {
        val server = server(context)
        passTimeZone()
        return Mobile.start(context.filesDir.absolutePath, server.url, server.token)
    }

    private fun passTimeZone() {
        val zone = TimeZone.getDefault()
        Mobile.setTimeZone(zone.id, zone.getOffset(System.currentTimeMillis()) / 1000L)
    }

    fun restart(context: Context): String {
        Mobile.stop()
        return start(context)
    }

    fun collect(context: Context): String {
        val server = server(context)
        return Mobile.syncOnce(context.filesDir.absolutePath, server.url, server.token)
    }

    fun shutDown(context: Context) {
        context.stopService(Intent(context, ServerService::class.java))
        Mobile.stop()
    }

    fun startService(context: Context): Boolean =
        runCatching { context.startForegroundService(Intent(context, ServerService::class.java)) }.isSuccess

    fun healthy(): Boolean = fetch(HEALTH_URL) != null

    fun fetch(address: String): String? {
        val connection = URL(address).openConnection() as HttpURLConnection
        return try {
            connection.connectTimeout = 2000
            connection.readTimeout = 2000
            if (connection.responseCode == 200) connection.inputStream.bufferedReader().readText() else null
        } catch (_: Exception) {
            null
        } finally {
            connection.disconnect()
        }
    }
}
