import { useEffect, useState } from 'react';
import Modal from './Modal';
import { useStore } from '../store/useStore';

interface Props {
  open: boolean;
  onClose: () => void;
  initialSection?: string;
  notify: (msg: string) => void;
}

export default function ManualInput({ open, onClose, initialSection, notify }: Props) {
  const sections = useStore((s) => s.sections);
  const addManual = useStore((s) => s.addManual);
  const [section, setSection] = useState('');
  const [names, setNames] = useState('');

  useEffect(() => {
    if (open) {
      setSection(initialSection ?? '');
      setNames('');
    }
  }, [open, initialSection]);

  const lines = names
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  function save() {
    const n = addManual(section, lines);
    notify(n ? `Added ${n} student${n === 1 ? '' : 's'} to ${section.trim()}` : 'Those students are already in this section');
    onClose();
  }

  return (
    <Modal
      open={open}
      title="Add students by hand"
      onClose={onClose}
      footer={
        <>
          <button className="btn ghost" onClick={onClose}>Cancel</button>
          <button className="btn" disabled={!section.trim() || !lines.length} onClick={save}>
            Save {lines.length ? `${lines.length} name${lines.length === 1 ? '' : 's'}` : ''}
          </button>
        </>
      }
    >
      <label className="field">
        <span>Section</span>
        <input
          list="section-options"
          value={section}
          placeholder="e.g. BSIT 3-1 or Grade 7 – Rizal"
          onChange={(e) => setSection(e.target.value)}
          autoFocus
        />
        <datalist id="section-options">
          {Object.keys(sections).map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
        <small className="muted">Type a new section, or pick an existing one to add to it.</small>
      </label>
      <label className="field">
        <span>Student names (one per line)</span>
        <textarea
          rows={10}
          value={names}
          placeholder={'DELA CRUZ, JUAN\nSANTOS, MARIA\n…'}
          onChange={(e) => setNames(e.target.value)}
        />
      </label>
    </Modal>
  );
}
