#!/usr/bin/env pwsh
<#
.SYNOPSIS
  Start the Orkeon Code REPL on a project (Windows / PowerShell twin of ./orkeon-code).

.EXAMPLE
  .\orkeon-code.ps1                              # the current directory is the project
  .\orkeon-code.ps1 -Workspace C:\src\app
  .\orkeon-code.ps1 -Mode docker -Settings .\config\appsettings.local.json
  .\orkeon-code.ps1 -Trust                       # this run only, without asking (nothing stored)
  .\orkeon-code.ps1 -Continue                    # the last session of this project (--continue, -c)
  .\orkeon-code.ps1 --resume                     # list the saved sessions of this project and pick one
  .\orkeon-code.ps1 --resume <n | id | words>    # that one: its number, the start of its id, or words of what was asked
  .\orkeon-code.ps1 trust list | add <path> | remove <path> | check <path> [--trust]
  .\orkeon-code.ps1 setup                        # write %USERPROFILE%\.orkeon-code\appsettings.json (never the key)

.NOTES
  Modes: tool (orkeon-repl on PATH, from the full Orkeon release .zip (the .msi has no orkeon-repl, the
  dotnet tool installs orkeon alone) or the Debian package, or $env:ORKEON_REPL) and docker
  (ghcr.io/orkeon/orkeon:latest, the last release, not the pin). The source mode is only in the
  bash launcher. Folder trust, per-project state, sessions, settings, API key, model and $env:ORKEON_CODE_AUDIO_DIR (speech-to-text,
  tool mode): see the header of ./orkeon-code.
  --resume takes every argument up to the next option or -- (--resume fix parser; "--resume=-x flag" for a word that
  opens with a dash; quote the '--', which PowerShell keeps for itself otherwise): a number of the list, the start of an
  id (alone from 8 characters), or words, all of them in the title or the requests typed, case and accents aside. Its
  words are never a subcommand (--resume setup). Started through -File (a .cmd wrapper), PowerShell does not say where
  --resume stood: a word placed before it is searched too. One session is resumed; several are listed, and you pick one
  (without a terminal: exit 2). Inside the REPL, /resume opens a panel of the sessions and loads the one picked in place.
  The 50 newest sessions are kept ($env:ORKEON_CODE_SESSIONS_KEEP), with at most 5 copies of one. Of two copies the
  older goes only when both can be read and the newer holds all its messages; otherwise both stay, the older one marked
  "(earlier copy)". A file that cannot be read whole is kept, listed as "(unreadable)" and never resumed.
#>
# No positional binding: a bare word (trust, setup, a REPL argument) lands in $Extra, never in -Mode.
[CmdletBinding(PositionalBinding = $false)]
param(
  [ValidateSet('', 'docker', 'tool')] [string] $Mode = $env:ORKEON_CODE_MODE,
  [string] $Workspace = (Get-Location).Path,
  [string] $Settings = $env:ORKEON_CODE_SETTINGS,
  [switch] $Version,
  [switch] $Trust,
  [switch] $Continue,
  [switch] $Resume,
  [Parameter(ValueFromRemainingArguments = $true)] [string[]] $Extra = @()
)
$ErrorActionPreference = 'Stop'

# A subcommand of ./orkeon-code (trust, setup) is the first argument, and takes the rest as its own. Not with
# -Resume, whose words open the remaining arguments.
# `run` (one crew, headless) and `runtime` (the downloaded runtime) are the bash launcher's alone for now.
if (-not $Resume -and $Extra.Count -gt 0 -and $Extra[0] -cin @('run', 'runtime')) {
  [Console]::Error.WriteLine("orkeon-code: '$($Extra[0])' is not available in orkeon-code.ps1 yet: run the bash launcher (./orkeon-code $($Extra[0]) ...) from Git Bash or WSL (docs/headless.md, docs/getting-started.md).")
  exit 1
}
$Sub = $null
$SubArgs = @()
if (-not $Resume -and $Extra.Count -gt 0 -and $Extra[0] -cin @('trust', 'setup')) {
  $Sub = $Extra[0]
  $SubArgs = @($Extra | Select-Object -Skip 1)
  $Extra = @()
}

$resumeChoice = ''
# PowerShell reads --resume as -Resume when it runs the script by -File (a .cmd wrapper): the words after it then open
# the remaining arguments, up to the next option.
if ($Resume) {
  $words = @()
  while ($words.Count -lt $Extra.Count -and $Extra[$words.Count] -and -not $Extra[$words.Count].StartsWith('-')) { $words += $Extra[$words.Count] }
  $resumeChoice = $words -join ' '
  $Extra = @($Extra | Select-Object -Skip $words.Count)
}
$Help = $false
# The long options of ./orkeon-code, as a .cmd wrapper passes them (%*): --settings x, --settings=x, --workspace,
# --mode, --version and --trust bind the parameters above; a -- left in the arguments is dropped, and what follows
# it goes to the REPL as is.
$rest = @()
for ($i = 0; $i -lt $Extra.Count; $i++) {
  $a = $Extra[$i]
  if ($a -eq '--') {
    if ($i + 1 -lt $Extra.Count) { $rest += $Extra[($i + 1)..($Extra.Count - 1)] }
    break
  }
  $name = $a; $value = $null
  if ($a -match '^(--(?:settings|workspace|mode))=(.*)$') { $name = $Matches[1]; $value = $Matches[2] }
  if ($name -eq '--version') { $Version = [switch] $true }
  elseif ($name -cin @('-h', '--help')) { $Help = $true }
  elseif ($name -eq '--demo') { throw '--demo is only in the bash launcher (./orkeon-code --demo): it builds its fixture with scripts/setup-fixture.sh.' }
  elseif ($name -eq '--trust') { $Trust = [switch] $true }
  elseif ($name -cin @('--continue', '-c')) { $Continue = [switch] $true }
  elseif ($name -match '^--resume(=(.*))?$') {
    $Resume = [switch] $true
    if ($Matches[1]) { $resumeChoice = $Matches[2] }
    else {
      # A number, the start of an id or words: every argument up to the next option or --.
      $words = @()
      while ($i + 1 -lt $Extra.Count -and $Extra[$i + 1] -and -not $Extra[$i + 1].StartsWith('-')) { $i++; $words += $Extra[$i] }
      $resumeChoice = $words -join ' '
    }
  }
  elseif ($name -in @('--settings', '--workspace', '--mode')) {
    if ($null -eq $value) {
      if ($i + 1 -ge $Extra.Count) { throw "$name needs a value." }
      $i++; $value = $Extra[$i]
    }
    if ($name -eq '--settings') { $Settings = $value }
    elseif ($name -eq '--workspace') { $Workspace = $value }
    elseif ($value -notin @('docker', 'tool')) {
      # Checked before the assignment: -Mode's ValidateSet would refuse it with its own message.
      throw "Unknown mode '$value' (--mode): docker or tool. The source mode is only in the bash launcher."
    }
    else { $Mode = $value }
  } else { $rest += $a }
}
$Extra = $rest
# -h / --help: this file's help, as ./orkeon-code prints its header.
if ($Help) { Get-Help $PSCommandPath -Detailed; exit 0 }
# ValidateSet does not check its default ($env:ORKEON_CODE_MODE): an unknown mode is refused
# here rather than run as another one (./orkeon-code's source mode is not in this launcher).
if (-not $Sub -and $Mode -and $Mode -notin @('docker', 'tool')) {
  throw "Unknown mode '$Mode' (-Mode, --mode or `$env:ORKEON_CODE_MODE): docker or tool. The source mode is only in the bash launcher."
}

# ── Folder trust (as ./orkeon-code: the same store, the same layout, the same answers) ──
# Windows compares paths without case; elsewhere as they are.
$onWindows = [Environment]::OSVersion.Platform -eq 'Win32NT'

function Get-TrustFile { Join-Path $CodeHome 'trusted-folders.json' }

# The stored folders, as { Path; TrustedAt }; throws, naming the file, on a store it cannot read. The layout is
# the one Write-TrustStore gives, checked line by line as ./orkeon-code's awk does (no ConvertFrom-Json: pwsh 7 would
# turn the dates into DateTime, and would take a layout the bash launcher refuses).
function Get-TrustEntries {
  $file = Get-TrustFile
  if (-not (Test-Path -LiteralPath $file) -or (Get-Item -LiteralPath $file).Length -eq 0) { return }
  $bad = "$file is not a trust store this launcher wrote: nothing is trusted, and the file is kept as it is. " +
         'Fix it, or move it away and trust your folders again (orkeon-code trust add <path>).'
  $str = '"((?:[^"\\\x00-\x1f]|\\["\\/])*)"'
  $entry = '^[ \t]*\{[ \t]*"path"[ \t]*:[ \t]*' + $str + '[ \t]*,[ \t]*"trustedAt"[ \t]*:[ \t]*' + $str + '[ \t]*\}[ \t]*(,?)[ \t]*$'
  $unescape = { param($v) [regex]::Replace($v, '\\(["\\/])', '$1') }
  $lines = @([System.IO.File]::ReadAllLines($file) | ForEach-Object { $_ -replace "`r$", '' } | Where-Object { $_ -notmatch '^[ \t]*$' })
  $out = @()
  $step = 0; $comma = $false
  foreach ($line in $lines) {
    switch ($step) {
      0 { if ($line -cnotmatch '^[ \t]*\{[ \t]*$') { throw $bad }; $step = 1 }
      1 { if ($line -cnotmatch '^[ \t]*"version"[ \t]*:[ \t]*1[ \t]*,[ \t]*$') { throw $bad }; $step = 2 }
      2 {
        if ($line -cmatch '^[ \t]*"folders"[ \t]*:[ \t]*\[[ \t]*\][ \t]*$') { $step = 4 }
        elseif ($line -cmatch '^[ \t]*"folders"[ \t]*:[ \t]*\[[ \t]*$') { $step = 3 }
        else { throw $bad }
      }
      3 {
        if ($line -cmatch '^[ \t]*\][ \t]*$') { if ($out.Count -gt 0 -and $comma) { throw $bad }; $step = 4 }
        else {
          if ($out.Count -gt 0 -and -not $comma) { throw $bad }
          $m = [regex]::Match($line, $entry)
          if (-not $m.Success -or -not $m.Groups[1].Value) { throw $bad }
          $out += [pscustomobject]@{ Path = (& $unescape $m.Groups[1].Value); TrustedAt = (& $unescape $m.Groups[2].Value) }
          $comma = $m.Groups[3].Value -eq ','
        }
      }
      4 { if ($line -cnotmatch '^[ \t]*\}[ \t]*$') { throw $bad }; $step = 5 }
      default { throw $bad }
    }
  }
  if ($step -ne 5) { throw $bad }
  $out
}

