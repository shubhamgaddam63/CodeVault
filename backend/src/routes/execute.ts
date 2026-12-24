import { Router } from 'express';
import { executeCode } from '../services/executor';
import { optionalAuth } from '../middleware/auth';

const router = Router();

router.post('/', optionalAuth, async (req, res) => {
  const { language, files, stdin, entryFile } = req.body as {
    language?: string;
    files?: { path: string; content: string }[];
    stdin?: string;
    entryFile?: string;
  };

  if (
    typeof language !== 'string' ||
    !language.trim() ||
    !Array.isArray(files) ||
    files.length === 0 ||
    files.some((f) => !f || typeof f.path !== 'string' || !f.path.trim() || typeof f.content !== 'string')
  ) {
    res.status(400).json({ error: 'language and non-empty files array with valid path and content are required' });
    return;
  }

  try {
    const result = await executeCode({ language: language.trim(), files, stdin, entryFile });
    res.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Execution failed';
    const isClientError = message.startsWith('Invalid file path') || message.startsWith('Path traversal detected');
    res.status(isClientError ? 400 : 500).json({ error: message });
  }
});

export default router;
