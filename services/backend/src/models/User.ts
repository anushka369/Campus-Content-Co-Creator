import { DataTypes, Model, Optional, Op } from 'sequelize';
import { sequelize } from '../config/database';

// User roles enum
export enum UserRole {
  STUDENT_ORGANIZER = 'Student_Organizer',
  STUDENT_DESIGNER = 'Student_Designer',
  CLUB_ADMIN = 'Club_Admin',
  VIEWER_APPROVER = 'Viewer_Approver'
}

// User attributes interface
export interface UserAttributes {
  id: string;
  email: string;
  name: string;
  avatar_url?: string;
  role: UserRole;
  google_id?: string;
  microsoft_id?: string;
  club_id?: string;
  is_active: boolean;
  last_login?: Date;
  created_at?: Date;
  updated_at?: Date;
}

// Optional attributes for creation
export interface UserCreationAttributes extends Optional<UserAttributes, 'id' | 'created_at' | 'updated_at' | 'last_login' | 'is_active'> {}

// User model class
export class User extends Model<UserAttributes, UserCreationAttributes> implements UserAttributes {
  public id!: string;
  public email!: string;
  public name!: string;
  public avatar_url?: string;
  public role!: UserRole;
  public google_id?: string;
  public microsoft_id?: string;
  public club_id?: string;
  public is_active!: boolean;
  public last_login?: Date;

  // Timestamps
  public readonly created_at!: Date;
  public readonly updated_at!: Date;

  // Instance methods
  public hasRole(role: UserRole): boolean {
    return this.role === role;
  }

  public hasAnyRole(roles: UserRole[]): boolean {
    return roles.includes(this.role);
  }

  public updateLastLogin(): Promise<User> {
    return this.update({ last_login: new Date() });
  }
}

// Initialize the model
User.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    email: {
      type: DataTypes.STRING,
      allowNull: false,
      unique: true,
      validate: {
        isEmail: true,
      },
    },
    name: {
      type: DataTypes.STRING,
      allowNull: false,
      validate: {
        len: [1, 255],
      },
    },
    avatar_url: {
      type: DataTypes.STRING,
      allowNull: true,
      validate: {
        isUrl: true,
      },
    },
    role: {
      type: DataTypes.ENUM(...Object.values(UserRole)),
      allowNull: false,
      defaultValue: UserRole.STUDENT_ORGANIZER,
    },
    google_id: {
      type: DataTypes.STRING,
      allowNull: true,
      unique: true,
    },
    microsoft_id: {
      type: DataTypes.STRING,
      allowNull: true,
      unique: true,
    },
    club_id: {
      type: DataTypes.UUID,
      allowNull: true,
      references: {
        model: 'clubs',
        key: 'id',
      },
    },
    is_active: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
    },
    last_login: {
      type: DataTypes.DATE,
      allowNull: true,
    },
  },
  {
    sequelize,
    modelName: 'User',
    tableName: 'users',
    indexes: [
      {
        unique: true,
        fields: ['email'],
      },
      {
        unique: true,
        fields: ['google_id'],
        where: {
          google_id: {
            [Op.ne]: null,
          },
        },
      },
      {
        unique: true,
        fields: ['microsoft_id'],
        where: {
          microsoft_id: {
            [Op.ne]: null,
          },
        },
      },
    ],
  }
);

export default User;