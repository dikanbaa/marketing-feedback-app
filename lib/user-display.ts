type UserNameEmail = { name?: string | null; email?: string | null };

export function getUserLabel(user: UserNameEmail): string {
  return user.name ?? user.email ?? "Unknown";
}

export function getUserInitials(user: UserNameEmail): string {
  const base = user.name ?? user.email ?? "User";
  const trimmed = base.includes("@") ? base.split("@")[0] : base;
  const parts = trimmed.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0].slice(0, 1)}${parts[1].slice(0, 1)}`.toUpperCase();
  }
  return trimmed.slice(0, 2).toUpperCase();
}
