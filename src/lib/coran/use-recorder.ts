'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { MAX_AUDIO_S, recorderMime, secondsLeft } from '@/lib/coran/notes';

export interface Clip { blob: Blob; seconds: number }

/** Microphone recorder, 60 s at most with a visible countdown. The permission is asked when recording starts, never at load. */
export function useRecorder() {
  const [recording, setRecording] = useState(false);
  const [left, setLeft] = useState(MAX_AUDIO_S);
  const [clip, setClip] = useState<Clip | null>(null);
  const [error, setError] = useState('');
  const rec = useRef<MediaRecorder | null>(null);
  const startAt = useRef(0);
  const chunks = useRef<Blob[]>([]);

  useEffect(() => {
    if (!recording) return;
    const t = window.setInterval(() => { const l = secondsLeft(Date.now() - startAt.current); setLeft(l); if (l === 0) rec.current?.stop(); }, 250);
    return () => window.clearInterval(t);
  }, [recording]);
  useEffect(() => () => { if (rec.current?.state === 'recording') rec.current.stop(); }, []);

  const start = useCallback(async () => {
    setError(''); setClip(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') { setError('L’enregistrement n’est pas disponible sur ce navigateur.'); return; }
    let stream: MediaStream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); }
    catch { setError('Micro refusé. Autorise-le dans les réglages du navigateur (icône de cadenas à côté de l’adresse), puis réessaie.'); return; }
    const mime = recorderMime((t) => MediaRecorder.isTypeSupported(t));
    const r = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
    chunks.current = [];
    r.ondataavailable = (e) => e.data.size && chunks.current.push(e.data);
    r.onstop = () => {
      stream.getTracks().forEach((t) => t.stop());
      setClip({ blob: new Blob(chunks.current, { type: r.mimeType }), seconds: Math.min(MAX_AUDIO_S, Math.max(1, Math.round((Date.now() - startAt.current) / 1000))) });
      setRecording(false);
    };
    rec.current = r; startAt.current = Date.now(); setLeft(MAX_AUDIO_S); r.start(); setRecording(true);
  }, []);
  const stop = useCallback(() => rec.current?.stop(), []);
  const reset = useCallback(() => { setClip(null); setError(''); }, []);
  return { recording, left, clip, error, start, stop, reset };
}
