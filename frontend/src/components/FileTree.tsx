import { useState } from 'react';
import { FileCode, Folder, FolderOpen, Plus, Trash2, FolderPlus } from 'lucide-react';
import { WorkspaceFile } from '../types';

interface FileTreeProps {
  files: WorkspaceFile[];
  activePath: string;
  readOnly?: boolean;
  onSelect: (path: string) => void;
  onCreateFile: (path: string, isFolder: boolean) => void;
  onDeleteFile: (path: string) => void;
}

export function FileTree({
  files,
  activePath,
  readOnly,
  onSelect,
  onCreateFile,
  onDeleteFile,
}: FileTreeProps) {
  const [newPath, setNewPath] = useState('');
  const [creating, setCreating] = useState<'file' | 'folder' | null>(null);
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});

  const sorted = [...files].sort((a, b) => a.path.localeCompare(b.path));

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newPath.trim().replace(/^\/+/, '');
    if (!trimmed) return;
    onCreateFile(trimmed, creating === 'folder');
    setNewPath('');
    setCreating(null);
  };

  return (
    <div className="flex flex-col h-full bg-slate-900 border-r border-slate-800 select-none">
      <div className="flex items-center justify-between px-3 py-2 border-b border-slate-800">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">Files</span>
        {!readOnly && (
          <div className="flex items-center gap-1">
            <button
              onClick={() => setCreating('file')}
              title="New File"
              className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-slate-100"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setCreating('folder')}
              title="New Folder"
              className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-slate-100"
            >
              <FolderPlus className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {creating && (
        <form onSubmit={handleCreate} className="p-2 border-b border-slate-800 bg-slate-950/60">
          <input
            autoFocus
            value={newPath}
            onChange={(e) => setNewPath(e.target.value)}
            placeholder={creating === 'folder' ? 'e.g. utils' : 'e.g. utils/helper.py'}
            className="w-full px-2 py-1 text-xs bg-slate-900 border border-slate-700 rounded text-slate-100 focus:outline-none focus:border-indigo-500"
          />
          <div className="flex justify-end gap-1 mt-1.5">
            <button
              type="button"
              onClick={() => setCreating(null)}
              className="px-2 py-0.5 text-xs text-slate-400 hover:text-slate-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-2 py-0.5 text-xs bg-indigo-600 hover:bg-indigo-500 text-white rounded"
            >
              Add
            </button>
          </div>
        </form>
      )}

      <div className="flex-1 overflow-y-auto py-1">
        {sorted.map((f) => {
          const depth = f.path.split('/').length - 1;
          const name = f.path.split('/').pop() || f.path;
          const parentDir = f.path.includes('/') ? f.path.slice(0, f.path.lastIndexOf('/')) : '';
          if (parentDir && collapsed[parentDir]) return null;

          const isActive = f.path === activePath && !f.isFolder;

          return (
            <div
              key={f.path}
              style={{ paddingLeft: `${10 + depth * 14}px` }}
              onClick={() => {
                if (f.isFolder) {
                  setCollapsed((prev) => ({ ...prev, [f.path]: !prev[f.path] }));
                } else {
                  onSelect(f.path);
                }
              }}
              className={`group flex items-center justify-between pr-2 py-1.5 text-xs cursor-pointer ${
                isActive
                  ? 'bg-indigo-600/20 text-indigo-300 border-l-2 border-indigo-500'
                  : 'text-slate-300 hover:bg-slate-800/60'
              }`}
            >
              <div className="flex items-center gap-1.5 truncate">
                {f.isFolder ? (
                  collapsed[f.path] ? (
                    <Folder className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  ) : (
                    <FolderOpen className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  )
                ) : (
                  <FileCode className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                )}
                <span className="truncate">{name}</span>
              </div>
              {!readOnly && files.length > 1 && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteFile(f.path);
                  }}
                  title="Delete"
                  className="opacity-0 group-hover:opacity-100 p-0.5 rounded hover:bg-slate-700 text-slate-400 hover:text-rose-400"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
