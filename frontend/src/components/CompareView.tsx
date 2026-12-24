import { useState } from 'react';
import Editor from '@monaco-editor/react';
import { Play, ArrowLeftRight } from 'lucide-react';
import { apiFetch } from '../api';
import { ExecutionResult, Language, LANGUAGE_LABELS } from '../types';

const DEFAULT_SNIPPETS: Record<Language, string> = {
  python: 'def fib(n):\n    a, b = 0, 1\n    for _ in range(n):\n        a, b = b, a + b\n    return a\n\nprint(fib(10))\n',
  javascript: 'function fib(n) {\n  let a = 0, b = 1;\n  for (let i = 0; i < n; i++) [a, b] = [b, a + b];\n  return a;\n}\nconsole.log(fib(10));\n',
  typescript: 'function fib(n: number): number {\n  let a = 0, b = 1;\n  for (let i = 0; i < n; i++) [a, b] = [b, a + b];\n  return a;\n}\nconsole.log(fib(10));\n',
  java: 'public class Main {\n  public static void main(String[] args) {\n    int a = 0, b = 1;\n    for (int i = 0; i < 10; i++) { int t = a + b; a = b; b = t; }\n    System.out.println(a);\n  }\n}\n',
  cpp: '#include <iostream>\nusing namespace std;\nint main() {\n  int a = 0, b = 1;\n  for (int i = 0; i < 10; i++) { int t = a + b; a = b; b = t; }\n  cout << a << "\\n";\n  return 0;\n}\n',
  c: '#include <stdio.h>\nint main() {\n  int a = 0, b = 1;\n  for (int i = 0; i < 10; i++) { int t = a + b; a = b; b = t; }\n  printf("%d\\n", a);\n  return 0;\n}\n',
  go: 'package main\nimport "fmt"\nfunc main() {\n  a, b := 0, 1\n  for i := 0; i < 10; i++ { a, b = b, a+b }\n  fmt.Println(a)\n}\n',
  rust: 'fn main() {\n  let (mut a, mut b) = (0, 1);\n  for _ in 0..10 { let t = a + b; a = b; b = t; }\n  println!("{}", a);\n}\n',
  ruby: 'a, b = 0, 1\n10.times { a, b = b, a + b }\nputs a\n',
  php: '<?php\n$a = 0; $b = 1;\nfor ($i = 0; $i < 10; $i++) { [$a, $b] = [$b, $a + $b]; }\necho $a . "\\n";\n',
  csharp: 'using System;\nclass Program {\n  static void Main() {\n    int a = 0, b = 1;\n    for (int i = 0; i < 10; i++) { int t = a + b; a = b; b = t; }\n    Console.WriteLine(a);\n  }\n}\n',
  kotlin: 'fun main() {\n  var a = 0; var b = 1\n  repeat(10) { val t = a + b; a = b; b = t }\n  println(a)\n}\n',
  swift: 'var a = 0, b = 1\nfor _ in 0..<10 { (a, b) = (b, a + b) }\nprint(a)\n',
  sql: 'CREATE TABLE nums (n INT);\nINSERT INTO nums VALUES (1), (2), (3);\nSELECT SUM(n) AS total FROM nums;\n',
};

const ENTRY_FILE: Record<Language, string> = {
  python: 'main.py',
  javascript: 'main.js',
  typescript: 'main.ts',
  java: 'Main.java',
  cpp: 'main.cpp',
  c: 'main.c',
  go: 'main.go',
  rust: 'main.rs',
  ruby: 'main.rb',
  php: 'main.php',
  csharp: 'Program.cs',
  kotlin: 'Main.kt',
  swift: 'main.swift',
  sql: 'query.sql',
};

export function CompareView({ theme = 'dark' }: { theme?: 'dark' | 'light' }) {
  const [leftLang, setLeftLang] = useState<Language>('python');
  const [rightLang, setRightLang] = useState<Language>('cpp');
  const [leftCode, setLeftCode] = useState(DEFAULT_SNIPPETS.python);
  const [rightCode, setRightCode] = useState(DEFAULT_SNIPPETS.cpp);
  const [leftRes, setLeftRes] = useState<ExecutionResult | null>(null);
  const [rightRes, setRightRes] = useState<ExecutionResult | null>(null);
  const [running, setRunning] = useState(false);

  const runBoth = async () => {
    setRunning(true);
    try {
      const [l, r] = await Promise.all([
        apiFetch<ExecutionResult>('/execute', {
          method: 'POST',
          body: JSON.stringify({
            language: leftLang,
            files: [{ path: ENTRY_FILE[leftLang], content: leftCode }],
          }),
        }),
        apiFetch<ExecutionResult>('/execute', {
          method: 'POST',
          body: JSON.stringify({
            language: rightLang,
            files: [{ path: ENTRY_FILE[rightLang], content: rightCode }],
          }),
        }),
      ]);
      setLeftRes(l);
      setRightRes(r);
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="flex flex-col h-full bg-slate-950">
      <div className="flex items-center justify-between px-4 py-2.5 bg-slate-900 border-b border-slate-800">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-200">
          <ArrowLeftRight className="w-4 h-4 text-indigo-400" />
          <span>Side-by-Side Language Comparison</span>
        </div>
        <button
          onClick={runBoth}
          disabled={running}
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white rounded"
        >
          <Play className="w-3.5 h-3.5" />
          {running ? 'Running Both...' : 'Run Both'}
        </button>
      </div>

      <div className="flex-1 grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-slate-800 overflow-hidden">
        {[
          {
            lang: leftLang,
            setLang: (l: Language) => {
              setLeftLang(l);
              setLeftCode(DEFAULT_SNIPPETS[l]);
            },
            code: leftCode,
            setCode: setLeftCode,
            res: leftRes,
          },
          {
            lang: rightLang,
            setLang: (l: Language) => {
              setRightLang(l);
              setRightCode(DEFAULT_SNIPPETS[l]);
            },
            code: rightCode,
            setCode: setRightCode,
            res: rightRes,
          },
        ].map((pane, idx) => (
          <div key={idx} className="flex flex-col h-full overflow-hidden">
            <div className="px-3 py-2 bg-slate-900/60 border-b border-slate-800 flex items-center justify-between">
              <select
                value={pane.lang}
                onChange={(e) => pane.setLang(e.target.value as Language)}
                className="bg-slate-800 text-slate-100 text-xs px-2.5 py-1 rounded border border-slate-700"
              >
                {(Object.keys(LANGUAGE_LABELS) as Language[]).map((l) => (
                  <option key={l} value={l}>
                    {LANGUAGE_LABELS[l]}
                  </option>
                ))}
              </select>
              {pane.res && (
                <span className="text-xs text-slate-400">
                  {pane.res.runtimeMs} ms · exit {pane.res.exitCode}
                </span>
              )}
            </div>
            <div className="flex-1 min-h-0">
              <Editor
                height="100%"
                theme={theme === 'dark' ? 'vs-dark' : 'light'}
                language={pane.lang}
                value={pane.code}
                onChange={(v) => pane.setCode(v || '')}
                options={{ minimap: { enabled: false }, fontSize: 13 }}
              />
            </div>
            <div className="h-28 p-2.5 bg-slate-900 border-t border-slate-800 font-mono text-xs overflow-y-auto">
              {pane.res ? (
                <>
                  {pane.res.stdout && <pre className="text-emerald-300">{pane.res.stdout}</pre>}
                  {pane.res.stderr && <pre className="text-rose-300">{pane.res.stderr}</pre>}
                </>
              ) : (
                <span className="text-slate-500">Output will appear here...</span>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
