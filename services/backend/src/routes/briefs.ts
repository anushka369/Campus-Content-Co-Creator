import express from 'express';
import multer from 'multer';
import { authenticateToken } from '../middleware/auth';
import { requireRole } from '../middleware/permissions';
import ContentBrief, { AssetType, BriefStatus, EventDetails } from '../models/ContentBrief';
import { ValidationError, sanitizeText, sanitizeURL, validateFileUpload } from '../utils/validation';
import { UserRole, User } from '../models/User';
import { voiceProcessingService, VoiceProcessingOptions } from '../services/voiceProcessing';

const router = express.Router();

// Configure multer for file uploads
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit
    files: 5, // Maximum 5 files
  },
});

/**
 * POST /api/v1/briefs/
 * Submit a new content brief
 */
router.post('/', 
  authenticateToken,
  requireRole([UserRole.STUDENT_ORGANIZER, UserRole.STUDENT_DESIGNER, UserRole.CLUB_ADMIN]),
  upload.array('reference_images', 5),
  async (req, res) => {
    try {
      const {
        title,
        club_id,
        event_details,
        target_audience,
        theme,
        output_types,
        voice_input_url
      } = req.body;

      // Validate required fields
      if (!title || !club_id || !event_details || !target_audience || !output_types) {
        return res.status(400).json({
          error: {
            message: 'Missing required fields: title, club_id, event_details, target_audience, output_types',
            code: 'MISSING_REQUIRED_FIELDS',
          },
        });
      }

      // Sanitize text inputs
      const sanitizedTitle = sanitizeText(title, 255);
      const sanitizedTargetAudience = sanitizeText(target_audience, 500);
      const sanitizedTheme = theme ? sanitizeText(theme, 255) : undefined;

      // Parse and validate event details
      let parsedEventDetails: EventDetails;
      try {
        parsedEventDetails = typeof event_details === 'string' 
          ? JSON.parse(event_details) 
          : event_details;
        
        // Validate required event detail fields
        if (!parsedEventDetails.title || !parsedEventDetails.date || !parsedEventDetails.venue) {
          throw new Error('Event details must include title, date, and venue');
        }

        // Sanitize event details
        parsedEventDetails.title = sanitizeText(parsedEventDetails.title, 255);
        parsedEventDetails.venue = sanitizeText(parsedEventDetails.venue, 255);
        parsedEventDetails.description = parsedEventDetails.description 
          ? sanitizeText(parsedEventDetails.description, 1000) 
          : undefined;
        parsedEventDetails.theme = parsedEventDetails.theme 
          ? sanitizeText(parsedEventDetails.theme, 255) 
          : undefined;

        // Validate and convert date
        parsedEventDetails.date = new Date(parsedEventDetails.date);
        if (isNaN(parsedEventDetails.date.getTime())) {
          throw new Error('Invalid date format');
        }

      } catch (error) {
        return res.status(400).json({
          error: {
            message: 'Invalid event details format',
            code: 'INVALID_EVENT_DETAILS',
            details: error instanceof Error ? error.message : 'Unknown error',
          },
        });
      }

      // Parse and validate output types
      let parsedOutputTypes: AssetType[];
      try {
        parsedOutputTypes = typeof output_types === 'string' 
          ? JSON.parse(output_types) 
          : output_types;
        
        if (!Array.isArray(parsedOutputTypes) || parsedOutputTypes.length === 0) {
          throw new Error('Output types must be a non-empty array');
        }

        // Validate each output type
        const validAssetTypes = Object.values(AssetType);
        for (const type of parsedOutputTypes) {
          if (!validAssetTypes.includes(type)) {
            throw new Error(`Invalid asset type: ${type}`);
          }
        }
      } catch (error) {
        return res.status(400).json({
          error: {
            message: 'Invalid output types format',
            code: 'INVALID_OUTPUT_TYPES',
            details: error instanceof Error ? error.message : 'Unknown error',
          },
        });
      }

      // Validate voice input URL if provided
      let sanitizedVoiceInputUrl: string | undefined;
      if (voice_input_url) {
        try {
          sanitizedVoiceInputUrl = sanitizeURL(voice_input_url);
        } catch (error) {
          return res.status(400).json({
            error: {
              message: 'Invalid voice input URL format',
              code: 'INVALID_VOICE_URL',
            },
          });
        }
      }

      // Process reference images if uploaded
      const referenceImageUrls: string[] = [];
      if (req.files && Array.isArray(req.files)) {
        for (const file of req.files) {
          try {
            // Validate file
            validateFileUpload(file, {
              maxSize: 5 * 1024 * 1024, // 5MB per image
              allowedTypes: ['image/jpeg', 'image/png', 'image/webp', 'image/gif'],
              allowedExtensions: ['jpg', 'jpeg', 'png', 'webp', 'gif'],
            });

            // In a real implementation, you would upload to S3 or similar storage
            // For now, we'll create a placeholder URL
            const imageUrl = `https://storage.example.com/briefs/${Date.now()}-${file.originalname}`;
            referenceImageUrls.push(imageUrl);
          } catch (error) {
            return res.status(400).json({
              error: {
                message: `Invalid reference image: ${file.originalname}`,
                code: 'INVALID_REFERENCE_IMAGE',
                details: error instanceof Error ? error.message : 'Unknown error',
              },
            });
          }
        }
      }

      // Verify user has access to the club
      if (req.user!.club_id && req.user!.club_id !== club_id) {
        return res.status(403).json({
          error: {
            message: 'Access denied: You can only create briefs for your assigned club',
            code: 'CLUB_ACCESS_DENIED',
          },
        });
      }

      // Create the content brief
      const contentBrief = await ContentBrief.create({
        title: sanitizedTitle,
        club_id,
        creator_id: req.user!.id,
        event_details: parsedEventDetails,
        target_audience: sanitizedTargetAudience,
        theme: sanitizedTheme,
        output_types: parsedOutputTypes,
        voice_input_url: sanitizedVoiceInputUrl,
        reference_images: referenceImageUrls,
        status: BriefStatus.SUBMITTED,
      });

      res.status(201).json({
        message: 'Content brief created successfully',
        brief: {
          id: contentBrief.id,
          title: contentBrief.title,
          club_id: contentBrief.club_id,
          creator_id: contentBrief.creator_id,
          event_details: contentBrief.event_details,
          target_audience: contentBrief.target_audience,
          theme: contentBrief.theme,
          output_types: contentBrief.output_types,
          voice_input_url: contentBrief.voice_input_url,
          reference_images: contentBrief.reference_images,
          status: contentBrief.status,
          created_at: contentBrief.created_at,
          updated_at: contentBrief.updated_at,
        },
      });

    } catch (error) {
      console.error('Content brief creation error:', error);
      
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
          message: 'Failed to create content brief',
          code: 'BRIEF_CREATION_FAILED',
        },
      });
    }
  }
);

