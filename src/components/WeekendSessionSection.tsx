import React, { useState } from 'react';
import { WeekendSession, Movie } from '../types/cinema';
import { MapPin, Plus, Tv, Check, X, Edit3, Trash2 } from 'lucide-react';
import { BROTHERS_LIST } from './Header';
import { Modal, ModalHeader, SectionHeader, formatSessionDate } from './ui';
import { dayKey, daysUntil, nextSunday, splitSessions } from '../utils/schedule';

interface WeekendSessionSectionProps {
  sessions: WeekendSession[];
  movies: Movie[];
  currentUser: string;
  onCheckin: (sessionId: string, name: string, status: 'going' | 'late' | 'maybe' | 'busy', note?: string) => void;
  onAddSnack: (sessionId: string, person: string, item: string) => Promise<boolean>;
  onOpenCinemaRoom: (movie: Movie) => void;
  onCreateSession: (newSession: Partial<WeekendSession>) => Promise<WeekendSession | null>;
  onUpdateSession: (sessionId: string, changes: Partial<WeekendSession>) => Promise<WeekendSession | null>;
  onDeleteSession: (sessionId: string) => void;
}

const STATUS = {
  going: { label: 'Có mặt', color: 'bg-go', text: 'text-go' },
  late: { label: 'Đến muộn', color: 'bg-late', text: 'text-late' },
  maybe: { label: 'Chưa chắc', color: 'bg-ink-3', text: 'text-ink-3' },
  busy: { label: 'Vắng', color: 'bg-stop', text: 'text-stop' },
} as const;

const dayLabel = (s: WeekendSession) => {
  const { weekday, dayMonth } = formatSessionDate(s.date);
  return `${weekday} · ${dayMonth}`;
};

