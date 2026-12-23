// Badge system: one medal per achievement. Three families:
//  - club:   the shared ledger achievements (easterEggs.ts) + milestones derived from the archive
//  - secret: hidden tricks found by this viewer (kept in this browser only)
//  - member: titles that move between members as the records change
// Like the eggs, badges decorate; they never change a pick, a score or a rank.

import type { LucideIcon } from 'lucide-react';
import {
  Armchair, AudioWaveform, Award, Bird, Bomb, Briefcase, Church, Clapperboard, Compass, Crown, Dices, Dog, Eye, EyeOff, Film, Gamepad2, Gavel, Gem, Hamburger, Handshake, Heart, Hotel, Hourglass,
  Archive, Earth, FlipHorizontal2, Focus, Ghost, GraduationCap, Megaphone, Plane, Sunrise, Package, Palette, PenLine, PersonStanding, Popcorn, Projector, Rabbit, Scale, ScrollText, Snowflake, Sparkles, Star, Swords, Ticket, Tornado, Trophy, Vote, Wine,
  AlarmClock, ArrowLeftRight, BedDouble, BookOpenCheck, CalendarRange, Camera, Clock, Coffee, DoorOpen, Drama, Feather, Flag, Flame, Globe, Hash, Landmark, Leaf, Magnet, MessagesSquare, MonitorPlay, Moon, MoonStar,
  NotebookPen, Orbit, Paintbrush, PartyPopper, Pickaxe, Printer, Quote, RectangleHorizontal, RefreshCw, Repeat2, Rewind, Rocket, Ruler, Shuffle, Skull, Split, Stamp, SunMoon, ThumbsUp, Timer, TrendingDown, TrendingUp,
  Undo2, Unplug, Users, Video, Watch, Waves, Zap,
} from 'lucide-react';
import { Movie } from './types/cinema';
import { ACHIEVEMENTS, EggEvent, judgeScores, rankScore } from './easterEggs';
import { countriesOf } from './data/filmCountries';

export type Tier = 'bronze' | 'silver' | 'gold' | 'secret' | 'member';

export interface BadgeDef {
  id: string;
  name: string;
  icon: LucideIcon;
  tier: Tier;
  description: string;
  rule: string;
}

export interface EarnedBadge extends BadgeDef {
  unlocked: boolean;
  detail?: string;
}

// ---------- Club: ledger achievements get a medal ----------
const LEDGER_LOOK: Record<string, { icon: LucideIcon; tier: Tier }> = {
  NEAR_MISS: { icon: Dices, tier: 'bronze' },
  DOUBLE_FEATURE: { icon: Ticket, tier: 'silver' },
  DIVIDED_HOUSE: { icon: Swords, tier: 'silver' },
  WITNESS_PROTECTION: { icon: EyeOff, tier: 'bronze' },
  EMPTY_REEL: { icon: Film, tier: 'gold' },
  CENTURY_ROOM: { icon: Trophy, tier: 'gold' },
  PROPHECY: { icon: Sparkles, tier: 'gold' },
  END_CREDIT_SURVIVOR: { icon: ScrollText, tier: 'bronze' },
};

const byWatchDate = (movies: Movie[]) =>
  movies.filter((m) => m.watched && m.watchedDate).sort((a, b) => (a.watchedDate as string).localeCompare(b.watchedDate as string));

const scored = (movies: Movie[]) => movies.filter((m) => rankScore(m) > 0);
const minutes = (movies: Movie[]) => movies.reduce((sum, m) => sum + (m.durationMinutes || 0), 0);

// Index where `length` films in a row first hold `ok` between each neighbouring pair, or -1
function streakEnd(films: Movie[], ok: (prev: Movie, next: Movie) => boolean, length: number): number {
  let run = 1;
  return films.findIndex((m, i) => {
    run = i > 0 && ok(films[i - 1], m) ? run + 1 : 1;
    return run >= length;
  });
}
const trend = (w: Movie[], ok: (prev: number, next: number) => boolean): string | null => {
  const s = scored(w);
  const i = streakEnd(s, (a, b) => ok(rankScore(a), rankScore(b)), 3);
  return i < 0 ? null : s.slice(i - 2, i + 1).map((m) => rankScore(m).toFixed(2)).join(' → ');
};

