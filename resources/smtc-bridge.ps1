<#
  OSOKA media bridge.

  Reads Windows' media sessions (System Media Transport Controls) and prints one
  JSON object per line on stdout:
    {"type":"hello","ps":"5.1…"}
    {"type":"sessions","t":<epoch ms>,"current":"<app id>|null","sessions":[…]}
    {"type":"art","key":"<app|title|artist|album>","mime":"image/jpeg","data":"<base64>"}
    {"type":"error","message":"…"}

  Must run under Windows PowerShell 5.1: PowerShell 7 cannot load WinRT types.
#>
param(
  [int]$ParentPid = 0,
  [int]$IntervalMs = 250
)

$ErrorActionPreference = 'Stop'

# Write UTF-8 straight to the raw stdout stream so non-English titles survive,
# whatever the console code page is.
$script:Out = New-Object System.IO.StreamWriter([Console]::OpenStandardOutput(), (New-Object System.Text.UTF8Encoding($false)))
$script:Out.AutoFlush = $true

function Emit($obj) {
  $json = ConvertTo-Json -InputObject $obj -Compress -Depth 6
  try {
    $script:Out.WriteLine($json)
  } catch {
    exit 0 # The parent closed the pipe.
  }
}

try {
  Add-Type -AssemblyName System.Runtime.WindowsRuntime
  $null = [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager, Windows.Media.Control, ContentType = WindowsRuntime]
  $null = [Windows.Storage.Streams.DataReader, Windows.Storage.Streams, ContentType = WindowsRuntime]
  $null = [Windows.Storage.Streams.IRandomAccessStreamWithContentType, Windows.Storage.Streams, ContentType = WindowsRuntime]
} catch {
  Emit @{ type = 'error'; message = "WinRT is unavailable: $($_.Exception.Message)" }
  exit 3
}

$script:AsTask = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
    $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1'
  })[0]

function Await($operation, [Type]$resultType, [int]$timeoutMs = 3000) {
  $task = $script:AsTask.MakeGenericMethod($resultType).Invoke($null, @($operation))
  if (-not $task.Wait($timeoutMs)) { throw 'WinRT call timed out' }
  return $task.Result
}

function UnixMs($value) {
  try { return ([DateTimeOffset]$value).ToUnixTimeMilliseconds() } catch { return 0 }
}

