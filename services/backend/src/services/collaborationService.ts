import { Comment, CommentStatus, Notification, NotificationType, User, Asset } from '../models';
import { Op, literal } from 'sequelize';
import { getWebSocketService } from './websocketService';

export interface CreateCommentData {
  asset_id: string;
  user_id: string;
  content: string;
  element_id?: string;
  element_type?: string;
  position_x?: number;
  position_y?: number;
  parent_comment_id?: string;
}

export interface UpdateCommentData {
  content?: string;
  status?: CommentStatus;
}

export class CollaborationService {
  /**
   * Create a new comment on an asset
   */
  async createComment(data: CreateCommentData): Promise<Comment> {
    const comment = await Comment.create(data);
    
    // Load the comment with user information
    const commentWithUser = await Comment.findByPk(comment.id, {
      include: [
        {
          model: User,
          as: 'user',
          attributes: ['id', 'name', 'email']
        },
        {
          model: Asset,
          as: 'asset',
          include: [
            {
              model: User,
              as: 'creator',
              attributes: ['id', 'name', 'email']
            }
          ]
        }
      ]
    });

    if (!commentWithUser) {
      throw new Error('Failed to create comment');
    }

    // Create notifications for relevant users
    await this.createCommentNotifications(commentWithUser);

    // Broadcast real-time update
    try {
      const websocketService = getWebSocketService();
      websocketService.broadcastNewComment(data.asset_id, commentWithUser);
    } catch (error) {
      console.warn('WebSocket service not available for real-time updates:', error);
    }

    return commentWithUser;
  }

  /**
   * Get comments for an asset with threading
   */
  async getAssetComments(assetId: string): Promise<Comment[]> {
    const comments = await Comment.findAll({
      where: {
        asset_id: assetId,
        status: {
          [Op.ne]: CommentStatus.DELETED
        },
        parent_comment_id: {
          [Op.is]: literal('NULL')
        }
      },
      order: [
        ['created_at', 'ASC'],
        [{ model: Comment, as: 'replies' }, 'created_at', 'ASC']
      ]
    });

    return comments;
  }

  /**
   * Update a comment
   */
  async updateComment(commentId: string, userId: string, data: UpdateCommentData): Promise<Comment> {
    const comment = await Comment.findByPk(commentId);
    
    if (!comment) {
      throw new Error('Comment not found');
    }

    // Check if user owns the comment or has admin privileges
    if (comment.user_id !== userId) {
      // TODO: Add role-based permission check for admins
      throw new Error('Unauthorized to update this comment');
    }

    await comment.update(data);

    const updatedComment = await Comment.findByPk(commentId, {
      include: [
        {
          model: User,
          as: 'user',
          attributes: ['id', 'name', 'email']
        }
      ]
    }) as Comment;

    // Broadcast real-time update
    try {
      const websocketService = getWebSocketService();
      websocketService.broadcastCommentUpdate(comment.asset_id, updatedComment);
    } catch (error) {
      console.warn('WebSocket service not available for real-time updates:', error);
    }

    return updatedComment;
  }

  /**
   * Delete a comment (soft delete by setting status)
   */
  async deleteComment(commentId: string, userId: string): Promise<void> {
    const comment = await Comment.findByPk(commentId);
    
    if (!comment) {
      throw new Error('Comment not found');
    }

    // Check if user owns the comment or has admin privileges
    if (comment.user_id !== userId) {
      // TODO: Add role-based permission check for admins
      throw new Error('Unauthorized to delete this comment');
    }

    await comment.update({ status: CommentStatus.DELETED });

    // Broadcast real-time update
    try {
      const websocketService = getWebSocketService();
      websocketService.broadcastCommentDeletion(comment.asset_id, commentId);
    } catch (error) {
      console.warn('WebSocket service not available for real-time updates:', error);
    }
  }

