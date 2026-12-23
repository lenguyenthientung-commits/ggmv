import type { Movie } from '../types/cinema';
import { proposedBy } from '../badges';
import { computeAverage } from './judging';

export const MIN_TASTE_FILMS = 3; // fewer proposals say nothing about a person

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

const PERSONAS: Record<string, [string, string]> = {
  'Hành động': ['Tay đua không phanh', 'Phim mà chưa có gì nổ, đua hay đấm nhau thì coi như chưa bắt đầu.'],
  'Kịch tính': ['Nhà sưu tầm bi kịch', 'Rủ cả hội đi xem phim, xong cả hội về nhà nằm nhìn trần.'],
  'Chính kịch': ['Nhà sưu tầm bi kịch', 'Rủ cả hội đi xem phim, xong cả hội về nhà nằm nhìn trần.'],
  'Tâm lý': ['Bác sĩ tâm lý tại gia', 'Nhân vật càng bất ổn thì phim càng đáng đề xuất.'],
  'Bí ẩn': ['Thám tử phòng khách', 'Thích phim xem xong phải lên mạng đọc giải thích.'],
  'Giật gân': ['Người gieo hồi hộp', 'Không ai được phép ngồi dựa lưng khi xem phim này.'],
  'Tội phạm': ['Ông trùm đề cử', 'Có án mạng thì mới có hứng xem.'],
  'Khoa học viễn tưởng': ['Phi hành gia sofa', 'Trái Đất chật quá, phim phải ra ngoài không gian mới chịu.'],
  'Kinh dị': ['Kẻ tắt đèn', 'Đề xuất phim xong là cả hội không ai dám đi vệ sinh một mình.'],
  'Hài hước': ['Cây hài của hội', 'Đời đủ mệt rồi, phim phải cười được.'],
  'Phiêu lưu': ['Hướng dẫn viên du lịch', 'Ngồi một chỗ hai tiếng nhưng phải đi được nửa vòng thế giới.'],
  'Hoạt hình': ['Đứa trẻ không chịu lớn', 'Ai bảo hoạt hình là cho con nít thì mời ra ngoài.'],
  'Tiểu sử': ['Người viết hồi ký hộ', 'Phim phải có dòng "dựa trên câu chuyện có thật".'],
  'Lịch sử': ['Thầy giáo dạy Sử', 'Xem phim xong là có bài kiểm tra mười lăm phút.'],
  'Âm nhạc': ['Trưởng ban nhạc', 'Loa phải to thì phim mới hay.'],
  'Lãng mạn': ['Trái tim mong manh', 'Ngoài mặt thì cứng, danh sách đề xuất thì mềm.'],
  'Gia đình': ['Phụ huynh của hội', 'Phim nào cũng xem được cùng bố mẹ.'],
  'Tài liệu': ['Phóng viên thường trú', 'Chuyện thật mới là chuyện hay.'],
  'Võ thuật': ['Võ sư thảm phòng khách', 'Cốt truyện là phần nghỉ giữa hai trận đánh.'],
  'Giả tưởng': ['Pháp sư kho phim', 'Đời thật chán quá nên chọn hẳn thế giới khác.'],
};

// Share of a list's films carrying each genre
function genreShares(films: Movie[]): Map<string, number> {
  const shares = new Map<string, number>();
  films.forEach((m) => new Set(m.genres).forEach((g) => shares.set(g, (shares.get(g) ?? 0) + 1 / films.length)));
  return shares;
}

function similarity(a: Map<string, number>, b: Map<string, number>): number {
  const dot = [...a].reduce((sum, [g, v]) => sum + v * (b.get(g) ?? 0), 0);
  const size = (m: Map<string, number>) => Math.sqrt([...m.values()].reduce((sum, v) => sum + v * v, 0));
  return dot / (size(a) * size(b) || 1);
}

// A member's taste, read only from the films they proposed (watched or not); null when there are too few.
export function buildTaste(name: string, movies: Movie[], members: string[]) {
  const mine = proposedBy(name, movies);
  if (mine.length < MIN_TASTE_FILMS) return null;
  const others = movies.filter((m) => !mine.includes(m));

  const shares = genreShares(mine);
  const clubShares = genreShares(others);
  const genres = [...shares]
    .map(([genre, share]) => ({ genre, share, count: Math.round(share * mine.length), lead: share - (clubShares.get(genre) ?? 0) }))
    .sort((a, b) => b.count - a.count || b.lead - a.lead);
  // What they pick more than the rest of the club does, not what is simply common everywhere
  const signature = genres.filter((g) => g.count >= 2).sort((a, b) => b.lead - a.lead || b.count - a.count)[0];
  const [title, line] = signature
    ? PERSONAS[signature.genre] ?? [`Tín đồ ${signature.genre}`, 'Một thể loại, một niềm tin.']
    : ['Khẩu vị khó đoán', 'Mỗi phim một thể loại, đến thuật toán cũng chịu.'];

  const minutes = Math.round(mean(mine.map((m) => m.durationMinutes)));
  const decades = new Map<number, number>();
  mine.forEach((m) => {
    const decade = Math.floor(m.year / 10) * 10;
    decades.set(decade, (decades.get(decade) ?? 0) + 1);
  });
  const [[decade]] = [...decades].sort((a, b) => b[1] - a[1] || b[0] - a[0]);

  const scores = mine.filter((m) => m.watched).map(computeAverage).filter((s): s is number => s !== null);
  const [mate] = members
    .filter((other) => other !== name && proposedBy(other, movies).length >= MIN_TASTE_FILMS)
    .map((other) => ({ name: other, match: Math.round(similarity(shares, genreShares(proposedBy(other, movies))) * 100) }))
    .sort((a, b) => b.match - a.match);

  return {
    title, line, signature, minutes, decade, mate,
    films: mine.length,
    genres: genres.slice(0, 5),
    minutesVsClub: others.length ? minutes - Math.round(mean(others.map((m) => m.durationMinutes))) : 0,
    score: scores.length ? { avg: mean(scores), films: scores.length } : null,
  };
}
