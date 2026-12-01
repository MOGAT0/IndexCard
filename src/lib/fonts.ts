import { get, set, del } from 'idb-keyval';

export interface FontMeta {
  id: string;
  name: string;
  family: string;
}

export const BUILTIN_FONTS: FontMeta[] = [
  { id: 'builtin:nunito', name: 'Nunito (cozy rounded)', family: 'Nunito' },
  { id: 'builtin:patrick', name: 'Patrick Hand (handwritten)', family: 'Patrick Hand' },
  { id: 'builtin:georgia', name: 'Georgia (classic serif)', family: 'Georgia' },
  { id: 'builtin:system', name: 'System default', family: 'system-ui' },
];

const key = (id: string) => `font:${id}`;
const loaded = new Set<string>();

async function register(meta: FontMeta, data: ArrayBuffer) {
  if (loaded.has(meta.id)) return;
  const face = new FontFace(meta.family, data);
  await face.load();
  document.fonts.add(face);
  loaded.add(meta.id);
}

/** Store an uploaded font file in IndexedDB and register it with the page. */
export async function saveUploadedFont(file: File): Promise<FontMeta> {
  const id = `user:${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const name = file.name.replace(/\.(ttf|otf|woff2?)$/i, '');
  const meta: FontMeta = { id, name, family: `UserFont-${id.slice(5)}` };
  const data = await file.arrayBuffer();
  await register(meta, data); // throws if the file is not a valid font
  await set(key(id), data);
  return meta;
}

/** Re-register all stored fonts on startup. Returns ids that failed to load. */
export async function loadStoredFonts(fonts: FontMeta[]): Promise<string[]> {
  const failed: string[] = [];
  await Promise.all(
    fonts.map(async (f) => {
      try {
        const data = await get<ArrayBuffer>(key(f.id));
        if (!data) throw new Error('missing');
        await register(f, data);
      } catch {
        failed.push(f.id);
      }
    }),
  );
  return failed;
}

export async function deleteStoredFont(id: string) {
  await del(key(id));
}

export function fontStack(family: string) {
  return `"${family}", "Nunito", system-ui, sans-serif`;
}
