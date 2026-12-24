export function avatarInitials(name: string) {
  const words = name.trim().split(/\s+/);
  const first = Array.from(words[0])[0] ?? "";
  const last = words.length > 1 ? Array.from(words[words.length - 1])[0] : "";
  return (first + last).toLocaleUpperCase() || "?";
}