# Readable and writable by the user alone where modes exist: SetUnixFileMode from .NET 7 (PowerShell 7.3), else chmod.
function Set-OwnerOnly([string] $path, [string] $mode) {
  if ($onWindows) { return }
  try { [System.IO.File]::SetUnixFileMode($path, $(if ($mode -eq '700') { 'UserRead, UserWrite, UserExecute' } else { 'UserRead, UserWrite' })) }
  catch { & chmod $mode -- $path 2>$null }
}

# Writes the store in ./orkeon-code's layout, one folder per line: a temporary file, then a rename.
function Write-TrustStore($entries) {
  $file = Get-TrustFile
  if (-not (Test-Path -LiteralPath $CodeHome)) { New-Item -ItemType Directory -Force -Path $CodeHome | Out-Null; Set-OwnerOnly $CodeHome '700' }
  $escape = { param($s) ($s -replace '\\', '\\') -replace '"', '\"' }
  $lines = @($entries | ForEach-Object { '    { "path": "' + (& $escape $_.Path) + '", "trustedAt": "' + (& $escape $_.TrustedAt) + '" }' })
  $folders = if ($lines.Count -eq 0) { "  `"folders`": []`n" } else { "  `"folders`": [`n" + ($lines -join ",`n") + "`n  ]`n" }
  $tmp = "$file.tmp.$PID"
  [System.IO.File]::WriteAllText($tmp, "{`n  `"version`": 1,`n$folders}`n")
  Set-OwnerOnly $tmp '600'
  Move-Item -LiteralPath $tmp -Destination $file -Force
}

# The folder, full and with every link on its path resolved (bash's `pwd -P`), or $null when it is not a folder
# or a link on its path cannot be resolved.
function Get-CanonicalDir([string] $path) {
  $item = Get-Item -LiteralPath $path -Force -ErrorAction SilentlyContinue
  if (-not $item -or -not $item.PSIsContainer) { return $null }
  $full = $item.FullName
  if (-not $onWindows) {
    $real = & sh -c 'cd -- "$1" && pwd -P' sh $full 2>$null
    if ($LASTEXITCODE -ne 0 -or -not $real) { return $null }
    return "$real"
  }
  # Windows: each component in turn; a link (symbolic link, junction) replaces the path up to it by its target.
  for ($n = 0; $n -lt 40; $n++) {
    $full = [System.IO.Path]::GetFullPath($full)
    $root = [System.IO.Path]::GetPathRoot($full)
    $parts = @($full.Substring($root.Length).Split([char[]] @('\', '/'), [StringSplitOptions]::RemoveEmptyEntries))
    $cur = $root
    $changed = $false
    for ($i = 0; $i -lt $parts.Count; $i++) {
      $cur = Join-Path $cur $parts[$i]
      $link = Get-Item -LiteralPath $cur -Force -ErrorAction SilentlyContinue
      if ($link -and $link.LinkType) {
        $target = "$(@($link.Target)[0])" -replace '^\\\\\?\\', ''
        if (-not $target) { return $null }
        if (-not [System.IO.Path]::IsPathRooted($target)) { $target = Join-Path (Split-Path $cur -Parent) $target }
        $full = if ($i + 1 -lt $parts.Count) { Join-Path $target ($parts[($i + 1)..($parts.Count - 1)] -join '\') } else { $target }
        $changed = $true
        break
      }
    }
    if (-not $changed) {
      if ($full.Length -gt $root.Length) { $full = $full.TrimEnd('\', '/') }
      return $full
    }
  }
  $null
}

# The stored folder that covers <folder> (itself or an ancestor), or $null.
function Get-TrustedBy([string] $folder) {
  $cmp = if ($onWindows) { [StringComparison]::OrdinalIgnoreCase } else { [StringComparison]::Ordinal }
  $sep = [string] [System.IO.Path]::DirectorySeparatorChar
  foreach ($e in @(Get-TrustEntries)) {
    if ([string]::Equals($e.Path, $folder, $cmp)) { return $e.Path }
    $prefix = if ($e.Path.EndsWith($sep)) { $e.Path } else { $e.Path + $sep }  # a root (/, C:\) ends with one already
    if ($folder.StartsWith($prefix, $cmp)) { return $e.Path }
  }
  $null
}

function Add-TrustedFolder([string] $folder) {
  if ($folder -match '[\x00-\x1f]') { throw "A folder whose path holds a control character cannot be trusted: $folder" }
  $entries = @(Get-TrustEntries)
  Write-TrustStore ($entries + [pscustomobject]@{ Path = $folder; TrustedAt = [DateTime]::UtcNow.ToString('yyyy-MM-ddTHH:mm:ssZ') })
}

# Returns when <folder> may start: trusted, -Trust or CI, or trusted now in a terminal; exits otherwise
# (<declined> on a decline, 3 without a terminal). Nothing of the folder is read here.
function Confirm-Trusted([string] $folder, [bool] $given, [int] $declined) {
  if ($given -or ($env:ORKEON_CODE_TRUST -eq '1' -and $env:CI -ceq 'true')) { return }
  if (Get-TrustedBy $folder) { return }
  if ([Console]::IsInputRedirected) {
    [Console]::Error.WriteLine("orkeon-code: $folder is not a trusted folder, and there is no terminal to ask in. Trust it once with " +
                               "'orkeon-code trust add $folder', or pass --trust for this run only.")
    exit 3
  }
  [Console]::Error.WriteLine('orkeon-code: do you trust the files in this folder?')
  [Console]::Error.WriteLine("  $folder")
  [Console]::Error.WriteLine('  The agent reads its AGENTS.md, .orkeon/config.json and .orkeon/repo.yaml, may run the commands')
  [Console]::Error.WriteLine("  .orkeon/repo.yaml names, and git runs the folder's hooks through the shell.")
  if ([System.IO.Path]::GetPathRoot($folder) -eq $folder -or $folder -eq (Get-CanonicalDir $HOME)) {
    [Console]::Error.WriteLine('  This trusts every folder below it.')
  }
  [Console]::Error.Write('[y] trust  [n] quit: ')
  $answer = [Console]::In.ReadLine()
  if ("$answer".Trim().ToLowerInvariant() -in @('y', 'yes')) {
    Add-TrustedFolder $folder
    [Console]::Error.WriteLine("orkeon-code: trusted $folder (orkeon-code trust remove $folder takes it back).")
  } else {
    [Console]::Error.WriteLine('orkeon-code: not trusted, nothing started.')
    exit $declined
  }
}

# ── Per-project state and sessions (as ./orkeon-code) ──
# The runtime's folder name for a project (ProjectKey.Slug, Orkeon.Infrastructure/Session/ProjectKey.cs): the last
# segment, each UTF-16 unit an ASCII letter or digit lowercased, else '-', then '-' and the first 12 hex of the
# SHA-256 of the whole path, in UTF-8.
function Get-ProjectSlug([string] $path) {
  $name = ($path.TrimEnd('/', '\') -split '[/\\]')[-1]
  $out = -join @(foreach ($c in $name.ToCharArray()) {
    $n = [int] $c
    if (($n -ge 48 -and $n -le 57) -or ($n -ge 65 -and $n -le 90) -or ($n -ge 97 -and $n -le 122)) { [char]::ToLowerInvariant($c) } else { '-' }
  })
  $sha = [System.Security.Cryptography.SHA256]::Create()
  try { $bytes = $sha.ComputeHash([System.Text.Encoding]::UTF8.GetBytes($path)) } finally { $sha.Dispose() }
  "$out-" + (-join @($bytes | ForEach-Object { $_.ToString('x2') })).Substring(0, 12)
}

# A string field of a JSON file as stored (its escapes unread), or $null.
function Get-JsonField([string] $file, [string] $field) {
  $text = Get-Content -LiteralPath $file -Raw -Encoding UTF8 -ErrorAction SilentlyContinue
  if ($text -match ('"' + $field + '"\s*:\s*"((?:[^"\\]|\\.)*)"')) { $Matches[1] } else { $null }
}

# How the requests the program sends as the user's open (src/shared/domain/markers.ts, compared by a test).
$ProgramOpenings = @(
  '[turn-context]',
  '[compacted]',
  '[tools]',
  'The user approved the plan of your last answer.',
  'Summarise this session for the user from the conversation so far',
  'Check that the project works by running it: follow '
)

# How the summary of compacted turns opens, and the label of what was asked in it (the same file, the same test).
$SummaryHeader = '[compacted] Summary of the earlier turns, written when they were compacted: a record of the work, not a new request.'
$SummaryLabel = 'The request:'

# A session file as { Id; Title; Messages (Role, Content); Readable }. Not ConvertFrom-Json: it refuses a file whose
# State holds two keys that differ by case, or an empty one, which the runtime writes (paths), and it turns a text that
# reads as a date into one. Readable is $false when the file does not end where its JSON does, or when a message has no
# text: what it holds is then unknown.
function Read-SavedSession([string] $file) {
  $session = [pscustomobject]@{ Id = ''; Title = ''; Messages = (New-Object System.Collections.Generic.List[object]); Readable = $false }
  $text = "$(Get-Content -LiteralPath $file -Raw -Encoding UTF8 -ErrorAction SilentlyContinue)"
  $key = @('') * 4
  $depth = 0; $message = $null; $list = $false; $sound = $true
  # A string, with the colon that makes it a key; a bracket; a quote that opens no whole string.
  foreach ($token in [regex]::Matches($text, '"([^"\\]*(?:\\.[^"\\]*)*)"(\s*:)?|[{}\[\]"]', [System.Text.RegularExpressions.RegexOptions]::Singleline)) {
    $first = $token.Value
    if ($token.Groups[1].Success) {
      if ($depth -lt 1 -or $depth -gt 3 -or ($depth -gt 1 -and $key[1] -ne 'messages')) { continue }
      if ($token.Groups[2].Success) {
        $key[$depth] = $token.Groups[1].Value
        if ($depth -eq 3 -and $key[3] -eq 'content' -and -not [regex]::Match($text.Substring($token.Index + $token.Length, [Math]::Min(64, $text.Length - $token.Index - $token.Length)), '^\s*("|null)').Success) { $sound = $false }
        continue
      }
      try { $value = [regex]::Unescape($token.Groups[1].Value) } catch { $sound = $false; continue }
      if ($depth -eq 1) { if ($key[1] -eq 'sessionid') { $session.Id = $value } elseif ($key[1] -eq 'title') { $session.Title = $value } }
      elseif ($depth -eq 2) { $sound = $false }
      elseif ($message -and $key[3] -eq 'role') { $message.Role = $value }
      elseif ($message -and $key[3] -eq 'content') { $message.Content = $value }
    } elseif ($first -eq '{' -or $first -eq '[') {
      $depth++
      if ($depth -le 3) { $key[$depth] = '' }
      if ($key[1] -eq 'messages') {
        if ($first -eq '[' -and $depth -eq 2) { $list = $true }
        if ($first -eq '{' -and $depth -eq 3) { $message = [pscustomobject]@{ Role = ''; Content = '' }; $session.Messages.Add($message) }
      }
    } elseif ($first -eq '"') { $sound = $false }
    else { $depth-- }
  }
  $session.Readable = $list -and $sound -and $depth -eq 0
  $session
}

# Whether the person typed $message: one of the user that no opening of the program begins.
function Test-TypedRequest($message) {
  if ($message.Role -ne 'user' -or -not $message.Content.Trim()) { return $false }
  foreach ($opening in $ProgramOpenings) { if ($message.Content.StartsWith($opening, [StringComparison]::Ordinal)) { return $false } }
  $true
}

# $text on one line for the terminal: control and direction characters as spaces, one space at most in a row, cut to
# $max characters, at a word when one ends far enough.
function Get-ShownText([string] $text, [int] $max) {
  $line = ($text -replace '[\p{Cc}\u200E\u200F\u2028-\u202E\u2066-\u2069 ]+', ' ').Trim(' ')
  # Characters, a surrogate pair as one.
  $chars = @([regex]::Matches($line, '(?s)[\uD800-\uDBFF][\uDC00-\uDFFF]|.') | ForEach-Object { $_.Value })
  if ($chars.Count -le $max) { return $line }
  $fit = -join $chars[0..($max - 4)]
  $end = if ($chars[$max - 3] -eq ' ') { $fit.Length } else { $fit.LastIndexOf(' ') }
  if ($end -gt $max / 3) { $fit = $fit.Substring(0, $end) }
  $fit.TrimEnd(' ') + '...'
}

# What was asked, from the summary $text of compacted turns: its first line, its markup and its label aside.
function Get-SummaryRequest([string] $text) {
  foreach ($line in ($text.Substring($SummaryHeader.Length) -split "`n")) {
    $line = Get-ShownText (($line -replace '^\s*(?:#+\s+)?(?:\*\*)?(?:[0-9]+[.)]\s+|[-*]\s+)?', '') -replace '\*\*', '') 800
    if ($line.StartsWith($SummaryLabel, [StringComparison]::Ordinal)) { $line = $line.Substring($SummaryLabel.Length).Trim() }
    if ($line -and "${line}:" -cne $SummaryLabel) { return $line }
  }
  ''
}

