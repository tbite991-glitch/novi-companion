package com.novi.companion

import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.view.Gravity
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast

class MainActivity : Activity() {
    private fun dp(v: Int): Int = (v * resources.displayMetrics.density).toInt()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(22), dp(34), dp(22), dp(22))
            setBackgroundColor(0xFFF5F4EC.toInt())
        }
        root.addView(TextView(this).apply {
            text = "Novi 2.0 · Floating companion"
            textSize = 23f; setTextColor(0xFF20372B.toInt())
        })
        root.addView(TextView(this).apply {
            text = "Enable the optional floating bubble to open Novi tools while you use other apps. The bubble is off until you start it here."
            textSize = 14f; setTextColor(0xFF64746A.toInt()); setPadding(0, dp(12), 0, dp(18))
        })
        root.addView(TextView(this).apply {
            text = "Permissions: overlay special access only. No camera, microphone, contacts, SMS, call logs or location permission is requested by this companion."
            textSize = 12f; setTextColor(0xFF526459.toInt()); setPadding(0, 0, 0, dp(20))
        })
        root.addView(Button(this).apply {
            text = "Enable floating bubble"
            setOnClickListener { enableBubble() }
        })
        root.addView(Button(this).apply {
            text = "Open Novi 2.0"
            setOnClickListener { openNovi("home") }
        })
        root.addView(Button(this).apply {
            text = "Stop floating bubble"
            setOnClickListener { stopService(Intent(this@MainActivity, FloatingBubbleService::class.java)); Toast.makeText(this@MainActivity, "Novi bubble stopped", Toast.LENGTH_SHORT).show() }
        })
        root.addView(TextView(this).apply {
            text = "The floating panel launches the same Novi 2.0 PWA in Chrome, so the browser-based notes, file index and local AI cache remain in one place."
            textSize = 12f; setTextColor(0xFF64746A.toInt()); setPadding(0, dp(22), 0, 0)
        })
        setContentView(root)
    }

    private fun enableBubble() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M && !Settings.canDrawOverlays(this)) {
            val intent = Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:$packageName"))
            startActivity(intent)
            Toast.makeText(this, "Allow Novi Floating Companion to display over other apps, then return and tap Enable again.", Toast.LENGTH_LONG).show()
            return
        }
        val intent = Intent(this, FloatingBubbleService::class.java).setAction(FloatingBubbleService.ACTION_START)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) startForegroundService(intent) else startService(intent)
        Toast.makeText(this, "Novi bubble enabled", Toast.LENGTH_SHORT).show()
    }

    private fun openNovi(section: String) {
        val url = "https://tbite991-glitch.github.io/novi-companion/novi-v2/novie-v2/#$section"
        startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
    }
}
