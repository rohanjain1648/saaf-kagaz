'use client';

import { useState, type FormEvent } from 'react';
import { useI18n } from '@/i18n';
import type { UiKey } from '@/i18n/en';
import { ask, type AskReply } from '@/lib/api';
import { Quote, Unconfirmed, useViewer } from './source';
import { Button, Notice } from './ui';
import { errorKey } from './use-document';

/** `reply` is null while the answer is on its way. */
type Turn = { question: string; reply: AskReply | null };

const EXAMPLES = ['ask.example1', 'ask.example2', 'ask.example3'] as const;

export function Ask({ isRental }: { isRental: boolean }) {
  const { t, lang } = useI18n();
  const { doc, show } = useViewer();
  const [turns, setTurns] = useState<Turn[]>([]);
  const [question, setQuestion] = useState('');
  const [error, setError] = useState<UiKey | null>(null);
  const waiting = turns.at(-1)?.reply === null;

  const send = async (text: string) => {
    const asked = text.trim();
    if (!asked || waiting) return;
    const history = turns.flatMap(({ question: earlier, reply }) =>
      reply
        ? [{ question: earlier, answer: reply.found ? reply.answer.map((s) => s.text).join(' ') : 'The document does not say.' }]
        : [],
    );
    setError(null);
    setQuestion('');
    setTurns((all) => [...all, { question: asked, reply: null }]);
    try {
      const reply = await ask(doc.lines, lang, asked, history);
      setTurns((all) => [...all.slice(0, -1), { question: asked, reply }]);
      if (reply.found) show([...new Set(reply.answer.flatMap((s) => s.lines))].sort((a, b) => a - b));
    } catch (problem) {
      setTurns((all) => all.slice(0, -1));
      setQuestion(asked);
      setError(errorKey(problem));
    }
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    void send(question);
  };

  return (
    <>
      <p className="-mt-3 mb-5 text-soft">{t('ask.body')}</p>
      <div aria-live="polite" className="space-y-8">
        {turns.map((turn, i) => (
          <article key={i} className="max-w-[65ch]">
            <h3 dir="auto" className="text-xl font-semibold">
              {turn.question}
            </h3>
            {turn.reply ? <Reply reply={turn.reply} /> : <p className="mt-2 animate-pulse text-soft">{t('ask.thinking')}</p>}
          </article>
        ))}
      </div>
      {turns.length === 0 && isRental && (
        <div className="mb-5 flex flex-wrap gap-2">
          {EXAMPLES.map((key) => (
            <Button key={key} onClick={() => send(t(key))}>
              {t(key)}
            </Button>
          ))}
        </div>
      )}
      {error && (
        <div className="mt-4">
          <Notice>{t(error)}</Notice>
        </div>
      )}
      <form onSubmit={submit} className="mt-6 flex max-w-[65ch] gap-2">
        <input
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          maxLength={600}
          dir="auto"
          aria-label={t('ask.placeholder')}
          placeholder={t('ask.placeholder')}
          className="min-w-0 flex-1 rounded-md border-2 border-rule px-4 py-2.5 placeholder:text-soft focus:border-stamp"
        />
        <Button kind="main" type="submit" disabled={waiting || !question.trim()}>
          {t('ask.send')}
        </Button>
      </form>
    </>
  );
}

function Reply({ reply }: { reply: AskReply }) {
  const { t } = useI18n();
  if (!reply.found) {
    return (
      <div className="mt-2">
        <p className="font-medium">{t('ask.notFound')}</p>
        {reply.askThem && (
          <p className="mt-1 text-soft">
            {t('ask.askThem')}: {reply.askThem}
          </p>
        )}
      </div>
    );
  }
  return (
    <div className="mt-2 space-y-4">
      {reply.answer.map((sentence, i) => (
        <div key={i}>
          <p>{sentence.text}</p>
          {sentence.check === 'unconfirmed' && <Unconfirmed>{t('ask.check')}</Unconfirmed>}
          <Quote lines={sentence.lines} />
        </div>
      ))}
    </div>
  );
}
