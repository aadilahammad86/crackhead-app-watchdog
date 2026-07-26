package com.crackhead.enforcement

import android.accessibilityservice.AccessibilityService
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.view.accessibility.AccessibilityEvent
import androidx.core.app.NotificationCompat
import com.crackhead.MainActivity
import java.util.concurrent.ConcurrentHashMap

data class BlockDetails(
    val packageName: String,
    val reason: String,
    val cooldownEndsAtMs: Long
)

class WatchdogAccessibilityService : AccessibilityService() {

    companion object {
        private const val COOLDOWN_CHANNEL_ID = "crackhead_cooldown_channel"
        private const val COOLDOWN_NOTIFICATION_ID = 1002

        @Volatile
        var instance: WatchdogAccessibilityService? = null
            private set

        private val blockedPackages = ConcurrentHashMap<String, BlockDetails>()
        private val packageLimitsMs = ConcurrentHashMap<String, Long>()
        private val sessionStartTimestampMs = ConcurrentHashMap<String, Long>()
        private var failClosedActive: Boolean = false

        fun updateBlockedPackages(
            packages: Map<String, BlockDetails>,
            failClosed: Boolean = false
        ) {
            val now = System.currentTimeMillis()
            // Clean expired blocks, but preserve active native blocks
            val iterator = blockedPackages.entries.iterator()
            while (iterator.hasNext()) {
                val entry = iterator.next()
                if (entry.value.cooldownEndsAtMs <= now) {
                    iterator.remove()
                }
            }
            // Merge blocks from JS bridge
            blockedPackages.putAll(packages)
            failClosedActive = failClosed

            // Immediately enforce if currently active app is blocked
            instance?.let { service ->
                val currentPkg = service.lastForegroundPackage
                if (currentPkg.isNotEmpty() && (blockedPackages.containsKey(currentPkg) || failClosedActive)) {
                    service.performGlobalAction(GLOBAL_ACTION_HOME)
                }
            }
        }

        fun configurePackageLimit(packageName: String, limitMs: Long) {
            packageLimitsMs[packageName] = limitMs
        }

        fun clearPackageLimits() {
            packageLimitsMs.clear()
        }

        fun isRunning(): Boolean = instance != null
    }

    var lastForegroundPackage: String = ""
        private set
    private var lastEventTimestamp: Long = 0L

    private val tickerHandler = Handler(Looper.getMainLooper())
    private val tickerRunnable = object : Runnable {
        override fun run() {
            val now = System.currentTimeMillis()
            val currentPkg = lastForegroundPackage

            if (currentPkg.isNotEmpty() && currentPkg != applicationContext.packageName && currentPkg != "com.android.systemui") {
                val startMs = sessionStartTimestampMs[currentPkg] ?: now
                val currentSessionMs = maxOf(0L, now - startMs)

                val blockDetails = blockedPackages[currentPkg]
                val configuredLimit = packageLimitsMs[currentPkg]

                val isLimitBreached = configuredLimit != null && currentSessionMs >= configuredLimit

                if (blockDetails != null || failClosedActive || isLimitBreached) {
                    val cooldownEndsAtMs = blockDetails?.cooldownEndsAtMs ?: (now + 1800000L) // 30 min default cooldown
                    val limitSec = (configuredLimit ?: 60000L) / 1000

                    // Persist block in blockedPackages map so reopening app during cooldown is instantly blocked
                    if (!blockedPackages.containsKey(currentPkg)) {
                        blockedPackages[currentPkg] = BlockDetails(
                            packageName = currentPkg,
                            reason = "Usage limit breached (${limitSec}s limit reached)",
                            cooldownEndsAtMs = cooldownEndsAtMs
                        )
                    }

                    // Enforce: Return Home
                    performGlobalAction(GLOBAL_ACTION_HOME)
                }
            }

            // Update live notification with live cooldown timer tick
            updateLiveCooldownNotification(now)

            tickerHandler.postDelayed(this, 1000L)
        }
    }

    override fun onServiceConnected() {
        super.onServiceConnected()
        instance = this
        createNotificationChannel()
        tickerHandler.post(tickerRunnable)
    }

