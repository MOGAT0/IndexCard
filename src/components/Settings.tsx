import { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { XIcon, UploadSimpleIcon, TrashIcon, PaletteIcon, TextAaIcon, CardsIcon, DatabaseIcon } from '@phosphor-icons/react';
import Ico from './Ico';
import { useStore, PRESETS, type Colors } from '../store/useStore';
import { BUILTIN_FONTS, deleteStoredFont, fontStack, saveUploadedFont } from '../lib/fonts';
import type { NameFormat } from '../lib/shuffle';

interface Props {
  open: boolean;
  onClose: () => void;
  notify: (msg: string) => void;
}

const COLOR_LABELS: { key: keyof Colors; label: string }[] = [
  { key: 'bg', label: 'Background' },
  { key: 'card', label: 'Cards & panels' },
  { key: 'accent', label: 'Accent (buttons)' },
  { key: 'text', label: 'Text' },
];

export default function Settings({ open, onClose, notify }: Props) {
  const settings = useStore((s) => s.settings);
  const fonts = useStore((s) => s.fonts);
  const update = useStore((s) => s.updateSettings);
  const addFont = useStore((s) => s.addFont);
  const removeFont = useStore((s) => s.removeFont);
  const clearAll = useStore((s) => s.clearAll);
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);

  const allFonts = [...BUILTIN_FONTS, ...fonts];
  const setColor = (key: keyof Colors, v: string) => update({ colors: { ...settings.colors, [key]: v } });

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    setUploading(true);
    let ok = 0;
    for (const f of Array.from(files)) {
      try {
        addFont(await saveUploadedFont(f));
        ok++;
      } catch {
        notify(`"${f.name}" isn't a font file I can read`);
      }
    }
    if (ok) notify(`Saved ${ok} font${ok === 1 ? '' : 's'}`);
    setUploading(false);
    if (fileRef.current) fileRef.current.value = '';
  }

  async function remove(id: string) {
    await deleteStoredFont(id);
    removeFont(id);
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="overlay right" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
          <motion.aside
            className="drawer paper"
            role="dialog"
            aria-modal="true"
            aria-label="Settings"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 260, damping: 30 }}
          >
            <header className="modal-head">
              <h2>Settings</h2>
              <button className="icon-btn" onClick={onClose} aria-label="Close">
                <Ico as={XIcon} />
              </button>
            </header>

            <section className="set-group">
              <h3>
                <Ico as={PaletteIcon} /> Theme
              </h3>
              <div className="presets">
                {PRESETS.map((p) => (
                  <button
                    key={p.name}
                    className="preset"
                    onClick={() => update({ colors: p.colors })}
                    aria-pressed={JSON.stringify(p.colors) === JSON.stringify(settings.colors)}
                  >
                    <span className="swatches" aria-hidden="true">
                      {Object.values(p.colors).map((c, i) => (
                        <i key={i} style={{ background: c }} />
                      ))}
                    </span>
                    <span>{p.name}</span>
                  </button>
                ))}
              </div>
              <div className="color-grid">
                {COLOR_LABELS.map(({ key, label }) => (
                  <label key={key} className="color-field">
                    <input type="color" value={settings.colors[key]} onChange={(e) => setColor(key, e.target.value)} />
                    <span>{label}</span>
                  </label>
                ))}
              </div>
            </section>

            <section className="set-group">
              <h3>
                <Ico as={TextAaIcon} /> Fonts
              </h3>
              <label className="field">
                <span>App font</span>
                <select value={settings.uiFontId} onChange={(e) => update({ uiFontId: e.target.value })}>
                  {allFonts.map((f) => (
                    <option key={f.id} value={f.id} style={{ fontFamily: fontStack(f.family) }}>
                      {f.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>Name card font</span>
                <select value={settings.cardFontId} onChange={(e) => update({ cardFontId: e.target.value })}>
                  {allFonts.map((f) => (
                    <option key={f.id} value={f.id} style={{ fontFamily: fontStack(f.family) }}>
                      {f.name}
                    </option>
                  ))}
                </select>
              </label>

              <div className="font-list">
                {fonts.map((f) => (
                  <div key={f.id} className="font-row">
                    <span style={{ fontFamily: fontStack(f.family) }}>{f.name} — Aa Bb Cc</span>
                    <button className="icon-btn" title="Delete font" aria-label={`Delete font ${f.name}`} onClick={() => remove(f.id)}>
                      <Ico as={TrashIcon} />
                    </button>
                  </div>
                ))}
              </div>
              <button className="btn ghost full" disabled={uploading} onClick={() => fileRef.current?.click()}>
                <Ico as={UploadSimpleIcon} />
                {uploading ? 'Saving…' : 'Upload font (.ttf .otf .woff .woff2)'}
              </button>
              <input ref={fileRef} type="file" multiple accept=".ttf,.otf,.woff,.woff2" hidden onChange={(e) => upload(e.target.files)} />
              <small className="muted">Uploaded fonts are kept in this browser and can be picked for the app or the cards.</small>
            </section>

            <section className="set-group">
              <h3>
                <Ico as={CardsIcon} /> Drawing
              </h3>
              <label className="toggle">
                <input type="checkbox" checked={settings.noRepeat} onChange={(e) => update({ noRepeat: e.target.checked })} />
                <span>
                  <b>No repeats</b>
                  <small className="muted">
                    Called students are set aside until you reset the deck. Turn this off to draw from the full deck every time.
                  </small>
                </span>
              </label>
              <label className="field inline">
                <span>Default draws per round</span>
                <input
                  type="number"
                  min={1}
                  max={200}
                  value={settings.drawsPerRound}
                  onChange={(e) => update({ drawsPerRound: Math.max(1, Math.min(200, Number(e.target.value) || 1)) })}
                />
              </label>
              <label className="field inline">
                <span>Shuffle speed</span>
                <select value={settings.speed} onChange={(e) => update({ speed: e.target.value as 'slow' | 'normal' | 'fast' })}>
                  <option value="slow">Slow & dramatic</option>
                  <option value="normal">Normal</option>
                  <option value="fast">Quick</option>
                </select>
              </label>
              <label className="toggle">
                <input type="checkbox" checked={settings.autoAdvance} onChange={(e) => update({ autoAdvance: e.target.checked })} />
                <span>
                  <b>Auto-continue</b>
                  <small className="muted">Shuffle and show the next card by itself after a pause.</small>
                </span>
              </label>
              {settings.autoAdvance && (
                <label className="field inline">
                  <span>Pause between cards (seconds)</span>
                  <input
                    type="number"
                    min={1}
                    max={60}
                    value={settings.autoDelay}
                    onChange={(e) => update({ autoDelay: Math.max(1, Math.min(60, Number(e.target.value) || 1)) })}
                  />
                </label>
              )}
              <label className="field inline">
                <span>Show names as</span>
                <select value={settings.nameFormat} onChange={(e) => update({ nameFormat: e.target.value as NameFormat })}>
                  <option value="asis">As written (DELA CRUZ, JUAN)</option>
                  <option value="title">Title case (Dela Cruz, Juan)</option>
                  <option value="firstlast">First name first (Juan Dela Cruz)</option>
                </select>
              </label>
            </section>

            <section className="set-group">
              <h3>
                <Ico as={DatabaseIcon} /> Data
              </h3>
              <p className="muted small">Everything saves automatically in this browser.</p>
              {!confirmClear ? (
                <button className="btn ghost danger full" onClick={() => setConfirmClear(true)}>Clear all class lists…</button>
              ) : (
                <div className="confirm-row">
                  <span>Remove all sections and students?</span>
                  <button className="btn ghost" onClick={() => setConfirmClear(false)}>No</button>
                  <button
                    className="btn danger"
                    onClick={() => {
                      clearAll();
                      setConfirmClear(false);
                      notify('All class lists cleared');
                    }}
                  >
                    Yes, clear
                  </button>
                </div>
              )}
            </section>
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
