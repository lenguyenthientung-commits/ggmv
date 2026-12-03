import React, { useMemo, useState } from 'react';
import { Trash2, X } from 'lucide-react';
import { Movie, ReviewSubmission } from '../types/cinema';
import { BROTHERS_LIST } from './Header';
import { sounds } from '../utils/soundEffects';
import { Modal, ModalHeader } from './ui';

const REVIEW_BADGES = [
  'Siêu phẩm',
  'Căng não',
  'Hài vãi',
  'Gây lú',
  'Bình thường',
  'Buồn ngủ',
  'Phí thời gian',
  'Xem xong trầm cảm',
  'Xem lại vẫn hay',
];

const norm = (s: string) => s.trim().toLowerCase();

interface PersonDraft {
  author: string;
  rating: number;
  ratingInputStr: string;
  badge: string;
  comment: string;
}

function buildInitialDraft(movie: Movie, authorName: string): PersonDraft {
  const existing = movie.reviews?.find((r) => norm(r.author) === norm(authorName));
  const initialScore = existing ? existing.rating : 8;
  return {
    author: authorName,
    rating: initialScore,
    ratingInputStr: String(initialScore),
    badge: existing?.badge || 'Siêu phẩm',
    comment: existing?.comment || '',
  };
}

function resolveRating(draft: PersonDraft): number {
  const normalized = draft.ratingInputStr.replace(',', '.').trim();
  const parsed = parseFloat(normalized);
  return !isNaN(parsed)
    ? Math.min(10, Math.max(0, Number(parsed.toFixed(2))))
    : draft.rating;
}

interface RatingModalProps {
  movie: Movie;
  currentUser: string;
  initialAuthor?: string;
  kicker?: string;
  showMarkWatchedOption?: boolean;
  markWatchedHint?: string;
  onClose: () => void;
  onSubmitReviews: (movieId: string, submissions: ReviewSubmission[], markWatched?: boolean) => void;
  onDeleteReview?: (movieId: string, reviewId: string) => void;
}

