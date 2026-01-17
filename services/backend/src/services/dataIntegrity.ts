import { sequelize } from '../config/database';
import { Op } from 'sequelize';
import { createHMAC, verifyHMAC } from '../utils/encryption';
import { User, Club, ContentBrief, CreativePack, Asset, BrandKit } from '../models';

/**
 * Data integrity and consistency service
 */

export interface IntegrityCheckResult {
  passed: boolean;
  errors: string[];
  warnings: string[];
  checkedRecords: number;
  corruptedRecords: number;
}

/**
 * Comprehensive data integrity checker
 */
export class DataIntegrityService {
  
  /**
   * Run all integrity checks
   */
  public async runFullIntegrityCheck(): Promise<IntegrityCheckResult> {
    console.log('🔍 Starting comprehensive data integrity check...');
    
    const result: IntegrityCheckResult = {
      passed: true,
      errors: [],
      warnings: [],
      checkedRecords: 0,
      corruptedRecords: 0
    };
    
    try {
      // Check referential integrity
      await this.checkReferentialIntegrity(result);
      
      // Check data consistency
      await this.checkDataConsistency(result);
      
      // Check for orphaned records
      await this.checkOrphanedRecords(result);
      
      // Check data format integrity
      await this.checkDataFormats(result);
      
      // Check business rule violations
      await this.checkBusinessRules(result);
      
      result.passed = result.errors.length === 0;
      
      console.log(`✅ Data integrity check completed: ${result.passed ? 'PASSED' : 'FAILED'}`);
      console.log(`   Records checked: ${result.checkedRecords}`);
      console.log(`   Errors: ${result.errors.length}`);
      console.log(`   Warnings: ${result.warnings.length}`);
      
      return result;
      
    } catch (error) {
      result.passed = false;
      result.errors.push(`Integrity check failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
      return result;
    }
  }
  
  /**
   * Check referential integrity between models
   */
  private async checkReferentialIntegrity(result: IntegrityCheckResult): Promise<void> {
    console.log('🔗 Checking referential integrity...');
    
    // Check User -> Club references
    const usersWithInvalidClubs = await User.findAll({
      where: {
        club_id: {
          [Op.ne]: null
        } as any
      },
      include: [{
        model: Club,
        as: 'club',
        required: false
      }]
    });
    
    for (const user of usersWithInvalidClubs) {
      result.checkedRecords++;
      if (user.club_id && !(user as any).club) {
        result.errors.push(`User ${user.id} references non-existent club ${user.club_id}`);
        result.corruptedRecords++;
      }
    }
    
    // Check ContentBrief -> Club and User references
    const briefs = await ContentBrief.findAll({
      include: [
        { model: Club, as: 'club', required: false },
        { model: User, as: 'creator', required: false }
      ]
    });
    
    for (const brief of briefs) {
      result.checkedRecords++;
      if (!(brief as any).club) {
        result.errors.push(`ContentBrief ${brief.id} references non-existent club ${brief.club_id}`);
        result.corruptedRecords++;
      }
      if (!(brief as any).creator) {
        result.errors.push(`ContentBrief ${brief.id} references non-existent creator ${brief.creator_id}`);
        result.corruptedRecords++;
      }
    }
    
    // Check CreativePack -> ContentBrief references
    const packs = await CreativePack.findAll({
      include: [{ model: ContentBrief, as: 'content_brief', required: false }]
    });
    
    for (const pack of packs) {
      result.checkedRecords++;
      if (!(pack as any).content_brief) {
        result.errors.push(`CreativePack ${pack.id} references non-existent brief ${pack.brief_id}`);
        result.corruptedRecords++;
      }
    }
    
    // Check Asset -> CreativePack references
    const assets = await Asset.findAll({
      include: [{ model: CreativePack, as: 'creative_pack', required: false }]
    });
    
    for (const asset of assets) {
      result.checkedRecords++;
      if (!(asset as any).creative_pack) {
        result.errors.push(`Asset ${asset.id} references non-existent pack ${asset.pack_id}`);
        result.corruptedRecords++;
      }
    }
    
    // Check BrandKit -> Club and User references
    const brandKits = await BrandKit.findAll({
      include: [
        { model: Club, as: 'club', required: false },
        { model: User, as: 'creator', required: false }
      ]
    });
    
    for (const brandKit of brandKits) {
      result.checkedRecords++;
      if (!(brandKit as any).club) {
        result.errors.push(`BrandKit ${brandKit.id} references non-existent club ${brandKit.club_id}`);
        result.corruptedRecords++;
      }
      if (!(brandKit as any).creator) {
        result.errors.push(`BrandKit ${brandKit.id} references non-existent creator ${brandKit.created_by}`);
        result.corruptedRecords++;
      }
    }
  }
  
  /**
   * Check data consistency rules
   */
  private async checkDataConsistency(result: IntegrityCheckResult): Promise<void> {
    console.log('📊 Checking data consistency...');
    
    // Check CreativePack asset counts
    const packsWithAssets = await CreativePack.findAll({
      include: [{ model: Asset, as: 'assets' }]
    });
    
    for (const pack of packsWithAssets) {
      result.checkedRecords++;
      const actualAssetCount = (pack as any).assets?.length || 0;
      
      if (pack.completed_assets > pack.total_assets) {
        result.errors.push(`CreativePack ${pack.id} has completed_assets (${pack.completed_assets}) > total_assets (${pack.total_assets})`);
        result.corruptedRecords++;
      }
      
      if (pack.total_assets > 0 && actualAssetCount !== pack.total_assets) {
        result.warnings.push(`CreativePack ${pack.id} total_assets (${pack.total_assets}) doesn't match actual assets (${actualAssetCount})`);
      }
    }
    
    // Check ContentBrief output types vs actual assets
    const briefsWithPacks = await ContentBrief.findAll({
      include: [{
        model: CreativePack,
        as: 'creative_packs',
        include: [{ model: Asset, as: 'assets' }]
      }]
    });
    
    for (const brief of briefsWithPacks) {
      result.checkedRecords++;
      const packs = (brief as any).creative_packs || [];
      const allAssets = packs.flatMap((pack: any) => pack.assets || []);
      const assetTypes = new Set(allAssets.map((asset: any) => asset.type));
      const requestedTypes = new Set(brief.output_types);
      
      for (const requestedType of requestedTypes) {
        if (!assetTypes.has(requestedType)) {
          result.warnings.push(`ContentBrief ${brief.id} requested ${requestedType} but no asset of this type exists`);
        }
      }
    }
  }
  
