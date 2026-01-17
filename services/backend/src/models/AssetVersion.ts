import { DataTypes, Model, Optional } from 'sequelize';
import { sequelize } from '../config/database';

export interface AssetVersionAttributes {
  id: string;
  asset_id: string;
  version_number: number;
  content_data: any; // JSON data for canvas/SVG content
  changes_summary?: string;
  created_by: string;
  approval_status: ApprovalStatus;
  approved_by?: string;
  approved_at?: Date;
  rejection_reason?: string;
  is_locked: boolean;
  created_at: Date;
  updated_at: Date;
}

export enum ApprovalStatus {
  DRAFT = 'draft',
  PENDING_REVIEW = 'pending_review',
  APPROVED = 'approved',
  REJECTED = 'rejected',
  ARCHIVED = 'archived'
}

interface AssetVersionCreationAttributes extends Optional<AssetVersionAttributes, 'id' | 'created_at' | 'updated_at' | 'is_locked'> {}

class AssetVersion extends Model<AssetVersionAttributes, AssetVersionCreationAttributes> implements AssetVersionAttributes {
  public id!: string;
  public asset_id!: string;
  public version_number!: number;
  public content_data!: any;
  public changes_summary?: string;
  public created_by!: string;
  public approval_status!: ApprovalStatus;
  public approved_by?: string;
  public approved_at?: Date;
  public rejection_reason?: string;
  public is_locked!: boolean;
  public readonly created_at!: Date;
  public readonly updated_at!: Date;

  // Associations
  public readonly asset?: any;
  public readonly creator?: any;
  public readonly approver?: any;
}

AssetVersion.init(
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
    version_number: {
      type: DataTypes.INTEGER,
      allowNull: false,
      validate: {
        min: 1,
      },
    },
    content_data: {
      type: DataTypes.JSONB,
      allowNull: false,
      comment: 'Canvas/SVG content data for this version',
    },
    changes_summary: {
      type: DataTypes.TEXT,
      allowNull: true,
      comment: 'Summary of changes made in this version',
    },
    created_by: {
      type: DataTypes.UUID,
      allowNull: false,
      references: {
        model: 'users',
        key: 'id',
      },
    },
    approval_status: {
      type: DataTypes.ENUM(...Object.values(ApprovalStatus)),
      allowNull: false,
      defaultValue: ApprovalStatus.DRAFT,
    },
    approved_by: {
      type: DataTypes.UUID,
      allowNull: true,
      references: {
        model: 'users',
        key: 'id',
      },
    },
    approved_at: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    rejection_reason: {
      type: DataTypes.TEXT,
      allowNull: true,
      comment: 'Reason for rejection if status is rejected',
    },
    is_locked: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
      comment: 'Whether this version is locked from further edits',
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
    tableName: 'asset_versions',
    timestamps: true,
    underscored: true,
    indexes: [
      {
        fields: ['asset_id'],
      },
      {
        fields: ['version_number'],
      },
      {
        fields: ['approval_status'],
      },
      {
        fields: ['created_by'],
      },
      {
        unique: true,
        fields: ['asset_id', 'version_number'],
      },
    ],
  }
);

export default AssetVersion;