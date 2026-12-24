import { spawn } from 'child_process';
import fs from 'fs/promises';
import os from 'os';
import path from 'path';

export interface CodeFile {
  path: string;
  content: string;
}

export interface ExecutionRequest {
  language: string;
  files: CodeFile[];
  stdin?: string;
  entryFile?: string;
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

const TIMEOUT_MS = 5000;
const MAX_OUTPUT_BYTES = 64 * 1024;

const PISTON_LANG_MAP: Record<string, { language: string; version: string }> = {
  python: { language: 'python', version: '3.10.0' },
  javascript: { language: 'javascript', version: '18.15.0' },
  typescript: { language: 'typescript', version: '5.0.3' },
  java: { language: 'java', version: '15.0.2' },
  cpp: { language: 'c++', version: '10.2.0' },
  c: { language: 'c', version: '10.2.0' },
  go: { language: 'go', version: '1.16.2' },
  rust: { language: 'rust', version: '1.68.2' },
  ruby: { language: 'ruby', version: '3.0.1' },
  php: { language: 'php', version: '8.2.3' },
  csharp: { language: 'csharp', version: '6.12.0' },
  kotlin: { language: 'kotlin', version: '1.8.20' },
  swift: { language: 'swift', version: '5.3.3' },
  sql: { language: 'sqlite3', version: '3.36.0' },
};

export async function executeCode(req: ExecutionRequest): Promise<ExecutionResult> {
  const pistonUrl = process.env.PISTON_URL?.trim();
  if (pistonUrl) {
    return executeWithPiston(pistonUrl, req);
  }
  return executeLocally(req);
}

async function executeWithPiston(pistonUrl: string, req: ExecutionRequest): Promise<ExecutionResult> {
  const langConfig = PISTON_LANG_MAP[req.language] || PISTON_LANG_MAP.python;
  const orderedFiles = orderFilesForEntry(req.files, req.entryFile);

  const start = Date.now();
  const response = await fetch(`${pistonUrl.replace(/\/$/, '')}/api/v2/execute`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      language: langConfig.language,
      version: langConfig.version,
      files: orderedFiles.map((f) => ({ name: f.path, content: f.content })),
      stdin: req.stdin || '',
      run_timeout: TIMEOUT_MS,
      compile_timeout: 10000,
    }),
  });

  if (!response.ok) {
    throw new Error(`Piston API error (${response.status}): ${await response.text()}`);
  }

  const data = (await response.json()) as {
    compile?: { stdout?: string; stderr?: string; code?: number };
    run: { stdout?: string; stderr?: string; code?: number; signal?: string };
  };
  const runtimeMs = Date.now() - start;

  if (data.compile && data.compile.code !== 0) {
    return {
      stdout: data.compile.stdout || '',
      stderr: data.compile.stderr || 'Compilation failed',
      exitCode: data.compile.code ?? 1,
      runtimeMs,
      memoryKb: 0,
      timedOut: false,
      engine: 'piston',
    };
  }

  return {
    stdout: data.run.stdout || '',
    stderr: data.run.stderr || '',
    exitCode: data.run.code ?? 0,
    runtimeMs,
    memoryKb: 0,
    timedOut: data.run.signal === 'SIGKILL',
    engine: 'piston',
  };
}

function orderFilesForEntry(files: CodeFile[], entryFile?: string): CodeFile[] {
  if (!entryFile) return files;
  const idx = files.findIndex((f) => f.path === entryFile);
  if (idx <= 0) return files;
  const copy = [...files];
  const [entry] = copy.splice(idx, 1);
  return [entry, ...copy];
}

