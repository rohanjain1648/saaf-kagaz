'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { language, type LangCode } from '@/lib/languages';

/** Reads sentences aloud one at a time; long texts make some browsers stop. */
export function useSpeech(lang: LangCode) {
  const [current, setCurrent] = useState<number | null>(null);
  const [noVoice, setNoVoice] = useState(false);
  const run = useRef(0);

  const stop = useCallback(() => {
    run.current++;
    if ('speechSynthesis' in window) speechSynthesis.cancel();
    setCurrent(null);
  }, []);

  useEffect(() => {
    setNoVoice(false);
    return stop;
  }, [lang, stop]);

  const speak = useCallback(
    async (sentences: string[]) => {
      stop();
      const id = run.current;
      const voice = 'speechSynthesis' in window ? await findVoice(lang) : null;
      if (id !== run.current) return;
      if (!voice) {
        setNoVoice(true);
        return;
      }
      const next = (i: number) => {
        if (id !== run.current) return;
        if (i >= sentences.length) {
          setCurrent(null);
          return;
        }
        setCurrent(i);
        const utterance = new SpeechSynthesisUtterance(sentences[i]);
        utterance.voice = voice;
        utterance.lang = voice.lang;
        utterance.rate = 0.9;
        utterance.onend = () => next(i + 1);
        utterance.onerror = () => {
          if (id === run.current) setCurrent(null);
        };
        speechSynthesis.speak(utterance);
      };
      next(0);
    },
    [lang, stop],
  );

  return { current, noVoice, speak, stop };
}

/** Browsers load their voices late, so wait a moment for the list. */
async function findVoice(lang: LangCode): Promise<SpeechSynthesisVoice | null> {
  if (speechSynthesis.getVoices().length === 0) {
    await new Promise<void>((resolve) => {
      speechSynthesis.addEventListener('voiceschanged', () => resolve(), { once: true });
      setTimeout(resolve, 1200);
    });
  }
  const voices = speechSynthesis.getVoices();
  const wanted = language(lang).speech.toLowerCase();
  const tag = (voice: SpeechSynthesisVoice) => voice.lang.toLowerCase().replace('_', '-');
  return voices.find((v) => tag(v) === wanted) ?? voices.find((v) => tag(v).split('-')[0] === lang) ?? null;
}
