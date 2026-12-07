/**
 * Shared helpers for product hierarchy metadata (Main vs Sub products)
 * and safe image array parsing across Admin and Public pages.
 *
 * Uses a lightweight HTML comment tag inside `description` so Sub -> Main
 * product connections persist reliably in Supabase without requiring a DB
 * schema migration, while keeping displayed descriptions completely clean.
 */

const PRODUCT_META_REGEX = /<!--DHUNIYA_PROD:([\s\S]*?)-->/;

export function parseProductMeta(
  rawDescription?: string | null,
  explicitParentId?: number | string | null
): { cleanDescription?: string; parentId?: number } {
  let parentId: number | undefined;
  if (explicitParentId != null && Number(explicitParentId) > 0) {
    parentId = Number(explicitParentId);
  }

  if (!rawDescription) {
    return { cleanDescription: undefined, parentId };
  }

  const match = rawDescription.match(PRODUCT_META_REGEX);
  const cleanDescription =
    rawDescription.replace(PRODUCT_META_REGEX, "").trim() || undefined;

  if (match && !parentId) {
    try {
      const parsed = JSON.parse(match[1]);
      if (parsed?.parentId != null && Number(parsed.parentId) > 0) {
        parentId = Number(parsed.parentId);
      }
    } catch {
      // Ignore malformed metadata tag
    }
  }

  return { cleanDescription, parentId };
}

export function encodeProductDescription(
  cleanDescription?: string | null,
  parentId?: number | null
): string | null {
  const clean = (cleanDescription ?? "")
    .replace(PRODUCT_META_REGEX, "")
    .trim();

  if (parentId && Number(parentId) > 0) {
    const tag = `<!--DHUNIYA_PROD:${JSON.stringify({ parentId: Number(parentId) })}-->`;
    return clean ? `${clean}\n${tag}` : tag;
  }

  return clean || null;
}

export function parseImagesList(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw.filter((u): u is string => typeof u === "string" && u.trim().length > 0);
  }
  if (typeof raw === "string" && raw.trim()) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.filter((u): u is string => typeof u === "string" && u.trim().length > 0);
      }
    } catch {
      return [];
    }
  }
  return [];
}
