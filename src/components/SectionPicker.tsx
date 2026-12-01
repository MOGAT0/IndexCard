import { useEffect, useState } from 'react';
import { ArrowRightIcon } from '@phosphor-icons/react';
import Modal from './Modal';
import Ico from './Ico';
import { useStore, deckKeyOf } from '../store/useStore';

interface Props {
  open: boolean;
  onClose: () => void;
  onStart: (sections: string[]) => void;
}

export default function SectionPicker({ open, onClose, onStart }: Props) {
  const sections = useStore((s) => s.sections);
  const decks = useStore((s) => s.decks);
  const names = Object.keys(sections).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  const [picked, setPicked] = useState<string[]>([]);

  useEffect(() => {
    if (open) setPicked(names.length === 1 ? names : []);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const toggle = (n: string) => setPicked((p) => (p.includes(n) ? p.filter((x) => x !== n) : [...p, n]));
  const allOn = names.length > 0 && picked.length === names.length;
  const total = new Set(picked.flatMap((n) => sections[n]?.studentIds ?? [])).size;

  return (
    <Modal
      open={open}
      title="Which class are we calling on?"
      onClose={onClose}
      footer={
        <>
          <button className="btn ghost" onClick={onClose}>Cancel</button>
          <button className="btn" disabled={!picked.length} onClick={() => onStart(picked)}>
            Shuffle {total ? `${total} cards` : ''} <Ico as={ArrowRightIcon} />
          </button>
        </>
      }
    >
      {!names.length ? (
        <p className="muted">No sections yet. Import a sheet or add students first.</p>
      ) : (
        <>
          <label className="pick-row all">
            <input type="checkbox" checked={allOn} onChange={() => setPicked(allOn ? [] : names)} />
            <span>All sections (combined)</span>
          </label>
          <div className="pick-list">
            {names.map((n) => {
              const drawn = decks[deckKeyOf([n])]?.drawnIds.length ?? 0;
              return (
                <label key={n} className={`pick-row ${picked.includes(n) ? 'on' : ''}`}>
                  <input type="checkbox" checked={picked.includes(n)} onChange={() => toggle(n)} />
                  <span className="pick-name">{n}</span>
                  <span className="muted">
                    {sections[n].studentIds.length} students{drawn ? ` · ${drawn} called` : ''}
                  </span>
                </label>
              );
            })}
          </div>
          <p className="muted small">Pick more than one section to shuffle them together as one deck.</p>
        </>
      )}
    </Modal>
  );
}
