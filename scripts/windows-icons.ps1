# Checks on a real Windows PC that HeyGM shows its own icon everywhere
# (docs/windows.md, "The first setup"): in the installer, in the installed
# program, in the Start menu and on the taskbar, and on the window of a run
# from source. A copy from source leaves the installed app's entry alone. It installs HeyGM, so it is for a throwaway PC, and keeps a
# picture of the whole screen in -Pictures.
param(
  [Parameter(Mandatory)][string]$Setup,
  [Parameter(Mandatory)][string]$Pictures
)
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot
$own = Join-Path $root 'packaging\build\icon.ico'
$electron = Join-Path $root 'node_modules\electron\dist\electron.exe'
New-Item -ItemType Directory -Force $Pictures | Out-Null

Add-Type -AssemblyName System.Drawing, System.Windows.Forms
Add-Type @'
using System;
using System.Runtime.InteropServices;
public static class Native {
  [DllImport("user32.dll", CharSet = CharSet.Unicode)]
  public static extern uint PrivateExtractIconsW(string file, int index, int cx, int cy, IntPtr[] icons, uint[] ids, uint count, uint flags);
  [DllImport("user32.dll")]
  public static extern IntPtr SendMessageW(IntPtr window, uint message, IntPtr w, IntPtr l);
}
'@

function Get-FileIcon([string]$file, [int]$size) {
  $icons = [IntPtr[]]::new(1)
  $ids = [uint32[]]::new(1)
  if ([Native]::PrivateExtractIconsW($file, 0, $size, $size, $icons, $ids, 1, 0) -ne 1 -or $icons[0] -eq [IntPtr]::Zero) { throw "$file holds no icon" }
  [Drawing.Icon]::FromHandle($icons[0]).ToBitmap()
}

# How far apart two icons are: 0 for the same picture, 255 for black on white.
function Measure-Icons([Drawing.Bitmap]$a, [Drawing.Bitmap]$b) {
  if ($a.Size -ne $b.Size) { return 255 }
  $sum = 0
  foreach ($x in 0..($a.Width - 1)) {
    foreach ($y in 0..($a.Height - 1)) {
      $p = $a.GetPixel($x, $y); $q = $b.GetPixel($x, $y)
      $sum += [Math]::Abs($p.R * $p.A - $q.R * $q.A) + [Math]::Abs($p.G * $p.A - $q.G * $q.A) + [Math]::Abs($p.B * $p.A - $q.B * $q.A)
    }
  }
  $sum / (765 * $a.Width * $a.Height)
}

$wrong = @()
function Assert-Own([string]$what, [Drawing.Bitmap]$icon) {
  $far = Measure-Icons $icon (Get-FileIcon $own $icon.Width)
  '{0}, {1} px: {2:n2} from HeyGM''s icon' -f $what, $icon.Width, $far
  if ($far -gt 3) { $script:wrong += "$what at $($icon.Width) px" }
}

function Save-Screen([string]$name) {
  $bounds = [Windows.Forms.Screen]::PrimaryScreen.Bounds
  $shot = [Drawing.Bitmap]::new($bounds.Width, $bounds.Height)
  [Drawing.Graphics]::FromImage($shot).CopyFromScreen($bounds.Location, [Drawing.Point]::Empty, $bounds.Size)
  $shot.Save((Join-Path $Pictures "$name.png"))
  $shot
}

# The taskbar is the screen's last 48 rows, and only HeyGM's console is this red.
function Assert-Taskbar([string]$what, [Drawing.Bitmap]$screen) {
  $red = 0
  foreach ($y in ($screen.Height - 48)..($screen.Height - 1)) {
    foreach ($x in 0..($screen.Width - 1)) {
      $p = $screen.GetPixel($x, $y)
      if ([Math]::Abs($p.R - 224) -lt 20 -and [Math]::Abs($p.G - 62) -lt 20 -and [Math]::Abs($p.B - 44) -lt 20) { $red++ }
    }
  }
  "The taskbar with ${what}: $red pixels of HeyGM's red"
  if ($red -lt 60) { $script:wrong += "The taskbar with $what" }
}