/**
 * GET /api/v1/briefs/
 * Get content briefs for the authenticated user
 */
router.get('/',
  authenticateToken,
  async (req, res) => {
    try {
      const { page = 1, limit = 10, status, club_id } = req.query;
      
      // Build query conditions
      const whereConditions: any = {};
      
      // Filter by club if user is restricted to a specific club
      if (req.user!.club_id) {
        whereConditions.club_id = req.user!.club_id;
      } else if (club_id) {
        whereConditions.club_id = club_id;
      }
      
      // Filter by status if provided
      if (status && Object.values(BriefStatus).includes(status as BriefStatus)) {
        whereConditions.status = status;
      }
      
      // For non-admin users, only show their own briefs
      if (req.user!.role !== UserRole.CLUB_ADMIN) {
        whereConditions.creator_id = req.user!.id;
      }

      const offset = (Number(page) - 1) * Number(limit);
      
      const { rows: briefs, count } = await ContentBrief.findAndCountAll({
        where: whereConditions,
        limit: Number(limit),
        offset,
        order: [['created_at', 'DESC']],
      });

      res.json({
        briefs: briefs.map(brief => ({
          id: brief.id,
          title: brief.title,
          club_id: brief.club_id,
          creator_id: brief.creator_id,
          event_details: brief.event_details,
          target_audience: brief.target_audience,
          theme: brief.theme,
          output_types: brief.output_types,
          voice_input_url: brief.voice_input_url,
          reference_images: brief.reference_images,
          status: brief.status,
          created_at: brief.created_at,
          updated_at: brief.updated_at,
        })),
        pagination: {
          page: Number(page),
          limit: Number(limit),
          total: count,
          pages: Math.ceil(count / Number(limit)),
        },
      });

    } catch (error) {
      console.error('Get briefs error:', error);
      res.status(500).json({
        error: {
          message: 'Failed to retrieve content briefs',
          code: 'BRIEFS_RETRIEVAL_FAILED',
        },
      });
    }
  }
);

