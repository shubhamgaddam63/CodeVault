import { Router } from 'express';
import crypto from 'crypto';
import { prisma } from '../db';
import { requireAuth, AuthRequest } from '../middleware/auth';

const router = Router();

// Public share link (read-only)
router.get('/share/:token', async (req, res) => {
  const workspace = await prisma.workspace.findUnique({
    where: { shareToken: String(req.params.token) },
    include: {
      files: { orderBy: { path: 'asc' } },
      user: { select: { name: true } },
    },
  });
  if (!workspace || !workspace.isPublic) {
    res.status(404).json({ error: 'Shared workspace not found' });
    return;
  }
  res.json({ workspace });
});

// Fork a public shared workspace or template into user's vault
router.post('/fork/:id', requireAuth, async (req: AuthRequest, res) => {
  const source = await prisma.workspace.findUnique({
    where: { id: String(req.params.id) },
    include: { files: true },
  });
  if (!source || (!source.isPublic && !source.isTemplate && source.userId !== req.userId)) {
    res.status(404).json({ error: 'Workspace not found or not forkable' });
    return;
  }

  const forked = await prisma.workspace.create({
    data: {
      userId: req.userId!,
      name: `${source.name} (Fork)`,
      description: source.description,
      language: source.language,
      tags: source.tags,
      notes: source.notes,
      files: {
        create: source.files.map((f) => ({
          path: f.path,
          content: f.content,
          isFolder: f.isFolder,
        })),
      },
    },
    include: { files: true },
  });
  res.status(201).json({ workspace: forked });
});

// List templates (available to all authenticated users)
router.get('/templates', requireAuth, async (_req, res) => {
  const templates = await prisma.workspace.findMany({
    where: { isTemplate: true },
    include: { files: true },
    orderBy: { updatedAt: 'desc' },
  });
  res.json({ templates });
});

// List user's workspaces with optional search & language filter
router.get('/', requireAuth, async (req: AuthRequest, res) => {
  const q = (req.query.q as string | undefined)?.trim().toLowerCase();
  const language = (req.query.language as string | undefined)?.trim();

  const workspaces = await prisma.workspace.findMany({
    where: {
      userId: req.userId,
      ...(language && language !== 'all' ? { language } : {}),
    },
    include: { files: { orderBy: { path: 'asc' } } },
    orderBy: { updatedAt: 'desc' },
  });

  const filtered = q
    ? workspaces.filter((w) => {
        const inMeta =
          w.name.toLowerCase().includes(q) ||
          w.description.toLowerCase().includes(q) ||
          w.tags.toLowerCase().includes(q) ||
          w.notes.toLowerCase().includes(q);
        const inFiles = w.files.some(
          (f) => f.path.toLowerCase().includes(q) || f.content.toLowerCase().includes(q)
        );
        return inMeta || inFiles;
      })
    : workspaces;

  res.json({ workspaces: filtered });
});

// Create workspace
router.post('/', requireAuth, async (req: AuthRequest, res) => {
  const { name, description, language, tags, notes, isTemplate, files } = req.body as {
    name?: string;
    description?: string;
    language?: string;
    tags?: string[];
    notes?: string;
    isTemplate?: boolean;
    files?: { path: string; content: string; isFolder?: boolean }[];
  };

  if (typeof name !== 'string' || !name.trim()) {
    res.status(400).json({ error: 'Workspace name is required' });
    return;
  }
  if (tags !== undefined && !Array.isArray(tags)) {
    res.status(400).json({ error: 'tags must be an array of strings' });
    return;
  }
  if (
    files !== undefined &&
    (!Array.isArray(files) || files.some((f) => !f || typeof f.path !== 'string' || !f.path.trim()))
  ) {
    res.status(400).json({ error: 'files must be an array with valid path strings' });
    return;
  }

  const workspace = await prisma.workspace.create({
    data: {
      userId: req.userId!,
      name: name.trim(),
      description: description || '',
      language: language || 'python',
      tags: JSON.stringify(tags || []),
      notes: notes || '',
      isTemplate: Boolean(isTemplate),
      files: {
        create: (files && files.length > 0
          ? files
          : [{ path: 'main.py', content: 'print("Hello, CodeVault!")\n', isFolder: false }]
        ).map((f) => ({
          path: f.path,
          content: f.content || '',
          isFolder: Boolean(f.isFolder),
        })),
      },
    },
    include: { files: { orderBy: { path: 'asc' } } },
  });

  res.status(201).json({ workspace });
});

