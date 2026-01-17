import { Router, Request, Response } from 'express';
import { ApprovalWorkflowService } from '../services/approvalWorkflowService';
import { authenticateToken } from '../middleware/auth';
import { body, param, query, validationResult } from 'express-validator';

const router = Router();
const approvalService = new ApprovalWorkflowService();

// Validation middleware
const validateVersionCreation = [
  body('content_data')
    .notEmpty()
    .withMessage('Content data is required'),
  body('changes_summary')
    .optional()
    .isLength({ max: 1000 })
    .withMessage('Changes summary must be less than 1000 characters'),
];

const validateApproval = [
  body('rejection_reason')
    .if(body('action').equals('reject'))
    .notEmpty()
    .withMessage('Rejection reason is required when rejecting'),
  body('rejection_reason')
    .optional()
    .isLength({ max: 2000 })
    .withMessage('Rejection reason must be less than 2000 characters'),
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
 * @route POST /api/v1/assets/:assetId/versions
 * @desc Create a new version of an asset
 * @access Private
 */
router.post(
  '/assets/:assetId/versions',
  authenticateToken,
  [
    param('assetId').isUUID().withMessage('Asset ID must be a valid UUID'),
    ...validateVersionCreation
  ],
  handleValidationErrors,
  async (req: Request, res: Response) => {
    try {
      const { assetId } = req.params;
      const userId = (req as any).user.id;
      const { content_data, changes_summary } = req.body;

      const version = await approvalService.createVersion({
        asset_id: assetId,
        content_data,
        changes_summary,
        created_by: userId
      });

      res.status(201).json({
        success: true,
        message: 'Version created successfully',
        data: version
      });
    } catch (error) {
      console.error('Error creating version:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to create version',
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }
);

/**
 * @route GET /api/v1/assets/:assetId/versions
 * @desc Get all versions for an asset
 * @access Private
 */
router.get(
  '/assets/:assetId/versions',
  authenticateToken,
  [param('assetId').isUUID().withMessage('Asset ID must be a valid UUID')],
  handleValidationErrors,
  async (req: Request, res: Response) => {
    try {
      const { assetId } = req.params;
      const versions = await approvalService.getAssetVersions(assetId);

      res.json({
        success: true,
        message: 'Versions retrieved successfully',
        data: versions
      });
    } catch (error) {
      console.error('Error fetching versions:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to fetch versions',
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }
);

/**
 * @route GET /api/v1/versions/:versionId
 * @desc Get a specific version
 * @access Private
 */
router.get(
  '/versions/:versionId',
  authenticateToken,
  [param('versionId').isUUID().withMessage('Version ID must be a valid UUID')],
  handleValidationErrors,
  async (req: Request, res: Response) => {
    try {
      const { versionId } = req.params;
      const version = await approvalService.getVersion(versionId);

      if (!version) {
        return res.status(404).json({
          success: false,
          message: 'Version not found'
        });
      }

      res.json({
        success: true,
        message: 'Version retrieved successfully',
        data: version
      });
    } catch (error) {
      console.error('Error fetching version:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to fetch version',
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }
);

/**
 * @route PUT /api/v1/versions/:versionId/submit
 * @desc Submit version for review
 * @access Private
 */
router.put(
  '/versions/:versionId/submit',
  authenticateToken,
  [param('versionId').isUUID().withMessage('Version ID must be a valid UUID')],
  handleValidationErrors,
  async (req: Request, res: Response) => {
    try {
      const { versionId } = req.params;
      const userId = (req as any).user.id;

      const version = await approvalService.submitForReview(versionId, userId);

      res.json({
        success: true,
        message: 'Version submitted for review successfully',
        data: version
      });
    } catch (error) {
      console.error('Error submitting version for review:', error);
      const statusCode = error instanceof Error && error.message.includes('Unauthorized') ? 403 : 500;
      res.status(statusCode).json({
        success: false,
        message: 'Failed to submit version for review',
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }
);

/**
 * @route PUT /api/v1/versions/:versionId/approve
 * @desc Approve a version
 * @access Private (Viewer_Approver role)
 */
router.put(
  '/versions/:versionId/approve',
  authenticateToken,
  [param('versionId').isUUID().withMessage('Version ID must be a valid UUID')],
  handleValidationErrors,
  async (req: Request, res: Response) => {
    try {
      const { versionId } = req.params;
      const userId = (req as any).user.id;

      // TODO: Add role-based permission check for Viewer_Approver role

      const version = await approvalService.approveVersion(versionId, {
        approved_by: userId
      });

      res.json({
        success: true,
        message: 'Version approved successfully',
        data: version
      });
    } catch (error) {
      console.error('Error approving version:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to approve version',
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }
);

/**
 * @route PUT /api/v1/versions/:versionId/reject
 * @desc Reject a version
 * @access Private (Viewer_Approver role)
 */
router.put(
  '/versions/:versionId/reject',
  authenticateToken,
  [
    param('versionId').isUUID().withMessage('Version ID must be a valid UUID'),
    ...validateApproval
  ],
  handleValidationErrors,
  async (req: Request, res: Response) => {
    try {
      const { versionId } = req.params;
      const userId = (req as any).user.id;
      const { rejection_reason } = req.body;

      // TODO: Add role-based permission check for Viewer_Approver role

      const version = await approvalService.rejectVersion(versionId, {
        approved_by: userId,
        rejection_reason
      });

      res.json({
        success: true,
        message: 'Version rejected successfully',
        data: version
      });
    } catch (error) {
      console.error('Error rejecting version:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to reject version',
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }
);

/**
 * @route GET /api/v1/reviews/pending
 * @desc Get pending reviews
 * @access Private (Viewer_Approver role)
 */
router.get(
  '/reviews/pending',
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
      // TODO: Add role-based permission check for Viewer_Approver role

      const limit = parseInt(req.query.limit as string) || 50;
      const offset = parseInt(req.query.offset as string) || 0;

      const result = await approvalService.getPendingReviews(limit, offset);

      res.json({
        success: true,
        message: 'Pending reviews retrieved successfully',
        data: {
          versions: result.versions,
          pagination: {
            total: result.total,
            limit,
            offset,
            hasMore: offset + limit < result.total
          }
        }
      });
    } catch (error) {
      console.error('Error fetching pending reviews:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to fetch pending reviews',
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }
);

/**
 * @route GET /api/v1/assets/:assetId/history
 * @desc Get version history for an asset
 * @access Private
 */
router.get(
  '/assets/:assetId/history',
  authenticateToken,
  [param('assetId').isUUID().withMessage('Asset ID must be a valid UUID')],
  handleValidationErrors,
  async (req: Request, res: Response) => {
    try {
      const { assetId } = req.params;
      const history = await approvalService.getVersionHistory(assetId);

      res.json({
        success: true,
        message: 'Version history retrieved successfully',
        data: history
      });
    } catch (error) {
      console.error('Error fetching version history:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to fetch version history',
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }
);

/**
 * @route PUT /api/v1/versions/:versionId/lock
 * @desc Lock/unlock a version
 * @access Private
 */
router.put(
  '/versions/:versionId/lock',
  authenticateToken,
  [
    param('versionId').isUUID().withMessage('Version ID must be a valid UUID'),
    body('is_locked').isBoolean().withMessage('is_locked must be a boolean')
  ],
  handleValidationErrors,
  async (req: Request, res: Response) => {
    try {
      const { versionId } = req.params;
      const userId = (req as any).user.id;
      const { is_locked } = req.body;

      const version = await approvalService.toggleVersionLock(versionId, userId, is_locked);

      res.json({
        success: true,
        message: `Version ${is_locked ? 'locked' : 'unlocked'} successfully`,
        data: version
      });
    } catch (error) {
      console.error('Error toggling version lock:', error);
      const statusCode = error instanceof Error && error.message.includes('Unauthorized') ? 403 : 500;
      res.status(statusCode).json({
        success: false,
        message: 'Failed to toggle version lock',
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }
);

/**
 * @route POST /api/v1/versions/:versionId/rework
 * @desc Create a new version based on a rejected version
 * @access Private
 */
router.post(
  '/versions/:versionId/rework',
  authenticateToken,
  [
    param('versionId').isUUID().withMessage('Version ID must be a valid UUID'),
    body('changes_summary')
      .optional()
      .isLength({ max: 1000 })
      .withMessage('Changes summary must be less than 1000 characters')
  ],
  handleValidationErrors,
  async (req: Request, res: Response) => {
    try {
      const { versionId } = req.params;
      const userId = (req as any).user.id;
      const { changes_summary } = req.body;

      const newVersion = await approvalService.createReworkVersion(versionId, userId, changes_summary);

      res.status(201).json({
        success: true,
        message: 'Rework version created successfully',
        data: newVersion
      });
    } catch (error) {
      console.error('Error creating rework version:', error);
      const statusCode = error instanceof Error && error.message.includes('Unauthorized') ? 403 : 500;
      res.status(statusCode).json({
        success: false,
        message: 'Failed to create rework version',
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }
);

export default router;