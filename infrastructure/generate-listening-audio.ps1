# Rebuild the original local samples from the script that also supplies the transcript.
param([ValidateSet('toeic', 'ielts', 'toeic-full')][string]$Exam = 'toeic')

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Speech
$media = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '../backend/DailyEnglish.Api/Catalog/Media/Listening')).ProviderPath
$manifest = switch ($Exam) {
    'ielts' { 'ielts-samples.json' }
    'toeic-full' { 'toeic-full-listening.json' }
    default { 'samples.json' }
}
$samples = Get-Content -LiteralPath (Join-Path $media $manifest) -Raw | ConvertFrom-Json
$english = [Globalization.CultureInfo]::GetCultureInfo('en-US')
$speech = [System.Speech.Synthesis.SpeechSynthesizer]::new()
$speech.Rate = -1
try {
    foreach ($sample in $samples) {
        $id = ([guid]$sample.clipId).ToString()
        $wave = Join-Path ([IO.Path]::GetTempPath()) ("dailyenglish-" + [guid]::NewGuid() + '.wav')
        try {
            $prompt = [System.Speech.Synthesis.PromptBuilder]::new($english)
            foreach ($line in $sample.lines) {
                $voice = if ($line.speaker -eq 'Speaker 2') { 'Microsoft David Desktop' } else { 'Microsoft Zira Desktop' }
                $prompt.StartVoice($voice)
                $prompt.AppendText($line.text)
                $prompt.EndVoice()
                $prompt.AppendBreak([timespan]::FromMilliseconds(600))
            }
            $speech.SetOutputToWaveFile($wave)
            $speech.Speak($prompt)
            $speech.SetOutputToNull()
            & ffmpeg -nostdin -hide_banner -loglevel error -y -i $wave -c:a libmp3lame -b:a 64k (Join-Path $media "$id.mp3")
            if ($LASTEXITCODE -ne 0) { throw "FFmpeg could not encode listening clip $id." }
        } finally {
            $speech.SetOutputToNull()
            if (Test-Path -LiteralPath $wave) { Remove-Item -LiteralPath $wave }
        }
    }
} finally {
    $speech.Dispose()
}
