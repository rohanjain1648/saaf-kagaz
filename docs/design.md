# Saaf Kagaz: design

Written 13 December 2026, during the hackathon, before the code.

## Who and why

A student or worker who moves to another Indian state and is handed a rent
agreement in legal English. They may read Hindi, Odia or Tamil far better. They
sign because the room is needed tonight. The cost arrives later: a forfeited
deposit, a daily late fee, two months' notice nobody mentioned.

The app should answer four questions before they sign: what does this say, what
must I do and by when, what could hurt me, and where exactly does it say that.

## Goals

- All seven must-haves in the brief, working on a phone.
- Nobody has to trust the AI. Every statement leads back to the line it came from.
- The whole interface, not only the summary, is in the reader's language.

## Not goals

- Legal advice, drafting or negotiation.
- Accounts or a server-side document store.

## Approaches considered

1. **Send the PDF to a model and print its answer.** Quickest. The quotes are
   whatever the model types, so a wrong quote looks exactly like a right one.
2. **Embeddings and retrieval.** Useful for books. A rent agreement is 2 to 10
   pages and fits in context whole, and retrieval can miss the clause that matters.
3. **Numbered lines, then check (chosen).** The browser turns the document into
   numbered lines. The model sees all of them and may only cite line numbers. The
   app looks the line up and prints it, so a quotation cannot be invented. Plain
   code then checks numbers and dates against the cited lines.

## Flow

    PDF with text --> pdf.js in the browser ----------+
    photo or scan --> vision model, one call per page -+--> numbered lines
                                                              |
                                    explain (structured output, streamed)
                                                              |
                                     verify.ts (plain code, in the browser)
                                                              |
                          summary, key facts, warnings, checklist, questions

## When the AI gets it wrong

| Failure | What happens |
|---|---|
| Cites a line that doesn't exist | Citation dropped. With none left, the item is marked unconfirmed |
| Right number, wrong line | Code finds the line that has the number and points there |
| Number isn't in the document | Item is marked "not confirmed" in the interface |
| Misses an amount or date | A scan of the document lists every figure no item covers |
| Answers without a source | Answer is replaced by "the document doesn't say" |
| Translation changes a number | Retried once, then the untranslated text is shown |
| Model or provider is down | Next model in the list is tried |

## Law references

Warnings may point to a short list of rules in `src/lib/norms.ts`, each written by
hand from the published text. The model picks an id from the list. It never writes
the legal text itself, and the page keeps "what your document says" apart from
"what is usual".

## Privacy

Text and page images are held in the browser's memory. They go to the server only
to be processed and are not stored or logged there. Saving on the device is off
until the reader turns it on, and one button deletes everything.
