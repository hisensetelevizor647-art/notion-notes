// Thin wrapper around the File System Access API so the AI assistant can read
// and edit real files in a user-granted local folder.

interface DirHandle {
  kind: "directory";
  name: string;
  values(): AsyncIterableIterator<DirHandle | FileHandle>;
  getDirectoryHandle(name: string): Promise<DirHandle>;
  getFileHandle(name: string, opts?: { create?: boolean }): Promise<FileHandle>;
}

interface FileHandle {
  kind: "file";
  name: string;
  getFile(): Promise<File>;
  createWritable(): Promise<{
    write: (data: string) => Promise<void>;
    close: () => Promise<void>;
  }>;
}

declare global {
  interface Window {
    showDirectoryPicker?: (opts?: {
      mode?: "read" | "readwrite";
    }) => Promise<DirHandle>;
  }
}

const SKIP_DIRS = new Set([
  "node_modules",
  ".git",
  "dist",
  "build",
  ".next",
  ".cache",
]);

export function isFileSystemSupported(): boolean {
  return typeof window !== "undefined" && "showDirectoryPicker" in window;
}

export async function pickDirectory(): Promise<DirHandle | null> {
  if (!window.showDirectoryPicker) return null;
  return window.showDirectoryPicker({ mode: "readwrite" });
}

export async function listFiles(
  dir: DirHandle,
  maxFiles = 300
): Promise<string[]> {
  const out: string[] = [];

  async function walk(handle: DirHandle, prefix: string) {
    for await (const entry of handle.values()) {
      if (out.length >= maxFiles) return;
      const path = prefix ? `${prefix}/${entry.name}` : entry.name;
      if (entry.kind === "directory") {
        if (SKIP_DIRS.has(entry.name) || entry.name.startsWith(".")) continue;
        await walk(entry, path);
      } else {
        out.push(path);
      }
    }
  }

  await walk(dir, "");
  return out.sort();
}

async function resolveFileHandle(
  dir: DirHandle,
  path: string,
  create: boolean
): Promise<FileHandle> {
  const parts = path.split("/").filter(Boolean);
  const fileName = parts.pop();
  if (!fileName) throw new Error(`Невалідний шлях: ${path}`);
  let current = dir;
  for (const part of parts) {
    current = await current.getDirectoryHandle(part);
  }
  return current.getFileHandle(fileName, { create });
}

export async function readFile(dir: DirHandle, path: string): Promise<string> {
  const handle = await resolveFileHandle(dir, path, false);
  const file = await handle.getFile();
  return file.text();
}

export async function writeFile(
  dir: DirHandle,
  path: string,
  content: string
): Promise<void> {
  const handle = await resolveFileHandle(dir, path, true);
  const writable = await handle.createWritable();
  await writable.write(content);
  await writable.close();
}

export type { DirHandle };