/**
 * GET /api/v1/briefs/:id
 * Get a specific content brief by ID
 */
router.get('/:id',
  authenticateToken,
  async (req, res) => {
    try {
      const { id } = req.params;
      
      const brief = await ContentBrief.findByPk(id);
      
      if (!brief) {
        return res.status(404).json({
          error: {
            message: 'Content brief not found',
            code: 'BRIEF_NOT_FOUND',
          },
        });
      }

      // Check access permissions
      const hasAccess = 
        brief.creator_id === req.user!.id || // Creator
        req.user!.role === UserRole.CLUB_ADMIN || // Club admin
        (req.user!.club_id && req.user!.club_id === brief.club_id); // Same club

      if (!hasAccess) {
        return res.status(403).json({
          error: {
            message: 'Access denied: You do not have permission to view this brief',
            code: 'BRIEF_ACCESS_DENIED',
          },
        });
      }

      res.json({
        brief: {
          id: brief.id,
          title: brief.title,
          club_id: brief.club_id,
          creator_id: brief.creator_id,
          event_details: brief.event_details,
          target_audience: brief.target_audience,
          theme: brief.theme,
          output_types: brief.output_types,
          voice_input_url: brief.voice_input_url,
          reference_images: brief.reference_images,
          status: brief.status,
          processing_metadata: brief.processing_metadata,
          created_at: brief.created_at,
          updated_at: brief.updated_at,
        },
      });

    } catch (error) {
      console.error('Get brief error:', error);
      res.status(500).json({
        error: {
          message: 'Failed to retrieve content brief',
          code: 'BRIEF_RETRIEVAL_FAILED',
        },
      });
    }
  }
);

/**
 * PUT /api/v1/briefs/:id
 * Update a content brief (only if in draft status)
 */
