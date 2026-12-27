package com.sqpalma

import androidx.compose.foundation.layout.size
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import app.rive.runtime.kotlin.RiveAnimationView
import app.rive.runtime.kotlin.core.ViewModelInstance

private fun hexToArgb(hex: String): Int {
    var clean = hex.trim().removePrefix("#")
    if (clean.length == 3) {
        clean = clean.map { "$it$it" }.joinToString("")
    }
    return try {
        (0xFF000000 or clean.padEnd(6, '0').take(6).toLong(16)).toInt()
    } catch (_: NumberFormatException) {
        0xFFE7E8E2.toInt()
    }
}

/**
 * SQ-Palma Jetpack Compose component (experimental).
 *
 * Automatically loads the bundled signed `R.raw.sq_palma` and binds typed props
 * to the `PalmaVM` ViewModel.
 *
 * Note: requires an `app.rive:rive-android` build supporting GPU Canvas + Data Binding.
 */
@Composable
fun PalmaHand(
    state: PalmaState = PalmaState.IDLE,
    material: PalmaMaterial = PalmaMaterial.THERMAL,
    colorHex: String = "#E7E8E2",
    intensity: Float = 0.65f,
    size: Dp = 96.dp,
    loopOneShot: Boolean = false,
    modifier: Modifier = Modifier
) {
    AndroidView(
        modifier = modifier
            .size(size)
            .semantics {
                contentDescription = "AI status: ${state.label} (${state.zhLabel})"
            },
        factory = { context ->
            RiveAnimationView(context).apply {
                setRiveResource(
                    resId = R.raw.sq_palma,
                    artboardName = "Palma",
                    stateMachineName = "State Machine 1",
                    autoplay = true,
                    autoBind = true
                )
            }
        },
        update = { view ->
            val vmi: ViewModelInstance? =
                view.controller.stateMachines.firstOrNull()?.viewModelInstance
            vmi?.getEnumProperty("state")?.value = state.rivKey
            vmi?.getEnumProperty("material")?.value = material.rivKey
            vmi?.getNumberProperty("intensity")?.value = intensity
            vmi?.getBooleanProperty("compactMode")?.value = size.value <= 48f
            vmi?.getBooleanProperty("loopOneShot")?.value = loopOneShot
            vmi?.getColorProperty("primaryColor")?.value = hexToArgb(colorHex)
        }
    )
}
