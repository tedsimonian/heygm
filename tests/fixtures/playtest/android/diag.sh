S=emulator-5680; A="adb -s $S"
emulator -avd phone -port 5680 -no-window -no-audio -no-boot-anim -read-only -no-snapshot > emu.log 2>&1 &
timeout 90 $A wait-for-device; until [ "$($A shell getprop sys.boot_completed 2>/dev/null)" = 1 ]; do sleep 1; done
$A shell "settings put global hide_error_dialogs 1; wm dismiss-keyguard"
t0=$(date +%s)
if [ "$1" = hid ]; then
D=$(python3 -c "print([5,1,9,6,0xa1,1,5,7,0x19,0xe0,0x29,0xe7,0x15,0,0x25,1,0x75,1,0x95,8,0x81,2,0x95,1,0x75,8,0x81,1,0x95,6,0x75,8,0x15,0,0x25,0x65,0x19,0,0x29,0x65,0x81,0,0xc0])")
(echo '{"id":1,"command":"register","name":"T keyboard","vid":6353,"pid":24065,"bus":"usb","descriptor":'$D'}'; sleep 100) | $A shell hid - &
fi
last=
for i in $(seq 90); do p=$($A shell "pidof adbd; cut -d' ' -f1 /proc/uptime" 2>&1 | tr '\n' ' '); a=${p%% *}; [ "$a" != "$last" ] && echo "$(( $(date +%s) - t0 ))s: $p"; last=$a; sleep 0.7; done
$A logcat -d -b all -v time 2>/dev/null | grep -iE "adbd|sys.usb|AdbService|AdbDebugging|init.*(usb|adb)" | tail -60 | cut -c1-220
grep -iE "adb|error|warn" emu.log | tail -20
$A emu kill
