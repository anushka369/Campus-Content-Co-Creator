import { DataTypes, Model, Optional } from 'sequelize';
import { sequelize } from '../config/database';

export interface NotificationAttributes {
  id: string;
  user_id: string;
  type: NotificationType;
  title: string;
  message: string;
  related_id?: string; // ID of related entity (comment, asset, etc.)
  related_type?: string; // Type of related entity
  read: boolean;
  created_at: Date;
  updated_at: Date;
}

export enum NotificationType {
  COMMENT_ADDED = 'comment_added',
  COMMENT_REPLY = 'comment_reply',
  CONTENT_APPROVED = 'content_approved',
  CONTENT_REJECTED = 'content_rejected',
  CONTENT_READY_FOR_REVIEW = 'content_ready_for_review',
  BRAND_KIT_UPDATED = 'brand_kit_updated'
}

interface NotificationCreationAttributes extends Optional<NotificationAttributes, 'id' | 'created_at' | 'updated_at' | 'read'> {}

class Notification extends Model<NotificationAttributes, NotificationCreationAttributes> implements NotificationAttributes {
  public id!: string;
  public user_id!: string;
  public type!: NotificationType;
  public title!: string;
  public message!: string;
  public related_id?: string;
  public related_type?: string;
  public read!: boolean;
  public readonly created_at!: Date;
  public readonly updated_at!: Date;

  // Associations
  public readonly user?: any;
}

Notification.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    user_id: {
      type: DataTypes.UUID,
      allowNull: false,
      references: {
        model: 'users',
        key: 'id',
      },
    },
    type: {
      type: DataTypes.ENUM(...Object.values(NotificationType)),
      allowNull: false,
    },
    title: {
      type: DataTypes.STRING,
      allowNull: false,
      validate: {
        len: [1, 200],
      },
    },
    message: {
      type: DataTypes.TEXT,
      allowNull: false,
      validate: {
        len: [1, 1000],
      },
    },
    related_id: {
      type: DataTypes.UUID,
      allowNull: true,
      comment: 'ID of related entity (comment, asset, etc.)',
    },
    related_type: {
      type: DataTypes.STRING,
      allowNull: true,
      comment: 'Type of related entity (comment, asset, etc.)',
    },
    read: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
    created_at: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
    updated_at: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
  },
  {
    sequelize,
    tableName: 'notifications',
    timestamps: true,
    underscored: true,
    indexes: [
      {
        fields: ['user_id'],
      },
      {
        fields: ['type'],
      },
      {
        fields: ['read'],
      },
      {
        fields: ['created_at'],
      },
    ],
  }
);

export default Notification;