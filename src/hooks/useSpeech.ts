import { useCallback, useEffect, useRef } from 'react';

export function useSpeech(rate = 0.95, useUkVoice = false) {
  const synthRef = useRef<SpeechSynthesis | null>(null);
  const voiceRef = useRef<SpeechSynthesisVoice | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    synthRef.current = window.speechSynthesis;

    const updateVoices = () => {
      if (!synthRef.current) return;
      const voices = synthRef.current.getVoices();
      const targetLang = useUkVoice ? 'en-GB' : 'en-US';
      const preferred = voices.find(
        (v) =>
          v.lang.startsWith(targetLang) &&
          (useUkVoice ? v.name.includes('Google') || v.name.includes('Natural') : true)
      );
      voiceRef.current = preferred || voices.find((v) => v.lang.startsWith('en')) || null;
    };

    updateVoices();
    if (synthRef.current.onvoiceschanged !== undefined) {
      synthRef.current.onvoiceschanged = updateVoices;
    }
  }, [useUkVoice]);

  const speak = useCallback(
    (text: string, onComplete?: () => void) => {
      if (!synthRef.current || !text.trim()) return;
      synthRef.current.cancel();

      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = Math.max(0.5, Math.min(2.0, rate));
      utterance.pitch = 1.0;
      if (voiceRef.current) {
        utterance.voice = voiceRef.current;
      }

      if (onComplete) {
        utterance.onend = onComplete;
        utterance.onerror = onComplete;
      }

      synthRef.current.speak(utterance);
    },
    [rate]
  );

  const stop = useCallback(() => {
    if (synthRef.current) {
      synthRef.current.cancel();
    }
  }, []);

  return { speak, stop };
}
