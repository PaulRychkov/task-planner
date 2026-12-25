package dev.rychkov.tasks

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Intent
import android.os.IBinder
import org.json.JSONArray
import java.time.LocalDate
import kotlin.concurrent.thread

class ServerService : Service() {

    @Volatile
    private var running = false
    private var foreground = false
    private var worker: Thread? = null
    private var shown = ""
    private var silentTicks = 0

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        createChannel()
        begin()
    }

    private fun begin() {
        foreground = Keeper.foreground(this, NOTIF_ID, buildNotification(getString(R.string.server_starting)))
        if (!foreground) return
        Core.serviceRunning = true
        running = true
        worker = thread(isDaemon = true) {
            val error = Core.start(applicationContext)
            if (error.isNotEmpty()) show(getString(R.string.server_failed, error))
            while (running) {
                runCatching { tick() }
                try {
                    Thread.sleep(if (shown.isEmpty()) FIRST_TICK_MS else TICK_MS)
                } catch (_: InterruptedException) {
                    return@thread
                }
            }
        }
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (!foreground && intent != null) begin()
        if (!foreground || Lifecycle.mode(this) != RunMode.ON) {
            stopSelf()
            return START_NOT_STICKY
        }
        Keeper.ensure(this)
        return START_STICKY
    }

    override fun onTaskRemoved(rootIntent: Intent?) {
        if (Lifecycle.mode(this) == RunMode.ON) {
            Keeper.wakeSoon(this)
            if (!Lifecycle.selfRestore(this)) CloseQuestion.show(this)
        }
        super.onTaskRemoved(rootIntent)
    }

    override fun onDestroy() {
        if (foreground) {
            running = false
            worker?.interrupt()
            Core.serviceRunning = false
            if (Lifecycle.mode(this) == RunMode.ON) Keeper.wakeSoon(this)
        }
        super.onDestroy()
    }

    private fun tick() {
        val today = LocalDate.now()
        val body = Core.fetch("${Core.OCCURRENCES_URL}?from=$today&to=$today")
        if (body == null) {
            silentTicks++
            if (silentTicks >= RESTART_AFTER_SILENT_TICKS) {
                silentTicks = 0
                val error = Core.restart(applicationContext)
                if (error.isNotEmpty()) show(getString(R.string.server_failed, error))
            }
            return
        }
        silentTicks = 0
        show(describe(JSONArray(body)))
    }

    private fun describe(day: JSONArray): String {
        val left = ArrayList<String>()
        for (i in 0 until day.length()) {
            val occurrence = day.getJSONObject(i)
            if (occurrence.optString("status") != "pending") continue
            left += occurrence.optJSONObject("task")?.optString("title").orEmpty()
        }
        return when {
            day.length() == 0 -> "На сегодня задач нет"
            left.isEmpty() -> "На сегодня всё сделано"
            else -> "Осталось ${left.size} из ${day.length()}: ${left.joinToString(", ")}"
        }
    }

    private fun show(text: String) {
        shown = text
        getSystemService(NotificationManager::class.java).notify(NOTIF_ID, buildNotification(text))
    }

    private fun createChannel() {
        val channel = NotificationChannel(CHANNEL, getString(R.string.channel_server), NotificationManager.IMPORTANCE_LOW)
        channel.setShowBadge(false)
        getSystemService(NotificationManager::class.java).createNotificationChannel(channel)
    }

    private fun buildNotification(text: String): Notification {
        val open = PendingIntent.getActivity(
            this,
            0,
            Intent(this, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
        return Notification.Builder(this, CHANNEL)
            .setContentTitle(getString(R.string.app_name))
            .setContentText(text)
            .setSmallIcon(R.drawable.ic_stat)
            .setContentIntent(open)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .build()
    }

    private companion object {
        const val CHANNEL = "tasks_server"
        const val NOTIF_ID = 2001
        const val FIRST_TICK_MS = 1000L
        const val TICK_MS = 60_000L
        const val RESTART_AFTER_SILENT_TICKS = 3
    }
}
