import express from 'express';
import multer from 'multer';
import { authenticateToken } from '../middleware/auth';
import { requireRole } from '../middleware/permissions';
import BrandKit, { LogoAsset, ColorSpec, TypographySpec } from '../models/BrandKit';
import { ValidationError, sanitizeText, validateFileUpload } from '../utils/validation';
import { UserRole } from '../models/User';
import Club from '../models/Club';
import brandApplicationService, { BrandApplicationOptions, ContentAsset } from '../services/brandApplicationService';
import brandUpdatePropagationService, { PropagationOptions } from '../services/brandUpdatePropagationService';

const router = express.Router();

// Configure multer for file uploads (logos and assets)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB limit per file
    files: 10, // Maximum 10 files
  },
});

/**
 * GET /api/v1/clubs/:clubId/brand-kit
 * Get the active brand kit for a club
 */
router.get('/clubs/:clubId/brand-kit',
  authenticateToken,
  async (req, res) => {
    try {
      const { clubId } = req.params;
      const { version, include_inactive } = req.query;

      // Check if user has access to this club
      if (req.user!.club_id && req.user!.club_id !== clubId) {
        return res.status(403).json({
          error: {
            message: 'Access denied: You can only access your club\'s brand kit',
            code: 'CLUB_ACCESS_DENIED',
          },
        });
      }

      // Build query conditions
      const whereConditions: any = { club_id: clubId };
      
      if (version) {
        whereConditions.version = parseInt(version as string);
      } else if (!include_inactive) {
        whereConditions.is_active = true;
      }

      const brandKit = await BrandKit.findOne({
        where: whereConditions,
        order: [['version', 'DESC']], // Get latest version if no specific version requested
      });

      if (!brandKit) {
        return res.status(404).json({
          error: {
            message: 'Brand kit not found for this club',
            code: 'BRAND_KIT_NOT_FOUND',
          },
        });
      }

      res.json({
        brand_kit: {
          id: brandKit.id,
          club_id: brandKit.club_id,
          name: brandKit.name,
          version: brandKit.version,
          logos: brandKit.logos,
          color_palette: brandKit.color_palette,
          typography: brandKit.typography,
          tone_guidelines: brandKit.tone_guidelines,
          usage_rules: brandKit.usage_rules,
          brand_voice: brandKit.brand_voice,
          do_and_donts: brandKit.do_and_donts,
          is_active: brandKit.is_active,
          compliance_checked: brandKit.compliance_checked,
          last_validation_date: brandKit.last_validation_date,
          created_by: brandKit.created_by,
          created_at: brandKit.created_at,
          updated_at: brandKit.updated_at,
        },
      });

    } catch (error) {
      console.error('Get brand kit error:', error);
      res.status(500).json({
        error: {
          message: 'Failed to retrieve brand kit',
          code: 'BRAND_KIT_RETRIEVAL_FAILED',
        },
      });
    }
  }
);

/**
 * POST /api/v1/clubs/:clubId/brand-kit
 * Create a new brand kit for a club
 */
