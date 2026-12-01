import type { WorkBook } from 'xlsx';

export interface ParsedStudent {
  name: string;
  section: string;
  studentNo?: string;
  extra: Record<string, string>;
}

export interface SheetReport {
  file: string;
  sheet: string;
  count: number;
  skipped?: string;
}

const NAME_KEYS = ['STUDENT NAME', 'NAME', 'FULL NAME', 'STUDENT', 'LEARNER NAME', 'NAME OF STUDENT', "STUDENT'S NAME"];
const SECTION_KEYS = ['SECTION', 'SECTION NAME', 'CLASS SECTION', 'CLASS', 'BLOCK'];
const ID_KEYS = ['STUDENT ID', 'ID', 'ID NUMBER', 'ID NO', 'STUDENT NO', 'STUDENT NUMBER', 'LRN'];
const LAST_KEYS = ['LAST NAME', 'SURNAME', 'FAMILY NAME'];
const FIRST_KEYS = ['FIRST NAME', 'GIVEN NAME'];

export const clean = (v: unknown) => String(v ?? '').replace(/\s+/g, ' ').trim();
const norm = (v: unknown) => clean(v).replace(/[.:]+$/, '').toUpperCase();

function findCol(header: string[], keys: string[]) {
  for (const k of keys) {
    const i = header.indexOf(k);
    if (i >= 0) return i;
  }
  return -1;
}

const isGenericSheet = (name: string) => /^(sheet|table)\s*\d*$/i.test(name.trim());
const baseName = (file: string) => file.replace(/\.[^.]+$/, '');

export async function parseFiles(files: File[]): Promise<{ students: ParsedStudent[]; reports: SheetReport[] }> {
  const students: ParsedStudent[] = [];
  const reports: SheetReport[] = [];

  const XLSX = await import('xlsx');
  for (const file of files) {
    let wb: WorkBook;
    try {
      wb = XLSX.read(await file.arrayBuffer(), { type: 'array' });
    } catch {
      reports.push({ file: file.name, sheet: '—', count: 0, skipped: 'Could not read this file' });
      continue;
    }

    for (const sheetName of wb.SheetNames) {
      const rows = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[sheetName], {
        header: 1,
        defval: '',
        blankrows: false,
        raw: false,
      });

      // Look for the header row within the first rows of the sheet.
      let headerRow = -1;
      let header: string[] = [];
      for (let r = 0; r < Math.min(rows.length, 30); r++) {
        const h = (rows[r] ?? []).map(norm);
        if (findCol(h, NAME_KEYS) >= 0 || (findCol(h, LAST_KEYS) >= 0 && findCol(h, FIRST_KEYS) >= 0)) {
          headerRow = r;
          header = h;
          break;
        }
      }
      if (headerRow < 0) {
        reports.push({ file: file.name, sheet: sheetName, count: 0, skipped: 'No "Student Name" header found' });
        continue;
      }

      const nameIdx = findCol(header, NAME_KEYS);
      const lastIdx = findCol(header, LAST_KEYS);
      const firstIdx = findCol(header, FIRST_KEYS);
      const sectionIdx = findCol(header, SECTION_KEYS);
      const idIdx = findCol(header, ID_KEYS);
      // No section column: group by the sheet name (or file name for generic sheet names).
      const fallbackSection = isGenericSheet(sheetName) ? baseName(file.name) : sheetName;

      let count = 0;
      for (const row of rows.slice(headerRow + 1)) {
        const name =
          nameIdx >= 0
            ? clean(row[nameIdx])
            : [clean(row[lastIdx]), clean(row[firstIdx])].filter(Boolean).join(', ');
        if (!name) continue;
        const section = (sectionIdx >= 0 ? clean(row[sectionIdx]) : '') || fallbackSection;
        const extra: Record<string, string> = {};
        header.forEach((h, i) => {
          if (!h || i === nameIdx || i === sectionIdx || i === idIdx) return;
          const v = clean(row[i]);
          if (v) extra[h] = v;
        });
        students.push({ name, section, studentNo: idIdx >= 0 ? clean(row[idIdx]) || undefined : undefined, extra });
        count++;
      }
      reports.push({ file: file.name, sheet: sheetName, count, skipped: count ? undefined : 'No student rows' });
    }
  }
  return { students, reports };
}
