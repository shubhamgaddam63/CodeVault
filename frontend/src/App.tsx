import { useEffect, useState } from 'react';
import Editor from '@monaco-editor/react';
import {
  Code2,
  Play,
  BookOpen,
  ArrowLeftRight,
  FolderGit2,
  Share2,
  BookmarkPlus,
  Search,
  Plus,
  LogIn,
  LogOut,
  CheckCircle2,
  Sparkles,
  FileText,
  GitFork,
  Sun,
  Moon,
  Download,
  Menu,
  X,
  Save,
} from 'lucide-react';
import { exportWorkspaceFiles } from './utils/exportWorkspace';
import { apiFetch, getToken, setToken } from './api';
import {
  ExecutionResult,
  getMonacoLang,
  Language,
  LANGUAGE_LABELS,
  Lesson,
  TestCaseResult,
  User,
  Workspace,
  WorkspaceFile,
} from './types';
import { FileTree } from './components/FileTree';
import { OutputPanel } from './components/OutputPanel';
import { CompareView } from './components/CompareView';
import { AuthModal } from './components/AuthModal';

type Tab = 'ide' | 'learn' | 'compare';

const GUEST_FILES: WorkspaceFile[] = [
  {
    path: 'main.py',
    content: 'from utils import greet\n\nprint(greet("CodeVault"))\n',
    isFolder: false,
  },
  {
    path: 'utils.py',
    content: 'def greet(name: str) -> str:\n    return f"Hello, {name}! Multi-file execution works."\n',
    isFolder: false,
  },
];

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    return (localStorage.getItem('codevault_theme') as 'dark' | 'light') || 'dark';
  });
  const toggleTheme = () => {
    setTheme((prev) => {
      const next = prev === 'dark' ? 'light' : 'dark';
      localStorage.setItem('codevault_theme', next);
      return next;
    });
  };
  const [showAuth, setShowAuth] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return !getToken() && !params.get('share');
  });
  const [tab, setTab] = useState<Tab>('ide');

  // Workspaces state
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [templates, setTemplates] = useState<Workspace[]>([]);
  const [activeWs, setActiveWs] = useState<Workspace | null>(null);
  const [searchQ, setSearchQ] = useState('');
  const [langFilter, setLangFilter] = useState<string>('all');

  // Editor state (works for both Workspace & Guest Playground)
  const [files, setFiles] = useState<WorkspaceFile[]>(GUEST_FILES);
  const [activePath, setActivePath] = useState<string>('main.py');
  const [language, setLanguage] = useState<Language>('python');
  const [notes, setNotes] = useState<string>('# Guest Playground\n\nSign in to save multi-file workspaces, notes, and lesson progress.');
  const [showNotes, setShowNotes] = useState(false);

  // Execution state
  const [stdin, setStdin] = useState('');
  const [execResult, setExecResult] = useState<ExecutionResult | null>(null);
  const [testResults, setTestResults] = useState<TestCaseResult[] | null>(null);
  const [running, setRunning] = useState(false);
  const [mentorAdvice, setMentorAdvice] = useState<string | null>(null);
  const [mentorLoading, setMentorLoading] = useState(false);

  // Lessons state
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [activeLesson, setActiveLesson] = useState<Lesson | null>(null);

  // Shared view state
  const [sharedWs, setSharedWs] = useState<Workspace | null>(null);
  const [toast, setToast] = useState<{ msg: string; type: 'info' | 'error' } | null>(null);
  const [dirtyPaths, setDirtyPaths] = useState<Set<string>>(new Set());
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const notify = (msg: string, type: 'info' | 'error' = 'info') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  // Check share token in URL
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const shareToken = params.get('share');
    if (shareToken) {
      apiFetch<{ workspace: Workspace }>(`/workspaces/share/${shareToken}`)
        .then(({ workspace }) => {
          setSharedWs(workspace);
          setFiles(workspace.files);
          setLanguage(workspace.language);
          setNotes(workspace.notes);
          setActivePath(workspace.files.find((f) => !f.isFolder)?.path || '');
        })
        .catch(() => notify('Shared workspace not found or private'));
    }
  }, []);

  // Load user & initial data
  useEffect(() => {
    if (getToken()) {
      apiFetch<{ user: User }>('/auth/me')
        .then(({ user }) => setUser(user))
        .catch(() => setToken(null));
    }
    apiFetch<{ lessons: Lesson[] }>('/lessons')
      .then(({ lessons }) => {
        setLessons(lessons);
        if (lessons.length > 0) setActiveLesson(lessons[0]);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!user) return;
    loadWorkspaces();
    apiFetch<{ templates: Workspace[] }>('/workspaces/templates')
      .then(({ templates }) => setTemplates(templates))
      .catch(() => {});
  }, [user, searchQ, langFilter]);

  const loadWorkspaces = async () => {
    try {
      const params = new URLSearchParams();
      if (searchQ) params.set('q', searchQ);
      if (langFilter !== 'all') params.set('language', langFilter);
      const { workspaces } = await apiFetch<{ workspaces: Workspace[] }>(`/workspaces?${params}`);
      setWorkspaces(workspaces);
      if (!activeWs && workspaces.length > 0 && !sharedWs) {
        selectWorkspace(workspaces[0]);
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to load workspaces', 'error');
    }
  };

  const selectWorkspace = (ws: Workspace) => {
    setActiveWs(ws);
    setFiles(ws.files);
    setLanguage(ws.language);
    setNotes(ws.notes);
    setActivePath(ws.files.find((f) => !f.isFolder)?.path || '');
    setDirtyPaths(new Set());
    setExecResult(null);
    setTestResults(null);
    setSidebarOpen(false);
  };

  const activeFile = files.find((f) => f.path === activePath && !f.isFolder);

  const updateFileContent = (val: string) => {
    setFiles((prev) => prev.map((f) => (f.path === activePath ? { ...f, content: val } : f)));
    setDirtyPaths((prev) => {
      if (prev.has(activePath)) return prev;
      const next = new Set(prev);
      next.add(activePath);
      return next;
    });
  };

  const saveCurrentFile = async () => {
    if (!activeWs || !activeFile) return;
    try {
      await apiFetch(`/workspaces/${activeWs.id}/files`, {
        method: 'PUT',
        body: JSON.stringify({ path: activeFile.path, content: activeFile.content, isFolder: false }),
      });
      setDirtyPaths((prev) => {
        if (!prev.has(activeFile.path)) return prev;
        const next = new Set(prev);
        next.delete(activeFile.path);
        return next;
      });
      notify('Saved!');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save file', 'error');
    }
  };

  const handleCreateFile = async (path: string, isFolder: boolean) => {
    if (files.some((f) => f.path === path)) return;
    const newFile: WorkspaceFile = { path, content: '', isFolder };
    setFiles((prev) => [...prev, newFile]);
    if (!isFolder) setActivePath(path);
    if (activeWs) {
      try {
        await apiFetch(`/workspaces/${activeWs.id}/files`, {
          method: 'PUT',
          body: JSON.stringify(newFile),
        });
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to create file', 'error');
      }
    }
  };

  const handleDeleteFile = async (path: string) => {
    setFiles((prev) => prev.filter((f) => f.path !== path && !f.path.startsWith(`${path}/`)));
    setDirtyPaths((prev) => {
      const next = new Set(prev);
      next.delete(path);
      return next;
    });
    if (activePath === path) {
      const next = files.find((f) => f.path !== path && !f.isFolder);
      if (next) setActivePath(next.path);
    }
    if (activeWs) {
      try {
        await apiFetch(`/workspaces/${activeWs.id}/files?path=${encodeURIComponent(path)}`, {
          method: 'DELETE',
        });
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to delete file', 'error');
      }
    }
  };

  const createWorkspace = async (template?: Workspace) => {
    if (!user) {
      setShowAuth(true);
      return;
    }
    const name = template
      ? `${template.name} Copy`
      : prompt('Workspace name:', 'New Project') || 'New Project';
    const body = template
      ? {
          name,
          language: template.language,
          notes: template.notes,
          files: template.files.map((f) => ({ path: f.path, content: f.content, isFolder: f.isFolder })),
        }
      : { name, language };

    try {
      const { workspace } = await apiFetch<{ workspace: Workspace }>('/workspaces', {
        method: 'POST',
        body: JSON.stringify(body),
      });
      setWorkspaces((prev) => [workspace, ...prev]);
      selectWorkspace(workspace);
      notify(`Created "${workspace.name}"`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to create workspace', 'error');
    }
  };

  const toggleShare = async () => {
    if (!activeWs) return;
    try {
      const { workspace } = await apiFetch<{ workspace: Workspace }>(`/workspaces/${activeWs.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isPublic: !activeWs.isPublic }),
      });
      setActiveWs(workspace);
      if (workspace.isPublic && workspace.shareToken) {
        const url = `${window.location.origin}/?share=${workspace.shareToken}`;
        await navigator.clipboard?.writeText(url).catch(() => {});
        notify('Public share link copied to clipboard!');
      } else {
        notify('Workspace set to private');
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to update share settings', 'error');
    }
  };

  const forkShared = async () => {
    if (!sharedWs) return;
    if (!user) {
      setShowAuth(true);
      return;
    }
    try {
      const { workspace } = await apiFetch<{ workspace: Workspace }>(`/workspaces/fork/${sharedWs.id}`, {
        method: 'POST',
      });
      setSharedWs(null);
      window.history.replaceState({}, '', '/');
      setWorkspaces((prev) => [workspace, ...prev]);
      selectWorkspace(workspace);
      notify('Forked to your Vault!');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to fork workspace', 'error');
    }
  };

  const runCode = async () => {
    setRunning(true);
    setTestResults(null);
    setMentorAdvice(null);
    try {
      const codeFiles = files.filter((f) => !f.isFolder).map((f) => ({ path: f.path, content: f.content }));
      const res = await apiFetch<ExecutionResult>('/execute', {
        method: 'POST',
        body: JSON.stringify({ language, files: codeFiles, stdin, entryFile: activePath }),
      });
      setExecResult(res);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Execution error');
    } finally {
      setRunning(false);
    }
  };

  const askMentor = async (mode: 'explain_error' | 'hint') => {
    setMentorLoading(true);
    try {
      const codeFiles = files.filter((f) => !f.isFolder).map((f) => ({ path: f.path, content: f.content }));
      const data = await apiFetch<{ advice: string }>('/mentor/explain', {
        method: 'POST',
        body: JSON.stringify({
          language,
          files: codeFiles,
          stderr: execResult?.stderr || '',
          lessonDescription: activeLesson?.description || '',
          mode,
        }),
      });
      setMentorAdvice(data.advice);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Mentor unavailable');
    } finally {
      setMentorLoading(false);
    }
  };

  const selectLesson = (lesson: Lesson) => {
    setActiveLesson(lesson);
    setFiles(lesson.starterFiles);
    setLanguage(lesson.language);
    setActivePath(lesson.starterFiles[0]?.path || '');
    setDirtyPaths(new Set());
    setExecResult(null);
    setTestResults(null);
    setSidebarOpen(false);
  };

  const evaluateLesson = async () => {
    if (!activeLesson) return;
    setRunning(true);
    try {
      const codeFiles = files.filter((f) => !f.isFolder).map((f) => ({ path: f.path, content: f.content }));
      const res = await apiFetch<{ passed: boolean; totalRuntimeMs: number; results: TestCaseResult[] }>(
        `/lessons/${activeLesson.id}/evaluate`,
        {
          method: 'POST',
          body: JSON.stringify({ files: codeFiles, entryFile: activePath }),
        }
      );
      setTestResults(res.results);
      if (res.passed) {
        notify('All test cases passed!');
        setLessons((prev) => prev.map((l) => (l.id === activeLesson.id ? { ...l, completed: true } : l)));
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Evaluation failed');
    } finally {
      setRunning(false);
    }
  };

  const saveLessonToVault = async () => {
    if (!activeLesson) return;
    if (!user) {
      setShowAuth(true);
      return;
    }
    try {
      const { workspace } = await apiFetch<{ workspace: Workspace }>(
        `/lessons/${activeLesson.id}/save-to-vault`,
        {
          method: 'POST',
          body: JSON.stringify({ files }),
        }
      );
      setWorkspaces((prev) => [workspace, ...prev]);
      notify(`Saved "${workspace.name}" to your Vault!`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save lesson to vault', 'error');
    }
  };

  // Keyboard shortcuts: Ctrl/Cmd+Enter to Run, Ctrl/Cmd+S to Save
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      if (e.key === 'Enter') {
        e.preventDefault();
        if (!running && tab !== 'compare') {
          runCode();
        }
      } else if (e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (tab === 'ide' && activeWs && !sharedWs) {
          saveCurrentFile();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  });

  // Warn before leaving with unsaved changes
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (dirtyPaths.size > 0 && activeWs) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [dirtyPaths.size, activeWs]);

  return (
    <div className={`flex flex-col h-screen bg-slate-950 text-slate-100 overflow-hidden ${theme === 'dark' ? 'theme-dark' : 'theme-light'}`}>
      {/* Top Navbar */}
      <header className="flex items-center justify-between px-3 md:px-4 py-2 bg-slate-900 border-b border-slate-800 shrink-0 gap-2">
        <div className="flex items-center gap-3 md:gap-6 min-w-0">
          {tab !== 'compare' && (
            <button
              onClick={() => setSidebarOpen((o) => !o)}
              title={sidebarOpen ? 'Close Sidebar' : 'Open Sidebar'}
              className="md:hidden p-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-300"
            >
              {sidebarOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          )}
          <div className="flex items-center gap-2 font-bold text-base tracking-tight text-white shrink-0">
            <Code2 className="w-5 h-5 text-indigo-400" />
            <span>CodeVault</span>
          </div>

          {!sharedWs && (
            <nav className="flex items-center gap-1">
              {[
                { id: 'ide', label: 'Workspace IDE', icon: FolderGit2 },
                { id: 'learn', label: 'Learn Tracks', icon: BookOpen },
                { id: 'compare', label: 'Compare', icon: ArrowLeftRight },
              ].map((item) => {
                const Icon = item.icon;
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      setTab(item.id as Tab);
                      if (item.id === 'learn' && activeLesson) selectLesson(activeLesson);
                    }}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition ${
                      active
                        ? 'bg-indigo-600/20 text-indigo-300 border border-indigo-500/30'
                        : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {item.label}
                  </button>
                );
              })}
            </nav>
          )}
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={toggleTheme}
            title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            className="p-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-300"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
          {sharedWs && (
            <button
              onClick={forkShared}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-indigo-600 hover:bg-indigo-500 text-white rounded"
            >
              <GitFork className="w-3.5 h-3.5" />
              Fork to My Vault
            </button>
          )}
          {user ? (
            <div className="flex items-center gap-3">
              <span className="text-xs text-slate-300">{user.name}</span>
              <button
                onClick={() => {
                  setToken(null);
                  setUser(null);
                  setActiveWs(null);
                  setWorkspaces([]);
                }}
                className="flex items-center gap-1 text-xs text-slate-400 hover:text-slate-200"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign out
              </button>
            </div>
          ) : (
            <button
              onClick={() => setShowAuth(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-indigo-600 hover:bg-indigo-500 text-white rounded"
            >
              <LogIn className="w-3.5 h-3.5" />
              Sign In
            </button>
          )}
        </div>
      </header>

      {/* Main Content */}
      {tab === 'compare' && !sharedWs ? (
        <div className="flex-1 overflow-hidden">
          <CompareView theme={theme} />
        </div>
      ) : (
        <div className="flex-1 flex overflow-hidden relative">
          {/* Mobile sidebar backdrop */}
          {sidebarOpen && (
            <div
              onClick={() => setSidebarOpen(false)}
              className="fixed inset-0 z-30 bg-black/50 md:hidden"
            />
          )}
          {/* Left Sidebar */}
          <aside
            className={`${
              sidebarOpen ? 'fixed inset-y-0 left-0 z-40 flex' : 'hidden'
            } md:static md:flex w-64 bg-slate-900 border-r border-slate-800 flex-col shrink-0 overflow-hidden`}
          >
            {tab === 'ide' && !sharedWs && (
              <div className="p-2.5 border-b border-slate-800 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    {user ? 'My Vault' : 'Guest Mode'}
                  </span>
                  <button
                    onClick={() => createWorkspace()}
                    title="New Workspace"
                    className="p-1 rounded bg-indigo-600 hover:bg-indigo-500 text-white"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>

                {user && (
                  <>
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-2" />
                      <input
                        value={searchQ}
                        onChange={(e) => setSearchQ(e.target.value)}
                        placeholder="Search files, tags, code..."
                        className="w-full pl-8 pr-2 py-1.5 text-xs bg-slate-950 border border-slate-800 rounded text-slate-200 focus:outline-none focus:border-indigo-500"
                      />
                    </div>
                    <select
                      value={langFilter}
                      onChange={(e) => setLangFilter(e.target.value)}
                      className="w-full px-2 py-1 text-xs bg-slate-950 border border-slate-800 rounded text-slate-300"
                    >
                      <option value="all">All Languages</option>
                      {(Object.keys(LANGUAGE_LABELS) as Language[]).map((l) => (
                        <option key={l} value={l}>
                          {LANGUAGE_LABELS[l]}
                        </option>
                      ))}
                    </select>
                    <div className="max-h-36 overflow-y-auto space-y-1">
                      {workspaces.map((ws) => (
                        <button
                          key={ws.id}
                          onClick={() => selectWorkspace(ws)}
                          className={`w-full text-left px-2 py-1.5 rounded text-xs truncate ${
                            activeWs?.id === ws.id
                              ? 'bg-indigo-600/20 text-indigo-300 font-medium'
                              : 'text-slate-300 hover:bg-slate-800'
                          }`}
                        >
                          {ws.name}
                        </button>
                      ))}
                    </div>
                    {templates.length > 0 && (
                      <div className="pt-1 border-t border-slate-800">
                        <div className="text-[10px] uppercase text-slate-500 mb-1 flex items-center gap-1">
                          <Sparkles className="w-3 h-3 text-amber-400" />
                          Templates
                        </div>
                        {templates.slice(0, 3).map((tpl) => (
                          <button
                            key={tpl.id}
                            onClick={() => createWorkspace(tpl)}
                            className="w-full text-left px-2 py-1 text-[11px] text-slate-400 hover:text-slate-200 hover:bg-slate-800 rounded truncate"
                          >
                            + {tpl.name}
                          </button>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>
            )}

            {tab === 'learn' && !sharedWs && (
              <div className="flex-1 overflow-y-auto p-2.5 space-y-2 border-b border-slate-800">
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Lessons
                </div>
                {lessons.map((l) => (
                  <button
                    key={l.id}
                    onClick={() => selectLesson(l)}
                    className={`w-full text-left p-2 rounded border text-xs transition ${
                      activeLesson?.id === l.id
                        ? 'bg-indigo-600/20 border-indigo-500/40 text-indigo-200'
                        : 'bg-slate-950/50 border-slate-800 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-medium truncate">{l.title}</span>
                      {l.completed && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
                    </div>
                    <div className="text-[10px] text-slate-400 mt-0.5">
                      {LANGUAGE_LABELS[l.language]} · {l.difficulty}
                    </div>
                  </button>
                ))}
              </div>
            )}

            <div className="flex-1 overflow-hidden">
              <FileTree
                files={files}
                activePath={activePath}
                readOnly={Boolean(sharedWs)}
                onSelect={setActivePath}
                onCreateFile={handleCreateFile}
                onDeleteFile={handleDeleteFile}
              />
            </div>
          </aside>

          {/* Center Editor + Bottom Output */}
          <main className="flex-1 flex flex-col overflow-hidden">
            {/* Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-3 md:px-4 py-2 bg-slate-900/80 border-b border-slate-800 shrink-0">
              <div className="flex items-center gap-2 md:gap-3 min-w-0">
                <span className="text-xs font-mono text-slate-300 truncate flex items-center gap-1.5">
                  {activePath}
                  {activeWs && dirtyPaths.has(activePath) && (
                    <span
                      title="Unsaved changes"
                      className="inline-block w-2 h-2 rounded-full bg-amber-400 shrink-0"
                    />
                  )}
                </span>
                <select
                  value={language}
                  disabled={Boolean(sharedWs || tab === 'learn')}
                  onChange={(e) => setLanguage(e.target.value as Language)}
                  className="bg-slate-800 text-slate-200 text-xs px-2 py-1 rounded border border-slate-700"
                >
                  {(Object.keys(LANGUAGE_LABELS) as Language[]).map((l) => (
                    <option key={l} value={l}>
                      {LANGUAGE_LABELS[l]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {tab === 'ide' && activeWs && !sharedWs && (
                  <>
                    <button
                      onClick={saveCurrentFile}
                      title="Save file (Ctrl+S)"
                      className={`flex items-center gap-1 px-2.5 py-1 text-xs rounded ${
                        dirtyPaths.has(activePath)
                          ? 'bg-amber-600/20 text-amber-300 border border-amber-500/40 hover:bg-amber-600/30'
                          : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                      }`}
                    >
                      <Save className="w-3.5 h-3.5" />
                      Save{dirtyPaths.has(activePath) ? ' *' : ''}
                    </button>
                    <button
                      onClick={toggleShare}
                      className={`flex items-center gap-1 px-2.5 py-1 text-xs rounded ${
                        activeWs.isPublic
                          ? 'bg-emerald-600/20 text-emerald-300 border border-emerald-500/40'
                          : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                      }`}
                    >
                      <Share2 className="w-3.5 h-3.5" />
                      {activeWs.isPublic ? 'Shared' : 'Share'}
                    </button>
                    <button
                      onClick={() => setShowNotes(!showNotes)}
                      className="flex items-center gap-1 px-2.5 py-1 text-xs bg-slate-800 hover:bg-slate-700 text-slate-200 rounded"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      Notes
                    </button>
                  </>
                )}

                {tab === 'learn' && activeLesson && (
                  <>
                    <button
                      onClick={() => askMentor('hint')}
                      disabled={mentorLoading}
                      className="flex items-center gap-1 px-2.5 py-1 text-xs bg-slate-800 hover:bg-slate-700 text-slate-200 rounded"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                      {mentorLoading ? 'Thinking...' : 'Get Hint'}
                    </button>
                    <button
                      onClick={saveLessonToVault}
                      className="flex items-center gap-1 px-2.5 py-1 text-xs bg-slate-800 hover:bg-slate-700 text-slate-200 rounded"
                    >
                      <BookmarkPlus className="w-3.5 h-3.5 text-amber-400" />
                      Save to My Vault
                    </button>
                    <button
                      onClick={evaluateLesson}
                      disabled={running}
                      className="flex items-center gap-1 px-3 py-1 text-xs font-medium bg-indigo-600 hover:bg-indigo-500 text-white rounded"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Run Tests
                    </button>
                  </>
                )}

                {tab === 'ide' && files.some((f) => !f.isFolder) && (
                  <button
                    onClick={() => exportWorkspaceFiles(files, activeWs?.name || 'codevault-playground')}
                    title="Download / Export Workspace (.zip)"
                    className="flex items-center gap-1 px-2.5 py-1 text-xs bg-slate-800 hover:bg-slate-700 text-slate-200 rounded"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Export
                  </button>
                )}

                <button
                  onClick={runCode}
                  disabled={running}
                  title="Run code (Ctrl+Enter)"
                  className="flex items-center gap-1.5 px-3 py-1 text-xs font-medium bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white rounded"
                >
                  <Play className="w-3.5 h-3.5" />
                  {running ? 'Running...' : 'Run'}
                </button>
              </div>
            </div>

            {tab === 'learn' && activeLesson && (
              <div className="px-4 py-2.5 bg-slate-900/40 border-b border-slate-800 text-xs text-slate-300">
                <span className="font-semibold text-white mr-2">{activeLesson.title}:</span>
                {activeLesson.description}
              </div>
            )}

            {/* Editor + Optional Notes */}
            <div className="flex-1 flex overflow-hidden">
              <div className="flex-1 min-w-0">
                <Editor
                  height="100%"
                  theme={theme === 'dark' ? 'vs-dark' : 'light'}
                  language={getMonacoLang(activePath, language)}
                  value={activeFile?.content || ''}
                  onChange={(val) => !sharedWs && updateFileContent(val || '')}
                  options={{
                    readOnly: Boolean(sharedWs),
                    minimap: { enabled: false },
                    fontSize: 13,
                    automaticLayout: true,
                  }}
                />
              </div>

              {showNotes && (
                <div className="w-full md:w-72 bg-slate-900 border-l border-slate-800 flex flex-col p-3">
                  <div className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                    Workspace Notes (Markdown)
                  </div>
                  <textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    onBlur={async () => {
                      if (activeWs) {
                        try {
                          await apiFetch(`/workspaces/${activeWs.id}`, {
                            method: 'PATCH',
                            body: JSON.stringify({ notes }),
                          });
                        } catch (err) {
                          notify(err instanceof Error ? err.message : 'Failed to save notes', 'error');
                        }
                      }
                    }}
                    className="flex-1 w-full bg-slate-950 border border-slate-800 rounded p-2 text-xs font-mono text-slate-200 resize-none focus:outline-none focus:border-indigo-500"
                  />
                </div>
              )}
            </div>

            {/* Bottom Console */}
            <div className="h-56 shrink-0">
              <OutputPanel
                stdin={stdin}
                onStdinChange={setStdin}
                result={execResult}
                testResults={testResults}
                running={running}
                mentorAdvice={mentorAdvice}
                mentorLoading={mentorLoading}
                onExplainError={() => askMentor('explain_error')}
              />
            </div>
          </main>
        </div>
      )}

      {showAuth && <AuthModal onClose={() => setShowAuth(false)} onSuccess={setUser} />}

      {toast && (
        <div
          className={`fixed bottom-4 right-4 z-50 px-4 py-2 text-white text-xs font-medium rounded-lg shadow-lg ${
            toast.type === 'error' ? 'bg-rose-600' : 'bg-indigo-600'
          }`}
        >
          {toast.msg}
        </div>
      )}
    </div>
  );
}
