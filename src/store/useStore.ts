import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { ParsedStudent } from '../lib/importExcel';
import { clean } from '../lib/importExcel';
import type { FontMeta } from '../lib/fonts';
import type { NameFormat } from '../lib/shuffle';

export interface Student {
  id: string;
  name: string;
  section: string;
  studentNo?: string;
  extra?: Record<string, string>;
}

export interface Section {
  name: string;
  studentIds: string[];
  createdAt: number;
}

export interface DeckState {
  drawnIds: string[];
  history: { at: number; ids: string[] }[];
}

export interface Colors {
  bg: string;
  card: string;
  accent: string;
  text: string;
}

export interface Settings {
  colors: Colors;
  uiFontId: string;
  cardFontId: string;
  noRepeat: boolean;
  drawsPerRound: number;
  speed: 'slow' | 'normal' | 'fast';
  autoAdvance: boolean;
  autoDelay: number; // seconds
  nameFormat: NameFormat;
}

export const PRESETS: { name: string; colors: Colors }[] = [
  { name: 'Cream & Cocoa', colors: { bg: '#f6efe3', card: '#fffdf7', accent: '#b5694a', text: '#4a3428' } },
  { name: 'Sage Garden', colors: { bg: '#e7eee2', card: '#fbfdf8', accent: '#5f8a66', text: '#33402f' } },
  { name: 'Dusty Rose', colors: { bg: '#f5e6e4', card: '#fffaf9', accent: '#b85f6e', text: '#4d3236' } },
  { name: 'Night Lamp', colors: { bg: '#2b2420', card: '#3a312b', accent: '#e0a458', text: '#f3e6d3' } },
];

export const DEFAULT_SETTINGS: Settings = {
  colors: PRESETS[0].colors,
  uiFontId: 'builtin:nunito',
  cardFontId: 'builtin:patrick',
  noRepeat: true,
  drawsPerRound: 5,
  speed: 'normal',
  autoAdvance: false,
  autoDelay: 3,
  nameFormat: 'asis',
};

export interface ImportSummary {
  sections: { name: string; total: number; added: number }[];
  added: number;
  updated: number;
}

interface State {
  students: Record<string, Student>;
  sections: Record<string, Section>;
  decks: Record<string, DeckState>;
  settings: Settings;
  fonts: FontMeta[];

  importStudents: (list: ParsedStudent[]) => ImportSummary;
  addManual: (section: string, names: string[]) => number;
  removeStudent: (id: string) => void;
  renameSection: (oldName: string, newName: string) => boolean;
  deleteSection: (name: string) => void;
  markDrawn: (deckKey: string, id: string) => void;
  addRound: (deckKey: string, ids: string[]) => void;
  resetDeck: (deckKey: string) => void;
  clearHistory: (deckKey: string) => void;
  updateSettings: (patch: Partial<Settings>) => void;
  addFont: (f: FontMeta) => void;
  removeFont: (id: string) => void;
  clearAll: () => void;
}

export const deckKeyOf = (sections: string[]) => [...sections].sort().join(' + ');
const normName = (n: string) => clean(n).toUpperCase();
const studentKey = (section: string, name: string, studentNo?: string) =>
  studentNo ? `id:${studentNo.toUpperCase()}` : `n:${section.toUpperCase()}|${normName(name)}`;

/** Remove every deck whose key includes the given section (its pool changed). */
function dropDecksFor(decks: Record<string, DeckState>, section: string) {
  const out: Record<string, DeckState> = {};
  for (const [k, v] of Object.entries(decks)) if (!k.split(' + ').includes(section)) out[k] = v;
  return out;
}

