/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

const OBJECT_TO_STRING = '[object Object]';

function isUsableString(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.trim().length > 0 &&
    value.trim() !== OBJECT_TO_STRING
  );
}

/**
 * Extracts a human-readable error message from any error value:
 * - Strings
 * - JavaScript Error instances (including nested cause/error)
 * - Supabase PostgrestError / AuthError objects
 * - Object-shaped API error payloads (e.g. Vercel `{ error: { code, message } }`)
 * - Arbitrary objects or unexpected values (never returns "[object Object]")
 */
export function extractErrorMessage(
  err: unknown,
  fallback: string = 'An unexpected error occurred. Please try again.',
  seen: WeakSet<object> = new WeakSet()
): string {
  if (isUsableString(err)) {
    return err.trim();
  }

  if (err === null || err === undefined) {
    return fallback;
  }

  if (typeof err === 'number' || typeof err === 'boolean') {
    return String(err);
  }

  if (Array.isArray(err)) {
    const parts = err
      .map((item) => extractErrorMessage(item, '', seen))
      .filter((msg) => msg.length > 0);
    return parts.length > 0 ? parts.join('; ') : fallback;
  }

  if (typeof err === 'object') {
    if (seen.has(err)) {
      return fallback;
    }
    seen.add(err);

    const record = err as Record<string, unknown>;

    // Standard Error / Supabase PostgrestError / AuthError / Vercel nested message
    if (record.error !== undefined) {
      const nested = extractErrorMessage(record.error, '', seen);
      if (nested) return nested;
    }

    if (isUsableString(record.error_description)) {
      return record.error_description.trim();
    }

    if (record.message !== undefined) {
      const msg = extractErrorMessage(record.message, '', seen);
      if (msg) {
        // Append Supabase hint/details if available and distinct
        const extras = [record.details, record.hint]
          .filter((v): v is string => isUsableString(v) && v.trim() !== msg)
          .map((v) => v.trim());
        return extras.length > 0 ? `${msg} (${extras.join(' — ')})` : msg;
      }
    }

    for (const key of ['detail', 'details', 'hint', 'reason', 'msg', 'statusText'] as const) {
      if (record[key] !== undefined) {
        const extracted = extractErrorMessage(record[key], '', seen);
        if (extracted) return extracted;
      }
    }

    if (record.cause !== undefined) {
      const causeMsg = extractErrorMessage(record.cause, '', seen);
      if (causeMsg) return causeMsg;
    }

    if (isUsableString(record.code)) {
      return `Error (${record.code.trim()})`;
    }

    try {
      const serialized = JSON.stringify(record);
      if (serialized && serialized !== '{}' && serialized !== '[]') {
        return serialized.length > 220 ? `${serialized.slice(0, 217)}...` : serialized;
      }
    } catch {
      // Ignore circular / non-serializable objects
    }
  }

  return fallback;
}
