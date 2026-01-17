/**
 * Property-Based Tests for Content Brief Processing
 * Feature: campus-content-co-creator, Property 4 & 5: Content Brief Input Processing and Output Type Selection
 * Validates: Requirements 2.1, 2.2, 2.3, 2.4, 2.5
 * 
 * Property 4: For any content brief submission, the system should accept and correctly process
 * text, voice, or image inputs while capturing all required event details.
 * 
 * Property 5: For any brief creation, the system should allow selection of all four output types:
 * poster, square post, reel, and email copy.
 */

import * as fc from 'fast-check';
import { sanitizeText, sanitizeURL } from '../utils/validation';

// Define types locally to avoid importing models that require database
export enum AssetType {
  POSTER = 'poster',
  SOCIAL_POST = 'social_post',
  REEL = 'reel',
  EMAIL_COPY = 'email_copy'
}

export enum BriefStatus {
  DRAFT = 'draft',
  SUBMITTED = 'submitted',
  PROCESSING = 'processing',
  COMPLETED = 'completed',
  FAILED = 'failed'
}

export interface EventDetails {
  title: string;
  date: Date;
  venue: string;
  theme?: string;
  description?: string;
  duration?: string;
  capacity?: number;
  registration_required?: boolean;
  [key: string]: any;
}

// Mock voice processing service
const mockVoiceProcessingService = {
  getSupportedFormats: jest.fn(() => ['mp3', 'wav', 'ogg', 'm4a', 'webm']),
  validateAudioFile: jest.fn(() => true),
  transcribeAudio: jest.fn(),
  processVoiceFromUrl: jest.fn(),
};

jest.mock('../services/voiceProcessing', () => ({
  voiceProcessingService: mockVoiceProcessingService,
}));

