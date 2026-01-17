import { DataTypes, Model, Optional } from 'sequelize';
import { sequelize } from '../config/database';

// Enums for AnalyticsEvent
export enum EventType {
  VIEW = 'view',
  CLICK = 'click',
  EXPORT = 'export',
  SHARE = 'share',
  EDIT = 'edit',
  REUSE = 'reuse'
}

// AnalyticsEvent attributes interface
export interface AnalyticsEventAttributes {
  id: string;
  asset_id: string;
  event_type: EventType;
  user_id?: string;
  club_id?: string;
  event_id?: string; // For tracking reuse across events
  metadata: Record<string, any>;
  ip_address?: string;
  user_agent?: string;
  created_at?: Date;
}

// Optional attributes for creation
export interface AnalyticsEventCreationAttributes extends Optional<AnalyticsEventAttributes, 'id' | 'created_at' | 'metadata'> {}

// AnalyticsEvent model class
export class AnalyticsEvent extends Model<AnalyticsEventAttributes, AnalyticsEventCreationAttributes> implements AnalyticsEventAttributes {
  public id!: string;
  public asset_id!: string;
  public event_type!: EventType;
  public user_id?: string;
  public club_id?: string;
  public event_id?: string;
  public metadata!: Record<string, any>;
  public ip_address?: string;
  public user_agent?: string;

  // Timestamps
  public readonly created_at!: Date;
}

// Initialize the model
AnalyticsEvent.init(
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
    event_type: {
      type: DataTypes.ENUM(...Object.values(EventType)),
      allowNull: false,
    },
    user_id: {
      type: DataTypes.UUID,
      allowNull: true,
      references: {
        model: 'users',
        key: 'id',
      },
    },
    club_id: {
      type: DataTypes.UUID,
      allowNull: true,
      references: {
        model: 'clubs',
        key: 'id',
      },
    },
    event_id: {
      type: DataTypes.STRING,
      allowNull: true,
      comment: 'Event identifier for tracking asset reuse across different events',
    },
    metadata: {
      type: DataTypes.JSONB,
      allowNull: false,
      defaultValue: {},
    },
    ip_address: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    user_agent: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
  },
  {
    sequelize,
    modelName: 'AnalyticsEvent',
    tableName: 'analytics_events',
    timestamps: true,
    updatedAt: false, // Analytics events are immutable
    indexes: [
      {
        fields: ['asset_id'],
      },
      {
        fields: ['event_type'],
      },
      {
        fields: ['user_id'],
      },
      {
        fields: ['club_id'],
      },
      {
        fields: ['created_at'],
      },
      {
        fields: ['asset_id', 'event_type'],
      },
    ],
  }
);

export default AnalyticsEvent;
