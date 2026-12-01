import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeftIcon,
  ArrowCounterClockwiseIcon,
  ConfettiIcon,
  MinusIcon,
  PlusIcon,
  ShuffleIcon,
  StopCircleIcon,
  CardsIcon,
  RepeatIcon,
} from '@phosphor-icons/react';
import IndexCard from '../components/IndexCard';
import Ico from '../components/Ico';
import { useStore, deckKeyOf } from '../store/useStore';
import { formatName, shuffle } from '../lib/shuffle';

interface Props {
  sections: string[];
  onBack: () => void;
}

type Phase = 'idle' | 'shuffling' | 'revealed' | 'done' | 'empty';

const SPEED_MS = { slow: 1800, normal: 1100, fast: 550 } as const;

function nameSizeClass(name: string) {
  if (name.length > 34) return 'xs';
  if (name.length > 24) return 'sm';
  return '';
}

function Deck({ shuffling, ms }: { shuffling: boolean; ms: number }) {
  return (
    <div className="deck" aria-hidden>
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <motion.div
          key={i}
          className="deck-card"
          animate={
            shuffling
              ? {
                  x: [0, (i % 2 ? 1 : -1) * (70 + i * 10), 0],
                  y: [-i * 2, -i * 2 - 14, -i * 2],
                  rotate: [i * 1.2 - 3, i % 2 ? 10 : -10, i * 1.2 - 3],
                }
              : { x: 0, y: -i * 2, rotate: i * 1.2 - 3 }
          }
          transition={
            shuffling
              ? { duration: Math.max(0.25, ms / 2000), repeat: Infinity, ease: 'easeInOut', delay: i * 0.04 }
              : { duration: 0.3 }
          }
          style={{ zIndex: i }}
        >
          <IndexCard back />
        </motion.div>
      ))}
    </div>
  );
}