// ---------- Club: milestones read straight from the archive ----------
const ARCHIVE_BADGES: (BadgeDef & { check: (watched: Movie[]) => string | null })[] = [
  {
    id: 'IRON_BUTT', name: 'Mông Sắt', icon: Armchair, tier: 'silver',
    description: 'Cả hội ngồi lì qua một bộ phim dài lê thê.',
    rule: 'Xem xong một phim dài từ 180 phút trở lên.',
    check: (w) => w.find((m) => m.durationMinutes >= 180)?.title ?? null,
  },
  {
    id: 'TIME_MACHINE', name: 'Cỗ Máy Thời Gian', icon: Hourglass, tier: 'bronze',
    description: 'Lội ngược dòng về thời phim đen trắng và nhạc kèn.',
    rule: 'Xem một phim ra mắt trước năm 1970.',
    check: (w) => w.find((m) => m.year > 0 && m.year < 1970)?.title ?? null,
  },
  {
    id: 'UNANIMOUS', name: 'Đồng Lòng', icon: Handshake, tier: 'gold',
    description: 'Hiếm có khó tìm: ba giám khảo chấm y hệt nhau.',
    rule: 'Ba điểm giám khảo của một phim bằng nhau.',
    check: (w) => w.find((m) => { const s = judgeScores(m); return s.length === 3 && s[0] === s[1] && s[1] === s[2]; })?.title ?? null,
  },
  {
    id: 'PERFECT_TEN', name: 'Điểm Tuyệt Đối', icon: Star, tier: 'silver',
    description: 'Có giám khảo đã rút ra con 10 tròn trĩnh.',
    rule: 'Một giám khảo chấm 10 điểm.',
    check: (w) => w.find((m) => judgeScores(m).includes(10))?.title ?? null,
  },
  {
    id: 'EXPLORER', name: 'Nhà Thám Hiểm', icon: Compass, tier: 'silver',
    description: 'Gu của hội rộng hơn người ta tưởng.',
    rule: 'Các phim đã xem phủ ít nhất 8 thể loại khác nhau.',
    check: (w) => { const n = new Set(w.flatMap((m) => m.genres)).size; return n >= 8 ? `${n} thể loại` : null; },
  },
  {
    id: 'HOLY_SUNDAY', name: 'Chủ Nhật Thần Thánh', icon: Church, tier: 'gold',
    description: 'Bốn Chủ nhật liền nhau, Chủ nhật nào cũng có phim.',
    rule: 'Có phim xem vào 4 Chủ nhật liên tiếp.',
    check: (w) => {
      const sundays = [...new Set(w.map((m) => m.watchedDate as string).filter((d) => new Date(`${d}T00:00:00`).getDay() === 0))].sort();
      let run = 1;
      for (let i = 1; i < sundays.length; i++) {
        const gap = (new Date(`${sundays[i]}T00:00:00`).getTime() - new Date(`${sundays[i - 1]}T00:00:00`).getTime()) / 86_400_000;
        run = Math.round(gap) === 7 ? run + 1 : 1;
        if (run >= 4) return `đến ${sundays[i]}`;
      }
      return null;
    },
  },
  {
    id: 'GLOBETROTTER', name: 'Hộ Chiếu Đầy Dấu', icon: Plane, tier: 'gold',
    description: 'Không ai rời phòng khách, nhưng hộ chiếu thì đã đi nhiều nơi.',
    rule: 'Các phim đã xem đến từ ít nhất 5 quốc gia.',
    check: (w) => { const n = new Set(w.flatMap(countriesOf)).size; return n >= 5 ? `${n} quốc gia` : null; },
  },
  {
    id: 'OUTSIDE_HOLLYWOOD', name: 'Ngoài Hollywood', icon: Earth, tier: 'silver',
    description: 'Có một bộ phim mà Hollywood không tham gia vào.',
    rule: 'Xem một phim không có Mỹ trong danh sách quốc gia sản xuất.',
    check: (w) => w.find((m) => { const c = countriesOf(m); return c.length > 0 && !c.includes('United States'); })?.title ?? null,
  },
  {
    id: 'HOME_SCREEN', name: 'Phim Nhà', icon: Sunrise, tier: 'silver',
    description: 'Hội đã xem một phim Việt Nam. Hộ chiếu cuối cùng cũng về nhà.',
    rule: 'Xem một phim có Việt Nam trong danh sách quốc gia sản xuất.',
    check: (w) => w.find((m) => countriesOf(m).includes('Vietnam'))?.title ?? null,
  },
  {
    id: 'HITCHCOCK', name: 'Đi Tìm Cameo', icon: Bird, tier: 'silver',
    description: 'Hội đã xem một phim của Hitchcock. Ông có xuất hiện đâu đó trong phim, ai thấy không?',
    rule: 'Xem một phim do Alfred Hitchcock đạo diễn.',
    check: (w) => w.find((m) => /hitchcock/i.test(m.director ?? ''))?.title ?? null,
  },
  {
    id: 'AUTEUR', name: 'Fan Cứng Đạo Diễn', icon: Award, tier: 'gold',
    description: 'Lý thuyết tác giả: có một đạo diễn mà cả hội cứ quay lại xem mãi.',
    rule: 'Xem ít nhất 3 phim của cùng một đạo diễn.',
    check: (w) => {
      const counts = new Map<string, number>();
      w.forEach((m) => (m.director ?? '').split(',').map((d) => d.trim()).filter(Boolean).forEach((d) => counts.set(d, (counts.get(d) ?? 0) + 1)));
      const top = [...counts].sort((a, b) => b[1] - a[1])[0];
      return top && top[1] >= 3 ? `${top[0]} · ${top[1]} phim` : null;
    },
  },
  {
    id: 'MIRROR_SCORE', name: 'Điểm Soi Gương', icon: Repeat2, tier: 'silver',
    description: 'Con số đọc xuôi hay đọc ngược đều như nhau. Không ai cố tình cả.',
    rule: 'Một phim có điểm trung bình đối xứng, kiểu 7.57 hay 8.98.',
    check: (w) => { const m = scored(w).find((x) => { const s = rankScore(x).toFixed(2); return s.length === 4 && s[0] === s[3]; }); return m ? `${m.title} · ${rankScore(m).toFixed(2)}` : null; },
  },
  {
    id: 'PHOTO_FINISH', name: 'Ảnh Chụp Vạch Đích', icon: Flag, tier: 'silver',
    description: 'Hai phim về đích sát nhau đến mức phải soi lại ảnh.',
    rule: 'Hai phim có điểm trung bình cách nhau không quá 0.01.',
    check: (w) => {
      const s = scored(w).sort((a, b) => rankScore(a) - rankScore(b));
      const i = s.findIndex((m, k) => k > 0 && Math.round(rankScore(m) * 100) - Math.round(rankScore(s[k - 1]) * 100) <= 1);
      return i > 0 ? `${s[i - 1].title} và ${s[i].title}` : null;
    },
  },
  {
    id: 'FRESH_REEL', name: 'Còn Nóng Hổi', icon: Flame, tier: 'bronze',
    description: 'Phim chưa kịp nguội thì hội đã xem xong và chấm điểm.',
    rule: 'Xem một phim ngay trong năm nó ra mắt.',
    check: (w) => w.find((m) => String(m.year) === (m.watchedDate as string).slice(0, 4))?.title ?? null,
  },
  {
    id: 'POCKET_FILM', name: 'Phim Bỏ Túi', icon: Timer, tier: 'bronze',
    description: 'Phim hết mà bia chưa hết.',
    rule: 'Xem một phim dài không quá 90 phút.',
    check: (w) => w.find((m) => m.durationMinutes > 0 && m.durationMinutes <= 90)?.title ?? null,
  },
  {
    id: 'LIVING_ROOM_MARATHON', name: 'Marathon Phòng Khách', icon: Coffee, tier: 'gold',
    description: 'Hơn năm tiếng phim trong một ngày. Ghế sofa cần được nghỉ phép.',
    rule: 'Các phim xem trong cùng một ngày dài tổng cộng từ 300 phút, ít nhất 2 phim.',
    check: (w) => {
      const day = w.map((m) => m.watchedDate).find((d) => { const same = w.filter((m) => m.watchedDate === d); return same.length >= 2 && minutes(same) >= 300; });
      return day ? `${minutes(w.filter((m) => m.watchedDate === day))} phút · ${day}` : null;
    },
  },
  {
    id: 'ERA_JUMP', name: 'Bước Nhảy Thời Đại', icon: Rocket, tier: 'silver',
    description: 'Khúc xương bay lên và thành tàu vũ trụ. Hội cũng cắt cảnh kiểu đó.',
    rule: 'Hai phim xem liền nhau ra mắt cách nhau ít nhất 40 năm.',
    check: (w) => { const i = w.findIndex((m, k) => k > 0 && m.year > 0 && w[k - 1].year > 0 && Math.abs(m.year - w[k - 1].year) >= 40); return i > 0 ? `${w[i - 1].year} → ${w[i].year}` : null; },
  },
  {
    id: 'DECADE_PASS', name: 'Vé Xuyên Thập Niên', icon: CalendarRange, tier: 'gold',
    description: 'Mỗi thập niên một vé, soát đủ năm vé.',
    rule: 'Các phim đã xem đến từ ít nhất 5 thập niên khác nhau.',
    check: (w) => { const n = new Set(w.filter((m) => m.year > 0).map((m) => Math.floor(m.year / 10))).size; return n >= 5 ? `${n} thập niên` : null; },
  },
  {
    id: 'COMEBACK', name: 'Phần Hậu Truyện', icon: Undo2, tier: 'bronze',
    description: 'Hội tưởng đã tan, hóa ra chỉ là chờ phần hai.',
    rule: 'Chiếu lại sau khi nghỉ ít nhất 30 ngày.',
    check: (w) => {
      const gap = (i: number) => Math.round((Date.parse(w[i].watchedDate as string) - Date.parse(w[i - 1].watchedDate as string)) / 86_400_000);
      const i = w.findIndex((_, k) => k > 0 && gap(k) >= 30);
      return i > 0 ? `sau ${gap(i)} ngày` : null;
    },
  },
  {
    id: 'SCHOOL_NIGHT', name: 'Mai Còn Đi Làm', icon: AlarmClock, tier: 'bronze',
    description: 'Xem phim giữa tuần. Sáng hôm sau không ai dậy nổi.',
    rule: 'Xem một phim vào tối thứ Hai đến thứ Năm.',
    check: (w) => { const m = w.find((x) => { const d = new Date(`${x.watchedDate}T00:00:00`).getDay(); return d >= 1 && d <= 4; }); return m ? `${m.title} · ${m.watchedDate}` : null; },
  },
  {
    id: 'ONE_WORD', name: 'Một Chữ Là Đủ', icon: Quote, tier: 'silver',
    description: 'Ba phim, ba cái tên, mỗi tên đúng một chữ. Tiết kiệm mực in poster.',
    rule: 'Xem 3 phim có tên gốc chỉ một chữ.',
    check: (w) => { const t = w.filter((m) => m.originalTitle && /^\S+$/.test(m.originalTitle.trim())).map((m) => m.originalTitle); return t.length >= 3 ? t.slice(0, 3).join(', ') : null; },
  },
  {
    id: 'MATH_CLASS', name: 'Phim Có Đánh Số', icon: Hash, tier: 'bronze',
    description: 'Tên phim có số. Chưa rõ hội có đi đúng thứ tự không.',
    rule: 'Xem một phim có chữ số trong tên.',
    check: (w) => w.find((m) => /\d/.test(m.originalTitle || m.title))?.title ?? null,
  },
  {
    id: 'TWO_CHAIRS', name: 'Hai Ghế Đạo Diễn', icon: Users, tier: 'bronze',
    description: 'Hai người cùng chỉ đạo mà phim vẫn xong. Hội nên học hỏi.',
    rule: 'Xem một phim có từ 2 đạo diễn trở lên.',
    check: (w) => w.find((m) => (m.director ?? '').split(',').filter((d) => d.trim()).length >= 2)?.title ?? null,
  },
  {
    id: 'ENSEMBLE', name: 'Dàn Diễn Viên Toàn Sao', icon: Drama, tier: 'gold',
    description: 'Phim đã xem đến từ gu của bốn người. Không ai độc chiếm được remote.',
    rule: 'Đã xem phim do ít nhất 4 thành viên khác nhau đề xuất.',
    check: (w) => { const n = new Set(w.map((m) => m.suggestedBy?.trim()).filter((p) => p && p !== 'Hệ thống')).size; return n >= 4 ? `${n} người đề xuất` : null; },
  },
  {
    id: 'WHIPLASH', name: 'Quay Xe Liên Tục', icon: Shuffle, tier: 'silver',
    description: 'Ba lần liền đổi hẳn thể loại. Khán giả xin thắt dây an toàn.',
    rule: '4 phim xem liên tiếp, phim sau không chung thể loại nào với phim ngay trước.',
    check: (w) => { const i = streakEnd(w, (a, b) => !b.genres.some((g) => a.genres.includes(g)), 4); return i < 0 ? null : `đến ${w[i].title}`; },
  },
  {
    id: 'CLIMBING', name: 'Càng Xem Càng Lên', icon: TrendingUp, tier: 'silver',
    description: 'Ba buổi liền, buổi sau hay hơn buổi trước. Đừng ai đụng vào gì cả.',
    rule: 'Điểm trung bình tăng liên tục qua 3 phim liền nhau.',
    check: (w) => trend(w, (a, b) => b > a),
  },
  {
    id: 'FALLING', name: 'Lời Nguyền Phần Tiếp Theo', icon: TrendingDown, tier: 'bronze',
    description: 'Ba phim liền, phim sau thấp điểm hơn phim trước. Ai chọn phim tới xin cân nhắc.',
    rule: 'Điểm trung bình giảm liên tục qua 3 phim liền nhau.',
    check: (w) => trend(w, (a, b) => b < a),
  },
  {
    id: 'ROUND_TABLE', name: 'Bàn Tròn Phê Bình', icon: MessagesSquare, tier: 'gold',
    description: 'Năm người, một bộ phim, năm ý kiến. Biên bản cuộc họp dài hơn kịch bản.',
    rule: 'Một phim đã xem có lời bình của 5 người khác nhau.',
    check: (w) => w.find((m) => new Set((m.reviews ?? []).filter((r) => r.comment?.trim()).map((r) => r.author)).size >= 5)?.title ?? null,
  },
  {
    id: 'THOUSAND_MINUTES', name: 'Nghìn Phút Bóng Tối', icon: Watch, tier: 'gold',
    description: 'Hơn mười sáu tiếng đời người, đổi lấy rất nhiều ý kiến.',
    rule: 'Tổng thời lượng phim đã xem đạt 1000 phút.',
    check: (w) => (minutes(w) >= 1000 ? `${minutes(w)} phút` : null),
  },
  {
    id: 'FOUR_SEASONS', name: 'Xuân Hạ Thu Đông', icon: Leaf, tier: 'gold',
    description: 'Ngoài trời đổi bốn mùa. Trong phòng vẫn tắt đèn.',
    rule: 'Có phim xem trong cả bốn quý của năm, tính gộp các năm.',
    check: (w) => (new Set(w.map((m) => Math.floor((Number((m.watchedDate as string).slice(5, 7)) - 1) / 3))).size === 4 ? 'đủ bốn mùa' : null),
  },
];

