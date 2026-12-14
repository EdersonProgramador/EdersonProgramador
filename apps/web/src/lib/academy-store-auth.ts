export function normalizeAuthFields(email: unknown, password: unknown) {
  return {
    email: String(email ?? "")
      .trim()
      .toLowerCase(),
    password: String(password ?? "")
  };
}