router.put('/:id',
  authenticateToken,
  requireRole([UserRole.STUDENT_ORGANIZER, UserRole.STUDENT_DESIGNER, UserRole.CLUB_ADMIN]),
  upload.array('reference_images', 5),
  async (req, res) => {
    try {
      const { id } = req.params;
      
      const brief = await ContentBrief.findByPk(id);
      
      if (!brief) {
        return res.status(404).json({
          error: {
            message: 'Content brief not found',
            code: 'BRIEF_NOT_FOUND',
          },
        });
      }

      // Check if user can edit this brief
      const canEdit = 
        brief.creator_id === req.user!.id || 
        req.user!.role === UserRole.CLUB_ADMIN;

      if (!canEdit) {
        return res.status(403).json({
          error: {
            message: 'Access denied: You can only edit your own briefs',
            code: 'BRIEF_EDIT_DENIED',
          },
        });
      }

      // Only allow editing if brief is in draft status
      if (brief.status !== BriefStatus.DRAFT) {
        return res.status(400).json({
          error: {
            message: 'Cannot edit brief: Brief has already been submitted',
            code: 'BRIEF_NOT_EDITABLE',
          },
        });
      }

      // Update fields (similar validation as POST)
      const updateData: any = {};
      
      if (req.body.title) {
        updateData.title = sanitizeText(req.body.title, 255);
      }
      
      if (req.body.target_audience) {
        updateData.target_audience = sanitizeText(req.body.target_audience, 500);
      }
      
      if (req.body.theme) {
        updateData.theme = sanitizeText(req.body.theme, 255);
      }

      // Update the brief
      await brief.update(updateData);

      res.json({
        message: 'Content brief updated successfully',
        brief: {
          id: brief.id,
          title: brief.title,
          club_id: brief.club_id,
          creator_id: brief.creator_id,
          event_details: brief.event_details,
          target_audience: brief.target_audience,
          theme: brief.theme,
          output_types: brief.output_types,
          voice_input_url: brief.voice_input_url,
          reference_images: brief.reference_images,
          status: brief.status,
          created_at: brief.created_at,
          updated_at: brief.updated_at,
        },
      });

    } catch (error) {
      console.error('Update brief error:', error);
      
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
          message: 'Failed to update content brief',
          code: 'BRIEF_UPDATE_FAILED',
        },
      });
    }
  }
);

/**
 * DELETE /api/v1/briefs/:id
 * Delete a content brief (only if in draft status)
 */
router.delete('/:id',
  authenticateToken,
  requireRole([UserRole.STUDENT_ORGANIZER, UserRole.STUDENT_DESIGNER, UserRole.CLUB_ADMIN]),
  async (req, res) => {
    try {
      const { id } = req.params;
      
      const brief = await ContentBrief.findByPk(id);
      
      if (!brief) {
        return res.status(404).json({
          error: {
            message: 'Content brief not found',
            code: 'BRIEF_NOT_FOUND',
          },
        });
      }

      // Check if user can delete this brief
      const canDelete = 
        brief.creator_id === req.user!.id || 
        req.user!.role === UserRole.CLUB_ADMIN;

      if (!canDelete) {
        return res.status(403).json({
          error: {
            message: 'Access denied: You can only delete your own briefs',
            code: 'BRIEF_DELETE_DENIED',
          },
        });
      }

      // Only allow deletion if brief is in draft status
      if (brief.status !== BriefStatus.DRAFT) {
        return res.status(400).json({
          error: {
            message: 'Cannot delete brief: Brief has already been submitted',
            code: 'BRIEF_NOT_DELETABLE',
          },
        });
      }

      await brief.destroy();

      res.json({
        message: 'Content brief deleted successfully',
      });

    } catch (error) {
      console.error('Delete brief error:', error);
      res.status(500).json({
        error: {
          message: 'Failed to delete content brief',
          code: 'BRIEF_DELETE_FAILED',
        },
      });
    }
  }
);

/**
 * POST /api/v1/briefs/voice/transcribe
 * Transcribe audio file to text and extract event details
 */
router.post('/voice/transcribe',
  authenticateToken,
  requireRole([UserRole.STUDENT_ORGANIZER, UserRole.STUDENT_DESIGNER, UserRole.CLUB_ADMIN]),
  upload.single('audio'),
  async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({
          error: {
            message: 'Audio file is required',
            code: 'MISSING_AUDIO_FILE',
          },
        });
      }

      // Validate audio file
      if (!voiceProcessingService.validateAudioFile(req.file)) {
        return res.status(400).json({
          error: {
            message: 'Invalid audio file format or size',
            code: 'INVALID_AUDIO_FILE',
            supported_formats: voiceProcessingService.getSupportedFormats(),
          },
        });
      }

      // Parse processing options
      const options: VoiceProcessingOptions = {
        language: req.body.language || 'en-US',
        enhance_audio: req.body.enhance_audio === 'true',
        extract_entities: req.body.extract_entities !== 'false', // Default to true
      };

      // Process the audio
      const result = await voiceProcessingService.transcribeAudio(req.file.buffer, options);

      if (!result.success) {
        return res.status(400).json({
          error: {
            message: result.error || 'Voice processing failed',
            code: 'VOICE_PROCESSING_FAILED',
          },
        });
      }

      res.json({
        message: 'Voice processing completed successfully',
        transcription: result.transcription,
        structured_data: result.structured_data,
        confidence_score: result.confidence_score,
        processing_options: options,
      });

    } catch (error) {
      console.error('Voice transcription error:', error);
      res.status(500).json({
        error: {
          message: 'Voice transcription failed',
          code: 'TRANSCRIPTION_ERROR',
        },
      });
    }
  }
);

