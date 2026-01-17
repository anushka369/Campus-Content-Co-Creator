import { DataTypes, Model, Optional } from 'sequelize';
import { sequelize } from '../config/database';
import { AssetType } from './ContentBrief';

// Enums for Asset
export enum AssetStatus {
  GENERATING = 'generating',
  DRAFT = 'draft',
  IN_REVIEW = 'in_review',
  APPROVED = 'approved',
  REJECTED = 'rejected',
  PUBLISHED = 'published',
  ARCHIVED = 'archived'
}

export enum ExportFormat {
  PNG = 'png',
  PDF = 'pdf',
  MP4 = 'mp4',
  SVG = 'svg',
  JSON = 'json'
}

// Compliance score interface
export interface ComplianceScore {
  overall_score: number;
  plagiarism_score: number;
  nsfw_score: number;
  bias_score: number;
  accessibility_score: number;
  issues: string[];
  last_checked: Date;
}

// Asset attributes interface
export interface AssetAttributes {
  id: string;
  pack_id: string;
  type: AssetType;
  name: string;
  description?: string;
  content_data: Record<string, any>;
  export_formats: ExportFormat[];
  file_urls: Record<string, string>;
  version: number;
  status: AssetStatus;
  creator_id?: string;
  compliance_score?: ComplianceScore;
  dimensions?: { width: number; height: number };
  file_size_bytes?: number;
  metadata: Record<string, any>;
  created_at?: Date;
  updated_at?: Date;
}

// Optional attributes for creation
export interface AssetCreationAttributes extends Optional<AssetAttributes, 'id' | 'created_at' | 'updated_at' | 'version' | 'status' | 'export_formats' | 'file_urls' | 'metadata'> {}

// Asset model class
export class Asset extends Model<AssetAttributes, AssetCreationAttributes> implements AssetAttributes {
  public id!: string;
  public pack_id!: string;
  public type!: AssetType;
  public name!: string;
  public description?: string;
  public content_data!: Record<string, any>;
  public export_formats!: ExportFormat[];
  public file_urls!: Record<string, string>;
  public version!: number;
  public status!: AssetStatus;
  public creator_id?: string;
  public compliance_score?: ComplianceScore;
  public dimensions?: { width: number; height: number };
  public file_size_bytes?: number;
  public metadata!: Record<string, any>;

  // Timestamps
  public readonly created_at!: Date;
  public readonly updated_at!: Date;

  // Instance methods
  public isApproved(): boolean {
    return this.status === AssetStatus.APPROVED;
  }

  public isPublished(): boolean {
    return this.status === AssetStatus.PUBLISHED;
  }

  public isLocked(): boolean {
    return this.status === AssetStatus.APPROVED || this.status === AssetStatus.PUBLISHED;
  }

  public updateStatus(status: AssetStatus): Promise<Asset> {
    return this.update({ status });
  }

  public updateComplianceScore(score: ComplianceScore): Promise<Asset> {
    return this.update({ compliance_score: score });
  }

  public incrementVersion(): Promise<Asset> {
    return this.update({ version: this.version + 1 });
  }

  public addExportFormat(format: ExportFormat, url: string): Promise<Asset> {
    const formatSet = new Set([...this.export_formats, format]);
    const updatedFormats = Array.from(formatSet);
    const updatedUrls = { ...this.file_urls, [format]: url };
    
    return this.update({
      export_formats: updatedFormats,
      file_urls: updatedUrls
    });
  }

  public hasComplianceIssues(): boolean {
    return (this.compliance_score?.issues?.length ?? 0) > 0;
  }

  public getComplianceLevel(): 'high' | 'medium' | 'low' | 'unknown' {
    if (!this.compliance_score) return 'unknown';
    
    const score = this.compliance_score.overall_score;
    if (score >= 0.8) return 'high';
    if (score >= 0.6) return 'medium';
    return 'low';
  }
}

// Initialize the model
Asset.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    pack_id: {
      type: DataTypes.UUID,
      allowNull: false,
      references: {
        model: 'creative_packs',
        key: 'id',
      },
    },
    type: {
      type: DataTypes.ENUM(...Object.values(AssetType)),
      allowNull: false,
    },
    name: {
      type: DataTypes.STRING,
      allowNull: false,
      validate: {
        len: [1, 255],
      },
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    content_data: {
      type: DataTypes.JSONB,
      allowNull: false,
      validate: {
        notEmpty: true,
      },
    },
    export_formats: {
      type: DataTypes.ARRAY(DataTypes.ENUM(...Object.values(ExportFormat))),
      allowNull: false,
      defaultValue: [],
    },
    file_urls: {
      type: DataTypes.JSONB,
      allowNull: false,
      defaultValue: {},
    },
    version: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 1,
      validate: {
        min: 1,
      },
    },
    status: {
      type: DataTypes.ENUM(...Object.values(AssetStatus)),
      allowNull: false,
      defaultValue: AssetStatus.DRAFT,
    },
    creator_id: {
      type: DataTypes.UUID,
      allowNull: true,
      references: {
        model: 'users',
        key: 'id',
      },
    },
    compliance_score: {
      type: DataTypes.JSONB,
      allowNull: true,
    },
    dimensions: {
      type: DataTypes.JSONB,
      allowNull: true,
      validate: {
        isValidDimensions(value: any) {
          if (value && (!value.width || !value.height || value.width <= 0 || value.height <= 0)) {
            throw new Error('Dimensions must have positive width and height');
          }
        },
      },
    },
    file_size_bytes: {
      type: DataTypes.BIGINT,
      allowNull: true,
      validate: {
        min: 0,
      },
    },
    metadata: {
      type: DataTypes.JSONB,
      allowNull: false,
      defaultValue: {},
    },
  },
  {
    sequelize,
    modelName: 'Asset',
    tableName: 'assets',
    indexes: [
      {
        fields: ['pack_id'],
      },
      {
        fields: ['type'],
      },
      {
        fields: ['status'],
      },
      {
        fields: ['version'],
      },
      {
        fields: ['created_at'],
      },
    ],
  }
);

export default Asset;