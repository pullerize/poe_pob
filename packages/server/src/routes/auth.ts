import { Router } from 'express';
import { prisma } from '../index';

export const authRouter = Router();

// Get current user
authRouter.get('/me', async (req, res) => {
  const userId = (req.session as { userId?: string }).userId;

  if (!userId) {
    return res.status(401).json({ error: 'Not authenticated' });
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        email: true,
        avatar: true,
        provider: true,
        createdAt: true,
      },
    });

    if (!user) {
      return res.status(401).json({ error: 'User not found' });
    }

    return res.json({ user });
  } catch (error) {
    console.error('Error fetching user:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// Logout
authRouter.post('/logout', (req, res) => {
  req.session.destroy((err) => {
    if (err) {
      console.error('Error destroying session:', err);
      return res.status(500).json({ error: 'Failed to logout' });
    }
    res.clearCookie('connect.sid');
    return res.json({ success: true });
  });
});

// OAuth routes will be added with Passport.js configuration
// For now, a simple development login endpoint

if (process.env.NODE_ENV === 'development') {
  // Development-only: Create a test user and login
  authRouter.post('/dev-login', async (req, res) => {
    try {
      const user = await prisma.user.upsert({
        where: {
          provider_providerId: {
            provider: 'dev',
            providerId: 'dev-user',
          },
        },
        update: {},
        create: {
          name: 'Dev User',
          email: 'dev@example.com',
          provider: 'dev',
          providerId: 'dev-user',
        },
      });

      (req.session as { userId?: string }).userId = user.id;

      return res.json({
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          avatar: user.avatar,
          provider: user.provider,
        },
      });
    } catch (error) {
      console.error('Dev login error:', error);
      return res.status(500).json({ error: 'Failed to create dev user' });
    }
  });
}
