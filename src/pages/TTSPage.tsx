import React, { useState } from 'react';
import { Volume2, Play, Coins } from 'lucide-react';
import { motion } from 'framer-motion';
import { DashboardLayout } from '../components/layout/DashboardLayout';
import { useAppStore } from '../store/useAppStore';
import { translations } from '../i18n';
import { PRICING_PLANS } from '../config/pricing';
import { useToast } from '../components/ui/ToastProvider';

export const TTSPage: React.FC = () => {
  const { language, account } = useAppStore();
  const t = translations[language];
  const { showToast } = useToast();

  const planObj = PRICING_PLANS.find((p) => p.id === account.plan) ?? PRICING_PLANS[0];

  const [enabled, setEnabled] = useState(true);
  const [commentType, setCommentType] = useState<'any' | 'dot' | 'slash' | 'custom'>('any');
  const [customCmd, setCustomCmd] = useState('!tts');
  const [allowedRoles, setAllowedRoles] = useState<string[]>(['all']);
  const [voiceLang, setVoiceLang] = useState('ar-JO');
  const [speed, setSpeed] = useState(1.0);
  const [pitch, setPitch] = useState(1.0);
  const [volume, setVolume] = useState(100);
  const [readAt, setReadAt] = useState(false);
  const [readEmojis, setReadEmojis] = useState(false);
  const [readNumbers, setReadNumbers] = useState(true);
  const [template, setTemplate] = useState('{nickname} قال {comment}');

  const toggleRole = (role: string) => {
    setAllowedRoles((prev) =>
      prev.includes(role) ? prev.filter((r) => r !== role) : [...prev, role]
    );
  };

  const toggleToken = (token: string) => {
    if (template.includes(token)) {
      setTemplate(template.replace(token, '').replace(/\s+/g, ' ').trim());
    } else {
      setTemplate((prev) => (prev ? `${prev} ${token}` : token));
    }
  };

  const handleTestSound = () => {
    if (!('speechSynthesis' in window)) {
      showToast('Speech synthesis not supported in this browser', 'error');
      return;
    }
    window.speechSynthesis.cancel();
    const sampleComment =
      voiceLang.startsWith('ar')
        ? 'مرحباً بكم في البث المباشر على منصة دي زد أوفرلاي'
        : voiceLang.startsWith('fr')
        ? 'Bienvenue sur le direct avec DZOverlay'
        : 'Welcome to the live stream powered by DZOverlay';

    const spoken = template
      .replace('{username}', 'dz_viewer')
      .replace('{nickname}', voiceLang.startsWith('ar') ? 'كريم' : 'Karim')
      .replace('{comment}', sampleComment);

    const utterance = new SpeechSynthesisUtterance(spoken);
    utterance.lang = voiceLang;
    utterance.rate = speed;
    utterance.pitch = pitch;
    utterance.volume = volume / 100;
    window.speechSynthesis.speak(utterance);
    showToast(t.common.testSent, 'success');
  };

  return (
    <DashboardLayout title={t.nav.tts} description={t.pageDescriptions.tts}>
      <div className="space-y-4 max-w-4xl mx-auto">
        {/* Top Enable & Test Card */}
        <div className="relative rounded-2xl bg-[#121216] border border-[#1F1F26] overflow-hidden p-4 space-y-3">
          <div className="h-[2px] w-full dz-card-top-glow absolute top-0 inset-x-0" />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Volume2 className="w-5 h-5 text-[#E50914]" />
              <span className="text-sm font-bold text-white">Enable comment reading</span>
              <button
                type="button"
                onClick={() => setEnabled(!enabled)}
                className={`w-11 h-6 rounded-full transition-colors p-0.5 ${
                  enabled ? 'bg-[#E50914]' : 'bg-[#23232A]'
                }`}
              >
                <motion.div
                  layout
                  className={`w-5 h-5 rounded-full bg-white ${enabled ? 'ms-auto' : ''}`}
                />
              </button>
            </div>

            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#18181E] border border-[#1F1F26] text-xs font-mono text-zinc-200">
                <Coins className="w-3.5 h-3.5 text-[#F5B700]" />
                <span>Character balance: {planObj.ttsCredits.toLocaleString()} chars</span>
              </span>
              <button
                type="button"
                onClick={handleTestSound}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-gradient-to-r from-[#F5B700] to-[#D99B16] text-black text-xs font-bold shadow-gold"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Test sound</span>
              </button>
            </div>
          </div>
        </div>

        {/* Allowed Comment Types */}
        <div className="relative rounded-2xl bg-[#121216] border border-[#1F1F26] overflow-hidden p-4 space-y-2.5">
          <div className="h-[2px] w-full dz-card-top-glow absolute top-0 inset-x-0" />
          <h3 className="text-sm font-bold text-white">Allowed comment types</h3>
          <div className="space-y-2 text-xs">
            {[
              { id: 'any', label: 'Any comment' },
              { id: 'dot', label: '(.) Comments starting with dot' },
              { id: 'slash', label: '(/) Comments starting with slash' },
              { id: 'custom', label: 'Custom command' },
            ].map((opt) => (
              <label
                key={opt.id}
                className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#18181E] border border-[#1F1F26] cursor-pointer"
              >
                <span className="text-zinc-200">{opt.label}</span>
                <input
                  type="radio"
                  name="ttsType"
                  checked={commentType === opt.id}
                  onChange={() => setCommentType(opt.id as typeof commentType)}
                  className="accent-[#E50914]"
                />
              </label>
            ))}
            {commentType === 'custom' && (
              <input
                type="text"
                dir="ltr"
                value={customCmd}
                onChange={(e) => setCustomCmd(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#070709] border border-[#E50914]/50 text-xs font-mono text-white"
              />
            )}
          </div>
        </div>

        {/* Allowed Roles */}
        <div className="relative rounded-2xl bg-[#121216] border border-[#1F1F26] overflow-hidden p-4 space-y-3">
          <div className="h-[2px] w-full dz-card-top-glow absolute top-0 inset-x-0" />
          <h3 className="text-sm font-bold text-white">Allowed roles</h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
            {[
              { id: 'all', label: 'All users' },
              { id: 'followers', label: 'Followers only' },
              { id: 'subscribers', label: 'Subscribers only' },
              { id: 'top3', label: 'Top 3 in stream' },
              { id: 'team', label: 'Team Level' },
              { id: 'mods', label: 'Moderators only' },
            ].map((r) => (
              <label
                key={r.id}
                className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#18181E] border border-[#1F1F26] cursor-pointer"
              >
                <span className="text-zinc-200">{r.label}</span>
                <input
                  type="checkbox"
                  checked={allowedRoles.includes(r.id)}
                  onChange={() => toggleRole(r.id)}
                  className="accent-[#E50914]"
                />
              </label>
            ))}
          </div>
        </div>

        {/* Voice Settings */}
        <div className="relative rounded-2xl bg-[#121216] border border-[#1F1F26] overflow-hidden p-4 space-y-4">
          <div className="h-[2px] w-full dz-card-top-glow absolute top-0 inset-x-0" />
          <h3 className="text-sm font-bold text-white">Voice settings</h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block text-zinc-400 mb-1">Language</label>
              <select
                value={voiceLang}
                onChange={(e) => setVoiceLang(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#18181E] border border-[#1F1F26] text-white"
              >
                <option value="ar-JO">Arabic (Jordan)</option>
                <option value="ar-DZ">Arabic (Algeria)</option>
                <option value="en-US">English (US)</option>
                <option value="fr-FR">French (France)</option>
              </select>
            </div>
            <div>
              <label className="block text-zinc-400 mb-1">Speed: {speed.toFixed(2)}x</label>
              <input
                type="range"
                min={0.5}
                max={2}
                step={0.05}
                value={speed}
                onChange={(e) => setSpeed(Number(e.target.value))}
                className="w-full accent-[#E50914]"
              />
            </div>
            <div>
              <label className="block text-zinc-400 mb-1">Pitch: {pitch.toFixed(2)}</label>
              <input
                type="range"
                min={0.5}
                max={2}
                step={0.05}
                value={pitch}
                onChange={(e) => setPitch(Number(e.target.value))}
                className="w-full accent-[#E50914]"
              />
            </div>
            <div>
              <label className="block text-zinc-400 mb-1">Volume: {volume}%</label>
              <input
                type="range"
                min={0}
                max={100}
                value={volume}
                onChange={(e) => setVolume(Number(e.target.value))}
                className="w-full accent-[#E50914]"
              />
            </div>
          </div>
        </div>

        {/* Advanced & Message Template */}
        <div className="relative rounded-2xl bg-[#121216] border border-[#1F1F26] overflow-hidden p-4 space-y-3 text-xs">
          <div className="h-[2px] w-full dz-card-top-glow absolute top-0 inset-x-0" />
          <h3 className="text-sm font-bold text-white">Advanced settings & Message template</h3>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <label className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#18181E] border border-[#1F1F26]">
              <span>Read @ comments</span>
              <input
                type="checkbox"
                checked={readAt}
                onChange={(e) => setReadAt(e.target.checked)}
                className="accent-[#E50914]"
              />
            </label>
            <label className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#18181E] border border-[#1F1F26]">
              <span>Read emojis</span>
              <input
                type="checkbox"
                checked={readEmojis}
                onChange={(e) => setReadEmojis(e.target.checked)}
                className="accent-[#E50914]"
              />
            </label>
            <label className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#18181E] border border-[#1F1F26]">
              <span>Read numbers</span>
              <input
                type="checkbox"
                checked={readNumbers}
                onChange={(e) => setReadNumbers(e.target.checked)}
                className="accent-[#E50914]"
              />
            </label>
          </div>

          <div>
            <label className="block text-zinc-400 mb-1">Message template</label>
            <input
              type="text"
              value={template}
              onChange={(e) => setTemplate(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#18181E] border border-[#1F1F26] text-white"
            />
            <div className="flex flex-wrap gap-2 mt-2">
              {['{comment}', '{username}', '{nickname}'].map((tok) => (
                <button
                  key={tok}
                  type="button"
                  onClick={() => toggleToken(tok)}
                  dir="ltr"
                  className={`px-2.5 py-1 rounded-lg border font-mono text-[11px] ${
                    template.includes(tok)
                      ? 'bg-[#E50914]/20 border-[#E50914] text-[#FF1E2D]'
                      : 'bg-[#18181E] border-[#1F1F26] text-zinc-300'
                  }`}
                >
                  {tok}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
};