/**
 * POST /api/v1/briefs/voice/process-url
 * Process voice input from a URL (for pre-uploaded audio)
 */
router.post('/voice/process-url',
  authenticateToken,
  requireRole([UserRole.STUDENT_ORGANIZER, UserRole.STUDENT_DESIGNER, UserRole.CLUB_ADMIN]),
  async (req, res) => {
    try {
      const { audio_url, language, enhance_audio, extract_entities } = req.body;

      if (!audio_url) {
        return res.status(400).json({
          error: {
            message: 'Audio URL is required',
            code: 'MISSING_AUDIO_URL',
          },
        });
      }

      // Validate URL format
      try {
        sanitizeURL(audio_url);
      } catch (error) {
        return res.status(400).json({
          error: {
            message: 'Invalid audio URL format',
            code: 'INVALID_AUDIO_URL',
          },
        });
      }

      // Parse processing options
      const options: VoiceProcessingOptions = {
        language: language || 'en-US',
        enhance_audio: enhance_audio === true,
        extract_entities: extract_entities !== false, // Default to true
      };

      // Process the audio from URL
      const result = await voiceProcessingService.processVoiceFromUrl(audio_url, options);

      if (!result.success) {
        return res.status(400).json({
          error: {
            message: result.error || 'Voice processing failed',
            code: 'VOICE_PROCESSING_FAILED',
          },
        });
      }

      res.json({
        message: 'Voice processing completed successfully',
        transcription: result.transcription,
        structured_data: result.structured_data,
        confidence_score: result.confidence_score,
        processing_options: options,
        source_url: audio_url,
      });

    } catch (error) {
      console.error('Voice URL processing error:', error);
      res.status(500).json({
        error: {
          message: 'Voice URL processing failed',
          code: 'VOICE_URL_PROCESSING_ERROR',
        },
      });
    }
  }
);

/**
 * POST /api/v1/briefs/voice/create-from-transcription
 * Create a content brief directly from voice transcription and extracted data
 */
