import {
  DEFAULT_BRIDGE_URL,
  isLocalOrigin,
  normalizeBridgeUrl,
} from '../connection/connectionCore';
import { getExplicitBridgeUrlForLinks } from './obsUrl';

export interface VoicePersona {
  id: string;
  name: string;
  gender: 'male' | 'female';
  badge: string;
  pitchOffset: number;
  rateOffset: number;
  descAr: string;
  descEn: string;
}

export type TTSEngineMode = 'auto' | 'server' | 'browser';

export interface VoiceServerHealth {
  online: boolean;
  endpoint: string;
  service: string;
  providers: string[];
  latencyMs: number;
  error?: string;
}

export interface TTSGenerationResult {
  ok: boolean;
  provider: string;
  bytes: number;
  latencyMs: number;
  audioUrl?: string;
  usedBrowserSpeech?: boolean;
  errorCode?: string;
  errorMessage?: string;
}

export const VOICE_PERSONAS: VoicePersona[] = [
  {
    id: 'default',
    name: 'Default voice',
    gender: 'male',
    badge: 'Free',
    pitchOffset: 0,
    rateOffset: 0,
    descAr: 'الصوت التلقائي حسب اللغة والجنس',
    descEn: 'Auto voice matching language & gender',
  },
  {
    id: 'yasser',
    name: 'Yasser',
    gender: 'male',
    badge: 'Free',
    pitchOffset: -0.14,
    rateOffset: -0.04,
    descAr: 'صوت رجالي عميق وواضح',
    descEn: 'Deep & clear male voice',
  },
  {
    id: 'layla',
    name: 'Layla',
    gender: 'female',
    badge: 'Free',
    pitchOffset: 0.22,
    rateOffset: 0.03,
    descAr: 'صوت نسائي دافئ وطبيعي',
    descEn: 'Warm & natural female voice',
  },
  {
    id: 'karim',
    name: 'Karim',
    gender: 'male',
    badge: 'Free',
    pitchOffset: -0.04,
    rateOffset: 0.08,
    descAr: 'صوت شبابي حماسي للبثوث',
    descEn: 'Energetic streamer voice',
  },
  {
    id: 'salma',
    name: 'Salma',
    gender: 'female',
    badge: 'Free',
    pitchOffset: 0.28,
    rateOffset: -0.02,
    descAr: 'صوت نسائي ناعم ومعبّر',
    descEn: 'Soft & expressive female voice',
  },
  {
    id: 'rami',
    name: 'Rami',
    gender: 'male',
    badge: 'Free',
    pitchOffset: -0.22,
    rateOffset: -0.06,
    descAr: 'صوت إذاعي فخم',
    descEn: 'Rich radio host voice',
  },
  {
    id: 'nadia',
    name: 'Nadia',
    gender: 'female',
    badge: 'Free',
    pitchOffset: 0.16,
    rateOffset: 0.05,
    descAr: 'صوت إخباري سريع وواضح',
    descEn: 'Crisp announcer female voice',
  },
];

// Only languages genuinely supported by our server providers & browser engines
export const TTS_LANGUAGES = [
  { code: 'ar-SA', label: 'Arabic (Standard / Saudi)', sample: 'مرحباً بكم في البث المباشر على منصة دي زد أوفرلاي!' },
  { code: 'ar-EG', label: 'Arabic (Egypt)', sample: 'أهلاً بيكم يا جماعة منورين اللايف النهاردة!' },
  { code: 'ar-JO', label: 'Arabic (Jordan)', sample: 'يا هلا بالجميع، نورتوا البث المباشر!' },
  { code: 'fr-FR', label: 'French (France)', sample: 'Bienvenue à tous sur le direct DZOverlay, merci pour votre soutien !' },
  { code: 'en-US', label: 'English (US)', sample: 'Welcome to the live stream everyone, thanks for watching!' },
  { code: 'en-GB', label: 'English (UK)', sample: 'Cheers everyone, welcome to the live broadcast!' },
  { code: 'es-ES', label: 'Spanish (Spain)', sample: '¡Bienvenidos al directo de DZOverlay!' },
  { code: 'tr-TR', label: 'Turkish (Turkey)', sample: 'Canlı yayına hoş geldiniz!' },
];

