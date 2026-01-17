import { Router, Request, Response } from 'express';
import { CollaborationService } from '../services/collaborationService';
import { authenticateToken } from '../middleware/auth';
import { body, param, query, validationResult } from 'express-validator';

const router = Router();
const collaborationService = new CollaborationService();

// Validation middleware
const validateComment = [
  body('content')
    .isLength({ min: 1, max: 2000 })
    .withMessage('Content must be between 1 and 2000 characters'),
  body('element_id')
    .optional()
    .isString()
    .withMessage('Element ID must be a string'),
  body('element_type')
    .optional()
    .isString()
    .withMessage('Element type must be a string'),
  body('position_x')
    .optional()
    .isFloat()
    .withMessage('Position X must be a number'),
  body('position_y')
    .optional()
    .isFloat()
    .withMessage('Position Y must be a number'),
];

const validateCommentUpdate = [
  body('content')
    .optional()
    .isLength({ min: 1, max: 2000 })
    .withMessage('Content must be between 1 and 2000 characters'),
  body('status')
    .optional()
    .isIn(['active', 'resolved', 'deleted'])
    .withMessage('Status must be active, resolved, or deleted'),
];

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
 * @route POST /api/v1/assets/:assetId/comments
 * @desc Create a new comment on an asset
 * @access Private
 */
router.post(
  '/assets/:assetId/comments',
  authenticateToken,
  [
    param('assetId').isUUID().withMessage('Asset ID must be a valid UUID'),
    ...validateComment
  ],
  handleValidationErrors,
  async (req: Request, res: Response) => {
    try {
      const { assetId } = req.params;
      const userId = (req as any).user.id;
      const { content, element_id, element_type, position_x, position_y } = req.body;

      const comment = await collaborationService.createComment({
        asset_id: assetId,
        user_id: userId,
        content,
        element_id,
        element_type,
        position_x,
        position_y
      });

      res.status(201).json({
        success: true,
        message: 'Comment created successfully',
        data: comment
      });
    } catch (error) {
      console.error('Error creating comment:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to create comment',
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }
);

/**
 * @route GET /api/v1/assets/:assetId/comments
 * @desc Get all comments for an asset
 * @access Private
 */
router.get(
  '/assets/:assetId/comments',
  authenticateToken,
  [param('assetId').isUUID().withMessage('Asset ID must be a valid UUID')],
  handleValidationErrors,
  async (req: Request, res: Response) => {
    try {
      const { assetId } = req.params;
      const comments = await collaborationService.getAssetComments(assetId);

      res.json({
        success: true,
        message: 'Comments retrieved successfully',
        data: comments
      });
    } catch (error) {
      console.error('Error fetching comments:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to fetch comments',
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }
);

/**
 * @route GET /api/v1/assets/:assetId/elements/:elementId/comments
 * @desc Get comments for a specific element
 * @access Private
 */
router.get(
  '/assets/:assetId/elements/:elementId/comments',
  authenticateToken,
  [
    param('assetId').isUUID().withMessage('Asset ID must be a valid UUID'),
    param('elementId').isString().withMessage('Element ID must be a string')
  ],
  handleValidationErrors,
  async (req: Request, res: Response) => {
    try {
      const { assetId, elementId } = req.params;
      const comments = await collaborationService.getElementComments(assetId, elementId);

      res.json({
        success: true,
        message: 'Element comments retrieved successfully',
        data: comments
      });
    } catch (error) {
      console.error('Error fetching element comments:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to fetch element comments',
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }
);

/**
 * @route POST /api/v1/comments/:commentId/reply
 * @desc Reply to a comment
 * @access Private
 */
router.post(
  '/comments/:commentId/reply',
  authenticateToken,
  [
    param('commentId').isUUID().withMessage('Comment ID must be a valid UUID'),
    body('asset_id').isUUID().withMessage('Asset ID must be a valid UUID'),
    ...validateComment
  ],
  handleValidationErrors,
  async (req: Request, res: Response) => {
    try {
      const { commentId } = req.params;
      const userId = (req as any).user.id;
      const { asset_id, content, element_id, element_type, position_x, position_y } = req.body;

      const reply = await collaborationService.replyToComment(commentId, {
        asset_id,
        user_id: userId,
        content,
        element_id,
        element_type,
        position_x,
        position_y
      });

      res.status(201).json({
        success: true,
        message: 'Reply created successfully',
        data: reply
      });
    } catch (error) {
      console.error('Error creating reply:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to create reply',
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }
);

/**
 * @route PUT /api/v1/comments/:commentId
 * @desc Update a comment
 * @access Private
 */
router.put(
  '/comments/:commentId',
  authenticateToken,
  [
    param('commentId').isUUID().withMessage('Comment ID must be a valid UUID'),
    ...validateCommentUpdate
  ],
  handleValidationErrors,
  async (req: Request, res: Response) => {
    try {
      const { commentId } = req.params;
      const userId = (req as any).user.id;
      const updateData = req.body;

      const comment = await collaborationService.updateComment(commentId, userId, updateData);

      res.json({
        success: true,
        message: 'Comment updated successfully',
        data: comment
      });
    } catch (error) {
      console.error('Error updating comment:', error);
      const statusCode = error instanceof Error && error.message.includes('Unauthorized') ? 403 : 500;
      res.status(statusCode).json({
        success: false,
        message: 'Failed to update comment',
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }
);

/**
 * @route DELETE /api/v1/comments/:commentId
 * @desc Delete a comment
 * @access Private
 */
router.delete(
  '/comments/:commentId',
  authenticateToken,
  [param('commentId').isUUID().withMessage('Comment ID must be a valid UUID')],
  handleValidationErrors,
  async (req: Request, res: Response) => {
    try {
      const { commentId } = req.params;
      const userId = (req as any).user.id;

      await collaborationService.deleteComment(commentId, userId);

      res.json({
        success: true,
        message: 'Comment deleted successfully'
      });
    } catch (error) {
      console.error('Error deleting comment:', error);
      const statusCode = error instanceof Error && error.message.includes('Unauthorized') ? 403 : 500;
      res.status(statusCode).json({
        success: false,
        message: 'Failed to delete comment',
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }
);

/**
 * @route PUT /api/v1/comments/:commentId/resolve
 * @desc Resolve a comment
 * @access Private
 */
router.put(
  '/comments/:commentId/resolve',
  authenticateToken,
  [param('commentId').isUUID().withMessage('Comment ID must be a valid UUID')],
  handleValidationErrors,
  async (req: Request, res: Response) => {
    try {
      const { commentId } = req.params;
      const userId = (req as any).user.id;

      const comment = await collaborationService.resolveComment(commentId, userId);

      res.json({
        success: true,
        message: 'Comment resolved successfully',
        data: comment
      });
    } catch (error) {
      console.error('Error resolving comment:', error);
      const statusCode = error instanceof Error && error.message.includes('Unauthorized') ? 403 : 500;
      res.status(statusCode).json({
        success: false,
        message: 'Failed to resolve comment',
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }
);

export default router;