import React, { useMemo, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { Movie, ReviewSubmission } from '../types/cinema';
import { BROTHERS_LIST } from './Header';
import { parseScoreInput, raterScores } from '../utils/judging';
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
  ratingInputStr: string; // '' = not scored yet
  badge: string;
  comment: string;
}

const savedScore = (movie: Movie, author: string) =>
  raterScores(movie).find((r) => norm(r.name) === norm(author))?.score;

function buildInitialDraft(movie: Movie, author: string): PersonDraft {
  const existing = movie.reviews?.find((r) => norm(r.author) === norm(author));
  return {
    author,
    ratingInputStr: String(savedScore(movie, author) ?? ''),
    badge: existing?.badge ?? '',
    comment: existing?.comment ?? '',
  };
}

interface RatingModalProps {
  movie: Movie;
  currentUser: string;
  initialAuthor?: string;
  kicker?: string;
  showMarkWatchedOption?: boolean;
  markWatchedHint?: string;
  onClose: () => void;
  onSubmitReviews: (movieId: string, submissions: ReviewSubmission[], markWatched?: boolean) => Promise<boolean>;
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
  const [drafts, setDrafts] = useState<Record<string, PersonDraft>>({}); // only people whose review was touched
  const [markWatchedImmediately, setMarkWatchedImmediately] = useState(false);
  const [saving, setSaving] = useState(false);

  const activeDraft = drafts[norm(author)] ?? buildInitialDraft(movie, author);
  const rating = parseScoreInput(activeDraft.ratingInputStr);
  const stagedList = Object.values(drafts);
  const unscored = stagedList.filter((d) => parseScoreInput(d.ratingInputStr) === null);
  const curReview = movie.reviews?.find((r) => norm(r.author) === norm(author));

  const updateDraft = (change: Partial<PersonDraft>) =>
    setDrafts((prev) => ({ ...prev, [norm(author)]: { ...activeDraft, ...change } }));

  const removeDraft = () =>
    setDrafts((prev) => {
      const next = { ...prev };
      delete next[norm(author)];
      return next;
    });

  const handleRatingInput = (raw: string) => {
    if (!/^\d*[.,]?\d{0,2}$/.test(raw)) return;
    updateDraft({ ratingInputStr: parseFloat(raw.replace(',', '.')) > 10 ? '10' : raw });
  };

  const handleClose = () => {
    if (saving) return;
    if (stagedList.length > 0 && !window.confirm('Điểm chưa lưu sẽ mất. Vẫn đóng?')) return;
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving || stagedList.length === 0 || unscored.length > 0) return;

    const submissions: ReviewSubmission[] = stagedList.map((d) => ({
      author: d.author,
      rating: parseScoreInput(d.ratingInputStr)!,
      badge: d.badge,
      comment: d.comment.trim(),
    }));

    setSaving(true);
    const saved = await onSubmitReviews(
      movie.id,
      submissions,
      showMarkWatchedOption ? markWatchedImmediately : undefined
    );
    setSaving(false);
    if (!saved) return; // keep the drafts so they can retry
    sounds.playWinnerFanfare();
    onClose();
  };

  return (
    <Modal onClose={handleClose} size="md" label={`Cảm nhận ${movie.title}`}>
      <ModalHeader kicker={kicker} title={movie.title} onClose={handleClose} />
      <form onSubmit={handleSubmit} className="px-5 sm:px-7 pb-6 space-y-4">
        <div role="group" aria-labelledby="rev-author-label">
          <div id="rev-author-label" className="field-label">Ai đang chấm?</div>
          <div className="flex flex-wrap gap-1.5">
            {memberOptions.map((b) => {
              const staged = drafts[norm(b)];
              const score = staged ? parseScoreInput(staged.ratingInputStr) : savedScore(movie, b);
              return (
                <button
                  key={b}
                  type="button"
                  aria-pressed={norm(b) === norm(author)}
                  onClick={() => setAuthor(b)}
                  className={`h-10 px-3.5 rounded-full border text-[13.5px] font-semibold transition-colors ${
                    norm(b) === norm(author) ? 'bg-ink text-paper border-ink' : 'border-line text-ink-2 hover:border-ink hover:text-ink'
                  }`}
                >
                  {b}
                  {score != null && ` · ${score}★`}
                  {staged && <span className="font-normal"> (chờ lưu)</span>}
                </button>
              );
            })}
          </div>
          {drafts[norm(author)] && (
            <button type="button" onClick={removeDraft} className="mt-2 text-[12px] text-ink-3 font-semibold underline hover:text-ink">
              Bỏ thay đổi của {author}
            </button>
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
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      (e.target as HTMLInputElement).blur();
                    }
                  }}
                  className="w-16 bg-transparent text-right font-display text-[24px] font-bold text-accent tabular-nums focus:outline-none"
                  placeholder="–"
                  title="Gõ điểm trực tiếp (vd: 8.67, 8.25)"
                />
                <span className="text-accent text-[20px] font-bold select-none">★</span>
              </div>
              <span className="text-[12px] text-ink-3 font-semibold">
                {rating === null
                  ? 'Chưa chấm'
                  : rating === 0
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
            step="0.5"
            aria-label="Kéo để chọn điểm"
            value={rating ?? 5}
            onChange={(e) => updateDraft({ ratingInputStr: e.target.value })}
            className={`w-full h-2 rounded-lg cursor-pointer accent-accent ${rating === null ? 'opacity-40' : ''}`}
          />
          <div className="grid grid-cols-6 gap-1.5 mt-2.5">
            {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => updateDraft({ ratingInputStr: String(s) })}
                className={`btn btn-sm !py-1 text-[12px] ${rating === s ? 'btn-primary shadow-none' : 'btn-quiet'}`}
              >
                {s}
              </button>
            ))}
          </div>
          <p className="text-[11.5px] text-ink-3 mt-1.5 italic">
            Muốn điểm lẻ như 8.67 thì gõ thẳng vào ô điểm. Chấm xong một người, chạm tên người khác để chấm tiếp rồi lưu một lần.
          </p>
        </div>

        <div>
          <div className="field-label">Huy hiệu cảm nhận (tùy chọn)</div>
          <div className="flex flex-wrap gap-1.5">
            {REVIEW_BADGES.map((b) => (
              <button
                key={b}
                type="button"
                aria-pressed={activeDraft.badge === b}
                onClick={() => updateDraft({ badge: activeDraft.badge === b ? '' : b })}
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
            onChange={(e) => updateDraft({ comment: e.target.value })}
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

        {unscored.length > 0 && (
          <p role="status" className="text-[12.5px] font-semibold text-stop">Còn thiếu điểm của {unscored.map((d) => d.author).join(', ')}.</p>
        )}

        <div className="flex items-center justify-between gap-2.5 pt-2">
          {curReview && onDeleteReview ? (
            <button
              type="button"
              onClick={() => {
                if (window.confirm(`Xóa đánh giá của ${author}?`)) {
                  sounds.playVintageSwitch();
                  onDeleteReview(movie.id, curReview.id);
                  removeDraft();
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
            <button type="button" onClick={handleClose} disabled={saving} className="btn btn-quiet">Hủy</button>
            <button type="submit" disabled={saving || stagedList.length === 0 || unscored.length > 0} className="btn btn-primary">
              {saving ? 'Đang lưu…' : stagedList.length > 1 ? `Lưu ${stagedList.length} đánh giá` : 'Lưu đánh giá'}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
};
