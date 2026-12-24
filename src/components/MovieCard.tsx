import React, { useEffect, useState } from 'react';
import { Movie, ReviewSubmission } from '../types/cinema';
import { ThumbsUp, Play, CalendarPlus, Check, Star, Trash2, ExternalLink, Tv, Edit3, X } from 'lucide-react';
import { sounds } from '../utils/soundEffects';
import { Modal, ModalHeader } from './ui';
import { genreReel } from '../easterEggs';
import { markReelRead } from '../badges';
import { countriesOf, countryName } from '../data/filmCountries';
import { computeAverage } from '../utils/judging';
import { webUrl } from '../utils/links';
import { RatingModal } from './RatingModal';

interface MovieCardProps {
  movie: Movie;
  currentUser: string;
  onToggleVote: (movieId: string) => void;
  onMarkWatched: (movie: Movie) => void;
  onSelectForWeekend: (movie: Movie) => void;
  onOpenTrailer: (movie: Movie) => void;
  onDeleteMovie: (movieId: string) => void;
  onUpdateWatchUrl?: (movieId: string, watchUrl: string) => Promise<boolean>;
  onSubmitReviews?: (movieId: string, submissions: ReviewSubmission[], markWatched?: boolean) => Promise<boolean>;
  onDeleteReview?: (movieId: string, reviewId: string) => void;
}

