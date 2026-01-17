import express from 'express';
import passport from '../config/passport';
import { generateTokenPair, verifyRefreshToken } from '../utils/jwt';
import { authenticateToken } from '../middleware/auth';
import User from '../models/User';

const router = express.Router();

/**
 * GET /api/v1/auth/me
 * Get current user profile
 */
router.get('/me', authenticateToken, async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        error: {
          message: 'User not found',
          code: 'USER_NOT_FOUND',
        },
      });
    }

    res.json({
      user: {
        id: req.user.id,
        email: req.user.email,
        name: req.user.name,
        avatar_url: req.user.avatar_url,
        role: req.user.role,
        club_id: req.user.club_id,
        is_active: req.user.is_active,
        last_login: req.user.last_login,
        created_at: req.user.created_at,
      },
    });
  } catch (error) {
    console.error('Get user profile error:', error);
    res.status(500).json({
      error: {
        message: 'Failed to get user profile',
        code: 'PROFILE_ERROR',
      },
    });
  }
});

/**
 * POST /api/v1/auth/refresh
 * Refresh access token using refresh token
 */
router.post('/refresh', async (req, res) => {
  try {
    const { refreshToken } = req.body;
    
    if (!refreshToken) {
      return res.status(400).json({
        error: {
          message: 'Refresh token required',
          code: 'MISSING_REFRESH_TOKEN',
        },
      });
    }

    // Verify refresh token
    const decoded = verifyRefreshToken(refreshToken);
    
    // Get user from database
    const user = await User.findByPk(decoded.userId);
    
    if (!user || !user.is_active) {
      return res.status(401).json({
        error: {
          message: 'Invalid or inactive user',
          code: 'INVALID_USER',
        },
      });
    }

    // Generate new token pair
    const tokens = generateTokenPair({
      userId: user.id,
      email: user.email,
      role: user.role,
      clubId: user.club_id || undefined,
    });

    res.json({
      message: 'Token refreshed successfully',
      ...tokens,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        avatar_url: user.avatar_url,
        role: user.role,
        club_id: user.club_id,
      },
    });
  } catch (error) {
    console.error('Token refresh error:', error);
    
    let message = 'Token refresh failed';
    let code = 'REFRESH_FAILED';
    
    if (error instanceof Error) {
      if (error.message === 'Refresh token expired') {
        message = 'Refresh token expired';
        code = 'REFRESH_TOKEN_EXPIRED';
      } else if (error.message === 'Invalid refresh token') {
        message = 'Invalid refresh token';
        code = 'INVALID_REFRESH_TOKEN';
      }
    }
    
    res.status(401).json({
      error: {
        message,
        code,
      },
    });
  }
});

/**
 * POST /api/v1/auth/logout
 * Logout user (client should discard tokens)
 */
router.post('/logout', authenticateToken, async (req, res) => {
  try {
    // In a production system, you might want to blacklist the token
    // For now, we'll just return success and let the client handle token removal
    
    res.json({
      message: 'Logged out successfully',
    });
  } catch (error) {
    console.error('Logout error:', error);
    res.status(500).json({
      error: {
        message: 'Logout failed',
        code: 'LOGOUT_FAILED',
      },
    });
  }
});

// Google OAuth routes
/**
 * GET /api/v1/auth/google
 * Initiate Google OAuth flow
 */
router.get('/google', passport.authenticate('google', {
  scope: ['profile', 'email'],
}));

/**
 * GET /api/v1/auth/google/callback
 * Google OAuth callback
 */
router.get('/google/callback', 
  passport.authenticate('google', { session: false }),
  async (req, res) => {
    try {
      const user = req.user as User;
      
      if (!user) {
        return res.redirect(`${process.env.FRONTEND_URL || 'http://localhost:3000'}/auth/error?message=Authentication failed`);
      }

      // Generate JWT tokens
      const tokens = generateTokenPair({
        userId: user.id,
        email: user.email,
        role: user.role,
        clubId: user.club_id || undefined,
      });

      // Redirect to frontend with tokens
      const redirectUrl = new URL(`${process.env.FRONTEND_URL || 'http://localhost:3000'}/auth/callback`);
      redirectUrl.searchParams.set('accessToken', tokens.accessToken);
      redirectUrl.searchParams.set('refreshToken', tokens.refreshToken);
      redirectUrl.searchParams.set('expiresIn', tokens.expiresIn);

      res.redirect(redirectUrl.toString());
    } catch (error) {
      console.error('Google OAuth callback error:', error);
      res.redirect(`${process.env.FRONTEND_URL || 'http://localhost:3000'}/auth/error?message=Authentication failed`);
    }
  }
);

// Microsoft OAuth routes
/**
 * GET /api/v1/auth/microsoft
 * Initiate Microsoft OAuth flow
 */
router.get('/microsoft', passport.authenticate('microsoft', {
  scope: ['user.read'],
}));

/**
 * GET /api/v1/auth/microsoft/callback
 * Microsoft OAuth callback
 */
router.get('/microsoft/callback',
  passport.authenticate('microsoft', { session: false }),
  async (req, res) => {
    try {
      const user = req.user as User;
      
      if (!user) {
        return res.redirect(`${process.env.FRONTEND_URL || 'http://localhost:3000'}/auth/error?message=Authentication failed`);
      }

      // Generate JWT tokens
      const tokens = generateTokenPair({
        userId: user.id,
        email: user.email,
        role: user.role,
        clubId: user.club_id || undefined,
      });

      // Redirect to frontend with tokens
      const redirectUrl = new URL(`${process.env.FRONTEND_URL || 'http://localhost:3000'}/auth/callback`);
      redirectUrl.searchParams.set('accessToken', tokens.accessToken);
      redirectUrl.searchParams.set('refreshToken', tokens.refreshToken);
      redirectUrl.searchParams.set('expiresIn', tokens.expiresIn);

      res.redirect(redirectUrl.toString());
    } catch (error) {
      console.error('Microsoft OAuth callback error:', error);
      res.redirect(`${process.env.FRONTEND_URL || 'http://localhost:3000'}/auth/error?message=Authentication failed`);
    }
  }
);

/**
 * GET /api/v1/auth/providers
 * Get available OAuth providers
 */
router.get('/providers', (req, res) => {
  const providers = [];
  
  if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
    providers.push({
      name: 'google',
      displayName: 'Google',
      authUrl: '/api/v1/auth/google',
    });
  }
  
  if (process.env.MICROSOFT_CLIENT_ID && process.env.MICROSOFT_CLIENT_SECRET) {
    providers.push({
      name: 'microsoft',
      displayName: 'Microsoft',
      authUrl: '/api/v1/auth/microsoft',
    });
  }
  
  res.json({
    providers,
    message: providers.length > 0 ? 'OAuth providers available' : 'No OAuth providers configured',
  });
});

export default router;