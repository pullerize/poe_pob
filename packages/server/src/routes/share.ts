import { Router } from 'express';
import { prisma } from '../index';

export const shareRouter = Router();

// Get shared build by code (public)
shareRouter.get('/:code', async (req, res) => {
  try {
    const build = await prisma.build.findUnique({
      where: { shareCode: req.params.code },
      select: {
        id: true,
        name: true,
        class: true,
        ascendancy: true,
        level: true,
        data: true,
        isPublic: true,
        views: true,
        createdAt: true,
        updatedAt: true,
        user: {
          select: {
            id: true,
            name: true,
            avatar: true,
          },
        },
      },
    });

    if (!build) {
      return res.status(404).json({ error: 'Build not found' });
    }

    // Check if build is public or user is owner
    const userId = (req.session as { userId?: string }).userId;
    if (!build.isPublic && build.user.id !== userId) {
      return res.status(403).json({ error: 'Build is private' });
    }

    // Increment view count (don't await, fire and forget)
    prisma.build.update({
      where: { shareCode: req.params.code },
      data: { views: { increment: 1 } },
    }).catch(console.error);

    return res.json({ build });
  } catch (error) {
    console.error('Error fetching shared build:', error);
    return res.status(500).json({ error: 'Failed to fetch build' });
  }
});

// Import PoB share code (base64 + zlib compressed XML)
shareRouter.post('/import/pob', async (req, res) => {
  try {
    const { code } = req.body;

    if (!code || typeof code !== 'string') {
      return res.status(400).json({ error: 'Share code is required' });
    }

    // TODO: Implement PoB share code decoding
    // 1. base64 decode
    // 2. zlib inflate
    // 3. Parse XML
    // 4. Convert to our build format

    // For now, return a placeholder
    return res.json({
      message: 'PoB import not yet implemented',
      // build: convertedBuild,
    });
  } catch (error) {
    console.error('Error importing PoB build:', error);
    return res.status(500).json({ error: 'Failed to import build' });
  }
});

// Export as PoB share code
shareRouter.get('/export/pob/:id', async (req, res) => {
  try {
    const userId = (req.session as { userId?: string }).userId;

    const build = await prisma.build.findFirst({
      where: {
        id: req.params.id,
        OR: [
          { userId: userId || '' },
          { isPublic: true },
        ],
      },
    });

    if (!build) {
      return res.status(404).json({ error: 'Build not found' });
    }

    // TODO: Implement PoB share code encoding
    // 1. Convert our build format to PoB XML
    // 2. zlib deflate
    // 3. base64 encode

    return res.json({
      message: 'PoB export not yet implemented',
      // code: pobShareCode,
    });
  } catch (error) {
    console.error('Error exporting PoB build:', error);
    return res.status(500).json({ error: 'Failed to export build' });
  }
});
