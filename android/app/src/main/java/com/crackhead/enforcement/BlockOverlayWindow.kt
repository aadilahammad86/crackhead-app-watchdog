package com.crackhead.enforcement

import android.content.Context
import android.graphics.Color
import android.graphics.PixelFormat
import android.os.Build
import android.view.Gravity
import android.view.View
import android.view.WindowManager
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView

/**
 * Plain native overlay window rendered directly via WindowManager (TYPE_APPLICATION_OVERLAY).
 * Does not depend on React Native JS runtime.
 */
class BlockOverlayWindow(private val context: Context) {
    private val windowManager: WindowManager =
        context.getSystemService(Context.WINDOW_SERVICE) as WindowManager
    private var overlayView: View? = null

    fun show(packageName: String, reason: String, cooldownRemainingSec: Long) {
        if (overlayView != null) {
            updateText(packageName, reason, cooldownRemainingSec)
            return
        }

        val layoutParams = WindowManager.LayoutParams().apply {
            type = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
            } else {
                @Suppress("DEPRECATION")
                WindowManager.LayoutParams.TYPE_PHONE
            }
            flags = WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL or
                    WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or
                    WindowManager.LayoutParams.FLAG_FULLSCREEN
            format = PixelFormat.TRANSLUCENT
            width = WindowManager.LayoutParams.MATCH_PARENT
            height = WindowManager.LayoutParams.MATCH_PARENT
            gravity = Gravity.CENTER
        }

        val container = LinearLayout(context).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(Color.parseColor("#EE111827")) // Dark sleek overlay
            gravity = Gravity.CENTER
            setPadding(64, 64, 64, 64)
        }

        val titleView = TextView(context).apply {
            text = "APP BLOCKED"
            textSize = 28f
            setTextColor(Color.parseColor("#EF4444")) // Crimson red
            gravity = Gravity.CENTER
            setPadding(0, 0, 0, 32)
        }

        val messageView = TextView(context).apply {
            id = View.generateViewId()
            text = "Access to $packageName is restricted.\nReason: $reason\nCooldown remaining: ${cooldownRemainingSec}s"
            textSize = 16f
            setTextColor(Color.WHITE)
            gravity = Gravity.CENTER
            setPadding(0, 0, 0, 48)
        }

        val closeButton = Button(context).apply {
            text = "GO HOME"
            setBackgroundColor(Color.parseColor("#3B82F6"))
            setTextColor(Color.WHITE)
            setOnClickListener {
                dismiss()
            }
        }

        container.addView(titleView)
        container.addView(messageView)
        container.addView(closeButton)

        overlayView = container
        try {
            windowManager.addView(overlayView, layoutParams)
        } catch (e: Exception) {
            e.printStackTrace()
        }
    }

    private fun updateText(packageName: String, reason: String, cooldownRemainingSec: Long) {
        overlayView?.let { view ->
            val messageView = view.findViewById<TextView>(view.id)
            messageView?.text = "Access to $packageName is restricted.\nReason: $reason\nCooldown remaining: ${cooldownRemainingSec}s"
        }
    }

    fun dismiss() {
        overlayView?.let {
            try {
                windowManager.removeView(it)
            } catch (e: Exception) {
                e.printStackTrace()
            }
            overlayView = null
        }
    }
}