export const RatingModal: React.FC<RatingModalProps> = ({
  movie,
  currentUser,
  initialAuthor,
  kicker = 'Cảm nhận',
  showMarkWatchedOption = false,
  markWatchedHint,
  onClose,
  onSubmitReviews,
  onDeleteReview,
}) => {
  const startAuthor = initialAuthor || currentUser;

  const memberOptions = useMemo(() => {
    const list = [...BROTHERS_LIST];
    if (startAuthor && !list.some((b) => norm(b) === norm(startAuthor))) {
      list.push(startAuthor);
    }
    return list;
  }, [startAuthor]);

  const [author, setAuthor] = useState(startAuthor);
  const [activeDraft, setActiveDraft] = useState<PersonDraft>(() => buildInitialDraft(movie, startAuthor));
  const [drafts, setDrafts] = useState<Record<string, PersonDraft>>({});
  const [markWatchedImmediately, setMarkWatchedImmediately] = useState(false);

  const commitActiveDraft = (next: PersonDraft) => {
    setActiveDraft(next);
    setDrafts((prev) => ({ ...prev, [norm(next.author)]: next }));
  };

  const handleAuthorChange = (nextAuthor: string) => {
    setAuthor(nextAuthor);
    const savedDraft = drafts[norm(nextAuthor)];
    setActiveDraft(savedDraft ?? buildInitialDraft(movie, nextAuthor));
  };

  const handleRemoveDraft = (targetAuthor: string) => {
    const key = norm(targetAuthor);
    setDrafts((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
    if (norm(author) === key) {
      setActiveDraft(buildInitialDraft(movie, targetAuthor));
    }
  };

  const handleRatingChange = (newRating: number) => {
    const clamped = Math.min(10, Math.max(0, Number(newRating.toFixed(2))));
    commitActiveDraft({
      ...activeDraft,
      rating: clamped,
      ratingInputStr: String(clamped),
    });
  };

  const handleRatingInput = (raw: string) => {
    if (raw === '' || raw === '.' || raw === ',') {
      commitActiveDraft({ ...activeDraft, ratingInputStr: raw });
      return;
    }

    if (!/^\d*[.,]?\d*$/.test(raw)) return;

    const normalized = raw.replace(',', '.').trim();
    const parts = normalized.split('.');
    if (parts[1] && parts[1].length > 2) return;

    const num = parseFloat(normalized);
    if (isNaN(num)) return;

    if (num > 10) {
      commitActiveDraft({ ...activeDraft, rating: 10, ratingInputStr: '10' });
      return;
    }

    if (num < 0) {
      commitActiveDraft({ ...activeDraft, rating: 0, ratingInputStr: '0' });
      return;
    }

    commitActiveDraft({
      ...activeDraft,
      rating: Number(num.toFixed(2)),
      ratingInputStr: raw,
    });
  };

  const handleRatingBlur = () => {
    const finalNum = resolveRating(activeDraft);
    if (drafts[norm(author)]) {
      commitActiveDraft({
        ...activeDraft,
        rating: finalNum,
        ratingInputStr: String(finalNum),
      });
    } else {
      setActiveDraft({
        ...activeDraft,
        rating: finalNum,
        ratingInputStr: String(finalNum),
      });
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sounds.playWinnerFanfare();

    const finalizedActive: PersonDraft = {
      ...activeDraft,
      rating: resolveRating(activeDraft),
    };

    const finalMap: Record<string, PersonDraft> = { ...drafts };
    if (finalMap[norm(author)]) {
      finalMap[norm(author)] = finalizedActive;
    }

    const list = Object.values(finalMap);
    const toSubmit = list.length > 0 ? list : [finalizedActive];

    const submissions: ReviewSubmission[] = toSubmit.map((d) => ({
      author: d.author,
      rating: resolveRating(d),
      badge: d.badge,
      comment: d.comment.trim(),
    }));

    onSubmitReviews(
      movie.id,
      submissions,
      showMarkWatchedOption ? markWatchedImmediately : undefined
    );
    onClose();
  };

  const stagedList = Object.values(drafts);
  const curReview = movie.reviews?.find((r) => norm(r.author) === norm(author));
  const rating = activeDraft.rating;

  return (
    <Modal onClose={onClose} size="md" label={`Cảm nhận ${movie.title}`}>
      <ModalHeader kicker={kicker} title={movie.title} onClose={onClose} />
      <form onSubmit={handleSubmit} className="px-5 sm:px-7 pb-6 space-y-4">
        <div>
          <label className="field-label" htmlFor="rev-author">Thành viên</label>
          <select
            id="rev-author"
            value={author}
            onChange={(e) => handleAuthorChange(e.target.value)}
            className="input"
          >
            {memberOptions.map((b) => {
              const staged = drafts[norm(b)];
              const saved = movie.reviews?.find((r) => norm(r.author) === norm(b));
              const suffix = staged
                ? ` (${resolveRating(staged)}★ · chờ lưu)`
                : saved
                  ? ` (${saved.rating}★ · đã chấm)`
                  : '';
              return (
                <option key={b} value={b}>
                  {b}{suffix}
                </option>
              );
            })}
          </select>

          {stagedList.length > 0 && (
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <span className="text-[11.5px] text-ink-3 font-semibold">Chờ lưu ({stagedList.length}):</span>
              {stagedList.map((d) => {
                const isCurrent = norm(d.author) === norm(author);
                return (
                  <span
                    key={d.author}
                    className={`inline-flex items-center gap-1 h-6 pl-2 pr-1 rounded-full border text-[11.5px] font-semibold transition-colors ${
                      isCurrent
                        ? 'bg-accent/15 border-accent text-accent'
                        : 'bg-sunk border-line text-ink-2 hover:border-ink'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleAuthorChange(d.author)}
                      className="leading-none"
                    >
                      {d.author} · {resolveRating(d)}★
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRemoveDraft(d.author)}
                      className="w-4 h-4 rounded-full hover:bg-ink/15 grid place-items-center"
                      aria-label={`Bỏ nháp của ${d.author}`}
                      title={`Bỏ nháp của ${d.author}`}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                );
              })}
            </div>
          )}
        </div>

        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="field-label !mb-0" htmlFor="rev-rating-input">Điểm số (Thang 0 – 10)</label>
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1 bg-sunk/90 border border-line focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/20 rounded-lg px-2.5 py-0.5 transition-all shadow-inner">
                <input
                  id="rev-rating-input"
                  type="text"
                  inputMode="decimal"
                  maxLength={5}
                  autoComplete="off"
                  value={activeDraft.ratingInputStr}
                  onFocus={(e) => e.target.select()}
                  onChange={(e) => handleRatingInput(e.target.value)}
                  onBlur={handleRatingBlur}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      (e.target as HTMLInputElement).blur();
                    }
                  }}
                  className="w-16 bg-transparent text-right font-display text-[24px] font-bold text-accent tabular-nums focus:outline-none"
                  placeholder="0.0"
                  title="Gõ điểm trực tiếp (vd: 8.67, 8.25)"
                />
                <span className="text-accent text-[20px] font-bold select-none">★</span>
              </div>
              <span className="text-[12px] text-ink-3 font-semibold">
                {rating === 0
                  ? '💀 0 điểm (Rác phẩm)'
                  : rating <= 2
                  ? '⚠️ Quá tệ'
                  : rating <= 4
                  ? '👎 Dưới trung bình'
                  : rating <= 6
                  ? '👌 Xem được'
                  : rating <= 8
                  ? '👍 Khá hay'
                  : rating < 10
                  ? '🔥 Cực đỉnh'
                  : '👑 Kiệt tác'}
              </span>
            </div>
          </div>
          <input
            id="rev-rating"
            type="range"
            min="0"
            max="10"
            step="0.01"
            value={rating}
            onChange={(e) => handleRatingChange(Number(e.target.value))}
            className="w-full h-2 rounded-lg cursor-pointer accent-accent"
          />
          <div className="grid grid-cols-6 gap-1.5 mt-2.5">
            {[0, 2, 4, 6, 8, 10].map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => handleRatingChange(s)}
                className={`btn btn-sm !py-1 text-[12px] ${rating === s ? 'btn-primary shadow-none' : 'btn-quiet'}`}
              >
                {s}
              </button>
            ))}
          </div>
          <p className="text-[11.5px] text-ink-3 mt-1.5 italic">
            💡 Có thể kéo mượt thanh trượt (bước 0.01) hoặc gõ trực tiếp điểm số lẻ như 8.67, 8.25. Đổi thành viên ở trên để nhiều người chấm cùng lúc trước khi bấm Lưu.
          </p>
        </div>

        <div>
          <div className="field-label">Huy hiệu cảm nhận</div>
          <div className="flex flex-wrap gap-1.5">
            {REVIEW_BADGES.map((b) => (
              <button
                key={b}
                type="button"
                onClick={() => commitActiveDraft({ ...activeDraft, badge: b })}
                className={`h-7 px-2.5 rounded-full border text-[12px] font-semibold transition-colors ${
                  activeDraft.badge === b ? 'bg-ink text-paper border-ink' : 'border-line text-ink-2 hover:border-ink hover:text-ink'
                }`}
              >
                {b}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="field-label" htmlFor="rev-comment">Cảm nhận (tùy chọn)</label>
          <textarea
            id="rev-comment"
            rows={2}
            placeholder="Cảnh nào ấn tượng nhất? Cảm nhận về bộ phim..."
            value={activeDraft.comment}
            onChange={(e) => commitActiveDraft({ ...activeDraft, comment: e.target.value })}
            className="input"
          />
        </div>

        {showMarkWatchedOption && (
          <label className="flex items-start gap-2.5 cursor-pointer p-3 bg-sunk/60 rounded-md border border-line text-[12.5px] text-ink select-none hover:bg-sunk transition-colors">
            <input
              type="checkbox"
              checked={markWatchedImmediately}
              onChange={(e) => setMarkWatchedImmediately(e.target.checked)}
              className="mt-0.5 rounded border-line accent-accent w-4 h-4 cursor-pointer"
            />
            <div>
              <span className="font-bold text-ink">Chốt phim là ĐÃ XEM luôn</span>
              <p className="mt-0.5 text-ink-3 text-[11.5px] leading-relaxed">
                {markWatchedHint || 'Nếu không tích, phim vẫn ở trạng thái chờ và anh em có thể tiếp tục chấm thêm.'}
              </p>
            </div>
          </label>
        )}

        <div className="flex items-center justify-between gap-2.5 pt-2">
          {curReview && onDeleteReview ? (
            <button
              type="button"
              onClick={() => {
                if (window.confirm(`Xóa đánh giá của ${author}?`)) {
                  sounds.playVintageSwitch();
                  onDeleteReview(movie.id, curReview.id);
                  handleRemoveDraft(author);
                }
              }}
              className="btn btn-quiet !text-stop btn-sm"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Xóa đánh giá
            </button>
          ) : (
            <div />
          )}
          <div className="flex items-center gap-2">
            <button type="button" onClick={onClose} className="btn btn-quiet">Hủy</button>
            <button type="submit" className="btn btn-primary">
              {stagedList.length > 1 ? `Lưu ${stagedList.length} đánh giá` : 'Lưu đánh giá'}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
};
