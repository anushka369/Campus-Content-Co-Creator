import { Router, Request, Response } from 'express';
import { CollaborationService } from '../services/collaborationService';
import { authenticateToken } from '../middleware/auth';
import { param, query, validationResult } from 'express-validator';

const router = Router();
const collaborationService = new CollaborationService();

// Error handling middleware
const handleValidationErrors = (req: Request, res: Response, next: any) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors: errors.array()
    });
  }
  next();
};

/**
 * @route GET /api/v1/notifications
 * @desc Get notifications for the authenticated user
 * @access Private
 */
router.get(
  '/',
  authenticateToken,
  [
    query('limit')
      .optional()
      .isInt({ min: 1, max: 100 })
      .withMessage('Limit must be between 1 and 100'),
    query('offset')
      .optional()
      .isInt({ min: 0 })
      .withMessage('Offset must be a non-negative integer')
  ],
  handleValidationErrors,
  async (req: Request, res: Response) => {
    try {
      const userId = (req as any).user.id;
      const limit = parseInt(req.query.limit as string) || 50;
      const offset = parseInt(req.query.offset as string) || 0;

      const result = await collaborationService.getUserNotifications(userId, limit, offset);

      res.json({
        success: true,
        message: 'Notifications retrieved successfully',
        data: {
          notifications: result.notifications,
          pagination: {
            total: result.total,
            limit,
            offset,
            hasMore: offset + limit < result.total
          },
          unreadCount: result.unreadCount
        }
      });
    } catch (error) {
      console.error('Error fetching notifications:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to fetch notifications',
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }
);

/**
 * @route PUT /api/v1/notifications/:notificationId/read
 * @desc Mark a notification as read
 * @access Private
 */
router.put(
  '/:notificationId/read',
  authenticateToken,
  [param('notificationId').isUUID().withMessage('Notification ID must be a valid UUID')],
  handleValidationErrors,
  async (req: Request, res: Response) => {
    try {
      const { notificationId } = req.params;
      const userId = (req as any).user.id;

      await collaborationService.markNotificationAsRead(notificationId, userId);

      res.json({
        success: true,
        message: 'Notification marked as read'
      });
    } catch (error) {
      console.error('Error marking notification as read:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to mark notification as read',
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }
);

/**
 * @route PUT /api/v1/notifications/read-all
 * @desc Mark all notifications as read for the authenticated user
 * @access Private
 */
router.put(
  '/read-all',
  authenticateToken,
  async (req: Request, res: Response) => {
    try {
      const userId = (req as any).user.id;

      await collaborationService.markAllNotificationsAsRead(userId);

      res.json({
        success: true,
        message: 'All notifications marked as read'
      });
    } catch (error) {
      console.error('Error marking all notifications as read:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to mark all notifications as read',
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }
);

/**
 * @route GET /api/v1/notifications/unread-count
 * @desc Get unread notification count for the authenticated user
 * @access Private
 */
router.get(
  '/unread-count',
  authenticateToken,
  async (req: Request, res: Response) => {
    try {
      const userId = (req as any).user.id;
      const result = await collaborationService.getUserNotifications(userId, 1, 0);

      res.json({
        success: true,
        message: 'Unread count retrieved successfully',
        data: {
          unreadCount: result.unreadCount
        }
      });
    } catch (error) {
      console.error('Error fetching unread count:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to fetch unread count',
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }
);

export default router;