export interface SpeakOptions {
  text: string;
  lang: string;
  gender: 'male' | 'female';
  personaId: string;
  speed: number;
  pitch: number;
  volume: number;
  readAt: boolean;
  readEmojis: boolean;
  readNumbers: boolean;
  maxChars?: number;
  engineMode?: TTSEngineMode;
  onStart?: () => void;
  onEnd?: () => void;
  onError?: (err: string) => void;
}

// Keep strong references to prevent Chrome/Brave GC bug & race conditions
let activeAudioEl: HTMLAudioElement | null = null;
let activeObjectUrl: string | null = null;
let activeUtterance: SpeechSynthesisUtterance | null = null;
let activeAbortController: AbortController | null = null;

export function stopAllTTS(): void {
  if (activeAbortController) {
    activeAbortController.abort();
    activeAbortController = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
      window.speechSynthesis.cancel();
    }
  }
  if (activeUtterance) {
    activeUtterance.onend = null;
    activeUtterance.onerror = null;
    activeUtterance = null;
  }
  if (activeAudioEl) {
    activeAudioEl.onerror = null;
    activeAudioEl.onended = null;
    activeAudioEl.onplaying = null;
    activeAudioEl.pause();
    activeAudioEl.removeAttribute('src');
    activeAudioEl.load();
    activeAudioEl = null;
  }
  if (activeObjectUrl) {
    URL.revokeObjectURL(activeObjectUrl);
    activeObjectUrl = null;
  }
}

export function cleanCommentForTTS(
  raw: string,
  opts: { readAt: boolean; readEmojis: boolean; readNumbers: boolean; maxChars?: number }
): string {
  let out = raw.trim();
  if (!opts.readAt && out.startsWith('@')) {
    return '';
  }
  if (!opts.readEmojis) {
    out = out.replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '');
  }
  if (!opts.readNumbers) {
    out = out.replace(/[0-9٠-٩]+/g, '');
  }
  out = out.replace(/\s+/g, ' ').trim();
  if (opts.maxChars && out.length > opts.maxChars) {
    out = out.slice(0, opts.maxChars);
  }
  return out;
}

export function hasArabicCharacters(text: string): boolean {
  return /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/.test(text);
}

const FEMALE_HINTS = ['female', 'laila', 'salma', 'zariyah', 'fatima', 'samantha', 'victoria', 'amelie', 'marie', 'zira', 'helena', 'sara', 'hoda', 'zeina', 'celine', 'joanna'];
const MALE_HINTS = ['male', 'maged', 'tarik', 'hamed', 'shakir', 'daniel', 'alex', 'david', 'thomas', 'paul', 'naayf', 'mathieu', 'brian'];

export function pickMatchingSystemVoice(
  voices: SpeechSynthesisVoice[],
  langCode: string,
  gender: 'male' | 'female'
): SpeechSynthesisVoice | null {
  if (!voices.length) return null;
  const targetLower = langCode.toLowerCase();
  const baseLang = targetLower.split('-')[0];

  const exact = voices.filter((v) => v.lang.toLowerCase() === targetLower);
  const family = voices.filter((v) => v.lang.toLowerCase().startsWith(baseLang));
  const pool = exact.length > 0 ? exact : family;
  if (pool.length === 0) return null;

  const hints = gender === 'female' ? FEMALE_HINTS : MALE_HINTS;
  return pool.find((v) => hints.some((h) => v.name.toLowerCase().includes(h))) ?? pool[0] ?? null;
}

export function hasNativeVoiceForLang(langCode: string): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return false;
  const base = langCode.toLowerCase().split('-')[0];
  return window.speechSynthesis.getVoices().some((v) => v.lang.toLowerCase().startsWith(base));
}

