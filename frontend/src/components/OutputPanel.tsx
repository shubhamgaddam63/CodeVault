import { Terminal, CheckCircle2, XCircle, Clock, Cpu, Sparkles } from 'lucide-react';
import { ExecutionResult, TestCaseResult } from '../types';

interface OutputPanelProps {
  stdin: string;
  onStdinChange: (val: string) => void;
  result: ExecutionResult | null;
  testResults: TestCaseResult[] | null;
  running: boolean;
  mentorAdvice?: string | null;
  mentorLoading?: boolean;
  onExplainError?: () => void;
}

export function OutputPanel({
  stdin,
  onStdinChange,
  result,
  testResults,
  running,
  mentorAdvice,
  mentorLoading,
  onExplainError,
}: OutputPanelProps) {
  return (
    <div className="flex flex-col h-full bg-slate-950 border-t border-slate-800">
      <div className="flex items-center justify-between px-4 py-2 bg-slate-900 border-b border-slate-800">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-300">
          <Terminal className="w-3.5 h-3.5 text-emerald-400" />
          <span>Console &amp; Execution</span>
        </div>
        {result && (
          <div className="flex items-center gap-3 text-xs text-slate-400">
            <span className="flex items-center gap-1">
              <Clock className="w-3 h-3 text-sky-400" />
              {result.runtimeMs} ms
            </span>
            {result.memoryKb > 0 && (
              <span className="flex items-center gap-1">
                <Cpu className="w-3 h-3 text-purple-400" />
                {Math.round(result.memoryKb / 1024)} MB
              </span>
            )}
            <span
              className={`px-1.5 py-0.5 rounded text-[10px] font-mono ${
                result.exitCode === 0
                  ? 'bg-emerald-500/20 text-emerald-300'
                  : 'bg-rose-500/20 text-rose-300'
              }`}
            >
              exit {result.exitCode}
            </span>
          </div>
        )}
      </div>

      <div className="flex-1 grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-slate-800 overflow-hidden">
        {/* Stdin */}
        <div className="flex flex-col p-2.5 overflow-hidden">
          <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
            Custom stdin
          </label>
          <textarea
            value={stdin}
            onChange={(e) => onStdinChange(e.target.value)}
            placeholder="Enter program input here..."
            className="flex-1 w-full bg-slate-900 border border-slate-800 rounded p-2 text-xs font-mono text-slate-200 resize-none focus:outline-none focus:border-indigo-500"
          />
        </div>

        {/* Stdout / Stderr */}
        <div className="md:col-span-2 flex flex-col p-2.5 overflow-y-auto font-mono text-xs">
          {running && <div className="text-amber-400 animate-pulse">Running in sandbox...</div>}

          {!running && testResults && (
            <div className="space-y-2 mb-3">
              <div className="text-[11px] font-sans font-semibold uppercase tracking-wider text-slate-400">
                Test Cases
              </div>
              {testResults.map((tc, i) => (
                <div
                  key={i}
                  className={`p-2 rounded border ${
                    tc.passed
                      ? 'bg-emerald-950/30 border-emerald-800/60'
                      : 'bg-rose-950/30 border-rose-800/60'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 font-sans font-medium text-slate-200">
                      {tc.passed ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <XCircle className="w-3.5 h-3.5 text-rose-400" />
                      )}
                      {tc.name}
                    </span>
                    <span className="text-[11px] text-slate-400">{tc.runtimeMs} ms</span>
                  </div>
                  {!tc.passed && (
                    <div className="mt-1.5 text-[11px] space-y-0.5 text-slate-300">
                      <div>
                        <span className="text-slate-500">Expected:</span> {tc.expectedOutput}
                      </div>
                      <div>
                        <span className="text-slate-500">Actual:</span> {tc.actualOutput || '(empty)'}
                      </div>
                      {tc.stderr && <div className="text-rose-400">{tc.stderr}</div>}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {!running && result && (
            <div className="space-y-2">
              {result.stdout && (
                <div>
                  <div className="text-[10px] font-sans uppercase text-slate-500 mb-0.5">stdout</div>
                  <pre className="whitespace-pre-wrap text-slate-100">{result.stdout}</pre>
                </div>
              )}
              {result.stderr && (
                <div>
                  <div className="flex items-center justify-between mb-0.5">
                    <span className="text-[10px] font-sans uppercase text-rose-400">stderr</span>
                    {onExplainError && (
                      <button
                        onClick={onExplainError}
                        disabled={mentorLoading}
                        className="flex items-center gap-1 px-2 py-0.5 text-[11px] font-sans font-medium bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white rounded"
                      >
                        <Sparkles className="w-3 h-3" />
                        {mentorLoading ? 'Analyzing...' : 'Explain Error'}
                      </button>
                    )}
                  </div>
                  <pre className="whitespace-pre-wrap text-rose-300">{result.stderr}</pre>
                </div>
              )}
              {mentorAdvice && (
                <div className="mt-2 p-2.5 rounded border border-slate-700 bg-slate-900 font-sans text-xs text-slate-200">
                  <div className="flex items-center gap-1.5 font-semibold mb-1 text-indigo-300">
                    <Sparkles className="w-3.5 h-3.5" />
                    AI Code Mentor
                  </div>
                  <p className="leading-relaxed whitespace-pre-wrap">{mentorAdvice}</p>
                </div>
              )}
              {!result.stdout && !result.stderr && (
                <div className="text-slate-500 italic">Program exited with no output.</div>
              )}
            </div>
          )}

          {!running && !result && !testResults && (
            <div className="text-slate-500 italic">Click &quot;Run&quot; to execute your code.</div>
          )}
        </div>
      </div>
    </div>
  );
}
