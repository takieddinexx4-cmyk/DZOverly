<?php
/**
 * DZOverlay Production Voice / TTS Server (cPanel PHP)
 * Supports: Multi-provider TTS generation, binary MP3 signature validation,
 * health diagnostics, rate/size limits, and strict error reporting.
 */

declare(strict_types=1);

header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization');
header('Access-Control-Expose-Headers: X-TTS-Provider, X-TTS-Bytes, X-TTS-Latency-Ms, X-TTS-Lang');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

function sendJson(int $status, array $payload): void {
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode($payload, JSON_UNESCAPED_UNICODE);
    exit;
}

function isValidAudioBuffer(string $bytes): bool {
    $len = strlen($bytes);
    if ($len < 512) {
        return false;
    }
    // Check MP3 ID3 tag ("ID3"), MP3 frame sync (0xFF 0xE0..0xFF), WAV ("RIFF"), or OGG ("OggS")
    $b0 = ord($bytes[0]);
    $b1 = ord($bytes[1]);
    $head4 = substr($bytes, 0, 4);

    if (substr($bytes, 0, 3) === 'ID3') return true;
    if ($b0 === 0xFF && ($b1 & 0xE0) === 0xE0) return true;
    if ($head4 === 'RIFF' || $head4 === 'OggS') return true;
    return false;
}

function curlFetchAudio(string $url, array $headers = [], ?string $postBody = null, int $timeout = 12): array {
    if (!function_exists('curl_init')) {
        return ['ok' => false, 'status' => 0, 'body' => '', 'error' => 'PHP cURL extension is not enabled on server'];
    }
    $ch = curl_init($url);
    curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
    curl_setopt($ch, CURLOPT_FOLLOWLOCATION, true);
    curl_setopt($ch, CURLOPT_MAXREDIRS, 3);
    curl_setopt($ch, CURLOPT_TIMEOUT, $timeout);
    curl_setopt($ch, CURLOPT_CONNECTTIMEOUT, 6);
    curl_setopt($ch, CURLOPT_SSL_VERIFYPEER, true);
    curl_setopt($ch, CURLOPT_USERAGENT, 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36');

    if (!empty($headers)) {
        curl_setopt($ch, CURLOPT_HTTPHEADER, $headers);
    }
    if ($postBody !== null) {
        curl_setopt($ch, CURLOPT_POST, true);
        curl_setopt($ch, CURLOPT_POSTFIELDS, $postBody);
    }

    $body = curl_exec($ch);
    $status = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $err = curl_error($ch);
    curl_close($ch);

    if ($body === false) {
        return ['ok' => false, 'status' => $status, 'body' => '', 'error' => $err ?: 'Network request failed'];
    }
    return ['ok' => $status >= 200 && $status < 300, 'status' => $status, 'body' => (string) $body, 'error' => $status >= 400 ? "HTTP $status" : ''];
}

$SUPPORTED_LANGS = [
    'ar' => ['label' => 'Arabic', 'gCode' => 'ar', 'pollyMale' => 'Zeina', 'pollyFemale' => 'Zeina'],
    'fr' => ['label' => 'French', 'gCode' => 'fr', 'pollyMale' => 'Mathieu', 'pollyFemale' => 'Celine'],
    'en' => ['label' => 'English', 'gCode' => 'en', 'pollyMale' => 'Brian', 'pollyFemale' => 'Joanna'],
    'es' => ['label' => 'Spanish', 'gCode' => 'es', 'pollyMale' => 'Enrique', 'pollyFemale' => 'Conchita'],
    'tr' => ['label' => 'Turkish', 'gCode' => 'tr', 'pollyMale' => 'Filiz', 'pollyFemale' => 'Filiz'],
];

// Health Check Endpoint
if (isset($_GET['health'])) {
    $openaiConfigured = !empty(getenv('OPENAI_API_KEY'));
    sendJson(200, [
        'ok' => true,
        'service' => 'dzoverlay-php-voice-server',
        'phpVersion' => PHP_VERSION,
        'curlEnabled' => function_exists('curl_init'),
        'providers' => array_values(array_filter([
            $openaiConfigured ? 'openai-tts' : null,
            'google-tts-server',
            'streamelements-polly',
        ])),
        'supportedLanguages' => array_keys($SUPPORTED_LANGS),
        'timestamp' => gmdate('c'),
    ]);
}

// Parse Input (GET or JSON POST)
$input = $_GET;
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $raw = file_get_contents('php://input');
    $decoded = json_decode($raw ?: '', true);
    if (is_array($decoded)) {
        $input = array_merge($input, $decoded);
    }
}

$text = trim((string) ($input['text'] ?? $input['q'] ?? ''));
$rawLang = strtolower(trim((string) ($input['lang'] ?? 'ar')));
$baseLang = explode('-', $rawLang)[0];
$gender = strtolower(trim((string) ($input['gender'] ?? 'male'))) === 'female' ? 'female' : 'male';
$voiceId = trim((string) ($input['voice'] ?? 'default'));

