import { Directory, File, Paths } from 'expo-file-system';
import type { FileIo } from './bundleStore';

const folder = () => new Directory(Paths.document, 'bundle');
const file = (name: string) => new File(folder(), name);

/** The bundle folder in the app's private storage. */
export const fileIo: FileIo = {
  async read(name) {
    const f = file(name);
    return f.exists ? f.text() : null;
  },
  async write(name, text) {
    folder().create({ intermediates: true, idempotent: true });
    const tmp = file(`${name}.tmp`);
    tmp.create({ overwrite: true });
    await tmp.write(text);
    // Overwriting deletes the old target just before the rename; loadLocal copes with a missing pointer.
    await tmp.move(file(name), { overwrite: true });
  },
  async remove(name) {
    const f = file(name);
    if (f.exists) f.delete();
  },
  async list() {
    const dir = folder();
    return dir.exists ? dir.list().flatMap((e) => (e instanceof File ? [e.name] : [])) : [];
  },
};