export function clubBadges(movies: Movie[], events: EggEvent[]): EarnedBadge[] {
  const watched = byWatchDate(movies);
  const ledger = ACHIEVEMENTS.map((a) => ({
    id: a.id, name: a.name, description: a.description, rule: a.rule, ...LEDGER_LOOK[a.id],
    unlocked: events.some((e) => e.eggId === a.id),
  }));
  const archive = ARCHIVE_BADGES.map(({ check, ...def }) => {
    const detail = check(watched);
    return { ...def, unlocked: detail !== null, detail: detail ?? undefined };
  });
  return [...ledger, ...archive];
}

// Archive milestones only: these are the ones the client announces itself
export const archiveBadgeIds = ARCHIVE_BADGES.map((b) => b.id);

// ---------- Secret: found by poking at the app ----------
export type SecretId = 'KONAMI' | 'POPCORN' | 'PROJECTIONIST' | 'INDECISIVE' | 'ROSEBUD' | 'REDRUM' | 'VERTIGO' | 'MCGUFFIN' | 'CINEPHILE' | 'WHITE_RABBIT' | 'BURGER_TALK' | 'WILHELM' | 'CAUGHT' | 'SYMMETRY' | 'CAMEO_HUNTER' | 'LOST_FILM' | 'LAST_ONE' | 'REEL_WAKER'
  | 'NIGHT_SHIFT' | 'LIGHTNING' | 'FRIDAY_13' | 'GROUNDHOG' | 'DOZED_OFF' | 'BATHROOM' | 'LONG_TAKE' | 'TRAILER_BINGE' | 'TECHNICOLOR' | 'DAY_FOR_NIGHT' | 'MULTIVERSE' | 'FINE_PRINT' | 'DIRECTOR' | 'TENET' | 'REWIND' | 'CINEMASCOPE' | 'PRINT_COPY' | 'BLACKOUT';

