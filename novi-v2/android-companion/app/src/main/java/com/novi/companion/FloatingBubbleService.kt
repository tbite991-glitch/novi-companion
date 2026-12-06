package com.novi.companion

import android.animation.ValueAnimator
import android.provider.Settings
import android.view.WindowInsets
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Intent
import android.graphics.PixelFormat
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.os.IBinder
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.WindowManager
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.TextView
import android.graphics.BitmapFactory
import android.net.Uri

class FloatingBubbleService : Service() {
    companion object {
        const val ACTION_START = "com.novi.companion.START"
        const val ACTION_STOP = "com.novi.companion.STOP"
        private const val CHANNEL_ID = "novi_overlay"
        private const val NOTIFICATION_ID = 2102
        private const val PWA = BuildConfig.NOVI_PWA_URL
    }

    private lateinit var windowManager: WindowManager
    private var bubble: View? = null
    private var menu: View? = null
    private lateinit var bubbleParams: WindowManager.LayoutParams
    private lateinit var menuParams: WindowManager.LayoutParams
    private var downX = 0f
    private var downY = 0f
    private var startX = 0
    private var startY = 0
    private var moved = false
    private var snap: ValueAnimator? = null
    private fun dp(v: Int) = (v * resources.displayMetrics.density).toInt()