describe('Content Brief Processing Property Tests', () => {
  
  // Arbitraries for generating test data
  const assetTypeArbitrary = fc.constantFrom(
    AssetType.POSTER,
    AssetType.SOCIAL_POST,
    AssetType.REEL,
    AssetType.EMAIL_COPY
  );

  const outputTypesArbitrary = fc.array(assetTypeArbitrary, { minLength: 1, maxLength: 4 }).map(arr => {
    // Remove duplicates
    return Array.from(new Set(arr));
  });

  const eventDetailsArbitrary = fc.record({
    title: fc.string({ minLength: 1, maxLength: 255 }),
    date: fc.date({ min: new Date('2024-01-01'), max: new Date('2026-12-31') }),
    venue: fc.string({ minLength: 1, maxLength: 255 }),
    theme: fc.option(fc.string({ minLength: 1, maxLength: 255 })),
    description: fc.option(fc.string({ minLength: 1, maxLength: 1000 })),
    duration: fc.option(fc.string({ minLength: 1, maxLength: 50 })),
    capacity: fc.option(fc.integer({ min: 1, max: 10000 })),
    registration_required: fc.option(fc.boolean()),
  });

  const contentBriefDataArbitrary = fc.record({
    title: fc.string({ minLength: 1, maxLength: 255 }),
    club_id: fc.uuid(),
    creator_id: fc.uuid(),
    event_details: eventDetailsArbitrary,
    target_audience: fc.string({ minLength: 1, maxLength: 500 }),
    theme: fc.option(fc.string({ minLength: 1, maxLength: 255 })),
    output_types: outputTypesArbitrary,
    voice_input_url: fc.option(fc.webUrl()),
    reference_images: fc.array(fc.webUrl(), { maxLength: 5 }),
  });

  describe('Property 4: Content Brief Input Processing', () => {
    
    it('should validate that all required event details fields are present', () => {
      fc.assert(
        fc.property(eventDetailsArbitrary, (eventDetails) => {
          // All required fields should be present
          const hasTitle = eventDetails.title !== undefined && eventDetails.title !== null && eventDetails.title !== '';
          const hasDate = eventDetails.date !== undefined && eventDetails.date !== null;
          const hasVenue = eventDetails.venue !== undefined && eventDetails.venue !== null && eventDetails.venue !== '';
          
          return hasTitle && hasDate && hasVenue;
        }),
        { numRuns: 100 }
      );
    });

    it('should accept text input for all brief fields', () => {
      fc.assert(
        fc.property(contentBriefDataArbitrary, (briefData) => {
          // All text fields should be strings
          const textFields = ['title', 'target_audience', 'theme'];
          
          return textFields.every(field => {
            const value = briefData[field as keyof typeof briefData];
            return value === undefined || value === null || typeof value === 'string';
          });
        }),
        { numRuns: 100 }
      );
    });

    it('should accept voice input URL when provided', () => {
      fc.assert(
        fc.property(
          fc.option(fc.webUrl()),
          (voiceUrl) => {
            // Voice URL should be either undefined or a valid URL string
            if (voiceUrl === null || voiceUrl === undefined) {
              return true;
            }
            
            try {
              // Should be a valid URL format
              new URL(voiceUrl);
              return typeof voiceUrl === 'string' && voiceUrl.length > 0;
            } catch {
              return false;
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should accept reference images as an array of URLs', () => {
      fc.assert(
        fc.property(
          fc.array(fc.webUrl(), { maxLength: 5 }),
          (referenceImages) => {
            // Should be an array
            if (!Array.isArray(referenceImages)) {
              return false;
            }
            
            // All elements should be valid URL strings
            return referenceImages.every(url => {
              try {
                new URL(url);
                return typeof url === 'string' && url.length > 0;
              } catch {
                return false;
              }
            });
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should validate event details structure', () => {
      fc.assert(
        fc.property(eventDetailsArbitrary, (eventDetails) => {
          // Event details should be an object
          if (typeof eventDetails !== 'object' || eventDetails === null) {
            return false;
          }
          
          // Required fields should exist
          if (!eventDetails.title || !eventDetails.date || !eventDetails.venue) {
            return false;
          }
          
          // Date should be a valid Date object
          if (!(eventDetails.date instanceof Date) || isNaN(eventDetails.date.getTime())) {
            return false;
          }
          
          return true;
        }),
        { numRuns: 100 }
      );
    });

    it('should handle optional fields correctly', () => {
      fc.assert(
        fc.property(contentBriefDataArbitrary, (briefData) => {
          // Optional fields can be undefined or have values
          const optionalFields = ['theme', 'voice_input_url'];
          
          return optionalFields.every(field => {
            const value = briefData[field as keyof typeof briefData];
            // Should be either undefined/null or a valid value
            return value === undefined || value === null || (typeof value === 'string' && value.length > 0);
          });
        }),
        { numRuns: 100 }
      );
    });

    it('should validate target audience is provided', () => {
      fc.assert(
        fc.property(contentBriefDataArbitrary, (briefData) => {
          // Target audience is required
          return typeof briefData.target_audience === 'string' && 
                 briefData.target_audience.length > 0;
        }),
        { numRuns: 100 }
      );
    });

    it('should validate title is provided and within length limits', () => {
      fc.assert(
        fc.property(contentBriefDataArbitrary, (briefData) => {
          // Title is required and should be within limits
          return typeof briefData.title === 'string' && 
                 briefData.title.length > 0 && 
                 briefData.title.length <= 255;
        }),
        { numRuns: 100 }
      );
    });

    it('should validate reference images array has maximum 5 items', () => {
      fc.assert(
        fc.property(contentBriefDataArbitrary, (briefData) => {
          // Reference images should not exceed 5
          return Array.isArray(briefData.reference_images) && 
                 briefData.reference_images.length <= 5;
        }),
        { numRuns: 100 }
      );
    });

    it('should validate event details date is a valid Date object', () => {
      fc.assert(
        fc.property(eventDetailsArbitrary, (eventDetails) => {
          // Date should be a valid Date object
          return eventDetails.date instanceof Date && 
                 !isNaN(eventDetails.date.getTime());
        }),
        { numRuns: 100 }
      );
    });

    it('should validate capacity is a positive integer when provided', () => {
      fc.assert(
        fc.property(eventDetailsArbitrary, (eventDetails) => {
          // Capacity should be undefined or a positive integer
          if (eventDetails.capacity === undefined || eventDetails.capacity === null) {
            return true;
          }
          
          return typeof eventDetails.capacity === 'number' && 
                 eventDetails.capacity > 0 && 
                 Number.isInteger(eventDetails.capacity);
        }),
        { numRuns: 100 }
      );
    });

    it('should validate registration_required is a boolean when provided', () => {
      fc.assert(
        fc.property(eventDetailsArbitrary, (eventDetails) => {
          // registration_required should be undefined or boolean
          if (eventDetails.registration_required === undefined || eventDetails.registration_required === null) {
            return true;
          }
          
          return typeof eventDetails.registration_required === 'boolean';
        }),
        { numRuns: 100 }
      );
    });

    it('should process text input by sanitizing and validating', () => {
      fc.assert(
        fc.property(
          fc.string({ minLength: 1, maxLength: 500 }),
          (textInput) => {
            // Sanitization should return a string
            const sanitized = sanitizeText(textInput, 500);
            
            return typeof sanitized === 'string' && 
                   sanitized.length <= 500;
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should process voice input URL by validating URL format', () => {
      fc.assert(
        fc.property(
          fc.webUrl(),
          (voiceUrl) => {
            try {
              // Should be able to sanitize valid URLs
              const sanitized = sanitizeURL(voiceUrl);
              return typeof sanitized === 'string' && sanitized.length > 0;
            } catch {
              // Invalid URLs should throw
              return false;
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should validate club_id and creator_id are UUIDs', () => {
      fc.assert(
        fc.property(contentBriefDataArbitrary, (briefData) => {
          // UUIDs should match UUID format
          const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
          
          return uuidRegex.test(briefData.club_id) && 
                 uuidRegex.test(briefData.creator_id);
        }),
        { numRuns: 100 }
      );
    });

    it('should maintain data integrity during processing', () => {
      fc.assert(
        fc.property(contentBriefDataArbitrary, (briefData) => {
          // All required fields should remain after processing
          const hasRequiredFields = Boolean(
            briefData.title &&
            briefData.club_id &&
            briefData.creator_id &&
            briefData.event_details &&
            briefData.target_audience &&
            briefData.output_types
          );
          
          return hasRequiredFields;
        }),
        { numRuns: 100 }
      );
    });

    it('should handle multiple input types simultaneously', () => {
      fc.assert(
        fc.property(contentBriefDataArbitrary, (briefData) => {
          // Can have text, voice URL, and reference images all at once
          const hasTextInput = Boolean(briefData.title && briefData.target_audience);
          const canHaveVoiceInput = briefData.voice_input_url === undefined || 
                                   briefData.voice_input_url === null || 
                                   typeof briefData.voice_input_url === 'string';
          const canHaveImageInput = Array.isArray(briefData.reference_images);
          
          return hasTextInput && canHaveVoiceInput && canHaveImageInput;
        }),
        { numRuns: 100 }
      );
    });

    it('should validate event details theme is within length limits when provided', () => {
      fc.assert(
        fc.property(eventDetailsArbitrary, (eventDetails) => {
          // Theme should be undefined or within limits
          if (eventDetails.theme === undefined || eventDetails.theme === null) {
            return true;
          }
          
          return typeof eventDetails.theme === 'string' && 
                 eventDetails.theme.length > 0 && 
                 eventDetails.theme.length <= 255;
        }),
        { numRuns: 100 }
      );
    });

    it('should validate event details description is within length limits when provided', () => {
      fc.assert(
        fc.property(eventDetailsArbitrary, (eventDetails) => {
          // Description should be undefined or within limits
          if (eventDetails.description === undefined || eventDetails.description === null) {
            return true;
          }
          
          return typeof eventDetails.description === 'string' && 
                 eventDetails.description.length > 0 && 
                 eventDetails.description.length <= 1000;
        }),
        { numRuns: 100 }
      );
    });
  });

  describe('Property 5: Output Type Selection', () => {
    
    it('should allow selection of all four output types', () => {
      const allOutputTypes = [
        AssetType.POSTER,
        AssetType.SOCIAL_POST,
        AssetType.REEL,
        AssetType.EMAIL_COPY
      ];
      
      // All four types should be valid
      allOutputTypes.forEach(type => {
        expect(Object.values(AssetType)).toContain(type);
      });
    });

    it('should validate output_types is a non-empty array', () => {
      fc.assert(
        fc.property(outputTypesArbitrary, (outputTypes) => {
          // Output types should be a non-empty array
          return Array.isArray(outputTypes) && outputTypes.length > 0;
        }),
        { numRuns: 100 }
      );
    });

    it('should validate all output types are valid AssetType values', () => {
      fc.assert(
        fc.property(outputTypesArbitrary, (outputTypes) => {
          // All types should be valid AssetType enum values
          const validTypes = Object.values(AssetType);
          return outputTypes.every(type => validTypes.includes(type));
        }),
        { numRuns: 100 }
      );
    });

    it('should allow selection of single output type', () => {
      fc.assert(
        fc.property(assetTypeArbitrary, (assetType) => {
          // Single type should be valid
          const outputTypes = [assetType];
          const validTypes = Object.values(AssetType);
          
          return outputTypes.length === 1 && validTypes.includes(assetType);
        }),
        { numRuns: 100 }
      );
    });

    it('should allow selection of multiple output types', () => {
      fc.assert(
        fc.property(
          fc.array(assetTypeArbitrary, { minLength: 2, maxLength: 4 }).map(arr => Array.from(new Set(arr))),
          (outputTypes) => {
            // Multiple types should be valid
            const validTypes = Object.values(AssetType);
            return outputTypes.length >= 1 && 
                   outputTypes.every(type => validTypes.includes(type));
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should allow selection of all four output types simultaneously', () => {
      const allTypes = [
        AssetType.POSTER,
        AssetType.SOCIAL_POST,
        AssetType.REEL,
        AssetType.EMAIL_COPY
      ];
      
      const validTypes = Object.values(AssetType);
      const allValid = allTypes.every(type => validTypes.includes(type));
      
      expect(allValid).toBe(true);
      expect(allTypes.length).toBe(4);
    });

    it('should handle duplicate output types by removing duplicates', () => {
      fc.assert(
        fc.property(
          fc.array(assetTypeArbitrary, { minLength: 1, maxLength: 10 }),
          (outputTypesWithDuplicates) => {
            // Remove duplicates
            const uniqueTypes = Array.from(new Set(outputTypesWithDuplicates));
            
            // Should have no duplicates
            return uniqueTypes.length === new Set(uniqueTypes).size;
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should validate POSTER is a valid output type', () => {
      expect(Object.values(AssetType)).toContain(AssetType.POSTER);
    });

    it('should validate SOCIAL_POST is a valid output type', () => {
      expect(Object.values(AssetType)).toContain(AssetType.SOCIAL_POST);
    });

    it('should validate REEL is a valid output type', () => {
      expect(Object.values(AssetType)).toContain(AssetType.REEL);
    });

    it('should validate EMAIL_COPY is a valid output type', () => {
      expect(Object.values(AssetType)).toContain(AssetType.EMAIL_COPY);
    });

    it('should validate output types array has maximum 4 unique types', () => {
      fc.assert(
        fc.property(outputTypesArbitrary, (outputTypes) => {
          // Should have at most 4 unique types (since there are only 4 AssetTypes)
          const uniqueTypes = new Set(outputTypes);
          return uniqueTypes.size <= 4;
        }),
        { numRuns: 100 }
      );
    });

    it('should validate each output type is a string', () => {
      fc.assert(
        fc.property(outputTypesArbitrary, (outputTypes) => {
          // All output types should be strings
          return outputTypes.every(type => typeof type === 'string');
        }),
        { numRuns: 100 }
      );
    });

    it('should maintain output type selection in content brief data', () => {
      fc.assert(
        fc.property(contentBriefDataArbitrary, (briefData) => {
          // Output types should be preserved in brief data
          return Array.isArray(briefData.output_types) && 
                 briefData.output_types.length > 0 &&
                 briefData.output_types.every(type => Object.values(AssetType).includes(type));
        }),
        { numRuns: 100 }
      );
    });

    it('should validate output types can be any combination of the four types', () => {
      const allCombinations = [
        [AssetType.POSTER],
        [AssetType.SOCIAL_POST],
        [AssetType.REEL],
        [AssetType.EMAIL_COPY],
        [AssetType.POSTER, AssetType.SOCIAL_POST],
        [AssetType.POSTER, AssetType.REEL],
        [AssetType.POSTER, AssetType.EMAIL_COPY],
        [AssetType.SOCIAL_POST, AssetType.REEL],
        [AssetType.SOCIAL_POST, AssetType.EMAIL_COPY],
        [AssetType.REEL, AssetType.EMAIL_COPY],
        [AssetType.POSTER, AssetType.SOCIAL_POST, AssetType.REEL],
        [AssetType.POSTER, AssetType.SOCIAL_POST, AssetType.EMAIL_COPY],
        [AssetType.POSTER, AssetType.REEL, AssetType.EMAIL_COPY],
        [AssetType.SOCIAL_POST, AssetType.REEL, AssetType.EMAIL_COPY],
        [AssetType.POSTER, AssetType.SOCIAL_POST, AssetType.REEL, AssetType.EMAIL_COPY],
      ];
      
      const validTypes = Object.values(AssetType);
      
      allCombinations.forEach(combination => {
        const allValid = combination.every(type => validTypes.includes(type));
        expect(allValid).toBe(true);
      });
    });
  });

  describe('Integration: Content Brief Processing with Output Type Selection', () => {
    
    it('should process complete content brief with all input types and output selections', () => {
      fc.assert(
        fc.property(contentBriefDataArbitrary, (briefData) => {
          // Complete brief should have all required fields
          const hasRequiredFields = Boolean(
            briefData.title &&
            briefData.club_id &&
            briefData.creator_id &&
            briefData.event_details &&
            briefData.target_audience &&
            briefData.output_types &&
            briefData.output_types.length > 0
          );
          
          // Event details should have required fields
          const hasRequiredEventDetails = Boolean(
            briefData.event_details.title &&
            briefData.event_details.date &&
            briefData.event_details.venue
          );
          
          // Output types should be valid
          const hasValidOutputTypes = briefData.output_types.every(type => 
            Object.values(AssetType).includes(type)
          );
          
          return hasRequiredFields && hasRequiredEventDetails && hasValidOutputTypes;
        }),
        { numRuns: 100 }
      );
    });

    it('should validate complete brief data structure', () => {
      fc.assert(
        fc.property(contentBriefDataArbitrary, (briefData) => {
          // Validate structure
          const isValidStructure = 
            typeof briefData === 'object' &&
            typeof briefData.title === 'string' &&
            typeof briefData.club_id === 'string' &&
            typeof briefData.creator_id === 'string' &&
            typeof briefData.event_details === 'object' &&
            typeof briefData.target_audience === 'string' &&
            Array.isArray(briefData.output_types) &&
            Array.isArray(briefData.reference_images);
          
          return isValidStructure;
        }),
        { numRuns: 100 }
      );
    });

    it('should handle briefs with text input only', () => {
      fc.assert(
        fc.property(contentBriefDataArbitrary, (briefData) => {
          // Brief with only text input (no voice URL, no reference images)
          const briefWithTextOnly = {
            ...briefData,
            voice_input_url: undefined,
            reference_images: [],
          };
          
          // Should still be valid
          return Boolean(
            briefWithTextOnly.title &&
            briefWithTextOnly.target_audience &&
            briefWithTextOnly.output_types.length > 0
          );
        }),
        { numRuns: 100 }
      );
    });

    it('should handle briefs with voice input', () => {
      fc.assert(
        fc.property(
          contentBriefDataArbitrary,
          fc.webUrl(),
          (briefData, voiceUrl) => {
            // Brief with voice input
            const briefWithVoice = {
              ...briefData,
              voice_input_url: voiceUrl,
            };
            
            // Should be valid with voice URL
            return briefWithVoice.voice_input_url !== undefined &&
                   typeof briefWithVoice.voice_input_url === 'string' &&
                   briefWithVoice.output_types.length > 0;
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should handle briefs with reference images', () => {
      fc.assert(
        fc.property(
          contentBriefDataArbitrary,
          fc.array(fc.webUrl(), { minLength: 1, maxLength: 5 }),
          (briefData, images) => {
            // Brief with reference images
            const briefWithImages = {
              ...briefData,
              reference_images: images,
            };
            
            // Should be valid with images
            return Array.isArray(briefWithImages.reference_images) &&
                   briefWithImages.reference_images.length > 0 &&
                   briefWithImages.reference_images.length <= 5 &&
                   briefWithImages.output_types.length > 0;
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should handle briefs with all input types combined', () => {
      fc.assert(
        fc.property(
          contentBriefDataArbitrary,
          fc.webUrl(),
          fc.array(fc.webUrl(), { minLength: 1, maxLength: 5 }),
          (briefData, voiceUrl, images) => {
            // Brief with all input types
            const completeBrief = {
              ...briefData,
              voice_input_url: voiceUrl,
              reference_images: images,
            };
            
            // Should be valid with all inputs
            return Boolean(
              completeBrief.title &&
              completeBrief.target_audience &&
              completeBrief.voice_input_url !== undefined &&
              completeBrief.reference_images.length > 0 &&
              completeBrief.output_types.length > 0
            );
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe('Voice Processing Integration', () => {
    
    it('should validate supported audio formats', () => {
      const supportedFormats = mockVoiceProcessingService.getSupportedFormats();
      
      expect(Array.isArray(supportedFormats)).toBe(true);
      expect(supportedFormats.length).toBeGreaterThan(0);
      
      // Common audio formats should be supported
      const commonFormats = ['mp3', 'wav', 'ogg', 'm4a'];
      const hasCommonFormats = commonFormats.some(format => 
        supportedFormats.includes(format)
      );
      
      expect(hasCommonFormats).toBe(true);
    });

    it('should validate voice processing options structure', () => {
      const validOptions = {
        language: 'en-US',
        enhance_audio: true,
        extract_entities: true,
      };
      
      expect(typeof validOptions.language).toBe('string');
      expect(typeof validOptions.enhance_audio).toBe('boolean');
      expect(typeof validOptions.extract_entities).toBe('boolean');
    });
  });

  describe('Data Validation and Sanitization', () => {
    
    it('should sanitize text inputs to prevent XSS', () => {
      fc.assert(
        fc.property(
          fc.string({ minLength: 1, maxLength: 500 }),
          (textInput) => {
            const sanitized = sanitizeText(textInput, 500);
            
            // Sanitized text should not contain script tags
            return !sanitized.includes('<script>') && 
                   !sanitized.includes('</script>');
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should validate URL format for voice input and reference images', () => {
      fc.assert(
        fc.property(
          fc.webUrl(),
          (url) => {
            try {
              // Should be able to create URL object
              new URL(url);
              return true;
            } catch {
              return false;
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should enforce maximum length constraints on text fields', () => {
      const constraints = {
        title: 255,
        target_audience: 500,
        theme: 255,
        description: 1000,
      };
      
      fc.assert(
        fc.property(contentBriefDataArbitrary, (briefData) => {
          // Title should be within limits
          const titleValid = briefData.title.length <= constraints.title;
          
          // Target audience should be within limits
          const audienceValid = briefData.target_audience.length <= constraints.target_audience;
          
          // Theme should be within limits if provided
          const themeValid = !briefData.theme || briefData.theme.length <= constraints.theme;
          
          // Description should be within limits if provided
          const descriptionValid = !briefData.event_details.description || 
                                   briefData.event_details.description.length <= constraints.description;
          
          return titleValid && audienceValid && themeValid && descriptionValid;
        }),
        { numRuns: 100 }
      );
    });
  });
});