export const SECRET_BADGES: (BadgeDef & { id: SecretId; hint: string })[] = [
  { id: 'KONAMI', name: 'Mã Gian Lận', icon: Gamepad2, tier: 'secret', description: 'Bạn biết mã của thời băng VHS. Phim tua về năm xưa.', rule: '↑ ↑ ↓ ↓ ← → ← → B A', hint: 'Những người chơi game thùng còn nhớ.' },
  { id: 'POPCORN', name: 'Nghiện Bỏng Ngô', icon: Popcorn, tier: 'secret', description: 'Gõ đúng món ăn vặt của rạp, trời đổ mưa bỏng ngô.', rule: 'Gõ chữ "popcorn" (ngoài ô nhập liệu).', hint: 'Món ăn vặt của rạp, đánh vần bằng tiếng Anh.' },
  { id: 'PROJECTIONIST', name: 'Thợ Chiếu Phim', icon: Projector, tier: 'secret', description: 'Bạn nghịch máy chiếu đến mức nó chập chờn.', rule: 'Bấm logo GG 7 lần liên tiếp.', hint: 'Cái logo trông có vẻ bấm được nhiều lần.' },
  { id: 'INDECISIVE', name: 'Kẻ Do Dự', icon: Tornado, tier: 'secret', description: 'Quay mãi không chốt, đến vòng quay cũng chóng mặt.', rule: 'Quay 10 lần liền mà chưa chốt phim nào.', hint: 'Vòng quay không thích bị bắt quay mãi.' },
  { id: 'ROSEBUD', name: 'Nụ Hồng', icon: Snowflake, tier: 'secret', description: 'Lời cuối của Charles Foster Kane trong "Citizen Kane" (1941), bí ẩn cả bộ phim đi tìm. Tuyết rơi như trong quả cầu thủy tinh.', rule: 'Gõ chữ "rosebud".', hint: 'Lời trăng trối nổi tiếng nhất lịch sử điện ảnh, năm 1941.' },
  { id: 'REDRUM', name: 'Chữ Trong Gương', icon: FlipHorizontal2, tier: 'secret', description: 'Đọc ngược lại là "murder". Chữ viết trên cửa trong "The Shining" (1980), chỉ hiểu được khi nhìn qua gương.', rule: 'Gõ chữ "redrum".', hint: 'Một chữ chỉ có nghĩa khi soi gương, khách sạn Overlook.' },
  { id: 'VERTIGO', name: 'Chóng Mặt', icon: Focus, tier: 'secret', description: 'Dolly zoom: máy lùi, ống kính zoom tới, thế giới co giãn quanh nhân vật. Hitchcock dùng nó để diễn tả cơn sợ độ cao.', rule: 'Gõ chữ "vertigo".', hint: 'Một phim Hitchcock 1958, và một kỹ thuật máy quay mang tên nó.' },
  { id: 'MCGUFFIN', name: 'Chiếc Cặp Bí Ẩn', icon: Briefcase, tier: 'secret', description: 'MacGuffin: thứ ai cũng tranh giành nhưng chẳng ai cần biết nó là gì. Huy hiệu này cũng vậy.', rule: 'Gõ chữ "mcguffin".', hint: 'Thuật ngữ Hitchcock dùng cho cái cớ của cả cốt truyện.' },
  { id: 'CINEPHILE', name: 'Mọt Phim', icon: GraduationCap, tier: 'secret', description: 'Đã đọc 10 thẻ kiến thức điện ảnh khác nhau.', rule: 'Bấm vào chữ シネマクラブ ở cuối trang để rút thẻ, đọc đủ 10 thẻ.', hint: 'Cuối trang có một dòng chữ Nhật biết kể chuyện.' },
  { id: 'WHITE_RABBIT', name: 'Theo Thỏ Trắng', icon: Rabbit, tier: 'secret', description: 'Bạn chọn viên đỏ và mở hồ sơ về những thế giới giả lập.', rule: 'Tìm "wake up" ở Kho phim, rồi chọn viên đỏ.', hint: 'Ô tìm phim cũng có thể bị đánh thức. Năm 1999.' },
  { id: 'BURGER_TALK', name: 'Chuyện Bàn Ăn', icon: Hamburger, tier: 'secret', description: 'Hội thoại dài về chuyện không liên quan: chữ ký của Tarantino từ "Pulp Fiction" (1994).', rule: 'Tìm "royal with cheese" ở Kho phim.', hint: 'Ở Paris, món này có một cái tên khác. Thử tìm nó trong kho.' },
  { id: 'WILHELM', name: 'Thám Tử Âm Thanh', icon: AudioWaveform, tier: 'secret', description: 'Bạn lần ra tiếng hét được cài vào phim suốt hơn nửa thế kỷ.', rule: 'Tìm "wilhelm scream" ở Kho phim.', hint: 'Một tiếng hét có tên riêng. Thử tìm nó trong kho.' },
  { id: 'CAUGHT', name: 'Bắt Quả Tang', icon: Dog, tier: 'secret', description: 'Bạn đuổi theo Shiba ba lần, không bắt được, và vẫn được bắp rang.', rule: 'Đuổi Shiba 3 lần rồi nhặt gói bắp rang.', hint: 'Lướt trang đủ lâu sẽ có người hỏi thăm. Hoặc gọi Shiba ở cuối trang.' },
  { id: 'SYMMETRY', name: 'Mê Đối Xứng', icon: Hotel, tier: 'secret', description: 'Bố cục đối xứng kiểu Wes Anderson. Bật tắt trong menu Giao diện.', rule: 'Chọn liên tiếp Sakura, Matcha, Vàng đen trong bảng màu.', hint: 'Bảng màu có thứ tự riêng: hoa, trà, rồi vàng.' },
  { id: 'CAMEO_HUNTER', name: 'Thợ Săn Cameo', icon: PersonStanding, tier: 'secret', description: 'Bạn đã bắt được 5 lần xuất hiện chớp nhoáng của bóng người lạ.', rule: 'Bấm vào bóng người nấp ở mép trang đủ 5 lần.', hint: 'Có người đứng ở rìa khung hình. Mở vài tab và nhìn kỹ hai bên.' },
  { id: 'LOST_FILM', name: 'Thủ Thư Của Điều Không Thể', icon: Archive, tier: 'secret', description: 'Bạn đọc hết hồ sơ của một bộ phim không hề tồn tại.', rule: 'Tìm "the last popcorn" ở Kho phim và đọc đủ 3 mục hồ sơ.', hint: 'Trên hộp bắp rang Shiba để lại có in tên một bộ phim.' },
  { id: 'LAST_ONE', name: 'Người Cuối Cùng Trong Rạp', icon: Ghost, tier: 'secret', description: 'Bạn đã gặp đủ 3 lần vị khán giả không mua vé.', rule: 'Bấm vào bóng ma ở mép trang 3 lần, mùa Halloween hoặc khi bật thế giới Bị Ám.', hint: 'Mùa Halloween, có khán giả đứng ở rìa khung hình.' },
  { id: 'REEL_WAKER', name: 'Đa Thể Loại', icon: Film, tier: 'secret', description: 'Cả hội không có gu. Cả hội có tất cả các gu.', rule: 'Đọc cuộn phim của 6 thể loại khác nhau, trong hồ sơ các phim đã xem.', hint: 'Hồ sơ phim đã chiếu có một dòng nhỏ. Mỗi thể loại nói một kiểu.' },
  { id: 'NIGHT_SHIFT', name: 'Suất Chiếu Nửa Đêm', icon: Moon, tier: 'secret', description: 'Midnight movie: suất chiếu dành cho những người đáng lẽ phải ngủ rồi.', rule: 'Mở web trong khoảng từ 0 giờ đến trước 4 giờ sáng.', hint: 'Rạp vẫn mở khi cả nhà đã ngủ.' },
  { id: 'LIGHTNING', name: 'Sét Đánh Tháp Đồng Hồ', icon: Zap, tier: 'secret', description: 'Đúng khoảnh khắc sét đánh vào tháp đồng hồ trong "Back to the Future" (1985).', rule: 'Đang mở web lúc 22:04.', hint: 'Một tia sét, một tháp đồng hồ, năm 1955. Bạn cần có mặt đúng phút đó.' },
  { id: 'FRIDAY_13', name: 'Thứ Sáu Ngày 13', icon: Skull, tier: 'secret', description: 'Bạn vẫn mở web phim vào đúng ngày này. Gan đấy.', rule: 'Mở web vào một thứ Sáu ngày 13.', hint: 'Có một ngày mà cả một loạt phim kinh dị lấy làm tên.' },
  { id: 'GROUNDHOG', name: 'Ngày Nào Cũng Như Ngày Nào', icon: RefreshCw, tier: 'secret', description: 'Bill Murray sống lại một ngày mãi trong "Groundhog Day" (1993). Bạn thì tự nguyện.', rule: 'Mở web 3 ngày liên tiếp.', hint: 'Hôm nay, rồi lại hôm nay, rồi lại hôm nay.' },
  { id: 'DOZED_OFF', name: 'Ngủ Gật Trong Rạp', icon: BedDouble, tier: 'secret', description: 'Ba phút không nhúc nhích. Rạp xin phép không đánh thức.', rule: 'Để web mở 3 phút mà không chạm vào gì.', hint: 'Đôi khi không làm gì cả cũng là một cách.' },
  { id: 'BATHROOM', name: 'Đi Vệ Sinh Giữa Phim', icon: DoorOpen, tier: 'secret', description: 'Bạn quay lại và hỏi: "Nãy giờ có gì không?" Có. Đoạn hay nhất.', rule: 'Chuyển sang chỗ khác ít nhất 10 phút rồi quay lại web.', hint: 'Rời ghế một lúc, rồi nhớ quay lại.' },
  { id: 'LONG_TAKE', name: 'Cú Máy Dài', icon: Video, tier: 'secret', description: 'Đi hết sáu phòng của rạp trong một cú máy, không cắt cảnh nào.', rule: 'Mở lần lượt đủ 6 tab trong 20 giây, không lặp tab.', hint: 'Đi hết các phòng của rạp, một mạch, không quay lại.' },
  { id: 'TRAILER_BINGE', name: 'Chỉ Xem Trailer', icon: MonitorPlay, tier: 'secret', description: 'Năm phòng chiếu, không phim nào xem hết. Coi như đã nắm được cốt truyện.', rule: 'Mở phòng chiếu của 5 phim khác nhau.', hint: 'Có người vào phòng chiếu chỉ để xem quảng cáo.' },
  { id: 'TECHNICOLOR', name: 'Thợ Nhuộm Phim', icon: Paintbrush, tier: 'secret', description: 'Bạn đã thử hết màu của rạp, giống các xưởng phim thời Technicolor.', rule: 'Dùng thử mọi bảng màu trong menu Giao diện.', hint: 'Rạp có nhiều màu áo. Mặc thử hết đi.' },
  { id: 'DAY_FOR_NIGHT', name: 'Đêm Giả Ban Ngày', icon: SunMoon, tier: 'secret', description: 'Day for night: quay cảnh đêm giữa ban ngày. Truffaut lấy tên kỹ thuật này đặt cho một bộ phim năm 1973.', rule: 'Chuyển sang giao diện tối trong khoảng 10 giờ đến trước 15 giờ.', hint: 'Tắt đèn lúc mặt trời còn trên đỉnh đầu.' },
  { id: 'MULTIVERSE', name: 'Đa Vũ Trụ', icon: Orbit, tier: 'secret', description: 'Bạn đã ghé mọi thế giới của rạp, và vẫn tìm được đường về.', rule: 'Bước vào đủ mọi thế giới theo mùa trong menu Giao diện.', hint: 'Mỗi mùa là một thế giới. Không cần đợi đúng mùa.' },
  { id: 'FINE_PRINT', name: 'Đọc Tới Dòng Cuối', icon: BookOpenCheck, tier: 'secret', description: 'Người duy nhất lật điều lệ rạp đến bìa sau. Giờ thì không thể nói là không biết luật.', rule: 'Lật cuốn điều lệ đến trang cuối.', hint: 'Có một cuốn sách mà ai cũng nói là đã đọc.' },
  { id: 'DIRECTOR', name: 'Đạo Diễn Tại Gia', icon: Camera, tier: 'secret', description: 'Bạn hô diễn, rồi hô cắt. Cả đoàn phim không tồn tại vỗ tay.', rule: 'Gõ "action", rồi gõ "cut" trong vòng 1 phút.', hint: 'Hai tiếng hô mở đầu và kết thúc mọi cảnh quay.' },
  { id: 'TENET', name: 'Xuôi Ngược Như Nhau', icon: ArrowLeftRight, tier: 'secret', description: 'Đọc từ đầu nào cũng ra cùng một chữ, giống tên bộ phim năm 2020 của Christopher Nolan.', rule: 'Gõ chữ "tenet".', hint: 'Một phim của Nolan, đọc ngược vẫn y nguyên.' },
  { id: 'REWIND', name: 'Xin Tua Lại Băng', icon: Rewind, tier: 'secret', description: '"Be kind, rewind": lời dặn trên băng VHS cho thuê. Bạn là khách hàng gương mẫu.', rule: 'Từ cuối một trang dài, cuộn về đầu trang trong 2 giây.', hint: 'Thời băng VHS, xem xong phải làm gì trước khi trả?' },
  { id: 'CINEMASCOPE', name: 'Màn Ảnh Rộng', icon: RectangleHorizontal, tier: 'secret', description: 'CinemaScope kéo khung hình ra thật rộng để kéo khán giả rời khỏi TV. Bạn vừa làm điều tương tự.', rule: 'Xoay ngang điện thoại, hoặc kéo cửa sổ rộng gấp đôi chiều cao.', hint: 'Khung hình này hơi chật. Thử cho nó rộng ra.' },
  { id: 'PRINT_COPY', name: 'Bản In Ra Rạp', icon: Printer, tier: 'secret', description: 'Ngày xưa mỗi rạp nhận một bản in phim nhựa. Bạn thì định dùng máy in văn phòng.', rule: 'Mở hộp thoại in trang của trình duyệt.', hint: 'Phim ra rạp phải có bản in. Trình duyệt cũng biết in.' },
  { id: 'BLACKOUT', name: 'Cúp Điện Giữa Phim', icon: Unplug, tier: 'secret', description: 'Mạng rớt, bạn không bỏ về. Máy chiếu sáng lại.', rule: 'Mất mạng rồi có mạng lại khi web đang mở.', hint: 'Rớt mạng chưa chắc là chuyện xấu.' },
];