// Export workspace + files as downloadable JSON
router.get('/:id/export', requireAuth, async (req: AuthRequest, res) => {
  const workspace = await prisma.workspace.findFirst({
    where: { id: String(req.params.id), userId: req.userId },
    include: { files: { orderBy: { path: 'asc' } } },
  });
  if (!workspace) {
    res.status(404).json({ error: 'Workspace not found' });
    return;
  }

  const safeFilename = workspace.name.replace(/[^a-z0-9_-]+/gi, '-').replace(/^-|-$/g, '') || 'workspace';
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${safeFilename}.json"`);
  res.send(
    JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        workspace: {
          id: workspace.id,
          name: workspace.name,
          description: workspace.description,
          language: workspace.language,
          tags: JSON.parse(workspace.tags || '[]'),
          notes: workspace.notes,
          createdAt: workspace.createdAt,
          updatedAt: workspace.updatedAt,
          files: workspace.files.map((f) => ({
            path: f.path,
            content: f.content,
            isFolder: f.isFolder,
          })),
        },
      },
      null,
      2
    )
  );
});

// Get single workspace
router.get('/:id', requireAuth, async (req: AuthRequest, res) => {
  const workspace = await prisma.workspace.findFirst({
    where: { id: String(req.params.id), userId: req.userId },
    include: { files: { orderBy: { path: 'asc' } } },
  });
  if (!workspace) {
    res.status(404).json({ error: 'Workspace not found' });
    return;
  }
  res.json({ workspace });
});

// Update workspace metadata & share settings
router.patch('/:id', requireAuth, async (req: AuthRequest, res) => {
  const existing = await prisma.workspace.findFirst({
    where: { id: String(req.params.id), userId: req.userId },
  });
  if (!existing) {
    res.status(404).json({ error: 'Workspace not found' });
    return;
  }

  const { name, description, language, tags, notes, isTemplate, isPublic } = req.body as {
    name?: string;
    description?: string;
    language?: string;
    tags?: string[];
    notes?: string;
    isTemplate?: boolean;
    isPublic?: boolean;
  };

  if (name !== undefined && (typeof name !== 'string' || !name.trim())) {
    res.status(400).json({ error: 'Workspace name cannot be empty' });
    return;
  }
  if (tags !== undefined && !Array.isArray(tags)) {
    res.status(400).json({ error: 'tags must be an array of strings' });
    return;
  }

  let shareToken = existing.shareToken;
  if (isPublic === true && !shareToken) {
    shareToken = crypto.randomBytes(10).toString('hex');
  }

  const workspace = await prisma.workspace.update({
    where: { id: existing.id },
    data: {
      ...(name !== undefined ? { name: name.trim() } : {}),
      ...(description !== undefined ? { description } : {}),
      ...(language !== undefined ? { language } : {}),
      ...(tags !== undefined ? { tags: JSON.stringify(tags) } : {}),
      ...(notes !== undefined ? { notes } : {}),
      ...(isTemplate !== undefined ? { isTemplate } : {}),
      ...(isPublic !== undefined ? { isPublic, shareToken } : {}),
    },
    include: { files: { orderBy: { path: 'asc' } } },
  });

  res.json({ workspace });
});

// Upsert a file or folder in workspace
router.put('/:id/files', requireAuth, async (req: AuthRequest, res) => {
  const existing = await prisma.workspace.findFirst({
    where: { id: String(req.params.id), userId: req.userId },
  });
  if (!existing) {
    res.status(404).json({ error: 'Workspace not found' });
    return;
  }

  const { path: filePath, content, isFolder } = req.body as {
    path?: string;
    content?: string;
    isFolder?: boolean;
  };
  if (typeof filePath !== 'string' || !filePath.trim()) {
    res.status(400).json({ error: 'File path is required' });
    return;
  }

  const file = await prisma.workspaceFile.upsert({
    where: { workspaceId_path: { workspaceId: existing.id, path: filePath } },
    update: { content: content ?? '', isFolder: Boolean(isFolder) },
    create: { workspaceId: existing.id, path: filePath, content: content ?? '', isFolder: Boolean(isFolder) },
  });

  res.json({ file });
});

// Delete a file or folder (and children if folder)
router.delete('/:id/files', requireAuth, async (req: AuthRequest, res) => {
  const existing = await prisma.workspace.findFirst({
    where: { id: String(req.params.id), userId: req.userId },
  });
  if (!existing) {
    res.status(404).json({ error: 'Workspace not found' });
    return;
  }

  const filePath = req.query.path as string | undefined;
  if (!filePath) {
    res.status(400).json({ error: 'path query param is required' });
    return;
  }

  await prisma.workspaceFile.deleteMany({
    where: {
      workspaceId: existing.id,
      OR: [{ path: filePath }, { path: { startsWith: `${filePath}/` } }],
    },
  });

  res.json({ ok: true });
});

// Delete workspace
router.delete('/:id', requireAuth, async (req: AuthRequest, res) => {
  const existing = await prisma.workspace.findFirst({
    where: { id: String(req.params.id), userId: req.userId },
  });
  if (!existing) {
    res.status(404).json({ error: 'Workspace not found' });
    return;
  }

  await prisma.workspace.delete({ where: { id: existing.id } });
  res.json({ ok: true });
});

export default router;
