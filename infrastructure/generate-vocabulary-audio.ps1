# Generate the pronunciation samples for the local lexicon with an installed English voice and FFmpeg.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Speech
$vocabulary = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '../backend/DailyEnglish.Api/Vocabulary')).ProviderPath
$media = Join-Path $vocabulary 'Media'
New-Item -ItemType Directory -Path $media -Force | Out-Null
$lexicon = Get-Content -LiteralPath (Join-Path $vocabulary 'VocabularyLexicon.cs') -Raw -Encoding UTF8
$lemmas = [regex]::Matches($lexicon, '\bnew\("([a-z]+)",') | ForEach-Object { $_.Groups[1].Value }
if (-not $lemmas) { throw 'No vocabulary lemmas found.' }
$synth = [System.Speech.Synthesis.SpeechSynthesizer]::new()
$synth.SelectVoice('Microsoft Zira Desktop')
$synth.Rate = -1
$wave = Join-Path ([IO.Path]::GetTempPath()) ("dailyenglish-vocab-" + [guid]::NewGuid() + '.wav')
try {
    foreach ($lemma in $lemmas) {
        $synth.SetOutputToWaveFile($wave)
        $synth.Speak($lemma)
        $synth.SetOutputToNull()
        & ffmpeg -nostdin -hide_banner -loglevel error -y -i $wave -ac 1 -ar 22050 -c:a libmp3lame -b:a 40k (Join-Path $media "$lemma.mp3")
        if ($LASTEXITCODE -ne 0) { throw "FFmpeg could not encode $lemma." }
    }
} finally {
    $synth.Dispose()
    if (Test-Path -LiteralPath $wave) { Remove-Item -LiteralPath $wave }
}
