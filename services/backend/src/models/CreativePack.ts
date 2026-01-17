import { DataTypes, Model, Optional } from 'sequelize';
import { sequelize } from '../config/database';

// Enums for CreativePack
export enum PackStatus {
  GENERATING = 'generating',
  COMPLETED = 'completed',
  FAILED = 'failed',
  ARCHIVED = 'archived'
}

// Generation metadata interface
export interface GenerationMetadata {
  ai_model_version?: string;
  generation_time_ms?: number;
  prompt_tokens?: number;
  completion_tokens?: number;
  image_model?: string;
  text_model?: string;
  started_at?: string;
  generation_parameters?: Record<string, any>;
  error_details?: string;
}

// CreativePack attributes interface
export interface CreativePackAttributes {
  id: string;
  brief_id: string;
  name: string;
  description?: string;
  generation_metadata: GenerationMetadata;
  status: PackStatus;
  total_assets: number;
  completed_assets: number;
  created_at?: Date;
  updated_at?: Date;
}

// Optional attributes for creation
export interface CreativePackCreationAttributes extends Optional<CreativePackAttributes, 'id' | 'created_at' | 'updated_at' | 'status' | 'total_assets' | 'completed_assets' | 'generation_metadata'> {}

// CreativePack model class
export class CreativePack extends Model<CreativePackAttributes, CreativePackCreationAttributes> implements CreativePackAttributes {
  public id!: string;
  public brief_id!: string;
  public name!: string;
  public description?: string;
  public generation_metadata!: GenerationMetadata;
  public status!: PackStatus;
  public total_assets!: number;
  public completed_assets!: number;

  // Timestamps
  public readonly created_at!: Date;
  public readonly updated_at!: Date;

  // Instance methods
  public isCompleted(): boolean {
    return this.status === PackStatus.COMPLETED;
  }

  public isGenerating(): boolean {
    return this.status === PackStatus.GENERATING;
  }

  public getCompletionPercentage(): number {
    if (this.total_assets === 0) return 0;
    return Math.round((this.completed_assets / this.total_assets) * 100);
  }

  public updateProgress(completedAssets: number): Promise<CreativePack> {
    const status = completedAssets >= this.total_assets ? PackStatus.COMPLETED : PackStatus.GENERATING;
    return this.update({ 
      completed_assets: completedAssets,
      status 
    });
  }

  public updateMetadata(metadata: Partial<GenerationMetadata>): Promise<CreativePack> {
    return this.update({
      generation_metadata: { ...this.generation_metadata, ...metadata }
    });
  }

  public markAsFailed(errorDetails: string): Promise<CreativePack> {
    return this.update({
      status: PackStatus.FAILED,
      generation_metadata: {
        ...this.generation_metadata,
        error_details: errorDetails
      }
    });
  }
}

// Initialize the model
CreativePack.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    brief_id: {
      type: DataTypes.UUID,
      allowNull: false,
      references: {
        model: 'content_briefs',
        key: 'id',
      },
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
    generation_metadata: {
      type: DataTypes.JSONB,
      allowNull: false,
      defaultValue: {},
    },
    status: {
      type: DataTypes.ENUM(...Object.values(PackStatus)),
      allowNull: false,
      defaultValue: PackStatus.GENERATING,
    },
    total_assets: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
      validate: {
        min: 0,
      },
    },
    completed_assets: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
      validate: {
        min: 0,
      },
    },
  },
  {
    sequelize,
    modelName: 'CreativePack',
    tableName: 'creative_packs',
    indexes: [
      {
        fields: ['brief_id'],
      },
      {
        fields: ['status'],
      },
      {
        fields: ['created_at'],
      },
    ],
    validate: {
      completedAssetsNotExceedTotal() {
        if ((this as any).completed_assets > (this as any).total_assets) {
          throw new Error('Completed assets cannot exceed total assets');
        }
      },
    },
  }
);

export default CreativePack;