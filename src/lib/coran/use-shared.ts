'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useAuthStore } from '@/store/useAuthStore';
import { useMarksStore, type Stroke } from '@/store/useMarksStore';
import { myStudents, myTeachers } from '@/lib/cloud/teaching';
import { listShared, putShared, removeShared, toStroke, type Role } from '@/lib/cloud/shared';
import type { Foreign, Sink } from '@/components/InkLayer';
import { supabase } from '@/lib/supabase';

/** Student side: teacher annotations on this page (drawn dotted with a « P »), and — if the student shares — a copy of the own strokes for the teacher. */
export function useStudentSharing(page: number | null, enabled: boolean): Foreign[] {
  const user = useAuthStore((s) => s.user);
  const [links, setLinks] = useState<{ id: string; share: boolean }[]>([]);
  const [foreign, setForeign] = useState<Foreign[]>([]);
  const own = useMarksStore((s) => (page != null ? s.marks[page] : undefined));
  const pushed = useRef<Map<string, Set<string>>>(new Map());

  useEffect(() => {
    if (!enabled || !user || !supabase) { setLinks([]); return; }
    myTeachers().then((l) => setLinks(l.filter((x) => x.status === 'active').map((x) => ({ id: x.link_id, share: x.share_strokes })))).catch(() => setLinks([]));
  }, [user, enabled]);

  useEffect(() => {
    if (page == null || !links.length) { setForeign([]); return; }
    let live = true;
    Promise.all(links.map((l) => listShared(l.id, page).catch(() => []))).then((rows) => {
      if (live) setForeign(rows.flat().filter((r) => r.author_role === 'prof').map(toStroke));
    });
    return () => { live = false; };
  }, [page, links]);

  // copy of the own strokes, only while « Partager mes tracés » is on
  useEffect(() => {
    if (page == null || !user) return;
    const t = window.setTimeout(() => {
      links.filter((l) => l.share).forEach(async (l) => {
        const key = `${l.id}:${page}`;
        const before = pushed.current.get(key) ?? new Set<string>();
        const now = new Set((own ?? []).map((s) => s.id));
        try {
          await Promise.all((own ?? []).map((stroke) => putShared({ id: stroke.id, linkId: l.id, ownerId: user.id, authorId: user.id, role: 'eleve', page, stroke })));
          await removeShared(l.id, Array.from(before).filter((id) => !now.has(id)));
          pushed.current.set(key, now);
        } catch { /* offline: tried again at the next change */ }
      });
    }, 1500);
    return () => window.clearTimeout(t);
  }, [own, page, links, user]);

  return foreign;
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
  const [tick, setTick] = useState(0);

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
  }, [linkId, user, page]);
  useEffect(() => {
    if (!linkId || page == null || warsh) return;
    let live = true;
    listShared(linkId, page).then((r) => {
      if (!live) return;
      setRows({ page, eleve: r.filter((x) => x.author_role === 'eleve').map(toStroke), prof: r.filter((x) => x.author_role === 'prof' && x.author_id === user?.id).map(toStroke) });
    }).catch(() => {});
    return () => { live = false; };
  }, [linkId, page, user, tick, warsh]);

  const current = !gone && !warsh && rows.page === page;
  const ready = !!(linkId && user && studentId && page != null && current);
  const sink: Sink = useMemo(() => {
    if (!ready) return NO_SINK;
    const role: Role = 'prof';
    return {
      strokes: rows.prof,
      add: (stroke) => { setRows((r) => ({ ...r, prof: [...r.prof, stroke] })); putShared({ id: stroke.id, linkId: linkId!, ownerId: studentId!, authorId: user!.id, role, page: page!, stroke }).catch(() => setTick((n) => n + 1)); },
      remove: (ids) => { setRows((r) => ({ ...r, prof: r.prof.filter((s) => !ids.includes(s.id)) })); removeShared(linkId!, ids).catch(() => setTick((n) => n + 1)); },
    };
  }, [ready, linkId, user, studentId, page, rows.prof]);

  return { foreign: current ? rows.eleve : [], sink, ready, gone, name };
}