async function executeLocally(req: ExecutionRequest): Promise<ExecutionResult> {
  const workDir = await fs.mkdtemp(path.join(os.tmpdir(), 'codevault-run-'));
  try {
    const sanitizedFiles = req.files.map((f) => ({
      path: sanitizeRelativePath(workDir, f.path),
      content: f.content,
    }));

    for (const file of sanitizedFiles) {
      const fullPath = path.join(workDir, file.path);
      await fs.mkdir(path.dirname(fullPath), { recursive: true });
      await fs.writeFile(fullPath, file.content, 'utf8');
    }

    const rawEntry = req.entryFile || pickDefaultEntry(req.language, sanitizedFiles);
    if (!rawEntry) {
      return {
        stdout: '',
        stderr: 'No executable entry file found in workspace.',
        exitCode: 1,
        runtimeMs: 0,
        memoryKb: 0,
        timedOut: false,
        engine: 'local',
      };
    }
    const entry = sanitizeRelativePath(workDir, rawEntry);

    if (req.language === 'python') {
      return await runProcess('python', [entry], workDir, req.stdin);
    }

    if (req.language === 'javascript') {
      return await runProcess('node', [entry], workDir, req.stdin);
    }

    if (req.language === 'typescript') {
      const tsxBin = path.resolve(process.cwd(), 'node_modules', '.bin', process.platform === 'win32' ? 'tsx.cmd' : 'tsx');
      return await runProcess(tsxBin, [entry], workDir, req.stdin);
    }

    if (req.language === 'java') {
      const javaFiles = sanitizedFiles.filter((f) => f.path.endsWith('.java')).map((f) => f.path);
      const compile = await runProcess('javac', javaFiles, workDir);
      if (compile.exitCode !== 0) return compile;
      const mainClass = entry.replace(/\.java$/, '').replace(/[/\\]/g, '.');
      return await runProcess('java', [mainClass], workDir, req.stdin);
    }

    if (req.language === 'cpp') {
      const cppFiles = sanitizedFiles.filter((f) => /\.(cpp|cc|cxx)$/.test(f.path)).map((f) => f.path);
      const outBin = process.platform === 'win32' ? 'main.exe' : './main';
      const compile = await runProcess('g++', ['-std=c++17', '-O2', ...cppFiles, '-o', outBin], workDir);
      if (compile.exitCode !== 0) return compile;
      return await runProcess(path.join(workDir, outBin), [], workDir, req.stdin);
    }

    if (req.language === 'c') {
      const cFiles = sanitizedFiles.filter((f) => f.path.endsWith('.c')).map((f) => f.path);
      const outBin = process.platform === 'win32' ? 'main.exe' : './main';
      const compile = await runProcess('gcc', ['-O2', ...cFiles, '-o', outBin], workDir);
      if (compile.exitCode !== 0) return compile;
      return await runProcess(path.join(workDir, outBin), [], workDir, req.stdin);
    }

    if (req.language === 'go') {
      return await runProcess('go', ['run', entry], workDir, req.stdin);
    }

    if (req.language === 'rust') {
      const outBin = process.platform === 'win32' ? 'main.exe' : './main';
      const compile = await runProcess('rustc', [entry, '-o', outBin], workDir);
      if (compile.exitCode !== 0) return compile;
      return await runProcess(path.join(workDir, outBin), [], workDir, req.stdin);
    }

    if (req.language === 'ruby') {
      return await runProcess('ruby', [entry], workDir, req.stdin);
    }

    if (req.language === 'php') {
      return await runProcess('php', [entry], workDir, req.stdin);
    }

    if (req.language === 'sql') {
      const sqlRunner = `
import sqlite3, sys
conn = sqlite3.connect(':memory:')
cur = conn.cursor()
with open(sys.argv[1], 'r', encoding='utf-8') as f:
    sql = f.read()
for stmt in [s.strip() for s in sql.split(';') if s.strip()]:
    cur.execute(stmt)
    if cur.description:
        cols = [d[0] for d in cur.description]
        print(' | '.join(cols))
        for row in cur.fetchall():
            print(' | '.join(str(x) for x in row))
conn.commit()
`;
      return await runProcess('python', ['-c', sqlRunner, entry], workDir, req.stdin);
    }

    return {
      stdout: '',
      stderr: `Unsupported language: ${req.language}`,
      exitCode: 1,
      runtimeMs: 0,
      memoryKb: 0,
      timedOut: false,
      engine: 'local',
    };
  } finally {
    await fs.rm(workDir, { recursive: true, force: true }).catch(() => {});
  }
}

