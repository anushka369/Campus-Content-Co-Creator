import { AssetVersion, ApprovalStatus, Asset, AssetStatus, User, Notification, NotificationType } from '../models';
import { Op } from 'sequelize';
import { getWebSocketService } from './websocketService';

export interface CreateVersionData {
  asset_id: string;
  content_data: any;
  changes_summary?: string;
  created_by: string;
}

export interface ApprovalData {
  approved_by: string;
  rejection_reason?: string;
}

export class ApprovalWorkflowService {
  /**
   * Create a new version of an asset
   */
  async createVersion(data: CreateVersionData): Promise<AssetVersion> {
    // Get the latest version number for this asset
    const latestVersion = await AssetVersion.findOne({
      where: { asset_id: data.asset_id },
      order: [['version_number', 'DESC']]
    });

    const nextVersionNumber = latestVersion ? latestVersion.version_number + 1 : 1;

    const version = await AssetVersion.create({
      ...data,
      version_number: nextVersionNumber,
      approval_status: ApprovalStatus.DRAFT
    });

    // Load version with associations
    const versionWithAssociations = await AssetVersion.findByPk(version.id, {
      include: [
        {
          model: Asset,
          as: 'asset'
        },
        {
          model: User,
          as: 'creator',
          attributes: ['id', 'name', 'email']
        }
      ]
    });

    return versionWithAssociations as AssetVersion;
  }

  /**
   * Get all versions for an asset
   */
  async getAssetVersions(assetId: string): Promise<AssetVersion[]> {
    return await AssetVersion.findAll({
      where: { asset_id: assetId },
      include: [
        {
          model: User,
          as: 'creator',
          attributes: ['id', 'name', 'email']
        },
        {
          model: User,
          as: 'approver',
          attributes: ['id', 'name', 'email']
        }
      ],
      order: [['version_number', 'DESC']]
    });
  }

  /**
   * Get a specific version
   */
  async getVersion(versionId: string): Promise<AssetVersion | null> {
    return await AssetVersion.findByPk(versionId, {
      include: [
        {
          model: Asset,
          as: 'asset'
        },
        {
          model: User,
          as: 'creator',
          attributes: ['id', 'name', 'email']
        },
        {
          model: User,
          as: 'approver',
          attributes: ['id', 'name', 'email']
        }
      ]
    });
  }

  /**
   * Submit version for review
   */
  async submitForReview(versionId: string, userId: string): Promise<AssetVersion> {
    const version = await AssetVersion.findByPk(versionId, {
      include: [
        {
          model: Asset,
          as: 'asset',
          include: [
            {
              model: User,
              as: 'creator'
            }
          ]
        }
      ]
    });

    if (!version) {
      throw new Error('Version not found');
    }

    // Check if user has permission to submit (creator or admin)
    if (version.created_by !== userId) {
      // TODO: Add role-based permission check for admins
      throw new Error('Unauthorized to submit this version for review');
    }

    // Update status to pending review
    await version.update({ approval_status: ApprovalStatus.PENDING_REVIEW });

    // Create notifications for approvers (users with Viewer_Approver role)
    await this.notifyApprovers(version);

    // Broadcast real-time update
    try {
      const websocketService = getWebSocketService();
      websocketService.broadcastApprovalStatusChange(
        version.asset_id,
        ApprovalStatus.PENDING_REVIEW
      );
    } catch (error) {
      console.warn('WebSocket service not available for real-time updates:', error);
    }

    return await this.getVersion(versionId) as AssetVersion;
  }

  /**
   * Approve a version
   */
  async approveVersion(versionId: string, approvalData: ApprovalData): Promise<AssetVersion> {
    const version = await AssetVersion.findByPk(versionId, {
      include: [
        {
          model: Asset,
          as: 'asset'
        },
        {
          model: User,
          as: 'creator'
        }
      ]
    });

    if (!version) {
      throw new Error('Version not found');
    }

    if (version.approval_status !== ApprovalStatus.PENDING_REVIEW) {
      throw new Error('Version is not pending review');
    }

    // Update version status
    await version.update({
      approval_status: ApprovalStatus.APPROVED,
      approved_by: approvalData.approved_by,
      approved_at: new Date(),
      is_locked: true
    });

    // Archive previous approved versions
    await AssetVersion.update(
      { approval_status: ApprovalStatus.ARCHIVED },
      {
        where: {
          asset_id: version.asset_id,
          id: { [Op.ne]: versionId },
          approval_status: ApprovalStatus.APPROVED
        }
      }
    );

    // Update the main asset with the approved content
    await Asset.update(
      { 
        content_data: version.content_data,
        version: version.version_number,
        status: AssetStatus.APPROVED
      },
      { where: { id: version.asset_id } }
    );

    // Notify the creator
    await this.createApprovalNotification(version, true, approvalData.approved_by);

    // Broadcast real-time update
    try {
      const websocketService = getWebSocketService();
      websocketService.broadcastApprovalStatusChange(
        version.asset_id,
        ApprovalStatus.APPROVED,
        approvalData.approved_by
      );
    } catch (error) {
      console.warn('WebSocket service not available for real-time updates:', error);
    }

    return await this.getVersion(versionId) as AssetVersion;
  }