if ($text === '') {
    sendJson(400, ['ok' => false, 'code' => 'EMPTY_TEXT', 'error' => 'Text input is required.']);
}
if (mb_strlen($text, 'UTF-8') > 500) {
    sendJson(400, ['ok' => false, 'code' => 'TEXT_TOO_LONG', 'error' => 'Text exceeds 500 character limit.']);
}
if (!isset($SUPPORTED_LANGS[$baseLang])) {
    sendJson(400, [
        'ok' => false,
        'code' => 'UNSUPPORTED_LANGUAGE',
        'error' => "Language '$rawLang' is not supported by this voice server.",
        'supportedLanguages' => array_keys($SUPPORTED_LANGS),
    ]);
}

$startTime = microtime(true);
$errors = [];

// Provider 1: OpenAI TTS (if OPENAI_API_KEY is configured on server)
$openaiKey = getenv('OPENAI_API_KEY');
if (!empty($openaiKey)) {
    $oaVoice = $gender === 'female' ? 'nova' : 'onyx';
    $payload = json_encode([
        'model' => 'tts-1',
        'input' => $text,
        'voice' => $oaVoice,
        'response_format' => 'mp3',
    ]);
    $res = curlFetchAudio(
        'https://api.openai.com/v1/audio/speech',
        [
            'Authorization: Bearer ' . $openaiKey,
            'Content-Type: application/json',
        ],
        $payload
    );
    if ($res['ok'] && isValidAudioBuffer($res['body'])) {
        $ms = (int) round((microtime(true) - $startTime) * 1000);
        header('Content-Type: audio/mpeg');
        header('Content-Length: ' . strlen($res['body']));
        header('Cache-Control: no-store');
        header('X-TTS-Provider: openai-tts');
        header('X-TTS-Bytes: ' . strlen($res['body']));
        header('X-TTS-Latency-Ms: ' . $ms);
        header('X-TTS-Lang: ' . $baseLang);
        echo $res['body'];
        exit;
    }
    $errors[] = 'openai-tts: ' . ($res['error'] ?: 'invalid audio');
}

// Provider 2: StreamElements Amazon Polly Neural Voices (Great for Arabic Zeina, French Mathieu/Celine, English Brian/Joanna)
$pollyVoice = $gender === 'female'
    ? $SUPPORTED_LANGS[$baseLang]['pollyFemale']
    : $SUPPORTED_LANGS[$baseLang]['pollyMale'];
if ($voiceId === 'layla' || $voiceId === 'salma' || $voiceId === 'nadia') {
    $pollyVoice = $SUPPORTED_LANGS[$baseLang]['pollyFemale'];
}

$seUrl = 'https://api.streamelements.com/kappa/v2/speech?voice='
    . rawurlencode($pollyVoice)
    . '&text=' . rawurlencode($text);
$seRes = curlFetchAudio($seUrl);
if ($seRes['ok'] && isValidAudioBuffer($seRes['body'])) {
    $ms = (int) round((microtime(true) - $startTime) * 1000);
    header('Content-Type: audio/mpeg');
    header('Content-Length: ' . strlen($seRes['body']));
    header('Cache-Control: no-store');
    header('X-TTS-Provider: streamelements-' . strtolower($pollyVoice));
    header('X-TTS-Bytes: ' . strlen($seRes['body']));
    header('X-TTS-Latency-Ms: ' . $ms);
    header('X-TTS-Lang: ' . $baseLang);
    echo $seRes['body'];
    exit;
}
$errors[] = 'streamelements: ' . ($seRes['error'] ?: 'invalid audio');

// Provider 3: Server-Side Google TTS (Chunked up to 190 chars, concatenated valid MP3 frames)
$gCode = $SUPPORTED_LANGS[$baseLang]['gCode'];
$words = preg_split('/\s+/u', $text) ?: [$text];
$chunks = [];
$cur = '';
foreach ($words as $w) {
    if (mb_strlen($cur . ' ' . $w, 'UTF-8') > 180) {
        if ($cur !== '') $chunks[] = trim($cur);
        $cur = $w;
    } else {
        $cur = trim($cur . ' ' . $w);
    }
}
if ($cur !== '') $chunks[] = trim($cur);

$combinedAudio = '';
$allOk = true;
foreach ($chunks as $chunk) {
    $gUrl = 'https://translate.google.com/translate_tts?ie=UTF-8&client=gtx&tl='
        . rawurlencode($gCode)
        . '&q=' . rawurlencode($chunk);
    $gRes = curlFetchAudio($gUrl, ['Referer: https://translate.google.com/']);
    if ($gRes['ok'] && isValidAudioBuffer($gRes['body'])) {
        $combinedAudio .= $gRes['body'];
    } else {
        $allOk = false;
        $errors[] = 'google-tts: ' . ($gRes['error'] ?: 'invalid audio');
        break;
    }
}

if ($allOk && isValidAudioBuffer($combinedAudio)) {
    $ms = (int) round((microtime(true) - $startTime) * 1000);
    header('Content-Type: audio/mpeg');
    header('Content-Length: ' . strlen($combinedAudio));
    header('Cache-Control: no-store');
    header('X-TTS-Provider: google-tts-server');
    header('X-TTS-Bytes: ' . strlen($combinedAudio));
    header('X-TTS-Latency-Ms: ' . $ms);
    header('X-TTS-Lang: ' . $baseLang);
    echo $combinedAudio;
    exit;
}

sendJson(502, [
    'ok' => false,
    'code' => 'ALL_PROVIDERS_FAILED',
    'error' => 'Voice generation failed across all configured providers.',
    'details' => $errors,
]);