function sanitizeRelativePath(workDir: string, rawPath: string): string {
  if (!rawPath || typeof rawPath !== 'string' || rawPath.includes('\0')) {
    throw new Error('Invalid file path');
  }
  const trimmed = rawPath.replace(/^[/\\]+/, '');
  if (!trimmed || trimmed.startsWith('-')) {
    throw new Error(`Invalid file path: ${rawPath}`);
  }
  const resolved = path.resolve(workDir, trimmed);
  const workDirPrefix = workDir.endsWith(path.sep) ? workDir : `${workDir}${path.sep}`;
  if (!resolved.startsWith(workDirPrefix)) {
    throw new Error(`Path traversal detected: ${rawPath}`);
  }
  return path.relative(workDir, resolved);
}

function pickDefaultEntry(language: string, files: CodeFile[]): string | undefined {
  const preferred: Record<string, string[]> = {
    python: ['main.py', 'app.py'],
    javascript: ['main.js', 'index.js'],
    typescript: ['main.ts', 'index.ts'],
    java: ['Main.java'],
    cpp: ['main.cpp'],
    c: ['main.c'],
    go: ['main.go'],
    rust: ['main.rs'],
    ruby: ['main.rb'],
    php: ['main.php'],
    csharp: ['Program.cs'],
    kotlin: ['Main.kt'],
    swift: ['main.swift'],
    sql: ['query.sql', 'main.sql'],
  };
  for (const name of preferred[language] || []) {
    if (files.some((f) => f.path === name)) return name;
  }
  return files[0]?.path;
}

function runProcess(
  command: string,
  args: string[],
  cwd: string,
  stdin?: string
): Promise<ExecutionResult> {
  return new Promise((resolve) => {
    const start = Date.now();
    let stdout = '';
    let stderr = '';
    let timedOut = false;

    const child = spawn(command, args, {
      cwd,
      shell: process.platform === 'win32' && command.endsWith('.cmd'),
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    const timer = setTimeout(() => {
      timedOut = true;
      child.kill('SIGKILL');
    }, TIMEOUT_MS);

    child.stdout.on('data', (chunk: Buffer) => {
      if (stdout.length < MAX_OUTPUT_BYTES) {
        stdout += chunk.toString('utf8');
      }
    });

    child.stderr.on('data', (chunk: Buffer) => {
      if (stderr.length < MAX_OUTPUT_BYTES) {
        stderr += chunk.toString('utf8');
      }
    });

    child.on('error', (err) => {
      clearTimeout(timer);
      resolve({
        stdout,
        stderr: `${stderr}\nExecution error: ${err.message}. (Tip: set PISTON_URL in .env or install ${command} locally.)`.trim(),
        exitCode: 1,
        runtimeMs: Date.now() - start,
        memoryKb: 0,
        timedOut: false,
        engine: 'local',
      });
    });

    child.on('close', (code) => {
      clearTimeout(timer);
      const runtimeMs = Date.now() - start;
      if (timedOut) {
        stderr = `${stderr}\nExecution timed out after ${TIMEOUT_MS}ms.`.trim();
      }
      resolve({
        stdout: stdout.slice(0, MAX_OUTPUT_BYTES),
        stderr: stderr.slice(0, MAX_OUTPUT_BYTES),
        exitCode: code ?? (timedOut ? 124 : 1),
        runtimeMs,
        memoryKb: Math.round(process.memoryUsage().rss / 1024),
        timedOut,
        engine: 'local',
      });
    });

    if (stdin) {
      child.stdin.write(stdin);
    }
    child.stdin.end();
  });
}
