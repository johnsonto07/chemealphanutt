export type BoardRow = {
  user_id: string;
  username: string;
  quota: number;
  score: number;
  week_quota: number;
  week_score: number;
};

export type Ranked = BoardRow & { q: number; s: number; pct: number | null; rank: number };

// Highest percentage first; ties broken by more lectures attended; people
// still tied share a rank. People with no counted lectures go last, unranked
// among themselves by name.
export function rankBoard(rows: BoardRow[], week: boolean): Ranked[] {
  const list = rows
    .map((r) => {
      const q = week ? r.week_quota : r.quota;
      const s = week ? r.week_score : r.score;
      return { ...r, q, s, pct: q ? s / q : null, rank: 0 };
    })
    .sort((a, b) => (b.pct ?? -1) - (a.pct ?? -1) || b.s - a.s || a.username.localeCompare(b.username));
  list.forEach((r, i) => {
    const prev = list[i - 1];
    r.rank = prev && prev.pct === r.pct && prev.s === r.s ? prev.rank : i + 1;
  });
  return list;
}

export function ordinal(n: number) {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}