export async function validateAudioBlob(blob: Blob): Promise<{ valid: boolean; reason?: string }> {
  if (!blob || blob.size < 512) {
    return { valid: false, reason: `Empty or too small audio payload (${blob?.size ?? 0} bytes)` };
  }
  const type = (blob.type || '').toLowerCase();
  if (type.includes('text/html') || type.includes('application/json')) {
    return { valid: false, reason: `Server returned non-audio MIME type (${type})` };
  }
  try {
    const buf = new Uint8Array(await blob.slice(0, 4).arrayBuffer());
    const isId3 = buf[0] === 0x49 && buf[1] === 0x44 && buf[2] === 0x33; // "ID3"
    const isMp3Sync = buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0;
    const isRiff = buf[0] === 0x52 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x46;
    const isOgg = buf[0] === 0x4f && buf[1] === 0x67 && buf[2] === 0x67 && buf[3] === 0x53;
    if (!isId3 && !isMp3Sync && !isRiff && !isOgg) {
      return { valid: false, reason: 'Invalid audio file signature (corrupted or non-audio bytes)' };
    }
    return { valid: true };
  } catch {
    return { valid: false, reason: 'Failed to read audio binary header' };
  }
}

function getCandidateServerEndpoints(): string[] {
  const endpoints: string[] = [];
  if (typeof window !== 'undefined') {
    // 1. Same-origin cPanel PHP Voice Server (./api/tts.php)
    const dirPath = window.location.pathname.replace(/\/[^/]*$/, '/');
    endpoints.push(`${window.location.origin}${dirPath}api/tts.php`);
    // 2. Cross-origin cPanel Voice Server fallback when browsing from GitHub Pages
    if (!window.location.hostname.includes('dzoverly.online')) {
      endpoints.push('https://dzoverly.online/api/tts.php');
    }
  }
  // 3. Bridge voice server — only when a bridge was configured
  // explicitly (saved settings, mirrored for OBS links, or a bridge=
  // param in this OBS link) or the page itself is on a local origin.
  // A public origin (e.g. https://dzoverly.online) must never probe
  // localhost:4000 automatically: that is the visitor's own device.
  if (typeof window !== 'undefined') {
    const hash = window.location.hash;
    const q = hash.indexOf('?');
    const fromLink = q >= 0
      ? normalizeBridgeUrl(new URLSearchParams(hash.slice(q + 1)).get('bridge'))
      : null;
    const explicit = fromLink ?? getExplicitBridgeUrlForLinks();
    if (explicit) endpoints.push(`${explicit}/tts`);
    else if (isLocalOrigin(window.location.origin)) endpoints.push(`${DEFAULT_BRIDGE_URL}/tts`);
  }
  return endpoints;
}

export async function checkVoiceServerHealth(): Promise<VoiceServerHealth> {
  const endpoints = getCandidateServerEndpoints();
  for (const ep of endpoints) {
    const start = performance.now();
    const healthUrl = ep.endsWith('.php') ? `${ep}?health=1` : `${ep}/health`;
    try {
      const ctrl = new AbortController();
      const timeout = setTimeout(() => ctrl.abort(), 3500);
      const res = await fetch(healthUrl, { signal: ctrl.signal });
      clearTimeout(timeout);
      const ct = (res.headers.get('content-type') || '').toLowerCase();
      if (res.ok && ct.includes('application/json')) {
        const data = await res.json();
        if (data && data.ok) {
          return {
            online: true,
            endpoint: ep,
            service: data.service || 'voice-server',
            providers: Array.isArray(data.providers) ? data.providers : ['server-tts'],
            latencyMs: Math.round(performance.now() - start),
          };
        }
      }
    } catch {
      // Try next candidate
    }
  }
  return {
    online: false,
    endpoint: '',
    service: 'none',
    providers: [],
    latencyMs: 0,
    error: 'No PHP or Local Bridge voice server reachable from this origin (static host fallback active).',
  };
}

