// "phimhay.vn/abc" -> "https://phimhay.vn/abc"; null when it cannot be a web address
export function webUrl(raw?: string | null): string | null {
  const text = raw?.trim();
  if (!text) return null;
  const url = /^https?:\/\//i.test(text) ? text : `https://${text}`;
  try {
    return new URL(url).hostname.includes('.') ? url : null;
  } catch {
    return null;
  }
}

// Player address of one YouTube video; null for search pages and other sites, which refuse to be shown inside ours
export function youtubeEmbed(url: string): string | null {
  const id = /(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/))([\w-]{11})/.exec(url)?.[1];
  return id ? `https://www.youtube.com/embed/${id}?autoplay=1&rel=0` : null;
}