# The title of a session, else the first request typed in it, or what the summary before it says was asked.
function Get-SessionLabel($session) {
  if (-not $session.Readable) { return '(unreadable)' }
  $label = Get-ShownText $session.Title 60
  if ($label) { return $label }
  foreach ($message in $session.Messages) {
    if (Test-TypedRequest $message) {
      $label = Get-ShownText $message.Content 60
      if ($label) { return $label }
    } elseif ($message.Content.StartsWith($SummaryHeader, [StringComparison]::Ordinal)) {
      $label = Get-ShownText (Get-SummaryRequest $message.Content) 60
      if ($label) { return $label }
    }
  }
  '(untitled)'
}

# $text in lower case, its accents aside.
function Get-FoldedText([string] $text) {
  $lower = $text.ToLowerInvariant()
  # A lone surrogate has no normal form.
  try { $lower.Normalize([System.Text.NormalizationForm]::FormD) -replace '\p{Mn}', '' } catch { $lower }
}

# Whether the title and the requests typed of $session hold every word, case and accents aside.
function Test-SessionWords($session, [string[]] $words) {
  if (-not $session.Readable) { return $false }
  $texts = @(@($session.Title) + @($session.Messages | Where-Object { Test-TypedRequest $_ } | ForEach-Object { $_.Content }) | ForEach-Object { Get-FoldedText $_ })
  foreach ($word in $words) {
    $folded = Get-FoldedText $word
    if (-not @($texts | Where-Object { $_.IndexOf($folded, [StringComparison]::Ordinal) -ge 0 }).Count) { return $false }
  }
  $true
}

# The time a file was last written, in UTC; now when it cannot be read (.NET then gives the year 1601).
function Get-SavedTime([string] $file) {
  $time = try { [System.IO.File]::GetLastWriteTimeUtc($file) } catch { [DateTime]::UtcNow }
  if ($time.Year -lt 1970) { [DateTime]::UtcNow } else { $time }
}

# Whether both files can be read whole and $newer begins with every message of $older.
function Test-SessionCovers([string] $newer, [string] $older) {
  $long = Read-SavedSession $newer
  $short = Read-SavedSession $older
  if (-not $long.Readable -or -not $short.Readable) { return $false }
  $all = $long.Messages
  $held = $short.Messages
  if ($all.Count -lt $held.Count) { return $false }
  for ($i = 0; $i -lt $held.Count; $i++) {
    if ($all[$i].Role -cne $held[$i].Role -or -not [string]::Equals($all[$i].Content, $held[$i].Content, [StringComparison]::Ordinal)) { return $false }
  }
  $true
}

# Two copies of the session $rawId (as stored, never the file name): the older goes when the newer begins with every
# message it holds, the case of a session loaded from the history and continued. Any other pair stays whole, and so
# does one with a file that cannot be read: a copy
# shorter than an older one may be a compaction or a rewind as well as a return to an old copy, which neither the
# count nor the time tells apart, and the turns the newer lacks exist nowhere else. $false when $file, about to be
# archived, is the one that went. Nothing for an empty id.
function Remove-HistoryDuplicates([string] $history, [string] $rawId, [string] $file) {
  if (-not $rawId) { return $true }
  $time = Get-SavedTime $file
  foreach ($other in @(Get-ChildItem -LiteralPath $history -File -Filter '*.json' -ErrorAction SilentlyContinue)) {
    if ("$(Get-JsonField $other.FullName 'SessionId')" -cne $rawId) { continue }
    if ((Get-SavedTime $other.FullName) -gt $time) {
      if (Test-SessionCovers $other.FullName $file) { Remove-Item -LiteralPath $file -Force; return $false }
    } elseif (Test-SessionCovers $file $other.FullName) { Remove-Item -LiteralPath $other.FullName -Force }
  }
  $true
}

# Moves every session file the runtime saved into history/, under <UTC time it was saved>-<session id>.json: the last.json of
# sessions/ and the archives /resume left beside it (<stamp>-archived.json, moved first so last.json is the newest),
# unless $sideOnly, and always those of side/<pid>/ (a start beside an open one, now ended). A session without a
# message (a start and a quit) is dropped, so it never pushes a real one out of the history; a session that goes on
# under the id of one already in the history replaces it there when it holds all of it (Remove-HistoryDuplicates).
function Move-SessionsToHistory([string] $sessions, [string] $history, [string] $side, [bool] $sideOnly) {
  $folders = @()
  if (-not $sideOnly) { $folders += @(Get-ChildItem -LiteralPath $sessions -Directory -ErrorAction SilentlyContinue) }
  foreach ($pidDir in @(Get-ChildItem -LiteralPath $side -Directory -ErrorAction SilentlyContinue)) {
    $folders += @(Get-ChildItem -LiteralPath $pidDir.FullName -Directory -ErrorAction SilentlyContinue)
  }
  $files = @($folders | ForEach-Object { Get-ChildItem -LiteralPath $_.FullName -File -Filter '*.json' -ErrorAction SilentlyContinue })
  $ordered = @($files | Where-Object { $_.Name -ne 'last.json' }) + @($files | Where-Object { $_.Name -eq 'last.json' })
  foreach ($file in $ordered) {
    $last = $file.FullName
    $session = Read-SavedSession $last
    if ($session.Readable -and $session.Messages.Count -eq 0) {
      Remove-Item -LiteralPath $last -Force; continue
    }
    $rawId = "$(Get-JsonField $last 'SessionId')"
    $id = $rawId -replace '[^A-Za-z0-9._-]', '_'
    if (-not $id) { $id = 'session' }
    if (-not (Remove-HistoryDuplicates $history $rawId $last)) { continue }
    $stamp = (Get-SavedTime $last).ToString("yyyyMMdd'T'HHmmss'Z'", [System.Globalization.CultureInfo]::InvariantCulture)
    $target = Join-Path $history "$stamp-$id.json"; $n = 2
    while (Test-Path -LiteralPath $target) { $target = Join-Path $history "$stamp-$id-$n.json"; $n++ }
    Move-Item -LiteralPath $last -Destination $target -Force
  }
  Get-ChildItem -LiteralPath $side -Directory -ErrorAction SilentlyContinue | Remove-Item -Recurse -Force
}

# The history, newest first, by the bytes of the names as ./orkeon-code sorts them: without the .json, the suffix of a
# same second (-2) sorts as newer.
function Get-HistoryFiles([string] $history) {
  $names = New-Object System.Collections.Generic.List[string]
  foreach ($file in @(Get-ChildItem -LiteralPath $history -File -Filter '*.json' -ErrorAction SilentlyContinue)) { $names.Add($file.BaseName) }
  $names.Sort([StringComparer]::Ordinal)
  $names.Reverse()
  @($names | ForEach-Object { Get-Item -LiteralPath (Join-Path $history "$_.json") -ErrorAction SilentlyContinue })
}

# Keeps the $keep newest sessions of the history, with the 5 newest copies of each.
function Remove-OldSessions([string] $history, [int] $keep) {
  $copies = New-Object 'System.Collections.Generic.Dictionary[string,int]' ([StringComparer]::Ordinal)
  $dropped = New-Object 'System.Collections.Generic.HashSet[string]' ([StringComparer]::Ordinal)
  $files = @(Get-HistoryFiles $history)
  # No more files than sessions to keep nor than copies of one: nothing to read.
  if ($files.Count -le $keep -and $files.Count -le 5) { return }
  foreach ($file in $files) {
    $id = "$(Get-JsonField $file.FullName 'SessionId')"
    if (-not $id) { $id = $file.BaseName.Substring([Math]::Min(17, $file.BaseName.Length)) }
    $id = $id -replace '[^A-Za-z0-9._-]', '_'
    if (-not $copies.ContainsKey($id)) { if ($copies.Count -ge $keep) { [void] $dropped.Add($id) }; $copies[$id] = 0 }
    $copies[$id]++
    if ($copies[$id] -gt 5 -or $dropped.Contains($id)) { Remove-Item -LiteralPath $file.FullName -Force }
  }
}

# ── Settings: setup (as ./orkeon-code setup; the key is never asked) ──
# One line asked on the terminal: the answer, trimmed, or <default> when empty; $null at the end of input.
function Read-Answer([string] $question, [string] $default) {
  [Console]::Error.Write($question)
  $answer = [Console]::In.ReadLine()
  if ($null -eq $answer) { return $null }
  $answer = $answer.Trim()
  if ($answer) { $answer } else { $default }
}

