import { useCallback, useEffect, useRef, useState } from 'react';

export function useSpeech(speechRate: number, useUkVoice: boolean) {
  const [supported, setSupported] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const onDoneRef = useRef<(() => void) | null>(null);
  const cancelledRef = useRef(false);

  useEffect(() => {
    setSupported(typeof window !== 'undefined' && 'speechSynthesis' in window);
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const fallbackTimerRef = useRef<number | null>(null);

  const clearFallbackTimer = () => {
    if (fallbackTimerRef.current !== null) {
      window.clearTimeout(fallbackTimerRef.current);
      fallbackTimerRef.current = null;
    }
  };

  const stop = useCallback(() => {
    cancelledRef.current = true;
    onDoneRef.current = null;
    clearFallbackTimer();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
  }, []);

  const speak = useCallback(
    (text: string, onComplete?: () => void) => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        onComplete?.();
        return;
      }

      try {
        const synth = window.speechSynthesis;
        synth.cancel();
        clearFallbackTimer();
        cancelledRef.current = false;
        onDoneRef.current = onComplete ?? null;

        const finishOnce = () => {
          clearFallbackTimer();
          setIsSpeaking(false);
          if (!cancelledRef.current) {
            const cb = onDoneRef.current;
            onDoneRef.current = null;
            cb?.();
          }
        };

        const utterance = new SpeechSynthesisUtterance(text);
        const targetLang = useUkVoice ? 'en-GB' : 'en-US';
        utterance.lang = targetLang;
        utterance.rate = Math.min(1.5, Math.max(0.5, speechRate));

        const voices = synth.getVoices();
        const matchedVoice =
          voices.find((v) => v.lang.toLowerCase().startsWith(targetLang.toLowerCase())) ||
          voices.find((v) => v.lang.toLowerCase().startsWith('en'));
        if (matchedVoice) {
          utterance.voice = matchedVoice;
        }

        utterance.onstart = () => {
          setIsSpeaking(true);
        };
        utterance.onend = finishOnce;
        utterance.onerror = finishOnce;

        if (onComplete) {
          fallbackTimerRef.current = window.setTimeout(finishOnce, 12000);
        }

        synth.speak(utterance);
      } catch {
        setIsSpeaking(false);
        onDoneRef.current = null;
        onComplete?.();
      }
    },
    [speechRate, useUkVoice]
  );

  return { supported, isSpeaking, speak, stop };
}
