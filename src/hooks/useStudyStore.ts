import { useState, useEffect, useCallback, useMemo } from 'react';
import type { StudyStoreData, FontSize } from '../types';

const STORAGE_KEY = 'prf_2mil_questoes_v1';

const DEFAULT_DATA: StudyStoreData = {
  answers: {},
  bookmarks: [],
  notes: {},
  dailyLog: {},
  darkMode: false,
  fontSize: 'md',
};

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
    return {
      answers: parsed.answers && typeof parsed.answers === 'object' ? parsed.answers : {},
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
      return {
        ...prev,
        answers: {
          ...prev.answers,
          [questionId]: {
            selected,
            isCorrect,
            timestamp: Date.now(),
            attempts: (prevRec?.attempts || 0) + 1,
          },
        },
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
        const day = todayKey();
        for (const e of entries) {
          const prevRec = nextAnswers[e.questionId];
          nextAnswers[e.questionId] = {
            selected: e.selected,
            isCorrect: e.isCorrect,
            timestamp: Date.now(),
            attempts: (prevRec?.attempts || 0) + 1,
          };
        }
        return {
          ...prev,
          answers: nextAnswers,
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
      setData((prev) => ({
        ...prev,
        answers: parsed.answers && typeof parsed.answers === 'object' ? parsed.answers : prev.answers,
        bookmarks: Array.isArray(parsed.bookmarks) ? parsed.bookmarks : prev.bookmarks,
        notes: parsed.notes && typeof parsed.notes === 'object' ? parsed.notes : prev.notes,
        dailyLog: parsed.dailyLog && typeof parsed.dailyLog === 'object' ? parsed.dailyLog : prev.dailyLog,
      }));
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
    toggleBookmark,
    saveNote,
    toggleDarkMode,
    setFontSize,
    resetProgress,
    exportProgress,
    importProgress,
  };
}
