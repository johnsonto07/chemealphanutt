// Group cover banners: a fixed list of local images. The database stores only
// the id and refuses anything else (see migration 0007).
export const BANNERS = [
  { id: "campanile", label: "Campanile" },
  { id: "chemistry-plaza", label: "Chemistry Plaza" },
  { id: "memorial-glade", label: "Memorial Glade" },
  { id: "doe-library", label: "Doe Library" },
  { id: "sather-gate", label: "Sather Gate" },
  { id: "berkeley-after-dark", label: "After Dark" },
] as const;

export type BannerId = (typeof BANNERS)[number]["id"];
export const DEFAULT_BANNER: BannerId = "campanile";

export function isBanner(v: unknown): v is BannerId {
  return BANNERS.some((b) => b.id === v);
}

export function bannerSrc(id: string | null | undefined) {
  return `/art/banners/${isBanner(id) ? id : DEFAULT_BANNER}.webp`;
}

export function bannerLabel(id: string | null | undefined) {
  return BANNERS.find((b) => b.id === id)?.label ?? "Campanile";
}

export const SCENES = {
  login: "/art/scenes/login-campus-night.webp",
  checkin: "/art/scenes/checkin-lecture-hall.webp",
  history: "/art/scenes/history-library.webp",
  settings: "/art/scenes/settings-campus-night.webp",
};
