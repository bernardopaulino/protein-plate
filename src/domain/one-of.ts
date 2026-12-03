/**
 * Whether `value` is one of `values`, narrowing its type. For values that arrive untyped: form
 * controls, storage, the database. The widening to `unknown[]` is the only cast it needs.
 */
export function isOneOf<const T>(values: readonly T[], value: unknown): value is T {
  return (values as readonly unknown[]).includes(value);
}
