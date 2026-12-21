import { Directory, File, Paths } from 'expo-file-system';
import type { FileIo } from './bundleStore';

/** FileIo over one folder in the app's private storage. */
function folderIo(folderName: string): FileIo {
  const folder = () => new Directory(Paths.document, folderName);
  const file = (name: string) => new File(folder(), name);
  return {
    async read(name) {
      const f = file(name);
      return f.exists ? f.text() : null;
    },
    async write(name, text) {
      folder().create({ intermediates: true, idempotent: true });
      const tmp = file(`${name}.tmp`);
      tmp.create({ overwrite: true });
      await tmp.write(text);
      // Overwriting deletes the old target just before the rename; readers must cope with a missing file.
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
}

/** The bundle folder. */
export const fileIo = folderIo('bundle');
/** Favourites live apart: the bundle update cleans up every leftover file of its folder. */
export const favouritesIo = folderIo('favourites');
