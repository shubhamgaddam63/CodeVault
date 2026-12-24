export type Language =
  | 'python'
  | 'javascript'
  | 'typescript'
  | 'java'
  | 'cpp'
  | 'c'
  | 'go'
  | 'rust'
  | 'ruby'
  | 'php'
  | 'csharp'
  | 'kotlin'
  | 'swift'
  | 'sql';

export interface User {
  id: string;
  email: string;
  name: string;
}

export interface WorkspaceFile {
  id?: string;
  path: string;
  content: string;
  isFolder: boolean;
}

export interface Workspace {
  id: string;
  name: string;
  description: string;
  language: Language;
  tags: string; // JSON array string
  notes: string;
  isTemplate: boolean;
  isPublic: boolean;
  shareToken: string | null;
  updatedAt: string;
  files: WorkspaceFile[];
  user?: { name: string };
}

export interface TestCaseResult {
  name: string;
  passed: boolean;
  stdin: string;
  expectedOutput: string;
  actualOutput: string;
  stderr: string;
  runtimeMs: number;
}

export interface Lesson {
  id: string;
  slug: string;
  title: string;
  language: Language;
  difficulty: string;
  description: string;
  starterFiles: WorkspaceFile[];
  testCases: { name: string; stdin: string; expectedOutput: string }[];
  completed?: boolean;
}

export interface ExecutionResult {
  stdout: string;
  stderr: string;
  exitCode: number;
  runtimeMs: number;
  memoryKb: number;
  timedOut: boolean;
  engine: 'piston' | 'local';
}

export const LANGUAGE_LABELS: Record<Language, string> = {
  python: 'Python 3',
  javascript: 'JavaScript (Node)',
  typescript: 'TypeScript',
  java: 'Java 17',
  cpp: 'C++ 17',
  c: 'C',
  go: 'Go',
  rust: 'Rust',
  ruby: 'Ruby',
  php: 'PHP',
  csharp: 'C#',
  kotlin: 'Kotlin',
  swift: 'Swift',
  sql: 'SQL (SQLite)',
};

export const MONACO_LANG_MAP: Record<string, string> = {
  py: 'python',
  js: 'javascript',
  ts: 'typescript',
  java: 'java',
  cpp: 'cpp',
  cc: 'cpp',
  c: 'c',
  h: 'cpp',
  go: 'go',
  rs: 'rust',
  rb: 'ruby',
  php: 'php',
  cs: 'csharp',
  kt: 'kotlin',
  swift: 'swift',
  sql: 'sql',
  md: 'markdown',
  json: 'json',
  txt: 'plaintext',
};

export function getMonacoLang(path: string, fallback: Language): string {
  const ext = path.split('.').pop()?.toLowerCase() || '';
  return MONACO_LANG_MAP[ext] || fallback;
}