  /**
   * Reject a version
   */
  async rejectVersion(versionId: string, approvalData: ApprovalData): Promise<AssetVersion> {
    const version = await AssetVersion.findByPk(versionId, {
      include: [
        {
          model: Asset,
          as: 'asset'
        },
        {
          model: User,
          as: 'creator'
        }
      ]
    });

    if (!version) {
      throw new Error('Version not found');
    }

    if (version.approval_status !== ApprovalStatus.PENDING_REVIEW) {
      throw new Error('Version is not pending review');
    }

    if (!approvalData.rejection_reason) {
      throw new Error('Rejection reason is required');
    }

    // Update version status
    await version.update({
      approval_status: ApprovalStatus.REJECTED,
      approved_by: approvalData.approved_by,
      approved_at: new Date(),
      rejection_reason: approvalData.rejection_reason
    });

    // Notify the creator
    await this.createApprovalNotification(version, false, approvalData.approved_by, approvalData.rejection_reason);

    // Broadcast real-time update
    try {
      const websocketService = getWebSocketService();
      websocketService.broadcastApprovalStatusChange(
        version.asset_id,
        ApprovalStatus.REJECTED,
        approvalData.approved_by,
        approvalData.rejection_reason
      );
    } catch (error) {
      console.warn('WebSocket service not available for real-time updates:', error);
    }

    return await this.getVersion(versionId) as AssetVersion;
  }

  /**
   * Get pending reviews for an approver
   */
  async getPendingReviews(limit: number = 50, offset: number = 0): Promise<{
    versions: AssetVersion[];
    total: number;
  }> {
    const [versions, total] = await Promise.all([
      AssetVersion.findAll({
        where: { approval_status: ApprovalStatus.PENDING_REVIEW },
        include: [
          {
            model: Asset,
            as: 'asset'
          },
          {
            model: User,
            as: 'creator',
            attributes: ['id', 'name', 'email']
          }
        ],
        order: [['created_at', 'ASC']], // Oldest first for review queue
        limit,
        offset
      }),
      AssetVersion.count({
        where: { approval_status: ApprovalStatus.PENDING_REVIEW }
      })
    ]);

    return { versions, total };
  }

  /**
   * Get version history for an asset
   */
  async getVersionHistory(assetId: string): Promise<AssetVersion[]> {
    return await AssetVersion.findAll({
      where: { asset_id: assetId },
      include: [
        {
          model: User,
          as: 'creator',
          attributes: ['id', 'name', 'email']
        },
        {
          model: User,
          as: 'approver',
          attributes: ['id', 'name', 'email']
        }
      ],
      order: [['version_number', 'DESC']]
    });
  }

  /**
   * Lock/unlock a version
   */
  async toggleVersionLock(versionId: string, userId: string, isLocked: boolean): Promise<AssetVersion> {
    const version = await AssetVersion.findByPk(versionId);

    if (!version) {
      throw new Error('Version not found');
    }

    // Only allow locking/unlocking of approved versions or by admins
    if (version.approval_status !== ApprovalStatus.APPROVED && version.created_by !== userId) {
      // TODO: Add role-based permission check for admins
      throw new Error('Unauthorized to modify version lock status');
    }

    await version.update({ is_locked: isLocked });

    return await this.getVersion(versionId) as AssetVersion;
  }

  /**
   * Create a new version based on a rejected version (for rework)
   */
  async createReworkVersion(rejectedVersionId: string, userId: string, changes_summary?: string): Promise<AssetVersion> {
    const rejectedVersion = await AssetVersion.findByPk(rejectedVersionId);

    if (!rejectedVersion) {
      throw new Error('Rejected version not found');
    }

    if (rejectedVersion.approval_status !== ApprovalStatus.REJECTED) {
      throw new Error('Can only create rework from rejected versions');
    }

    if (rejectedVersion.created_by !== userId) {
      throw new Error('Unauthorized to rework this version');
    }

    // Create new version based on rejected content
    return await this.createVersion({
      asset_id: rejectedVersion.asset_id,
      content_data: rejectedVersion.content_data,
      changes_summary: changes_summary || `Rework based on feedback: ${rejectedVersion.rejection_reason}`,
      created_by: userId
    });
  }

  /**
   * Notify approvers when content is ready for review
   */
  private async notifyApprovers(version: AssetVersion): Promise<void> {
    // Find users with Viewer_Approver role
    // TODO: Implement proper role-based query when User model has role field
    const approvers = await User.findAll({
      where: {
        // role: 'Viewer_Approver' // Uncomment when role field is available
      },
      attributes: ['id', 'name', 'email']
    });

    const notifications = approvers.map(approver => ({
      user_id: approver.id,
      type: NotificationType.CONTENT_READY_FOR_REVIEW,
      title: 'Content ready for review',
      message: `New content version ${version.version_number} is ready for your review`,
      related_id: version.id,
      related_type: 'asset_version'
    }));

    if (notifications.length > 0) {
      await Notification.bulkCreate(notifications);

      // Send real-time notifications
      try {
        const websocketService = getWebSocketService();
        notifications.forEach(notification => {
          websocketService.sendNotificationToUser(notification.user_id, notification);
        });
      } catch (error) {
        console.warn('WebSocket service not available for real-time notifications:', error);
      }
    }
  }

  /**
   * Create approval/rejection notification
   */
  private async createApprovalNotification(
    version: AssetVersion,
    isApproved: boolean,
    approvedBy: string,
    rejectionReason?: string
  ): Promise<void> {
    const notification = {
      user_id: version.created_by,
      type: isApproved ? NotificationType.CONTENT_APPROVED : NotificationType.CONTENT_REJECTED,
      title: isApproved ? 'Content approved' : 'Content rejected',
      message: isApproved
        ? `Your content version ${version.version_number} has been approved`
        : `Your content version ${version.version_number} was rejected: ${rejectionReason}`,
      related_id: version.id,
      related_type: 'asset_version'
    };

    await Notification.create(notification);

    // Send real-time notification
    try {
      const websocketService = getWebSocketService();
      websocketService.sendNotificationToUser(notification.user_id, notification);
    } catch (error) {
      console.warn('WebSocket service not available for real-time notifications:', error);
    }
  }
}