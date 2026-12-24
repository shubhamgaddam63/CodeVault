import { Router } from 'express';
import { prisma } from '../db';
import { executeCode } from '../services/executor';
import { optionalAuth, requireAuth, AuthRequest } from '../middleware/auth';

const router = Router();

interface TestCase {
  name: string;
  stdin: string;
  expectedOutput: string;
}

// List all lessons (with user's completion status if authenticated)
router.get('/', optionalAuth, async (req: AuthRequest, res) => {
  const language = req.query.language as string | undefined;
  const lessons = await prisma.lesson.findMany({
    where: language && language !== 'all' ? { language } : undefined,
    orderBy: [{ language: 'asc' }, { order: 'asc' }],
  });

  let passedIds = new Set<string>();
  if (req.userId) {
    const subs = await prisma.submission.findMany({
      where: { userId: req.userId, passed: true },
      select: { lessonId: true },
    });
    passedIds = new Set(subs.map((s) => s.lessonId));
  }

  res.json({
    lessons: lessons.map((l) => ({
      ...l,
      starterFiles: JSON.parse(l.starterFiles),
      testCases: JSON.parse(l.testCases),
      completed: passedIds.has(l.id),
    })),
  });
});

// Evaluate lesson solution against test cases
router.post('/:id/evaluate', optionalAuth, async (req: AuthRequest, res) => {
  const lesson = await prisma.lesson.findUnique({ where: { id: String(req.params.id) } });
  if (!lesson) {
    res.status(404).json({ error: 'Lesson not found' });
    return;
  }

  const { files, entryFile } = req.body as {
    files?: { path: string; content: string }[];
    entryFile?: string;
  };
  if (!Array.isArray(files) || files.length === 0) {
    res.status(400).json({ error: 'files array is required' });
    return;
  }

  const testCases = JSON.parse(lesson.testCases) as TestCase[];
  const results = [];
  let totalRuntime = 0;

  for (const tc of testCases) {
    const exec = await executeCode({
      language: lesson.language,
      files,
      stdin: tc.stdin,
      entryFile,
    });
    totalRuntime += exec.runtimeMs;
    const actual = exec.stdout.trim();
    const expected = tc.expectedOutput.trim();
    const passed = exec.exitCode === 0 && actual === expected;
    results.push({
      name: tc.name,
      passed,
      stdin: tc.stdin,
      expectedOutput: expected,
      actualOutput: actual,
      stderr: exec.stderr,
      runtimeMs: exec.runtimeMs,
    });
  }

  const allPassed = results.every((r) => r.passed);
  if (req.userId) {
    await prisma.submission.create({
      data: {
        userId: req.userId,
        lessonId: lesson.id,
        passed: allPassed,
        runtimeMs: totalRuntime,
      },
    });
  }

  res.json({ passed: allPassed, totalRuntimeMs: totalRuntime, results });
});

// "Save to My Vault": save a lesson + user's code + notes as a workspace
router.post('/:id/save-to-vault', requireAuth, async (req: AuthRequest, res) => {
  const lesson = await prisma.lesson.findUnique({ where: { id: String(req.params.id) } });
  if (!lesson) {
    res.status(404).json({ error: 'Lesson not found' });
    return;
  }

  const { files, notes, workspaceName } = req.body as {
    files?: { path: string; content: string }[];
    notes?: string;
    workspaceName?: string;
  };

  const starterFiles = JSON.parse(lesson.starterFiles) as { path: string; content: string }[];
  const finalFiles = files && files.length > 0 ? files : starterFiles;

  const workspace = await prisma.workspace.create({
    data: {
      userId: req.userId!,
      name: workspaceName || `Lesson: ${lesson.title}`,
      description: `Saved from ${lesson.language} track (${lesson.difficulty})`,
      language: lesson.language,
      tags: JSON.stringify([lesson.language, 'lesson', lesson.difficulty.toLowerCase()]),
      notes: notes || `# ${lesson.title}\n\n${lesson.description}`,
      files: {
        create: finalFiles.map((f) => ({
          path: f.path,
          content: f.content,
          isFolder: false,
        })),
      },
    },
    include: { files: true },
  });

  res.status(201).json({ workspace });
});

export default router;