const SECRETS_KEY = 'ggmv_secret_badges';
const BADGES_SEEN_KEY = 'ggmv_badges_seen';

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // storage blocked: the badge still shows for this visit
  }
}

export const loadSecrets = (): SecretId[] => readJson<SecretId[]>(SECRETS_KEY, []);

// Fire-and-forget hooks for any component: effects and badge unlocks travel as window events
export type FxKind = 'popcorn' | 'oldfilm' | 'projector' | 'dizzy' | 'snow' | 'mirror' | 'vertigo';
export const playFx = (kind: FxKind) => window.dispatchEvent(new CustomEvent('ggmv:fx', { detail: kind }));
export const announceBadge = (id: string) => window.dispatchEvent(new CustomEvent('ggmv:badge', { detail: id }));

export function unlockSecret(id: SecretId) {
  const owned = loadSecrets();
  if (owned.includes(id)) return;
  writeJson(SECRETS_KEY, [...owned, id]);
  announceBadge(id);
}

const REELS_READ_KEY = 'ggmv_reels_read';

// Remember a distinct item for a "find N of these" secret; returns how many so far
export function collect(key: string, item: string): number {
  const items = readJson<string[]>(key, []);
  if (items.includes(item)) return items.length;
  writeJson(key, [...items, item]);
  return items.length + 1;
}