export const WeekendSessionSection: React.FC<WeekendSessionSectionProps> = ({
  sessions,
  movies,
  currentUser,
  onCheckin,
  onAddSnack,
  onOpenCinemaRoom,
  onCreateSession,
  onUpdateSession,
  onDeleteSession,
}) => {
  const today = dayKey(new Date());
  const { upcoming, past } = splitSessions(sessions, today);
  const [openId, setOpenId] = useState<string | null>(null); // the party picked by hand, otherwise the next one
  const currentSession = sessions.find(s => s.id === openId) ?? upcoming[0];
  const isPast = past.includes(currentSession);

  const [showAddSnackModal, setShowAddSnackModal] = useState(false);
  const [snackPerson, setSnackPerson] = useState(currentUser);
  const [snackItem, setSnackItem] = useState('');

  // The party being created (no id) or edited
  const [form, setForm] = useState<{ id?: string; title: string; date: string; location: string; selectedMovieId: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const openCreateForm = () =>
    setForm({ title: 'Kèo chiếu phim', date: nextSunday(new Date()), location: 'Phòng khách nhà Tuấn Anh', selectedMovieId: '' });

  const selectedMovie = movies.find(m => m.id === currentSession?.selectedMovieId);

  // Current user's attendee status in this session
  const myAttendance = currentSession?.attendees.find(
    a => a.name.toLowerCase() === currentUser.toLowerCase()
  );

  // Both sheets stay open with what was typed until the server has it
  const handleSnackSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!snackItem.trim() || !currentSession) return;
    setSaving(true);
    const saved = await onAddSnack(currentSession.id, snackPerson, snackItem.trim());
    setSaving(false);
    if (!saved) return;
    setSnackItem('');
    setShowAddSnackModal(false);
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    const { id, ...fields } = form;
    fields.title = fields.title.trim();
    setSaving(true);
    const saved = id
      ? await onUpdateSession(id, fields)
      : await onCreateSession({
          ...fields,
          snackDuty: [],
          attendees: [
            { name: currentUser, status: 'going', note: 'Chủ xị buổi chiếu' },
          ],
          status: 'upcoming',
        });
    setSaving(false);
    if (!saved) return;
    setOpenId(saved.id);
    setForm(null);
  };

  const formModal = form && (
    <Modal onClose={() => setForm(null)} label={form.id ? 'Sửa kèo chiếu' : 'Tạo kèo chiếu mới'}>
      <ModalHeader jp="スケジュール" kicker={form.id ? 'Sửa kèo' : 'Kèo mới'} title="Lên lịch chiếu" onClose={() => setForm(null)} />
      <form onSubmit={handleFormSubmit} className="px-5 sm:px-7 pb-6 space-y-4">
        <div>
          <label className="field-label" htmlFor="s-title">Tên kèo</label>
          <input id="s-title" type="text" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="input" />
        </div>
        <div>
          <label className="field-label" htmlFor="s-date">Ngày chiếu</label>
          <input id="s-date" type="date" required min={form.id ? undefined : today} value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} className="input" />
        </div>
        <div>
          <label className="field-label" htmlFor="s-loc">Địa điểm</label>
          <input id="s-loc" type="text" required placeholder="Phòng khách nhà ai, hoặc Discord" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} className="input" />
        </div>
        <div>
          <label className="field-label" htmlFor="s-movie">Phim chiếu</label>
          <select id="s-movie" value={form.selectedMovieId} onChange={(e) => setForm({ ...form, selectedMovieId: e.target.value })} className="input">
            <option value="">Để trống, chờ vòng quay</option>
            {movies.map((m) => (
              <option key={m.id} value={m.id}>
                {m.title} ({m.year} · {m.durationMinutes}p)
              </option>
            ))}
          </select>
        </div>
        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button type="button" onClick={() => setForm(null)} className="btn btn-quiet">Hủy</button>
          <button type="submit" disabled={saving} className="btn btn-primary">{saving ? 'Đang lưu…' : form.id ? 'Lưu' : 'Tạo kèo'}</button>
        </div>
      </form>
    </Modal>
  );

  const picker = (upcoming.length > 1 || past.length > 0) && (
    <div className="flex flex-wrap items-center gap-2.5 mb-8">
      {upcoming.length > 0 && (
        <div className="seg">
          {upcoming.map((s) => (
            <button key={s.id} aria-pressed={s === currentSession} onClick={() => setOpenId(s.id)}>{dayLabel(s)}</button>
          ))}
        </div>
      )}
      {past.length > 0 && (
        <select value={isPast ? currentSession.id : ''} onChange={(e) => setOpenId(e.target.value)} className="input !w-auto max-w-full" aria-label="Kèo đã qua">
          <option value="">Kèo đã qua ({past.length})</option>
          {past.map((s) => (
            <option key={s.id} value={s.id}>{dayLabel(s)}.{s.date.slice(0, 4)} · {s.title}</option>
          ))}
        </select>
      )}
    </div>
  );

  if (!currentSession) {
    return (
      <section>
        <SectionHeader jp="スケジュール" kicker="Lịch chiếu" title="Chưa có kèo" description="Lên lịch buổi chiếu cuối tuần, chọn phim và phân công mồi nhậu cùng anh em." />
        {picker}
        <button onClick={openCreateForm} className="btn btn-primary btn-lg">
          <Plus className="w-[18px] h-[18px]" strokeWidth={2.75} />
          Lên lịch chiếu
        </button>
        {formModal}
      </section>
    );
  }

  const days = daysUntil(currentSession.date, today);
  const goingCount = currentSession.attendees.filter(a => a.status === 'going').length;

  return (
    <section>
      <SectionHeader jp="スケジュール" kicker={isPast ? 'Kèo đã qua' : currentSession === upcoming[0] ? 'Kèo sắp tới' : 'Kèo sau đó'} title={dayLabel(currentSession)}>
        <button
          onClick={() => setForm({ id: currentSession.id, title: currentSession.title, date: currentSession.date, location: currentSession.location, selectedMovieId: selectedMovie?.id ?? '' })}
          className="btn btn-quiet btn-sm"
        >
          <Edit3 className="w-4 h-4" />
          Sửa
        </button>
        <button
          onClick={() => {
            if (window.confirm(`Xóa kèo “${currentSession.title}” ngày ${dayLabel(currentSession)}? Điểm danh và mồi nhậu của kèo này cũng mất.`)) onDeleteSession(currentSession.id);
          }}
          className="btn btn-quiet btn-sm"
        >
          <Trash2 className="w-4 h-4" />
          Xóa
        </button>
        <button onClick={openCreateForm} className="btn btn-quiet btn-sm">
          <Plus className="w-4 h-4" strokeWidth={2.5} />
          Tạo kèo khác
        </button>
      </SectionHeader>
      {picker}

      {/* Countdown + meta */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 mb-10">
        <div className="lg:col-span-7">
          <h3 className="text-[clamp(24px,3vw,32px)] font-bold leading-tight">{currentSession.title}</h3>
          <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-[15px] text-ink-2">
            <span className="flex items-center gap-1.5"><MapPin className="w-4 h-4" />{currentSession.location}</span>
          </div>

          <div className="mt-8 inline-block border-[1.5px] border-ink rounded-lg bg-card px-6 py-4">
            <div className="display text-[clamp(48px,8vw,80px)] leading-[0.85] tabular-nums">
              {isPast ? 'Đã qua' : days === 0 ? 'Hôm nay!' : String(days).padStart(2, '0')}
            </div>
            <div className="label mt-2">{isPast ? `${-days} ngày trước` : days === 0 ? 'Đến giờ lên phim' : 'Ngày nữa tới kèo'}</div>
          </div>
        </div>

        {/* Selected movie */}
        <div className="lg:col-span-5">
          {selectedMovie ? (
            <div className="panel overflow-hidden flex shadow-[6px_6px_0_var(--color-shadow)]">
              <img
                src={selectedMovie.posterUrl}
                alt={selectedMovie.title}
                referrerPolicy="no-referrer"
                className="w-32 sm:w-40 shrink-0 object-cover border-r-[1.5px] border-ink"
              />
              <div className="p-5 min-w-0 flex flex-col">
                <div className="label">{days === 0 ? 'Phim hôm nay' : 'Phim đã chốt'}</div>
                <div className="mt-1.5 text-[19px] font-bold leading-snug line-clamp-2">{selectedMovie.title}</div>
                <div className="mt-1 text-[13px] text-ink-3">
                  {selectedMovie.year} · {selectedMovie.durationMinutes} phút · {selectedMovie.platform}
                </div>
                <p className="mt-3 text-[13px] leading-snug text-ink-2 line-clamp-3">
                  <span className="font-semibold text-ink">{selectedMovie.suggestedBy}:</span> “{selectedMovie.whyWatch}”
                </p>
                <button onClick={() => onOpenCinemaRoom(selectedMovie)} className="btn btn-primary btn-sm mt-auto self-start translate-y-1">
                  <Tv className="w-4 h-4" />
                  Vào phòng chiếu
                </button>
              </div>
            </div>
          ) : (
            <div className="panel screentone h-full min-h-[200px] grid place-items-center p-6">
              <div className="bg-card border-[1.5px] border-ink rounded-md px-5 py-4 text-center">
                <div className="font-bold">Chưa chốt phim</div>
                <p className="mt-1 text-[13px] text-ink-2">
                  {currentSession === upcoming[0] ? 'Dùng vòng quay hoặc chọn từ kho phim.' : 'Bấm “Sửa” để chọn phim cho kèo này.'}
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Attendance & snacks */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="panel">
          <div className="flex items-center justify-between px-5 h-12 border-b-[1.5px] border-ink">
            <span className="label !text-ink">Điểm danh</span>
            <span className="label">{goingCount} có mặt</span>
          </div>
          <div className="p-5">
            {!isPast && (
              <>
                <div className="field-label">Bạn ({currentUser}) đi không?</div>
                <div className="seg mb-5">
                  <button aria-pressed={myAttendance?.status === 'going'} onClick={() => onCheckin(currentSession.id, currentUser, 'going', 'Có mặt 100%')}>
                    Có mặt
                  </button>
                  <button aria-pressed={myAttendance?.status === 'late'} onClick={() => onCheckin(currentSession.id, currentUser, 'late', 'Đến muộn 15p')}>
                    Đến muộn
                  </button>
                  <button aria-pressed={myAttendance?.status === 'busy'} onClick={() => onCheckin(currentSession.id, currentUser, 'busy', 'Kẹt việc')}>
                    Bận
                  </button>
                </div>
              </>
            )}

            <ul className="divide-y divide-line max-h-60 overflow-y-auto">
              {currentSession.attendees.map((a, idx) => (
                <li key={idx} className="flex items-center gap-3 py-2.5">
                  <span className="grid place-items-center w-8 h-8 shrink-0 rounded-full bg-ink text-paper text-[12px] font-bold">
                    {a.name.charAt(0).toUpperCase()}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[14px] font-semibold truncate">{a.name}</span>
                    {a.note && <span className="block text-[12px] text-ink-3 truncate">{a.note}</span>}
                  </span>
                  <span className={`flex items-center gap-1.5 text-[13px] font-semibold ${STATUS[a.status].text}`}>
                    <span className={`dot ${STATUS[a.status].color}`} />
                    {STATUS[a.status].label}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="panel">
          <div className="flex items-center justify-between px-5 h-12 border-b-[1.5px] border-ink">
            <span className="label !text-ink">Mồi nhậu · {currentSession.snackDuty.length}</span>
            <button
              onClick={() => {
                setSnackPerson(currentUser);
                setShowAddSnackModal(true);
              }}
              className="btn btn-quiet btn-sm -mr-2"
            >
              <Plus className="w-4 h-4" strokeWidth={2.5} />
              Góp mồi
            </button>
          </div>
          <div className="p-5">
            {currentSession.snackDuty.length > 0 ? (
              <ul className="divide-y divide-line max-h-72 overflow-y-auto">
                {currentSession.snackDuty.map((snack, idx) => (
                  <li key={idx} className="flex items-center gap-3 py-2.5">
                    <Check className="w-4 h-4 text-go shrink-0" strokeWidth={3} />
                    <span className="text-[14px] min-w-0">
                      <span className="font-semibold">{snack.person}</span>
                      <span className="text-ink-2"> · {snack.item}</span>
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="py-8 text-center text-[14px] text-ink-3">Chưa ai nhận mang mồi. Bấm “Góp mồi” để nhận phần.</p>
            )}
          </div>
        </div>
      </div>

      {showAddSnackModal && (
        <Modal onClose={() => setShowAddSnackModal(false)} size="sm" label="Góp mồi">
          <ModalHeader kicker="Phân công" title="Góp mồi" onClose={() => setShowAddSnackModal(false)} />
          <form onSubmit={handleSnackSubmit} className="px-5 sm:px-7 pb-6 space-y-4">
            <div>
              <label className="field-label" htmlFor="snack-person">Ai mang</label>
              <select id="snack-person" value={snackPerson} onChange={(e) => setSnackPerson(e.target.value)} className="input">
                {[...new Set([...BROTHERS_LIST, currentUser])].map((b) => (
                  <option key={b} value={b}>{b}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="field-label" htmlFor="snack-item">Mang gì</label>
              <input
                id="snack-item"
                type="text"
                required
                placeholder="1 thùng Tiger Bạc, 2 gói bỏng ngô…"
                value={snackItem}
                onChange={(e) => setSnackItem(e.target.value)}
                className="input"
              />
            </div>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button type="button" onClick={() => setShowAddSnackModal(false)} className="btn btn-quiet">
                <X className="w-4 h-4" />
                Hủy
              </button>
              <button type="submit" disabled={saving} className="btn btn-primary">{saving ? 'Đang lưu…' : 'Lưu'}</button>
            </div>
          </form>
        </Modal>
      )}

      {formModal}
    </section>
  );
};