export default function Shuffle({ sections: picked, onBack }: Props) {
  const deckKey = deckKeyOf(picked);
  const sections = useStore((s) => s.sections);
  const students = useStore((s) => s.students);
  const settings = useStore((s) => s.settings);
  const deck = useStore((s) => s.decks[deckKey]);
  const resetDeck = useStore((s) => s.resetDeck);
  const clearHistory = useStore((s) => s.clearHistory);

  const pool = useMemo(
    () => [...new Set(picked.flatMap((n) => sections[n]?.studentIds ?? []))].filter((id) => students[id]),
    [picked, sections, students],
  );
  const drawnInPool = useMemo(() => {
    const p = new Set(pool);
    return (deck?.drawnIds ?? []).filter((id) => p.has(id)).length;
  }, [deck, pool]);
  const remaining = pool.length - drawnInPool;

  const [count, setCount] = useState(settings.drawsPerRound);
  const [phase, setPhase] = useState<Phase>('idle');
  const [round, setRound] = useState<string[]>([]);
  const [target, setTarget] = useState(0);
  const roundRef = useRef<string[]>([]);
  const targetRef = useRef(0);
  const timer = useRef<number | undefined>(undefined);
  const ms = SPEED_MS[settings.speed];
  const multi = picked.length > 1;

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const endRound = useCallback(() => {
    if (roundRef.current.length) useStore.getState().addRound(deckKey, roundRef.current);
  }, [deckKey]);

  const drawOne = useCallback(() => {
    window.clearTimeout(timer.current);
    const st = useStore.getState();
    const noRepeat = st.settings.noRepeat;
    const drawn = new Set(st.decks[deckKey]?.drawnIds ?? []);
    const inRound = new Set(roundRef.current);
    let avail = pool.filter((id) => !inRound.has(id) && (!noRepeat || !drawn.has(id)));
    // Full-deck mode: allow repeats if this round has already used everyone.
    if (!noRepeat && !avail.length) avail = pool;
    if (!avail.length) {
      endRound();
      setPhase('empty');
      return;
    }
    setPhase('shuffling');
    timer.current = window.setTimeout(() => {
      const pick = shuffle(avail)[0];
      roundRef.current = [...roundRef.current, pick];
      setRound(roundRef.current);
      if (noRepeat) useStore.getState().markDrawn(deckKey, pick);
      if (roundRef.current.length >= targetRef.current) {
        endRound();
        setPhase('done');
      } else setPhase('revealed');
    }, SPEED_MS[st.settings.speed]);
  }, [deckKey, pool, endRound]);

  const startRound = useCallback(() => {
    const n = Math.max(1, Math.min(500, Math.floor(count) || 1));
    roundRef.current = [];
    targetRef.current = n;
    setRound([]);
    setTarget(n);
    drawOne();
  }, [count, drawOne]);

  const stopRound = () => {
    window.clearTimeout(timer.current);
    endRound();
    setPhase('done');
  };

  // Auto-continue: shuffle and draw the next card after a pause.
  useEffect(() => {
    if (phase !== 'revealed' || !settings.autoAdvance) return;
    timer.current = window.setTimeout(drawOne, settings.autoDelay * 1000);
    return () => window.clearTimeout(timer.current);
  }, [phase, round.length, settings.autoAdvance, settings.autoDelay, drawOne]);

  const primary = useCallback(() => {
    if (phase === 'idle' || phase === 'done') startRound();
    else if (phase === 'revealed') drawOne();
  }, [phase, startRound, drawOne]);

  // Space / Enter = main action (when not typing in a field or focused on a button).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON'].includes(t.tagName)) return;
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        primary();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [primary]);

  const current = round[round.length - 1];
  const currentStudent = current ? students[current] : undefined;
  const fmt = (id: string) => formatName(students[id]?.name ?? '(removed)', settings.nameFormat);

  const primaryLabel =
    phase === 'idle'
      ? `Draw ${count} card${count === 1 ? '' : 's'}`
      : phase === 'shuffling'
        ? 'Shuffling…'
        : phase === 'revealed'
          ? `Shuffle & draw next (${round.length + 1}/${target})`
          : phase === 'done'
            ? 'Draw another round'
            : 'Deck is empty';

  return (
    <div className="shuffle-page">
      <header className="topbar">
        <button className="btn ghost" onClick={onBack}>
          <Ico as={ArrowLeftIcon} /> Back
        </button>
        <div className="topbar-title">
          <h1>{multi ? `${picked.length} sections` : picked[0]}</h1>
          {multi && <p className="muted small">{picked.join(' · ')}</p>}
        </div>
        <div className="deck-meta">
          {settings.noRepeat ? (
            <span className="pill" aria-live="polite">
              <Ico as={CardsIcon} /> <b>{remaining}</b> of {pool.length} left
            </span>
          ) : (
            <span className="pill">
              <Ico as={RepeatIcon} /> {pool.length} cards · repeats on
            </span>
          )}
          {settings.noRepeat && drawnInPool > 0 && (
            <button className="btn tiny ghost" disabled={phase === 'shuffling'} onClick={() => resetDeck(deckKey)}>
              <Ico as={ArrowCounterClockwiseIcon} /> Reset deck
            </button>
          )}
        </div>
      </header>

      <div className="shuffle-layout">
        <main className="stage-wrap">
          <div className="stage">
            <AnimatePresence mode="wait">
              {phase === 'idle' || phase === 'shuffling' ? (
                <motion.div key="deck" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, scale: 0.95 }}>
                  <Deck shuffling={phase === 'shuffling'} ms={ms} />
                </motion.div>
              ) : phase === 'empty' ? (
                <motion.div key="empty" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="stage-card">
                  <IndexCard sub="Reset the deck to start again">
                    <span className="stack-center">
                      <Ico as={ConfettiIcon} weight="duotone" size={56} />
                      Everyone's been called!
                    </span>
                  </IndexCard>
                </motion.div>
              ) : (
                <motion.div
                  key={`card-${round.length}`}
                  className="stage-card"
                  initial={{ rotateY: 90, scale: 0.85, opacity: 0 }}
                  animate={{ rotateY: 0, scale: 1, opacity: 1 }}
                  exit={{ x: 260, rotate: 12, opacity: 0, transition: { duration: 0.35 } }}
                  transition={{ type: 'spring', stiffness: 180, damping: 18 }}
                >
                  <IndexCard
                    tilt={((round.length * 7) % 5) - 2}
                    sub={
                      <>
                        {multi && currentStudent && <span className="tag">{currentStudent.section}</span>}
                        <span>
                          Card {round.length} of {target}
                        </span>
                      </>
                    }
                  >
                    <span className={nameSizeClass(fmt(current))}>{fmt(current)}</span>
                  </IndexCard>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {target > 0 && phase !== 'idle' && (
            <div className="progress-dots" aria-label={`${round.length} of ${target} drawn`}>
              {Array.from({ length: Math.min(target, 40) }, (_, i) => (
                <i key={i} className={i < round.length ? 'on' : ''} />
              ))}
            </div>
          )}

          <div className="controls">
            {(phase === 'idle' || phase === 'done' || phase === 'empty') && (
              <label className="draw-count">
                <span>Draws</span>
                <button className="icon-btn" onClick={() => setCount((c) => Math.max(1, c - 1))} aria-label="Fewer draws">
                  <Ico as={MinusIcon} />
                </button>
                <input
                  type="number"
                  min={1}
                  max={500}
                  value={count}
                  onChange={(e) => setCount(Math.max(1, Number(e.target.value) || 1))}
                />
                <button className="icon-btn" onClick={() => setCount((c) => c + 1)} aria-label="More draws">
                  <Ico as={PlusIcon} />
                </button>
              </label>
            )}
            {phase === 'empty' ? (
              <button
                className="btn big"
                onClick={() => {
                  resetDeck(deckKey);
                  setPhase('idle');
                }}
              >
                <Ico as={ArrowCounterClockwiseIcon} size={20} /> Reset deck
              </button>
            ) : (
              <button className="btn big" disabled={phase === 'shuffling' || !pool.length} onClick={primary}>
                <Ico
                  as={phase === 'idle' || phase === 'done' ? CardsIcon : ShuffleIcon}
                  size={20}
                  className={phase === 'shuffling' ? 'wiggle' : undefined}
                />
                {primaryLabel}
              </button>
            )}
            {phase === 'revealed' && (
              <button className="btn ghost" onClick={stopRound}>
                <Ico as={StopCircleIcon} /> End round
              </button>
            )}
          </div>
          <p className="muted small hint">
            Tip: press <kbd>Space</kbd> to draw.
            {settings.autoAdvance && ` Auto-continue is on (${settings.autoDelay}s).`}
          </p>
        </main>

        <aside className="tray paper">
          <h3>This round</h3>
          {round.length ? (
            <ol className="tray-list">
              <AnimatePresence initial={false}>
                {round.map((id, i) => (
                  <motion.li key={id + i} initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }}>
                    <span className="num">{i + 1}</span>
                    <span className="tray-name">{fmt(id)}</span>
                    {multi && <small className="muted">{students[id]?.section}</small>}
                  </motion.li>
                ))}
              </AnimatePresence>
            </ol>
          ) : (
            <p className="muted small">Drawn names will collect here.</p>
          )}

          {!!deck?.history.length && (
            <>
              <div className="tray-head">
                <h3>Earlier rounds</h3>
                <button className="btn tiny ghost" onClick={() => clearHistory(deckKey)}>Clear</button>
              </div>
              <div className="history">
                {deck.history.map((h) => (
                  <details key={h.at}>
                    <summary>
                      {new Date(h.at).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}{' '}
                      · {h.ids.length} drawn
                    </summary>
                    <ol>
                      {h.ids.map((id, i) => (
                        <li key={id + i}>{fmt(id)}</li>
                      ))}
                    </ol>
                  </details>
                ))}
              </div>
            </>
          )}
        </aside>
      </div>
    </div>
  );
}
