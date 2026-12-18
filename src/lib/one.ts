// Supabase returns an embedded one-to-one row as an object, but the generated
// types sometimes say array. This accepts both.
export function one<T>(v: T | T[] | null | undefined): T | null {
  if (Array.isArray(v)) return v[0] ?? null;
  return v ?? null;
}
