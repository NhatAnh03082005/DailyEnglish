# Generate the pronunciation samples for the local lexicon with an installed English voice and FFmpeg.
param([string] $LemmaPath)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Speech
$vocabulary = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '../backend/DailyEnglish.Api/Vocabulary')).ProviderPath
$media = Join-Path $vocabulary 'Media'
New-Item -ItemType Directory -Path $media -Force | Out-Null
$lemmas = if ($LemmaPath) {
    Get-Content -LiteralPath $LemmaPath -Encoding UTF8 | Sort-Object -Unique
} else {
    $lexicon = Get-Content -LiteralPath (Join-Path $vocabulary 'VocabularyLexicon.cs') -Raw -Encoding UTF8
    [regex]::Matches($lexicon, '\bnew\("([a-z]+)",') | ForEach-Object { $_.Groups[1].Value }
}
if (-not $lemmas) { throw 'No vocabulary lemmas found.' }
if ($lemmas | Where-Object { $_ -cnotmatch '^[a-z]+(?:[ -][a-z]+)*$' -or $_.Length -gt 100 }) {
    throw 'The lemma list contains an invalid file name.'
}
$synth = [System.Speech.Synthesis.SpeechSynthesizer]::new()
$synth.SelectVoice('Microsoft Zira Desktop')
$synth.Rate = -1
$wave = Join-Path ([IO.Path]::GetTempPath()) ("dailyenglish-vocab-" + [guid]::NewGuid() + '.wav')
$encoded = Join-Path $media ("dailyenglish-vocab-" + [guid]::NewGuid() + '.tmp')
$written = 0
try {
    foreach ($lemma in $lemmas) {
        $destination = Join-Path $media "$lemma.mp3"
        if ($LemmaPath -and (Test-Path -LiteralPath $destination -PathType Leaf)) { continue }
        $synth.SetOutputToWaveFile($wave)
        $synth.Speak($lemma)
        $synth.SetOutputToNull()
        & ffmpeg -nostdin -hide_banner -loglevel error -y -i $wave -ac 1 -ar 22050 -c:a libmp3lame -b:a 40k -f mp3 $encoded
        if ($LASTEXITCODE -ne 0) { throw "FFmpeg could not encode $lemma." }
        Move-Item -LiteralPath $encoded -Destination $destination -Force
        $written++
    }
} finally {
    $synth.Dispose()
    if (Test-Path -LiteralPath $wave) { Remove-Item -LiteralPath $wave }
    if (Test-Path -LiteralPath $encoded) { Remove-Item -LiteralPath $encoded }
}
Write-Output "Generated $written pronunciation files."