# Writes <target> from one of the examples, with the model and the name of the key's variable; $false when the
# user stops or keeps the existing file.
function Invoke-Setup([string] $target) {
  if ([Console]::IsInputRedirected) { throw "setup asks its questions in a terminal: run 'orkeon-code setup' in one." }
  if (Test-Path -LiteralPath $target) {
    $answer = Read-Answer "orkeon-code: $target exists. Replace it? [y/N] " 'n'
    if ("$answer".ToLowerInvariant() -notin @('y', 'yes')) { [Console]::Error.WriteLine("orkeon-code: $target kept."); return $false }
  }
  [Console]::Error.WriteLine("orkeon-code setup: the settings go to $target. The API key never does: only the name of the")
  [Console]::Error.WriteLine('environment variable that holds it.')
  [Console]::Error.WriteLine('  [1] a hosted, OpenAI-compatible endpoint (config/appsettings.example.json: DeepSeek)')
  [Console]::Error.WriteLine('  [2] Ollama on this machine, no key (config/appsettings.ollama.example.json)')
  while ($true) {
    $answer = Read-Answer 'Provider [1]: ' '1'
    if ($null -eq $answer) { return $false }
    if ($answer -eq '1') { $example = Join-Path $Root 'config/appsettings.example.json'; break }
    if ($answer -eq '2') { $example = Join-Path $Root 'config/appsettings.ollama.example.json'; break }
    [Console]::Error.WriteLine('orkeon-code: answer 1 or 2.')
  }
  $settings = Get-Content -LiteralPath $example -Raw -Encoding UTF8 | ConvertFrom-Json
  $defaultVar = $settings.Llm.ApiKeyEnvVar
  while ($true) {
    $model = Read-Answer "Model [$($settings.Llm.Model)]: " $settings.Llm.Model
    if ($null -eq $model) { return $false }
    # Never said back, and refused when it looks like a key: a key pasted at the wrong question.
    if ($model -cmatch '^[A-Za-z0-9._:/@+-]+$' -and $model -cnotmatch '^sk-' -and $model -cnotmatch '^[A-Za-z0-9_-]{32,}$') { break }
    [Console]::Error.WriteLine('orkeon-code: that is not a model id (letters, digits and . _ : / @ + -, not a key).')
  }
  $var = $null
  if ($defaultVar) {
    while ($true) {
      $var = Read-Answer "Name of the environment variable that holds the API key [$defaultVar]: " $defaultVar
      if ($null -eq $var) { return $false }
      if ($var -cmatch '^[A-Z_][A-Z0-9_]{0,63}$') { break }
      # Never said back: what was typed may be the key itself.
      [Console]::Error.WriteLine('orkeon-code: that is not a variable name (capitals, digits and _). Type the name of the variable, never the key.')
    }
    $settings.Llm.ApiKeyEnvVar = $var
  }
  $settings.Llm.Model = $model
  $settings._comment = 'Written by orkeon-code setup. The API key never goes in this file: ApiKeyEnvVar names the environment ' +
                       'variable that holds it, and ORKEON_Llm__ApiKey, when set, wins over everything. Every key is explained in docs/configuration.md.'
  if (-not (Test-Path -LiteralPath $CodeHome)) { New-Item -ItemType Directory -Force -Path $CodeHome | Out-Null; Set-OwnerOnly $CodeHome '700' }
  $tmp = "$target.tmp.$PID"
  [System.IO.File]::WriteAllText($tmp, ($settings | ConvertTo-Json -Depth 20) + "`n")
  Set-OwnerOnly $tmp '600'
  Move-Item -LiteralPath $tmp -Destination $target -Force
  [Console]::Error.WriteLine("orkeon-code: wrote $target (model $model).")
  if ($var) { [Console]::Error.WriteLine("orkeon-code: set the key before you start: `$env:$var = '<your key>'") }
  $true
}