export function markReelRead(genre: string) {
  if (collect(REELS_READ_KEY, genre) >= 6) unlockSecret('REEL_WAKER');
}

// Days in a row, given the last visit ('YYYY-MM-DD', local) and today
export interface Streak { day: string; run: number }
export function nextStreak(last: Streak | null, today: string): Streak {
  if (last?.day === today) return last;
  const gap = last ? Math.round((Date.parse(today) - Date.parse(last.day)) / 86_400_000) : 0;
  return { day: today, run: last && gap === 1 ? last.run + 1 : 1 };
}
export function markVisit(today: string) {
  const streak = nextStreak(readJson<Streak | null>('ggmv_visit_streak', null), today);
  writeJson('ggmv_visit_streak', streak);
  if (streak.run >= 3) unlockSecret('GROUNDHOG');
}

// Archive milestones this viewer has not been told about yet. A first-time viewer adopts
// the current state silently, the same way the egg ledger does.
export function takeNewArchiveBadges(unlockedIds: string[]): string[] {
  const stored = readJson<string[] | null>(BADGES_SEEN_KEY, null);
  writeJson(BADGES_SEEN_KEY, [...new Set([...(stored ?? []), ...unlockedIds])]);
  if (stored === null) return [];
  // At most 3 toasts: a release that adds badges can unlock many at once
  return unlockedIds.filter((id) => !stored.includes(id)).slice(0, 3);
}

// ---------- Member titles ----------
const MEMBER_TITLES: Record<string, BadgeDef> = {
  KING: { id: 'KING', name: 'Vua Đề Xuất', icon: Crown, tier: 'member', description: 'Có nhiều phim được hội xem nhất.', rule: 'Nhiều phim đã xem nhất do mình đề xuất.' },
  TASTE: { id: 'TASTE', name: 'Gu Thượng Hạng', icon: Wine, tier: 'member', description: 'Phim mình đề xuất được chấm cao nhất.', rule: 'Điểm trung bình phim đề xuất cao nhất (từ 2 phim).' },
  HARSH: { id: 'HARSH', name: 'Giám Khảo Khó Tính', icon: Gavel, tier: 'member', description: 'Tay chấm điểm keo kiệt nhất hội đồng.', rule: 'Điểm trung bình cho ra thấp nhất trong 3 giám khảo.' },
  SOFT: { id: 'SOFT', name: 'Giám Khảo Dễ Dãi', icon: Heart, tier: 'member', description: 'Phim nào cũng thấy hay.', rule: 'Điểm trung bình cho ra cao nhất trong 3 giám khảo.' },
  VOTER: { id: 'VOTER', name: 'Cử Tri Gương Mẫu', icon: Megaphone, tier: 'member', description: 'Vote nhiệt tình nhất kho phim.', rule: 'Nhiều lượt vote nhất trên các phim chưa xem.' },
  ARCHAEOLOGIST: { id: 'ARCHAEOLOGIST', name: 'Nhà Khảo Cổ', icon: Pickaxe, tier: 'member', description: 'Đào được toàn phim có tuổi.', rule: 'Năm ra mắt trung bình của phim đề xuất cũ nhất (từ 3 phim).' },
  SLEEP_ENEMY: { id: 'SLEEP_ENEMY', name: 'Kẻ Thù Của Giấc Ngủ', icon: MoonStar, tier: 'member', description: 'Phim mình chọn lúc nào cũng hết sau nửa đêm.', rule: 'Thời lượng trung bình của phim đề xuất dài nhất (từ 3 phim).' },
  SCREENWRITER: { id: 'SCREENWRITER', name: 'Biên Kịch Của Hội', icon: NotebookPen, tier: 'member', description: 'Viết về phim nhiều gần bằng người viết ra phim.', rule: 'Tổng độ dài lời bình lớn nhất.' },
  DIVIDER: { id: 'DIVIDER', name: 'Kẻ Gây Chia Rẽ', icon: Split, tier: 'member', description: 'Đề xuất đúng bộ phim làm ba giám khảo cãi nhau.', rule: 'Có phim đề xuất bị ba giám khảo chấm lệch nhau nhiều nhất.' },
  CROWD_PLEASER: { id: 'CROWD_PLEASER', name: 'Con Cưng Phòng Vé', icon: PartyPopper, tier: 'member', description: 'Đề xuất gì cũng có người xếp hàng.', rule: 'Trung bình phiếu của người khác trên mỗi phim đề xuất chưa xem cao nhất (từ 3 phim).' },
};

export const MEMBER_TITLE_LIST = Object.values(MEMBER_TITLES);

const JUDGES: [keyof Movie, string][] = [['scoreTeng', 'Lil Teng'], ['scoreLoc', 'Lộc'], ['scoreThanh', 'Thành']];

// Everyone tied on the best value wins; nobody wins with no data.
function winners(values: Map<string, number>, pick: 'max' | 'min'): string[] {
  if (values.size === 0) return [];
  const best = pick === 'max' ? Math.max(...values.values()) : Math.min(...values.values());
  return [...values].filter(([, v]) => Math.abs(v - best) < 1e-9).map(([name]) => name);
}

