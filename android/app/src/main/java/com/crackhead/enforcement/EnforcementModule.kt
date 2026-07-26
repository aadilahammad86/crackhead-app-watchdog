package com.crackhead.enforcement

import android.app.AppOpsManager
import android.app.admin.DevicePolicyManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Process
import android.os.SystemClock
import android.provider.Settings
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.ReadableMap
import com.facebook.react.bridge.WritableMap
import com.facebook.react.modules.core.DeviceEventManagerModule

class EnforcementModule(private val reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    companion object {
        const val MODULE_NAME = "EnforcementBridge"
        private var instanceContext: ReactApplicationContext? = null

        fun sendForegroundAppEvent(packageName: String, isBlocked: Boolean) {
            instanceContext?.let { context ->
                if (context.hasActiveCatalystInstance()) {
                    val params = Arguments.createMap().apply {
                        putString("packageName", packageName)
                        putBoolean("isBlocked", isBlocked)
                        putDouble("timestamp", System.currentTimeMillis().toDouble())
                    }
                    context.getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
                        .emit("onForegroundAppChanged", params)
                }
            }
        }

        fun sendHeartbeatEvent(serviceRunning: Boolean, accessibilityActive: Boolean, uptimeMs: Long) {
            instanceContext?.let { context ->
                if (context.hasActiveCatalystInstance()) {
                    val params = Arguments.createMap().apply {
                        putBoolean("serviceRunning", serviceRunning)
                        putBoolean("accessibilityActive", accessibilityActive)
                        putDouble("uptimeMs", uptimeMs.toDouble())
                    }
                    context.getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
                        .emit("onWatchdogHeartbeat", params)
                }
            }
        }
    }

    init {
        instanceContext = reactContext
    }

    override fun getName(): String = MODULE_NAME

    @ReactMethod
    fun addListener(eventName: String) {
        // Required by React Native NativeEventEmitter
    }

    @ReactMethod
    fun removeListeners(count: Double) {
        // Required by React Native NativeEventEmitter
    }

    @ReactMethod
    fun startEnforcementService(promise: Promise) {
        try {
            val intent = Intent(reactContext, EnforcementForegroundService::class.java)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                reactContext.startForegroundService(intent)
            } else {
                reactContext.startService(intent)
            }
            promise.resolve(true)
        } catch (e: Throwable) {
            promise.resolve(false)
        }
    }

    @ReactMethod
    fun stopEnforcementService(promise: Promise) {
        try {
            val intent = Intent(reactContext, EnforcementForegroundService::class.java)
            reactContext.stopService(intent)
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("STOP_SERVICE_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun checkPermissions(promise: Promise) {
        try {
            val result = Arguments.createMap().apply {
                putBoolean("accessibility", isAccessibilityServiceEnabled())
                putBoolean("usageStats", hasUsageStatsPermission())
                putBoolean("overlay", hasOverlayPermission())
                putBoolean("deviceAdmin", isDeviceAdminActive())
                putBoolean("battery", isIgnoringBatteryOptimizations())
                putBoolean("notifications", hasNotificationPermission())
                putBoolean("serviceRunning", EnforcementForegroundService.isServiceRunning)
            }
            promise.resolve(result)
        } catch (e: Exception) {
            promise.reject("PERMISSION_CHECK_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun openPermissionSettings(permissionName: String, promise: Promise) {
        try {
            val intent = when (permissionName) {
                "accessibility" -> Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS)
                "usageStats" -> Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS)
                "overlay" -> Intent(
                    Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                    Uri.parse("package:${reactContext.packageName}")
                )
                "deviceAdmin" -> {
                    val comp = ComponentName(reactContext, WatchdogDeviceAdminReceiver::class.java)
                    Intent(DevicePolicyManager.ACTION_ADD_DEVICE_ADMIN).apply {
                        putExtra(DevicePolicyManager.EXTRA_DEVICE_ADMIN, comp)
                        putExtra(
                            DevicePolicyManager.EXTRA_ADD_EXPLANATION,
                            "Enable uninstall protection for Crackhead App Usage Watchdog."
                        )
                    }
                }
                "battery" -> Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS).apply {
                    data = Uri.parse("package:${reactContext.packageName}")
                }
                "notifications" -> {
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                        Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).apply {
                            putExtra(Settings.EXTRA_APP_PACKAGE, reactContext.packageName)
                        }
                    } else {
                        Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS).apply {
                            data = Uri.parse("package:${reactContext.packageName}")
                        }
                    }
                }
                else -> Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS).apply {
                    data = Uri.parse("package:${reactContext.packageName}")
                }
            }
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            reactContext.startActivity(intent)
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("OPEN_SETTINGS_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun getElapsedRealtime(promise: Promise) {
        promise.resolve(SystemClock.elapsedRealtime().toDouble())
    }

    @ReactMethod
    fun updateBlockedPackages(blockedMap: ReadableMap, failClosed: Boolean, promise: Promise) {
        try {
            val resultMap = mutableMapOf<String, BlockDetails>()
            val keyIterator = blockedMap.keySetIterator()

            while (keyIterator.hasNextKey()) {
                val pkg = keyIterator.nextKey()
                val item = blockedMap.getMap(pkg)
                if (item != null) {
                    val reason = item.getString("reason") ?: "Rule triggered"
                    val cooldownEndsAt = if (item.hasKey("cooldownEndsAtMs")) item.getDouble("cooldownEndsAtMs").toLong() else 0L
                    resultMap[pkg] = BlockDetails(
                        packageName = pkg,
                        reason = reason,
                        cooldownEndsAtMs = cooldownEndsAt
                    )
                }
            }

            WatchdogAccessibilityService.updateBlockedPackages(resultMap, failClosed)
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("UPDATE_BLOCKED_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun configurePackageLimit(packageName: String, limitMs: Double, promise: Promise) {
        try {
            WatchdogAccessibilityService.configurePackageLimit(packageName, limitMs.toLong())
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("CONFIGURE_LIMIT_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun getInstalledApps(promise: Promise) {
        try {
            val pm = reactContext.packageManager
            val launcherIntent = Intent(Intent.ACTION_MAIN, null).apply {
                addCategory(Intent.CATEGORY_LAUNCHER)
            }

            val resolveInfos = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                pm.queryIntentActivities(
                    launcherIntent,
                    android.content.pm.PackageManager.ResolveInfoFlags.of(0L)
                )
            } else {
                @Suppress("DEPRECATION")
                pm.queryIntentActivities(launcherIntent, 0)
            }

            val resultSet = mutableSetOf<String>()
            val result = Arguments.createArray()

            for (resolveInfo in resolveInfos) {
                val pkgName = resolveInfo.activityInfo.packageName
                if (pkgName != reactContext.packageName && !resultSet.contains(pkgName)) {
                    resultSet.add(pkgName)
                    val label = resolveInfo.loadLabel(pm).toString()
                    val appMap = Arguments.createMap().apply {
                        putString("packageName", pkgName)
                        putString("label", label)
                    }
                    result.pushMap(appMap)
                }
            }

            promise.resolve(result)
        } catch (e: Exception) {
            promise.reject("GET_INSTALLED_APPS_ERROR", e.message, e)
        }
    }

    private fun isAccessibilityServiceEnabled(): Boolean {
        val expectedService = "${reactContext.packageName}/${WatchdogAccessibilityService::class.java.canonicalName}"
        val enabledServices = Settings.Secure.getString(
            reactContext.contentResolver,
            Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES
        ) ?: return false
        return enabledServices.contains(expectedService)
    }

    private fun hasUsageStatsPermission(): Boolean {
        val appOps = reactContext.getSystemService(Context.APP_OPS_SERVICE) as AppOpsManager
        val mode = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            appOps.unsafeCheckOpNoThrow(
                AppOpsManager.OPSTR_GET_USAGE_STATS,
                Process.myUid(),
                reactContext.packageName
            )
        } else {
            @Suppress("DEPRECATION")
            appOps.checkOpNoThrow(
                AppOpsManager.OPSTR_GET_USAGE_STATS,
                Process.myUid(),
                reactContext.packageName
            )
        }
        return mode == AppOpsManager.MODE_ALLOWED
    }

    private fun hasOverlayPermission(): Boolean {
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            Settings.canDrawOverlays(reactContext)
        } else {
            true
        }
    }

    private fun isDeviceAdminActive(): Boolean {
        val dpm = reactContext.getSystemService(Context.DEVICE_POLICY_SERVICE) as DevicePolicyManager
        val comp = ComponentName(reactContext, WatchdogDeviceAdminReceiver::class.java)
        return dpm.isAdminActive(comp)
    }

    private fun isIgnoringBatteryOptimizations(): Boolean {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            val pm = reactContext.getSystemService(Context.POWER_SERVICE) as android.os.PowerManager
            return pm.isIgnoringBatteryOptimizations(reactContext.packageName)
        }
        return true
    }

    private fun hasNotificationPermission(): Boolean {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            return reactContext.checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS) == android.content.pm.PackageManager.PERMISSION_GRANTED
        }
        return true
    }
}
