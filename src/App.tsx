import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { GearSixIcon, IconContext } from '@phosphor-icons/react';
import Ico from './components/Ico';
import Landing from './pages/Landing';
import Shuffle from './pages/Shuffle';
import Settings from './components/Settings';
import { useStore } from './store/useStore';
import { BUILTIN_FONTS, fontStack, loadStoredFonts } from './lib/fonts';

type View = { name: 'landing' } | { name: 'shuffle'; sections: string[] };

export default function App() {
  const settings = useStore((s) => s.settings);
  const fonts = useStore((s) => s.fonts);
  const removeFont = useStore((s) => s.removeFont);
  const [view, setView] = useState<View>({ name: 'landing' });
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [fontsReady, setFontsReady] = useState(0);
  const toastTimer = useRef<number | undefined>(undefined);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  // Re-register uploaded fonts from IndexedDB once on startup.
  useEffect(() => {
    const initial = useStore.getState().fonts;
    loadStoredFonts(initial).then((failed) => {
      failed.forEach(removeFont);
      setFontsReady((n) => n + 1);
    });
  }, [removeFont]);

  // Apply theme colors and fonts as CSS variables.
  useEffect(() => {
    const all = [...BUILTIN_FONTS, ...fonts];
    const ui = all.find((f) => f.id === settings.uiFontId) ?? BUILTIN_FONTS[0];
    const card = all.find((f) => f.id === settings.cardFontId) ?? BUILTIN_FONTS[1];
    const root = document.documentElement.style;
    const c = settings.colors;
    root.setProperty('--bg', c.bg);
    root.setProperty('--card', c.card);
    root.setProperty('--accent', c.accent);
    root.setProperty('--text', c.text);
    root.setProperty('--ui-font', fontStack(ui.family));
    root.setProperty('--card-font', fontStack(card.family));
  }, [settings, fonts, fontsReady]);

  // Leave the shuffle page if its sections were deleted.
  const sections = useStore((s) => s.sections);
  useEffect(() => {
    if (view.name === 'shuffle' && !view.sections.some((n) => sections[n])) setView({ name: 'landing' });
  }, [view, sections]);

  return (
    <MotionConfig reducedMotion="user">
      <IconContext.Provider value={{ size: 18, weight: 'bold' }}>
        <div className="app">
          <button className="settings-btn icon-btn" onClick={() => setSettingsOpen(true)} aria-label="Settings" title="Settings">
            <Ico as={GearSixIcon} size={24} />
          </button>

          <AnimatePresence mode="wait">
            <motion.div
              key={view.name}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.25 }}
            >
              {view.name === 'landing' ? (
                <Landing onStart={(s) => setView({ name: 'shuffle', sections: s })} notify={notify} />
              ) : (
                <Shuffle sections={view.sections} onBack={() => setView({ name: 'landing' })} />
              )}
            </motion.div>
          </AnimatePresence>

          <Settings open={settingsOpen} onClose={() => setSettingsOpen(false)} notify={notify} />

          <AnimatePresence>
            {toast && (
              <motion.div role="status" className="toast" initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 40, opacity: 0 }}>
                {toast}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </IconContext.Provider>
    </MotionConfig>
  );
}