export function memberBadges(movies: Movie[]): Map<string, EarnedBadge[]> {
  const watched = movies.filter((m) => m.watched);
  const out = new Map<string, EarnedBadge[]>();
  const give = (names: string[], def: BadgeDef, detail: (name: string) => string) =>
    names.forEach((n) => out.set(n, [...(out.get(n) ?? []), { ...def, unlocked: true, detail: detail(n) }]));

  const proposed = new Map<string, Movie[]>();
  watched.forEach((m) => {
    const p = m.suggestedBy?.trim();
    if (p && p !== 'Hệ thống') proposed.set(p, [...(proposed.get(p) ?? []), m]);
  });
  const counts = new Map([...proposed].map(([p, ms]) => [p, ms.length]));
  give(winners(counts, 'max'), MEMBER_TITLES.KING, (n) => `${counts.get(n)} phim đã xem`);

  const taste = new Map(
    [...proposed].filter(([, ms]) => ms.filter((m) => rankScore(m) > 0).length >= 2).map(([p, ms]) => {
      const scored = ms.filter((m) => rankScore(m) > 0);
      return [p, scored.reduce((a, m) => a + rankScore(m), 0) / scored.length];
    })
  );
  give(winners(taste, 'max'), MEMBER_TITLES.TASTE, (n) => `TB ${taste.get(n)!.toFixed(2)}`);

  const given = new Map<string, number>();
  JUDGES.forEach(([field, name]) => {
    const scores = watched.map((m) => m[field]).filter((s): s is number => typeof s === 'number' && Number.isFinite(s));
    if (scores.length >= 3) given.set(name, scores.reduce((a, b) => a + b, 0) / scores.length);
  });
  if (given.size >= 2) {
    give(winners(given, 'min'), MEMBER_TITLES.HARSH, (n) => `TB ${given.get(n)!.toFixed(2)}`);
    give(winners(given, 'max'), MEMBER_TITLES.SOFT, (n) => `TB ${given.get(n)!.toFixed(2)}`);
  }

  const votes = new Map<string, number>();
  movies.filter((m) => !m.watched).forEach((m) => (m.votes ?? []).forEach((v) => votes.set(v, (votes.get(v) ?? 0) + 1)));
  give(winners(votes, 'max'), MEMBER_TITLES.VOTER, (n) => `${votes.get(n)} vote`);

  const pool = new Map<string, Movie[]>();
  movies.forEach((m) => {
    const p = m.suggestedBy?.trim();
    if (p && p !== 'Hệ thống') pool.set(p, [...(pool.get(p) ?? []), m]);
  });
  // Average of one number over each member's proposals, for members with at least 3 of them
  const averages = (of: (m: Movie, name: string) => number, keep: (m: Movie) => boolean) =>
    new Map([...pool].flatMap(([p, all]): [string, number][] => {
      const ms = all.filter(keep);
      return ms.length >= 3 ? [[p, ms.reduce((a, m) => a + of(m, p), 0) / ms.length]] : [];
    }));

  const age = averages((m) => m.year, (m) => m.year > 0);
  give(winners(age, 'min'), MEMBER_TITLES.ARCHAEOLOGIST, (n) => `TB năm ${Math.round(age.get(n)!)}`);
  const runtime = averages((m) => m.durationMinutes, (m) => m.durationMinutes > 0);
  give(winners(runtime, 'max'), MEMBER_TITLES.SLEEP_ENEMY, (n) => `TB ${Math.round(runtime.get(n)!)} phút`);
  const pull = averages((m, p) => othersVotes(p, m), (m) => !m.watched);
  give(winners(pull, 'max'), MEMBER_TITLES.CROWD_PLEASER, (n) => `TB ${pull.get(n)!.toFixed(1)} phiếu`);

  const written = new Map<string, number>();
  movies.forEach((m) => (m.reviews ?? []).forEach((r) => {
    const n = r.comment?.trim().length ?? 0;
    if (n) written.set(r.author, (written.get(r.author) ?? 0) + n);
  }));
  give(winners(written, 'max'), MEMBER_TITLES.SCREENWRITER, (n) => `${written.get(n)} ký tự`);

  const spread = new Map<string, number>();
  proposed.forEach((ms, p) => ms.forEach((m) => {
    const s = judgeScores(m);
    const d = s.length === 3 ? Math.max(...s) - Math.min(...s) : 0;
    if (d > 0) spread.set(p, Math.max(spread.get(p) ?? 0, d));
  }));
  give(winners(spread, 'max'), MEMBER_TITLES.DIVIDER, (n) => `lệch ${spread.get(n)!.toFixed(2)} điểm`);

  return out;
}

// ---------- Personal achievements: tiered, with progress to the next tier ----------
interface PersonalDef extends Omit<BadgeDef, 'tier'> {
  unit: string;
  thresholds: number[];
  tiers?: Tier[];
  judgesOnly?: boolean;
  value: (name: string, movies: Movie[], events: EggEvent[]) => number;
}

export interface PersonalAchievement extends BadgeDef {
  level: number; // 0 = not yet, 1..thresholds.length
  maxLevel: number;
  value: number;
  next: number | null;
  unit: string;
}

export const proposedBy = (name: string, movies: Movie[]) => movies.filter((m) => m.suggestedBy?.trim() === name);
const proposedWatched = (name: string, movies: Movie[]) => proposedBy(name, movies).filter((m) => m.watched);

const reviewsBy = (name: string, movies: Movie[]) => movies.flatMap((m) => (m.reviews ?? []).filter((r) => r.author === name));
const othersVotes = (name: string, m: Movie) => (m.votes ?? []).filter((v) => v !== name).length;

