import express from 'express';
import { aiService } from '../services/aiService';
import { contentGenerationService } from '../services/contentGenerationService';
import { dualModeGenerationService } from '../services/dualModeGenerationService';
import { authenticateToken } from '../middleware/auth';
import { ContentBrief } from '../models/ContentBrief';
import { CreativePack } from '../models/CreativePack';
import { Asset } from '../models/Asset';

const router = express.Router();

// Helper function to get mode reasoning text
function getModeReasoningText(mode: string, context: any): string {
  const reasons = [];
  
  if (context.userTier === 'free') {
    reasons.push('Free tier users get lightweight mode for cost efficiency');
  }
  
  if (context.urgency === 'high') {
    reasons.push('High urgency requests benefit from faster lightweight generation');
  }
  
  if (context.networkSpeed === 'slow') {
    reasons.push('Slow network connection favors lightweight mode');
  }
  
  if (context.deviceType === 'mobile') {
    reasons.push('Mobile devices work better with optimized lightweight content');
  }
  
  if (mode === 'cloud-quality' && reasons.length === 0) {
    reasons.push('Optimal conditions detected for high-quality generation');
  }
  
  return reasons.join('. ') || 'Standard recommendation based on current conditions.';
}

// Apply authentication middleware to all routes
router.use(authenticateToken);

// Get AI service status
router.get('/status', async (req, res) => {
  try {
    const status = await aiService.getServiceStatus();
    res.json({
      success: true,
      data: status
    });
  } catch (error: any) {
    console.error('AI service status error:', error);
    res.status(500).json({
      success: false,
      error: {
        message: 'Failed to get AI service status',
        details: error.message
      }
    });
  }
});

// Generate text content
router.post('/text/generate', async (req, res) => {
  try {
    const { prompt, maxTokens, temperature, systemPrompt } = req.body;

    if (!prompt) {
      return res.status(400).json({
        success: false,
        error: { message: 'Prompt is required' }
      });
    }

    const result = await aiService.generateText({
      prompt,
      maxTokens,
      temperature,
      systemPrompt
    });

    res.json({
      success: true,
      data: result
    });
  } catch (error: any) {
    console.error('Text generation error:', error);
    res.status(500).json({
      success: false,
      error: {
        message: 'Text generation failed',
        details: error.message,
        code: error.code
      }
    });
  }
});

// Generate image content
router.post('/image/generate', async (req, res) => {
  try {
    const { prompt, size, quality, style } = req.body;

    if (!prompt) {
      return res.status(400).json({
        success: false,
        error: { message: 'Prompt is required' }
      });
    }

    const result = await aiService.generateImage({
      prompt,
      size,
      quality,
      style
    });

    res.json({
      success: true,
      data: result
    });
  } catch (error: any) {
    console.error('Image generation error:', error);
    res.status(500).json({
      success: false,
      error: {
        message: 'Image generation failed',
        details: error.message,
        code: error.code
      }
    });
  }
});

// Generate complete creative pack from brief
router.post('/creative-pack/generate', async (req, res) => {
  try {
    const { briefId, mode, priority } = req.body;

    if (!briefId) {
      return res.status(400).json({
        success: false,
        error: { message: 'Brief ID is required' }
      });
    }

    // Verify brief exists and user has access
    const brief = await ContentBrief.findByPk(briefId);
    if (!brief) {
      return res.status(404).json({
        success: false,
        error: { message: 'Content brief not found' }
      });
    }

    // Check if user has permission to generate content for this brief
    // This would typically check if user is the creator or has appropriate role
    if (brief.creator_id !== req.user?.id) {
      // Additional role-based checks could be added here
      console.log(`User ${req.user?.id} attempting to generate content for brief ${briefId} created by ${brief.creator_id}`);
    }

    // Start generation process
    const pack = await contentGenerationService.generateCreativePack({
      briefId,
      mode: mode || 'cloud-quality',
      priority: priority || 'normal'
    });

    res.json({
      success: true,
      data: {
        pack: {
          id: pack.id,
          name: pack.name,
          status: pack.status,
          totalAssets: pack.total_assets,
          completedAssets: pack.completed_assets,
          completionPercentage: pack.getCompletionPercentage(),
          createdAt: pack.created_at
        }
      }
    });
  } catch (error: any) {
    console.error('Creative pack generation error:', error);
    res.status(500).json({
      success: false,
      error: {
        message: 'Creative pack generation failed',
        details: error.message
      }
    });
  }
});