function Wait-Window([string]$program) {
  foreach ($i in 1..90) {
    $found = Get-Process | Where-Object { $_.MainWindowHandle -ne 0 -and $_.Path -eq $program } | Select-Object -First 1
    if ($found) { Start-Sleep 8; return $found }
    Start-Sleep 1
  }
  $null = Save-Screen 'icons-no-window'
  throw "$program opened no window"
}

function Stop-Program([string]$program) {
  Get-Process | Where-Object { $_.Path -eq $program } | Stop-Process -Force -ErrorAction SilentlyContinue
}

# The check can tell the two apart.
if ((Measure-Icons (Get-FileIcon $electron 32) (Get-FileIcon $own 32)) -le 3) { throw "Electron's icon reads as HeyGM's" }

foreach ($size in 16, 32, 48, 256) { Assert-Own 'The installer' (Get-FileIcon $Setup $size) }
Start-Process -FilePath $Setup -ArgumentList '/S' -Wait
$link = Get-ChildItem "$env:APPDATA\Microsoft\Windows\Start Menu\Programs" -Recurse -Filter HeyGM.lnk | Select-Object -First 1
if (-not $link) { throw 'The Start menu has no HeyGM' }
$entry = (New-Object -ComObject WScript.Shell).CreateShortcut($link.FullName)
$installed = $entry.TargetPath
$drawn = ($entry.IconLocation -split ',')[0]
if (-not $drawn) { $drawn = $installed }
foreach ($size in 16, 32, 48, 256) { Assert-Own 'The installed program' (Get-FileIcon $installed $size) }
Assert-Own 'The Start menu entry' (Get-FileIcon $drawn 32)

Start-Process $link.FullName
$null = Wait-Window $installed
Assert-Taskbar 'the installed program' (Save-Screen 'icons-installed')
Stop-Program $installed

# A PC where Electron already wrote its own Start menu entry for a run from source.
$plain = Join-Path ([IO.Path]::GetTempPath()) 'heygm-plain-electron'
New-Item -ItemType Directory -Force $plain | Out-Null
Set-Content (Join-Path $plain 'package.json') '{ "name": "plain", "main": "main.js" }'
Set-Content (Join-Path $plain 'main.js') @'
const { app, Notification } = require("electron");
app.setAppUserModelId("com.heygm.heygm.dev");
app.whenReady().then(() => {
  new Notification({ title: "plain", silent: true }).show();
  setTimeout(() => app.quit(), 4000);
});
'@
Start-Process $electron -ArgumentList "`"$plain`"" -Wait
$entries = "$env:APPDATA\Microsoft\Windows\Start Menu\Programs"
if (-not (Test-Path "$entries\Electron.lnk")) { throw 'Electron wrote no Start menu entry of its own' }

# A run from source: its program is Electron's, so the window carries the icon.
$data = Join-Path ([IO.Path]::GetTempPath()) 'heygm-icon-data'
Start-Process $electron -ArgumentList "`"$root`"", "--user-data-dir=$data" -WorkingDirectory $root
$source = Wait-Window $electron
Assert-Taskbar 'a run from source' (Save-Screen 'icons-from-source')
Get-ChildItem $entries -Filter *.lnk | ForEach-Object {
  $about = (New-Object -ComObject WScript.Shell).CreateShortcut($_.FullName)
  '{0}: {1} {2}, icon {3}' -f $_.Name, $about.TargetPath, $about.Arguments, $about.IconLocation
}
foreach ($kind in 1, 0) {
  $handle = [Native]::SendMessageW($source.MainWindowHandle, 0x7F, [IntPtr]$kind, [IntPtr]::Zero)
  if ($handle -eq [IntPtr]::Zero) { $wrong += 'The window of a run from source, which has no icon'; continue }
  Assert-Own 'The window of a run from source' ([Drawing.Icon]::FromHandle($handle).ToBitmap())
}
Stop-Program $electron
$kept = (New-Object -ComObject WScript.Shell).CreateShortcut($link.FullName).TargetPath
if ($kept -ne $installed) { $wrong += "The Start menu entry, which now opens $kept" }

if ($wrong) { throw "Not HeyGM's icon: $($wrong -join '; ')" }