export const useStore = create<State>()(
  persist(
    (set, get) => ({
      students: {},
      sections: {},
      decks: {},
      settings: DEFAULT_SETTINGS,
      fonts: [],

      importStudents: (list) => {
        const students = { ...get().students };
        const sections: Record<string, Section> = Object.fromEntries(
          Object.entries(get().sections).map(([k, s]) => [k, { ...s, studentIds: [...s.studentIds] }]),
        );
        const touched = new Map<string, { total: Set<string>; added: number }>();
        let added = 0;
        let updated = 0;

        for (const p of list) {
          const id = studentKey(p.section, p.name, p.studentNo);
          const prev = students[id];
          if (prev && prev.section !== p.section) {
            const old = sections[prev.section];
            if (old) old.studentIds = old.studentIds.filter((x) => x !== id);
          }
          if (!sections[p.section]) sections[p.section] = { name: p.section, studentIds: [], createdAt: Date.now() };
          const sec = sections[p.section];
          if (!sec.studentIds.includes(id)) sec.studentIds.push(id);

          const t = touched.get(p.section) ?? { total: new Set(), added: 0 };
          if (!prev && !t.total.has(id)) {
            t.added++;
            added++;
          } else if (prev && !t.total.has(id)) updated++;
          t.total.add(id);
          touched.set(p.section, t);

          students[id] = { id, name: p.name, section: p.section, studentNo: p.studentNo, extra: p.extra };
        }
        for (const k of Object.keys(sections)) if (!sections[k].studentIds.length) delete sections[k];

        set({ students, sections });
        return {
          sections: [...touched.entries()]
            .map(([name, t]) => ({ name, total: sections[name]?.studentIds.length ?? t.total.size, added: t.added }))
            .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true })),
          added,
          updated,
        };
      },

      addManual: (section, names) => {
        section = clean(section);
        const list = names.map(clean).filter(Boolean);
        if (!section || !list.length) return 0;
        const before = get().sections[section]?.studentIds.length ?? 0;
        get().importStudents(list.map((name) => ({ name, section, extra: {} })));
        return (get().sections[section]?.studentIds.length ?? 0) - before;
      },

      removeStudent: (id) => {
        const s = get().students[id];
        if (!s) return;
        const students = { ...get().students };
        delete students[id];
        const sections = { ...get().sections };
        const sec = sections[s.section];
        if (sec) {
          const ids = sec.studentIds.filter((x) => x !== id);
          if (ids.length) sections[s.section] = { ...sec, studentIds: ids };
          else delete sections[s.section];
        }
        const decks = Object.fromEntries(
          Object.entries(get().decks).map(([k, d]) => [k, { ...d, drawnIds: d.drawnIds.filter((x) => x !== id) }]),
        );
        set({ students, sections, decks });
      },

      renameSection: (oldName, newName) => {
        newName = clean(newName);
        const { sections, students, decks } = get();
        if (!newName || newName === oldName || sections[newName] || !sections[oldName]) return false;
        const sec = sections[oldName];
        const nextStudents = { ...students };
        for (const id of sec.studentIds) nextStudents[id] = { ...nextStudents[id], section: newName };
        const nextSections = { ...sections, [newName]: { ...sec, name: newName } };
        delete nextSections[oldName];
        // Carry deck progress over to the renamed key.
        const nextDecks: Record<string, DeckState> = {};
        for (const [k, d] of Object.entries(decks)) {
          nextDecks[deckKeyOf(k.split(' + ').map((n) => (n === oldName ? newName : n)))] = d;
        }
        set({ students: nextStudents, sections: nextSections, decks: nextDecks });
        return true;
      },

      deleteSection: (name) => {
        const sec = get().sections[name];
        if (!sec) return;
        const students = { ...get().students };
        for (const id of sec.studentIds) delete students[id];
        const sections = { ...get().sections };
        delete sections[name];
        set({ students, sections, decks: dropDecksFor(get().decks, name) });
      },

      markDrawn: (deckKey, id) =>
        set((s) => {
          const d = s.decks[deckKey] ?? { drawnIds: [], history: [] };
          if (d.drawnIds.includes(id)) return s;
          return { decks: { ...s.decks, [deckKey]: { ...d, drawnIds: [...d.drawnIds, id] } } };
        }),

      addRound: (deckKey, ids) =>
        set((s) => {
          const d = s.decks[deckKey] ?? { drawnIds: [], history: [] };
          const history = [{ at: Date.now(), ids }, ...d.history].slice(0, 50);
          return { decks: { ...s.decks, [deckKey]: { ...d, history } } };
        }),

      resetDeck: (deckKey) =>
        set((s) => {
          const d = s.decks[deckKey];
          if (!d) return s;
          return { decks: { ...s.decks, [deckKey]: { ...d, drawnIds: [] } } };
        }),

      clearHistory: (deckKey) =>
        set((s) => {
          const d = s.decks[deckKey];
          if (!d) return s;
          return { decks: { ...s.decks, [deckKey]: { ...d, history: [] } } };
        }),

      updateSettings: (patch) => set((s) => ({ settings: { ...s.settings, ...patch } })),

      addFont: (f) => set((s) => ({ fonts: [...s.fonts, f] })),

      removeFont: (id) =>
        set((s) => ({
          fonts: s.fonts.filter((f) => f.id !== id),
          settings: {
            ...s.settings,
            uiFontId: s.settings.uiFontId === id ? DEFAULT_SETTINGS.uiFontId : s.settings.uiFontId,
            cardFontId: s.settings.cardFontId === id ? DEFAULT_SETTINGS.cardFontId : s.settings.cardFontId,
          },
        })),

      clearAll: () => set({ students: {}, sections: {}, decks: {} }),
    }),
    {
      name: 'index-card-shuffler',
      version: 1,
      partialize: (s) => ({
        students: s.students,
        sections: s.sections,
        decks: s.decks,
        settings: s.settings,
        fonts: s.fonts,
      }),
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<State>;
        return { ...current, ...p, settings: { ...DEFAULT_SETTINGS, ...(p.settings ?? {}) } };
      },
    },
  ),
);
