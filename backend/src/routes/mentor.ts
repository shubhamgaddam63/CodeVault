import { Router } from 'express';
import { optionalAuth } from '../middleware/auth';

const router = Router();

interface MentorRequest {
  language?: string;
  files?: { path: string; content: string }[];
  stderr?: string;
  lessonDescription?: string;
  mode?: 'explain_error' | 'hint';
}

router.post('/explain', optionalAuth, async (req, res) => {
  const { language = 'python', files = [], stderr = '', lessonDescription = '', mode = 'explain_error' } =
    req.body as MentorRequest;

  const safeFiles = Array.isArray(files) ? files : [];
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (apiKey) {
    try {
      const codeSnippet = safeFiles
        .slice(0, 3)
        .map((f) => `--- ${f.path} ---\n${String(f.content ?? '').slice(0, 2000)}`)
        .join('\n\n');

      const prompt =
        mode === 'hint'
          ? `You are a concise, Socratic coding mentor for students. Give a helpful 2-3 sentence hint for this ${language} problem without giving away the full solution.\n\nProblem: ${lessonDescription}\n\nStudent code:\n${codeSnippet}`
          : `You are a concise coding mentor. Explain this ${language} error in plain English in 2-4 sentences and suggest how to fix it without rewriting the whole program.\n\nError:\n${stderr.slice(0, 1500)}\n\nCode:\n${codeSnippet}`;

      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
          }),
        }
      );

      if (response.ok) {
        const data = (await response.json()) as {
          candidates?: { content?: { parts?: { text?: string }[] } }[];
        };
        const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
        if (text) {
          res.json({ advice: text.trim(), source: 'gemini' });
          return;
        }
      }
    } catch {
      // Fall through to rule-based mentor
    }
  }

  const advice = buildFallbackAdvice(mode, language, stderr, lessonDescription);
  res.json({ advice, source: 'local' });
});

function buildFallbackAdvice(
  mode: string,
  language: string,
  stderr: string,
  lessonDescription: string
): string {
  if (mode === 'hint') {
    return `Hint (${language}): Break the problem into small steps—first parse the input from stdin, then test your core logic on the smallest sample case. ${
      lessonDescription ? `Focus on: ${lessonDescription.slice(0, 140)}` : ''
    }`.trim();
  }

  const err = stderr.toLowerCase();
  if (err.includes('enoent')) {
    return 'The required local compiler/runtime is not installed on this machine. Try Python, JavaScript, TypeScript, or SQL locally, or run with Docker (Piston) / install the compiler.';
  }
  if (err.includes('syntaxerror') || err.includes('expected')) {
    return 'Syntax Error: Check for a missing parenthesis, bracket, quote, or semicolon near the line number shown in stderr.';
  }
  if (err.includes('nameerror') || err.includes('is not defined') || err.includes('cannot find symbol')) {
    return 'Undefined Symbol: A variable or function name is being used before it is declared, or there is a typo in its spelling.';
  }
  if (err.includes('indexerror') || err.includes('out of bounds')) {
    return 'Index Out of Bounds: Your loop or array access is going past the last element (remember indices are 0 to length - 1).';
  }
  if (err.includes('timed out')) {
    return 'Time Limit Exceeded: Your code took longer than 5 seconds—check for an infinite loop or a missing base case.';
  }
  return `Review the first error line in stderr (${language})—it usually points to the exact file and line number where execution failed.`;
}

export default router;