  /**
   * Check for orphaned records
   */
  private async checkOrphanedRecords(result: IntegrityCheckResult): Promise<void> {
    console.log('🔍 Checking for orphaned records...');
    
    // Find assets without creative packs
    const orphanedAssets = await Asset.findAll({
      include: [{
        model: CreativePack,
        as: 'creative_pack',
        required: false
      }]
    });
    
    for (const asset of orphanedAssets) {
      result.checkedRecords++;
      if (!(asset as any).creative_pack) {
        result.errors.push(`Orphaned Asset ${asset.id} - no associated CreativePack`);
        result.corruptedRecords++;
      }
    }
    
    // Find creative packs without content briefs
    const orphanedPacks = await CreativePack.findAll({
      include: [{
        model: ContentBrief,
        as: 'content_brief',
        required: false
      }]
    });
    
    for (const pack of orphanedPacks) {
      result.checkedRecords++;
      if (!(pack as any).content_brief) {
        result.errors.push(`Orphaned CreativePack ${pack.id} - no associated ContentBrief`);
        result.corruptedRecords++;
      }
    }
  }
  
  /**
   * Check data format integrity
   */
  private async checkDataFormats(result: IntegrityCheckResult): Promise<void> {
    console.log('📝 Checking data formats...');
    
    // Check email formats
    const users = await User.findAll();
    for (const user of users) {
      result.checkedRecords++;
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(user.email)) {
        result.errors.push(`User ${user.id} has invalid email format: ${user.email}`);
        result.corruptedRecords++;
      }
    }
    
    // Check UUID formats
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    
    const allModels = [
      { model: User, name: 'User' },
      { model: Club, name: 'Club' },
      { model: ContentBrief, name: 'ContentBrief' },
      { model: CreativePack, name: 'CreativePack' },
      { model: Asset, name: 'Asset' },
      { model: BrandKit, name: 'BrandKit' }
    ];
    
    for (const { model, name } of allModels) {
      const records = await (model as any).findAll();
      for (const record of records) {
        result.checkedRecords++;
        if (!uuidRegex.test((record as any).id)) {
          result.errors.push(`${name} ${(record as any).id} has invalid UUID format`);
          result.corruptedRecords++;
        }
      }
    }
    
