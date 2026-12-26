package com.heygm.app.pictures

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import com.heygm.app.LocalPalette
import com.heygm.app.PhoneLook
import com.heygm.app.PhoneTheme
import com.heygm.app.TimelineContent
import com.heygm.kit.PhoneTaskTime
import com.heygm.kit.StandInComputer
import com.heygm.kit.get
import com.heygm.kit.list
import com.heygm.kit.text

/** A working task's Timeline tab, from the desktop's own recorded read (`PhoneTaskRecord.generated.json`). */
@Composable
fun TaskTimelinePicture() = PhoneLook {
    val row = StandInComputer.recorded("PhoneTaskRecord.generated.json")["cases"].list
        .single { it["name"].text == "working, its time read" }["row"]
    Box(Modifier.fillMaxSize().background(LocalPalette.current.background).padding(PhoneTheme.space4)) {
        TimelineContent(PhoneTaskTime.read(row["time"])!!)
    }
}
