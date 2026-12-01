import { useRef, useState } from 'react';
import { FileXlsIcon, SpinnerGapIcon, WarningIcon, CaretRightIcon } from '@phosphor-icons/react';
import Modal from './Modal';
import Ico from './Ico';
import { parseFiles, type SheetReport } from '../lib/importExcel';
import { useStore, type ImportSummary } from '../store/useStore';

interface Props {
  open: boolean;
  onClose: () => void;
}

export default function ImportDialog({ open, onClose }: Props) {
  const importStudents = useStore((s) => s.importStudents);
  const inputRef = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ summary: ImportSummary; reports: SheetReport[] } | null>(null);

  const close = () => {
    setResult(null);
    onClose();
  };

  async function handle(files: FileList | File[] | null) {
    const list = Array.from(files ?? []).filter((f) => /\.(xlsx|xlsm|xls|csv|ods)$/i.test(f.name));
    if (!list.length) return;
    setBusy(true);
    try {
      const { students, reports } = await parseFiles(list);
      const summary = importStudents(students);
      setResult({ summary, reports });
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  }

  const skipped = result?.reports.filter((r) => r.skipped) ?? [];

  return (
    <Modal
      open={open}
      title="Import class lists"
      onClose={close}
      footer={
        result ? (
          <>
            <button className="btn ghost" onClick={() => setResult(null)}>Import more</button>
            <button className="btn" onClick={close}>Done</button>
          </>
        ) : null
      }
    >
      {!result ? (
        <div
          className={`dropzone ${drag ? 'drag' : ''}`}
          onDragOver={(e) => {
            e.preventDefault();
            setDrag(true);
          }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDrag(false);
            handle(e.dataTransfer.files);
          }}
          onClick={() => inputRef.current?.click()}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              inputRef.current?.click();
            }
          }}
          role="button"
          tabIndex={0}
          aria-label="Choose Excel files to import"
          aria-busy={busy}
        >
          <div className="dz-icon">
            {busy ? <Ico as={SpinnerGapIcon} size={48} className="spin" /> : <Ico as={FileXlsIcon} weight="duotone" size={48} />}
          </div>
          <p className="dz-title">{busy ? 'Reading your sheets…' : 'Drop Excel files here, or click to choose'}</p>
          <p className="muted">
            You can pick several files at once (.xlsx, .xls, .csv), and every sheet is read. Students are grouped
            by their <b>SECTION</b> column. Anyone listed twice is merged by <b>STUDENT ID</b>.
          </p>
          <input
            ref={inputRef}
            type="file"
            multiple
            accept=".xlsx,.xlsm,.xls,.csv,.ods"
            hidden
            onChange={(e) => handle(e.target.files)}
          />
        </div>
      ) : (
        <div className="import-result">
          <p>
            <b>{result.summary.added}</b> new students added
            {result.summary.updated > 0 && (
              <>
                , <b>{result.summary.updated}</b> already saved (updated)
              </>
            )}
            .
          </p>
          <ul className="chip-list">
            {result.summary.sections.map((s) => (
              <li key={s.name} className="chip">
                <span>{s.name}</span>
                <b>{s.total}</b>
                {s.added > 0 && <small>+{s.added}</small>}
              </li>
            ))}
          </ul>
          {skipped.length > 0 && (
            <div className="warn">
              <b className="warn-title">
                <Ico as={WarningIcon} /> Skipped
              </b>
              <ul>
                {skipped.map((r) => (
                  <li key={r.file + r.sheet}>
                    {r.file} <Ico as={CaretRightIcon} size={12} /> {r.sheet}: {r.skipped}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
