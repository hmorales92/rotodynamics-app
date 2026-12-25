/**
 * Saved jobs: a named copy of a calculator's inputs plus report details
 * (equipment, plant, analyst, date, notes), kept in this browser and
 * exportable as JSON so it can move to another computer.
 */
import { storage } from "./storage";

export interface JobMeta {
  equipment: string;
  plant: string;
  analyst: string;
  date: string;
  notes: string;
}

export interface Job {
  id: string;
  /** Which calculator the inputs belong to, e.g. "balancing:influence:english" */
  formKey: string;
  savedAt: string;
  meta: JobMeta;
  values: Record<string, string>;
}

const KEY = "jobs";
export const JOB_FILE_FORMAT = "rotodynamics-jobs";

export function emptyMeta(): JobMeta {
  return { equipment: "", plant: "", analyst: "", date: new Date().toISOString().slice(0, 10), notes: "" };
}

function isJob(x: unknown): x is Job {
  if (!x || typeof x !== "object") return false;
  const j = x as Job;
  return typeof j.id === "string" && typeof j.formKey === "string" && !!j.meta && !!j.values && typeof j.values === "object";
}

export function loadJobs(): Job[] {
  try {
    const parsed = JSON.parse(storage.get(KEY) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter(isJob) : [];
  } catch {
    return [];
  }
}

function saveJobs(jobs: Job[]): void {
  storage.set(KEY, JSON.stringify(jobs));
}

export function addJob(formKey: string, meta: JobMeta, values: Record<string, string>): Job {
  const job: Job = {
    id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    formKey,
    savedAt: new Date().toISOString(),
    meta: { ...meta },
    values: { ...values },
  };
  saveJobs([job, ...loadJobs()]);
  return job;
}

export function deleteJob(id: string): void {
  saveJobs(loadJobs().filter((j) => j.id !== id));
}

export function exportJobsJson(jobs: Job[]): string {
  return JSON.stringify({ format: JOB_FILE_FORMAT, version: 1, jobs }, null, 1);
}

/** Read a JSON export; returns the number of jobs added (existing ids are kept, not duplicated). */
export function importJobsJson(text: string): number {
  const data = JSON.parse(text) as { format?: string; jobs?: unknown[] };
  if (data.format !== JOB_FILE_FORMAT || !Array.isArray(data.jobs)) throw new Error("not a jobs file");
  const current = loadJobs();
  const ids = new Set(current.map((j) => j.id));
  const incoming = data.jobs.filter(isJob).filter((j) => !ids.has(j.id));
  // Keep only string values, so a hand-edited file cannot inject anything else
  const clean = incoming.map((j) => ({
    ...j,
    values: Object.fromEntries(Object.entries(j.values).filter(([, v]) => typeof v === "string")),
  }));
  saveJobs([...clean, ...current]);
  return clean.length;
}

/** CSV with a header row; values containing commas, quotes or line breaks are quoted. */
export function toCsv(rows: (string | number)[][]): string {
  const cell = (v: string | number) => {
    const s = typeof v === "number" ? String(v) : v;
    return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return rows.map((r) => r.map(cell).join(",")).join("\n") + "\n";
}

/** Offer a text file for download (works from file:// too). */
export function download(filename: string, text: string, type = "text/plain"): void {
  const blob = new Blob([text], { type: `${type};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function safeName(s: string): string {
  return s.trim().replace(/[^\w.-]+/g, "_").slice(0, 60) || "trabajo";
}
