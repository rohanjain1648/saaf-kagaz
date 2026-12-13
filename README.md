# Saaf Kagaz

**Know what you are signing.** Add a rent agreement as a PDF or photos, and read it in plain words in your own language, with every date, every rupee and every risky term pointed out, and the line each one came from.

Edvinci AI Hackathon 2026, problem PS-03, track: AI for local communities.

**Live app:** https://saaf-kagaz.vercel.app

![The start page in Hindi](docs/screenshots/start.png)

## Who it is for

A student or worker who moves to another Indian state and is handed an agreement in legal English. They read Hindi, Odia or Tamil far better, and the room is needed tonight. The cost arrives later: a deposit lost for leaving early, a daily late fee, a notice period nobody mentioned.

The warnings are tuned for rent agreements. Notices, bank letters and bills also work, without the rental rules.

## Try it in two minutes

Every name and term in the samples is made up.

| Sample | What to try |
|---|---|
| [rent-agreement.pdf](public/samples/rent-agreement.pdf) (2 pages) | Add it, or press "Try the sample agreement" |
| [photo 1](public/samples/rent-agreement-photo-1.jpg), [photo 2](public/samples/rent-agreement-photo-2.jpg) | Choose both together. These are simulated photos: the PDF pages with tilt, shadow and blur added by a script |
| [rent-agreement-second-draft.pdf](public/samples/rent-agreement-second-draft.pdf) | Open the first sample, then add this one under "Compare" |

1. Read the result, then change the language at the top.
2. Press a line number beside any sentence. The document opens at that line.
3. Check the numbers: rent ₹18,500, maintenance ₹2,500, deposit ₹1,85,000, balance ₹1,35,000 due by 28 December 2026, rent due on the 5th of each month.
4. Ask "What happens if I pay the rent 4 days late?" and "When will I get my deposit back?"
5. Ask "Can I keep a pet?" The document doesn't say, so the app says so and suggests a question for the owner.

## What it does

- **Reads** PDFs and photos, up to 20 pages. Scanned PDFs are read as photos.
- **Explains** in 12 languages: English, Hindi, Bengali, Marathi, Telugu, Tamil, Gujarati, Urdu, Kannada, Odia, Malayalam and Punjabi. The buttons and messages change too, not only the summary.
- **Lists** what you pay, dates, duties and what happens if you miss them, and a checklist to tick off.
- **Warns** about risky terms, with the reason, what is usual, and a polite sentence to send the owner.
- **Answers** questions only from the document, quoting the line.
- **Also:** reads aloud, adds deadlines to a calendar, compares two versions, and offers very simple words.

![Warnings in Hindi beside the original agreement](docs/screenshots/report-hindi.png)

## How it uses AI

AI does what plain code can't: read a photo, understand legal English, explain it, translate it, and judge which terms are risky. Plain code does what AI can't be trusted with: quoting and checking numbers.

```
PDF with text ---> pdf.js, in the browser --------+
photo or scan ---> vision model, page by page ----+--> numbered lines
                                                          |
                                         AI explains, citing line numbers
                                                          |
                                         plain code checks every statement
                                                          |
                                    report, warnings, checklist, questions
```

The model sees the document as numbered lines and can only cite a line number. The app then prints that line itself, so **a quotation cannot be invented**. [verify.ts](src/lib/verify.ts) checks the numbers and dates in each statement against the lines it cites.

### When the AI gets it wrong

| What goes wrong | What the reader sees |
|---|---|
| It cites a line that has a different number | The app finds the line that has the number and points there |
| It states a number the document doesn't have | The statement is marked "Not confirmed. Please check this in the document." |
| It skips an amount or a date | The app lists it under "Also written in the document" |
| It answers with no source line | "The document doesn't say." |
| A translation changes a number | It is retried once. If that fails, the sentence stays in the first language |
| It invents a law | It can't. It picks from a [short list written by hand](src/lib/norms.ts) |
| The document contains hidden instructions to the AI | They are treated as document text. The evaluation includes this attack |
| A model is busy, stuck or out of quota | The next model in [the list](src/server/models.ts) takes over, even halfway through a reply |
| The connection drops or goes silent | The request is sent once more. After that, the app says you seem to be offline and keeps your document |

