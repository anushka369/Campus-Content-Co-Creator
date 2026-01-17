import { DataTypes, Model, Optional } from 'sequelize';
import { sequelize } from '../config/database';

export interface CommentAttributes {
  id: string;
  asset_id: string;
  user_id: string;
  parent_comment_id?: string;
  element_id?: string; // For element-specific comments
  element_type?: string; // text, image, shape, etc.
  content: string;
  position_x?: number; // Canvas position for visual comments
  position_y?: number;
  status: CommentStatus;
  created_at: Date;
  updated_at: Date;
}

export enum CommentStatus {
  ACTIVE = 'active',
  RESOLVED = 'resolved',
  DELETED = 'deleted'
}

interface CommentCreationAttributes extends Optional<CommentAttributes, 'id' | 'created_at' | 'updated_at' | 'status'> {}

class Comment extends Model<CommentAttributes, CommentCreationAttributes> implements CommentAttributes {
  public id!: string;
  public asset_id!: string;
  public user_id!: string;
  public parent_comment_id?: string;
  public element_id?: string;
  public element_type?: string;
  public content!: string;
  public position_x?: number;
  public position_y?: number;
  public status!: CommentStatus;
  public readonly created_at!: Date;
  public readonly updated_at!: Date;

  // Associations
  public readonly user?: any;
  public readonly asset?: any;
  public readonly parent_comment?: Comment;
  public readonly replies?: Comment[];
}

Comment.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    asset_id: {
      type: DataTypes.UUID,
      allowNull: false,
      references: {
        model: 'assets',
        key: 'id',
      },
    },
    user_id: {
      type: DataTypes.UUID,
      allowNull: false,
      references: {
        model: 'users',
        key: 'id',
      },
    },
    parent_comment_id: {
      type: DataTypes.UUID,
      allowNull: true,
      references: {
        model: 'comments',
        key: 'id',
      },
    },
    element_id: {
      type: DataTypes.STRING,
      allowNull: true,
      comment: 'Canvas element ID for element-specific comments',
    },
    element_type: {
      type: DataTypes.STRING,
      allowNull: true,
      comment: 'Type of canvas element (text, image, shape, etc.)',
    },
    content: {
      type: DataTypes.TEXT,
      allowNull: false,
      validate: {
        len: [1, 2000],
      },
    },
    position_x: {
      type: DataTypes.FLOAT,
      allowNull: true,
      comment: 'X coordinate for visual comment positioning',
    },
    position_y: {
      type: DataTypes.FLOAT,
      allowNull: true,
      comment: 'Y coordinate for visual comment positioning',
    },
    status: {
      type: DataTypes.ENUM(...Object.values(CommentStatus)),
      allowNull: false,
      defaultValue: CommentStatus.ACTIVE,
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
    tableName: 'comments',
    timestamps: true,
    underscored: true,
    indexes: [
      {
        fields: ['asset_id'],
      },
      {
        fields: ['user_id'],
      },
      {
        fields: ['parent_comment_id'],
      },
      {
        fields: ['element_id'],
      },
    ],
  }
);

export default Comment;