async function fetchValidatedServerAudio(
  text: string,
  lang: string,
  gender: 'male' | 'female',
  voiceId: string,
  signal: AbortSignal
): Promise<TTSGenerationResult> {
  const endpoints = getCandidateServerEndpoints();
  const baseLang = hasArabicCharacters(text) ? 'ar' : lang.toLowerCase().split('-')[0];
  const errors: string[] = [];

  for (const ep of endpoints) {
    const start = performance.now();
    try {
      const qs = new URLSearchParams({
        text,
        lang: baseLang,
        gender,
        voice: voiceId,
      });
      const res = await fetch(`${ep}?${qs.toString()}`, { signal });
      const ct = (res.headers.get('content-type') || '').toLowerCase();

      if (!res.ok) {
        if (ct.includes('application/json')) {
          const errJson = await res.json().catch(() => null);
          errors.push(`${ep}: ${errJson?.error || `HTTP ${res.status}`}`);
        } else {
          errors.push(`${ep}: HTTP ${res.status}`);
        }
        continue;
      }

      if (ct.includes('text/html') || ct.includes('application/json')) {
        // Static host returned PHP source or JSON error instead of audio
        errors.push(`${ep}: Non-audio response (${ct})`);
        continue;
      }

      const blob = await res.blob();
      const validation = await validateAudioBlob(blob);
      if (!validation.valid) {
        errors.push(`${ep}: ${validation.reason}`);
        continue;
      }

      const audioUrl = URL.createObjectURL(blob);
      return {
        ok: true,
        provider: res.headers.get('x-tts-provider') || (ep.includes('localhost') || ep.includes('127.0.0.1') ? 'local-bridge' : ep.endsWith('/tts') ? 'bridge-tts' : 'cpanel-php-server'),
        bytes: blob.size,
        latencyMs: Math.round(performance.now() - start),
        audioUrl,
      };
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') {
        return { ok: false, provider: 'none', bytes: 0, latencyMs: 0, errorCode: 'ABORTED', errorMessage: 'Request cancelled' };
      }
      errors.push(`${ep}: ${(err as Error)?.message || 'unreachable'}`);
    }
  }

  return {
    ok: false,
    provider: 'none',
    bytes: 0,
    latencyMs: 0,
    errorCode: 'SERVER_UNAVAILABLE',
    errorMessage: errors.join(' | ') || 'Voice server unavailable',
  };
}

function speakViaRepairedBrowserEngine(
  cleaned: string,
  lang: string,
  opts: SpeakOptions
): Promise<TTSGenerationResult> {
  return new Promise((resolve) => {
    const start = performance.now();
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      resolve({
        ok: false,
        provider: 'browser-speech',
        bytes: 0,
        latencyMs: 0,
        errorCode: 'NO_BROWSER_TTS',
        errorMessage: 'Web Speech API is not supported in this browser.',
      });
      return;
    }

    const voices = window.speechSynthesis.getVoices();
    const chosenVoice = pickMatchingSystemVoice(voices, lang, opts.gender);
    if (!chosenVoice) {
      resolve({
        ok: false,
        provider: 'browser-speech',
        bytes: 0,
        latencyMs: Math.round(performance.now() - start),
        errorCode: 'NO_NATIVE_VOICE',
        errorMessage: `No native OS voice installed for "${lang}". Upload to cPanel (PHP) or run local-bridge for server-side audio.`,
      });
      return;
    }

    // Fix Chromium/Brave cancel()+speak() race condition by delaying speak 60ms after cancel
    const runSpeak = () => {
      const persona = VOICE_PERSONAS.find((p) => p.id === opts.personaId) ?? VOICE_PERSONAS[0];
      const utterance = new SpeechSynthesisUtterance(cleaned);
      utterance.lang = chosenVoice.lang || lang;
      utterance.voice = chosenVoice;

      const genderPitchShift = opts.gender === 'female' ? 0.12 : -0.08;
      utterance.pitch = Math.max(
        0.4,
        Math.min(2.0, opts.pitch + persona.pitchOffset + (persona.id === 'default' ? genderPitchShift : 0))
      );
      utterance.rate = Math.max(0.5, Math.min(2.0, opts.speed + persona.rateOffset));
      utterance.volume = Math.max(0, Math.min(1, opts.volume / 100));

      activeUtterance = utterance;
      let settled = false;

      const watchdog = setTimeout(() => {
        if (!settled) {
          settled = true;
          resolve({
            ok: false,
            provider: `browser:${chosenVoice.name}`,
            bytes: 0,
            latencyMs: Math.round(performance.now() - start),
            errorCode: 'BROWSER_SILENT_TIMEOUT',
            errorMessage: 'Browser speech engine did not start audio playback (check OS audio or browser autoplay policy).',
          });
        }
      }, 2200);

      utterance.onstart = () => {
        clearTimeout(watchdog);
        opts.onStart?.();
        if (!settled) {
          settled = true;
          resolve({
            ok: true,
            provider: `browser:${chosenVoice.name}`,
            bytes: cleaned.length,
            latencyMs: Math.round(performance.now() - start),
            usedBrowserSpeech: true,
          });
        }
      };

      utterance.onend = () => {
        clearTimeout(watchdog);
        activeUtterance = null;
        opts.onEnd?.();
      };

      utterance.onerror = (ev) => {
        clearTimeout(watchdog);
        activeUtterance = null;
        const msg = `Browser TTS error: ${ev.error || 'playback failed'}`;
        opts.onError?.(msg);
        if (!settled) {
          settled = true;
          resolve({
            ok: false,
            provider: `browser:${chosenVoice.name}`,
            bytes: 0,
            latencyMs: Math.round(performance.now() - start),
            errorCode: 'BROWSER_TTS_ERROR',
            errorMessage: msg,
          });
        }
      };

      window.speechSynthesis.speak(utterance);
    };

    if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
      window.speechSynthesis.cancel();
      setTimeout(runSpeak, 65);
    } else {
      runSpeak();
    }
  });
}