const PERSONAL: PersonalDef[] = [
  {
    id: 'P_PROPOSER', name: 'Người Đề Xuất', icon: Clapperboard, unit: 'phim được xem', thresholds: [1, 3, 5],
    description: 'Phim mình đề xuất được cả hội ngồi xem.', rule: 'Phim do mình đề xuất đã được xem: 1 / 3 / 5.',
    value: (n, ms) => proposedWatched(n, ms).length,
  },
  {
    id: 'P_STOCK', name: 'Thủ Kho', icon: Package, unit: 'phim đã thêm', thresholds: [3, 10, 20],
    description: 'Chăm chỉ nhồi phim vào kho.', rule: 'Số phim mình đề xuất vào kho: 3 / 10 / 20.',
    value: (n, ms) => proposedBy(n, ms).length,
  },
  {
    id: 'P_VOTER', name: 'Lá Phiếu Vàng', icon: Vote, unit: 'vote', thresholds: [5, 15, 30],
    description: 'Không bỏ lỡ lần bầu chọn nào.', rule: 'Tổng số vote đã bỏ: 5 / 15 / 30.',
    value: (n, ms) => ms.filter((m) => m.votes?.includes(n)).length,
  },
  {
    id: 'P_CRITIC', name: 'Nhà Phê Bình', icon: PenLine, unit: 'review', thresholds: [1, 5, 10],
    description: 'Xem xong là phải có ý kiến.', rule: 'Số review đã viết: 1 / 5 / 10.',
    value: (n, ms) => ms.reduce((acc, m) => acc + (m.reviews ?? []).filter((r) => r.author === n).length, 0),
  },
  {
    id: 'P_JUDGE', name: 'Cầm Cân Nảy Mực', icon: Scale, unit: 'phim đã chấm', thresholds: [5, 10, 20], judgesOnly: true,
    description: 'Giám khảo chấm điểm đều tay.', rule: 'Số phim đã chấm điểm giám khảo: 5 / 10 / 20.',
    value: (n, ms) => {
      const field = JUDGES.find(([, j]) => j === n)?.[0];
      return field ? ms.filter((m) => m.watched && typeof m[field] === 'number').length : 0;
    },
  },
  {
    id: 'P_ORACLE', name: 'Nhà Tiên Tri', icon: Eye, unit: 'lần phán trúng', thresholds: [1, 3, 5],
    description: 'Phán trước khi quay, và vòng quay nghe lời.', rule: 'Số lần tiên tri trúng: 1 / 3 / 5.',
    value: (n, _ms, evs) => evs.filter((e) => e.eggId === 'PROPHECY' && String(e.evidence.member ?? '').trim() === n).length,
  },
  {
    id: 'P_GEM', name: 'Viên Ngọc Ẩn', icon: Gem, unit: 'phim từ 8.5 điểm', thresholds: [1, 3], tiers: ['silver', 'gold'],
    description: 'Đề xuất phim được chấm rất cao.', rule: 'Phim mình đề xuất đạt điểm trung bình từ 8.5: 1 / 3.',
    value: (n, ms) => proposedWatched(n, ms).filter((m) => rankScore(m) >= 8.5).length,
  },
  {
    id: 'P_DISASTER', name: 'Thảm Họa Có Chủ Đích', icon: Bomb, unit: 'phim dưới 5 điểm', thresholds: [1], tiers: ['bronze'],
    description: 'Có người phải chịu trách nhiệm cho buổi chiếu đó.', rule: 'Phim mình đề xuất bị chấm trung bình dưới 5.',
    value: (n, ms) => proposedWatched(n, ms).filter((m) => rankScore(m) > 0 && rankScore(m) < 5).length,
  },
  {
    id: 'P_PALETTE', name: 'Bảng Màu Đa Sắc', icon: Palette, unit: 'thể loại', thresholds: [5, 8], tiers: ['silver', 'gold'],
    description: 'Gu đề xuất không đóng khung một thể loại.', rule: 'Phim mình đề xuất (đã xem) phủ 5 / 8 thể loại.',
    value: (n, ms) => new Set(proposedWatched(n, ms).flatMap((m) => m.genres)).size,
  },
  {
    id: 'P_ALLY', name: 'Vai Phụ Xuất Sắc', icon: ThumbsUp, unit: 'vote cho người khác', thresholds: [3, 10, 25],
    description: 'Biết nâng phim của người khác, không chỉ phim mình.', rule: 'Số vote cho phim người khác đề xuất: 3 / 10 / 25.',
    value: (n, ms) => ms.filter((m) => m.suggestedBy?.trim() !== n && m.votes?.includes(n)).length,
  },
  {
    id: 'P_MAGNET', name: 'Nam Châm Phiếu', icon: Magnet, unit: 'phiếu cho một phim', thresholds: [2, 3, 4],
    description: 'Vừa đề xuất là có người theo.', rule: 'Một phim mình đề xuất được từng này người khác vote: 2 / 3 / 4.',
    value: (n, ms) => Math.max(0, ...proposedBy(n, ms).map((m) => othersVotes(n, m))),
  },
  {
    id: 'P_NOVELIST', name: 'Bản Dựng Của Đạo Diễn', icon: Feather, unit: 'ký tự', thresholds: [100, 200, 400],
    description: 'Lời bình không bị ai cắt bớt, và nó cho thấy điều đó.', rule: 'Lời bình dài nhất của mình: 100 / 200 / 400 ký tự.',
    value: (n, ms) => Math.max(0, ...reviewsBy(n, ms).map((r) => r.comment?.trim().length ?? 0)),
  },
  {
    id: 'P_DECIMAL', name: 'Cân Tiểu Ly', icon: Ruler, unit: 'điểm lẻ đến hàng trăm', thresholds: [1, 5, 10],
    description: '7.36 chứ không phải 7.4. Có lý do cả, chỉ là chưa ai hỏi.', rule: 'Số lần chấm điểm lẻ đến hai chữ số thập phân: 1 / 5 / 10.',
    value: (n, ms) => reviewsBy(n, ms).filter((r) => Math.round(r.rating * 100) % 10 !== 0).length,
  },
  {
    id: 'P_VINTAGE', name: 'Người Giữ Phim Cũ', icon: Landmark, unit: 'phim trước 2000', thresholds: [1, 3, 6],
    description: 'Tin rằng phim hay đã được quay hết từ thế kỷ trước.', rule: 'Phim ra mắt trước năm 2000 do mình đề xuất: 1 / 3 / 6.',
    value: (n, ms) => proposedBy(n, ms).filter((m) => m.year > 0 && m.year < 2000).length,
  },
  {
    id: 'P_TIME_THIEF', name: 'Kẻ Trộm Thời Gian', icon: Clock, unit: 'phút của cả hội', thresholds: [300, 900, 1800],
    description: 'Chừng này phút đời của anh em là do một người chọn.', rule: 'Tổng thời lượng phim mình đề xuất đã được xem: 300 / 900 / 1800 phút.',
    value: (n, ms) => minutes(proposedWatched(n, ms)),
  },
  {
    id: 'P_AMBASSADOR', name: 'Đại Sứ Điện Ảnh', icon: Globe, unit: 'quốc gia', thresholds: [3, 5, 8],
    description: 'Mang phim các nước về phòng khách, miễn thị thực.', rule: 'Phim mình đề xuất đến từ 3 / 5 / 8 quốc gia.',
    value: (n, ms) => new Set(proposedBy(n, ms).flatMap(countriesOf)).size,
  },
  {
    id: 'P_REBEL', name: 'Mười Hai Người Trừ Một', icon: Waves, unit: 'lần chấm lệch', thresholds: [1, 3, 5],
    description: 'Cả phòng gật, một người lắc. "12 Angry Men" cũng bắt đầu như vậy.', rule: 'Số lần chấm lệch từ 1 điểm so với trung bình của phim: 1 / 3 / 5.',
    value: (n, ms) => ms.filter((m) => m.watched && rankScore(m) > 0 && (m.reviews ?? []).some((r) => r.author === n && Math.abs(r.rating - rankScore(m)) >= 1 - 1e-9)).length,
  },
  {
    id: 'P_FIRST_WORD', name: 'Người Phát Biểu Đầu Tiên', icon: Stamp, unit: 'lần mở lời', thresholds: [1, 5, 10],
    description: 'Đèn chưa sáng hẳn đã có ý kiến.', rule: 'Số lần là người đầu tiên viết cảm nhận cho một phim: 1 / 5 / 10.',
    value: (n, ms) => ms.filter((m) => m.reviews?.length && m.reviews.reduce((a, r) => (r.createdAt < a.createdAt ? r : a)).author === n).length,
  },
];

const DEFAULT_TIERS: Tier[] = ['bronze', 'silver', 'gold'];

export function personalAchievements(name: string, movies: Movie[], events: EggEvent[]): PersonalAchievement[] {
  const isJudge = JUDGES.some(([, j]) => j === name);
  return PERSONAL.filter((p) => !p.judgesOnly || isJudge).map(({ value, thresholds, tiers = DEFAULT_TIERS, judgesOnly: _j, ...def }) => {
    const v = value(name, movies, events);
    const level = thresholds.filter((t) => v >= t).length;
    return {
      ...def,
      tier: tiers[Math.max(0, level - 1)],
      level,
      maxLevel: thresholds.length,
      value: v,
      next: level < thresholds.length ? thresholds[level] : null,
    };
  });
}

export function findBadge(id: string, movies: Movie[], events: EggEvent[]): BadgeDef | undefined {
  return clubBadges(movies, events).find((b) => b.id === id) ?? SECRET_BADGES.find((b) => b.id === id);
}
