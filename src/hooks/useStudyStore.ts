import { useState, useEffect, useCallback, useMemo } from 'react';
import type { StudyStoreData, FontSize, ErrorHistoryEntry, AnswerRecord } from '../types';

const STORAGE_KEY = 'prf_2mil_questoes_v1';

const DEFAULT_DATA: StudyStoreData = {
  answers: {},
  errorHistory: {},
  revisionReviewed: {},
  revisionNotes: {},
  bookmarks: [],
  notes: {},
  dailyLog: {},
  darkMode: false,
  fontSize: 'md',
};

function backfillErrorHistory(
  answers: Record<string, AnswerRecord>,
  existing?: Record<string, ErrorHistoryEntry>
): Record<string, ErrorHistoryEntry> {
  const history: Record<string, ErrorHistoryEntry> =
    existing && typeof existing === 'object' ? { ...existing } : {};

  for (const [qId, rec] of Object.entries(answers)) {
    if (!rec) continue;
    if (!rec.isCorrect) {
      if (!history[qId]) {
        history[qId] = {
          firstWrongAt: rec.timestamp || Date.now(),
          lastWrongAt: rec.timestamp || Date.now(),
          wrongCount: 1,
          lastWrongSelected: rec.selected,
          wrongSelections: rec.selected ? [rec.selected] : [],
          masteredAfterError: false,
        };
      } else if (history[qId].masteredAfterError) {
        history[qId] = {
          ...history[qId],
          masteredAfterError: false,
        };
      }
    } else if (history[qId] && !history[qId].masteredAfterError) {
      history[qId] = {
        ...history[qId],
        masteredAfterError: true,
        masteredAt: rec.timestamp || Date.now(),
      };
    }
  }
  return history;
}

function updateErrorEntry(
  history: Record<string, ErrorHistoryEntry>,
  questionId: string,
  selected: string,
  isCorrect: boolean,
  now: number
): Record<string, ErrorHistoryEntry> {
  const prevErr = history[questionId];
  if (!isCorrect) {
    const prevSelections = prevErr?.wrongSelections || [];
    const nextSelections = selected && !prevSelections.includes(selected)
      ? [...prevSelections, selected]
      : prevSelections;
    return {
      ...history,
      [questionId]: {
        firstWrongAt: prevErr?.firstWrongAt || now,
        lastWrongAt: now,
        wrongCount: (prevErr?.wrongCount || 0) + 1,
        lastWrongSelected: selected,
        wrongSelections: nextSelections,
        masteredAfterError: false,
      },
    };
  }
  if (prevErr) {
    return {
      ...history,
      [questionId]: {
        ...prevErr,
        masteredAfterError: true,
        masteredAt: now,
      },
    };
  }
  return history;
}

function todayKey(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function loadInitialData(): StudyStoreData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const prefersDark =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-color-scheme: dark)').matches;
      return { ...DEFAULT_DATA, darkMode: !!prefersDark };
    }
    const parsed = JSON.parse(raw);
    const parsedAnswers = parsed.answers && typeof parsed.answers === 'object' ? parsed.answers : {};
    return {
      answers: parsedAnswers,
      errorHistory: backfillErrorHistory(parsedAnswers, parsed.errorHistory),
      revisionReviewed:
        parsed.revisionReviewed && typeof parsed.revisionReviewed === 'object'
          ? parsed.revisionReviewed
          : {},
      revisionNotes:
        parsed.revisionNotes && typeof parsed.revisionNotes === 'object'
          ? parsed.revisionNotes
          : {},
      bookmarks: Array.isArray(parsed.bookmarks) ? parsed.bookmarks : [],
      notes: parsed.notes && typeof parsed.notes === 'object' ? parsed.notes : {},
      dailyLog: parsed.dailyLog && typeof parsed.dailyLog === 'object' ? parsed.dailyLog : {},
      darkMode: typeof parsed.darkMode === 'boolean' ? parsed.darkMode : false,
      fontSize: ['sm', 'md', 'lg'].includes(parsed.fontSize) ? parsed.fontSize : 'md',
    };
  } catch {
    return DEFAULT_DATA;
  }
}

