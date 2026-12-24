// "Kẻ Đâm Lén" -> "ke dam len", so searching works without typing the accents
export const foldText = (text: string) =>
  text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').toLowerCase();
