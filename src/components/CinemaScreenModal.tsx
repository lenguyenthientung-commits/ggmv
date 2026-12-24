import React, { useMemo } from 'react';
import { Movie } from '../types/cinema';
import { X, ExternalLink } from 'lucide-react';
import { Modal } from './ui';
import { Shiba } from './Shiba';
import { SHIBA_RATE, shibaReview } from '../easterEggs';
import { webUrl, youtubeEmbed } from '../utils/links';

interface CinemaScreenModalProps {
  movie: Movie | null;
  onClose: () => void;
  currentUser: string;
}

export const CinemaScreenModal: React.FC<CinemaScreenModalProps> = ({ movie, onClose, currentUser }) => {
  // Rolled once per film opened, so a re-render can't make Shiba flicker
  const shibaHere = useMemo(() => Math.random() < SHIBA_RATE, [movie?.id]);
  if (!movie) return null;

  const embedUrl = movie.trailerUrl ? youtubeEmbed(movie.trailerUrl) : null;
  const trailerLink = webUrl(movie.trailerUrl);
  const watchLink = webUrl(movie.watchUrl);
  const review = shibaHere ? shibaReview(movie) : null;

  return (
    <Modal onClose={onClose} tone="night" size="xl" label={`Trailer ${movie.title}`}>
      <div className="flex items-center justify-between gap-4 px-5 sm:px-6 h-16 border-b-[1.5px] border-night-line">
        <div className="min-w-0">
          <div className="label !text-night-ink/50 !text-[10px]">Phòng chiếu · {movie.platform}</div>
          <div className="text-[16px] font-bold truncate">{movie.title}</div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {watchLink && (
            <a
              href={watchLink}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-sm btn-primary flex items-center gap-1.5"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Xem phim ngay
            </a>
          )}
          <button
            onClick={onClose}
            className="grid place-items-center w-9 h-9 shrink-0 rounded-md text-night-ink/70 hover:text-night-ink hover:bg-night-2 transition-colors"
            title="Đóng (Esc)"
            aria-label="Đóng phòng chiếu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      <div className="relative w-full aspect-video bg-black">
        {embedUrl ? (
          <iframe
            src={embedUrl}
            title={`${movie.title} trailer`}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            className="w-full h-full border-0"
          />
        ) : (
          <div className="absolute inset-0 grid place-items-center p-8 text-center">
            {trailerLink ? (
              <a href={trailerLink} target="_blank" rel="noopener noreferrer" className="btn btn-primary">
                <ExternalLink className="w-4 h-4" />
                {/youtu\.?be/.test(trailerLink) ? 'Mở trên YouTube' : 'Mở trailer'}
              </a>
            ) : (
              <div>
                <div className="display text-[44px] text-night-ink/90">Chưa có trailer</div>
                <p className="mt-2 text-[14px] text-night-ink/60">Mở thẳng {movie.platform} để xem phim nhé.</p>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 sm:px-6 py-4">
        <p className="text-[14px] text-night-ink/75">
          <span className="font-semibold text-night-ink">{movie.suggestedBy}:</span> “{movie.whyWatch}”
        </p>
        <span className="label !text-night-ink/50 shrink-0">
          {movie.year} · {movie.durationMinutes} phút · đang xem: {currentUser}
        </span>
      </div>

      {review && (
        <div className="flex items-center gap-3 px-5 sm:px-6 py-3 border-t-[1.5px] border-night-line">
          <Shiba size={36} className="shrink-0" />
          <p className="text-[13.5px] text-night-ink/75">{review}</p>
        </div>
      )}
    </Modal>
  );
};