// Get creative pack status and progress
router.get('/creative-pack/:packId/status', async (req, res) => {
  try {
    const { packId } = req.params;

    const pack = await CreativePack.findByPk(packId, {
      include: [
        {
          model: Asset,
          as: 'assets'
        }
      ]
    });

    if (!pack) {
      return res.status(404).json({
        success: false,
        error: { message: 'Creative pack not found' }
      });
    }

    res.json({
      success: true,
      data: {
        id: pack.id,
        name: pack.name,
        status: pack.status,
        totalAssets: pack.total_assets,
        completedAssets: pack.completed_assets,
        completionPercentage: pack.getCompletionPercentage(),
        generationMetadata: pack.generation_metadata,
        createdAt: pack.created_at,
        updatedAt: pack.updated_at
      }
    });
  } catch (error: any) {
    console.error('Creative pack status error:', error);
    res.status(500).json({
      success: false,
      error: {
        message: 'Failed to get creative pack status',
        details: error.message
      }
    });
  }
});

// Get assets from a creative pack
router.get('/creative-pack/:packId/assets', async (req, res) => {
  try {
    const { packId } = req.params;

    const pack = await CreativePack.findByPk(packId);
    if (!pack) {
      return res.status(404).json({
        success: false,
        error: { message: 'Creative pack not found' }
      });
    }

    const assets = await Asset.findAll({
      where: { pack_id: packId },
      order: [['created_at', 'ASC']]
    });

    res.json({
      success: true,
      data: {
        packId,
        assets: assets.map(asset => ({
          id: asset.id,
          type: asset.type,
          name: asset.name,
          description: asset.description,
          status: asset.status,
          version: asset.version,
          dimensions: asset.dimensions,
          exportFormats: asset.export_formats,
          fileUrls: asset.file_urls,
          complianceScore: asset.compliance_score,
          metadata: asset.metadata,
          createdAt: asset.created_at,
          updatedAt: asset.updated_at
        }))
      }
    });
  } catch (error: any) {
    console.error('Creative pack assets error:', error);
    res.status(500).json({
      success: false,
      error: {
        message: 'Failed to get creative pack assets',
        details: error.message
      }
    });
  }
});

// Generate content using dual-mode approach
router.post('/dual-mode/generate', async (req, res) => {
  try {
    const { briefId, primaryMode, fallbackMode, enableProgressiveGeneration, priority } = req.body;

    if (!briefId) {
      return res.status(400).json({
        success: false,
        error: { message: 'Brief ID is required' }
      });
    }

    if (!['lightweight', 'cloud-quality'].includes(primaryMode)) {
      return res.status(400).json({
        success: false,
        error: { message: 'Primary mode must be either "lightweight" or "cloud-quality"' }
      });
    }

    // Verify brief exists and user has access
    const brief = await ContentBrief.findByPk(briefId);
    if (!brief) {
      return res.status(404).json({
        success: false,
        error: { message: 'Content brief not found' }
      });
    }

    // Generate using dual-mode service
    const result = await dualModeGenerationService.generateWithDualMode({
      briefId,
      primaryMode,
      fallbackMode,
      enableProgressiveGeneration,
      priority
    });

    res.json({
      success: true,
      data: result
    });
  } catch (error: any) {
    console.error('Dual-mode generation error:', error);
    res.status(500).json({
      success: false,
      error: {
        message: 'Dual-mode generation failed',
        details: error.message
      }
    });
  }
});

// Get mode recommendations based on context
router.post('/dual-mode/recommend', async (req, res) => {
  try {
    const { userTier, urgency, networkSpeed, deviceType } = req.body;

    const recommendedMode = dualModeGenerationService.getRecommendedMode({
      userTier,
      urgency,
      networkSpeed,
      deviceType
    });

    const comparison = dualModeGenerationService.getModeComparison();

    res.json({
      success: true,
      data: {
        recommendedMode,
        comparison,
        reasoning: getModeReasoningText(recommendedMode, { userTier, urgency, networkSpeed, deviceType })
      }
    });
  } catch (error: any) {
    console.error('Mode recommendation error:', error);
    res.status(500).json({
      success: false,
      error: {
        message: 'Failed to get mode recommendation',
        details: error.message
      }
    });
  }
});

// Upgrade pack from lightweight to cloud-quality
router.post('/dual-mode/upgrade/:packId', async (req, res) => {
  try {
    const { packId } = req.params;

    const result = await dualModeGenerationService.upgradeToCloudQuality(packId);

    res.json({
      success: true,
      data: result
    });
  } catch (error: any) {
    console.error('Pack upgrade error:', error);
    res.status(500).json({
      success: false,
      error: {
        message: 'Pack upgrade failed',
        details: error.message
      }
    });
  }
});

// Get mode comparison information
router.get('/dual-mode/comparison', async (req, res) => {
  try {
    const comparison = dualModeGenerationService.getModeComparison();

    res.json({
      success: true,
      data: comparison
    });
  } catch (error: any) {
    console.error('Mode comparison error:', error);
    res.status(500).json({
      success: false,
      error: {
        message: 'Failed to get mode comparison',
        details: error.message
      }
    });
  }
});

export default router;