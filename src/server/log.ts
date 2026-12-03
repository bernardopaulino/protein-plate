/**
 * Structured logs: one JSON line per event, as Workers Logs reads them. Never personal data
 * (request bodies, emails, IPs) and never an error's message (a D1 error carries the query
 * parameters): an error goes in by its name only (`errorName`). Fields take plain values only, so
 * an object can't slip a body or a row into the logs. No "server-only": the Worker uses it too.
 */

export type LogLevel = "info" | "warn" | "error";

export type LogValue = string | number | boolean | null | undefined | readonly string[];

export interface LogEvent {
  /** What happened, in snake_case (`recipe_generated`, `cleanup_failed`). */
  msg: string;
  /** `info` by default. */
  level?: LogLevel;
  [field: string]: LogValue;
}

export type Log = (event: LogEvent) => void;

const WRITERS: Record<LogLevel, (line: string) => void> = {
  info: (line) => console.log(line),
  warn: (line) => console.warn(line),
  error: (line) => console.error(line),
};

export const log: Log = ({ level = "info", ...fields }) => {
  WRITERS[level](JSON.stringify({ level, ...fields }));
};

/** The same log with fields added to every event (the route and the request id, for example). */
export function withContext(context: Record<string, LogValue>, write: Log = log): Log {
  return (event) => write({ ...context, ...event });
}

/** The only part of an error that goes to the logs. */
export function errorName(err: unknown): string {
  return err instanceof Error ? err.name : "unknown";
}
