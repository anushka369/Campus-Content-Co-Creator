import { DataTypes, Model, Optional } from 'sequelize';
import { sequelize } from '../config/database';

// Brand kit related interfaces
export interface LogoAsset {
  id: string;
  name: string;
  url: string;
  format: string;
  usage: 'primary' | 'secondary' | 'monochrome' | 'icon';
  dimensions: { width: number; height: number };
}

export interface ColorSpec {
  name: string;
  hex: string;
  rgb: { r: number; g: number; b: number };
  usage: 'primary' | 'secondary' | 'accent' | 'neutral';
  accessibility_notes?: string;
}

export interface TypographySpec {
  primary_font: {
    name: string;
    family: string;
    weights: number[];
    fallbacks: string[];
  };
  secondary_font?: {
    name: string;
    family: string;
    weights: number[];
    fallbacks: string[];
  };
  heading_styles: Record<string, any>;
  body_styles: Record<string, any>;
}

// BrandKit attributes interface
export interface BrandKitAttributes {
  id: string;
  club_id: string;
  name: string;
  version: number;
  logos: LogoAsset[];
  color_palette: ColorSpec[];
  typography: TypographySpec;
  tone_guidelines: string;
  usage_rules: string;
  brand_voice?: string;
  do_and_donts?: Record<string, string[]>;
  is_active: boolean;
  compliance_checked: boolean;
  last_validation_date?: Date;
  created_by: string;
  created_at?: Date;
  updated_at?: Date;
}

// Optional attributes for creation
export interface BrandKitCreationAttributes extends Optional<BrandKitAttributes, 'id' | 'created_at' | 'updated_at' | 'version' | 'is_active' | 'compliance_checked'> {}

// BrandKit model class
export class BrandKit extends Model<BrandKitAttributes, BrandKitCreationAttributes> implements BrandKitAttributes {
  public id!: string;
  public club_id!: string;
  public name!: string;
  public version!: number;
  public logos!: LogoAsset[];
  public color_palette!: ColorSpec[];
  public typography!: TypographySpec;
  public tone_guidelines!: string;
  public usage_rules!: string;
  public brand_voice?: string;
  public do_and_donts?: Record<string, string[]>;
  public is_active!: boolean;
  public compliance_checked!: boolean;
  public last_validation_date?: Date;
  public created_by!: string;

  // Timestamps
  public readonly created_at!: Date;
  public readonly updated_at!: Date;

  // Instance methods
  public isActive(): boolean {
    return this.is_active;
  }

  public isComplianceChecked(): boolean {
    return this.compliance_checked;
  }

  public getPrimaryLogo(): LogoAsset | undefined {
    return this.logos.find(logo => logo.usage === 'primary');
  }

  public getPrimaryColors(): ColorSpec[] {
    return this.color_palette.filter(color => color.usage === 'primary');
  }

  public getSecondaryColors(): ColorSpec[] {
    return this.color_palette.filter(color => color.usage === 'secondary');
  }

  public activate(): Promise<BrandKit> {
    return this.update({ is_active: true });
  }

  public deactivate(): Promise<BrandKit> {
    return this.update({ is_active: false });
  }

  public incrementVersion(): Promise<BrandKit> {
    return this.update({ version: this.version + 1 });
  }

  public markComplianceChecked(isCompliant: boolean): Promise<BrandKit> {
    return this.update({
      compliance_checked: isCompliant,
      last_validation_date: new Date()
    });
  }

  public addLogo(logo: Omit<LogoAsset, 'id'>): Promise<BrandKit> {
    const newLogo: LogoAsset = {
      ...logo,
      id: `logo_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
    };
    
    return this.update({
      logos: [...this.logos, newLogo]
    });
  }

  public removeLogo(logoId: string): Promise<BrandKit> {
    return this.update({
      logos: this.logos.filter(logo => logo.id !== logoId)
    });
  }

  public addColor(color: ColorSpec): Promise<BrandKit> {
    return this.update({
      color_palette: [...this.color_palette, color]
    });
  }

  public removeColor(colorName: string): Promise<BrandKit> {
    return this.update({
      color_palette: this.color_palette.filter(color => color.name !== colorName)
    });
  }

  public updateTypography(typography: Partial<TypographySpec>): Promise<BrandKit> {
    return this.update({
      typography: { ...this.typography, ...typography }
    });
  }
}

// Initialize the model
BrandKit.init(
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
    name: {
      type: DataTypes.STRING,
      allowNull: false,
      validate: {
        len: [1, 255],
      },
    },
    version: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 1,
      validate: {
        min: 1,
      },
    },
    logos: {
      type: DataTypes.JSONB,
      allowNull: false,
      defaultValue: [],
      validate: {
        isValidLogos(value: any) {
          if (!Array.isArray(value)) {
            throw new Error('Logos must be an array');
          }
          for (const logo of value) {
            if (!logo.id || !logo.name || !logo.url || !logo.usage) {
              throw new Error('Each logo must have id, name, url, and usage');
            }
          }
        },
      },
    },
    color_palette: {
      type: DataTypes.JSONB,
      allowNull: false,
      defaultValue: [],
      validate: {
        isValidColors(value: any) {
          if (!Array.isArray(value)) {
            throw new Error('Color palette must be an array');
          }
          for (const color of value) {
            if (!color.name || !color.hex || !color.rgb || !color.usage) {
              throw new Error('Each color must have name, hex, rgb, and usage');
            }
          }
        },
      },
    },
    typography: {
      type: DataTypes.JSONB,
      allowNull: false,
      validate: {
        isValidTypography(value: any) {
          if (!value || !value.primary_font) {
            throw new Error('Typography must include primary_font');
          }
          if (!value.primary_font.name || !value.primary_font.family) {
            throw new Error('Primary font must have name and family');
          }
        },
      },
    },
    tone_guidelines: {
      type: DataTypes.TEXT,
      allowNull: false,
      validate: {
        len: [1, 5000],
      },
    },
    usage_rules: {
      type: DataTypes.TEXT,
      allowNull: false,
      validate: {
        len: [1, 5000],
      },
    },
    brand_voice: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    do_and_donts: {
      type: DataTypes.JSONB,
      allowNull: true,
      defaultValue: { dos: [], donts: [] },
    },
    is_active: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
    },
    compliance_checked: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
    last_validation_date: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    created_by: {
      type: DataTypes.UUID,
      allowNull: false,
      references: {
        model: 'users',
        key: 'id',
      },
    },
  },
  {
    sequelize,
    modelName: 'BrandKit',
    tableName: 'brand_kits',
    indexes: [
      {
        fields: ['club_id'],
      },
      {
        fields: ['is_active'],
      },
      {
        fields: ['compliance_checked'],
      },
      {
        fields: ['version'],
      },
      {
        fields: ['created_by'],
      },
    ],
  }
);

export default BrandKit;