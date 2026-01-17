import { DataTypes, Model, Optional } from 'sequelize';
import { sequelize } from '../config/database';

// Club attributes interface
export interface ClubAttributes {
  id: string;
  name: string;
  description?: string;
  university: string;
  category: string;
  logo_url?: string;
  website_url?: string;
  contact_email: string;
  is_active: boolean;
  settings: Record<string, any>;
  created_at?: Date;
  updated_at?: Date;
}

// Optional attributes for creation
export interface ClubCreationAttributes extends Optional<ClubAttributes, 'id' | 'created_at' | 'updated_at' | 'is_active' | 'settings'> {}

// Club model class
export class Club extends Model<ClubAttributes, ClubCreationAttributes> implements ClubAttributes {
  public id!: string;
  public name!: string;
  public description?: string;
  public university!: string;
  public category!: string;
  public logo_url?: string;
  public website_url?: string;
  public contact_email!: string;
  public is_active!: boolean;
  public settings!: Record<string, any>;

  // Timestamps
  public readonly created_at!: Date;
  public readonly updated_at!: Date;

  // Instance methods
  public isActive(): boolean {
    return this.is_active;
  }

  public updateSettings(newSettings: Record<string, any>): Promise<Club> {
    return this.update({ 
      settings: { ...this.settings, ...newSettings } 
    });
  }
}

// Initialize the model
Club.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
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
    university: {
      type: DataTypes.STRING,
      allowNull: false,
      validate: {
        len: [1, 255],
      },
    },
    category: {
      type: DataTypes.STRING,
      allowNull: false,
      validate: {
        len: [1, 100],
      },
    },
    logo_url: {
      type: DataTypes.STRING,
      allowNull: true,
      validate: {
        isUrl: true,
      },
    },
    website_url: {
      type: DataTypes.STRING,
      allowNull: true,
      validate: {
        isUrl: true,
      },
    },
    contact_email: {
      type: DataTypes.STRING,
      allowNull: false,
      validate: {
        isEmail: true,
      },
    },
    is_active: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
    },
    settings: {
      type: DataTypes.JSONB,
      allowNull: false,
      defaultValue: {},
    },
  },
  {
    sequelize,
    modelName: 'Club',
    tableName: 'clubs',
    indexes: [
      {
        fields: ['name', 'university'],
      },
      {
        fields: ['category'],
      },
      {
        fields: ['is_active'],
      },
    ],
  }
);

export default Club;