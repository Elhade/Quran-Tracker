// Voice → text, on the device (spec V4 § 3.6, Q13). Whisper through transformers.js, loaded on demand (the model is cached by the browser
// after the first download); fallback: the browser's SpeechRecognition (which sends audio to the browser vendor). Browser only.

const LIB = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3';
const MODEL = 'Xenova/whisper-tiny';

type Asr = (audio: Float32Array, opts: Record<string, unknown>) => Promise<{ text: string }>;
let asr: Promise<Asr> | null = null;

function loadWhisper(onProgress?: (p: number) => void): Promise<Asr> {
  if (!asr) {
    asr = (async () => {
      const lib = await import(/* webpackIgnore: true */ LIB);
      const pipe = await lib.pipeline('automatic-speech-recognition', MODEL, {
        progress_callback: (e: { progress?: number }) => { if (e.progress != null) onProgress?.(e.progress); },
      });
      return pipe as Asr;
    })();
    asr.catch(() => { asr = null; });
  }
  return asr;
}

/** Decode a recording to 16 kHz mono samples, as Whisper expects. */
async function samples(blob: Blob): Promise<Float32Array> {
  const ctx = new AudioContext({ sampleRate: 16000 });
  try {
    const buf = await ctx.decodeAudioData(await blob.arrayBuffer());
    return buf.getChannelData(0);
  } finally { void ctx.close(); }
}

export async function transcribe(blob: Blob, lang: string, onProgress?: (p: number) => void): Promise<string> {
  const run = await loadWhisper(onProgress);
  const out = await run(await samples(blob), { language: lang, task: 'transcribe', chunk_length_s: 30 });
  return out.text.trim();
}

/** Live dictation with the browser engine, when there is no model. Returns a stop function. */
export function dictate(lang: string, onText: (t: string) => void, onEnd: () => void): (() => void) | null {
  const W = window as unknown as { SpeechRecognition?: new () => SR; webkitSpeechRecognition?: new () => SR };
  const Ctor = W.SpeechRecognition ?? W.webkitSpeechRecognition;
  if (!Ctor) return null;
  const r = new Ctor();
  r.lang = lang; r.interimResults = false; r.continuous = true;
  r.onresult = (e) => onText(Array.from(e.results).map((x) => x[0].transcript).join(' ').trim());
  r.onend = onEnd; r.onerror = onEnd;
  r.start();
  return () => r.stop();
}
interface SR { lang: string; interimResults: boolean; continuous: boolean; start(): void; stop(): void; onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void; onend: () => void; onerror: () => void }

export const LANGS: { code: string; label: string }[] = [{ code: 'fr', label: 'Français' }, { code: 'ar', label: 'Arabe' }, { code: 'en', label: 'Anglais' }];