    override fun onAccessibilityEvent(event: AccessibilityEvent?) {
        if (event == null) return

        val packageName = event.packageName?.toString() ?: return
        if (packageName == applicationContext.packageName || packageName == "com.android.systemui") {
            return
        }

        val now = System.currentTimeMillis()

        if (packageName != lastForegroundPackage) {
            lastForegroundPackage = packageName
            if (!blockedPackages.containsKey(packageName)) {
                sessionStartTimestampMs[packageName] = now
            }
            android.util.Log.d("WatchdogAccessibility", "App gained focus: $packageName at $now")
        }
        lastEventTimestamp = now

        // Check if target package is blocked or if system is in fail-closed emergency enforcement mode
        val blockDetails = blockedPackages[packageName]
        val startMs = sessionStartTimestampMs[packageName] ?: now
        val currentSessionMs = maxOf(0L, now - startMs)
        val configuredLimit = packageLimitsMs[packageName]

        val isLimitBreached = configuredLimit != null && currentSessionMs >= configuredLimit

        if (blockDetails != null || failClosedActive || isLimitBreached) {
            val cooldownEndsAtMs = blockDetails?.cooldownEndsAtMs ?: (now + 1800000L)
            val limitSec = (configuredLimit ?: 60000L) / 1000

            if (!blockedPackages.containsKey(packageName)) {
                blockedPackages[packageName] = BlockDetails(
                    packageName = packageName,
                    reason = "Usage limit breached (${limitSec}s limit reached)",
                    cooldownEndsAtMs = cooldownEndsAtMs
                )
            }

            // Enforce: Return Home
            performGlobalAction(GLOBAL_ACTION_HOME)

            // Emit event to JS bridge if available
            EnforcementModule.sendForegroundAppEvent(packageName, isBlocked = true)
        } else {
            EnforcementModule.sendForegroundAppEvent(packageName, isBlocked = false)
        }
    }

    private fun updateLiveCooldownNotification(now: SystemTimeMs = System.currentTimeMillis()) {
        val notificationManager = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

        // Find active block with longest remaining cooldown
        var maxRemainingSec = 0L
        var activePkgLabel = ""

        val iterator = blockedPackages.entries.iterator()
        while (iterator.hasNext()) {
            val entry = iterator.next()
            val remainingSec = (entry.value.cooldownEndsAtMs - now) / 1000
            if (remainingSec > 0) {
                if (remainingSec > maxRemainingSec) {
                    maxRemainingSec = remainingSec
                    activePkgLabel = entry.key.split(".").lastOrNull()?.replaceFirstChar { it.uppercase() } ?: entry.key
                }
            } else {
                iterator.remove()
            }
        }

        if (maxRemainingSec > 0) {
            val minutes = maxRemainingSec / 60
            val seconds = maxRemainingSec % 60
            val timeString = if (minutes > 0) "${minutes}m ${seconds}s" else "${seconds}s"

            val intent = Intent(this, MainActivity::class.java)
            val pendingIntent = PendingIntent.getActivity(
                this,
                0,
                intent,
                PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
            )

            val notification = NotificationCompat.Builder(this, COOLDOWN_CHANNEL_ID)
                .setContentTitle("The app is blocked temporarily")
                .setContentText("Access restricted for $activePkgLabel. Cooldown remaining: $timeString")
                .setSmallIcon(android.R.drawable.ic_lock_lock)
                .setOnlyAlertOnce(true)
                .setOngoing(true)
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setContentIntent(pendingIntent)
                .build()

            notificationManager.notify(COOLDOWN_NOTIFICATION_ID, notification)
        } else {
            notificationManager.cancel(COOLDOWN_NOTIFICATION_ID)
        }
    }

    private fun createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                COOLDOWN_CHANNEL_ID,
                "App Cooldown Notifications",
                NotificationManager.IMPORTANCE_HIGH
            ).apply {
                description = "Shows live cooldown countdown timer when an app is temporarily blocked"
            }
            val manager = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            manager.createNotificationChannel(channel)
        }
    }

    override fun onInterrupt() {
        // Accessibility service interrupted by system
    }

    override fun onDestroy() {
        tickerHandler.removeCallbacks(tickerRunnable)
        instance = null
        super.onDestroy()
    }
}

private typealias SystemTimeMs = Long