function Read-Art($thumbnail) {
  if ($null -eq $thumbnail) { return $null }
  $stream = Await ($thumbnail.OpenReadAsync()) ([Windows.Storage.Streams.IRandomAccessStreamWithContentType])
  $method = [System.IO.WindowsRuntimeStreamExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsStream' -and $_.GetParameters().Count -eq 1 } | Select-Object -First 1
  $inputStream = $method.Invoke($null, @($stream))
  try {
    if ($inputStream.Length -le 0 -or $inputStream.Length -gt 8MB) { return $null }
    $buffer = [System.IO.MemoryStream]::new()
    try {
      $inputStream.CopyTo($buffer)
      return @{mime=[string]$stream.ContentType;bytes=$buffer.ToArray()}
    } finally { $buffer.Dispose() }
  } finally { $inputStream.Dispose() }
}
$script:Sha1 = New-Object System.Security.Cryptography.SHA1Managed
function HashOf([byte[]]$bytes) { return [BitConverter]::ToString($script:Sha1.ComputeHash($bytes)) }

$managerType = [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager]
$propsType = [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties]
try {
  $manager = Await ($managerType::RequestAsync()) $managerType 10000
} catch {
  Emit @{ type = 'error'; message = "Media session manager is unavailable: $($_.Exception.Message)" }
  exit 4
}

Emit @{ type = 'hello'; ps = "$($PSVersionTable.PSVersion)" }

# Album art per track key: read shortly after a track appears (players often publish
# the picture a moment after the title). Recheck delayed browser thumbnails.
$artState = @{}
$tick = 0
$lastJson = ''
$lastEmit = [DateTime]::MinValue
$lastError = [DateTime]::MinValue

$reader = [System.IO.StreamReader]::new([Console]::OpenStandardInput(),[Text.Encoding]::UTF8)
$pending = $reader.ReadLineAsync()
while ($true) {
    $command = $null
    if ($pending -and $pending.IsCompleted) {
      $line = $pending.Result
      $pending = $null
      if ($null -ne $line) {
        $pending = $reader.ReadLineAsync()
        try { $command = ConvertFrom-Json -InputObject $line } catch { }
      }
    }
    $slots = @{}
  $tick++
  try {
    if ($ParentPid -gt 0 -and ($tick % 8) -eq 0) {
      try { $null = [System.Diagnostics.Process]::GetProcessById($ParentPid) } catch { exit 0 }
    }

    $current = $null
    try {
      $currentSession = $manager.GetCurrentSession()
      if ($null -ne $currentSession) { $current = [string]$currentSession.SourceAppUserModelId }
    } catch { }

    $list = New-Object System.Collections.ArrayList
    foreach ($session in $manager.GetSessions()) {
      try {
        $props = Await ($session.TryGetMediaPropertiesAsync()) $propsType 2000
        $timeline = $session.GetTimelineProperties()
        $playback = $session.GetPlaybackInfo()
        $app = [string]$session.SourceAppUserModelId
        $title = [string]$props.Title
        $artist = [string]$props.Artist
        if ([string]::IsNullOrWhiteSpace($artist)) { $artist = [string]$props.AlbumArtist }
        $album = [string]$props.AlbumTitle
        $musicSite = ([string]$props.Subtitle -match '(^|\s[-|]\s)(YouTube Music|music\.youtube\.com)$')
        $status = [string]$playback.PlaybackStatus
        $rate = 1.0
        if ($null -ne $playback.PlaybackRate) { $rate = [double]$playback.PlaybackRate }

        $slot = [int]$slots[$app]
        $slots[$app] = $slot + 1
        $caps = $playback.Controls
        $controls = @(
          if ($caps.IsPlayEnabled) { 'play' }
          if ($caps.IsPauseEnabled) { 'pause' }
          if ($caps.IsPlayPauseToggleEnabled) { 'toggle' }
          if ($caps.IsNextEnabled) { 'next' }
          if ($caps.IsPreviousEnabled) { 'previous' }
          if ($caps.IsPlaybackPositionEnabled) { 'seek' }
        )
        if ($command -and $command.id -ceq "$app#$slot" -and $command.key -ceq "$app|$title|$artist|$album" -and $controls -contains $command.action) {
          try {
            $op = switch ($command.action) {
              play { $session.TryPlayAsync() }
              pause { $session.TryPauseAsync() }
              toggle { $session.TryTogglePlayPauseAsync() }
              previous { $session.TrySkipPreviousAsync() }
              next { $session.TrySkipNextAsync() }
              seek { $session.TryChangePlaybackPositionAsync([long]([Math]::Max(0.0,[Math]::Min([double]$command.ms,$timeline.EndTime.TotalMilliseconds))*10000)) }
            }
            if (-not (Await $op ([bool]))) { Emit @{type='error';message='Media control was declined.'} }
          } catch { Emit @{type='error';message='Media control failed.'} }
        }
        $null = $list.Add([ordered]@{
            controls = $controls
            slot = $slot
            youtubeMusic = $musicSite
            kind = [string]$props.PlaybackType
            app     = $app
            status  = $status
            title   = $title
            artist  = $artist
            album   = $album
            pos     = [math]::Round($timeline.Position.TotalSeconds, 3)
            start   = [math]::Round($timeline.StartTime.TotalSeconds, 3)
            end     = [math]::Round($timeline.EndTime.TotalSeconds, 3)
            updated = (UnixMs $timeline.LastUpdatedTime)
            rate    = $rate
          })

        $key = "$app|$title|$artist|$album"
        $state = $artState[$key]
        if ($null -eq $state -or ($tick - $state.seen) -gt 1) {
          $state = @{ first = $tick; seen = $tick; hash = ''; done = $false }
          $artState[$key] = $state
        }
        $state.seen = $tick
        $age = $tick - $state.first
        $retry = (-not $state.done) -and (($age -lt 40 -and ($age % 4) -eq 2) -or ($age -gt 40 -and ($age % 120) -eq 0))
        if ($retry -or $age -eq 10 -or $age -eq 30 -or $age -eq 64) {
          try {
            $art = Read-Art $props.Thumbnail
            if ($null -ne $art) {
              $hash = HashOf $art.bytes
              if ($hash -ne $state.hash) {
                $state.hash = $hash
                Emit ([ordered]@{ type = 'art'; key = $key; mime = $art.mime; data = [Convert]::ToBase64String($art.bytes) })
              }
              $state.done = $true
            }
          } catch { Emit @{ type="error";message=("Artwork read failed at line "+$_.InvocationInfo.ScriptLineNumber+" "+$_.Exception.GetType().Name) } }
        }
      } catch {
        # A session can disappear while it is being read; skip it this round.
      }
    }

    if (($tick % 400) -eq 0) {
      foreach ($k in @($artState.Keys)) { if ($tick - $artState[$k].seen -gt 400) { $artState.Remove($k) } }
    }

    $snapshot = [ordered]@{ type = 'sessions'; current = $current; sessions = @($list.ToArray()) }
    $json = ConvertTo-Json -InputObject $snapshot -Compress -Depth 6
    $now = [DateTime]::UtcNow
    if ($json -ne $lastJson -or ($now - $lastEmit).TotalMilliseconds -ge 2000) {
      $lastJson = $json
      $lastEmit = $now
      $snapshot['t'] = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
      Emit $snapshot
    }
  } catch {
    if (([DateTime]::UtcNow - $lastError).TotalSeconds -ge 5) {
      $lastError = [DateTime]::UtcNow
      Emit @{ type = 'error'; message = [string]$_.Exception.Message }
    }
  }
  # A command wakes the bridge immediately. Sample again after it takes effect
  # because the snapshot above was taken before TryPauseAsync / TryPlayAsync.
  $delay = $IntervalMs
  if ($command) { $delay = 35 }
  elseif ($list.status -contains 'Playing') { $delay = [Math]::Min($IntervalMs, 125) }
  if ($pending) { $null = $pending.Wait([int]$delay) }
  else { Start-Sleep -Milliseconds $delay }
}
