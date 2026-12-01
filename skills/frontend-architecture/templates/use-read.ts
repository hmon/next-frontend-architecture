"use client";
// platform/src/use-read.ts — read hooks with the four-state contract:
// idle | loading | failed | ready; `failed` holds until a read succeeds;
// a superseded read never overwrites a newer one; `path` null reads nothing.
import { useEffect, useRef, useState } from "react";
import { call, query, type Answer, type Problem } from "./api";

export type ReadStatus = "idle" | "loading" | "failed" | "ready";

function useAttempts(path: string | null) {
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const latest = useRef(0);
  useEffect(() => setFailed(false), [path]);
  const begin = () => {
    const mine = ++latest.current;
    return () => mine === latest.current;
  };
  return { failed, setFailed, attempt, retry: () => setAttempt((n) => n + 1), begin };
}

export type Read<T> = { status: ReadStatus; data?: T; failed: boolean; problem?: Problem; retry: () => void };

/**
 * One record by GET (or by `fetcher` when it takes more than one call; `path`
 * is then only the key). Bump `round` to read again after a write; the last
 * value stays on screen while the same path reads again.
 */
export function useRead<T>(path: string | null, round = 0, fetcher?: () => Promise<Answer<T>>): Read<T> {
  const [status, setStatus] = useState<ReadStatus>(path ? "loading" : "idle");
  const [data, setData] = useState<T>();
  const [problem, setProblem] = useState<Problem>();
  const { failed, setFailed, attempt, retry, begin } = useAttempts(path);
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;
  useEffect(() => {
    setData(undefined);
    setProblem(undefined);
  }, [path]);
  useEffect(() => {
    const newest = begin();
    if (!path) return setStatus("idle");
    setStatus("loading");
    void (fetcherRef.current?.() ?? call<T>("GET", path)).then((answer) => {
      if (!newest()) return;
      setFailed(!answer.ok);
      setData(answer.ok ? answer.data : undefined);
      setProblem(answer.ok ? undefined : answer.problem);
      setStatus(answer.ok ? "ready" : "failed");
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- begin/setFailed are per-render helpers over refs
  }, [path, round, attempt]);
  return { status, data, failed, problem, retry };
}

export type Page<T> = { items: T[]; next_cursor: string | null };

export type PagedList<T> = {
  status: ReadStatus;
  problem?: Problem;
  items: T[];
  hasPrevious: boolean;
  hasNext: boolean;
  previous: () => void;
  next: () => void;
  retry: () => void;
  /** Back to the first page and read again (after a write). */
  reload: () => void;
};

/**
 * A list paged by keyset cursor (`limit`, `cursor` -> `{ items, next_cursor }`).
 * Previous goes back through the cursors already followed. No total, no page numbers.
 * shortcut: assumes the cursor API shape above; adapt for offset paging.
 */
export function usePagedList<T>(path: string | null, limit = 25): PagedList<T> {
  const [cursors, setCursors] = useState<(string | null)[]>([null]);
  const [status, setStatus] = useState<ReadStatus>(path ? "loading" : "idle");
  const [page, setPage] = useState<Page<T>>({ items: [], next_cursor: null });
  const [problem, setProblem] = useState<Problem>();
  const [attempt, setAttempt] = useState(0);
  const latest = useRef(0);
  const cursor = cursors[cursors.length - 1];

  useEffect(() => setCursors([null]), [path]);

  useEffect(() => {
    const mine = ++latest.current;
    if (!path) return setStatus("idle");
    setStatus("loading");
    const joiner = path.includes("?") ? "&" : "?";
    void call<Page<T>>("GET", `${path}${joiner}${query({ limit, cursor }).slice(1)}`).then((answer) => {
      if (mine !== latest.current) return;
      if (answer.ok) {
        setPage(answer.data);
        setProblem(undefined);
        setStatus("ready");
      } else {
        setProblem(answer.problem);
        setStatus("failed");
      }
    });
  }, [path, limit, cursor, attempt]);

  return {
    status,
    problem,
    items: page.items,
    hasPrevious: cursors.length > 1,
    hasNext: !!page.next_cursor,
    previous: () => setCursors((c) => (c.length > 1 ? c.slice(0, -1) : c)),
    next: () => {
      const nextCursor = page.next_cursor;
      if (nextCursor) setCursors((c) => [...c, nextCursor]);
    },
    retry: () => setAttempt((n) => n + 1),
    reload: () => {
      setCursors([null]);
      setAttempt((n) => n + 1);
    },
  };
}