export async function generateAndPlayTTS(opts: SpeakOptions): Promise<TTSGenerationResult> {
  const cleaned = cleanCommentForTTS(opts.text, opts);
  if (!cleaned) {
    const err = 'Text is empty after applying filters (check @mention / emoji / number filters).';
    opts.onError?.(err);
    return { ok: false, provider: 'none', bytes: 0, latencyMs: 0, errorCode: 'EMPTY_FILTERED', errorMessage: err };
  }

  stopAllTTS();
  const effectiveLang = hasArabicCharacters(cleaned) && !opts.lang.startsWith('ar') ? 'ar-SA' : opts.lang;
  const mode = opts.engineMode ?? 'auto';

  // 1. Server-side real MP3 audio (cPanel PHP /api/tts.php or local-bridge /tts)
  if (mode === 'auto' || mode === 'server') {
    const ctrl = new AbortController();
    activeAbortController = ctrl;
    const serverRes = await fetchValidatedServerAudio(
      cleaned,
      effectiveLang,
      opts.gender,
      opts.personaId,
      ctrl.signal
    );
    activeAbortController = null;

    if (serverRes.ok && serverRes.audioUrl) {
      activeObjectUrl = serverRes.audioUrl;
      const persona = VOICE_PERSONAS.find((p) => p.id === opts.personaId) ?? VOICE_PERSONAS[0];
      const audio = new Audio(serverRes.audioUrl);
      audio.volume = Math.max(0, Math.min(1, opts.volume / 100));
      audio.playbackRate = Math.max(0.6, Math.min(1.8, opts.speed + persona.rateOffset));
      activeAudioEl = audio;

      return await new Promise<TTSGenerationResult>((resolve) => {
        audio.onplaying = () => {
          opts.onStart?.();
          resolve(serverRes);
        };
        audio.onended = () => {
          opts.onEnd?.();
        };
        audio.onerror = () => {
          const msg = 'Audio file decoded failed in browser player.';
          opts.onError?.(msg);
          resolve({
            ...serverRes,
            ok: false,
            errorCode: 'AUDIO_DECODE_ERROR',
            errorMessage: msg,
          });
        };
        audio.play().catch((playErr) => {
          const msg = `Browser blocked autoplay (${(playErr as Error)?.message || 'click Play'}). Audio is generated and ready in player.`;
          opts.onError?.(msg);
          resolve({
            ...serverRes,
            ok: true,
            errorCode: 'AUTOPLAY_BLOCKED',
            errorMessage: msg,
          });
        });
      });
    }

    if (mode === 'server') {
      opts.onError?.(serverRes.errorMessage || 'Voice server unavailable');
      return serverRes;
    }
  }

  // 2. Repaired Browser SpeechSynthesis Engine (if server unavailable or user selected 'browser')
  return await speakViaRepairedBrowserEngine(cleaned, effectiveLang, opts);
}

// Backward-compatible fire-and-forget wrapper for OBS widget route
export function speakWithWebTTS(opts: SpeakOptions): boolean {
  void generateAndPlayTTS(opts);
  return true;
}