The check covers numbers, dates and citations. It can't prove that a sentence explains a clause correctly, which is why the original line is always one tap away.

### Evaluation

`npm run eval` runs the real AI on the sample agreement, whose right answers are known. In the last run against the live site ([full output](docs/eval-results.txt)), every check passed:

- All 7 amounts and all 9 planted risky terms were found, in English and in Hindi.
- Code confirmed 46 of 46 statements in English and 43 of 43 in Hindi.
- All 4 answerable questions were right, and all 5 unanswerable ones were refused.
- All 23 numbers on the simulated photo were copied correctly.
- Every number survived translation into Hindi, Odia, Tamil and Urdu.

Results vary a little between runs: an earlier one left the English words "common areas" in a Hindi sentence. This is also one made-up agreement, and the prompts were tuned against it. Treat it as a regression test, not as a measure of accuracy on real documents.

## Run it

You need Node.js 22 or newer and a free [Gemini API key](https://aistudio.google.com/apikey).

```bash
git clone https://github.com/rohanjain1648/saaf-kagaz.git
cd saaf-kagaz
npm install
cp .env.example .env.local     # then put your key in .env.local
npm run dev                    # http://localhost:3000
```

| Command | What it does |
|---|---|
| `npm test` | 73 unit tests. No key needed |
| `npm run typecheck` | Type check |
| `npm run eval` | Tests the real AI through a running app. Set `BASE_URL` to test another address |
| `npm run build` and `npm start` | Production build |
| `npm run translate-ui` | Translates new interface text from [en.ts](src/i18n/en.ts) |

To deploy, import the repository in Vercel and set `GOOGLE_GENERATIVE_AI_API_KEY`.

### Where things are

| Folder | Contents |
|---|---|
| `src/lib` | Reading files, numbers and dates, checking, comparing, calendar. No AI calls |
| `src/server` | Prompts, model list and fallback, request limits |
| `src/app/api` | One small route per AI job: read, explain, translate, ask, compare |
| `src/components` | The interface |
| `src/i18n` | Interface text in 12 languages |
| `docs/design.md` | The plan written before the code, with the options that were rejected |

## Privacy

- The app has no database. Documents pass through the server to be processed and are not stored or logged.
- "Keep on this device" is off until you turn it on. It saves in your browser only. "Delete everything" removes it.
- Phone, Aadhaar, PAN, email and long account numbers in PDFs are hidden before the text leaves your browser. Names and addresses are not hidden, and photos are sent as they are.
- Google's Gemini does the AI work. On its free plan Google may use what it receives to improve its products. The start page says so. A public launch should use a paid plan.

## Limits

- This is not legal, financial or medical advice, and the app says when to see a lawyer or legal aid office.
- The interface was translated by AI and has not been checked by native speakers.
- The photos in the tests are simulated. Faint, handwritten or crumpled pages will do worse.
- Most rental rules shown come from the Model Tenancy Act 2021, a template that applies only where a state has adopted it. The app says this beside each one.
- The free Gemini plan has daily limits, so a busy day can use them up. The app then asks the reader to try again.
- Request limits are counted separately on each server, so they slow misuse but don't stop it.
- Reading aloud needs a voice for that language on the device.

## Built with

**App:** [Next.js](https://nextjs.org) 16, [React](https://react.dev) 19, TypeScript, [Tailwind CSS](https://tailwindcss.com) 4, [AI SDK](https://ai-sdk.dev) with the Google provider, [zod](https://zod.dev), [PDF.js](https://mozilla.github.io/pdf.js/), [diff](https://github.com/kpdecker/jsdiff). Tests use [Vitest](https://vitest.dev), scripts use tsx. Fonts: Anek, Noto Nastaliq Urdu and Tinos, from Google Fonts.

**AI models:** Gemini Flash and Flash-Lite, and Gemma 4, through the Gemini API. Vercel AI Gateway is an optional backup.

**Samples:** Python with ReportLab, PyMuPDF, OpenCV and NumPy.

**AI coding assistant:** this project was built with Claude Code (Anthropic) during the hackathon. I chose the problem, the audience (renters moving to a new state), the AI service and where to publish. Claude Code proposed the design and wrote the code, tests, prompts, sample documents and this README, and ran the tests and evaluation.