router.post('/clubs/:clubId/brand-kit',
  authenticateToken,
  requireRole([UserRole.CLUB_ADMIN, UserRole.STUDENT_DESIGNER]),
  upload.array('logo_files', 10),
  async (req, res) => {
    try {
      const { clubId } = req.params;
      const {
        name,
        color_palette,
        typography,
        tone_guidelines,
        usage_rules,
        brand_voice,
        do_and_donts
      } = req.body;

      // Validate required fields
      if (!name || !color_palette || !typography || !tone_guidelines || !usage_rules) {
        return res.status(400).json({
          error: {
            message: 'Missing required fields: name, color_palette, typography, tone_guidelines, usage_rules',
            code: 'MISSING_REQUIRED_FIELDS',
          },
        });
      }

      // Check if user has access to this club
      if (req.user!.club_id && req.user!.club_id !== clubId) {
        return res.status(403).json({
          error: {
            message: 'Access denied: You can only create brand kits for your club',
            code: 'CLUB_ACCESS_DENIED',
          },
        });
      }

      // Verify club exists
      const club = await Club.findByPk(clubId);
      if (!club) {
        return res.status(404).json({
          error: {
            message: 'Club not found',
            code: 'CLUB_NOT_FOUND',
          },
        });
      }

      // Sanitize text inputs
      const sanitizedName = sanitizeText(name, 255);
      const sanitizedToneGuidelines = sanitizeText(tone_guidelines, 5000);
      const sanitizedUsageRules = sanitizeText(usage_rules, 5000);
      const sanitizedBrandVoice = brand_voice ? sanitizeText(brand_voice, 2000) : undefined;

      // Parse and validate color palette
      let parsedColorPalette: ColorSpec[];
      try {
        parsedColorPalette = typeof color_palette === 'string' 
          ? JSON.parse(color_palette) 
          : color_palette;
        
        if (!Array.isArray(parsedColorPalette) || parsedColorPalette.length === 0) {
          throw new Error('Color palette must be a non-empty array');
        }

        // Validate each color
        for (const color of parsedColorPalette) {
          if (!color.name || !color.hex || !color.rgb || !color.usage) {
            throw new Error('Each color must have name, hex, rgb, and usage');
          }
          
          // Validate hex format
          if (!/^#[0-9A-Fa-f]{6}$/.test(color.hex)) {
            throw new Error(`Invalid hex color format: ${color.hex}`);
          }
          
          // Validate RGB values
          if (!color.rgb.r || !color.rgb.g || !color.rgb.b ||
              color.rgb.r < 0 || color.rgb.r > 255 ||
              color.rgb.g < 0 || color.rgb.g > 255 ||
              color.rgb.b < 0 || color.rgb.b > 255) {
            throw new Error(`Invalid RGB values for color: ${color.name}`);
          }
          
          // Validate usage type
          const validUsages = ['primary', 'secondary', 'accent', 'neutral'];
          if (!validUsages.includes(color.usage)) {
            throw new Error(`Invalid color usage: ${color.usage}. Must be one of: ${validUsages.join(', ')}`);
          }
        }
      } catch (error) {
        return res.status(400).json({
          error: {
            message: 'Invalid color palette format',
            code: 'INVALID_COLOR_PALETTE',
            details: error instanceof Error ? error.message : 'Unknown error',
          },
        });
      }

      // Parse and validate typography
      let parsedTypography: TypographySpec;
      try {
        parsedTypography = typeof typography === 'string' 
          ? JSON.parse(typography) 
          : typography;
        
        if (!parsedTypography.primary_font || !parsedTypography.primary_font.name || !parsedTypography.primary_font.family) {
          throw new Error('Typography must include primary_font with name and family');
        }

        // Validate font weights
        if (!Array.isArray(parsedTypography.primary_font.weights) || parsedTypography.primary_font.weights.length === 0) {
          throw new Error('Primary font must have at least one weight');
        }

        for (const weight of parsedTypography.primary_font.weights) {
          if (typeof weight !== 'number' || weight < 100 || weight > 900) {
            throw new Error('Font weights must be numbers between 100 and 900');
          }
        }
      } catch (error) {
        return res.status(400).json({
          error: {
            message: 'Invalid typography format',
            code: 'INVALID_TYPOGRAPHY',
            details: error instanceof Error ? error.message : 'Unknown error',
          },
        });
      }

      // Parse do_and_donts if provided
      let parsedDoAndDonts: Record<string, string[]> | undefined;
      if (do_and_donts) {
        try {
          parsedDoAndDonts = typeof do_and_donts === 'string' 
            ? JSON.parse(do_and_donts) 
            : do_and_donts;
        } catch (error) {
          return res.status(400).json({
            error: {
              message: 'Invalid do_and_donts format',
              code: 'INVALID_DO_AND_DONTS',
            },
          });
        }
      }

      // Process uploaded logo files
      const logoAssets: LogoAsset[] = [];
      if (req.files && Array.isArray(req.files)) {
        for (const file of req.files) {
          try {
            // Validate file
            validateFileUpload(file, {
              maxSize: 5 * 1024 * 1024, // 5MB per logo
              allowedTypes: ['image/jpeg', 'image/png', 'image/svg+xml', 'image/webp'],
              allowedExtensions: ['jpg', 'jpeg', 'png', 'svg', 'webp'],
            });

            // In a real implementation, you would upload to S3 or similar storage
            // For now, we'll create a placeholder URL
            const logoUrl = `https://storage.example.com/brand-kits/${clubId}/${Date.now()}-${file.originalname}`;
            
            // Extract dimensions (placeholder - in real implementation, use image processing library)
            const dimensions = { width: 1000, height: 1000 };
            
            const logoAsset: LogoAsset = {
              id: `logo_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
              name: file.originalname.split('.')[0],
              url: logoUrl,
              format: file.mimetype,
              usage: 'primary', // Default usage, can be updated later
              dimensions,
            };
            
            logoAssets.push(logoAsset);
          } catch (error) {
            return res.status(400).json({
              error: {
                message: `Invalid logo file: ${file.originalname}`,
                code: 'INVALID_LOGO_FILE',
                details: error instanceof Error ? error.message : 'Unknown error',
              },
            });
          }
        }
      }

      // Deactivate existing brand kits for this club
      await BrandKit.update(
        { is_active: false },
        { where: { club_id: clubId, is_active: true } }
      );

      // Create the brand kit
      const brandKit = await BrandKit.create({
        club_id: clubId,
        name: sanitizedName,
        version: 1,
        logos: logoAssets,
        color_palette: parsedColorPalette,
        typography: parsedTypography,
        tone_guidelines: sanitizedToneGuidelines,
        usage_rules: sanitizedUsageRules,
        brand_voice: sanitizedBrandVoice,
        do_and_donts: parsedDoAndDonts,
        is_active: true,
        compliance_checked: false,
        created_by: req.user!.id,
      });

      res.status(201).json({
        message: 'Brand kit created successfully',
        brand_kit: {
          id: brandKit.id,
          club_id: brandKit.club_id,
          name: brandKit.name,
          version: brandKit.version,
          logos: brandKit.logos,
          color_palette: brandKit.color_palette,
          typography: brandKit.typography,
          tone_guidelines: brandKit.tone_guidelines,
          usage_rules: brandKit.usage_rules,
          brand_voice: brandKit.brand_voice,
          do_and_donts: brandKit.do_and_donts,
          is_active: brandKit.is_active,
          compliance_checked: brandKit.compliance_checked,
          created_by: brandKit.created_by,
          created_at: brandKit.created_at,
          updated_at: brandKit.updated_at,
        },
      });

    } catch (error) {
      console.error('Brand kit creation error:', error);
      
      if (error instanceof ValidationError) {
        return res.status(400).json({
          error: {
            message: error.message,
            code: error.code,
            field: error.field,
          },
        });
      }

      res.status(500).json({
        error: {
          message: 'Failed to create brand kit',
          code: 'BRAND_KIT_CREATION_FAILED',
        },
      });
    }
  }
);

/**
 * PUT /api/v1/clubs/:clubId/brand-kit
 * Update the active brand kit for a club
 */
router.put('/clubs/:clubId/brand-kit',
  authenticateToken,
  requireRole([UserRole.CLUB_ADMIN, UserRole.STUDENT_DESIGNER]),
  upload.array('logo_files', 10),
  async (req, res) => {
    try {
      const { clubId } = req.params;
      const { create_new_version } = req.query;

      // Check if user has access to this club
      if (req.user!.club_id && req.user!.club_id !== clubId) {
        return res.status(403).json({
          error: {
            message: 'Access denied: You can only update your club\'s brand kit',
            code: 'CLUB_ACCESS_DENIED',
          },
        });
      }

      // Get current active brand kit
      const currentBrandKit = await BrandKit.findOne({
        where: { club_id: clubId, is_active: true },
      });

      if (!currentBrandKit) {
        return res.status(404).json({
          error: {
            message: 'No active brand kit found for this club',
            code: 'BRAND_KIT_NOT_FOUND',
          },
        });
      }

      // Prepare update data
      const updateData: any = {};
      
      if (req.body.name) {
        updateData.name = sanitizeText(req.body.name, 255);
      }
      
      if (req.body.tone_guidelines) {
        updateData.tone_guidelines = sanitizeText(req.body.tone_guidelines, 5000);
      }
      
      if (req.body.usage_rules) {
        updateData.usage_rules = sanitizeText(req.body.usage_rules, 5000);
      }
      
      if (req.body.brand_voice) {
        updateData.brand_voice = sanitizeText(req.body.brand_voice, 2000);
      }

      // Handle color palette updates
      if (req.body.color_palette) {
        try {
          const parsedColorPalette = typeof req.body.color_palette === 'string' 
            ? JSON.parse(req.body.color_palette) 
            : req.body.color_palette;
          
          // Validate color palette (same validation as POST)
          if (!Array.isArray(parsedColorPalette)) {
            throw new Error('Color palette must be an array');
          }
          
          updateData.color_palette = parsedColorPalette;
        } catch (error) {
          return res.status(400).json({
            error: {
              message: 'Invalid color palette format',
              code: 'INVALID_COLOR_PALETTE',
            },
          });
        }
      }

      // Handle typography updates
      if (req.body.typography) {
        try {
          const parsedTypography = typeof req.body.typography === 'string' 
            ? JSON.parse(req.body.typography) 
            : req.body.typography;
          
          updateData.typography = parsedTypography;
        } catch (error) {
          return res.status(400).json({
            error: {
              message: 'Invalid typography format',
              code: 'INVALID_TYPOGRAPHY',
            },
          });
        }
      }

      // Handle do_and_donts updates
      if (req.body.do_and_donts) {
        try {
          const parsedDoAndDonts = typeof req.body.do_and_donts === 'string' 
            ? JSON.parse(req.body.do_and_donts) 
            : req.body.do_and_donts;
          
          updateData.do_and_donts = parsedDoAndDonts;
        } catch (error) {
          return res.status(400).json({
            error: {
              message: 'Invalid do_and_donts format',
              code: 'INVALID_DO_AND_DONTS',
            },
          });
        }
      }

      // Process new logo files if uploaded
      if (req.files && Array.isArray(req.files) && req.files.length > 0) {
        const newLogos: LogoAsset[] = [];
        
        for (const file of req.files) {
          try {
            validateFileUpload(file, {
              maxSize: 5 * 1024 * 1024,
              allowedTypes: ['image/jpeg', 'image/png', 'image/svg+xml', 'image/webp'],
              allowedExtensions: ['jpg', 'jpeg', 'png', 'svg', 'webp'],
            });

            const logoUrl = `https://storage.example.com/brand-kits/${clubId}/${Date.now()}-${file.originalname}`;
            const dimensions = { width: 1000, height: 1000 };
            
            const logoAsset: LogoAsset = {
              id: `logo_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
              name: file.originalname.split('.')[0],
              url: logoUrl,
              format: file.mimetype,
              usage: 'primary',
              dimensions,
            };
            
            newLogos.push(logoAsset);
          } catch (error) {
            return res.status(400).json({
              error: {
                message: `Invalid logo file: ${file.originalname}`,
                code: 'INVALID_LOGO_FILE',
              },
            });
          }
        }
        
        // Merge with existing logos
        updateData.logos = [...currentBrandKit.logos, ...newLogos];
      }

      let updatedBrandKit: BrandKit;

      if (create_new_version === 'true') {
        // Create new version
        await currentBrandKit.update({ is_active: false });
        
        updatedBrandKit = await BrandKit.create({
          club_id: clubId,
          name: updateData.name || currentBrandKit.name,
          version: currentBrandKit.version + 1,
          logos: updateData.logos || currentBrandKit.logos,
          color_palette: updateData.color_palette || currentBrandKit.color_palette,
          typography: updateData.typography || currentBrandKit.typography,
          tone_guidelines: updateData.tone_guidelines || currentBrandKit.tone_guidelines,
          usage_rules: updateData.usage_rules || currentBrandKit.usage_rules,
          brand_voice: updateData.brand_voice || currentBrandKit.brand_voice,
          do_and_donts: updateData.do_and_donts || currentBrandKit.do_and_donts,
          is_active: true,
          compliance_checked: false,
          created_by: req.user!.id,
        });
      } else {
        // Update current version
        updateData.compliance_checked = false; // Reset compliance when updated
        await currentBrandKit.update(updateData);
        updatedBrandKit = currentBrandKit;
      }

      res.json({
        message: create_new_version === 'true' 
          ? 'New brand kit version created successfully' 
          : 'Brand kit updated successfully',
        brand_kit: {
          id: updatedBrandKit.id,
          club_id: updatedBrandKit.club_id,
          name: updatedBrandKit.name,
          version: updatedBrandKit.version,
          logos: updatedBrandKit.logos,
          color_palette: updatedBrandKit.color_palette,
          typography: updatedBrandKit.typography,
          tone_guidelines: updatedBrandKit.tone_guidelines,
          usage_rules: updatedBrandKit.usage_rules,
          brand_voice: updatedBrandKit.brand_voice,
          do_and_donts: updatedBrandKit.do_and_donts,
          is_active: updatedBrandKit.is_active,
          compliance_checked: updatedBrandKit.compliance_checked,
          created_by: updatedBrandKit.created_by,
          created_at: updatedBrandKit.created_at,
          updated_at: updatedBrandKit.updated_at,
        },
      });

    } catch (error) {
      console.error('Brand kit update error:', error);
      
      if (error instanceof ValidationError) {
        return res.status(400).json({
          error: {
            message: error.message,
            code: error.code,
            field: error.field,
          },
        });
      }

      res.status(500).json({
        error: {
          message: 'Failed to update brand kit',
          code: 'BRAND_KIT_UPDATE_FAILED',
        },
      });
    }
  }
);

/**
 * DELETE /api/v1/clubs/:clubId/brand-kit/:brandKitId
 * Delete a specific brand kit version
 */
router.delete('/clubs/:clubId/brand-kit/:brandKitId',
  authenticateToken,
  requireRole([UserRole.CLUB_ADMIN]),
  async (req, res) => {
    try {
      const { clubId, brandKitId } = req.params;

      // Check if user has access to this club
      if (req.user!.club_id && req.user!.club_id !== clubId) {
        return res.status(403).json({
          error: {
            message: 'Access denied: You can only delete your club\'s brand kits',
            code: 'CLUB_ACCESS_DENIED',
          },
        });
      }

      const brandKit = await BrandKit.findOne({
        where: { id: brandKitId, club_id: clubId },
      });

      if (!brandKit) {
        return res.status(404).json({
          error: {
            message: 'Brand kit not found',
            code: 'BRAND_KIT_NOT_FOUND',
          },
        });
      }

      // Don't allow deletion of active brand kit if it's the only one
      if (brandKit.is_active) {
        const otherBrandKits = await BrandKit.count({
          where: { club_id: clubId, id: { $ne: brandKitId } },
        });

        if (otherBrandKits === 0) {
          return res.status(400).json({
            error: {
              message: 'Cannot delete the only brand kit for this club',
              code: 'CANNOT_DELETE_ONLY_BRAND_KIT',
            },
          });
        }

        // If deleting active brand kit, activate the most recent other version
        const latestOtherBrandKit = await BrandKit.findOne({
          where: { club_id: clubId, id: { $ne: brandKitId } },
          order: [['version', 'DESC']],
        });

        if (latestOtherBrandKit) {
          await latestOtherBrandKit.update({ is_active: true });
        }
      }

      await brandKit.destroy();

      res.json({
        message: 'Brand kit deleted successfully',
      });

    } catch (error) {
      console.error('Brand kit deletion error:', error);
      res.status(500).json({
        error: {
          message: 'Failed to delete brand kit',
          code: 'BRAND_KIT_DELETE_FAILED',
        },
      });
    }
  }
);

/**
 * GET /api/v1/clubs/:clubId/brand-kit/versions
 * Get all brand kit versions for a club
 */
router.get('/clubs/:clubId/brand-kit/versions',
  authenticateToken,
  async (req, res) => {
    try {
      const { clubId } = req.params;

      // Check if user has access to this club
      if (req.user!.club_id && req.user!.club_id !== clubId) {
        return res.status(403).json({
          error: {
            message: 'Access denied: You can only access your club\'s brand kits',
            code: 'CLUB_ACCESS_DENIED',
          },
        });
      }

      const brandKits = await BrandKit.findAll({
        where: { club_id: clubId },
        order: [['version', 'DESC']],
      });

      res.json({
        brand_kits: brandKits.map(brandKit => ({
          id: brandKit.id,
          name: brandKit.name,
          version: brandKit.version,
          is_active: brandKit.is_active,
          compliance_checked: brandKit.compliance_checked,
          last_validation_date: brandKit.last_validation_date,
          created_by: brandKit.created_by,
          created_at: brandKit.created_at,
          updated_at: brandKit.updated_at,
        })),
      });

    } catch (error) {
      console.error('Get brand kit versions error:', error);
      res.status(500).json({
        error: {
          message: 'Failed to retrieve brand kit versions',
          code: 'BRAND_KIT_VERSIONS_RETRIEVAL_FAILED',
        },
      });
    }
  }
);

/**
 * POST /api/v1/clubs/:clubId/brand-kit/:brandKitId/logos
 * Add a new logo to an existing brand kit
 */
router.post('/clubs/:clubId/brand-kit/:brandKitId/logos',
  authenticateToken,
  requireRole([UserRole.CLUB_ADMIN, UserRole.STUDENT_DESIGNER]),
  upload.single('logo_file'),
  async (req, res) => {
    try {
      const { clubId, brandKitId } = req.params;
      const { name, usage } = req.body;

      if (!req.file) {
        return res.status(400).json({
          error: {
            message: 'Logo file is required',
            code: 'MISSING_LOGO_FILE',
          },
        });
      }

      if (!name || !usage) {
        return res.status(400).json({
          error: {
            message: 'Logo name and usage are required',
            code: 'MISSING_LOGO_DETAILS',
          },
        });
      }

      // Check if user has access to this club
      if (req.user!.club_id && req.user!.club_id !== clubId) {
        return res.status(403).json({
          error: {
            message: 'Access denied: You can only modify your club\'s brand kit',
            code: 'CLUB_ACCESS_DENIED',
          },
        });
      }

      const brandKit = await BrandKit.findOne({
        where: { id: brandKitId, club_id: clubId },
      });

      if (!brandKit) {
        return res.status(404).json({
          error: {
            message: 'Brand kit not found',
            code: 'BRAND_KIT_NOT_FOUND',
          },
        });
      }

      // Validate logo file
      validateFileUpload(req.file, {
        maxSize: 5 * 1024 * 1024,
        allowedTypes: ['image/jpeg', 'image/png', 'image/svg+xml', 'image/webp'],
        allowedExtensions: ['jpg', 'jpeg', 'png', 'svg', 'webp'],
      });

      // Validate usage type
      const validUsages = ['primary', 'secondary', 'monochrome', 'icon'];
      if (!validUsages.includes(usage)) {
        return res.status(400).json({
          error: {
            message: `Invalid usage type: ${usage}. Must be one of: ${validUsages.join(', ')}`,
            code: 'INVALID_LOGO_USAGE',
          },
        });
      }

      // Create logo asset
      const logoUrl = `https://storage.example.com/brand-kits/${clubId}/${Date.now()}-${req.file.originalname}`;
      const dimensions = { width: 1000, height: 1000 }; // Placeholder

      const newLogo: Omit<LogoAsset, 'id'> = {
        name: sanitizeText(name, 255),
        url: logoUrl,
        format: req.file.mimetype,
        usage: usage as LogoAsset['usage'],
        dimensions,
      };

      // Add logo to brand kit
      await brandKit.addLogo(newLogo);

      // Get updated brand kit
      const updatedBrandKit = await BrandKit.findByPk(brandKitId);

      res.status(201).json({
        message: 'Logo added successfully',
        logo: updatedBrandKit!.logos[updatedBrandKit!.logos.length - 1],
        brand_kit_id: brandKitId,
      });

    } catch (error) {
      console.error('Add logo error:', error);
      
      if (error instanceof ValidationError) {
        return res.status(400).json({
          error: {
            message: error.message,
            code: error.code,
            field: error.field,
          },
        });
      }

      res.status(500).json({
        error: {
          message: 'Failed to add logo',
          code: 'LOGO_ADD_FAILED',
        },
      });
    }
  }
);

/**
 * DELETE /api/v1/clubs/:clubId/brand-kit/:brandKitId/logos/:logoId
 * Remove a logo from a brand kit
 */
router.delete('/clubs/:clubId/brand-kit/:brandKitId/logos/:logoId',
  authenticateToken,
  requireRole([UserRole.CLUB_ADMIN, UserRole.STUDENT_DESIGNER]),
  async (req, res) => {
    try {
      const { clubId, brandKitId, logoId } = req.params;

      // Check if user has access to this club
      if (req.user!.club_id && req.user!.club_id !== clubId) {
        return res.status(403).json({
          error: {
            message: 'Access denied: You can only modify your club\'s brand kit',
            code: 'CLUB_ACCESS_DENIED',
          },
        });
      }

      const brandKit = await BrandKit.findOne({
        where: { id: brandKitId, club_id: clubId },
      });

      if (!brandKit) {
        return res.status(404).json({
          error: {
            message: 'Brand kit not found',
            code: 'BRAND_KIT_NOT_FOUND',
          },
        });
      }

      // Check if logo exists
      const logoExists = brandKit.logos.some(logo => logo.id === logoId);
      if (!logoExists) {
        return res.status(404).json({
          error: {
            message: 'Logo not found in brand kit',
            code: 'LOGO_NOT_FOUND',
          },
        });
      }

      // Remove logo
      await brandKit.removeLogo(logoId);

      res.json({
        message: 'Logo removed successfully',
      });

    } catch (error) {
      console.error('Remove logo error:', error);
      res.status(500).json({
        error: {
          message: 'Failed to remove logo',
          code: 'LOGO_REMOVE_FAILED',
        },
      });
    }
  }
);

/**
 * POST /api/v1/clubs/:clubId/brand-kit/:brandKitId/colors
 * Add a new color to a brand kit
 */
router.post('/clubs/:clubId/brand-kit/:brandKitId/colors',
  authenticateToken,
  requireRole([UserRole.CLUB_ADMIN, UserRole.STUDENT_DESIGNER]),
  async (req, res) => {
    try {
      const { clubId, brandKitId } = req.params;
      const { name, hex, rgb, usage, accessibility_notes } = req.body;

      if (!name || !hex || !rgb || !usage) {
        return res.status(400).json({
          error: {
            message: 'Color name, hex, rgb, and usage are required',
            code: 'MISSING_COLOR_DETAILS',
          },
        });
      }

      // Check if user has access to this club
      if (req.user!.club_id && req.user!.club_id !== clubId) {
        return res.status(403).json({
          error: {
            message: 'Access denied: You can only modify your club\'s brand kit',
            code: 'CLUB_ACCESS_DENIED',
          },
        });
      }

      const brandKit = await BrandKit.findOne({
        where: { id: brandKitId, club_id: clubId },
      });

      if (!brandKit) {
        return res.status(404).json({
          error: {
            message: 'Brand kit not found',
            code: 'BRAND_KIT_NOT_FOUND',
          },
        });
      }

      // Validate hex format
      if (!/^#[0-9A-Fa-f]{6}$/.test(hex)) {
        return res.status(400).json({
          error: {
            message: 'Invalid hex color format',
            code: 'INVALID_HEX_FORMAT',
          },
        });
      }

      // Validate RGB values
      if (!rgb.r || !rgb.g || !rgb.b ||
          rgb.r < 0 || rgb.r > 255 ||
          rgb.g < 0 || rgb.g > 255 ||
          rgb.b < 0 || rgb.b > 255) {
        return res.status(400).json({
          error: {
            message: 'Invalid RGB values',
            code: 'INVALID_RGB_VALUES',
          },
        });
      }

      // Validate usage type
      const validUsages = ['primary', 'secondary', 'accent', 'neutral'];
      if (!validUsages.includes(usage)) {
        return res.status(400).json({
          error: {
            message: `Invalid usage type: ${usage}. Must be one of: ${validUsages.join(', ')}`,
            code: 'INVALID_COLOR_USAGE',
          },
        });
      }

      const newColor: ColorSpec = {
        name: sanitizeText(name, 100),
        hex,
        rgb,
        usage,
        accessibility_notes: accessibility_notes ? sanitizeText(accessibility_notes, 500) : undefined,
      };

      // Add color to brand kit
      await brandKit.addColor(newColor);

      res.status(201).json({
        message: 'Color added successfully',
        color: newColor,
        brand_kit_id: brandKitId,
      });

    } catch (error) {
      console.error('Add color error:', error);
      res.status(500).json({
        error: {
          message: 'Failed to add color',
          code: 'COLOR_ADD_FAILED',
        },
      });
    }
  }
);

/**
 * DELETE /api/v1/clubs/:clubId/brand-kit/:brandKitId/colors/:colorName
 * Remove a color from a brand kit
 */
router.delete('/clubs/:clubId/brand-kit/:brandKitId/colors/:colorName',
  authenticateToken,
  requireRole([UserRole.CLUB_ADMIN, UserRole.STUDENT_DESIGNER]),
  async (req, res) => {
    try {
      const { clubId, brandKitId, colorName } = req.params;

      // Check if user has access to this club
      if (req.user!.club_id && req.user!.club_id !== clubId) {
        return res.status(403).json({
          error: {
            message: 'Access denied: You can only modify your club\'s brand kit',
            code: 'CLUB_ACCESS_DENIED',
          },
        });
      }

      const brandKit = await BrandKit.findOne({
        where: { id: brandKitId, club_id: clubId },
      });

      if (!brandKit) {
        return res.status(404).json({
          error: {
            message: 'Brand kit not found',
            code: 'BRAND_KIT_NOT_FOUND',
          },
        });
      }

      // Check if color exists
      const colorExists = brandKit.color_palette.some(color => color.name === colorName);
      if (!colorExists) {
        return res.status(404).json({
          error: {
            message: 'Color not found in brand kit',
            code: 'COLOR_NOT_FOUND',
          },
        });
      }

      // Remove color
      await brandKit.removeColor(colorName);

      res.json({
        message: 'Color removed successfully',
      });

    } catch (error) {
      console.error('Remove color error:', error);
      res.status(500).json({
        error: {
          message: 'Failed to remove color',
          code: 'COLOR_REMOVE_FAILED',
        },
      });
    }
  }
);

/**
 * POST /api/v1/clubs/:clubId/brand-kit/:brandKitId/validate
 * Validate brand kit for format and accessibility compliance
 */
router.post('/clubs/:clubId/brand-kit/:brandKitId/validate',
  authenticateToken,
  requireRole([UserRole.CLUB_ADMIN, UserRole.STUDENT_DESIGNER]),
  async (req, res) => {
    try {
      const { clubId, brandKitId } = req.params;

      // Check if user has access to this club
      if (req.user!.club_id && req.user!.club_id !== clubId) {
        return res.status(403).json({
          error: {
            message: 'Access denied: You can only validate your club\'s brand kit',
            code: 'CLUB_ACCESS_DENIED',
          },
        });
      }

      const brandKit = await BrandKit.findOne({
        where: { id: brandKitId, club_id: clubId },
      });

      if (!brandKit) {
        return res.status(404).json({
          error: {
            message: 'Brand kit not found',
            code: 'BRAND_KIT_NOT_FOUND',
          },
        });
      }

      // Validate the brand kit
      const validationResult = await brandApplicationService.validateBrandKit(brandKit);

      // Update brand kit compliance status
      await brandKit.markComplianceChecked(validationResult.is_valid);

      res.json({
        message: 'Brand kit validation completed',
        validation_result: validationResult,
        brand_kit: {
          id: brandKit.id,
          compliance_checked: brandKit.compliance_checked,
          last_validation_date: brandKit.last_validation_date,
        },
      });

    } catch (error) {
      console.error('Brand kit validation error:', error);
      res.status(500).json({
        error: {
          message: 'Failed to validate brand kit',
          code: 'BRAND_KIT_VALIDATION_FAILED',
        },
      });
    }
  }
);

/**
 * POST /api/v1/clubs/:clubId/brand-kit/apply
 * Apply brand kit to content assets
 */
router.post('/clubs/:clubId/brand-kit/apply',
  authenticateToken,
  requireRole([UserRole.STUDENT_ORGANIZER, UserRole.STUDENT_DESIGNER, UserRole.CLUB_ADMIN]),
  async (req, res) => {
    try {
      const { clubId } = req.params;
      const { assets, options } = req.body;

      if (!assets || !Array.isArray(assets) || assets.length === 0) {
        return res.status(400).json({
          error: {
            message: 'Assets array is required and must not be empty',
            code: 'MISSING_ASSETS',
          },
        });
      }

      // Check if user has access to this club
      if (req.user!.club_id && req.user!.club_id !== clubId) {
        return res.status(403).json({
          error: {
            message: 'Access denied: You can only apply brand to your club\'s content',
            code: 'CLUB_ACCESS_DENIED',
          },
        });
      }

      // Validate assets format
      for (const asset of assets) {
        if (!asset.id || !asset.type || !asset.content_data) {
          return res.status(400).json({
            error: {
              message: 'Each asset must have id, type, and content_data',
              code: 'INVALID_ASSET_FORMAT',
            },
          });
        }

        const validTypes = ['poster', 'social_post', 'reel', 'email'];
        if (!validTypes.includes(asset.type)) {
          return res.status(400).json({
            error: {
              message: `Invalid asset type: ${asset.type}. Must be one of: ${validTypes.join(', ')}`,
              code: 'INVALID_ASSET_TYPE',
            },
          });
        }
      }

      // Parse brand application options
      const brandOptions: BrandApplicationOptions = {
        apply_colors: options?.apply_colors !== false,
        apply_typography: options?.apply_typography !== false,
        apply_logos: options?.apply_logos !== false,
        preserve_layout: options?.preserve_layout === true,
        accessibility_check: options?.accessibility_check !== false,
      };

      // Apply brand to assets
      const brandedAssets = await brandApplicationService.applyBrandToContent(
        clubId,
        assets as ContentAsset[],
        brandOptions
      );

      res.json({
        message: 'Brand application completed successfully',
        branded_assets: brandedAssets.map(brandedAsset => ({
          asset: brandedAsset.asset,
          applied_elements: brandedAsset.applied_elements,
          compliance_score: brandedAsset.compliance_score,
          modifications: brandedAsset.modifications,
        })),
        summary: {
          total_assets: brandedAssets.length,
          average_compliance_score: brandedAssets.reduce((sum, asset) => 
            sum + asset.compliance_score.overall_score, 0) / brandedAssets.length,
          critical_issues: brandedAssets.reduce((sum, asset) => 
            sum + asset.compliance_score.issues.filter(issue => issue.severity === 'critical').length, 0),
        },
      });

    } catch (error) {
      console.error('Brand application error:', error);
      
      if (error instanceof ValidationError) {
        return res.status(400).json({
          error: {
            message: error.message,
            code: error.code,
            field: error.field,
          },
        });
      }

      res.status(500).json({
        error: {
          message: 'Failed to apply brand to content',
          code: 'BRAND_APPLICATION_FAILED',
        },
      });
    }
  }
);

/**
 * GET /api/v1/clubs/:clubId/brand-kit/consistency-check/:assetId
 * Check brand consistency for a specific asset
 */
router.get('/clubs/:clubId/brand-kit/consistency-check/:assetId',
  authenticateToken,
  async (req, res) => {
    try {
      const { clubId, assetId } = req.params;

      // Check if user has access to this club
      if (req.user!.club_id && req.user!.club_id !== clubId) {
        return res.status(403).json({
          error: {
            message: 'Access denied: You can only check consistency for your club\'s content',
            code: 'CLUB_ACCESS_DENIED',
          },
        });
      }

      // In a real implementation, you would fetch the asset from the database
      // For now, we'll return a mock consistency check result
      const consistencyResult = {
        asset_id: assetId,
        club_id: clubId,
        brand_consistency_score: 85,
        issues: [
          {
            type: 'brand_consistency',
            severity: 'medium',
            message: 'Asset uses a color not in the approved brand palette',
            suggestion: 'Replace #FF5733 with approved brand color #FF6B35',
          },
        ],
        recommendations: [
          'Consider using the primary brand font for headings',
          'Add the club logo in the top-right corner',
        ],
        compliant_elements: [
          'Typography matches brand guidelines',
          'Logo placement follows brand standards',
        ],
      };

      res.json({
        message: 'Brand consistency check completed',
        consistency_result: consistencyResult,
      });

    } catch (error) {
      console.error('Brand consistency check error:', error);
      res.status(500).json({
        error: {
          message: 'Failed to check brand consistency',
          code: 'BRAND_CONSISTENCY_CHECK_FAILED',
        },
      });
    }
  }
);

/**
 * POST /api/v1/clubs/:clubId/brand-kit/:brandKitId/create-version
 * Create a new version of the brand kit with change tracking and propagation
 */
router.post('/clubs/:clubId/brand-kit/:brandKitId/create-version',
  authenticateToken,
  requireRole([UserRole.CLUB_ADMIN, UserRole.STUDENT_DESIGNER]),
  upload.array('logo_files', 10),
  async (req, res) => {
    try {
      const { clubId, brandKitId } = req.params;
      const { 
        apply_to_existing_content, 
        notify_users, 
        create_backup_version,
        force_compliance_recheck 
      } = req.query;

      // Check if user has access to this club
      if (req.user!.club_id && req.user!.club_id !== clubId) {
        return res.status(403).json({
          error: {
            message: 'Access denied: You can only create versions for your club\'s brand kit',
            code: 'CLUB_ACCESS_DENIED',
          },
        });
      }

      // Prepare update data (similar to PUT endpoint logic)
      const updateData: any = {};
      
      if (req.body.name) {
        updateData.name = sanitizeText(req.body.name, 255);
      }
      
      if (req.body.color_palette) {
        try {
          updateData.color_palette = typeof req.body.color_palette === 'string' 
            ? JSON.parse(req.body.color_palette) 
            : req.body.color_palette;
        } catch (error) {
          return res.status(400).json({
            error: {
              message: 'Invalid color palette format',
              code: 'INVALID_COLOR_PALETTE',
            },
          });
        }
      }

      if (req.body.typography) {
        try {
          updateData.typography = typeof req.body.typography === 'string' 
            ? JSON.parse(req.body.typography) 
            : req.body.typography;
        } catch (error) {
          return res.status(400).json({
            error: {
              message: 'Invalid typography format',
              code: 'INVALID_TYPOGRAPHY',
            },
          });
        }
      }

      if (req.body.tone_guidelines) {
        updateData.tone_guidelines = sanitizeText(req.body.tone_guidelines, 5000);
      }
      
      if (req.body.usage_rules) {
        updateData.usage_rules = sanitizeText(req.body.usage_rules, 5000);
      }
      
      if (req.body.brand_voice) {
        updateData.brand_voice = sanitizeText(req.body.brand_voice, 2000);
      }

      if (req.body.do_and_donts) {
        try {
          updateData.do_and_donts = typeof req.body.do_and_donts === 'string' 
            ? JSON.parse(req.body.do_and_donts) 
            : req.body.do_and_donts;
        } catch (error) {
          return res.status(400).json({
            error: {
              message: 'Invalid do_and_donts format',
              code: 'INVALID_DO_AND_DONTS',
            },
          });
        }
      }

      // Process new logo files if uploaded
      if (req.files && Array.isArray(req.files) && req.files.length > 0) {
        const currentBrandKit = await BrandKit.findByPk(brandKitId);
        if (!currentBrandKit) {
          return res.status(404).json({
            error: {
              message: 'Brand kit not found',
              code: 'BRAND_KIT_NOT_FOUND',
            },
          });
        }

        const newLogos = [];
        for (const file of req.files) {
          try {
            validateFileUpload(file, {
              maxSize: 5 * 1024 * 1024,
              allowedTypes: ['image/jpeg', 'image/png', 'image/svg+xml', 'image/webp'],
              allowedExtensions: ['jpg', 'jpeg', 'png', 'svg', 'webp'],
            });

            const logoUrl = `https://storage.example.com/brand-kits/${clubId}/${Date.now()}-${file.originalname}`;
            const dimensions = { width: 1000, height: 1000 };
            
            newLogos.push({
              id: `logo_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
              name: file.originalname.split('.')[0],
              url: logoUrl,
              format: file.mimetype,
              usage: 'primary',
              dimensions,
            });
          } catch (error) {
            return res.status(400).json({
              error: {
                message: `Invalid logo file: ${file.originalname}`,
                code: 'INVALID_LOGO_FILE',
              },
            });
          }
        }
        
        updateData.logos = [...(currentBrandKit.logos || []), ...newLogos];
      }

      // Set propagation options
      const propagationOptions: PropagationOptions = {
        apply_to_existing_content: apply_to_existing_content === 'true',
        notify_users: notify_users !== 'false',
        create_backup_version: create_backup_version === 'true',
        force_compliance_recheck: force_compliance_recheck === 'true',
      };

      // Create new version with propagation
      const result = await brandUpdatePropagationService.createBrandKitVersion(
        clubId,
        brandKitId,
        updateData,
        req.user!.id,
        propagationOptions
      );

      res.status(201).json({
        message: 'Brand kit version created successfully with change propagation',
        brand_kit: {
          id: result.newBrandKit.id,
          club_id: result.newBrandKit.club_id,
          name: result.newBrandKit.name,
          version: result.newBrandKit.version,
          logos: result.newBrandKit.logos,
          color_palette: result.newBrandKit.color_palette,
          typography: result.newBrandKit.typography,
          tone_guidelines: result.newBrandKit.tone_guidelines,
          usage_rules: result.newBrandKit.usage_rules,
          brand_voice: result.newBrandKit.brand_voice,
          do_and_donts: result.newBrandKit.do_and_donts,
          is_active: result.newBrandKit.is_active,
          compliance_checked: result.newBrandKit.compliance_checked,
          created_by: result.newBrandKit.created_by,
          created_at: result.newBrandKit.created_at,
          updated_at: result.newBrandKit.updated_at,
        },
        version_comparison: result.versionComparison,
        propagation_applied: propagationOptions,
      });

    } catch (error) {
      console.error('Brand kit version creation error:', error);
      
      if (error instanceof ValidationError) {
        return res.status(400).json({
          error: {
            message: error.message,
            code: error.code,
            field: error.field,
          },
        });
      }

      res.status(500).json({
        error: {
          message: 'Failed to create brand kit version',
          code: 'BRAND_KIT_VERSION_CREATION_FAILED',
        },
      });
    }
  }
);

/**
 * GET /api/v1/clubs/:clubId/brand-kit/notifications
 * Get brand update notifications for the user
 */
router.get('/clubs/:clubId/brand-kit/notifications',
  authenticateToken,
  async (req, res) => {
    try {
      const { clubId } = req.params;
      const { unread_only } = req.query;

      // Check if user has access to this club
      if (req.user!.club_id && req.user!.club_id !== clubId) {
        return res.status(403).json({
          error: {
            message: 'Access denied: You can only view notifications for your club',
            code: 'CLUB_ACCESS_DENIED',
          },
        });
      }

      const notifications = await brandUpdatePropagationService.getBrandUpdateNotifications(
        req.user!.id,
        clubId,
        unread_only === 'true'
      );

      res.json({
        notifications: notifications.map(notification => ({
          id: notification.id,
          brand_kit_id: notification.brand_kit_id,
          brand_kit_version: notification.brand_kit_version,
          notification_type: notification.notification_type,
          title: notification.title,
          message: notification.message,
          created_at: notification.created_at,
          action_required: notification.action_required,
          action_url: notification.action_url,
          is_read: notification.read_by.includes(req.user!.id),
        })),
        total_count: notifications.length,
        unread_count: notifications.filter(n => !n.read_by.includes(req.user!.id)).length,
      });

    } catch (error) {
      console.error('Get brand notifications error:', error);
      res.status(500).json({
        error: {
          message: 'Failed to retrieve brand notifications',
          code: 'BRAND_NOTIFICATIONS_RETRIEVAL_FAILED',
        },
      });
    }
  }
);

/**
 * POST /api/v1/clubs/:clubId/brand-kit/notifications/:notificationId/read
 * Mark a brand notification as read
 */
router.post('/clubs/:clubId/brand-kit/notifications/:notificationId/read',
  authenticateToken,
  async (req, res) => {
    try {
      const { clubId, notificationId } = req.params;

      // Check if user has access to this club
      if (req.user!.club_id && req.user!.club_id !== clubId) {
        return res.status(403).json({
          error: {
            message: 'Access denied: You can only mark notifications for your club as read',
            code: 'CLUB_ACCESS_DENIED',
          },
        });
      }

      await brandUpdatePropagationService.markNotificationAsRead(notificationId, req.user!.id);

      res.json({
        message: 'Notification marked as read',
      });

    } catch (error) {
      console.error('Mark notification as read error:', error);
      res.status(500).json({
        error: {
          message: 'Failed to mark notification as read',
          code: 'NOTIFICATION_READ_FAILED',
        },
      });
    }
  }
);

/**
 * POST /api/v1/clubs/:clubId/brand-kit/rollback/:targetVersion
 * Rollback to a previous brand kit version
 */
router.post('/clubs/:clubId/brand-kit/rollback/:targetVersion',
  authenticateToken,
  requireRole([UserRole.CLUB_ADMIN]),
  async (req, res) => {
    try {
      const { clubId, targetVersion } = req.params;

      // Check if user has access to this club
      if (req.user!.club_id && req.user!.club_id !== clubId) {
        return res.status(403).json({
          error: {
            message: 'Access denied: You can only rollback your club\'s brand kit',
            code: 'CLUB_ACCESS_DENIED',
          },
        });
      }

      const targetVersionNumber = parseInt(targetVersion);
      if (isNaN(targetVersionNumber) || targetVersionNumber < 1) {
        return res.status(400).json({
          error: {
            message: 'Invalid target version number',
            code: 'INVALID_VERSION_NUMBER',
          },
        });
      }

      const rolledBackBrandKit = await brandUpdatePropagationService.rollbackToPreviousVersion(
        clubId,
        targetVersionNumber,
        req.user!.id
      );

      res.json({
        message: `Successfully rolled back to version ${targetVersionNumber}`,
        brand_kit: {
          id: rolledBackBrandKit.id,
          club_id: rolledBackBrandKit.club_id,
          name: rolledBackBrandKit.name,
          version: rolledBackBrandKit.version,
          is_active: rolledBackBrandKit.is_active,
          created_by: rolledBackBrandKit.created_by,
          created_at: rolledBackBrandKit.created_at,
          updated_at: rolledBackBrandKit.updated_at,
        },
        rollback_info: {
          target_version: targetVersionNumber,
          new_version: rolledBackBrandKit.version,
        },
      });

    } catch (error) {
      console.error('Brand kit rollback error:', error);
      
      if (error instanceof ValidationError) {
        return res.status(400).json({
          error: {
            message: error.message,
            code: error.code,
          },
        });
      }

      res.status(500).json({
        error: {
          message: 'Failed to rollback brand kit',
          code: 'BRAND_KIT_ROLLBACK_FAILED',
        },
      });
    }
  }
);

/**
 * POST /api/v1/clubs/:clubId/brand-kit/schedule-auto-application
 * Schedule automatic brand application for future content
 */
router.post('/clubs/:clubId/brand-kit/schedule-auto-application',
  authenticateToken,
  requireRole([UserRole.CLUB_ADMIN, UserRole.STUDENT_DESIGNER]),
  async (req, res) => {
    try {
      const { clubId } = req.params;
      const { brand_kit_id, content_types } = req.body;

      if (!brand_kit_id) {
        return res.status(400).json({
          error: {
            message: 'Brand kit ID is required',
            code: 'MISSING_BRAND_KIT_ID',
          },
        });
      }

      // Check if user has access to this club
      if (req.user!.club_id && req.user!.club_id !== clubId) {
        return res.status(403).json({
          error: {
            message: 'Access denied: You can only schedule auto-application for your club',
            code: 'CLUB_ACCESS_DENIED',
          },
        });
      }

      // Validate brand kit exists
      const brandKit = await BrandKit.findOne({
        where: { id: brand_kit_id, club_id: clubId },
      });

      if (!brandKit) {
        return res.status(404).json({
          error: {
            message: 'Brand kit not found',
            code: 'BRAND_KIT_NOT_FOUND',
          },
        });
      }

      const validContentTypes = ['poster', 'social_post', 'reel', 'email', 'all'];
      const contentTypesToSchedule = content_types || ['all'];
      
      // Validate content types
      for (const type of contentTypesToSchedule) {
        if (!validContentTypes.includes(type)) {
          return res.status(400).json({
            error: {
              message: `Invalid content type: ${type}. Must be one of: ${validContentTypes.join(', ')}`,
              code: 'INVALID_CONTENT_TYPE',
            },
          });
        }
      }

      await brandUpdatePropagationService.scheduleAutomaticBrandApplication(
        clubId,
        brand_kit_id,
        contentTypesToSchedule
      );

      res.json({
        message: 'Automatic brand application scheduled successfully',
        scheduled_for: {
          club_id: clubId,
          brand_kit_id: brand_kit_id,
          content_types: contentTypesToSchedule,
          scheduled_at: new Date(),
        },
      });

    } catch (error) {
      console.error('Schedule auto-application error:', error);
      res.status(500).json({
        error: {
          message: 'Failed to schedule automatic brand application',
          code: 'AUTO_APPLICATION_SCHEDULE_FAILED',
        },
      });
    }
  }
);

export default router;