  /**
   * Reply to a comment
   */
  async replyToComment(parentCommentId: string, data: Omit<CreateCommentData, 'parent_comment_id'>): Promise<Comment> {
    const parentComment = await Comment.findByPk(parentCommentId);
    
    if (!parentComment) {
      throw new Error('Parent comment not found');
    }

    return await this.createComment({
      ...data,
      parent_comment_id: parentCommentId
    });
  }

  /**
   * Resolve a comment thread
   */
  async resolveComment(commentId: string, userId: string): Promise<Comment> {
    return await this.updateComment(commentId, userId, { status: CommentStatus.RESOLVED });
  }

  /**
   * Get comments by element ID (for element-specific comments)
   */
  async getElementComments(assetId: string, elementId: string): Promise<Comment[]> {
    return await Comment.findAll({
      where: {
        asset_id: assetId,
        element_id: elementId,
        status: {
          [Op.ne]: CommentStatus.DELETED
        }
      },
      include: [
        {
          model: User,
          as: 'user',
          attributes: ['id', 'name', 'email']
        },
        {
          model: Comment,
          as: 'replies',
          include: [
            {
              model: User,
              as: 'user',
              attributes: ['id', 'name', 'email']
            }
          ],
          where: {
            status: {
              [Op.ne]: CommentStatus.DELETED
            }
          },
          required: false
        }
      ],
      order: [
        ['created_at', 'ASC'],
        [{ model: Comment, as: 'replies' }, 'created_at', 'ASC']
      ]
    });
  }

  /**
   * Create notifications for comment-related events
   */
  private async createCommentNotifications(comment: Comment): Promise<void> {
    const notifications: Array<{
      user_id: string;
      type: NotificationType;
      title: string;
      message: string;
      related_id: string;
      related_type: string;
    }> = [];

    // If it's a reply, notify the parent comment author
    if (comment.parent_comment_id) {
      const parentComment = await Comment.findByPk(comment.parent_comment_id, {
        include: [{ model: User, as: 'user' }]
      });

      if (parentComment && parentComment.user_id !== comment.user_id) {
        notifications.push({
          user_id: parentComment.user_id,
          type: NotificationType.COMMENT_REPLY,
          title: 'New reply to your comment',
          message: `${(comment as any).user?.name} replied to your comment: "${comment.content.substring(0, 100)}${comment.content.length > 100 ? '...' : ''}"`,
          related_id: comment.id,
          related_type: 'comment'
        });
      }
    } else {
      // If it's a new comment, notify the asset creator
      const asset = (comment as any).asset;
      if (asset && asset.creator && asset.creator.id !== comment.user_id) {
        notifications.push({
          user_id: asset.creator.id,
          type: NotificationType.COMMENT_ADDED,
          title: 'New comment on your content',
          message: `${(comment as any).user?.name} commented on your content: "${comment.content.substring(0, 100)}${comment.content.length > 100 ? '...' : ''}"`,
          related_id: comment.id,
          related_type: 'comment'
        });
      }
    }

    // Create all notifications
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
   * Get notifications for a user
   */
  async getUserNotifications(userId: string, limit: number = 50, offset: number = 0): Promise<{
    notifications: Notification[];
    total: number;
    unreadCount: number;
  }> {
    const [notifications, total, unreadCount] = await Promise.all([
      Notification.findAll({
        where: { user_id: userId },
        order: [['created_at', 'DESC']],
        limit,
        offset
      }),
      Notification.count({ where: { user_id: userId } }),
      Notification.count({ where: { user_id: userId, read: false } })
    ]);

    return { notifications, total, unreadCount };
  }

  /**
   * Mark notification as read
   */
  async markNotificationAsRead(notificationId: string, userId: string): Promise<void> {
    await Notification.update(
      { read: true },
      {
        where: {
          id: notificationId,
          user_id: userId
        }
      }
    );
  }

  /**
   * Mark all notifications as read for a user
   */
  async markAllNotificationsAsRead(userId: string): Promise<void> {
    await Notification.update(
      { read: true },
      {
        where: {
          user_id: userId,
          read: false
        }
      }
    );
  }
}