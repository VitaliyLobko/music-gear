// Уроки в сховищі самого застосунку (OPFS): відкриваються без папки, дозволу й інтернету
// Сховище спільне для всіх застосунків сайту — тека має власну назву
const ROOT = 'music-gear-course';

export const canStore = () => Boolean(navigator.storage?.getDirectory && window.FileSystemFileHandle?.prototype.createWritable);

/** Усі файли теки з підтеками: {path, name, file()}. */
export async function walk(dir, path = [], out = []) {
  for await (const x of dir.values()) {
    if (x.kind === 'directory') { if (path.length < 4) await walk(x, [...path, x.name], out); }
    else out.push({ path, name: x.name, file: () => x.getFile() });
  }
  return out;
}

const base = async () => (await navigator.storage.getDirectory()).getDirectoryHandle(ROOT, { create: true });

async function folder(path, create) {
  let dir = await base();
  for (const x of path) dir = await dir.getDirectoryHandle(x, { create });
  return dir;
}

/** Що вже збережено. Порожній файл — слід перерваного копіювання, його не показуємо. */
export async function stored() {
  if (!canStore()) return [];
  const files = await walk(await base());
  const sized = await Promise.all(files.map(async (f) => ({ ...f, size: (await f.file()).size })));
  return sized.filter((f) => f.size);
}

/** Скільки ще вміститься; браузер каже приблизно. */
export async function room() {
  const { quota = 0, usage = 0 } = await navigator.storage.estimate();
  return Math.max(0, quota - usage);
}

/**
 * Скопіювати файли. Уже збережені того самого розміру пропускає, тож перерване можна продовжити.
 * step(байтів) — поступ. Файл з'являється в сховищі лише цілим.
 */
export async function save(files, signal, step) {
  let bytes = 0;
  for (const f of files) {
    signal.throwIfAborted();
    const src = await f.file();
    const dir = await folder(f.path, true);
    const had = await dir.getFileHandle(f.name).then((x) => x.getFile(), () => null);
    if (had?.size === src.size) { bytes += src.size; step(bytes); continue; }
    try {
      const out = await (await dir.getFileHandle(f.name, { create: true })).createWritable();
      const count = new TransformStream({ transform(part, to) { bytes += part.byteLength; step(bytes); to.enqueue(part); } });
      await src.stream().pipeThrough(count).pipeTo(out, { signal });
    } catch (err) {
      // Старий цілий файл запис не зачепив; прибрати лише порожню заготовку
      if (!had?.size) await dir.removeEntry(f.name).catch(() => {});
      throw err;
    }
  }
}

/** Прибрати файли, а потім теки, що спорожніли. */
export async function remove(files) {
  for (const f of files) {
    await (await folder(f.path, false)).removeEntry(f.name);
    for (let n = f.path.length; n; n--) {
      const up = await folder(f.path.slice(0, n - 1), false);
      // Без recursive непорожню теку браузер не видалить — на цьому й зупиняємось
      try { await up.removeEntry(f.path[n - 1]); } catch { break; }
    }
  }
}
