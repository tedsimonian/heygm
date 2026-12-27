set -x
S=emulator-5680; A="adb -s $S"
emulator -accel-check; emulator -list-avds; emulator -version | head -1
(emulator -avd phone -port 5680 -no-window -no-audio -no-boot-anim -read-only -no-snapshot-save > emu.log 2>&1; echo "emu exit $?" >> emu.log) &
date +%s; timeout 60 $A wait-for-device || { cat emu.log; exit 1; }; until [ "$($A shell getprop sys.boot_completed | tr -d '\r')" = 1 ]; do sleep 1; done; date +%s
ps aux | grep -i qemu | head -3 | cut -c1-200
$A shell settings put secure immersive_mode_confirmations confirmed
$A install -r -g apks/good.apk; P=dev.heygm.catchdrops
$A shell cmd package resolve-activity --brief -c android.intent.category.LAUNCHER $P
$A shell am start -W -n $($A shell cmd package resolve-activity --brief -c android.intent.category.LAUNCHER $P | tail -1 | tr -d '\r') --es HEYGM_SEED 7
sleep 4; $A shell dumpsys window | grep -E "mCurrentFocus|mFocusedApp"
$A shell dumpsys SurfaceFlinger --list
$A shell dumpsys SurfaceFlinger | grep GLES
$A shell getprop ro.build.version.sdk; $A shell wm size; $A shell cat /proc/uptime
IFS=$'\n'; for l in $($A shell dumpsys SurfaceFlinger --list | tr -d '\r' | grep $P); do n=$(echo "$l" | sed -E 's/^RequestedLayerState\{//; s/ parentId=.*//; s/\}$//'); echo "LAYER [$n]"; $A shell "dumpsys SurfaceFlinger --latency '$n' | tail -4"; $A shell "dumpsys SurfaceFlinger --latency '$n' | wc -l"; done; unset IFS
time $A exec-out screencap > s.raw; ls -la s.raw; xxd s.raw | head -2; time $A exec-out screencap -p > shot1.png
time $A emu event send EV_KEY:KEY_LEFT:1; sleep 1; $A emu event send EV_KEY:KEY_LEFT:0; $A exec-out screencap -p > shot2-left.png
$A emu event send EV_KEY:KEY_D:1; sleep 1; $A emu event send EV_KEY:KEY_D:0; $A exec-out screencap -p > shot3-d.png
time $A shell input motionevent DOWN 100 1000; sleep 1; $A shell input motionevent UP 100 1000; $A exec-out screencap -p > shot4-touch.png
$A shell getevent -pl | head -80
time $A shell "p=\$(pidof $P); echo \$p; grep VmRSS /proc/\$p/status; cat /proc/\$p/statm; cat /proc/uptime"
$A logcat -d -v brief --pid=$($A shell pidof $P | tr -d '\r') | head -60
$A install -r -g apks/crash.apk; $A shell am start -W -n $P/.Game; sleep 6; $A shell pidof $P; echo "pid status"; $A shell dumpsys window | grep mCurrentFocus
$A logcat -d -b crash -v brief | head -30; $A shell dumpsys activity exit-info $P | head -40
$A install -r -g apks/freeze.apk; $A shell am start -W -n $P/.Game; sleep 12; $A shell dumpsys window | grep mCurrentFocus
$A emu kill; sleep 6; ps aux | grep -i qemu | grep -v grep | wc -l; tail -30 emu.log
(emulator -avd phone -port 5682 -no-window -no-audio & E=$!; sleep 25; timeout 20 emulator -avd phone -port 5680 -no-window -read-only 2>&1 | tail -8; adb -s emulator-5682 emu kill; wait $E) 2>&1 | tail -20
