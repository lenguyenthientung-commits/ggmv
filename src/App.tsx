import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Movie, ReviewSubmission, WeekendSession } from './types/cinema';
import { buildWrapped, wrappedSeason } from './utils/wrapped';
import { dayKey, nextSunday, splitSessions } from './utils/schedule';
import { Header, TABS, type Tab } from './components/Header';
import { Throwback } from './components/Throwback';
import { HeroBanner } from './components/HeroBanner';
import { MovieList } from './components/MovieList';
import { RandomWheel } from './components/RandomWheel';
import { Premiere } from './components/Premiere';
import { WeekendSessionSection } from './components/WeekendSessionSection';
import { WatchedArchive } from './components/WatchedArchive';
import { AddMovieModal } from './components/AddMovieModal';
import { CinemaScreenModal } from './components/CinemaScreenModal';
import { MovieStats } from './components/MovieStats';
import { Wrapped } from './components/Wrapped';
import { MemberAchievements } from './components/MemberAchievements';
import { CinemaRulesModal } from './components/CinemaRulesModal';
import { Shiba } from './components/Shiba';
import { ThemeId, Mode, loadTheme, loadMode, saveAppearance, applyAppearance } from './theme';
import { WorldPref, loadWorldPref, saveWorldPref, resolveWorld, worldById } from './seasons/worlds';
import { WorldCurtain } from './seasons/WorldCurtain';
import { EggEvent, DEFAULT_HOUSE_NOTE, takeUnseenEvents, markSurface, hasCrossSurfaceVisit } from './easterEggs';
import { ProjectorDust, IntermissionCard, BadgeToast, FxLayer, CinemaFactTrigger, HiddenCameo, ShibaUsher, SymmetryTitle, badgeCopy } from './components/EasterEggs';
import { clubBadges, archiveBadgeIds, takeNewArchiveBadges, findBadge } from './badges';
import { useSecretWatch } from './secretWatch';

// The open tab lives in the address (#wheel): Back returns to the previous tab and a reload stays on it
const tabFromHash = (): Tab => TABS.find(t => `#${t.id}` === window.location.hash)?.id ?? 'movies';

const readJson = async (url: string) => {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  return res.json();
};

