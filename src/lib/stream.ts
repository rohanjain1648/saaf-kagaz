/** Sent when a model breaks off and another one starts the reply again. */
export const RESTART = '\u0000';

/** The reply so far, without anything a failed model left behind. */
export const latestReply = (text: string) => text.slice(text.lastIndexOf(RESTART) + 1);
