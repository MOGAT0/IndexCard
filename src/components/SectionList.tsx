import { useMemo, useState } from 'react';
import { EyeIcon, UserPlusIcon, PencilSimpleIcon, TrashIcon, XIcon, MagnifyingGlassIcon, UsersThreeIcon } from '@phosphor-icons/react';
import Modal from './Modal';
import Ico from './Ico';
import { useStore } from '../store/useStore';
import { formatName } from '../lib/shuffle';

interface Props {
  onAddTo: (section: string) => void;
  notify: (msg: string) => void;
}

const byName = (a: string, b: string) => a.localeCompare(b, undefined, { numeric: true });

export default function SectionList({ onAddTo, notify }: Props) {
  const sections = useStore((s) => s.sections);
  const students = useStore((s) => s.students);
  const nameFormat = useStore((s) => s.settings.nameFormat);
  const renameSection = useStore((s) => s.renameSection);
  const deleteSection = useStore((s) => s.deleteSection);
  const removeStudent = useStore((s) => s.removeStudent);

  const [viewing, setViewing] = useState<string | null>(null);
  const [renaming, setRenaming] = useState<{ from: string; to: string } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [filter, setFilter] = useState('');

  const names = Object.keys(sections).sort(byName);
  const viewList = useMemo(() => {
    if (!viewing || !sections[viewing]) return [];
    const q = filter.trim().toLowerCase();
    return sections[viewing].studentIds
      .map((id) => students[id])
      .filter((s) => s && (!q || s.name.toLowerCase().includes(q) || s.studentNo?.toLowerCase().includes(q)))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [viewing, sections, students, filter]);

  if (!names.length) {
    return (
      <div className="empty paper">
        <Ico as={UsersThreeIcon} weight="duotone" size={48} className="empty-icon" />
        <p>No class lists yet.</p>
        <p className="muted">Import an Excel sheet or type names in by hand to get started.</p>
      </div>
    );
  }

  return (
    <>
      <div className="section-grid">
        {names.map((n, i) => (
          <div key={n} className="section-card" style={{ ['--tilt' as string]: `${((i * 37) % 5) - 2}deg` }}>
            <div className="pin" />
            <h3 title={n}>{n}</h3>
            <p className="count">
              <Ico as={UsersThreeIcon} /> <b>{sections[n].studentIds.length}</b> students
            </p>
            <div className="section-actions">
              <button className="btn tiny ghost" onClick={() => setViewing(n)}>
                <Ico as={EyeIcon} /> View
              </button>
              <button className="btn tiny ghost" onClick={() => onAddTo(n)}>
                <Ico as={UserPlusIcon} /> Add
              </button>
              <button className="btn tiny ghost" onClick={() => setRenaming({ from: n, to: n })}>
                <Ico as={PencilSimpleIcon} /> Rename
              </button>
              <button className="btn tiny ghost danger" onClick={() => setConfirmDelete(n)}>
                <Ico as={TrashIcon} /> Delete
              </button>
            </div>
          </div>
        ))}
      </div>

      <Modal
        open={!!viewing}
        wide
        title={viewing ? `${viewing} · ${sections[viewing]?.studentIds.length ?? 0} students` : ''}
        onClose={() => {
          setViewing(null);
          setFilter('');
        }}
      >
        <label className="search-wrap">
          <Ico as={MagnifyingGlassIcon} />
          <input
            className="search"
            aria-label="Search students"
            placeholder="Search names or IDs…"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          />
        </label>
        <ol className="student-list">
          {viewList.map((s) => (
            <li key={s.id}>
              <span>
                {formatName(s.name, nameFormat)}
                {s.studentNo && <small className="muted"> · {s.studentNo}</small>}
              </span>
              <button
                className="icon-btn"
                title="Remove student"
                aria-label={`Remove ${s.name}`}
                onClick={() => removeStudent(s.id)}
              >
                <Ico as={XIcon} />
              </button>
            </li>
          ))}
        </ol>
      </Modal>

      <Modal
        open={!!renaming}
        title="Rename section"
        onClose={() => setRenaming(null)}
        footer={
          <>
            <button className="btn ghost" onClick={() => setRenaming(null)}>Cancel</button>
            <button
              className="btn"
              onClick={() => {
                if (!renaming) return;
                if (renameSection(renaming.from, renaming.to)) setRenaming(null);
                else notify('That name is empty or already used');
              }}
            >
              Rename
            </button>
          </>
        }
      >
        <label className="field">
          <span>New name</span>
          <input
            autoFocus
            value={renaming?.to ?? ''}
            onChange={(e) => renaming && setRenaming({ ...renaming, to: e.target.value })}
          />
        </label>
      </Modal>

      <Modal
        open={!!confirmDelete}
        title="Delete section?"
        onClose={() => setConfirmDelete(null)}
        footer={
          <>
            <button className="btn ghost" onClick={() => setConfirmDelete(null)}>Keep it</button>
            <button
              className="btn danger"
              onClick={() => {
                if (confirmDelete) {
                  deleteSection(confirmDelete);
                  notify(`Deleted ${confirmDelete}`);
                }
                setConfirmDelete(null);
              }}
            >
              Delete
            </button>
          </>
        }
      >
        <p>
          This removes <b>{confirmDelete}</b> and its {confirmDelete ? sections[confirmDelete]?.studentIds.length : 0}{' '}
          students from this browser.
        </p>
      </Modal>
    </>
  );
}
