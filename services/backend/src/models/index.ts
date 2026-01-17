// Export all models
export { default as User, UserRole } from './User';
export { default as Club } from './Club';
export { default as ContentBrief, BriefStatus, AssetType } from './ContentBrief';
export { default as CreativePack, PackStatus } from './CreativePack';
export { default as Asset, AssetStatus, ExportFormat } from './Asset';
export { default as BrandKit } from './BrandKit';
export { default as Comment, CommentStatus } from './Comment';
export { default as Notification, NotificationType } from './Notification';
export { default as AssetVersion, ApprovalStatus } from './AssetVersion';
export { default as AnalyticsEvent, EventType } from './AnalyticsEvent';

// Re-export sequelize instance
export { sequelize } from '../config/database';

// Import models for associations
import User from './User';
import Club from './Club';
import ContentBrief from './ContentBrief';
import CreativePack from './CreativePack';
import Asset from './Asset';
import BrandKit from './BrandKit';
import Comment from './Comment';
import Notification from './Notification';
import AssetVersion from './AssetVersion';
import AnalyticsEvent from './AnalyticsEvent';

// Model associations
export function initializeAssociations() {
  // User associations
  User.belongsTo(Club, { foreignKey: 'club_id', as: 'club' });
  
  // Club associations
  Club.hasMany(User, { foreignKey: 'club_id', as: 'members' });
  Club.hasMany(ContentBrief, { foreignKey: 'club_id', as: 'content_briefs' });
  Club.hasMany(BrandKit, { foreignKey: 'club_id', as: 'brand_kits' });
  
  // ContentBrief associations
  ContentBrief.belongsTo(Club, { foreignKey: 'club_id', as: 'club' });
  ContentBrief.belongsTo(User, { foreignKey: 'creator_id', as: 'creator' });
  ContentBrief.hasMany(CreativePack, { foreignKey: 'brief_id', as: 'creative_packs' });
  
  // CreativePack associations
  CreativePack.belongsTo(ContentBrief, { foreignKey: 'brief_id', as: 'content_brief' });
  CreativePack.hasMany(Asset, { foreignKey: 'pack_id', as: 'assets' });
  
  // Asset associations
  Asset.belongsTo(CreativePack, { foreignKey: 'pack_id', as: 'creative_pack' });
  Asset.belongsTo(User, { foreignKey: 'creator_id', as: 'creator' });
  Asset.hasMany(Comment, { foreignKey: 'asset_id', as: 'comments' });
  Asset.hasMany(AssetVersion, { foreignKey: 'asset_id', as: 'versions' });
  
  // BrandKit associations
  BrandKit.belongsTo(Club, { foreignKey: 'club_id', as: 'club' });
  BrandKit.belongsTo(User, { foreignKey: 'created_by', as: 'creator' });

  // Comment associations
  Comment.belongsTo(Asset, { foreignKey: 'asset_id', as: 'asset' });
  Comment.belongsTo(User, { foreignKey: 'user_id', as: 'user' });
  Comment.belongsTo(Comment, { foreignKey: 'parent_comment_id', as: 'parent_comment' });
  Comment.hasMany(Comment, { foreignKey: 'parent_comment_id', as: 'replies' });

  // Notification associations
  Notification.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

  // AssetVersion associations
  AssetVersion.belongsTo(Asset, { foreignKey: 'asset_id', as: 'asset' });
  AssetVersion.belongsTo(User, { foreignKey: 'created_by', as: 'creator' });
  AssetVersion.belongsTo(User, { foreignKey: 'approved_by', as: 'approver' });

  // AnalyticsEvent associations
  AnalyticsEvent.belongsTo(Asset, { foreignKey: 'asset_id', as: 'asset' });
  AnalyticsEvent.belongsTo(User, { foreignKey: 'user_id', as: 'user' });
  AnalyticsEvent.belongsTo(Club, { foreignKey: 'club_id', as: 'club' });
  Asset.hasMany(AnalyticsEvent, { foreignKey: 'asset_id', as: 'analytics_events' });
}