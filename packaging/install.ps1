<#
Newbound + newbound-agent installer for Windows: the PowerShell counterpart
of install.sh.

Installs the Newbound agentic harness (https://github.com/mraiser/newbound)
together with the newbound-agent app, building with the Cargo features you
choose (serde JSON support, Python runtime), and writes the agent's LLM
configuration so you are ready to chat with the LLM of your choice.

Usage (Windows PowerShell 5.1 or PowerShell 7):
  irm https://newbound.com/install.ps1 | iex
  & ([scriptblock]::Create((irm https://newbound.com/install.ps1))) -Llm OLLAMA -Model qwen3 -Yes
  powershell -ExecutionPolicy Bypass -File install.ps1 [options]

Options:
  -Dir DIR           Install directory (default: .\newbound)
  -Serde / -NoSerde  Enable / disable serde JSON support (skip the question)
  -Python / -NoPython
                     Enable / disable the Python runtime (skip the question)
  -InstallPrereqs    Install missing Git, MSVC Build Tools and Rust without asking
  -CoreOnly          Newbound alone: no newbound-agent and no LLM questions
  -Import URL[,URL]  Library repositories to bring in with Newbound's own GitHub
                     import (dev.github.import); on a re-run, ones already
                     imported are updated instead (dev.github.update)
  -Llm PROVIDER      LLM provider: VLLM | OPENAI | ANTHROPIC | GEMINI | OLLAMA | NONE
  -OpenAIUrl URL     Custom OpenAI-compatible endpoint (implies -Llm OPENAI)
  -Model MODEL       Model name for the chosen provider
  -ApiKey KEY        API key for the chosen provider
  -NoApiKey          The endpoint is keyless (skip the key question)
  -Yes               Accept defaults for every unanswered question
  -NoColor           Disable colored output
  -Help              Show this help

The installer writes <dir>\runtime\agent\botd.properties from your answers
(readable only by you: it holds API keys); newbound reads it on boot. Re-run
the installer to change providers, or edit that file (restart for LLM=).

Environment overrides: NEWBOUND_DIR, NEWBOUND_REPO, NEWBOUND_AGENT_REPO

Re-running the installer updates everything it installed: Newbound pulls and
rebuilds, and every imported repository is updated. A library whose crate was
built against an older flowlang is rebuilt by Newbound itself when it starts
(or now, with `newbound heal`).

`irm | iex` runs this script inside your own PowerShell session, so it never
calls `exit` (that would close your window) and keeps its settings local to
its functions.
#>
param(
    [string]$Dir = '',
    [switch]$Serde, [switch]$NoSerde,
    [switch]$Python, [switch]$NoPython,
    [switch]$InstallPrereqs,
    [switch]$CoreOnly,
    [string[]]$Import = @(),
    [string]$Llm = '',
    [string]$OpenAIUrl = '',
    [string]$Model = '',
    [string]$ApiKey = '',
    [switch]$NoApiKey,
    [switch]$Yes,
    [switch]$NoColor,
    [switch]$Help
)

# ---------------------------------------------------------------------------
# Output helpers
# ---------------------------------------------------------------------------
function NbSay([string]$mark, [string]$text, [string]$color) {
    if ($script:NbColor -and $color) { Write-Host $mark -ForegroundColor $color -NoNewline; Write-Host " $text" }
    else { Write-Host "$mark $text" }
}
function NbInfo([string]$t)    { NbSay '==>' $t 'Cyan' }
function NbOk([string]$t)      { NbSay ' +' $t 'Green' }
function NbWarn([string]$t)    { NbSay ' !' $t 'Yellow' }
function NbErr([string]$t)     { NbSay ' x' $t 'Red' }
function NbSection([string]$t) { Write-Host ''; if ($script:NbColor) { Write-Host $t -ForegroundColor White } else { Write-Host $t } }
function NbFail([string]$t)    { throw [System.Exception]::new($t) }

# ---------------------------------------------------------------------------
# Prompting. Without a console to ask (or with -Yes) the default is used,
# as install.sh does when there is no terminal.
# ---------------------------------------------------------------------------
function NbRead([string]$prompt, [switch]$Secret) {
    try {
        if ($Secret) {
            $s = Read-Host -Prompt $prompt -AsSecureString
            $b = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($s)
            try { return [Runtime.InteropServices.Marshal]::PtrToStringBSTR($b) }
            finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($b) }
        }
        return Read-Host -Prompt $prompt
    } catch { return $null }
}

function NbAskYesNo([string]$prompt, [string]$default) {
    $hint = if ($default -eq 'y') { '[Y/n]' } else { '[y/N]' }
    if ($script:NbYes) { return ($default -eq 'y') }
    while ($true) {
        $r = NbRead "? $prompt $hint"
        if ($null -eq $r) { NbWarn "No console available; using default for: $prompt"; return ($default -eq 'y') }
        if ($r -eq '') { $r = $default }
        switch ($r.ToLower()) { { $_ -in 'y', 'yes' } { return $true } { $_ -in 'n', 'no' } { return $false } }
        NbWarn 'Please answer y or n.'
    }
}

function NbAskString([string]$prompt, [string]$default = '', [switch]$Secret) {
    if ($script:NbYes) { return $default }
    $hint = if ($Secret) { '(input hidden)' } elseif ($default) { "[$default]" } else { '' }
    $r = NbRead "? $prompt $hint" -Secret:$Secret
    if ($null -eq $r) {
        if (-not $default) { NbWarn "No console available; leaving blank: $prompt" }
        return $default
    }
    if ($r -eq '') { return $default }
    return $r
}

function NbAskChoice([string]$prompt, [string]$default, [string[]]$opts) {
    if ($script:NbYes) { return $default }
    while ($true) {
        Write-Host "? $prompt"
        for ($i = 0; $i -lt $opts.Count; $i++) { Write-Host ("   {0}) {1}" -f ($i + 1), $opts[$i]) }
        $r = NbRead "Choose [$default]"
        if ($null -eq $r) { NbWarn "No console available; using default for: $prompt"; return $default }
        if ($r -eq '') { $r = $default }
        if ($r -match '^\d+$' -and [int]$r -ge 1 -and [int]$r -le $opts.Count) { return $opts[[int]$r - 1] }
        $u = $r.ToUpper()
        if ($opts -contains $u) { return $u }
        NbWarn ("Please pick one of: " + ($opts -join ' '))
    }
}

# ---------------------------------------------------------------------------
# Prerequisites
# ---------------------------------------------------------------------------
function NbHave([string]$name) {
    # Skip the Microsoft Store stubs in WindowsApps (python.exe, python3.exe):
    # they open the Store instead of running anything.
    $c = Get-Command $name -CommandType Application -ErrorAction SilentlyContinue |
        Where-Object { $_.Source -notmatch '\\WindowsApps\\' } | Select-Object -First 1
    return $c
}

function NbRefreshPath {
    # Pick up what an installer just added, without opening a new window.
    $m = [Environment]::GetEnvironmentVariable('Path', 'Machine')
    $u = [Environment]::GetEnvironmentVariable('Path', 'User')
    $env:Path = (@($m, $u) | Where-Object { $_ }) -join ';'
    $cargoBin = Join-Path $env:USERPROFILE '.cargo\bin'
    if ((Test-Path $cargoBin) -and ($env:Path -notlike "*$cargoBin*")) { $env:Path = "$cargoBin;$env:Path" }
}

# Run a downloaded installer and wait for it. Start-Process, not &: an
# installer that needs admin rights then gets Windows' permission prompt
# instead of failing with "requires elevation". The official installers are
# downloaded directly rather than through winget, which not every Windows 10
# has (LTSC editions, Windows Sandbox, machines without App Installer).
function NbRunInstaller([string]$name, [string]$url, [string]$file, [string[]]$argv, [int[]]$okCodes = @(0)) {
    $path = Join-Path $env:TEMP $file
    NbInfo "Downloading $name"
    Invoke-WebRequest -UseBasicParsing -Uri $url -OutFile $path -ErrorAction Stop
    NbInfo "Installing $name (Windows may ask for permission)"
    $p = Start-Process -FilePath $path -ArgumentList $argv -Wait -PassThru -ErrorAction Stop
    Remove-Item $path -ErrorAction SilentlyContinue
    if ($okCodes -notcontains $p.ExitCode) { NbFail "The $name installer failed (exit code $($p.ExitCode))." }
    NbRefreshPath
}

function NbCheckGit {
    if (-not (NbHave 'git')) {
        NbWarn 'Git was not found.'
        if (-not $script:NbPrereqs -and -not (NbAskYesNo 'Install Git for Windows now?' 'y')) {
            NbFail 'Git is required. Install it from https://git-scm.com/download/win and re-run.'
        }
        # the newest Git for Windows release's 64-bit (or ARM64) installer
        $want = if ($env:PROCESSOR_ARCHITECTURE -eq 'ARM64') { '-arm64\.exe$' } else { '-64-bit\.exe$' }
        $rel = Invoke-RestMethod -UseBasicParsing -Uri 'https://api.github.com/repos/git-for-windows/git/releases/latest' -ErrorAction Stop
        $asset = $rel.assets | Where-Object { $_.name -match '^Git-.*' + $want } | Select-Object -First 1
        if (-not $asset) { NbFail 'Could not find the Git for Windows installer. Install it from https://git-scm.com/download/win and re-run.' }
        NbRunInstaller "Git for Windows $($rel.tag_name)" $asset.browser_download_url $asset.name @('/VERYSILENT', '/NORESTART', '/NOCANCEL', '/SP-', '/SUPPRESSMSGBOXES')
        if (-not (NbHave 'git')) { NbFail 'Git was installed but is not on PATH yet. Open a new PowerShell window and re-run.' }
    }
    NbOk ('git ' + ((& git --version) -replace '^git version ', ''))
}

function NbVsWithCpp {
    $vswhere = Join-Path ${env:ProgramFiles(x86)} 'Microsoft Visual Studio\Installer\vswhere.exe'
    if (-not (Test-Path $vswhere)) { return $null }
    $p = & $vswhere -latest -products * -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64 -property installationPath
    if ($p) { return ($p | Select-Object -First 1) }
    return $null
}

function NbCheckBuildTools {
    # Rust on Windows links with the MSVC linker from Visual Studio's C++ tools.
    $vs = NbVsWithCpp
    if ($vs) { NbOk "MSVC C++ build tools ($vs)"; return }
    NbWarn 'The MSVC C++ build tools (Visual Studio Build Tools, "Desktop development with C++") were not found.'
    if (-not $script:NbPrereqs -and -not (NbAskYesNo 'Install the Visual Studio Build Tools with the C++ workload now (a large download; Windows will ask for permission)?' 'y')) {
        NbFail 'The C++ build tools are required. Install them from https://visualstudio.microsoft.com/visual-cpp-build-tools/ ("Desktop development with C++") and re-run.'
    }
    # Microsoft's Build Tools bootstrapper; 3010 = done, a restart is recommended
    NbRunInstaller 'Visual Studio Build Tools (C++)' 'https://aka.ms/vs/17/release/vs_BuildTools.exe' 'vs_BuildTools.exe' `
        @('--quiet', '--wait', '--norestart', '--nocache', '--add', 'Microsoft.VisualStudio.Workload.VCTools', '--includeRecommended') @(0, 3010)
    if (-not (NbVsWithCpp)) { NbFail 'The build tools installer finished, but the C++ tools were not found. Install "Desktop development with C++" from the Visual Studio Installer and re-run.' }
    NbOk 'MSVC C++ build tools installed'
}

function NbCheckRust {
    NbRefreshPath
    if ((NbHave 'cargo') -and (NbHave 'rustc')) {
        NbOk ('Rust ' + ((& rustc --version) -split ' ')[1] + ' (cargo ' + ((& cargo --version) -split ' ')[1] + ')')
        return
    }
    NbWarn 'Rust (cargo/rustc) was not found.'
    if (-not $script:NbPrereqs -and -not (NbAskYesNo 'Install Rust now using rustup (https://rustup.rs)?' 'y')) {
        NbFail 'Rust is required to build Newbound.'
    }
    $arch = if ($env:PROCESSOR_ARCHITECTURE -eq 'ARM64') { 'aarch64' } else { 'x86_64' }
    $exe = Join-Path $env:TEMP 'rustup-init.exe'
    NbInfo "Downloading rustup-init ($arch)"
    Invoke-WebRequest -UseBasicParsing -Uri "https://win.rustup.rs/$arch" -OutFile $exe -ErrorAction Stop
    & $exe -y --profile minimal --default-host "$arch-pc-windows-msvc"
    if ($LASTEXITCODE -ne 0) { NbFail "rustup-init failed (exit code $LASTEXITCODE)." }
    Remove-Item $exe -ErrorAction SilentlyContinue
    NbRefreshPath
    if (-not (NbHave 'cargo')) { NbFail 'Rust was installed but cargo is not on PATH yet. Open a new PowerShell window and re-run.' }
    NbOk ('Installed Rust ' + ((& rustc --version) -split ' ')[1])
}

# Sets $script:PyExe, PyHome, PyVersion, PyDevOk
function NbDetectPython {
    $script:PyExe = $null; $script:PyHome = $null; $script:PyVersion = $null; $script:PyDevOk = $false
    # Single quotes only inside the Python: Windows PowerShell 5.1 mangles
    # double quotes embedded in an argument it passes to a program.
    $probe = "import sys,os,glob,sysconfig; print(sys.executable); print(sys.base_prefix); print(sys.version.split()[0]); " +
             "inc=os.path.isfile(os.path.join(sysconfig.get_paths().get('include') or '','Python.h')); " +
             "lib=bool(glob.glob(os.path.join(sys.base_prefix,'libs','python3*.lib'))); print(1 if inc and lib else 0)"
    $tries = @()
    if (NbHave 'py') { $tries += , @('py', '-3') }
    if (NbHave 'python') { $tries += , @('python') }
    foreach ($t in $tries) {
        $cmd = $t[0]; $pre = @($t | Select-Object -Skip 1)
        $out = & $cmd @pre -c $probe 2>$null
        if ($LASTEXITCODE -eq 0 -and $out -and @($out).Count -ge 4) {
            $o = @($out)
            $script:PyExe = $o[0]; $script:PyHome = $o[1]; $script:PyVersion = $o[2]; $script:PyDevOk = ($o[3] -eq '1')
            return
        }
    }
}

# ---------------------------------------------------------------------------
# Build options and LLM questions (the same as install.sh)
# ---------------------------------------------------------------------------
function NbChooseFeatures {
    NbSection 'Build options'
    $script:Features = @()
    if ($script:OptSerde -eq '') { $script:OptSerde = if (NbAskYesNo 'Enable serde for JSON support (serde_support)?' 'y') { 'yes' } else { 'no' } }
    if ($script:OptSerde -eq 'yes') { $script:Features += 'serde_support' }

    NbDetectPython
    $default = 'n'
    if ($script:PyExe) {
        NbOk "Python $($script:PyVersion) found at $($script:PyExe)"
        if ($script:PyDevOk) { $default = 'y' }
        else { NbWarn 'Python headers or libs\python3*.lib not found; the Python runtime may not build. The python.org installer includes them.' }
    } else {
        NbInfo 'Python 3 was not found on this system (the python.org installer is the one to use).'
    }
    if ($script:OptPython -eq '') { $script:OptPython = if (NbAskYesNo 'Enable the Python runtime (python_runtime)?' $default) { 'yes' } else { 'no' } }
    if ($script:OptPython -eq 'yes') {
        if (-not $script:PyExe) { NbWarn 'Python runtime selected but Python 3 is not installed; the build will likely fail.' }
        $script:Features += 'python_runtime'
        if ($script:PyExe) {
            $env:PYO3_PYTHON = $script:PyExe
            # the server loads python3xx.dll at run time: put Python's folder first on PATH
            $env:Path = "$($script:PyHome);$env:Path"
        }
        # Let pyo3 build against a Python newer than it explicitly supports.
        $env:PYO3_USE_ABI3_FORWARD_COMPATIBILITY = '1'
    }
}

# A required LLM answer left blank is not a reason to stop: Enter on an empty
# prompt means "later". Note it, carry on, and the summary repeats it with
# the file to edit.
function NbLater([string]$setting, [string]$what) {
    $script:NbLaterItems += "$setting  ($what)"
    NbWarn "No $what given; add $setting to runtime\agent\botd.properties later, then restart newbound."
}

function NbChooseLlm {
    NbSection 'LLM configuration'
    NbInfo 'newbound-agent talks to an LLM through the LLM= arm in botd.properties.'
    $providers = @('VLLM', 'OPENAI', 'ANTHROPIC', 'GEMINI', 'OLLAMA', 'NONE')
    if ($script:OptLlm) {
        if ($providers -notcontains $script:OptLlm) { NbFail "Unknown -Llm provider '$($script:OptLlm)' (VLLM | OPENAI | ANTHROPIC | GEMINI | OLLAMA | NONE)" }
    } else {
        $script:OptLlm = NbAskChoice 'Which LLM should the agent use?' 'OLLAMA' $providers
    }
    if ($script:OptLlm -eq 'NONE') { NbInfo 'Skipping LLM setup; configure botd.properties later.'; return }

    switch ($script:OptLlm) {
        'VLLM' {
            NbInfo 'vLLM serves an OpenAI-compatible endpoint (often on your own hardware).'
            if (-not $script:OptUrl)   { $script:OptUrl = NbAskString 'vLLM endpoint URL?' 'http://127.0.0.1:8000/v1/chat/completions' }
            if (-not $script:OptModel) { $script:OptModel = NbAskString 'Model name (as the server reports it)?' '' }
            if (-not $script:OptModel) { NbLater 'VLLM_MODEL' 'model name' }
            if ($null -eq $script:OptKey) {
                $script:OptKey = ''
                if (NbAskYesNo 'Does this server require an API key (-ApiKey)?' 'n') { $script:OptKey = NbAskString 'API key?' '' -Secret }
            }
        }
        'OPENAI' {
            NbInfo 'OpenAI proper, or any OpenAI-compatible endpoint (LM Studio, llama.cpp, Groq, OpenRouter, Moonshot, ...).'
            if (-not $script:OptUrl -and -not (NbAskYesNo 'Use the official api.openai.com endpoint?' 'y')) {
                $script:OptUrl = NbAskString 'Endpoint URL?' 'http://127.0.0.1:1234/v1/chat/completions'
            }
            if (-not $script:OptModel) { $script:OptModel = NbAskString 'Model name?' 'gpt-4o-mini' }
            if (-not $script:OptModel) { NbLater 'OPENAI_MODEL' 'model name' }
            if ($null -eq $script:OptKey) {
                if (-not $script:OptUrl) {
                    $script:OptKey = NbAskString 'OpenAI API key?' '' -Secret
                    if (-not $script:OptKey) { NbLater 'OPENAI_KEY' 'OpenAI API key' }
                } else {
                    $script:OptKey = NbAskString 'API key (leave blank if the endpoint is keyless)?' '' -Secret
                }
            }
        }
        'ANTHROPIC' {
            NbInfo "Anthropic's native Messages API."
            if (-not $script:OptModel) { $script:OptModel = NbAskString 'Model?' 'claude-opus-5' }
            if ($null -eq $script:OptKey) { $script:OptKey = NbAskString 'Anthropic API key (x-api-key)?' '' -Secret }
            if (-not $script:OptKey) { NbLater 'ANTHROPIC_KEY' 'Anthropic API key' }
            $script:OptEffort = NbAskString 'Effort for thinking models (low|medium|high|xhigh; blank for default)?' ''
        }
        'GEMINI' {
            NbInfo "Google's native generateContent API."
            if (-not $script:OptModel) { $script:OptModel = NbAskString 'Model?' 'gemini-3.6-flash' }
            if ($null -eq $script:OptKey) { $script:OptKey = NbAskString 'Gemini API key?' '' -Secret }
            if (-not $script:OptKey) { NbLater 'GEMINI_KEY' 'Gemini API key' }
        }
        'OLLAMA' {
            NbInfo 'Ollama running locally (or a hosted Ollama with a key).'
            if (-not $script:OptUrl)   { $script:OptUrl = NbAskString 'Ollama URL?' 'http://127.0.0.1:11434/api/chat' }
            if (-not $script:OptModel) { $script:OptModel = NbAskString 'Model (e.g. llama3.1, qwen3)?' '' }
            if (-not $script:OptModel) { NbLater 'OLLAMA_MODEL' 'model name' }
            $script:OptKeepAlive = NbAskString 'Keep the model resident (e.g. 5m; blank = unload after each call)?' ''
            if ($null -eq $script:OptKey) {
                $script:OptKey = ''
                if ($script:OptUrl -notlike 'http://127.0.0.1*' -and $script:OptUrl -notlike 'http://localhost*') {
                    $script:OptKey = NbAskString 'Hosted Ollama API key (blank if none)?' '' -Secret
                }
            }
        }
    }
    NbOk "LLM: $($script:OptLlm)  model: $(if ($script:OptModel) { $script:OptModel } else { '(add later)' })"
}

# ---------------------------------------------------------------------------
# Installation steps
# ---------------------------------------------------------------------------
function NbGit([string[]]$a) {
    & git @a
    if ($LASTEXITCODE -ne 0) { NbFail "git $($a -join ' ') failed (exit code $LASTEXITCODE)." }
}

function NbCloneOrUpdate([string]$url, [string]$dest, [string[]]$regenerated = @()) {
    $name = Split-Path $dest -Leaf
    if (Test-Path (Join-Path $dest '.git')) {
        NbInfo "$name already cloned; pulling latest changes"
        # Files this installer writes itself would block a pull; they are rewritten below.
        foreach ($f in $regenerated) {
            & git -C $dest ls-files --error-unmatch $f *> $null
            if ($LASTEXITCODE -eq 0) { & git -C $dest checkout -- $f }
        }
        & git -C $dest pull --ff-only
        if ($LASTEXITCODE -ne 0) { NbWarn "Could not fast-forward $name; using the existing checkout." }
    } elseif (Test-Path $dest) {
        NbFail "$dest exists but is not a git checkout. Move it aside and re-run."
    } else {
        NbInfo "Cloning $url"
        # LF line endings, as on Linux and macOS: the store and the generated
        # sources are shared with them, and Git for Windows would convert.
        NbGit @('clone', '-c', 'core.autocrlf=false', $url, $dest)
    }
    NbOk "$name ready"
}

function NbMakeLink([string]$target, [string]$link) {
    # A junction: unlike a symbolic link it needs neither admin rights nor
    # Developer Mode. Newbound itself links imported libraries the same way.
    $item = Get-Item -LiteralPath $link -Force -ErrorAction SilentlyContinue
    if ($item) {
        if ($item.Attributes -band [IO.FileAttributes]::ReparsePoint) { [IO.Directory]::Delete($link) }
        else { NbFail "$link exists and is not a link. Remove it and re-run." }
    }
    New-Item -ItemType Junction -Path $link -Target $target -ErrorAction Stop | Out-Null
    NbOk ("Linked " + (Split-Path (Split-Path $link -Parent) -Leaf) + '\' + (Split-Path $link -Leaf) + " -> $target")
}

function NbInstallNewbound {
    NbSection "Installing Newbound into $($script:InstallDir)"
    $parent = Split-Path $script:InstallDir -Parent
    if ($parent -and -not (Test-Path $parent)) { New-Item -ItemType Directory -Path $parent -ErrorAction Stop | Out-Null }
    NbCloneOrUpdate $script:RepoUrl $script:InstallDir @('newbound.cmd')
    if (-not $script:WithAgent) { return }

    $repos = Join-Path $script:InstallDir 'repositories'
    if (-not (Test-Path $repos)) { New-Item -ItemType Directory -Path $repos -ErrorAction Stop | Out-Null }
    $agentRepo = Join-Path $repos 'newbound-agent'
    NbCloneOrUpdate $script:AgentRepoUrl $agentRepo

    if (-not (Test-Path (Join-Path $agentRepo 'agent'))) { NbFail "newbound-agent is missing its 'agent' directory; the repository layout may have changed." }
    if (-not (Test-Path (Join-Path $agentRepo 'data\agent'))) { NbFail "newbound-agent is missing 'data\agent'; the repository layout may have changed." }

    $data = Join-Path $script:InstallDir 'data'
    if (-not (Test-Path $data)) { New-Item -ItemType Directory -Path $data -ErrorAction Stop | Out-Null }
    NbMakeLink (Join-Path $agentRepo 'agent') (Join-Path $script:InstallDir 'agent')
    NbMakeLink (Join-Path $agentRepo 'data\agent') (Join-Path $data 'agent')
}

function NbCargoArgs {
    $a = @('run', '--release')
    if ($script:Features.Count -gt 0) { $a += ('--features=' + ($script:Features -join ',')) }
    return $a
}

function NbParkExe {
    # A running newbound.exe is locked and cargo could not replace it.
    # Windows allows renaming it: move each image aside and put a copy
    # (timestamp kept) back, so an unchanged build stays fresh. cargo links
    # into build\newbound\<hash>\out\ (deps\ before cargo 1.100) and
    # hard-links the result to target\release\; a hard link shares the
    # lock, so every name of the image moves.
    $rel = Join-Path $script:InstallDir 'target\release'
    if (-not (Test-Path $rel)) { return }
    $images = @(Join-Path $rel 'newbound.exe')
    $images += @(Get-ChildItem (Join-Path $rel 'deps\newbound-*.exe') -ErrorAction SilentlyContinue | ForEach-Object { $_.FullName })
    $images += @(Get-ChildItem (Join-Path $rel 'build\newbound') -Directory -ErrorAction SilentlyContinue | ForEach-Object { Join-Path $_.FullName 'out\newbound.exe' })
    foreach ($exe in $images) {
        if (-not (Test-Path -LiteralPath $exe)) { continue }
        Get-ChildItem "$exe.old-*" -ErrorAction SilentlyContinue | Remove-Item -ErrorAction SilentlyContinue
        $park = "$exe.old-installer-" + [guid]::NewGuid().ToString('N').Substring(0, 8)
        try { Move-Item -LiteralPath $exe -Destination $park -ErrorAction Stop; Copy-Item -LiteralPath $park -Destination $exe } catch { }
    }
}

function NbBuild {
    NbSection 'Building Newbound'
    $a = NbCargoArgs
    NbInfo ('Features: ' + $(if ($script:Features.Count) { $script:Features -join ',' } else { '(none)' }))
    Push-Location $script:InstallDir
    try {
        foreach ($step in 'rebuild', 'recompile') {
            NbParkExe
            NbInfo ("cargo " + ($a -join ' ') + " $step")
            & cargo @a $step
            # recompile exits 1 when some library crate did not build (one that
            # cannot build on Windows, say); cargo itself failing to build
            # Newbound is 101. The libraries that built are in place, and
            # Newbound retries the rest when it starts (newbound heal).
            if ($step -eq 'recompile' -and $LASTEXITCODE -eq 1) {
                NbWarn 'Some library crates did not build (above); the rest are in place. Newbound retries them when it starts, or run: newbound heal'
                continue
            }
            if ($LASTEXITCODE -ne 0) { NbFail "cargo $($a -join ' ') $step failed (exit code $LASTEXITCODE)." }
            NbOk "$((Get-Culture).TextInfo.ToTitleCase($step)) complete"
        }
    } finally { Pop-Location }
}

function NbRepoName([string]$url) {
    # The name dev.github.import gives a repository on disk: its URL's last
    # segment without .git.
    return ($url.Trim().TrimEnd('/') -split '/')[-1] -replace '\.git$', ''
}

function NbExec([string]$lib, [string]$ctl, [string]$cmd, [hashtable]$params) {
    # newbound exec <lib> <ctl> <cmd> <json>, from the install directory. Windows
    # PowerShell 5.1 (and 7's Legacy mode) drop the quotes inside a native
    # command's argument unless they are escaped.
    $json = $params | ConvertTo-Json -Compress
    $legacy = $PSVersionTable.PSVersion -lt [version]'7.3' -or $PSNativeCommandArgumentPassing -eq 'Legacy'
    if ($legacy) { $json = $json -replace '"', '\"' }
    $exe = Join-Path $script:InstallDir 'target\release\newbound.exe'
    Push-Location $script:InstallDir
    try { $out = & $exe exec $lib $ctl $cmd $json 2>&1 | ForEach-Object { "$_" } }
    finally { Pop-Location }
    return ,@($out)
}

function NbImportRepos {
    if ($script:ImportUrls.Count -eq 0) { return }
    NbSection 'Importing library repositories'
    $failed = 0
    foreach ($url in $script:ImportUrls) {
        $name = NbRepoName $url
        if (Test-Path (Join-Path $script:InstallDir "repositories\$name\.git")) {
            NbInfo "Updating $name"
            $out = NbExec 'dev' 'github' 'update' @{ lib = $name }
        } else {
            NbInfo "Importing $url"
            $out = NbExec 'dev' 'github' 'import' @{ url = $url }
        }
        # The answer is the last line; the build output before it is noise
        # unless something failed.
        $answer = ($out | Where-Object { $_ -match '\S' } | Select-Object -Last 1)
        if ($answer -match 'ERROR|"status":"err"') {
            $failed++
            $out | Select-Object -Last 25 | ForEach-Object { Write-Host "    $_" }
            NbWarn "$name did not install cleanly (above); the rest carry on."
        } else {
            NbOk "$name ready"
        }
    }
    if ($failed) { NbWarn "$failed repositor$(if ($failed -eq 1) { 'y' } else { 'ies' }) had problems; re-run the installer, or use the dev app's GitHub panel, to try again." }
}

function NbWriteUtf8([string]$path, [string]$text) {
    # UTF-8 without a BOM: Windows PowerShell 5.1's own encodings add one,
    # and it would glue itself to the first key.
    [IO.File]::WriteAllText($path, $text, (New-Object System.Text.UTF8Encoding $false))
}

# Write runtime\agent\botd.properties from the answers collected in NbChooseLlm.
# Never clobber an existing file unless every setting came from flags (-Yes).
function NbWriteBotd {
    if (-not $script:OptLlm -or $script:OptLlm -eq 'NONE') { return }
    NbSection 'Writing agent LLM configuration'
    $dir = Join-Path $script:InstallDir 'runtime\agent'
    $file = Join-Path $dir 'botd.properties'
    if (-not (Test-Path $dir)) { New-Item -ItemType Directory -Path $dir -ErrorAction Stop | Out-Null }
    if ((Test-Path $file) -and -not $script:NbYes) {
        NbWarn "$file already exists."
        if (-not (NbAskYesNo 'Overwrite it with the settings you just gave?' 'y')) {
            NbInfo 'Keeping existing botd.properties; your new answers were not written.'
            return
        }
    }
    $k = $script:OptKey
    # A required value left blank is written as a commented placeholder, so
    # the file shows exactly what is missing.
    function NbReq([string]$name, [string]$v) { if ($v) { "$name=$v" } else { "# $name=   <- fill this in, then restart newbound" } }
    $l = @(
        '# newbound-agent LLM configuration',
        "# Generated by the installer on $(Get-Date -Format yyyy-MM-dd).",
        '# agent.llm.chat_llm reads LLM= to pick a provider arm; the <ARM>_* keys',
        '# below feed it. Edit and restart newbound to change providers.',
        '',
        "LLM=$($script:OptLlm)"
    )
    switch ($script:OptLlm) {
        'VLLM'      { $l += "VLLM_URL=$($script:OptUrl)"; $l += (NbReq 'VLLM_MODEL' $script:OptModel); if ($k) { $l += "VLLM_KEY=$k" } }
        'OPENAI'    { if ($script:OptUrl) { $l += "OPENAI_URL=$($script:OptUrl)" }; $l += (NbReq 'OPENAI_MODEL' $script:OptModel); if ($k) { $l += "OPENAI_KEY=$k" } elseif (-not $script:OptUrl) { $l += (NbReq 'OPENAI_KEY' '') } }
        'ANTHROPIC' { $l += "ANTHROPIC_MODEL=$($script:OptModel)"; $l += (NbReq 'ANTHROPIC_KEY' $k); if ($script:OptEffort) { $l += "ANTHROPIC_EFFORT=$($script:OptEffort)" } }
        'GEMINI'    { $l += "GEMINI_MODEL=$($script:OptModel)"; $l += (NbReq 'GEMINI_KEY' $k) }
        'OLLAMA'    { $l += "OLLAMA_URL=$($script:OptUrl)"; $l += (NbReq 'OLLAMA_MODEL' $script:OptModel); if ($k) { $l += "OLLAMA_KEY=$k" }; if ($script:OptKeepAlive) { $l += "OLLAMA_KEEP_ALIVE=$($script:OptKeepAlive)" } }
    }
    $l += '', '# Shared tuning (read by every arm)', 'LLM_MAX_TOKENS=8192', 'LLM_TEMPERATURE=0.2'
    NbWriteUtf8 $file (($l -join "`n") + "`n")
    # The counterpart of chmod 600: drop inherited access, leave only you.
    $me = [Security.Principal.WindowsIdentity]::GetCurrent().Name
    & icacls $file /inheritance:r /grant:r "${me}:F" *> $null
    if ($LASTEXITCODE -eq 0) { NbOk "Wrote $file (readable only by $me)" }
    else { NbWarn "Wrote $file, but could not restrict its permissions; it holds API keys." }
}

function NbWriteLauncher {
    NbSection 'Writing launcher script'
    $launcher = Join-Path $script:InstallDir 'newbound.cmd'
    $run = 'cargo ' + ((NbCargoArgs) -join ' ') + ' %*'
    $l = @(
        '@echo off',
        'rem Launches Newbound with the features chosen at install time.',
        "rem Generated by the Newbound installer on $(Get-Date -Format yyyy-MM-dd); re-run the installer to change features.",
        'setlocal',
        'cd /d "%~dp0"'
    )
    if ($script:OptPython -eq 'yes') {
        $l += 'set PYO3_USE_ABI3_FORWARD_COMPATIBILITY=1'
        if ($script:PyExe) {
            $l += "set ""PYO3_PYTHON=$($script:PyExe)"""
            $l += "set ""PATH=$($script:PyHome);%PATH%"""
        }
    }
    $l += @(
        'rem A running newbound.exe is locked: move each name of the image aside',
        'rem (cargo hard-links target\release\newbound.exe to its build output)',
        'rem and put an unlocked copy back, so cargo can relink it.',
        'set "REL=target\release"',
        'if not exist "%REL%" goto run',
        'call :park "%REL%\newbound.exe"',
        'for %%F in ("%REL%\deps\newbound-*.exe") do call :park "%%~F"',
        'for /d %%D in ("%REL%\build\newbound\*") do call :park "%%~D\out\newbound.exe"',
        'goto run',
        '',
        ':park',
        'if not exist "%~1" goto :eof',
        'del /q "%~1.old-*" >nul 2>&1',
        'set "PARK=%~1.old-launcher-%RANDOM%%RANDOM%"',
        'move /y "%~1" "%PARK%" >nul 2>&1 || goto :eof',
        'copy /y "%PARK%" "%~1" >nul',
        'goto :eof',
        '',
        ':run',
        $run
    )
    # CRLF: cmd can mis-find goto labels in LF-only batch files.
    NbWriteUtf8 $launcher (($l -join "`r`n") + "`r`n")
    NbOk "Wrote $launcher"
}

function NbSummary {
    $features = if ($script:Features.Count) { $script:Features -join ',' } else { 'none' }
    NbSection 'Newbound installed successfully'
    Write-Host "  Location:  $($script:InstallDir)"
    Write-Host "  Features:  $features"
    if ($script:ImportUrls.Count) { Write-Host ("  Imported:  " + (($script:ImportUrls | ForEach-Object { NbRepoName $_ }) -join ', ')) }
    if ($script:OptLlm -and $script:OptLlm -ne 'NONE') {
        Write-Host "  LLM:       $($script:OptLlm) ($(if ($script:OptModel) { $script:OptModel } else { 'model not set' }))"
        Write-Host "  Config:    $(Join-Path $script:InstallDir 'runtime\agent\botd.properties')"
    }
    Write-Host ''
    Write-Host '  To start Newbound:'
    Write-Host "    & '$(Join-Path $script:InstallDir 'newbound.cmd')'"
    Write-Host "  (runs: cargo $((NbCargoArgs) -join ' '))"
    Write-Host ''
    Write-Host '  On first start Windows Firewall asks whether newbound.exe may accept'
    Write-Host '  connections: allow it so peers on your network can find this one.'
    if ($script:NbLaterItems.Count) {
        Write-Host ''
        NbWarn 'The agent cannot chat until you add, in botd.properties above:'
        foreach ($i in $script:NbLaterItems) { Write-Host "      $i" }
        Write-Host '    then restart newbound.'
    } elseif ($script:OptLlm -and $script:OptLlm -ne 'NONE') {
        Write-Host '  Then open the Agent app and start chatting - the LLM settings are already in place.'
    }
    if (-not $script:WithAgent -and $script:ImportUrls.Count -eq 0) {
        Write-Host '  Add libraries from the dev app (GitHub), or re-run with -Import <repository URL>.'
    }
    Write-Host '  If cargo is not found in a new window, open a new PowerShell window (rustup updates PATH for new ones).'
    Write-Host ''
}

# ---------------------------------------------------------------------------
# Main
# ---------------------------------------------------------------------------
function Invoke-NewboundInstall {
    # Local to this function, not your session. Not 'Stop': Windows PowerShell
    # 5.1 can turn a native tool's stderr (git and cargo progress) into a
    # terminating error. Every native command's exit code is checked instead,
    # and the cmdlets that must not fail quietly carry -ErrorAction Stop.
    $ErrorActionPreference = 'Continue'
    $ProgressPreference = 'SilentlyContinue'
    # Windows PowerShell 5.1 can default to old TLS versions for downloads.
    [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12

    Write-Host $(if ($script:WithAgent) { 'Newbound installer - Newbound + newbound-agent (Windows)' } else { 'Newbound installer (Windows)' })

    NbSection 'Checking prerequisites'
    if ($env:OS -ne 'Windows_NT') { NbWarn 'This is the Windows installer; on Linux and macOS use install.sh.' }
    NbCheckGit
    NbCheckBuildTools
    NbCheckRust

    NbChooseFeatures
    if ($script:WithAgent) { NbChooseLlm }

    NbSection 'Ready to install'
    Write-Host "  Directory: $($script:InstallDir)"
    Write-Host ('  Features:  ' + $(if ($script:Features.Count) { $script:Features -join ' ' } else { 'none' }))
    if (-not $script:WithAgent) { Write-Host '  Agent:     not installed (-CoreOnly)' }
    elseif ($script:OptLlm -and $script:OptLlm -ne 'NONE') { Write-Host "  LLM:       $($script:OptLlm)  model: $(if ($script:OptModel) { $script:OptModel } else { '(add later)' })" }
    else { Write-Host '  LLM:       (configure later in runtime\agent\botd.properties)' }
    if ($script:ImportUrls.Count) { Write-Host ("  Import:    " + ($script:ImportUrls -join ' ')) }
    if (-not (NbAskYesNo 'Proceed?' 'y')) { NbInfo 'Cancelled. No changes made.'; return $true }

    NbInstallNewbound
    NbBuild
    NbImportRepos
    NbWriteBotd
    NbWriteLauncher
    NbSummary
    return $true
}

$script:NbColor = -not $NoColor -and -not $env:NO_COLOR
if ($Help) {
    Write-Host @'
Newbound installer for Windows

  irm https://newbound.com/install.ps1 | iex
  & ([scriptblock]::Create((irm https://newbound.com/install.ps1))) -Llm OLLAMA -Model qwen3 -Yes

Options: -Dir DIR  -Serde|-NoSerde  -Python|-NoPython  -InstallPrereqs
         -CoreOnly  -Import URL[,URL...]
         -Llm VLLM|OPENAI|ANTHROPIC|GEMINI|OLLAMA|NONE  -OpenAIUrl URL  -Model M
         -ApiKey KEY  -NoApiKey  -Yes  -NoColor  -Help
Environment: NEWBOUND_DIR, NEWBOUND_REPO, NEWBOUND_AGENT_REPO
'@
} else {
    # Options into script variables (in `irm | iex` these live in your
    # session's scope; their names start with Opt/Nb to stay out of the way).
    $script:NbYes = [bool]$Yes
    $script:NbPrereqs = [bool]$InstallPrereqs
    $script:OptSerde = if ($Serde) { 'yes' } elseif ($NoSerde) { 'no' } else { '' }
    $script:OptPython = if ($Python) { 'yes' } elseif ($NoPython) { 'no' } else { '' }
    $script:OptLlm = $Llm.ToUpper()
    $script:OptUrl = $OpenAIUrl
    if ($OpenAIUrl) { $script:OptLlm = 'OPENAI' }
    $script:OptModel = $Model
    $script:OptKey = if ($NoApiKey) { '' } elseif ($ApiKey) { $ApiKey } else { $null }
    $script:OptEffort = ''; $script:OptKeepAlive = ''
    $script:NbLaterItems = @()
    $script:Features = @()
    $script:RepoUrl = if ($env:NEWBOUND_REPO) { $env:NEWBOUND_REPO } else { 'https://github.com/mraiser/newbound.git' }
    # -Import a,b and -Import a -Import b both arrive here; commas inside one
    # string (a quoted list) are split too.
    $script:ImportUrls = @($Import | ForEach-Object { $_ -split ',' } | ForEach-Object { $_.Trim() } | Where-Object { $_ })
    # The agent comes in by -Import too: then the built-in agent step would
    # collide with it ("already a Library named agent").
    $script:WithAgent = -not $CoreOnly -and -not ($script:ImportUrls | Where-Object { (NbRepoName $_) -eq 'newbound-agent' })
    if (-not $script:WithAgent) { $script:OptLlm = '' }
    $script:AgentRepoUrl = if ($env:NEWBOUND_AGENT_REPO) { $env:NEWBOUND_AGENT_REPO } else { 'https://github.com/mraiser/newbound-agent.git' }
    $d = if ($Dir) { $Dir } elseif ($env:NEWBOUND_DIR) { $env:NEWBOUND_DIR } else { Join-Path (Get-Location).Path 'newbound' }
    $script:InstallDir = [IO.Path]::GetFullPath($(if ([IO.Path]::IsPathRooted($d)) { $d } else { Join-Path (Get-Location).Path $d }))

    $nbOk = $false
    try { $nbOk = Invoke-NewboundInstall }
    catch {
        NbErr "Installation failed: $($_.Exception.Message)"
        NbErr 'Fix the problem above and re-run the installer; completed steps are skipped.'
    }
    # Only a script run as a file may set an exit code; under `irm | iex`
    # exit would close your PowerShell window.
    if (-not $nbOk -and $PSCommandPath) { exit 1 }
}
