package com.heygm.app.pictures

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import com.heygm.app.CardAlertsChoice
import com.heygm.app.CardAlertsSection
import com.heygm.app.LocalPalette
import com.heygm.app.PhoneLook
import com.heygm.app.PhoneTheme
import com.heygm.kit.PhoneMessages

/**
 * Settings' Notifications in each state a person meets (docs/android.md, "Card alerts"): not asked yet, on, off in
 * Android's settings, a computer that needs an update, and a phone without Google Play services.
 */
@Composable
fun CardAlertsPicture() = PhoneLook {
    val computer = "Studio Mac"
    val device = "Pixel 9"
    Column(
        Modifier.fillMaxSize().background(LocalPalette.current.background).padding(vertical = PhoneTheme.space5),
        verticalArrangement = Arrangement.spacedBy(PhoneTheme.space4),
    ) {
        CardAlertsSection(PhoneMessages.`phoneSettingsNotificationsNotAsked`(computer), CardAlertsChoice.TurnOn) {}
        CardAlertsSection(PhoneMessages.`phoneSettingsNotificationsOn`(computer, device), CardAlertsChoice.OpenSettings) {}
        CardAlertsSection(PhoneMessages.`phoneSettingsNotificationsOff`(computer, device), CardAlertsChoice.OpenSettings) {}
        CardAlertsSection(PhoneMessages.`phoneSettingsNotificationsUpdate`(computer), CardAlertsChoice.None) {}
        CardAlertsSection(PhoneMessages.`phoneSettingsNotificationsNeedPlay`(device), CardAlertsChoice.None) {}
    }
}