export const MovieCard: React.FC<MovieCardProps> = ({
  movie,
  currentUser,
  onToggleVote,
  onMarkWatched,
  onSelectForWeekend,
  onOpenTrailer,
  onDeleteMovie,
  onUpdateWatchUrl,
  onSubmitReviews,
  onDeleteReview,
}) => {
  const [imageError, setImageError] = useState(false);
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [isEditingWatchUrl, setIsEditingWatchUrl] = useState(false);
  const [watchUrlInput, setWatchUrlInput] = useState(movie.watchUrl || '');
  const [isRatingOpen, setIsRatingOpen] = useState(false);

  const reel = genreReel(movie);
  const wokenGenre = isDetailOpen && reel?.state === 'awake' ? reel.genre : null;
  useEffect(() => {
    if (wokenGenre) markReelRead(wokenGenre);
  }, [wokenGenre]);

  const watchLink = webUrl(movie.watchUrl); // older links were saved without https://
  const myReview = movie.reviews?.find(r => r.author.toLowerCase() === currentUser.toLowerCase());

  const hasVoted = movie.votes?.includes(currentUser);
  const voteCount = movie.votes?.length || 0;

  const voters = movie.votes || [];
  const ratedVoters = voters.filter(v =>
    movie.reviews?.some(r => r.author.trim().toLowerCase() === v.trim().toLowerCase())
  );
  const unratedVoters = voters.filter(v =>
    !movie.reviews?.some(r => r.author.trim().toLowerCase() === v.trim().toLowerCase())
  );
  const allVotersDone = voters.length > 0 && unratedVoters.length === 0;

  // Average of the permanent judges; guests are not counted
  const computedAvg = computeAverage(movie);
  const avgRating =
    computedAvg !== null
      ? (Number.isInteger(computedAvg) ? computedAvg.toString() : computedAvg.toFixed(2).replace(/0$/, ''))
      : null;

  const handleVoteClick = () => {
    sounds.playVintageSwitch();
    onToggleVote(movie.id);
  };

  const voteButton = (large = false) => (
    <button
      onClick={handleVoteClick}
      aria-pressed={hasVoted}
      title={voteCount > 0 ? `Đã vote: ${movie.votes.join(', ')}` : 'Vote cho phim này'}
      className={`inline-flex items-center gap-1.5 rounded-full border-[1.5px] border-ink font-bold transition-colors ${
        large ? 'h-10 px-4 text-[14px]' : 'h-8 px-3 text-[13px]'
      } ${hasVoted ? 'bg-accent text-on-accent' : 'bg-card hover:bg-sunk'}`}
    >
      <ThumbsUp className={large ? 'w-4 h-4' : 'w-3.5 h-3.5'} strokeWidth={2.5} />
      <span className="num">{voteCount}</span>
      {large && <span>{hasVoted ? 'Đã vote' : 'Vote'}</span>}
    </button>
  );

  return (
    <>
      <article className="group flex flex-col min-w-0">
        {/* Poster */}
        <button
          onClick={() => {
            sounds.playVintageSwitch();
            setIsDetailOpen(true);
          }}
          className="poster-lift relative block aspect-[2/3] w-full overflow-hidden rounded-lg border-[1.5px] border-ink bg-sunk text-left"
          aria-label={`Xem chi tiết ${movie.title}`}
        >
          {!imageError ? (
            <img
              src={movie.posterUrl}
              alt={movie.title}
              referrerPolicy="no-referrer"
              loading="lazy"
              onError={() => setImageError(true)}
              className={`w-full h-full object-cover object-top ${movie.watched ? 'grayscale-[35%]' : ''}`}
            />
          ) : (
            <div className="w-full h-full screentone flex items-end p-3">
              <span className="bg-card px-2 py-1 rounded border border-ink text-[13px] font-bold leading-snug">{movie.title}</span>
            </div>
          )}

          <span className="chip absolute top-2 left-2">{movie.platform}</span>

          {movie.watched && (
            <span className="absolute top-3 right-2 stamp bg-card text-ink">
              Đã xem{avgRating ? ` ${avgRating}` : ''}
            </span>
          )}
        </button>

        {/* Info */}
        <div className="pt-3 flex-1 flex flex-col">
          <div className="label !text-[10.5px] !tracking-[0.1em] truncate">
            {movie.year} · {movie.durationMinutes}′ · {movie.genres.slice(0, 2).join(', ')}
          </div>
          <h3 className="mt-1 text-[15px] sm:text-[16px] font-bold leading-snug line-clamp-2">{movie.title}</h3>
          <p className="mt-1.5 text-[13px] leading-snug text-ink-2 line-clamp-2">
            <span className="font-semibold text-ink">{movie.suggestedBy}</span> “{movie.whyWatch}”
          </p>

          <div className="mt-auto pt-3 flex items-center justify-between gap-1">
            {voteButton()}
            <div className="flex items-center -mr-1.5">
              {watchLink && (
                <a
                  href={watchLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-icon !w-8 !h-8 !text-accent hover:bg-sunk"
                  title="Mở link xem phim trực tiếp"
                  aria-label="Mở link xem phim trực tiếp"
                >
                  <ExternalLink className="w-3.5 h-3.5" strokeWidth={2.5} />
                </a>
              )}
              <button
                onClick={() => {
                  sounds.playVintageSwitch();
                  onSelectForWeekend(movie);
                }}
                className="btn-icon !w-8 !h-8"
                title="Chốt cho buổi chiếu tuần này"
                aria-label="Chốt cho buổi chiếu tuần này"
              >
                <CalendarPlus className="w-4 h-4" />
              </button>
              <button
                onClick={() => {
                  sounds.playVintageSwitch();
                  onMarkWatched(movie);
                }}
                className={`btn-icon !w-8 !h-8 ${movie.watched ? '!text-go' : ''}`}
                title={movie.watched ? 'Bỏ đánh dấu đã xem' : 'Đánh dấu đã xem'}
                aria-label={movie.watched ? 'Bỏ đánh dấu đã xem' : 'Đánh dấu đã xem'}
              >
                <Check className="w-4 h-4" strokeWidth={2.75} />
              </button>
            </div>
          </div>
        </div>
      </article>

      {/* Detail sheet */}
      {isDetailOpen && (
        <Modal onClose={() => setIsDetailOpen(false)} size="lg" label={movie.title}>
          <div className="grid sm:grid-cols-[minmax(0,240px)_1fr]">
            <div className="screentone border-b-[1.5px] sm:border-b-0 sm:border-r-[1.5px] border-ink flex items-center justify-center p-5">
              <img
                src={movie.posterUrl}
                alt={movie.title}
                referrerPolicy="no-referrer"
                className="w-40 sm:w-full rounded-md border-[1.5px] border-ink shadow-[4px_4px_0_var(--color-shadow)]"
              />
            </div>
            <div className="min-w-0">
              <ModalHeader
                kicker={`${movie.year} · ${movie.durationMinutes} phút · ${movie.platform}`}
                title={movie.title}
                onClose={() => setIsDetailOpen(false)}
              />
              <div className="px-5 sm:px-7 pb-6 space-y-5">
                {movie.originalTitle && movie.originalTitle !== movie.title && (
                  <p className="-mt-3 text-[14px] text-ink-3 italic">{movie.originalTitle}</p>
                )}
                <div className="flex flex-wrap gap-1.5">
                  {movie.genres.map(g => <span key={g} className="chip">{g}</span>)}
                  {movie.director && <span className="chip !border-line !text-ink-2">ĐD {movie.director}</span>}
                  {countriesOf(movie).map(c => <span key={c} className="chip !border-line !text-ink-2">{countryName(c)}</span>)}
                </div>
                <p className="text-[14.5px] leading-relaxed text-ink-2 max-h-40 overflow-y-auto">{movie.synopsis}</p>
                <blockquote className="border-l-[3px] border-accent pl-4">
                  <div className="label">{movie.suggestedBy} đề xuất</div>
                  <p className="mt-1 text-[15px] font-medium">“{movie.whyWatch}”</p>
                </blockquote>
                {reel && (
                  <p className="text-[13px] text-ink-3 leading-snug">
                    <span className="label !text-[10px] mr-2">{reel.state === 'awake' ? `Cuộn phim · ${reel.genre}` : 'Cuộn phim'}</span>
                    {reel.state === 'awake' ? reel.line : 'Cuộn phim này đang ngủ. Chiếu xong mới dậy.'}
                  </p>
                )}
                {/* Rating & Review Section */}
                <div className="pt-3 border-t-[1.5px] border-line">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {onSubmitReviews && (
                        <button
                          type="button"
                          onClick={() => {
                            sounds.playVintageSwitch();
                            setIsRatingOpen(true);
                          }}
                          className={`btn btn-sm ${myReview ? 'bg-accent/15 border-accent text-accent font-bold' : ''}`}
                        >
                          <Star className="w-3.5 h-3.5 fill-accent text-accent" />
                          {myReview ? `Đánh giá thêm / Đổi điểm (${myReview.rating}★)` : 'Chấm điểm & Đánh giá'}
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          sounds.playWinnerFanfare();
                          onMarkWatched(movie);
                        }}
                        className={`btn btn-sm ${
                          movie.watched
                            ? 'btn-quiet !text-go border border-go/40 font-bold'
                            : 'btn-primary font-bold'
                        }`}
                        title={movie.watched ? 'Bỏ đánh dấu đã xem' : 'Chốt đã xem và đưa phim lên Bảng Vàng'}
                      >
                        <Check className="w-3.5 h-3.5" strokeWidth={2.5} />
                        {movie.watched ? 'Đã xem ✓' : 'Chốt đã xem'}
                      </button>
                    </div>

                    {avgRating && (
                      <div className="flex items-center gap-2 text-[14px]">
                        <Star className="w-4 h-4 fill-accent text-accent" />
                        <span className="num font-bold">{avgRating}/10</span>
                        {movie.reviews && movie.reviews.length > 0 && (
                          <span className="text-ink-3">từ {movie.reviews.length} đánh giá</span>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Voters rating progress banner */}
                  {voters.length > 0 && (
                    <div className="mt-2.5 p-2.5 rounded-md bg-sunk/60 border border-line text-[12.5px] flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-ink">
                          Tiến độ chấm: <span className="text-accent font-bold font-mono">{ratedVoters.length}/{voters.length}</span> người vote
                        </span>
                        {allVotersDone ? (
                          <span className="chip !text-[10px] !py-0 !px-1.5 bg-go/15 border-go text-go font-bold">
                            ✓ Đủ người chấm
                          </span>
                        ) : (
                          <span className="text-ink-3 text-[12px]">
                            (Chờ: <strong className="text-ink-2">{unratedVoters.join(', ')}</strong>)
                          </span>
                        )}
                      </div>
                      <div className="text-[11.5px] text-ink-3 font-medium">
                        {movie.watched
                          ? '🏆 Đã chốt lên Bảng Vàng'
                          : allVotersDone
                          ? 'Đủ người vote đã chấm · Bấm "Chốt đã xem" để chuyển'
                          : 'Mỗi anh em vote có thể vào chấm điểm'}
                      </div>
                    </div>
                  )}

                  {/* Reviews list */}
                  {movie.reviews && movie.reviews.length > 0 && (
                    <div className="mt-3 space-y-2 max-h-36 overflow-y-auto pr-1">
                      {movie.reviews.map((rev) => (
                        <div key={rev.id} className="p-2.5 rounded-md bg-card border border-line text-[13px] relative group/rev">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-ink">{rev.author}</span>
                              {rev.badge && <span className="chip !text-[10px] !py-0 !px-1.5">{rev.badge}</span>}
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="num font-bold text-accent">{rev.rating}★</span>
                              {onDeleteReview && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (window.confirm(`Xóa đánh giá của ${rev.author}?`)) {
                                      sounds.playVintageSwitch();
                                      onDeleteReview(movie.id, rev.id);
                                    }
                                  }}
                                  className="w-5 h-5 rounded hover:bg-stop/15 text-ink-3 hover:text-stop grid place-items-center transition-colors"
                                  title={`Xóa đánh giá của ${rev.author}`}
                                  aria-label={`Xóa đánh giá của ${rev.author}`}
                                >
                                  <X className="w-3.5 h-3.5" strokeWidth={2.5} />
                                </button>
                              )}
                            </div>
                          </div>
                          {rev.comment && <p className="mt-1 text-ink-2 italic">“{rev.comment}”</p>}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Watch URL Section */}
                <div className="pt-3 border-t-[1.5px] border-line">
                  <div className="flex items-center justify-between">
                    <span className="field-label !mb-0 flex items-center gap-1.5">
                      <Tv className="w-3.5 h-3.5 text-ink-2" /> Link xem phim:
                    </span>
                    {onUpdateWatchUrl && !isEditingWatchUrl && (
                      <button
                        type="button"
                        onClick={() => {
                          setWatchUrlInput(movie.watchUrl || '');
                          setIsEditingWatchUrl(true);
                        }}
                        className="text-[12px] font-semibold text-accent hover:underline flex items-center gap-1"
                      >
                        <Edit3 className="w-3 h-3" />
                        {movie.watchUrl ? 'Đổi link' : '+ Thêm link xem'}
                      </button>
                    )}
                  </div>

                  {isEditingWatchUrl ? (
                    <div className="mt-2 flex items-center gap-2">
                      <input
                        type="url"
                        value={watchUrlInput}
                        onChange={(e) => setWatchUrlInput(e.target.value)}
                        placeholder="https://… (Netflix, Drive, Web phim)"
                        className="input !h-9 text-[13px] flex-1"
                        autoFocus
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          if (await onUpdateWatchUrl?.(movie.id, watchUrlInput)) setIsEditingWatchUrl(false);
                        }}
                        className="btn btn-primary btn-sm"
                      >
                        Lưu
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsEditingWatchUrl(false)}
                        className="btn btn-quiet btn-sm"
                      >
                        Hủy
                      </button>
                    </div>
                  ) : watchLink ? (
                    <p className="mt-1 text-[12.5px] truncate font-mono">
                      <a href={watchLink} target="_blank" rel="noopener noreferrer" className="text-accent hover:underline inline-flex items-center gap-1 font-semibold">
                        <ExternalLink className="w-3.5 h-3.5" />
                        {movie.watchUrl}
                      </a>
                    </p>
                  ) : (
                    <p className="mt-0.5 text-[12px] text-ink-3 italic">Chưa gắn link xem phim trực tiếp.</p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2.5 pt-2">
                  {watchLink && (
                    <a
                      href={watchLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-primary flex items-center gap-1.5"
                    >
                      <ExternalLink className="w-4 h-4" />
                      Xem phim
                    </a>
                  )}
                  {movie.trailerUrl && (
                    <button
                      onClick={() => {
                        sounds.playVintageSwitch();
                        onOpenTrailer(movie);
                      }}
                      className="btn btn-primary"
                    >
                      <Play className="w-4 h-4 fill-current" />
                      Xem trailer
                    </button>
                  )}
                  {voteButton(true)}
                  <button
                    onClick={() => {
                      if (window.confirm(`Xóa "${movie.title}" khỏi kho?`)) {
                        sounds.playVintageSwitch();
                        setIsDetailOpen(false);
                        onDeleteMovie(movie.id);
                      }
                    }}
                    className="btn btn-quiet btn-sm !text-stop ml-auto"
                  >
                    <Trash2 className="w-4 h-4" />
                    Xóa
                  </button>
                </div>
              </div>
            </div>
          </div>
        </Modal>
      )}

      {/* Rating & Review Modal */}
      {isRatingOpen && onSubmitReviews && (
        <RatingModal
          movie={movie}
          currentUser={currentUser}
          kicker="Đánh giá & Xếp hạng"
          showMarkWatchedOption
          markWatchedHint={
            voters.length > 0
              ? `Nếu không tích, phim vẫn ở Kho Phim và sẽ tự động chốt khi tất cả ${voters.length} người vote chấm điểm xong.`
              : 'Nếu không tích, phim vẫn ở Kho Phim để các anh em khác có thể vào xem và chấm điểm.'
          }
          onClose={() => setIsRatingOpen(false)}
          onSubmitReviews={onSubmitReviews}
          onDeleteReview={onDeleteReview}
        />
      )}
    </>
  );
};
