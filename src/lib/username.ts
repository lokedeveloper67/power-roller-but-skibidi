/** Usernames: 3–20 letters, numbers, spaces, dashes or underscores. */
export function validateUsername(raw: string): string | null {
  const name = raw.trim();
  if (name.length < 3) return "Username needs at least 3 characters.";
  if (name.length > 20) return "Username can be at most 20 characters.";
  if (!/^[A-Za-z0-9_ -]+$/.test(name)) return "Use only letters, numbers, spaces, - or _.";
  return null;
}
