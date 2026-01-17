import { DataTypes, Model, Optional } from 'sequelize';
import { sequelize } from '../config/database';

// Enums for ContentBrief
export enum BriefStatus {
  DRAFT = 'draft',
  SUBMITTED = 'submitted',
  PROCESSING = 'processing',
  COMPLETED = 'completed',
  FAILED = 'failed'
}

export enum AssetType {
  POSTER = 'poster',
  SOCIAL_POST = 'social_post',
  REEL = 'reel',
  EMAIL_COPY = 'email_copy'
}

// Event details interface
export interface EventDetails {
  title: string;
  date: Date;
  venue: string;
  theme?: string;
  description?: string;
  duration?: string;
  capacity?: number;
  registration_required?: boolean;
  [key: string]: any; // Allow dynamic property access
}

// ContentBrief attributes interface
export interface ContentBriefAttributes {
  id: string;
  club_id: string;
  creator_id: string;
  title: string;
  event_details: EventDetails;
  target_audience: string;
  theme?: string;
  output_types: AssetType[];
  voice_input_url?: string;
  reference_images: string[];
  status: BriefStatus;
  processing_metadata?: Record<string, any>;
  created_at?: Date;
  updated_at?: Date;
}

// Optional attributes for creation
export interface ContentBriefCreationAttributes extends Optional<ContentBriefAttributes, 'id' | 'created_at' | 'updated_at' | 'status' | 'reference_images' | 'processing_metadata'> {}

// ContentBrief model class
export class ContentBrief extends Model<ContentBriefAttributes, ContentBriefCreationAttributes> implements ContentBriefAttributes {
  public id!: string;
  public club_id!: string;
  public creator_id!: string;
  public title!: string;
  public event_details!: EventDetails;
  public target_audience!: string;
  public theme?: string;
  public output_types!: AssetType[];
  public voice_input_url?: string;
  public reference_images!: string[];
  public status!: BriefStatus;
  public processing_metadata?: Record<string, any>;

  // Timestamps
  public readonly created_at!: Date;
  public readonly updated_at!: Date;

  // Instance methods
  public isProcessing(): boolean {
    return this.status === BriefStatus.PROCESSING;
  }

  public isCompleted(): boolean {
    return this.status === BriefStatus.COMPLETED;
  }

  public updateStatus(status: BriefStatus, metadata?: Record<string, any>): Promise<ContentBrief> {
    const updateData: any = { status };
    if (metadata) {
      updateData.processing_metadata = { ...this.processing_metadata, ...metadata };
    }
    return this.update(updateData);
  }

  public hasAssetType(assetType: AssetType): boolean {
    return this.output_types.includes(assetType);
  }
}

// Initialize the model
ContentBrief.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    club_id: {
      type: DataTypes.UUID,
      allowNull: false,
      references: {
        model: 'clubs',
        key: 'id',
      },
    },
    creator_id: {
      type: DataTypes.UUID,
      allowNull: false,
      references: {
        model: 'users',
        key: 'id',
      },
    },
    title: {
      type: DataTypes.STRING,
      allowNull: false,
      validate: {
        len: [1, 255],
      },
    },
    event_details: {
      type: DataTypes.JSONB,
      allowNull: false,
      validate: {
        isValidEventDetails(value: any) {
          if (!value || typeof value !== 'object') {
            throw new Error('Event details must be an object');
          }
          if (!value.title || !value.date || !value.venue) {
            throw new Error('Event details must include title, date, and venue');
          }
        },
      },
    },
    target_audience: {
      type: DataTypes.STRING,
      allowNull: false,
      validate: {
        len: [1, 500],
      },
    },
    theme: {
      type: DataTypes.STRING,
      allowNull: true,
      validate: {
        len: [1, 255],
      },
    },
    output_types: {
      type: DataTypes.ARRAY(DataTypes.ENUM(...Object.values(AssetType))),
      allowNull: false,
      validate: {
        notEmpty: true,
      },
    },
    voice_input_url: {
      type: DataTypes.STRING,
      allowNull: true,
      validate: {
        isUrl: true,
      },
    },
    reference_images: {
      type: DataTypes.ARRAY(DataTypes.STRING),
      allowNull: false,
      defaultValue: [],
    },
    status: {
      type: DataTypes.ENUM(...Object.values(BriefStatus)),
      allowNull: false,
      defaultValue: BriefStatus.DRAFT,
    },
    processing_metadata: {
      type: DataTypes.JSONB,
      allowNull: true,
      defaultValue: {},
    },
  },
  {
    sequelize,
    modelName: 'ContentBrief',
    tableName: 'content_briefs',
    indexes: [
      {
        fields: ['club_id'],
      },
      {
        fields: ['creator_id'],
      },
      {
        fields: ['status'],
      },
      {
        fields: ['created_at'],
      },
    ],
  }
);

export default ContentBrief;