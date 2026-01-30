// @AI:CONTEXT Focus session persistence for recent summaries.

import type * as vscode from 'vscode';
import { formatDurationMs } from './time';

export type FocusSession = {
  startedAt: number;
  endedAt: number;
  durationMs: number;
};

export type FocusSummary = {
  dateKey: string;
  totalMs: number;
};

export type FocusLog = {
  recordSession: (session: FocusSession) => Promise<void>;
  getTodayTotal: () => number;
  getTodayLabel: () => string;
};

type StoredFocusLog = {
  summaries: FocusSummary[];
};

const STORAGE_KEY = 'typelockTimer.focusLog';
const MAX_DAYS = 7;

export const createFocusLog = (storage: vscode.Memento): FocusLog => {
  let state = loadState(storage);

  const normalize = () => {
    const cutoff = startOfDay(Date.now()) - (MAX_DAYS - 1) * DAY_MS;
    state = {
      summaries: state.summaries.filter((entry: FocusSummary) => entry.dateKey >= dateKeyFromMs(cutoff)),
    };
  };

  normalize();

  const recordSession = async (session: FocusSession) => {
    if (!Number.isFinite(session.durationMs) || session.durationMs <= 0) {
      return;
    }

    const dateKey = dateKeyFromMs(session.endedAt);
    const summaries = [...state.summaries];
    const existingIndex = summaries.findIndex((entry) => entry.dateKey === dateKey);
    if (existingIndex >= 0) {
      summaries[existingIndex] = {
        dateKey,
        totalMs: summaries[existingIndex].totalMs + session.durationMs,
      };
    } else {
      summaries.push({ dateKey, totalMs: session.durationMs });
    }

    state = { summaries: summaries.sort((a, b) => a.dateKey.localeCompare(b.dateKey)) };
    normalize();
    await storage.update(STORAGE_KEY, state);
  };

  const getTodayTotal = () => {
    const key = dateKeyFromMs(Date.now());
    const entry = state.summaries.find((summary: FocusSummary) => summary.dateKey === key);
    return entry ? entry.totalMs : 0;
  };

  const getTodayLabel = () => formatDurationMs(getTodayTotal());

  return {
    recordSession,
    getTodayTotal,
    getTodayLabel,
  };
};

const DAY_MS = 24 * 60 * 60 * 1000;

const startOfDay = (timestamp: number): number => {
  const date = new Date(timestamp);
  date.setHours(0, 0, 0, 0);
  return date.getTime();
};

const dateKeyFromMs = (timestamp: number): string => {
  const date = new Date(timestamp);
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, '0');
  const day = `${date.getDate()}`.padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const loadState = (storage: vscode.Memento): StoredFocusLog => {
  const raw = storage.get<StoredFocusLog>(STORAGE_KEY);
  if (!raw || !Array.isArray(raw.summaries)) {
    return { summaries: [] };
  }

  const summaries = raw.summaries
    .filter((entry: FocusSummary) => typeof entry?.dateKey === 'string' && Number.isFinite(entry?.totalMs))
    .map((entry: FocusSummary) => ({
      dateKey: entry.dateKey,
      totalMs: Math.max(0, entry.totalMs),
    }));

  return { summaries };
};
