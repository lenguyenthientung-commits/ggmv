import { useEffect, useRef } from 'react';
import { collect, markVisit, playFx, unlockSecret } from './badges';
import { THEMES, ThemeId, Mode } from './theme';
import { WORLDS } from './seasons/worlds';

const TAB_COUNT = 6;
const IDLE_MS = 3 * 60_000;
const AWAY_MS = 10 * 60_000;

interface Watched {
  tab: string;
  themeId: ThemeId;
  mode: Mode;
  worldId?: string;
  screeningId?: string;
}

// Secrets that come from how and when the app is used. Everything stays in this browser.
export function useSecretWatch({ tab, themeId, mode, worldId, screeningId }: Watched) {
  const bottomAt = useRef(0);

  // Time of day and calendar
  useEffect(() => {
    const tick = () => {
      const now = new Date();
      const two = (n: number) => String(n).padStart(2, '0');
      markVisit(`${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`);
      if (now.getHours() < 4) unlockSecret('NIGHT_SHIFT');
      if (now.getHours() === 22 && now.getMinutes() === 4) unlockSecret('LIGHTNING');
      if (now.getDay() === 5 && now.getDate() === 13) unlockSecret('FRIDAY_13');
    };
    tick();
    const timer = setInterval(tick, 20_000);
    return () => clearInterval(timer);
  }, []);

  // Sitting still, leaving the seat, rewinding, turning the screen, printing, losing the network
  useEffect(() => {
    let idle: ReturnType<typeof setTimeout>;
    let hiddenAt = 0;
    let wasOffline = false;
    const stir = () => {
      clearTimeout(idle);
      if (!document.hidden) idle = setTimeout(() => unlockSecret('DOZED_OFF'), IDLE_MS);
    };
    const onVisibility = () => {
      if (document.hidden) hiddenAt = Date.now();
      else if (hiddenAt && Date.now() - hiddenAt >= AWAY_MS) unlockSecret('BATHROOM');
      stir();
    };
    const onScroll = () => {
      stir();
      const depth = document.documentElement.scrollHeight - window.innerHeight;
      if (depth > 1500 && window.scrollY >= depth - 80) bottomAt.current = Date.now();
      else if (window.scrollY < 40 && Date.now() - bottomAt.current < 2000) {
        bottomAt.current = 0;
        playFx('oldfilm');
        unlockSecret('REWIND');
      }
    };
    const onResize = () => {
      if (window.innerWidth >= window.innerHeight * 2) unlockSecret('CINEMASCOPE');
    };
    const onPrint = () => unlockSecret('PRINT_COPY');
    const onOffline = () => { wasOffline = true; };
    const onOnline = () => { if (wasOffline) unlockSecret('BLACKOUT'); };

    stir();
    const listeners: [EventTarget, string, () => void][] = [
      [window, 'pointermove', stir], [window, 'pointerdown', stir], [window, 'keydown', stir],
      [window, 'scroll', onScroll], [window, 'resize', onResize], [window, 'beforeprint', onPrint],
      [window, 'offline', onOffline], [window, 'online', onOnline], [document, 'visibilitychange', onVisibility],
    ];
    listeners.forEach(([target, name, fn]) => target.addEventListener(name, fn, { passive: true }));
    return () => {
      clearTimeout(idle);
      listeners.forEach(([target, name, fn]) => target.removeEventListener(name, fn));
    };
  }, []);

  // One take through every room
  const take = useRef<{ tab: string; at: number }[]>([]);
  useEffect(() => {
    bottomAt.current = 0; // a tab change also jumps the scroll; that is not a rewind
    take.current = [...take.current, { tab, at: Date.now() }].slice(-TAB_COUNT);
    const distinct = new Set(take.current.map((t) => t.tab)).size;
    if (distinct === TAB_COUNT && Date.now() - take.current[0].at <= 20_000) unlockSecret('LONG_TAKE');
  }, [tab]);

  useEffect(() => {
    if (collect('ggmv_themes_tried', themeId) >= THEMES.length) unlockSecret('TECHNICOLOR');
  }, [themeId]);

  useEffect(() => {
    if (worldId && collect('ggmv_worlds_visited', worldId) >= WORLDS.length) unlockSecret('MULTIVERSE');
  }, [worldId]);

  useEffect(() => {
    if (screeningId && collect('ggmv_screenings_opened', screeningId) >= 5) unlockSecret('TRAILER_BINGE');
  }, [screeningId]);

  const lastMode = useRef(mode);
  useEffect(() => {
    const hour = new Date().getHours();
    if (mode === 'dark' && lastMode.current !== 'dark' && hour >= 10 && hour < 15) unlockSecret('DAY_FOR_NIGHT');
    lastMode.current = mode;
  }, [mode]);
}
