import { Router } from 'express';
import { z } from 'zod';
import { nanoid } from 'nanoid';
import { prisma } from '../index';

export const buildsRouter = Router();

// Validation schemas
const createBuildSchema = z.object({
  name: z.string().min(1).max(100),
  class: z.string().min(1),
  ascendancy: z.string().optional(),
  level: z.number().int().min(1).max(100).default(1),
  data: z.record(z.any()),
  isPublic: z.boolean().default(false),
});

const updateBuildSchema = createBuildSchema.partial();

// Middleware to check authentication
function requireAuth(req: any, res: any, next: any) {
  const userId = req.session?.userId;
  if (!userId) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  req.userId = userId;
  next();
}

// Get user's builds
buildsRouter.get('/', requireAuth, async (req: any, res) => {
  try {
    const builds = await prisma.build.findMany({
      where: { userId: req.userId },
      select: {
        id: true,
        name: true,
        class: true,
        ascendancy: true,
        level: true,
        shareCode: true,
        isPublic: true,
        views: true,
        createdAt: true,
        updatedAt: true,
      },
      orderBy: { updatedAt: 'desc' },
    });

    return res.json({ builds });
  } catch (error) {
    console.error('Error fetching builds:', error);
    return res.status(500).json({ error: 'Failed to fetch builds' });
  }
});

// Get single build
buildsRouter.get('/:id', requireAuth, async (req: any, res) => {
  try {
    const build = await prisma.build.findFirst({
      where: {
        id: req.params.id,
        userId: req.userId,
      },
    });

    if (!build) {
      return res.status(404).json({ error: 'Build not found' });
    }

    return res.json({ build });
  } catch (error) {
    console.error('Error fetching build:', error);
    return res.status(500).json({ error: 'Failed to fetch build' });
  }
});

// Create new build
buildsRouter.post('/', requireAuth, async (req: any, res) => {
  try {
    const data = createBuildSchema.parse(req.body);

    const build = await prisma.build.create({
      data: {
        ...data,
        userId: req.userId,
        shareCode: nanoid(10),
      },
    });

    return res.status(201).json({ build });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: 'Invalid data', details: error.errors });
    }
    console.error('Error creating build:', error);
    return res.status(500).json({ error: 'Failed to create build' });
  }
});

// Update build
buildsRouter.put('/:id', requireAuth, async (req: any, res) => {
  try {
    const data = updateBuildSchema.parse(req.body);

    // Check ownership
    const existing = await prisma.build.findFirst({
      where: {
        id: req.params.id,
        userId: req.userId,
      },
    });

    if (!existing) {
      return res.status(404).json({ error: 'Build not found' });
    }

    const build = await prisma.build.update({
      where: { id: req.params.id },
      data,
    });

    return res.json({ build });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: 'Invalid data', details: error.errors });
    }
    console.error('Error updating build:', error);
    return res.status(500).json({ error: 'Failed to update build' });
  }
});

// Delete build
buildsRouter.delete('/:id', requireAuth, async (req: any, res) => {
  try {
    // Check ownership
    const existing = await prisma.build.findFirst({
      where: {
        id: req.params.id,
        userId: req.userId,
      },
    });

    if (!existing) {
      return res.status(404).json({ error: 'Build not found' });
    }

    await prisma.build.delete({
      where: { id: req.params.id },
    });

    return res.json({ success: true });
  } catch (error) {
    console.error('Error deleting build:', error);
    return res.status(500).json({ error: 'Failed to delete build' });
  }
});
