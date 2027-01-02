# A window for the tests of game pictures on Windows, in no engine HeyGM knows.
Add-Type -AssemblyName System.Windows.Forms, System.Drawing
$form = New-Object System.Windows.Forms.Form
$form.ClientSize = New-Object System.Drawing.Size(480, 270)
$form.BackColor = [System.Drawing.Color]::FromArgb(230, 60, 20)
$right = New-Object System.Windows.Forms.Panel
$right.SetBounds(240, 0, 240, 270)
$right.BackColor = [System.Drawing.Color]::FromArgb(20, 30, 90)
$form.Controls.Add($right)
[void]$form.ShowDialog()