    // Check JSON field integrity
    const briefsWithEventDetails = await ContentBrief.findAll();
    for (const brief of briefsWithEventDetails) {
      result.checkedRecords++;
      try {
        if (!brief.event_details || typeof brief.event_details !== 'object') {
          result.errors.push(`ContentBrief ${brief.id} has invalid event_details format`);
          result.corruptedRecords++;
        } else {
          const required = ['title', 'date', 'venue'];
          for (const field of required) {
            if (!brief.event_details[field]) {
              result.errors.push(`ContentBrief ${brief.id} missing required event_details.${field}`);
              result.corruptedRecords++;
            }
          }
        }
      } catch (error) {
        result.errors.push(`ContentBrief ${brief.id} has corrupted event_details`);
        result.corruptedRecords++;
      }
    }
  }
  
  /**
   * Check business rule violations
   */
  private async checkBusinessRules(result: IntegrityCheckResult): Promise<void> {
    console.log('📋 Checking business rules...');
    
    // Check that Club_Admin users belong to a club
    const clubAdmins = await User.findAll({
      where: { role: 'Club_Admin' }
    });
    
    for (const admin of clubAdmins) {
      result.checkedRecords++;
      if (!admin.club_id) {
        result.errors.push(`Club_Admin user ${admin.id} must belong to a club`);
        result.corruptedRecords++;
      }
    }
    
    // Check that active brand kits have required fields
    const activeBrandKits = await BrandKit.findAll({
      where: { is_active: true }
    });
    
    for (const brandKit of activeBrandKits) {
      result.checkedRecords++;
      
      if (!brandKit.logos || brandKit.logos.length === 0) {
        result.warnings.push(`Active BrandKit ${brandKit.id} has no logos`);
      }
      
      if (!brandKit.color_palette || brandKit.color_palette.length === 0) {
        result.warnings.push(`Active BrandKit ${brandKit.id} has no color palette`);
      }
      
      if (!brandKit.typography || !brandKit.typography.primary_font) {
        result.errors.push(`Active BrandKit ${brandKit.id} missing typography configuration`);
        result.corruptedRecords++;
      }
    }
    
    // Check that published assets have compliance scores
    const publishedAssets = await Asset.findAll({
      where: { status: 'published' }
    });
    
    for (const asset of publishedAssets) {
      result.checkedRecords++;
      if (!asset.compliance_score) {
        result.warnings.push(`Published Asset ${asset.id} missing compliance score`);
      }
    }
  }
  
  /**
   * Repair data integrity issues (where possible)
   */
  public async repairIntegrityIssues(): Promise<{ repaired: number; failed: number }> {
    console.log('🔧 Attempting to repair data integrity issues...');
    
    let repaired = 0;
    let failed = 0;
    
    try {
      // Repair CreativePack asset counts
      const packs = await CreativePack.findAll({
        include: [{ model: Asset, as: 'assets' }]
      });
      
      for (const pack of packs) {
        const actualAssetCount = (pack as any).assets?.length || 0;
        const completedAssets = (pack as any).assets?.filter((a: any) => 
          ['approved', 'published'].includes(a.status)
        ).length || 0;
        
        if (pack.total_assets !== actualAssetCount || pack.completed_assets !== completedAssets) {
          try {
            await pack.update({
              total_assets: actualAssetCount,
              completed_assets: completedAssets
            });
            repaired++;
            console.log(`✅ Repaired CreativePack ${pack.id} asset counts`);
          } catch (error) {
            failed++;
            console.error(`❌ Failed to repair CreativePack ${pack.id}:`, error);
          }
        }
      }
      
      console.log(`🔧 Repair completed: ${repaired} issues fixed, ${failed} failed`);
      
    } catch (error) {
      console.error('❌ Repair process failed:', error);
    }
    
    return { repaired, failed };
  }
  
  /**
   * Generate data integrity report
   */
  public async generateIntegrityReport(): Promise<string> {
    const result = await this.runFullIntegrityCheck();
    
    const report = [
      '# Data Integrity Report',
      `Generated: ${new Date().toISOString()}`,
      '',
      '## Summary',
      `- Overall Status: ${result.passed ? '✅ PASSED' : '❌ FAILED'}`,
      `- Records Checked: ${result.checkedRecords}`,
      `- Corrupted Records: ${result.corruptedRecords}`,
      `- Errors: ${result.errors.length}`,
      `- Warnings: ${result.warnings.length}`,
      ''
    ];
    
    if (result.errors.length > 0) {
      report.push('## Errors');
      result.errors.forEach(error => report.push(`- ❌ ${error}`));
      report.push('');
    }
    
    if (result.warnings.length > 0) {
      report.push('## Warnings');
      result.warnings.forEach(warning => report.push(`- ⚠️ ${warning}`));
      report.push('');
    }
    
    if (result.passed) {
      report.push('## Conclusion');
      report.push('All data integrity checks passed successfully.');
    } else {
      report.push('## Recommendations');
      report.push('1. Review and fix the errors listed above');
      report.push('2. Run the repair function to automatically fix common issues');
      report.push('3. Consider implementing additional data validation');
    }
    
    return report.join('\n');
  }
}