    override fun onCreate() {
        super.onCreate()
        windowManager = getSystemService(WINDOW_SERVICE) as WindowManager
        createChannel()
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == ACTION_STOP) { stopSelf(); return START_NOT_STICKY }
        if (Build.VERSION.SDK_INT >= 34) {
            startForeground(NOTIFICATION_ID, makeNotification(), android.content.pm.ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE)
        } else {
            startForeground(NOTIFICATION_ID, makeNotification())
        }
        if (!Settings.canDrawOverlays(this)) { stopSelf(); return START_NOT_STICKY }
        if (bubble == null) {
            try { createBubble() } catch (_: SecurityException) { stopSelf(); return START_NOT_STICKY }
        }
        return START_STICKY
    }

    private fun createChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(CHANNEL_ID, "Novi floating companion", NotificationManager.IMPORTANCE_LOW)
            channel.description = "Shown while the user has enabled Novi's floating bubble."
            (getSystemService(NOTIFICATION_SERVICE) as NotificationManager).createNotificationChannel(channel)
        }
    }

    private fun makeNotification(): Notification {
        val open = PendingIntent.getActivity(this, 1, Intent(Intent.ACTION_VIEW, Uri.parse(PWA)), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) Notification.Builder(this, CHANNEL_ID) else Notification.Builder(this)
        return builder.setContentTitle("Novi is available")
            .setContentText("Tap the floating character for quick actions.")
            .setSmallIcon(android.R.drawable.ic_dialog_info)
            .setContentIntent(open)
            .setOngoing(true)
            .build()
    }

    private fun createBubble() {
        val image = ImageView(this).apply {
            setImageBitmap(BitmapFactory.decodeResource(resources, R.drawable.mascot_icon))
            scaleType = ImageView.ScaleType.CENTER_CROP
            background = GradientDrawable().apply { shape = GradientDrawable.OVAL; setColor(0xFFFFC8A4.toInt()) }
            clipToOutline = true
            elevation = dp(5).toFloat()
            setPadding(dp(3), dp(3), dp(3), dp(3))
            contentDescription = "Open Novi quick actions"
        }
        bubble = image
        bubbleParams = WindowManager.LayoutParams(dp(56), dp(56), WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
            PixelFormat.TRANSLUCENT).apply { gravity = Gravity.TOP or Gravity.END; x = dp(10); y = dp(150) }
        image.setOnTouchListener { _, event ->
            when (event.action) {
                MotionEvent.ACTION_DOWN -> { snap?.cancel(); downX = event.rawX; downY = event.rawY; startX = bubbleParams.x; startY = bubbleParams.y; moved = false; true }
                MotionEvent.ACTION_MOVE -> {
                    val dx = (downX - event.rawX).toInt(); val dy = (event.rawY - downY).toInt()
                    if (kotlin.math.abs(dx) + kotlin.math.abs(dy) > dp(5)) moved = true
                    val (horizontal, vertical) = bubbleBounds()
                    bubbleParams.x = (startX + dx).coerceIn(horizontal)
                    bubbleParams.y = (startY + dy).coerceIn(vertical)
                    if (moved) hideMenu()
                    windowManager.updateViewLayout(image, bubbleParams); true
                }
                MotionEvent.ACTION_UP -> { if (moved) snapBubble(image) else toggleMenu(); true }
                MotionEvent.ACTION_CANCEL -> { if (moved) snapBubble(image); true }
                else -> false
            }
        }
        windowManager.addView(image, bubbleParams)
    }

    private fun bubbleBounds(): Pair<IntRange, IntRange> {
        if (Build.VERSION.SDK_INT >= 30) {
            val metrics = windowManager.currentWindowMetrics
            val bars = metrics.windowInsets.getInsetsIgnoringVisibility(
                WindowInsets.Type.systemBars() or WindowInsets.Type.displayCutout()
            )
            val xMax = metrics.bounds.width() - bars.left - bubbleParams.width
            val yMax = metrics.bounds.height() - bars.bottom - bubbleParams.height
            return (bars.right..xMax.coerceAtLeast(bars.right)) to (bars.top..yMax.coerceAtLeast(bars.top))
        }
        val display = resources.displayMetrics
        return (0..(display.widthPixels - bubbleParams.width).coerceAtLeast(0)) to
            (0..(display.heightPixels - bubbleParams.height).coerceAtLeast(0))
    }

    private fun snapBubble(image: View) {
        val horizontal = bubbleBounds().first
        val end = if (bubbleParams.x - horizontal.first <= horizontal.last - bubbleParams.x)
            horizontal.first else horizontal.last
        snap = ValueAnimator.ofInt(bubbleParams.x, end).apply {
            duration = 170
            addUpdateListener {
                if (bubble === image && image.isAttachedToWindow) {
                    bubbleParams.x = it.animatedValue as Int
                    windowManager.updateViewLayout(image, bubbleParams)
                }
            }
            start()
        }
    }

    private fun toggleMenu() { if (menu == null) showMenu() else hideMenu() }
    private fun showMenu() {
        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL; setPadding(dp(12), dp(12), dp(12), dp(12))
            background = GradientDrawable().apply { setColor(0xFF303958.toInt()); cornerRadius = dp(18).toFloat(); setStroke(dp(1), 0x66FFC8A4.toInt()) }
        }
        root.addView(TextView(this).apply { text = "Novi quick actions"; textSize = 13f; setTextColor(0xFFF7F2E9.toInt()); setPadding(dp(4), dp(2), dp(4), dp(8)) })
        listOf("Ask Novi" to "chat", "Find a file" to "files", "Scan codes" to "qr", "Quick tools" to "tools").forEach { item ->
            root.addView(TextView(this).apply {
                text = item.first; textSize = 13f; setTextColor(0xFFFFE9D6.toInt()); gravity = Gravity.CENTER_VERTICAL
                setPadding(dp(12), dp(12), dp(12), dp(12))
                background = GradientDrawable().apply { setColor(0x22FFC8A4); cornerRadius = dp(10).toFloat() }
                setOnClickListener { openPwa(item.second) }
            })
        }
        root.addView(TextView(this).apply { text = "Close"; textSize = 11f; setTextColor(0xFFFFE9D6.toInt()); gravity = Gravity.CENTER; setPadding(0, dp(9), 0, dp(2)); setOnClickListener { hideMenu() } })
        root.addView(TextView(this).apply { text = "Stop bubble"; textSize = 13f; setTextColor(0xFFFFCCA9.toInt()); gravity = Gravity.CENTER; setPadding(0, dp(12), 0, dp(12)); setOnClickListener { stopSelf() } })
        menu = root
        menuParams = WindowManager.LayoutParams(dp(210), WindowManager.LayoutParams.WRAP_CONTENT, WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
            PixelFormat.TRANSLUCENT).apply { gravity = Gravity.TOP or Gravity.END; x = bubbleParams.x + dp(4); y = bubbleParams.y + dp(82) }
        val metrics = resources.displayMetrics
        menuParams.width = menuParams.width.coerceAtMost(metrics.widthPixels)
        root.measure(View.MeasureSpec.makeMeasureSpec(menuParams.width, View.MeasureSpec.EXACTLY), View.MeasureSpec.makeMeasureSpec(metrics.heightPixels, View.MeasureSpec.AT_MOST))
        menuParams.x = menuParams.x.coerceIn(0, (metrics.widthPixels - menuParams.width).coerceAtLeast(0))
        menuParams.y = menuParams.y.coerceIn(0, (metrics.heightPixels - root.measuredHeight).coerceAtLeast(0))
        windowManager.addView(root, menuParams)
    }

    private fun openPwa(section: String) {
        hideMenu()
        val intent = Intent(Intent.ACTION_VIEW, Uri.parse("$PWA#$section")).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        startActivity(intent)
    }

    private fun hideMenu() { menu?.let { try { windowManager.removeView(it) } catch (_: Exception) {} }; menu = null }

    override fun onDestroy() {
        snap?.cancel()
        hideMenu()
        bubble?.let { try { windowManager.removeView(it) } catch (_: Exception) {} }
        bubble = null
        stopForeground(STOP_FOREGROUND_REMOVE)
        super.onDestroy()
    }
    override fun onBind(intent: Intent?): IBinder? = null
}