router.post('/voice/create-from-transcription',
  authenticateToken,
  requireRole([UserRole.STUDENT_ORGANIZER, UserRole.STUDENT_DESIGNER, UserRole.CLUB_ADMIN]),
  async (req, res) => {
    try {
      const {
        transcription,
        structured_data,
        club_id,
        target_audience,
        output_types,
        voice_input_url
      } = req.body;

      if (!transcription || !structured_data || !club_id || !target_audience || !output_types) {
        return res.status(400).json({
          error: {
            message: 'Missing required fields: transcription, structured_data, club_id, target_audience, output_types',
            code: 'MISSING_REQUIRED_FIELDS',
          },
        });
      }

      // Validate structured data has minimum required fields
      if (!structured_data.title || !structured_data.venue || !structured_data.date) {
        return res.status(400).json({
          error: {
            message: 'Structured data must include title, venue, and date',
            code: 'INCOMPLETE_STRUCTURED_DATA',
          },
        });
      }

      // Sanitize inputs
      const sanitizedTargetAudience = sanitizeText(target_audience, 500);
      
      // Validate output types
      let parsedOutputTypes: AssetType[];
      try {
        parsedOutputTypes = Array.isArray(output_types) ? output_types : JSON.parse(output_types);
        
        const validAssetTypes = Object.values(AssetType);
        for (const type of parsedOutputTypes) {
          if (!validAssetTypes.includes(type)) {
            throw new Error(`Invalid asset type: ${type}`);
          }
        }
      } catch (error) {
        return res.status(400).json({
          error: {
            message: 'Invalid output types format',
            code: 'INVALID_OUTPUT_TYPES',
          },
        });
      }

      // Validate voice input URL if provided
      let sanitizedVoiceInputUrl: string | undefined;
      if (voice_input_url) {
        try {
          sanitizedVoiceInputUrl = sanitizeURL(voice_input_url);
        } catch (error) {
          return res.status(400).json({
            error: {
              message: 'Invalid voice input URL format',
              code: 'INVALID_VOICE_URL',
            },
          });
        }
      }

      // Verify user has access to the club
      if (req.user!.club_id && req.user!.club_id !== club_id) {
        return res.status(403).json({
          error: {
            message: 'Access denied: You can only create briefs for your assigned club',
            code: 'CLUB_ACCESS_DENIED',
          },
        });
      }

      // Create event details from structured data
      const eventDetails: EventDetails = {
        title: sanitizeText(structured_data.title, 255),
        date: new Date(structured_data.date),
        venue: sanitizeText(structured_data.venue, 255),
        theme: structured_data.theme ? sanitizeText(structured_data.theme, 255) : undefined,
        description: structured_data.description ? sanitizeText(structured_data.description, 1000) : sanitizeText(transcription, 1000),
        duration: structured_data.duration,
        capacity: structured_data.capacity,
        registration_required: structured_data.registration_required,
      };

      // Create the content brief
      const contentBrief = await ContentBrief.create({
        title: eventDetails.title,
        club_id,
        creator_id: req.user!.id,
        event_details: eventDetails,
        target_audience: sanitizedTargetAudience,
        theme: eventDetails.theme,
        output_types: parsedOutputTypes,
        voice_input_url: sanitizedVoiceInputUrl,
        reference_images: [],
        status: BriefStatus.SUBMITTED,
        processing_metadata: {
          created_from_voice: true,
          transcription: sanitizeText(transcription, 2000),
          voice_processing_timestamp: new Date().toISOString(),
        },
      });

      res.status(201).json({
        message: 'Content brief created successfully from voice input',
        brief: {
          id: contentBrief.id,
          title: contentBrief.title,
          club_id: contentBrief.club_id,
          creator_id: contentBrief.creator_id,
          event_details: contentBrief.event_details,
          target_audience: contentBrief.target_audience,
          theme: contentBrief.theme,
          output_types: contentBrief.output_types,
          voice_input_url: contentBrief.voice_input_url,
          reference_images: contentBrief.reference_images,
          status: contentBrief.status,
          processing_metadata: contentBrief.processing_metadata,
          created_at: contentBrief.created_at,
          updated_at: contentBrief.updated_at,
        },
        source: {
          transcription: sanitizeText(transcription, 2000),
          structured_data: eventDetails,
        },
      });

    } catch (error) {
      console.error('Voice brief creation error:', error);
      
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
          message: 'Failed to create content brief from voice input',
          code: 'VOICE_BRIEF_CREATION_FAILED',
        },
      });
    }
  }
);

/**
 * GET /api/v1/briefs/voice/supported-formats
 * Get supported audio formats for voice input
 */
router.get('/voice/supported-formats',
  authenticateToken,
  (req, res) => {
    res.json({
      supported_formats: voiceProcessingService.getSupportedFormats(),
      max_file_size: '25MB',
      recommended_format: 'mp3',
      sample_rates: ['16kHz', '44.1kHz', '48kHz'],
      languages_supported: [
        'en-US', 'en-GB', 'es-ES', 'fr-FR', 'de-DE', 
        'it-IT', 'pt-BR', 'ja-JP', 'ko-KR', 'zh-CN'
      ],
    });
  }
);

export default router;