# The variables set below for the REPL are put back as they were when the script ends, so that none of them stays
# in the PowerShell session that ran it.
$savedEnv = @{}
foreach ($name in @('ORKEON_Llm__Model', 'Orkeon__Security__PermissionGate__Enabled', 'Orkeon__Cli__Session__StartScript',
                    'Orkeon__Cli__Session__Persist', 'ORKEON_Orkeon__Cli__Session__SessionsDirectory',
                    'ORKEON_Orkeon__Cli__Memory__RootDirectory', 'Orkeon__Embeddings__FingerprintPath',
                    'ORKEON_ESBUILD_PATH',
                    'ORKEON_ALLOW_EXTERNAL_MOUNTS', 'WHISPER_AUDIO_DIR', 'WHISPER_OUT_DIR',
                    'ORKEON_MCP__Servers__whisper__Transport', 'ORKEON_MCP__Servers__whisper__Command',
                    'ORKEON_MCP__Servers__whisper__TrustAnnotations', 'ORKEON_MCP__Servers__whisper__CallTimeout',
                    'ORKEON_MCP__Servers__whisper__Args__0', 'ORKEON_MCP__Servers__whisper__Args__1',
                    'ORKEON_MCP__Servers__whisper__Args__2', 'ORKEON_MCP__Servers__whisper__Args__3',
                    'ORKEON_MCP__Servers__whisper__Args__4', 'ORKEON_MCP__Servers__whisper__Args__5',
                    'ORKEON_MCP__Servers__whisper__Args__6', 'ORKEON_MCP__Servers__whisper__Args__7',
                    'ORKEON_MCP__Servers__whisper__Args__8', 'ORKEON_MCP__Servers__whisper__Args__9',
                    'ORKEON_MCP__Servers__whisper__Args__10', 'ORKEON_MCP__Servers__whisper__Args__11',
                    'ORKEON_MCP__Servers__whisper__Args__12',
                    'WHISPER_MICROPHONE', 'WHISPER_SPEAKER', 'UV_PROJECT_ENVIRONMENT',
                    'GIT_AUTHOR_NAME', 'GIT_AUTHOR_EMAIL', 'GIT_COMMITTER_NAME', 'GIT_COMMITTER_EMAIL')) {
  $savedEnv[$name] = [Environment]::GetEnvironmentVariable($name)
}
try {
  $Root = $PSScriptRoot
  # The pin is a commit of Orkeon's main (.orkeon-version, ADR 0013): the tool and docker modes run a release.
  $OrkeonRef = (Get-Content (Join-Path $Root '.orkeon-version') -Raw).Trim()
  $OrkeonPin = $OrkeonRef.Substring(0, 7)
  $Image = if ($env:ORKEON_CODE_IMAGE) { $env:ORKEON_CODE_IMAGE } else { 'ghcr.io/orkeon/orkeon:latest' }
  $codeVersion = (Get-Content (Join-Path $Root 'package.json') -Raw | ConvertFrom-Json).version
  # A clone (a .git, or the tests of an unpacked source archive) or an install, whose folder is never written to:
  # an install's state goes under ORKEON_CODE_HOME (%USERPROFILE%\.orkeon-code).
  $IsClone = Test-Path (Join-Path $Root '.git')
  if (-not $IsClone) { $IsClone = Test-Path (Join-Path $Root 'tests') -PathType Container }
  $CodeHome = if ($env:ORKEON_CODE_HOME) { $env:ORKEON_CODE_HOME } else { Join-Path $HOME '.orkeon-code' }
  # Where the settings are looked for: %APPDATA% on Windows; elsewhere the XDG base the runtime uses (an absolute
  # XDG_CONFIG_HOME, else ~/.config), as ./orkeon-code does.
  $configBase = if ($env:APPDATA) { $env:APPDATA }
                elseif ($env:XDG_CONFIG_HOME -and [System.IO.Path]::IsPathRooted($env:XDG_CONFIG_HOME)) { $env:XDG_CONFIG_HOME }
                else { Join-Path $HOME '.config' }
  $homeSettings = Join-Path $CodeHome 'appsettings.json'
  $legacySettings = Join-Path $configBase 'orkeon-code/appsettings.json'
  # What `orkeon init` writes and the REPL reads when no --settings is given (RunnerSettings.GetGlobalSettingsPath).
  $runtimeSettings = Join-Path $configBase 'Orkeon/appsettings.json'

  if ($Sub -eq 'setup') { if (Invoke-Setup $homeSettings) { exit 0 } else { exit 1 } }
  if ($Sub -eq 'trust') {
    $verb = if ($SubArgs.Count -gt 0) { $SubArgs[0] } else { '' }
    $arg = if ($SubArgs.Count -gt 1) { $SubArgs[1] } else { $null }
    $usage = 'usage: orkeon-code trust list | add <path> | remove <path> | check <path> [--trust]'
    switch -CaseSensitive ($verb) {
      'list' {
        foreach ($e in @(Get-TrustEntries)) { Write-Output "$($e.Path)  (trusted $($e.TrustedAt))" }
        exit 0
      }
      'add' {
        if (-not $arg) { throw 'trust add needs a folder.' }
        $folder = Get-CanonicalDir $arg
        if (-not $folder) { throw "Not a folder: $arg" }
        $by = Get-TrustedBy $folder
        if ($by -eq $folder) { Write-Output "orkeon-code: $folder is already trusted."; exit 0 }
        if ($by) { Write-Output "orkeon-code: $folder is already trusted, through $by."; exit 0 }
        Add-TrustedFolder $folder
        Write-Output "orkeon-code: trusted $folder."
        exit 0
      }
      'remove' {
        if (-not $arg) { throw 'trust remove needs a folder.' }
        $target = Get-CanonicalDir $arg
        if (-not $target) { $target = if ($arg.Length -gt [System.IO.Path]::GetPathRoot($arg).Length) { $arg.TrimEnd('\', '/') } else { $arg } }
        $cmp = if ($onWindows) { [StringComparison]::OrdinalIgnoreCase } else { [StringComparison]::Ordinal }
        $entries = @(Get-TrustEntries)
        $kept = @($entries | Where-Object { -not [string]::Equals($_.Path, $target, $cmp) })
        if ($kept.Count -eq $entries.Count) {
          $by = Get-TrustedBy $target
          if ($by) { throw "$target is not in the store: it is trusted through $by." }
          throw "$target is not a trusted folder."
        }
        Write-TrustStore $kept
        Write-Output "orkeon-code: $target is no longer trusted."
        exit 0
      }
      'check' {
        # 0: it may start; 3: refused, no terminal; 4: declined in the terminal.
        if (-not $arg) { throw 'trust check needs a folder.' }
        $folder = Get-CanonicalDir $arg
        if (-not $folder) { throw "Not a folder: $arg" }
        Confirm-Trusted $folder ($Trust.IsPresent -or (($SubArgs.Count -gt 2) -and $SubArgs[2] -eq '--trust')) 4
        exit 0
      }
      default { throw $usage }
    }
  }

  # Whether the Docker engine answers. Its own function, so the launcher's 'Stop' does not turn a warning on stderr
  # into a failure.
  function Test-DockerEngine {
    $ErrorActionPreference = 'Continue'
    & docker version --format '{{.Server.Version}}' 2>$null | Out-Null
    $LASTEXITCODE -eq 0
  }

  if ($Version -or ($Extra -contains '--version')) {
    # The Orkeon found, said without starting the REPL (it has no --version flag) and without pulling an image.
    # The Orkeon of the local image: its own `orkeon --version`, in a container with no network and no mount. Its own
    # function, so the launcher's 'Stop' does not turn a line on stderr into a failure.
    function Get-ImageFound {
      $ErrorActionPreference = 'Continue'
      if (-not (Get-Command docker -ErrorAction SilentlyContinue)) { return "image $Image (docker mode, docker not found)" }
      if (-not (Test-DockerEngine)) { return "image $Image (docker mode, the Docker engine does not answer)" }
      & docker image inspect $Image 2>$null | Out-Null
      if ($LASTEXITCODE -ne 0) { return "image $Image (docker mode, not on this machine)" }
      $said = "$(& docker run --pull=never --rm --network none --entrypoint orkeon $Image --version 2>$null)"
      if ($LASTEXITCODE -eq 0 -and $said -match '^orkeon ([0-9][0-9A-Za-z.-]*)') { return "$($Matches[1]) (image $Image, docker mode)" }
      "unknown (image $Image, docker mode)"
    }
    $replName = if ($env:ORKEON_REPL) { ($env:ORKEON_REPL -split ' ')[0] } else { 'orkeon-repl' }
    $replFound = Get-Command $replName -ErrorAction SilentlyContinue | Select-Object -First 1
    # A mode forced by -Mode or ORKEON_CODE_MODE names its runtime; otherwise the auto-detection order speaks.
    $found = if ($Mode -eq 'docker') { Get-ImageFound }
    elseif ($replFound -and $replFound.Source) {
      $replPath = (Get-Item -LiteralPath $replFound.Source).FullName
      $target = (Get-Item -LiteralPath $replPath).Target
      if ($target) { $replPath = [IO.Path]::GetFullPath((Join-Path (Split-Path $replPath -Parent) "$target")) }
      # An Orkeon release archive installs bin/orkeon-repl beside its VERSION file.
      $versionFile = Join-Path (Split-Path (Split-Path $replPath -Parent) -Parent) 'VERSION'
      if (Test-Path -LiteralPath $versionFile) { "$((Get-Content -LiteralPath $versionFile -Raw).Trim()) ($replName, $versionFile)" }
      else { "unknown ($replPath)" }
    } elseif (Get-Command docker -ErrorAction SilentlyContinue) { Get-ImageFound }
    else { 'none (see docs/getting-started.md)' }
    $kind = if ($IsClone) { 'clone' } else { 'install' }
    Write-Output "orkeon-code $codeVersion ($kind`: $Root)"
    Write-Output "Orkeon $OrkeonPin expected, found: $found"
    exit 0
  }

  # Full, its link resolved: the folder checked, stored and mounted is the same one.
  $given = $Workspace
  $Workspace = Get-CanonicalDir $Workspace
  if (-not $Workspace) { throw "Workspace not found: $given" }
  # Before anything of the project is read or mounted.
  Confirm-Trusted $Workspace $Trust.IsPresent 0

  # $runtimeOwn: Orkeon's own file, which the REPL reads itself when no --settings is passed.
  $runtimeOwn = $false
  if (-not $Settings) {
    $candidates = @($homeSettings, $legacySettings)
    if ($IsClone) { $candidates = @((Join-Path $Root 'config/appsettings.local.json')) + $candidates }
    $Settings = $candidates | Where-Object { Test-Path -LiteralPath $_ } | Select-Object -First 1
    if (-not $Settings -and (Test-Path -LiteralPath $runtimeSettings)) { $Settings = $runtimeSettings; $runtimeOwn = $true }
    if ($Settings -eq $legacySettings) { Write-Warning "$legacySettings is the old place of the settings: move it to $homeSettings." }
    if (-not $Settings -and -not [Console]::IsInputRedirected) {
      [Console]::Error.WriteLine('orkeon-code: no settings file yet.')
      if (Invoke-Setup $homeSettings) { $Settings = $homeSettings }
    }
  }
  if (-not $Settings -or -not (Test-Path $Settings)) {
    if ($IsClone) { throw "No settings file. Run 'orkeon-code setup' in a terminal, copy config/appsettings.example.json to config/appsettings.local.json, or pass -Settings." }
    throw "No settings file. Run 'orkeon-code setup' in a terminal, copy $(Join-Path $Root 'config/appsettings.example.json') to $homeSettings, or pass -Settings."
  }
  $Settings = (Resolve-Path $Settings).Path

  $settingsText = Get-Content $Settings -Raw -Encoding UTF8  # Windows PowerShell 5.1 reads ANSI otherwise
  $keyVar = if ($settingsText -match '"ApiKeyEnvVar"\s*:\s*"([A-Za-z_][A-Za-z0-9_]*)"') { $Matches[1] } else { $null }
  if ($settingsText -notmatch '"Llm"') {
    Write-Warning "$Settings has no `"Llm`" section: every turn would be empty."
  } elseif (-not $env:ORKEON_Llm__ApiKey -and $keyVar -and -not [Environment]::GetEnvironmentVariable($keyVar)) {
    Write-Warning "No API key: set `$env:$keyVar (named by Llm:ApiKeyEnvVar) or `$env:ORKEON_Llm__ApiKey."
  }
  if ($env:ORKEON_CODE_MODEL) { $env:ORKEON_Llm__Model = $env:ORKEON_CODE_MODEL }
  # The host's permission gate checks every tool call against the session's rules (/permissions), then the
  # mode, and asks you when the mode says so; off, no call is checked. On by default here; a settings file
  # can still turn it off.
  if (-not $env:Orkeon__Security__PermissionGate__Enabled) { $env:Orkeon__Security__PermissionGate__Enabled = 'true' }

  if ($Continue -and $Resume) { throw '--continue and --resume do not go together: one brings the last session back, the other the one you pick.' }

  if (-not $Mode) {
    if ($env:ORKEON_REPL -or (Get-Command orkeon-repl -ErrorAction SilentlyContinue)) { $Mode = 'tool' }
    elseif (Get-Command docker -ErrorAction SilentlyContinue) { $Mode = 'docker' }
    else { throw 'No Orkeon runtime found: install Docker or the orkeon-repl tool (docs/getting-started.md).' }
  }

  # An install keeps one folder per project, ~/.orkeon-code/projects/<slug>; a clone's .crew-output and an
  # ORKEON_CODE_STATE may serve several projects, so their per-project part goes under projects/<slug>. Either way
  # $projectState lies inside $State, which docker mode mounts on /work/state.
  $slug = Get-ProjectSlug $Workspace
  $projectRel = "projects/$slug"
  if ($env:ORKEON_CODE_STATE) { $State = $env:ORKEON_CODE_STATE }
  elseif ($IsClone) { $State = Join-Path $Root '.crew-output' }
  else { $State = Join-Path $CodeHome $projectRel; $projectRel = '' }
  New-Item -ItemType Directory -Force -Path (Join-Path $State 'output'), (Join-Path $State 'tmp') | Out-Null
  $State = (Resolve-Path $State).Path
  $projectState = if ($projectRel) { Join-Path $State $projectRel } else { $State }
  # The runtime saves the session in <SessionsDirectory>/<its slug of the project>/last.json when the REPL ends, and
  # reloads it at the next start. The folder is the /sessions mount, outside the project; the launcher keeps its own
  # files beside it: history/ and project.json.
  $sessions = Join-Path $projectState 'sessions'
  $history = Join-Path $projectState 'history'
  # The typed memory (Orkeon #286) is kept beside them, in <RootDirectory>/<its slug>/memory.json on the /memory
  # mount, outside the project so that neither git nor the file tools see it.
  $memory = Join-Path $projectState 'memory'
  New-Item -ItemType Directory -Force -Path $sessions, $history, $memory | Out-Null
  $runtimeSlug = if ($Mode -eq 'docker') { Get-ProjectSlug '/work/project' } else { $slug }
  $projectFile = Join-Path $projectState 'project.json'
  $now = [DateTime]::UtcNow.ToString("yyyy-MM-dd'T'HH:mm:ss'Z'", [System.Globalization.CultureInfo]::InvariantCulture)
  $firstSeen = Get-JsonField $projectFile 'firstSeen'
  if (-not $firstSeen) { $firstSeen = $now }
  $escapedPath = ($Workspace -replace '\\', '\\') -replace '"', '\"'
  [System.IO.File]::WriteAllText("$projectFile.tmp.$PID",
    "{`n  `"path`": `"$escapedPath`",`n  `"slug`": `"$slug`",`n  `"runtimeSlug`": `"$runtimeSlug`",`n" +
    "  `"firstSeen`": `"$firstSeen`",`n  `"lastSeen`": `"$now`"`n}`n")
  Move-Item -LiteralPath "$projectFile.tmp.$PID" -Destination $projectFile -Force

  # The starts open on this project, one pid a line (a launcher waits for its REPL). Another one still running: its
  # session is left where it is, and this one is kept beside it, in side/<pid>/, archived at the next start that
  # finds none open.
  $lock = Join-Path $projectState '.lock'
  $side = Join-Path $projectState 'side'
  $other = $null
  $livePids = @()
  foreach ($line in @(Get-Content -LiteralPath $lock -ErrorAction SilentlyContinue)) {
    $otherPid = "$line".Trim()
    if ($otherPid -match '^[0-9]{1,9}$' -and [int] $otherPid -ne $PID -and (Get-Process -Id ([int] $otherPid) -ErrorAction SilentlyContinue)) {
      if (-not $other) { $other = $otherPid }
      $livePids += $otherPid
    }
  }
  # Left when the REPL ends, as ./orkeon-code leaves it: a pid that no longer runs is a stale lock.
  [System.IO.File]::WriteAllText($lock, ((@($livePids) + "$PID") -join "`n") + "`n")
  $sessionsMount = $sessions
  $sessionsSub = 'sessions'

  # Fresh unless --continue (the runtime reloads the last itself) or --resume (the chosen one is put back).
  $sessionNote = 'fresh; --continue brings the last back, --resume lists them'
  if ($other) {
    Write-Warning "another session is open on this project (pid $other): it is left as it is, and this one is kept beside it, in the history from the next start."
    $sessionNote = 'beside the open one'
    $sessionsMount = Join-Path $side "$PID"
    $sessionsSub = "side/$PID"
    New-Item -ItemType Directory -Force -Path $sessionsMount | Out-Null
  } elseif ($Continue) { $sessionNote = 'continued'; Move-SessionsToHistory $sessions $history $side $true }
  else { Move-SessionsToHistory $sessions $history $side $false }
  $keep = 50
  if ($null -ne $env:ORKEON_CODE_SESSIONS_KEEP) {
    if ($env:ORKEON_CODE_SESSIONS_KEEP -match '^[0-9]{1,4}$' -and [int] $env:ORKEON_CODE_SESSIONS_KEEP -gt 0) { $keep = [int] $env:ORKEON_CODE_SESSIONS_KEEP }
    else { Write-Warning "ORKEON_CODE_SESSIONS_KEEP=$($env:ORKEON_CODE_SESSIONS_KEEP) is not a whole number from 1 to 9999: 50 sessions are kept." }
  }
  Remove-OldSessions $history $keep

  if ($Resume) {
    $files = @(Get-HistoryFiles $history)
    if ($files.Count -eq 0) { throw "No saved session for $Workspace yet (they are kept in $history)." }
    $seen = @{}
    $list = @(for ($i = 0; $i -lt $files.Count; $i++) {
      $session = Read-SavedSession $files[$i].FullName
      $stem = $files[$i].BaseName
      $stamp = $stem.Substring(0, [Math]::Min(16, $stem.Length))
      $date = try {
        [DateTime]::ParseExact($stamp, "yyyyMMdd'T'HHmmss'Z'", [System.Globalization.CultureInfo]::InvariantCulture, [System.Globalization.DateTimeStyles]::AssumeUniversal).ToString('yyyy-MM-dd HH:mm', [System.Globalization.CultureInfo]::InvariantCulture)
      } catch { Get-ShownText $stamp 16 }
      $id = if ($session.Id) { $session.Id } elseif ($stem.Length -gt 17) { $stem.Substring(17) } else { 'session' }
      $id = $id -creplace '[^A-Za-z0-9._-]', '_'
      $label = Get-SessionLabel $session
      if ($seen.ContainsKey($id)) { $label = "$label (earlier copy)" }
      $seen[$id] = $true
      [pscustomobject]@{ Number = $i + 1; File = $files[$i]; Date = $date; Id = $id; Label = $label; Session = $session }
    })

    function Write-Sessions($sessions) {
      foreach ($s in $sessions) {
        $count = if ($s.Session.Readable) { $s.Session.Messages.Count } else { '-' }
        $plural = if ($count -eq 1) { 'message ' } else { 'messages' }
        [Console]::Error.WriteLine(('{0,3}  {1,-16}  {2,4} {3}  {4,-8}  {5}' -f $s.Number, $s.Date, $count, $plural, $s.Id.Substring(0, [Math]::Min(8, $s.Id.Length)), $s.Label))
      }
    }

    # The sessions $choice names, newest first. Digits: a number of the list (up to four digits), else the start of an
    # id. Anything else: the start of an id and words, the id alone from 8 characters. A session with two copies counts
    # once, by its newest that matches.
    function Find-Sessions([string] $choice) {
      if ($choice -match '^[1-9][0-9]{0,3}$' -and [int] $choice -le $list.Count) { return $list[[int] $choice - 1] }
      $named = @($list | Where-Object { $_.Id.StartsWith($choice, [StringComparison]::OrdinalIgnoreCase) } | ForEach-Object { $_.Number })
      $words = if ($choice -match '^[0-9]+$' -or ($named.Count -gt 0 -and $choice.Length -ge 8)) { @() } else { @($choice -split ' ') }
      $found = @{}
      foreach ($s in $list) {
        if ($found.ContainsKey($s.Id)) { continue }
        if ($named -contains $s.Number -or ($words.Count -gt 0 -and (Test-SessionWords $s.Session $words))) { $found[$s.Id] = $true; $s }
      }
    }

    $choice = ($resumeChoice -replace '\s+', ' ').Trim()
    $asked = $false
    $default = '1'
    while ($true) {
      if (-not $choice) {
        [Console]::Error.WriteLine("orkeon-code: sessions of $Workspace, newest first:")
        Write-Sessions $list
      } else {
        $matching = @(Find-Sessions $choice)
        if ($matching.Count -eq 1) { break }
        if ($matching.Count -eq 0) {
          if (-not $asked) { throw "No saved session '$choice' (orkeon-code --resume lists them)." }
          [Console]::Error.WriteLine("orkeon-code: no saved session '$choice'.")
        } else {
          [Console]::Error.WriteLine("orkeon-code: $($matching.Count) sessions match '$choice', newest first:")
          Write-Sessions $matching
          $default = "$($matching[0].Number)"
        }
      }
      if ([Console]::IsInputRedirected) {
        [Console]::Error.WriteLine('orkeon-code: no terminal to choose in: pass --resume <number or id>.')
        exit 2
      }
      $choice = Read-Answer "Session to resume (number, id or words) [$default]: " $default
      if ($null -eq $choice) { [Console]::Error.WriteLine("`norkeon-code: no session chosen, nothing started."); exit 2 }
      $asked = $true
      $choice = $choice -replace '\s+', ' '
    }
    $picked = $matching[0]
    $chosen = $picked.File
    if ($other) { throw "Another session is open on this project (pid $other): end it before you resume one." }
    if (-not $picked.Session.Readable) { throw "Session $($picked.Number) cannot be read, and the runtime would write over it: it is left as it is in $($chosen.FullName)." }
    # The chosen session lives in one place: back in sessions/, the history losing it. The last one was archived above:
    # one that is there now is another's work.
    $target = Join-Path $sessions $runtimeSlug
    $last = Join-Path $target 'last.json'
    if (Test-Path -LiteralPath $last) { throw "A session is already open in ${last}: nothing is resumed and nothing was moved. Run orkeon-code --resume again once it has ended." }
    New-Item -ItemType Directory -Force -Path $target | Out-Null
    Move-Item -LiteralPath $chosen.FullName -Destination $last
    [Console]::Error.WriteLine("orkeon-code: resuming session $($picked.Number), $($picked.Label) ($($picked.Date)).")
    $sessionNote = "resumed $($picked.Id)"
  }

  # The session's start script (scripts/session-start.ork.ts), copied fresh into the agent's /tmp at every start:
  # the runtime runs it once at the REPL's start, through its script host, and puts what it prints before the
  # first free-text turn.
  $startDir = Join-Path $State 'tmp/orkeon-code'
  New-Item -ItemType Directory -Force -Path $startDir | Out-Null
  Copy-Item -Force (Join-Path $Root 'scripts/session-start.ork.ts') (Join-Path $startDir 'session-start.ork.ts')
  if ($null -eq [Environment]::GetEnvironmentVariable('Orkeon__Cli__Session__StartScript')) {
    $env:Orkeon__Cli__Session__StartScript = '/tmp/orkeon-code/session-start.ork.ts'
  }
  # The session persists (the runtime's default in the REPL, said here; a settings file may still turn it off), in
  # /sessions: the prefixed form wins over the settings file, since the archiving above reads that folder alone.
  if (-not $env:Orkeon__Cli__Session__Persist) { $env:Orkeon__Cli__Session__Persist = 'true' }
  $env:ORKEON_Orkeon__Cli__Session__SessionsDirectory = '/sessions'
  $env:ORKEON_Orkeon__Cli__Memory__RootDirectory = '/memory'
  # The embedding model's fingerprint beside the RAG's manifests, in /output, not in the project (see ./orkeon-code).
  if (-not $env:Orkeon__Embeddings__FingerprintPath) { $env:Orkeon__Embeddings__FingerprintPath = '/output/rag/embedding-fingerprint.json' }

  # Speech-to-text (optional): $env:ORKEON_CODE_AUDIO_DIR names the folder of audio and video files. The
  # Whisper MCP server (mcp/whisper), started by the REPL over stdio, reads it and writes into
  # <state>/transcripts, which the agents see as /audio and /transcripts. It is declared through the
  # environment (ORKEON_MCP__Servers__whisper__*), so no settings file names this checkout; a settings file,
  # or the environment, that declares a "whisper" server keeps it, and this block stays out.
  $audio = $null
  $audioArgs = @()
  if ($env:ORKEON_CODE_AUDIO_DIR) {
    $uv = Get-Command uv -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($Mode -eq 'docker') {
      Write-Warning 'ORKEON_CODE_AUDIO_DIR is ignored in docker mode: the Whisper server runs in tool mode (mcp/whisper/README.md).'
    } elseif ($settingsText -match '"whisper"\s*:') {
      Write-Warning "$Settings declares a `"whisper`" MCP server: ORKEON_CODE_AUDIO_DIR is ignored, the settings file wins."
    } elseif (Get-ChildItem env: | Where-Object { $_.Name -like 'ORKEON_MCP__Servers__whisper__*' }) {
      Write-Warning 'the environment declares a "whisper" MCP server (ORKEON_MCP__Servers__whisper__*): ORKEON_CODE_AUDIO_DIR is ignored, that declaration wins.'
    } elseif (-not $uv) {
      Write-Warning "ORKEON_CODE_AUDIO_DIR is set but uv is not on PATH: speech-to-text is off (mcp/whisper/README.md, 'Install')."
    } else {
      if (-not (Test-Path -LiteralPath $env:ORKEON_CODE_AUDIO_DIR -PathType Container)) {
        throw "ORKEON_CODE_AUDIO_DIR=$($env:ORKEON_CODE_AUDIO_DIR) is not a folder."
      }
      $audio = (Resolve-Path -LiteralPath $env:ORKEON_CODE_AUDIO_DIR).Path
      $transcripts = Join-Path $State 'transcripts'
      New-Item -ItemType Directory -Force -Path $transcripts | Out-Null
      $env:WHISPER_AUDIO_DIR = $audio
      $env:WHISPER_OUT_DIR = $transcripts
      $env:ORKEON_MCP__Servers__whisper__Transport = 'Stdio'
      $env:ORKEON_MCP__Servers__whisper__Command = $uv.Source
      # The gate reads the server's annotations (readOnlyHint) only when the server is trusted (Orkeon #223).
      $env:ORKEON_MCP__Servers__whisper__TrustAnnotations = 'true'
      # The runtime ends a server call after CallTimeout, 60 s by default (Orkeon #299): a dictation records up to
      # /voice --max (600 s) then transcribes.
      $env:ORKEON_MCP__Servers__whisper__CallTimeout = '00:15:00'
      $whisperArgs = @('run', '--project', (Join-Path $Root 'mcp/whisper'))
      # An install's folder is never written to: uv keeps the server's environment under ORKEON_CODE_HOME and
      # reads uv.lock as shipped.
      if (-not $IsClone) {
        $whisperArgs += @('--frozen')
        if (-not $env:UV_PROJECT_ENVIRONMENT) { $env:UV_PROJECT_ENVIRONMENT = Join-Path $CodeHome 'whisper\.venv' }
      }
      # The values are read as the server reads them: case and spaces aside.
      $ttsBackend = "$env:TTS_BACKEND".Trim().ToLowerInvariant()
      $sttBackend = "$env:WHISPER_BACKEND".Trim().ToLowerInvariant()
      if ($env:ORKEON_CODE_VOICE -eq '1') {
        # The microphone (/voice) and the speaker (/say, voice.reply): the `voice` extra (sounddevice),
        # WHISPER_MICROPHONE and WHISPER_SPEAKER.
        $whisperArgs += @('--extra', 'voice')
        $env:WHISPER_MICROPHONE = '1'
        $env:WHISPER_SPEAKER = '1'
      }
      # Piper, the default speech backend, is the `tts` extra: it writes what it would say without the speaker too.
      if ($ttsBackend -in @('', 'piper')) { $whisperArgs += @('--extra', 'tts') }
      # A backend on OpenAI's API or a compatible server needs the `openai` extra, once.
      if (@($ttsBackend, $sttBackend) | Where-Object { $_ -in @('openai', 'http') }) { $whisperArgs += @('--extra', 'openai') }
      # WHISPER_DEVICE=cuda: the cuBLAS and cuDNN wheels, which the server preloads.
      if ("$env:WHISPER_DEVICE".Trim() -eq 'cuda') { $whisperArgs += @('--extra', 'cuda') }
      $whisperArgs += (Join-Path $Root 'mcp/whisper/whisper_mcp.py')
      # Args__0 to Args__12 (13 at most: run, --project, the folder, --frozen, four --extra pairs, the script), each
      # saved above and put back when the script ends.
      for ($i = 0; $i -lt $whisperArgs.Count; $i++) {
        [Environment]::SetEnvironmentVariable("ORKEON_MCP__Servers__whisper__Args__$i", $whisperArgs[$i])
      }
      $audioArgs = @('--mount', "${audio}:/audio:ro", '--mount', "${transcripts}:/transcripts:ro")
    }
  }

  Write-Host "orkeon-code on Orkeon ($Mode`: a release, the pin is $OrkeonPin)"
  Write-Host "  project  : $Workspace -> /workspace"
  if ($runtimeOwn) { Write-Host "  settings : $Settings (Orkeon's own, read by the REPL)" } else { Write-Host "  settings : $Settings" }
  Write-Host "  sessions : $sessionsMount ($sessionNote)"
  if ($audio) {
    $model = if ($env:WHISPER_MODEL) { $env:WHISPER_MODEL } elseif ($sttBackend -eq 'openai') { 'whisper-1' } else { 'small' }
    $gpu = if ("$env:WHISPER_DEVICE".Trim() -eq 'cuda') { ' on the GPU' } else { '' }
    $mic = if ($env:ORKEON_CODE_VOICE -eq '1') { ', microphone and speaker on' } else { '' }
    Write-Host "  audio    : $audio -> /audio (transcripts: $(Join-Path $State 'transcripts'), model $model$gpu$mic)"
  }

  # The user's orkeonCode block, handed to the scripts as a read-only file: they read no settings and no
  # environment (V-04). Written afresh at each start; no block leaves the folder empty, and no user setting applies.
  $userConfigDir = Join-Path $State 'user-config'
  New-Item -ItemType Directory -Force -Path $userConfigDir | Out-Null
  $userConfigFile = Join-Path $userConfigDir 'config.json'
  Remove-Item $userConfigFile -Force -ErrorAction SilentlyContinue
  try {
    # The key case for case, as ./orkeon-code reads it (a property name is matched without case otherwise).
    $block = (($settingsText | ConvertFrom-Json -ErrorAction Stop).PSObject.Properties |
              Where-Object { $_.Name -ceq 'orkeonCode' } | Select-Object -First 1).Value
    if ($block -is [System.Management.Automation.PSCustomObject]) {
      [System.IO.File]::WriteAllText($userConfigFile, ($block | ConvertTo-Json -Depth 10) + "`n")
    }
  } catch {
    Write-Warning "The orkeonCode block of $Settings could not be read: no user setting applies."
  }

  # An empty <settings> passes none: the REPL then reads Orkeon's own file. <projectState> as the REPL sees it: its
  # sessions/ on /sessions, its history/ on /session-history (read-only, for /resume), its memory/ on /memory.
  function Get-ReplArgs($commands, $crews, $settings, $workspace, $output, $tmp, $userConfig, $projectState) {
    @('--runner=scripted-commands', '--commands-dir', $commands, '--crews-dir', $crews)
    if ($settings) { @('--settings', $settings) }
    @('--mount', "${workspace}:/workspace:rw", '--mount', "${output}:/output:rw", '--mount', "${tmp}:/tmp:rw",
      '--mount', "${userConfig}:/user-config:ro",
      '--mount', "${projectState}/${sessionsSub}:/sessions:rw", '--mount', "${projectState}/history:/session-history:ro",
      '--mount', "${projectState}/memory:/memory:rw")
  }

  # The physical folders of tool mode's mounts, in Get-ReplArgs order from <workspace>.
  $hostMounts = @($Workspace, (Join-Path $State 'output'), (Join-Path $State 'tmp'), $userConfigDir, $projectState)

  # A mount's base as Windows spells it: absolute, backslashes, no trailing separator but a drive root's (C:\); a UNC
  # path resolved by its provider.
  function Get-WindowsBase([string] $path) {
    if ($path.StartsWith('\\') -or $path.StartsWith('//')) {
      $resolved = Resolve-Path -LiteralPath $path -ErrorAction SilentlyContinue
      if ($resolved) { $path = $resolved.ProviderPath }
    }
    $full = [IO.Path]::GetFullPath(($path -replace '/', '\'))
    if ($full -match '^[A-Za-z]:\\$') { $full } else { $full.TrimEnd('\', '/') }
  }

  # launch.json, beside config.json on /user-config, as ./orkeon-code writes it: the host the REPL runs on (windows
  # here, posix or wsl under pwsh elsewhere) and the physical base of each mount, the very string given to --mount,
  # with its Windows spelling. Docker mode hides the host on purpose: posix, no mount. Rewritten at every start. What
  # it reads beyond the rest of the launcher: WSL_DISTRO_NAME, and ORKEON_CODE_PROC_VERSION (the tests' /proc/version).
  function Write-LaunchFile {
    $ErrorActionPreference = 'Continue'
    $file = Join-Path $userConfigDir 'launch.json'
    $procVersion = if ($env:ORKEON_CODE_PROC_VERSION) { $env:ORKEON_CODE_PROC_VERSION } else { '/proc/version' }
    $flavour = if ($Mode -eq 'docker') { 'posix' }
               elseif ($IsWindows -or $PSVersionTable.PSEdition -eq 'Desktop') { 'windows' }
               elseif ($env:WSL_DISTRO_NAME -or ((Test-Path -LiteralPath $procVersion) -and
                       "$(Get-Content -LiteralPath $procVersion -Raw -ErrorAction SilentlyContinue)" -match 'microsoft')) { 'wsl' }
               else { 'posix' }
    $wslpath = $null
    if ($flavour -eq 'wsl') {
      $wslpath = Get-Command wslpath -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
      if (-not $wslpath) { Write-Warning "wslpath is not on PATH: $file gives no Windows spelling of the mounts." }
    }
    $launch = [ordered]@{ version = 1; flavour = $flavour; mode = $Mode }
    if ($flavour -eq 'wsl') {
      # The distribution: WSL_DISTRO_NAME, else the share of `wslpath -w /` (\\wsl.localhost\<distro>\ or \\wsl$\<distro>\).
      $distro = $env:WSL_DISTRO_NAME
      if (-not $distro -and $wslpath -and "$(& $wslpath.Source -w / 2>$null)" -match '^\\\\wsl(\.localhost|\$)\\([^\\]+)') {
        $distro = $Matches[2]
      }
      # Where the Windows drives are mounted: `wslpath -u 'C:\'` less its /c, else [automount] root= of /etc/wsl.conf,
      # else /mnt.
      $automount = $null
      $drive = if ($wslpath) { "$(& $wslpath.Source -u 'C:\' 2>$null)" } else { '' }
      if ($drive) { $automount = $drive.TrimEnd('/') -replace '/c$', ''; if (-not $automount) { $automount = '/' } }
      else {
        $section = ''
        foreach ($line in @(Get-Content -LiteralPath '/etc/wsl.conf' -ErrorAction SilentlyContinue)) {
          if ($line -match '^\s*\[([^\]]*)\]') { $section = $Matches[1].Trim().ToLowerInvariant() }
          elseif ($section -eq 'automount' -and $line -match '^\s*root\s*=\s*"?([^"]*?)"?\s*$' -and $Matches[1]) {
            $automount = $Matches[1].TrimEnd('/'); if (-not $automount) { $automount = '/' }
            break
          }
        }
        if (-not $automount) { $automount = '/mnt' }
      }
      $launch['wsl'] = [ordered]@{ distro = $(if ($distro) { $distro } else { $null }); automountRoot = $automount }
    }
    $mounts = [ordered]@{}
    if ($Mode -ne 'docker') {
      $pairs = @(Get-ReplArgs '' '' '' @hostMounts) + @($audioArgs)
      for ($i = 1; $i -lt $pairs.Count; $i++) {
        if ($pairs[$i - 1] -cne '--mount' -or $pairs[$i] -notmatch '^(.*):([^:]+):([^:]+)$') { continue }
        $base = $Matches[1]; $root = $Matches[2]
        $mount = [ordered]@{}
        if ($flavour -eq 'windows') { $mount['windows'] = Get-WindowsBase $base }
        else {
          $mount['posix'] = $base
          if ($flavour -eq 'wsl') {
            $spelled = if ($wslpath) { "$(& $wslpath.Source -w $base 2>$null)" } else { '' }
            $mount['windows'] = $(if ($spelled) { $spelled } else { $null })
          }
        }
        $mounts[$root] = $mount
      }
    }
    $launch['mounts'] = $mounts
    try {
      # UTF-8 without a BOM on Windows PowerShell 5.1 too (Set-Content would write a BOM, or UTF-16).
      [System.IO.File]::WriteAllText($file, ($launch | ConvertTo-Json -Depth 5 -Compress) + "`n", (New-Object System.Text.UTF8Encoding $false))
    } catch { Write-Warning "Could not write $file." }
  }
  Write-LaunchFile

  # The exchange log (--llm-log) would land in ./llm-logs, the project: a bare --llm-log among the REPL's arguments
  # is sent to <projectState>/llm-logs instead; an explicit --llm-log-path is passed as given.
  function Get-LlmLogArgs($projectState) {
    # An explicit --llm-log-path wins: a bare --llm-log beside it is dropped (the runtime keeps the last path it reads).
    $named = @($Extra | Where-Object { "$_" -ceq '--llm-log-path' -or "$_".StartsWith('--llm-log-path=', [StringComparison]::Ordinal) }).Count -gt 0
    foreach ($a in $Extra) { if ($a -ceq '--llm-log') { if (-not $named) { '--llm-log-path'; "$projectState/llm-logs" } } else { $a } }
  }

  if ($Mode -eq 'docker') {
    if (-not (Get-Command docker -ErrorAction SilentlyContinue)) { throw 'docker not found.' }
    # `docker run` alone would answer with the pipe or the socket it could not open, and nothing about what to do.
    if (-not (Test-DockerEngine)) {
      throw 'The Docker engine does not answer: start Docker Desktop or the Docker service, then run orkeon-code again. Without Docker, install the orkeon-repl tool (docs/getting-started.md).'
    }
    # Everything under the working directory /work. The image is multi-arch (linux/amd64, linux/arm64).
    $envArgs = @('-e', 'ORKEON_ENTRYPOINT=repl', '-e', 'HOME=/tmp', '-e', 'DOTNET_CLI_HOME=/tmp',
                 '-e', "Orkeon__Security__PermissionGate__Enabled=$env:Orkeon__Security__PermissionGate__Enabled",
                 '-e', "Orkeon__Cli__Session__StartScript=$env:Orkeon__Cli__Session__StartScript",
                 '-e', "Orkeon__Cli__Session__Persist=$env:Orkeon__Cli__Session__Persist",
                 '-e', 'ORKEON_Orkeon__Cli__Session__SessionsDirectory=/sessions',
                 '-e', 'ORKEON_Orkeon__Cli__Memory__RootDirectory=/memory',
                 '-e', "Orkeon__Embeddings__FingerprintPath=$env:Orkeon__Embeddings__FingerprintPath")
    # The github tool's token (Orkeon #222): GITHUB_TOKEN, GH_TOKEN, or the variable Orkeon__Tools__GitHub__TokenVariable
    # names, each handed over only when set, with the setting itself so the runtime reads the same variable.
    $tokenVar = [Environment]::GetEnvironmentVariable('Orkeon__Tools__GitHub__TokenVariable')
    # The identity of a commit made in the container (the image sets none, Orkeon #404): each of the four variables
    # already set is kept, one unset takes the user.name or user.email git gives on the host for the workspace.
    if (Get-Command git -ErrorAction SilentlyContinue) {
      $gitName = (& git -C $Workspace config --get user.name 2>$null)
      $gitEmail = (& git -C $Workspace config --get user.email 2>$null)
      foreach ($pair in @(@('GIT_AUTHOR_NAME', $gitName), @('GIT_COMMITTER_NAME', $gitName), @('GIT_AUTHOR_EMAIL', $gitEmail), @('GIT_COMMITTER_EMAIL', $gitEmail))) {
        if (-not [Environment]::GetEnvironmentVariable($pair[0]) -and $pair[1]) { [Environment]::SetEnvironmentVariable($pair[0], [string]$pair[1]) }
      }
    }
    foreach ($v in @('ORKEON_Llm__ApiKey', 'ORKEON_Llm__Model', $keyVar, 'GITHUB_TOKEN', 'GH_TOKEN', 'Orkeon__Tools__GitHub__TokenVariable', $tokenVar,
                     'GIT_AUTHOR_NAME', 'GIT_AUTHOR_EMAIL', 'GIT_COMMITTER_NAME', 'GIT_COMMITTER_EMAIL')) {
      if ($v -and [Environment]::GetEnvironmentVariable($v)) { $envArgs += @('-e', $v) }
    }
    $inState = if ($projectRel) { "/work/state/$projectRel" } else { '/work/state' }
    $replArgs = Get-ReplArgs '/work/agent/commands' '/work/agent/crews' '/work/settings.json' `
                             '/work/project' '/work/state/output' '/work/state/tmp' '/work/state/user-config' $inState
    $Extra = @(Get-LlmLogArgs $inState)
    # -t only on a terminal, as ./orkeon-code: with stdin or stdout redirected docker refuses it ("not a TTY").
    $ttyArgs = if ([Console]::IsInputRedirected -or [Console]::IsOutputRedirected) { @('-i') } else { @('-it') }
    # Files the agent writes in the project belong to the caller, not to root (Linux; Docker Desktop maps them itself).
    $userArgs = @()
    if ($IsLinux) { $userArgs = @('--user', "$(& id -u):$(& id -g)") }
    # The tool bridge (Orkeon #445), as ./orkeon-code wires it: settings naming Orkeon:Tools:Bridge:Address and a
    # non-empty Allow hand the container the token by the name of its variable (TokenEnvVar, ORKEON_BRIDGE_TOKEN when
    # unset), refused here when unset or, trimmed, shorter than 16 characters; an address on loopback (localhost,
    # 127.x, [::1]) joins the host's network, which reaches the bridge on a Linux engine. Docker Desktop reaches it
    # at host.docker.internal instead. Settings that are not plain JSON and name a bridge are refused.
    $bridgeArgs = @()
    $bridgeRead = $true
    $bridge = try {
      $node = $settingsText | ConvertFrom-Json -ErrorAction Stop
      foreach ($key in @('Orkeon', 'Tools', 'Bridge')) {
        $node = if ($node -is [System.Management.Automation.PSCustomObject]) {
          ($node.PSObject.Properties | Where-Object { $_.Name -eq $key } | Select-Object -First 1).Value
        } else { $null }
      }
      $node
    } catch { $bridgeRead = $false; $null }
    if (-not $bridgeRead -and $settingsText -match '"bridge"') {
      throw "$Settings names a tool bridge and is not plain JSON (a comment, a trailing comma?): the launcher cannot read Orkeon:Tools:Bridge from it (docs/tool-bridge.md)."
    }
    $bridgeAddress = if ($bridge -is [System.Management.Automation.PSCustomObject] -and $bridge.Address -is [string] -and @($bridge.Allow | Where-Object { $null -ne $_ }).Count -gt 0) { $bridge.Address.Trim() } else { '' }
    if ($bridgeAddress) {
      $bridgeVar = if ($bridge.TokenEnvVar -is [string] -and $bridge.TokenEnvVar.Trim()) { $bridge.TokenEnvVar.Trim() } else { 'ORKEON_BRIDGE_TOKEN' }
      # The value is not echoed: a token written there by mistake stays off the terminal.
      if ($bridgeVar -notmatch '^[A-Za-z_][A-Za-z0-9_]*$') {
        throw "Orkeon:Tools:Bridge:TokenEnvVar of $Settings is not the name of a variable: it names the variable that holds the token, never the token."
      }
      $bridgeToken = "$([Environment]::GetEnvironmentVariable($bridgeVar))".Trim()
      if (-not $bridgeToken) {
        throw "$Settings names the tool bridge $bridgeAddress, and $bridgeVar is not set: export the token the bridge was started with (docs/tool-bridge.md)."
      }
      if ($bridgeToken.Length -lt 16) {
        throw "$bridgeVar is shorter than 16 characters, which the runtime refuses: use a long random value."
      }
      $bridgeArgs = @('-e', $bridgeVar)
      if ($bridgeAddress -match '^https?://(localhost|127(\.\d+){3}|\[::1\])(:|/|$)') { $bridgeArgs += '--network', 'host' }
    }
    & docker run --rm @ttyArgs @userArgs @envArgs @bridgeArgs -w /work `
      -v "${Workspace}:/work/project" -v "$(Join-Path $Root 'src'):/work/agent:ro" `
      -v "${Settings}:/work/settings.json:ro" -v "${State}:/work/state" `
      $Image @replArgs @Extra
    exit $LASTEXITCODE
  }

  # tool mode: a release-archive install carries its own esbuild (libexec\esbuild-bin, used by
  # its orkeon-repl wrapper), and so does the Debian package (/usr/bin/orkeon-repl, a script that
  # points the runtime at /usr/lib/orkeon/esbuild-bin); otherwise esbuild comes from this
  # checkout's node_modules.
  $repl = @(if ($env:ORKEON_REPL) { $env:ORKEON_REPL -split ' ' } else { 'orkeon-repl' })  # @(): one word stays an array
  $replCmd = Get-Command $repl[0] -ErrorAction SilentlyContinue
  if (-not $replCmd) { throw "$($repl[0]) not found (docs/getting-started.md, 'Tool mode')." }
  $bundled = $false
  if ($replCmd.Source) {
    $installRoot = Split-Path (Split-Path $replCmd.Source -Parent) -Parent
    $bundled = (Test-Path (Join-Path $installRoot 'libexec/esbuild-bin/esbuild.exe')) -or
               (Test-Path (Join-Path $installRoot 'libexec/esbuild-bin/esbuild'))
    # A launcher script that sets ORKEON_ESBUILD_PATH itself (the Debian package's).
    $firstLine = Get-Content $replCmd.Source -TotalCount 1 -ErrorAction SilentlyContinue
    if (-not $bundled -and "$firstLine".StartsWith('#!') -and
        (Select-String -Path $replCmd.Source -Pattern 'ORKEON_ESBUILD_PATH' -SimpleMatch -Quiet)) { $bundled = $true }
  }
  if (-not $bundled -and -not $env:ORKEON_ESBUILD_PATH -and -not (Get-Command esbuild -ErrorAction SilentlyContinue)) {
    $found = Get-ChildItem (Join-Path $Root 'node_modules/@esbuild') -Recurse -Include 'esbuild.exe', 'esbuild' -File -ErrorAction SilentlyContinue |
             Select-Object -First 1
    if (-not $found -and $IsClone) { throw "esbuild not found: run 'npm ci' in $Root, or set ORKEON_ESBUILD_PATH." }
    if (-not $found) { throw 'esbuild not found: install Orkeon from its package or archive (it carries esbuild), or set ORKEON_ESBUILD_PATH.' }
    $env:ORKEON_ESBUILD_PATH = $found.FullName
  }
  $replArgs = Get-ReplArgs (Join-Path $Root 'src/commands') (Join-Path $Root 'src/crews') $(if ($runtimeOwn) { '' } else { $Settings }) `
                           @hostMounts
  $Extra = @(Get-LlmLogArgs $projectState)
  # The REPL runs from the project. It reads its --commands-dir and --crews-dir wherever they are, and
  # a --mount outside its working directory (/output, /tmp, /user-config, /sessions, /session-history and /memory, in
  # the state directory, and an --llm-log-path there) under ORKEON_ALLOW_EXTERNAL_MOUNTS (Orkeon GAP-49). The seven roots
  # are distinct, and none is one the REPL keeps (/sandbox, /credentials, /llm-logs, /cli-commands..., /crews...).
  $env:ORKEON_ALLOW_EXTERNAL_MOUNTS = '1'
  Push-Location $Workspace
  try {
    $exe = $repl[0]
    $rest = @($repl | Select-Object -Skip 1)  # @(): a single argument stays an array (an if statement would unroll it)
    & $exe @rest @replArgs @audioArgs @Extra
    exit $LASTEXITCODE
  } finally { Pop-Location }
} finally {
  # A variable that was not set is removed: $null passed to SetEnvironmentVariable from PowerShell
  # arrives as '', which would leave it set, and empty, for the next run.
  foreach ($name in $savedEnv.Keys) {
    if ($null -eq $savedEnv[$name]) { Remove-Item "env:$name" -ErrorAction SilentlyContinue }
    else { [Environment]::SetEnvironmentVariable($name, $savedEnv[$name]) }
  }
}