export function useStudyStore() {
  const [data, setData] = useState<StudyStoreData>(loadInitialData);

  // Persist to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // Ignore storage quota errors
    }
  }, [data]);

  // Apply dark mode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (data.darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [data.darkMode]);

  const recordAnswer = useCallback((questionId: string, selected: string, isCorrect: boolean) => {
    setData((prev) => {
      const prevRec = prev.answers[questionId];
      const day = todayKey();
      const now = Date.now();
      return {
        ...prev,
        answers: {
          ...prev.answers,
          [questionId]: {
            selected,
            isCorrect,
            timestamp: now,
            attempts: (prevRec?.attempts || 0) + 1,
          },
        },
        errorHistory: updateErrorEntry(prev.errorHistory, questionId, selected, isCorrect, now),
        dailyLog: {
          ...prev.dailyLog,
          [day]: (prev.dailyLog[day] || 0) + 1,
        },
      };
    });
  }, []);

  const recordBatchAnswers = useCallback(
    (entries: Array<{ questionId: string; selected: string; isCorrect: boolean }>) => {
      if (!entries.length) return;
      setData((prev) => {
        const nextAnswers = { ...prev.answers };
        let nextErrorHistory = prev.errorHistory;
        const day = todayKey();
        const now = Date.now();
        for (const e of entries) {
          const prevRec = nextAnswers[e.questionId];
          nextAnswers[e.questionId] = {
            selected: e.selected,
            isCorrect: e.isCorrect,
            timestamp: now,
            attempts: (prevRec?.attempts || 0) + 1,
          };
          nextErrorHistory = updateErrorEntry(
            nextErrorHistory,
            e.questionId,
            e.selected,
            e.isCorrect,
            now
          );
        }
        return {
          ...prev,
          answers: nextAnswers,
          errorHistory: nextErrorHistory,
          dailyLog: {
            ...prev.dailyLog,
            [day]: (prev.dailyLog[day] || 0) + entries.length,
          },
        };
      });
    },
    []
  );

  const clearAnswer = useCallback((questionId: string) => {
    setData((prev) => {
      const next = { ...prev.answers };
      delete next[questionId];
      return { ...prev, answers: next };
    });
  }, []);

  const clearAnswers = useCallback((questionIds: string[]) => {
    if (!questionIds.length) return;
    setData((prev) => {
      let changed = false;
      const next = { ...prev.answers };
      for (const id of questionIds) {
        if (id in next) {
          delete next[id];
          changed = true;
        }
      }
      return changed ? { ...prev, answers: next } : prev;
    });
  }, []);

  const toggleBookmark = useCallback((questionId: string) => {
    setData((prev) => {
      const exists = prev.bookmarks.includes(questionId);
      return {
        ...prev,
        bookmarks: exists
          ? prev.bookmarks.filter((id) => id !== questionId)
          : [...prev.bookmarks, questionId],
      };
    });
  }, []);

  const saveNote = useCallback((questionId: string, text: string) => {
    setData((prev) => {
      const nextNotes = { ...prev.notes };
      if (!text.trim()) {
        delete nextNotes[questionId];
      } else {
        nextNotes[questionId] = text;
      }
      return { ...prev, notes: nextNotes };
    });
  }, []);

  const toggleRevisionReviewed = useCallback((questionId: string) => {
    setData((prev) => {
      const next = { ...prev.revisionReviewed };
      if (next[questionId]) {
        delete next[questionId];
      } else {
        next[questionId] = Date.now();
      }
      return { ...prev, revisionReviewed: next };
    });
  }, []);

  const markTopicReviewed = useCallback((questionIds: string[], markAsReviewed: boolean) => {
    setData((prev) => {
      const next = { ...prev.revisionReviewed };
      const now = Date.now();
      for (const id of questionIds) {
        if (markAsReviewed) {
          next[id] = now;
        } else {
          delete next[id];
        }
      }
      return { ...prev, revisionReviewed: next };
    });
  }, []);

  const saveRevisionNote = useCallback((key: string, text: string) => {
    setData((prev) => {
      const next = { ...prev.revisionNotes };
      if (!text.trim()) {
        delete next[key];
      } else {
        next[key] = text;
      }
      return { ...prev, revisionNotes: next };
    });
  }, []);

  const toggleDarkMode = useCallback(() => {
    setData((prev) => ({ ...prev, darkMode: !prev.darkMode }));
  }, []);

  const setFontSize = useCallback((fontSize: FontSize) => {
    setData((prev) => ({ ...prev, fontSize }));
  }, []);

  const resetProgress = useCallback(() => {
    setData((prev) => ({
      ...DEFAULT_DATA,
      darkMode: prev.darkMode,
      fontSize: prev.fontSize,
    }));
  }, []);

  const exportProgress = useCallback(() => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `prf-questoes-backup-${todayKey()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, [data]);

  const importProgress = useCallback((jsonText: string): boolean => {
    try {
      const parsed = JSON.parse(jsonText);
      if (!parsed || typeof parsed !== 'object') return false;
      setData((prev) => {
        const nextAnswers =
          parsed.answers && typeof parsed.answers === 'object' ? parsed.answers : prev.answers;
        return {
          ...prev,
          answers: nextAnswers,
          errorHistory: backfillErrorHistory(
            nextAnswers,
            parsed.errorHistory && typeof parsed.errorHistory === 'object'
              ? parsed.errorHistory
              : prev.errorHistory
          ),
          revisionReviewed:
            parsed.revisionReviewed && typeof parsed.revisionReviewed === 'object'
              ? parsed.revisionReviewed
              : prev.revisionReviewed,
          revisionNotes:
            parsed.revisionNotes && typeof parsed.revisionNotes === 'object'
              ? parsed.revisionNotes
              : prev.revisionNotes,
          bookmarks: Array.isArray(parsed.bookmarks) ? parsed.bookmarks : prev.bookmarks,
          notes: parsed.notes && typeof parsed.notes === 'object' ? parsed.notes : prev.notes,
          dailyLog:
            parsed.dailyLog && typeof parsed.dailyLog === 'object'
              ? parsed.dailyLog
              : prev.dailyLog,
        };
      });
      return true;
    } catch {
      return false;
    }
  }, []);

  const bookmarkSet = useMemo(() => new Set(data.bookmarks), [data.bookmarks]);

  const stats = useMemo(() => {
    const entries = Object.values(data.answers);
    const answered = entries.length;
    const correct = entries.filter((e) => e.isCorrect).length;
    const wrong = answered - correct;
    const accuracy = answered > 0 ? Math.round((correct / answered) * 100) : 0;
    const todayCount = data.dailyLog[todayKey()] || 0;

    // Calculate consecutive day streak
    let streak = 0;
    const d = new Date();
    for (let i = 0; i < 365; i++) {
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      const key = `${y}-${m}-${day}`;
      if ((data.dailyLog[key] || 0) > 0) {
        streak++;
      } else if (i > 0) {
        break;
      }
      d.setDate(d.getDate() - 1);
    }

    return { answered, correct, wrong, accuracy, todayCount, streak };
  }, [data.answers, data.dailyLog]);

  return {
    data,
    bookmarkSet,
    stats,
    recordAnswer,
    recordBatchAnswers,
    clearAnswer,
    clearAnswers,
    toggleBookmark,
    saveNote,
    toggleRevisionReviewed,
    markTopicReviewed,
    saveRevisionNote,
    toggleDarkMode,
    setFontSize,
    resetProgress,
    exportProgress,
    importProgress,
  };
}
