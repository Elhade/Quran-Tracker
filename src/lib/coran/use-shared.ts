'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useAuthStore } from '@/store/useAuthStore';
import { useMarksStore, type Stroke } from '@/store/useMarksStore';
import { myStudents, myTeachers } from '@/lib/cloud/teaching';
import { listShared, listTeacherMarks, putShared, removeShared, toStroke, type Role, type SharedRow } from '@/lib/cloud/shared';
import { useLiveTick } from '@/lib/cloud/live';
import type { Foreign, Sink } from '@/components/InkLayer';
import { supabase } from '@/lib/supabase';

/** Student side: teacher annotations on this page (drawn dotted with a « P »), and — if the student shares — a copy of the own strokes for the teacher. */
export function useStudentSharing(page: number | null, enabled: boolean): { foreign: Foreign[]; former: boolean } {
  const user = useAuthStore((s) => s.user);
  const tick = useLiveTick();
  // null until loaded
  const [links, setLinks] = useState<{ id: string; share: boolean }[] | null>(null);
  const [rows, setRows] = useState<{ page: number; list: SharedRow[] }>({ page: 0, list: [] });
  const own = useMarksStore((s) => (page != null ? s.marks[page] : undefined));
  // what was already sent: only new or changed strokes go out again, so a live refresh never writes anything back
  const sent = useRef(new Map<string, string>());

  useEffect(() => {
    if (!enabled || !user || !supabase) { setLinks(null); return; }
    let live = true;
    myTeachers().then((l) => {
      const next = l.filter((x) => x.status === 'active').map((x) => ({ id: x.link_id, share: x.share_strokes }));
      if (live) setLinks((before) => (JSON.stringify(before) === JSON.stringify(next) ? before : next));
    }).catch(() => {});
    return () => { live = false; };
  }, [user, enabled, tick]);

  useEffect(() => {
    if (page == null || !enabled || !user || !supabase) { setRows({ page: 0, list: [] }); return; }
    let live = true;
    listTeacherMarks(user.id, page).then((list) => { if (live) setRows({ page, list }); }).catch(() => {});
    return () => { live = false; };
  }, [page, user, enabled, tick]);

  // copy of the own strokes, only while « Partager mes tracés » is on (erasures go through the removed queue)
  useEffect(() => {
    if (page == null || !user || !enabled) return;
    const t = window.setTimeout(() => {
      (links ?? []).filter((l) => l.share).forEach((l) => (own ?? []).forEach(async (stroke) => {
        const key = `${l.id}:${stroke.id}`, value = JSON.stringify(stroke);
        if (sent.current.get(key) === value) return;
        sent.current.set(key, value);
        try { await putShared({ id: stroke.id, linkId: l.id, ownerId: user.id, authorId: user.id, role: 'eleve', page, stroke }); }
        catch { sent.current.delete(key); /* offline: tried again at the next change */ }
      }));
    }, 1500);
    return () => window.clearTimeout(t);
  }, [own, page, links, user, enabled]);

  const list = rows.page === page ? rows.list : [];
  const active = new Set(links?.map((l) => l.id));
  return { foreign: list.map(toStroke), former: !!links && list.some((r) => !active.has(r.link_id)) };
}

const NO_SINK: Sink = { strokes: [], add: () => {}, remove: () => {} };

/**
 * Teacher side: the student's page (read-only strokes) and the teacher's own annotations, written to the student's book.
 * In the student view `sink` is never undefined: while loading, after a revocation or in Warsh, nothing may reach the teacher's own book.
 */
export function useTeacherView(linkId: string | null, page: number | null, warsh = false) {
  const user = useAuthStore((s) => s.user);
  const [studentId, setStudentId] = useState<string | null>(null);
  const [name, setName] = useState<string | null>(null);
  const [gone, setGone] = useState(false);
  const [rows, setRows] = useState<{ page: number; eleve: Foreign[]; prof: Stroke[] }>({ page: 0, eleve: [], prof: [] });
  const [retry, setRetry] = useState(0);
  const tick = useLiveTick();
  // annotations still on their way to the server: a live refresh must not make them blink
  const adding = useRef(new Map<string, { page: number; stroke: Stroke }>());
  const removing = useRef(new Set<string>());

  // asked again at each page: a revocation is noticed without reloading
  useEffect(() => {
    if (!linkId || !user) return;
    let live = true;
    myStudents().then((l) => {
      if (!live) return;
      const link = l.find((x) => x.link_id === linkId && x.status === 'active');
      setStudentId(link?.student_id ?? null);
      setName(link?.student_name ?? null);
      setGone(!link);
    }).catch(() => {});
    return () => { live = false; };
  }, [linkId, user, page, tick]);
  useEffect(() => {
    if (!linkId || page == null || warsh) return;
    let live = true;
    listShared(linkId, page).then((r) => {
      if (!live) return;
      const prof: Stroke[] = r.filter((x) => x.author_role === 'prof' && x.author_id === user?.id).map(toStroke).filter((x) => !removing.current.has(x.id));
      adding.current.forEach((a) => { if (a.page === page && !prof.some((x) => x.id === a.stroke.id)) prof.push(a.stroke); });
      setRows({ page, eleve: r.filter((x) => x.author_role === 'eleve').map(toStroke), prof });
    }).catch(() => {});
    return () => { live = false; };
  }, [linkId, page, user, tick, retry, warsh]);

  const current = !gone && !warsh && rows.page === page;
  const ready = !!(linkId && user && studentId && page != null && current);
  const sink: Sink = useMemo(() => {
    if (!ready) return NO_SINK;
    const role: Role = 'prof';
    return {
      strokes: rows.prof,
      add: (stroke) => {
        adding.current.set(stroke.id, { page: page!, stroke });
        setRows((r) => ({ ...r, prof: [...r.prof, stroke] }));
        putShared({ id: stroke.id, linkId: linkId!, ownerId: studentId!, authorId: user!.id, role, page: page!, stroke })
          .then(() => { adding.current.delete(stroke.id); })
          .catch(() => { adding.current.delete(stroke.id); setRetry((n) => n + 1); });
      },
      remove: (ids) => {
        ids.forEach((id) => removing.current.add(id));
        setRows((r) => ({ ...r, prof: r.prof.filter((s) => !ids.includes(s.id)) }));
        removeShared(linkId!, ids).catch(() => { ids.forEach((id) => removing.current.delete(id)); setRetry((n) => n + 1); });
      },
    };
  }, [ready, linkId, user, studentId, page, rows.prof]);

  return { foreign: current ? rows.eleve : [], sink, ready, gone, name };
}
