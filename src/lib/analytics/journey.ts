/**
 * The path a visitor takes through the site, and how long they stay on each
 * page.
 *
 * "Two guests started a booking" told Chris nothing he could act on. "Landed
 * on the Blue Hole guide from Google, read it for four minutes, went to the
 * Blue Hole tour, opened the booking form, left" is a different kind of
 * sentence: it says what they wanted and where we lost them.
 *
 * It lives in sessionStorage, so it is one visit, in this tab, and it is gone
 * when the tab is. Nothing here identifies a person — only paths and seconds,
 * tied to the same anonymous session id the rest of the tracking already uses.
 *
 * Only *visible* time counts. A tab left open in the background behind someone
 * else's work is not four hours of interest, and counting it that way would
 * make every report a lie.
 */

const KEY = 'ra_journey';
const MAX_PAGES = 40;
/** Never send more than once every 25 s; the server also caps at one a minute. */
const MIN_GAP_MS = 25_000;

export interface Step {
  /** Path only — never the query string, which can carry personal data. */
  p: string;
  /** Visible seconds on this page. */
  s: number;
}

interface State {
  steps: Step[];
  /** Index of the page currently being timed. */
  i: number;
  /** When the current page last became visible. 0 = not counting. */
  since: number;
  /** Last time we sent, so we do not beacon on every hop. */
  sent: number;
}

function read(): State {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (raw) {
      const v = JSON.parse(raw) as State;
      if (Array.isArray(v?.steps)) return v;
    }
  } catch {
    /* private mode, blocked storage — fall through to a fresh one */
  }
  return { steps: [], i: -1, since: 0, sent: 0 };
}

function write(st: State): void {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(st));
  } catch {
    /* nothing to do; the journey is a nice-to-have, never load-bearing */
  }
}

/** Fold the time since the clock started into the page being timed. */
function settle(st: State, now: number): void {
  if (st.i < 0 || !st.since) return;
  const step = st.steps[st.i];
  if (step) step.s += Math.max(0, Math.round((now - st.since) / 1000));
  st.since = 0;
}

/** Call on every route change. Closes the last page's clock and opens one. */
export function enterPage(path: string): void {
  const now = Date.now();
  const st = read();
  settle(st, now);
  const last = st.steps[st.steps.length - 1];
  if (last && last.p === path) {
    // Same page again (a hash change, a re-render) — keep one entry.
    st.i = st.steps.length - 1;
  } else if (st.steps.length < MAX_PAGES) {
    st.steps.push({ p: path, s: 0 });
    st.i = st.steps.length - 1;
  } else {
    st.i = st.steps.length - 1;
  }
  st.since = now;
  write(st);
}

/** Stop counting (tab hidden). */
export function pausePage(): void {
  const st = read();
  settle(st, Date.now());
  write(st);
}

/** Start counting again (tab visible). */
export function resumePage(): void {
  const st = read();
  if (st.i >= 0) st.since = Date.now();
  write(st);
}

/**
 * The journey as it stands. Returns nothing when there is not yet anything
 * worth sending — a single page with a couple of seconds on it is noise.
 */
export function snapshot(force = false): Step[] | undefined {
  const now = Date.now();
  const st = read();
  settle(st, now);
  const total = st.steps.reduce((n, s) => n + s.s, 0);
  const worth = st.steps.length > 1 || total >= 10;
  if (!worth) {
    write(st);
    return undefined;
  }
  if (!force && now - st.sent < MIN_GAP_MS) {
    write(st);
    return undefined;
  }
  st.sent = now;
  // The clock restarts from now, since the time so far is banked in the steps.
  if (st.i >= 0) st.since = now;
  write(st);
  return st.steps.map((s) => ({ p: s.p, s: s.s }));
}
