import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  FileXlsIcon,
  PencilSimpleLineIcon,
  CardsIcon,
  PencilSimpleIcon,
  CoffeeIcon,
  BookOpenTextIcon,
  type Icon,
} from '@phosphor-icons/react';
import Ico from '../components/Ico';
import ImportDialog from '../components/ImportDialog';
import ManualInput from '../components/ManualInput';
import SectionPicker from '../components/SectionPicker';
import SectionList from '../components/SectionList';
import IndexCard from '../components/IndexCard';
import { useStore } from '../store/useStore';

interface Props {
  onStart: (sections: string[]) => void;
  notify: (msg: string) => void;
}

export default function Landing({ onStart, notify }: Props) {
  const sectionCount = useStore((s) => Object.keys(s.sections).length);
  const studentCount = useStore((s) => Object.keys(s.students).length);
  const [importOpen, setImportOpen] = useState(false);
  const [manual, setManual] = useState<{ open: boolean; section?: string }>({ open: false });
  const [pickerOpen, setPickerOpen] = useState(false);

  return (
    <div className="landing">
      <section className="hero">
        <div className="hero-text">
          <h1>Index Card Shuffler</h1>
          <p className="lead">Your class list, shuffled like a stack of index cards.</p>
          <p className="muted">
            {studentCount
              ? `${studentCount} students in ${sectionCount} section${sectionCount === 1 ? '' : 's'} · saved automatically`
              : 'Import a class list to begin. Everything saves automatically.'}
          </p>
        </div>
        <div className="hero-cards" aria-hidden>
          <IndexCard small tilt={-8} style={{ position: 'absolute', left: 0, top: 22 }}>Who's next?</IndexCard>
          <IndexCard small tilt={5} style={{ position: 'absolute', left: 70, top: 0 }}>
            <span className="hero-icons">
              <Ico as={PencilSimpleIcon} weight="duotone" size={30} />
              <Ico as={CoffeeIcon} weight="duotone" size={30} />
              <Ico as={BookOpenTextIcon} weight="duotone" size={30} />
            </span>
          </IndexCard>
        </div>
      </section>

      <section className="main-actions">
        {(
          [
          { icon: FileXlsIcon, title: 'Import sheet', desc: 'Excel / CSV · several at once', onClick: () => setImportOpen(true) },
          { icon: PencilSimpleLineIcon, title: 'Manual input', desc: 'Type or paste names', onClick: () => setManual({ open: true }) },
          {
            icon: CardsIcon,
            title: 'Start shuffling',
            desc: sectionCount ? 'Pick a section and draw' : 'Add students first',
            onClick: () => setPickerOpen(true),
            primary: true,
            disabled: !sectionCount,
          },
          ] as { icon: Icon; title: string; desc: string; onClick: () => void; primary?: boolean; disabled?: boolean }[]
        ).map((a, i) => (
          <motion.button
            key={a.title}
            className={`action-card ${a.primary ? 'primary' : ''}`}
            onClick={a.onClick}
            disabled={a.disabled}
            whileHover={a.disabled ? undefined : { y: -4, rotate: i - 1 }}
            whileTap={a.disabled ? undefined : { scale: 0.97 }}
          >
            <span className="action-icon">
              <Ico as={a.icon} weight="duotone" size={36} />
            </span>
            <span className="action-title">{a.title}</span>
            <span className="action-desc">{a.desc}</span>
          </motion.button>
        ))}
      </section>

      <section>
        <h2 className="section-heading">Your classes</h2>
        <SectionList onAddTo={(section) => setManual({ open: true, section })} notify={notify} />
      </section>

      <ImportDialog open={importOpen} onClose={() => setImportOpen(false)} />
      <ManualInput open={manual.open} initialSection={manual.section} onClose={() => setManual({ open: false })} notify={notify} />
      <SectionPicker
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onStart={(s) => {
          setPickerOpen(false);
          onStart(s);
        }}
      />
    </div>
  );
}
