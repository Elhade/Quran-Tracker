'use client';
import { useEffect, useRef, useState } from 'react';
import { Loader2, Mic, Play, Square, Trash2 } from 'lucide-react';
import BottomSheet from './BottomSheet';
import ConfirmModal from './ConfirmModal';
import { BRAND } from './AppShell';
import { useNotesStore } from '@/store/useNotesStore';
import { MAX_AUDIO_S, MAX_NOTE, cleanText, notesOf, recorderMime, secondsLeft } from '@/lib/coran/notes';
import { deleteClip, getClip, putClip } from '@/lib/coran/audio-db';
import { LANGS, dictate, transcribe } from '@/lib/coran/transcribe';
import { todayISO } from '@/lib/revision/schedule';

const LANG_KEY = 'qt:note-lang';

/** Note on one word: audio (60 s at most) on top, its transcription below (editable, 280 characters). */
export default function NoteSheet({ page, word, onClose }: { page: number; word: string | null; onClose: () => void }) {
  const existing = useNotesStore((s) => (word ? notesOf(s.notes, undefined, page).find((n) => n.word === word) : undefined));
  const [text, setText] = useState('');
  const [clip, setClip] = useState<{ key: string; seconds: number; mime: string } | null>(null);
  const [rec, setRec] = useState<{ start: number } | null>(null);
  const [left, setLeft] = useState(MAX_AUDIO_S);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState('');
  const [lang, setLang] = useState('fr');
  const [del, setDel] = useState(false);
  const recorder = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const player = useRef<HTMLAudioElement | null>(null);
  const stopDictation = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (!word) return;
    setText(existing?.text ?? ''); setMsg(''); setBusy(null); setRec(null);
    setClip(existing?.audio ? { key: existing.audio, seconds: existing.seconds ?? 0, mime: existing.mime ?? '' } : null);
    setLang(localStorage.getItem(LANG_KEY) ?? 'fr');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [word]);

  // countdown while recording, automatic stop at 60 s
  useEffect(() => {
    if (!rec) return;
    const t = window.setInterval(() => {
      const l = secondsLeft(Date.now() - rec.start);
      setLeft(l);
      if (l === 0) recorder.current?.stop();
    }, 250);
    return () => window.clearInterval(t);
  }, [rec]);
  useEffect(() => () => { recorder.current?.state === 'recording' && recorder.current.stop(); stopDictation.current?.(); }, []);

  const start = async () => {
    setMsg('');
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') { setMsg('L’enregistrement n’est pas disponible sur ce navigateur.'); return; }
    let stream: MediaStream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); }
    catch { setMsg('Micro refusé. Autorise-le dans les réglages du navigateur (icône de cadenas, à côté de l’adresse), puis réessaie.'); return; }
    const mime = recorderMime((t) => MediaRecorder.isTypeSupported(t));
    const r = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
    chunks.current = [];
    r.ondataavailable = (e) => e.data.size && chunks.current.push(e.data);
    r.onstop = async () => {
      stream.getTracks().forEach((t) => t.stop());
      const started = Date.now();
      const blob = new Blob(chunks.current, { type: r.mimeType });
      const seconds = Math.min(MAX_AUDIO_S, Math.max(1, Math.round((started - recStart.current) / 1000)));
      setRec(null);
      const key = `${page}-${word}-${started}`;
      try { await putClip(key, blob); } catch { setMsg('Impossible de garder l’audio sur cet appareil.'); return; }
      if (clip) deleteClip(clip.key).catch(() => {});
      setClip({ key, seconds, mime: r.mimeType });
      setBusy('Transcription…');
      try {
        const out = await transcribe(blob, lang, (p) => setBusy(`Téléchargement du modèle… ${Math.round(p)} %`));
        if (out) setText((t) => cleanText(t ? `${t} ${out}` : out));
      } catch {
        setMsg('La transcription automatique n’est pas disponible : écris ta note, ou utilise la dictée.');
      } finally { setBusy(null); }
    };
    recStart.current = Date.now();
    recorder.current = r;
    r.start();
    setLeft(MAX_AUDIO_S);
    setRec({ start: recStart.current });
  };
  const recStart = useRef(0);

  const play = async () => {
    if (!clip) return;
    const blob = await getClip(clip.key);
    if (!blob) { setMsg('Audio introuvable sur cet appareil.'); return; }
    player.current?.pause();
    player.current = new Audio(URL.createObjectURL(blob));
    void player.current.play();
  };

  const dictation = () => {
    if (stopDictation.current) { stopDictation.current(); return; }
    const stop = dictate(lang === 'ar' ? 'ar-SA' : lang === 'en' ? 'en-US' : 'fr-FR', (t) => setText(cleanText(t)), () => { stopDictation.current = null; setBusy(null); });
    if (!stop) { setMsg('La dictée n’est pas disponible sur ce navigateur.'); return; }
    stopDictation.current = stop; setBusy('Dictée… (l’audio est traité par ton navigateur)');
  };

  const save = () => {
    if (!word) return;
    useNotesStore.getState().save(page, { id: existing?.id ?? `${Date.now()}`, word, text, audio: clip?.key, seconds: clip?.seconds, mime: clip?.mime, date: todayISO() });
    onClose();
  };
  const remove = () => {
    if (!word) return;
    if (existing?.audio) deleteClip(existing.audio).catch(() => {});
    if (clip && clip.key !== existing?.audio) deleteClip(clip.key).catch(() => {});
    useNotesStore.getState().remove(page, word);
    onClose();
  };

  return (
    <>
      <BottomSheet open={!!word} title="Note sur le mot" onClose={onClose}>
        <div className="overflow-y-auto px-5 pb-6 space-y-4">
          <div className="rounded-xl bg-sunken p-3 flex items-center gap-3">
            {rec ? (
              <>
                <button onClick={() => recorder.current?.stop()} aria-label="Arrêter l’enregistrement" className="w-12 h-12 rounded-full bg-danger text-on-brand flex items-center justify-center"><Square size={18} /></button>
                <span className="font-bold tabular-nums text-[18px]" role="timer">0:{String(MAX_AUDIO_S - left).padStart(2, '0')} / 1:00</span>
              </>
            ) : (
              <>
                <button onClick={start} aria-label={clip ? 'Réenregistrer' : 'Enregistrer'} className="w-12 h-12 rounded-full text-on-brand flex items-center justify-center" style={{ background: BRAND }}><Mic size={20} /></button>
                {clip ? (
                  <button onClick={play} className="min-h-[44px] px-3 rounded-lg border border-line bg-surface flex items-center gap-2 font-semibold"><Play size={16} />Écouter · {clip.seconds} s</button>
                ) : <span className="text-[14px] text-ink-3">Audio facultatif · 1 min au plus</span>}
              </>
            )}
          </div>

          <label className="block">
            <span className="flex items-center justify-between text-[13px] text-ink-3 mb-1">
              <span>Transcription (modifiable)</span>
              <select value={lang} onChange={(e) => { setLang(e.target.value); localStorage.setItem(LANG_KEY, e.target.value); }} aria-label="Langue de la transcription" className="bg-transparent text-ink font-semibold">
                {LANGS.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}
              </select>
            </span>
            <textarea value={text} onChange={(e) => setText(cleanText(e.target.value))} rows={4} maxLength={MAX_NOTE} className="w-full px-3 py-2 rounded-xl border border-line bg-surface text-[15px]" />
            <span className="flex justify-between text-[12px] text-ink-3"><span>Relis-la : elle peut contenir des erreurs.</span><span className="tabular-nums">{text.length} / {MAX_NOTE}</span></span>
          </label>
          {busy && <p className="text-[13px] text-ink-3 flex items-center gap-2" role="status"><Loader2 size={14} className="animate-spin" />{busy}</p>}
          {msg && <p className="text-[13px] text-danger" role="alert">{msg}</p>}
          <button onClick={dictation} className="text-[13px] font-semibold underline text-ink-2">Dicter au clavier vocal du navigateur</button>

          <div className="flex gap-2">
            {existing && <button onClick={() => setDel(true)} aria-label="Supprimer la note" className="min-h-[48px] w-12 rounded-xl border border-line-soft text-danger flex items-center justify-center"><Trash2 size={18} /></button>}
            <button onClick={onClose} className="min-h-[48px] px-4 rounded-xl border border-line font-semibold">Annuler</button>
            <button onClick={save} disabled={!!rec} className="flex-1 min-h-[48px] rounded-xl text-on-brand font-bold disabled:opacity-50" style={{ background: BRAND }}>Enregistrer</button>
          </div>
        </div>
      </BottomSheet>
      {del && <ConfirmModal title="Supprimer la note ?" onClose={() => setDel(false)} actions={[{ label: 'Supprimer', onConfirm: remove }]}>Le texte et l’audio de cette note seront supprimés.</ConfirmModal>}
    </>
  );
}