export default function App() {
  const [currentUser, setCurrentUser] = useState<string>(() => {
    const saved = localStorage.getItem('cinebro_user');
    return !saved || saved === 'Shiba' ? 'Thành' : saved; // Shiba was merged into Thành
  });

  const [activeTab, setTab] = useState<Tab>(tabFromHash);
  const setActiveTab = (tab: Tab) => {
    if (tab !== tabFromHash()) history.pushState(null, '', `#${tab}`);
    setTab(tab);
    window.scrollTo(0, 0);
  };
  useEffect(() => {
    const onBack = () => setTab(tabFromHash());
    window.addEventListener('popstate', onBack);
    return () => window.removeEventListener('popstate', onBack);
  }, []);
  const [movies, setMovies] = useState<Movie[]>([]);
  const [sessions, setSessions] = useState<WeekendSession[]>([]);
  const [moviesLoaded, setMoviesLoaded] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [addCount, setAddCount] = useState(0);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [cinemaModalMovie, setCinemaModalMovie] = useState<Movie | null>(null);
  const [premiereMovie, setPremiereMovie] = useState<Movie | null>(null);
  const [isRulesOpen, setIsRulesOpen] = useState(false);
  const [themeId, setThemeId] = useState<ThemeId>(() => loadTheme());
  const [mode, setMode] = useState<Mode>(() => loadMode());

  // Seasonal world ("Linh hồn & Thể xác"): opt-in, off by default
  const [worldPref, setWorldPrefState] = useState<WorldPref>(() => loadWorldPref());
  const world = worldById(resolveWorld(worldPref));
  const [curtainFor, setCurtainFor] = useState<string | null>(null);
  const setWorldPref = (pref: WorldPref) => {
    saveWorldPref(pref);
    setWorldPrefState(pref);
    const next = resolveWorld(pref);
    if (next && next !== world?.id) setCurtainFor(next); // entering a new world
  };
  const closeCurtain = useCallback(() => setCurtainFor(null), []);

  // Appearance: CSS keys off <html data-theme / data-mode / data-world>
  useEffect(() => {
    applyAppearance(themeId, mode, world?.id ?? null);
    saveAppearance(themeId, mode);
    if (mode !== 'system') return;
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const follow = () => applyAppearance(themeId, mode, world?.id ?? null);
    media.addEventListener('change', follow);
    return () => media.removeEventListener('change', follow);
  }, [themeId, mode, world?.id]);

  // Persist user selection
  const handleSetUser = (name: string) => {
    setCurrentUser(name);
    localStorage.setItem('cinebro_user', name);
  };

  // Re-read the lists when anyone changed something since the last look
  const seenVersion = useRef<number | null>(null);
  const reading = useRef(false);
  const refresh = useCallback(async () => {
    if (reading.current) return;
    reading.current = true;
    try {
      const { version } = await readJson('/api/version');
      if (version !== seenVersion.current) {
        const [moviesData, sessionsData] = await Promise.all([readJson('/api/movies'), readJson('/api/sessions')]);
        seenVersion.current = version;
        setMovies(moviesData);
        setSessions(sessionsData);
        setMoviesLoaded(true);
      }
    } catch {
      setLoadFailed(true); // only shown while nothing is on screen yet; the next look tries again
    } finally {
      reading.current = false;
    }
  }, []);

  useEffect(() => {
    refresh();
    const look = () => { if (!document.hidden) refresh(); };
    const timer = setInterval(look, 5000);
    document.addEventListener('visibilitychange', look);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', look);
    };
  }, [refresh]);

  // Send one change. Returns the server's answer, or says why nothing was saved and returns null
  const save = async <T,>(url: string, method: 'POST' | 'PATCH' | 'DELETE', body?: object): Promise<T | null> => {
    let problem = 'Không kết nối được server, thay đổi chưa được lưu.';
    try {
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: body && JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) return data;
      problem = res.status === 401
        ? 'Phiên đăng nhập đã hết hạn. Tải lại trang để đăng nhập, rồi làm lại.'
        : data.error || 'Không lưu được, hãy thử lại.';
    } catch {
      // offline: the message above says it
    }
    seenVersion.current = null; // the next look re-reads the lists, whatever the screen shows now
    alert(problem);
    return null;
  };
  const putMovie = (saved: Movie) => setMovies(prev => prev.map(m => (m.id === saved.id ? saved : m)));
  const putSession = (saved: WeekendSession) => setSessions(prev => prev.map(s => (s.id === saved.id ? saved : s)));

  // Easter eggs: shared ledger + a toast the first time this viewer meets each badge
  const [eggEvents, setEggEvents] = useState<EggEvent[]>([]);
  const [toastQueue, setToastQueue] = useState<string[]>([]);
  const [creditShifted, setCreditShifted] = useState(() => hasCrossSurfaceVisit());
  const dismissToast = useCallback(() => setToastQueue(q => q.slice(1)), []);

  const fetchEggs = useCallback(async () => {
    try {
      const res = await fetch('/api/eggs');
      if (!res.ok) return;
      const events: EggEvent[] = await res.json();
      setEggEvents(events);
      const unseen = takeUnseenEvents(events);
      const unseenKeys = new Set(unseen.map(e => e.key));
      const known = new Set(events.filter(e => !unseenKeys.has(e.key)).map(e => e.eggId));
      const firsts = [...new Set(unseen.map(e => e.eggId))].filter(id => !known.has(id));
      if (firsts.length) setToastQueue(q => [...q, ...firsts]);
    } catch {
      // eggs are optional: never surface an error for them
    }
  }, []);

  useEffect(() => {
    fetchEggs();
  }, [fetchEggs]);

  // Wrapped opens by itself once per device, in season, and only on real data
  const [wrappedYear, setWrappedYear] = useState<number | null>(null);
  const wrapped = wrappedYear === null ? null : buildWrapped(movies, wrappedYear);
  useEffect(() => {
    const season = wrappedSeason(new Date());
    if (moviesLoaded && season && !localStorage.getItem(`ggmv_wrapped_seen_${season}`)) setWrappedYear(season);
  }, [moviesLoaded]);
  const closeWrapped = () => {
    localStorage.setItem(`ggmv_wrapped_seen_${wrappedYear}`, '1');
    setWrappedYear(null);
  };

  // Archive milestones are computed here, so this viewer is told about new ones here too
  useEffect(() => {
    if (!moviesLoaded) return;
    const unlocked = clubBadges(movies, []).filter(b => b.unlocked && archiveBadgeIds.includes(b.id)).map(b => b.id);
    const fresh = takeNewArchiveBadges(unlocked);
    if (fresh.length) setToastQueue(q => [...q, ...fresh]);
  }, [movies, moviesLoaded]);

  // Secret badges announce themselves from anywhere in the app
  useEffect(() => {
    const onBadge = (e: Event) => setToastQueue(q => [...q, (e as CustomEvent<string>).detail]);
    window.addEventListener('ggmv:badge', onBadge);
    return () => window.removeEventListener('ggmv:badge', onBadge);
  }, []);

  useSecretWatch({ tab: activeTab, themeId, mode, worldId: world?.id, screeningId: cinemaModalMovie?.id });

  // C4 footer credit: the wheel and the archive both visited in one sitting
  useEffect(() => {
    if (activeTab === 'wheel' || activeTab === 'archive') {
      if (markSurface(activeTab)) setCreditShifted(true);
    }
  }, [activeTab]);

  // Handle add movie. True = saved
  const handleAddMovie = async (movieData: Partial<Movie>): Promise<boolean> => {
    const saved = await save<Movie>('/api/movies', 'POST', movieData);
    if (!saved) return false;
    setMovies(prev => [saved, ...prev.filter(m => m.id !== saved.id)]);
    setAddCount(n => n + 1);
    return true;
  };

  // Handle update watchUrl for existing movie. True = saved
  const handleUpdateWatchUrl = async (movieId: string, watchUrl: string): Promise<boolean> => {
    const saved = await save<Movie>(`/api/movies/${movieId}`, 'PATCH', { watchUrl: watchUrl.trim() });
    if (saved) putMovie(saved);
    return !!saved;
  };

  // Handle delete movie
  const handleDeleteMovie = async (movieId: string) => {
    if (await save(`/api/movies/${movieId}`, 'DELETE')) setMovies(prev => prev.filter(m => m.id !== movieId));
  };

  // Handle toggle vote: shown at once, taken back if it was not saved
  const handleToggleVote = async (movieId: string) => {
    const movie = movies.find(m => m.id === movieId);
    if (!movie) return;
    const votes = movie.votes || [];
    putMovie({ ...movie, votes: votes.includes(currentUser) ? votes.filter(v => v !== currentUser) : [...votes, currentUser] });
    putMovie((await save<Movie>(`/api/movies/${movieId}/vote`, 'POST', { userName: currentUser })) ?? movie);
  };

  // Handle mark watched / unwatched. True = saved
  const handleMarkWatched = async (movie: Movie): Promise<boolean> => {
    const watched = !movie.watched;
    if (!watched && !window.confirm(`Bỏ dấu đã xem của “${movie.title}”? Ngày xem đã ghi sẽ bị xóa.`)) return false;
    putMovie({ ...movie, watched, watchedDate: watched ? new Date().toISOString().split('T')[0] : undefined });
    const saved = await save<Movie>(`/api/movies/${movie.id}/watched`, 'POST', { watched });
    putMovie(saved ?? movie);
    if (saved) fetchEggs();
    return !!saved;
  };

  // Submit one or more reviews in a single batch. Shown only once the server has them; true = saved
  const handleSubmitReviews = async (
    movieId: string,
    submissions: ReviewSubmission[],
    markWatched?: boolean
  ): Promise<boolean> => {
    try {
      const res = await fetch(`/api/movies/${movieId}/watched`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reviews: submissions, markWatched }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        alert(data.error || 'Không lưu được điểm, hãy thử lại.');
        return false;
      }
      const updated = await res.json();
      setMovies(prev => prev.map(m => (m.id === movieId ? updated : m)));
      fetchEggs();
      return true;
    } catch {
      alert('Không kết nối được server, điểm chưa được lưu.');
      return false;
    }
  };

  // Delete review
  const handleDeleteReview = async (movieId: string, reviewId: string) => {
    const saved = await save<Movie>(`/api/movies/${movieId}/reviews/${reviewId}`, 'DELETE');
    if (!saved) return;
    putMovie(saved);
    fetchEggs();
  };

  // Save judges' scores (Teng, Lộc, Thành)
  const handleUpdateJudgesScore = async (
    movieId: string,
    scoreTeng: number | null,
    scoreLoc: number | null,
    scoreThanh: number | null,
    adminNote: string
  ) => {
    try {
      const res = await fetch(`/api/movies/${movieId}/scores`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scoreTeng, scoreLoc, scoreThanh, adminNote }),
      });
      if (res.ok) {
        const updated = await res.json();
        setMovies(prev => prev.map(m => (m.id === movieId ? updated : m)));
        fetchEggs();
      } else {
        const data = await res.json().catch(() => ({}));
        alert(data.error || 'Không lưu được điểm, hãy thử lại.');
      }
    } catch {
      alert('Không kết nối được server, điểm chưa được lưu.');
    }
  };

  // Create new session
  const handleCreateSession = async (newSession: Partial<WeekendSession>) => {
    const created = await save<WeekendSession>('/api/sessions', 'POST', newSession);
    if (created) setSessions(prev => [created, ...prev.filter(s => s.id !== created.id)]);
    return created;
  };

  const handleUpdateSession = async (sessionId: string, changes: Partial<WeekendSession>) => {
    const saved = await save<WeekendSession>(`/api/sessions/${sessionId}`, 'PATCH', changes);
    if (saved) putSession(saved);
    return saved;
  };

  const handleDeleteSession = async (sessionId: string) => {
    if (await save(`/api/sessions/${sessionId}`, 'DELETE')) setSessions(prev => prev.filter(s => s.id !== sessionId));
  };

  // Put a film on the next party, or start one on that day when none is planned
  const assignToSession = (movie: Movie, day: string) =>
    upcomingSession
      ? handleUpdateSession(upcomingSession.id, { selectedMovieId: movie.id })
      : handleCreateSession({ title: 'Kèo chiếu phim', date: day, location: past[0]?.location, selectedMovieId: movie.id });

  // Select movie for upcoming weekend
  const handleSelectForWeekend = async (movie: Movie) => {
    if (await assignToSession(movie, nextSunday(new Date()))) setActiveTab('sessions');
  };

  // Lock in a film from the wheel: assign it to the session, mark it watched, and go to Bảng vàng
  // without auto-opening the rating modal (rating only opens when clicking the rating button). True = saved
  const handleLockIn = async (movie: Movie): Promise<boolean> => {
    if (!(await assignToSession(movie, dayKey(new Date())))) return false;
    if (!movie.watched && !(await handleMarkWatched(movie))) return false;
    setPremiereMovie(movie);
    setActiveTab('archive');
    return true;
  };

  // Attendee Check-in: shown at once, taken back if it was not saved
  const handleCheckin = async (
    sessionId: string,
    name: string,
    status: 'going' | 'late' | 'maybe' | 'busy',
    note?: string
  ) => {
    const session = sessions.find(s => s.id === sessionId);
    if (!session) return;
    const isMe = (a: { name: string }) => a.name.toLowerCase() === name.toLowerCase();
    putSession({
      ...session,
      attendees: session.attendees.some(isMe)
        ? session.attendees.map(a => (isMe(a) ? { ...a, status, note } : a))
        : [...session.attendees, { name, status, note }],
    });
    putSession((await save<WeekendSession>(`/api/sessions/${sessionId}/checkin`, 'POST', { name, status, note })) ?? session);
  };

  // Add snack duty. True = saved
  const handleAddSnack = async (sessionId: string, person: string, item: string): Promise<boolean> => {
    const saved = await save<WeekendSession>(`/api/sessions/${sessionId}/snack`, 'POST', { person, item });
    if (saved) putSession(saved);
    return !!saved;
  };

  const { upcoming, past } = splitSessions(sessions, dayKey(new Date()));
  const upcomingSession = upcoming[0];
  const selectedWeekendMovie = movies.find(m => m.id === upcomingSession?.selectedMovieId);
  const featuredMovies = movies
    .filter(m => !m.watched)
    .sort((a, b) => (b.votes?.length || 0) - (a.votes?.length || 0))
    .slice(0, 3);
  const shownTab = moviesLoaded ? activeTab : null; // sample films must never pass for the club's own
  return (
    <div className="min-h-screen flex flex-col">
      {/* Top Bar */}
      <Header
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        currentUser={currentUser}
        setCurrentUser={handleSetUser}
        onOpenAddModal={() => setIsAddModalOpen(true)}
        onOpenRules={() => setIsRulesOpen(true)}
        themeId={themeId}
        setThemeId={setThemeId}
        mode={mode}
        setMode={setMode}
        houseNote={DEFAULT_HOUSE_NOTE}
        world={world}
        worldPref={worldPref}
        setWorldPref={setWorldPref}
      />

      {/* Main Container */}
      <main className="relative flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-12">
        <HiddenCameo key={activeTab} movies={movies} />
        <SymmetryTitle />

        {!moviesLoaded && (
          <div className="panel screentone py-16 px-6 text-center" role="status">
            <div className="inline-block bg-card px-6 py-5 rounded-lg border-[1.5px] border-ink">
              <Shiba size={72} className="mx-auto mb-3" />
              <div className="display text-[40px]">{loadFailed ? 'Chưa tải được' : 'Đang tải…'}</div>
              {loadFailed && (
                <>
                  <p className="mt-2 text-[14px] text-ink-2 max-w-xs">Không lấy được dữ liệu của hội. Trang vẫn đang tự thử lại.</p>
                  <button onClick={() => { setLoadFailed(false); refresh(); }} className="btn btn-primary mt-5">Thử lại</button>
                </>
              )}
            </div>
          </div>
        )}

        {/* Hero: home tab only */}
        {shownTab === 'movies' && (
          <HeroBanner
            moviesCount={movies.filter(m => !m.watched).length}
            watchedCount={movies.filter(m => m.watched).length}
            upcomingSession={upcomingSession}
            selectedMovie={selectedWeekendMovie}
            featuredMovies={featuredMovies}
            onSpinClick={() => setActiveTab('wheel')}
            onAddMovieClick={() => setIsAddModalOpen(true)}
            onOpenSession={() => setActiveTab('sessions')}
            world={world}
          />
        )}

        {shownTab === 'movies' && <Throwback movies={movies} onOpenArchive={() => setActiveTab('archive')} />}

        {/* Tab 1: Kho Phim (Watchlist Vault) */}
        {shownTab === 'movies' && (
          <MovieList
            movies={movies}
            currentUser={currentUser}
            onToggleVote={handleToggleVote}
            onMarkWatched={handleMarkWatched}
            onSelectForWeekend={handleSelectForWeekend}
            onOpenTrailer={(m) => setCinemaModalMovie(m)}
            onDeleteMovie={handleDeleteMovie}
            onOpenAddModal={() => setIsAddModalOpen(true)}
            onUpdateWatchUrl={handleUpdateWatchUrl}
            onSubmitReviews={handleSubmitReviews}
            onDeleteReview={handleDeleteReview}
          />
        )}

        {/* Tab 2: Vòng Quay May Mắn (Interactive Canvas Wheel) */}
        {shownTab === 'wheel' && (
          <div>
            <RandomWheel
              movies={movies}
              currentUser={currentUser}
              onLockIn={handleLockIn}
              onOpenTrailer={(m) => setCinemaModalMovie(m)}
              onSubmitReviews={handleSubmitReviews}
              onDeleteReview={handleDeleteReview}
              onEggsChanged={fetchEggs}
            />
          </div>
        )}

        {/* Tab 3: Lịch Chiếu Cuối Tuần (Weekend Session & Snacks) */}
        {shownTab === 'sessions' && (
          <WeekendSessionSection
            sessions={sessions}
            movies={movies}
            currentUser={currentUser}
            onCheckin={handleCheckin}
            onAddSnack={handleAddSnack}
            onOpenCinemaRoom={(m) => setCinemaModalMovie(m)}
            onCreateSession={handleCreateSession}
            onUpdateSession={handleUpdateSession}
            onDeleteSession={handleDeleteSession}
          />
        )}

        {/* Tab 4: Phòng Truyền Thống / Nhật Ký Đã Xem (Watched Archive) */}
        {shownTab === 'archive' && (
          <WatchedArchive
            movies={movies}
            currentUser={currentUser}
            onOpenRules={() => setIsRulesOpen(true)}
            onSubmitReviews={handleSubmitReviews}
            onDeleteReview={handleDeleteReview}
            onUpdateJudgesScore={handleUpdateJudgesScore}
            eggEvents={eggEvents}
            onEggsChanged={fetchEggs}
          />
        )}
        {shownTab === 'archive' && <ProjectorDust />}
        {shownTab === 'archive' && <IntermissionCard movies={movies} />}

        {/* Tab: Thành tích cá nhân (per-member badges) */}
        {shownTab === 'achievements' && (
          <MemberAchievements movies={movies} eggEvents={eggEvents} currentUser={currentUser} />
        )}

        {/* Tab 5: Thống Kê Điện Ảnh (MovieStats with Recharts) */}
        {shownTab === 'stats' && (
          <MovieStats
            movies={movies}
            onOpenWrapped={setWrappedYear}
          />
        )}
      </main>

      {/* Footer: the wordmark as the closing title card */}
      <footer className="mt-16 border-t-[1.5px] border-ink overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-10 pb-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="flex items-center gap-3">
              <ShibaUsher />
              <CinemaFactTrigger />
            </span>
            <span className="label">
              {creditShifted
                ? 'Continuity supervised by three people who disagree about everything.'
                : world?.signoff ?? 'Cùng xem · Cùng vote · Hết cãi nhau chọn phim'}
            </span>
          </div>
          <div className="display mt-6 text-[clamp(56px,15.5vw,210px)] leading-[0.82] select-none">
            Gay Gang <span className="text-accent">Cinema</span>
          </div>
        </div>
      </footer>

      {/* Add Movie Modal */}
      <AddMovieModal
        key={addCount}
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        currentUser={currentUser}
        onAddMovie={handleAddMovie}
      />

      {/* Cinema Screening / Trailer Modal */}
      <CinemaScreenModal
        movie={cinemaModalMovie}
        onClose={() => setCinemaModalMovie(null)}
        currentUser={currentUser}
      />

      {curtainFor && worldById(curtainFor) && <WorldCurtain world={worldById(curtainFor)!} onDone={closeCurtain} />}

      {/* No saved name means nobody picked who they are yet, so no personal slide */}
      {wrapped && (
        <Wrapped data={wrapped} viewer={localStorage.getItem('cinebro_user') ? currentUser : undefined} onClose={closeWrapped} />
      )}

      {premiereMovie && <Premiere movie={premiereMovie} onDone={() => setPremiereMovie(null)} />}

      {!wrapped && !premiereMovie && toastQueue.length > 0 && findBadge(toastQueue[0], movies, eggEvents) && (
        <BadgeToast key={toastQueue[0]} badge={findBadge(toastQueue[0], movies, eggEvents)!} copy={badgeCopy(toastQueue[0])} onDone={dismissToast} />
      )}
      <FxLayer />

      {/* Cinema Rules Modal */}
      <CinemaRulesModal isOpen={isRulesOpen} onClose={() => setIsRulesOpen(false)} />
    </div>
  );
}
