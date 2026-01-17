import BrandKit from '../models/BrandKit';
import ContentBrief from '../models/ContentBrief';
import CreativePack from '../models/CreativePack';
import Asset from '../models/Asset';
import User from '../models/User';
import { ValidationError } from '../utils/validation';

// Notification interfaces
export interface BrandUpdateNotification {
  id: string;
  club_id: string;
  brand_kit_id: string;
  brand_kit_version: number;
  notification_type: 'brand_update' | 'version_created' | 'compliance_change';
  title: string;
  message: string;
  affected_users: string[];
  affected_content: string[];
  created_at: Date;
  read_by: string[];
  action_required: boolean;
  action_url?: string;
}

export interface BrandUpdateImpact {
  affected_briefs: number;
  affected_packs: number;
  affected_assets: number;
  users_to_notify: string[];
  content_requiring_update: string[];
}

export interface PropagationOptions {
  apply_to_existing_content?: boolean;
  notify_users?: boolean;
  create_backup_version?: boolean;
  force_compliance_recheck?: boolean;
}

export interface BrandVersionComparison {
  previous_version: number;
  current_version: number;
  changes: BrandChange[];
  impact_assessment: BrandUpdateImpact;
}

export interface BrandChange {
  type: 'color_added' | 'color_removed' | 'color_modified' | 'logo_added' | 'logo_removed' | 'typography_changed' | 'guidelines_updated';
  description: string;
  old_value?: any;
  new_value?: any;
  impact_level: 'low' | 'medium' | 'high' | 'critical';
}

class BrandUpdatePropagationService {
  private notifications: BrandUpdateNotification[] = []; // In-memory storage for demo

  /**
   * Handle brand kit updates and propagate changes
   */
  async propagateBrandUpdate(
    clubId: string,
    oldBrandKit: BrandKit,
    newBrandKit: BrandKit,
    options: PropagationOptions = {}
  ): Promise<BrandVersionComparison> {
    try {
      // Analyze changes between versions
      const changes = this.analyzeBrandChanges(oldBrandKit, newBrandKit);
      
      // Assess impact of changes
      const impactAssessment = await this.assessUpdateImpact(clubId, changes);
      
      // Create version comparison
      const versionComparison: BrandVersionComparison = {
        previous_version: oldBrandKit.version,
        current_version: newBrandKit.version,
        changes,
        impact_assessment: impactAssessment,
      };

      // Apply changes to existing content if requested
      if (options.apply_to_existing_content) {
        await this.applyChangesToExistingContent(clubId, newBrandKit, impactAssessment);
      }

      // Send notifications if requested
      if (options.notify_users !== false) {
        await this.sendBrandUpdateNotifications(clubId, newBrandKit, versionComparison);
      }

      // Force compliance recheck if requested
      if (options.force_compliance_recheck) {
        await this.scheduleComplianceRecheck(clubId, impactAssessment.content_requiring_update);
      }

      return versionComparison;
    } catch (error) {
      console.error('Brand update propagation error:', error);
      throw error;
    }
  }

  /**
   * Create a new brand kit version with change tracking
   */
  async createBrandKitVersion(
    clubId: string,
    currentBrandKitId: string,
    updateData: any,
    createdBy: string,
    options: PropagationOptions = {}
  ): Promise<{ newBrandKit: BrandKit; versionComparison: BrandVersionComparison }> {
    try {
      // Get current brand kit
      const currentBrandKit = await BrandKit.findOne({
        where: { id: currentBrandKitId, club_id: clubId },
      });

      if (!currentBrandKit) {
        throw new ValidationError('Brand kit not found', 'BRAND_KIT_NOT_FOUND');
      }

      // Create backup version if requested
      if (options.create_backup_version) {
        await this.createBackupVersion(currentBrandKit);
      }

      // Deactivate current version
      await currentBrandKit.update({ is_active: false });

      // Create new version
      const newBrandKit = await BrandKit.create({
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
        created_by: createdBy,
      });

      // Propagate changes
      const versionComparison = await this.propagateBrandUpdate(
        clubId,
        currentBrandKit,
        newBrandKit,
        options
      );

      return { newBrandKit, versionComparison };
    } catch (error) {
      console.error('Brand kit version creation error:', error);
      throw error;
    }
  }

  /**
   * Get brand update notifications for a user
   */
  async getBrandUpdateNotifications(
    userId: string,
    clubId?: string,
    unreadOnly: boolean = false
  ): Promise<BrandUpdateNotification[]> {
    let notifications = this.notifications.filter(notification => 
      notification.affected_users.includes(userId)
    );

    if (clubId) {
      notifications = notifications.filter(notification => 
        notification.club_id === clubId
      );
    }

    if (unreadOnly) {
      notifications = notifications.filter(notification => 
        !notification.read_by.includes(userId)
      );
    }

    return notifications.sort((a, b) => b.created_at.getTime() - a.created_at.getTime());
  }

  /**
   * Mark notification as read
   */
  async markNotificationAsRead(notificationId: string, userId: string): Promise<void> {
    const notification = this.notifications.find(n => n.id === notificationId);
    if (notification && !notification.read_by.includes(userId)) {
      notification.read_by.push(userId);
    }
  }

  /**
   * Get brand kit version history
   */
  async getBrandKitVersionHistory(clubId: string): Promise<BrandKit[]> {
    return await BrandKit.findAll({
      where: { club_id: clubId },
      order: [['version', 'DESC']],
    });
  }

  /**
   * Rollback to a previous brand kit version
   */
  async rollbackToPreviousVersion(
    clubId: string,
    targetVersion: number,
    userId: string
  ): Promise<BrandKit> {
    try {
      // Find target version
      const targetBrandKit = await BrandKit.findOne({
        where: { club_id: clubId, version: targetVersion },
      });

      if (!targetBrandKit) {
        throw new ValidationError('Target brand kit version not found', 'VERSION_NOT_FOUND');
      }

      // Get current active version
      const currentBrandKit = await BrandKit.findOne({
        where: { club_id: clubId, is_active: true },
      });

      if (currentBrandKit) {
        await currentBrandKit.update({ is_active: false });
      }

      // Create new version based on target version
      const rolledBackBrandKit = await BrandKit.create({
        club_id: clubId,
        name: `${targetBrandKit.name} (Rollback)`,
        version: (currentBrandKit?.version || 0) + 1,
        logos: targetBrandKit.logos,
        color_palette: targetBrandKit.color_palette,
        typography: targetBrandKit.typography,
        tone_guidelines: targetBrandKit.tone_guidelines,
        usage_rules: targetBrandKit.usage_rules,
        brand_voice: targetBrandKit.brand_voice,
        do_and_donts: targetBrandKit.do_and_donts,
        is_active: true,
        compliance_checked: false,
        created_by: userId,
      });

      // Send rollback notification
      await this.sendRollbackNotification(clubId, targetVersion, rolledBackBrandKit.version);

      return rolledBackBrandKit;
    } catch (error) {
      console.error('Brand kit rollback error:', error);
      throw error;
    }
  }

  /**
   * Schedule automatic brand application for future content
   */
  async scheduleAutomaticBrandApplication(
    clubId: string,
    brandKitId: string,
    contentTypes: string[] = ['all']
  ): Promise<void> {
    // In a real implementation, this would set up a background job or webhook
    // For now, we'll just log the scheduling
    console.log(`Scheduled automatic brand application for club ${clubId}, brand kit ${brandKitId}, content types: ${contentTypes.join(', ')}`);
    
    // Create notification about scheduled application
    const notification: BrandUpdateNotification = {
      id: `notification_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      club_id: clubId,
      brand_kit_id: brandKitId,
      brand_kit_version: 0, // Will be updated when brand kit is fetched
      notification_type: 'brand_update',
      title: 'Automatic Brand Application Scheduled',
      message: `Future content will automatically use the updated brand kit for content types: ${contentTypes.join(', ')}`,
      affected_users: [], // Will be populated with club members
      affected_content: [],
      created_at: new Date(),
      read_by: [],
      action_required: false,
    };

    this.notifications.push(notification);
  }

  // Private helper methods

  /**
   * Analyze changes between brand kit versions
   */
  private analyzeBrandChanges(oldBrandKit: BrandKit, newBrandKit: BrandKit): BrandChange[] {
    const changes: BrandChange[] = [];

    // Compare colors
    const oldColors = oldBrandKit.color_palette.map(c => c.name);
    const newColors = newBrandKit.color_palette.map(c => c.name);
    
    // Added colors
    const addedColors = newColors.filter(name => !oldColors.includes(name));
    addedColors.forEach(name => {
      changes.push({
        type: 'color_added',
        description: `Added new color: ${name}`,
        new_value: newBrandKit.color_palette.find(c => c.name === name),
        impact_level: 'medium',
      });
    });

    // Removed colors
    const removedColors = oldColors.filter(name => !newColors.includes(name));
    removedColors.forEach(name => {
      changes.push({
        type: 'color_removed',
        description: `Removed color: ${name}`,
        old_value: oldBrandKit.color_palette.find(c => c.name === name),
        impact_level: 'high',
      });
    });

    // Modified colors
    oldBrandKit.color_palette.forEach(oldColor => {
      const newColor = newBrandKit.color_palette.find(c => c.name === oldColor.name);
      if (newColor && (oldColor.hex !== newColor.hex || oldColor.usage !== newColor.usage)) {
        changes.push({
          type: 'color_modified',
          description: `Modified color: ${oldColor.name}`,
          old_value: oldColor,
          new_value: newColor,
          impact_level: oldColor.usage === 'primary' ? 'high' : 'medium',
        });
      }
    });

    // Compare logos
    const oldLogos = oldBrandKit.logos.map(l => l.id);
    const newLogos = newBrandKit.logos.map(l => l.id);
    
    const addedLogos = newLogos.filter(id => !oldLogos.includes(id));
    addedLogos.forEach(id => {
      const logo = newBrandKit.logos.find(l => l.id === id);
      changes.push({
        type: 'logo_added',
        description: `Added new logo: ${logo?.name}`,
        new_value: logo,
        impact_level: 'medium',
      });
    });

    const removedLogos = oldLogos.filter(id => !newLogos.includes(id));
    removedLogos.forEach(id => {
      const logo = oldBrandKit.logos.find(l => l.id === id);
      changes.push({
        type: 'logo_removed',
        description: `Removed logo: ${logo?.name}`,
        old_value: logo,
        impact_level: logo?.usage === 'primary' ? 'critical' : 'high',
      });
    });

    // Compare typography
    if (JSON.stringify(oldBrandKit.typography) !== JSON.stringify(newBrandKit.typography)) {
      changes.push({
        type: 'typography_changed',
        description: 'Typography settings updated',
        old_value: oldBrandKit.typography,
        new_value: newBrandKit.typography,
        impact_level: 'high',
      });
    }

    // Compare guidelines
    if (oldBrandKit.tone_guidelines !== newBrandKit.tone_guidelines ||
        oldBrandKit.usage_rules !== newBrandKit.usage_rules ||
        oldBrandKit.brand_voice !== newBrandKit.brand_voice) {
      changes.push({
        type: 'guidelines_updated',
        description: 'Brand guidelines updated',
        impact_level: 'medium',
      });
    }

    return changes;
  }

  /**
   * Assess the impact of brand changes
   */
  private async assessUpdateImpact(clubId: string, changes: BrandChange[]): Promise<BrandUpdateImpact> {
    // Get affected content
    const briefs = await ContentBrief.findAll({
      where: { club_id: clubId },
    });

    const packs = await CreativePack.findAll({
      include: [{
        model: ContentBrief,
        as: 'content_brief',
        where: { club_id: clubId },
      }],
    });

    const assets = await Asset.findAll({
      include: [{
        model: CreativePack,
        as: 'creative_pack',
        include: [{
          model: ContentBrief,
          as: 'content_brief',
          where: { club_id: clubId },
        }],
      }],
    });

    // Get users to notify (club members)
    const users = await User.findAll({
      where: { club_id: clubId },
    });

    // Determine content requiring updates based on change impact
    const highImpactChanges = changes.filter(change => 
      change.impact_level === 'high' || change.impact_level === 'critical'
    );

    const contentRequiringUpdate = highImpactChanges.length > 0 
      ? assets.map(asset => asset.id)
      : [];

    return {
      affected_briefs: briefs.length,
      affected_packs: packs.length,
      affected_assets: assets.length,
      users_to_notify: users.map(user => user.id),
      content_requiring_update: contentRequiringUpdate,
    };
  }

  /**
   * Apply changes to existing content
   */
  private async applyChangesToExistingContent(
    clubId: string,
    newBrandKit: BrandKit,
    impact: BrandUpdateImpact
  ): Promise<void> {
    // In a real implementation, this would trigger background jobs to update content
    console.log(`Applying brand changes to ${impact.affected_assets} assets for club ${clubId}`);
    
    // For now, we'll just mark assets as needing update
    if (impact.content_requiring_update.length > 0) {
      await Asset.update(
        { 
          metadata: { 
            brand_update_required: true, 
            brand_kit_version: newBrandKit.version,
            update_scheduled_at: new Date(),
          } 
        },
        { where: { id: impact.content_requiring_update } }
      );
    }
  }

  /**
   * Send brand update notifications
   */
  private async sendBrandUpdateNotifications(
    clubId: string,
    newBrandKit: BrandKit,
    versionComparison: BrandVersionComparison
  ): Promise<void> {
    const criticalChanges = versionComparison.changes.filter(change => 
      change.impact_level === 'critical'
    );
    const highImpactChanges = versionComparison.changes.filter(change => 
      change.impact_level === 'high'
    );

    // Create notification
    const notification: BrandUpdateNotification = {
      id: `notification_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      club_id: clubId,
      brand_kit_id: newBrandKit.id,
      brand_kit_version: newBrandKit.version,
      notification_type: 'brand_update',
      title: `Brand Kit Updated to Version ${newBrandKit.version}`,
      message: this.generateUpdateMessage(versionComparison.changes),
      affected_users: versionComparison.impact_assessment.users_to_notify,
      affected_content: versionComparison.impact_assessment.content_requiring_update,
      created_at: new Date(),
      read_by: [],
      action_required: criticalChanges.length > 0 || highImpactChanges.length > 0,
      action_url: `/clubs/${clubId}/brand-kit/review-changes`,
    };

    this.notifications.push(notification);
  }

  /**
   * Send rollback notification
   */
  private async sendRollbackNotification(
    clubId: string,
    targetVersion: number,
    newVersion: number
  ): Promise<void> {
    const notification: BrandUpdateNotification = {
      id: `notification_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      club_id: clubId,
      brand_kit_id: '',
      brand_kit_version: newVersion,
      notification_type: 'version_created',
      title: 'Brand Kit Rolled Back',
      message: `Brand kit has been rolled back to version ${targetVersion} settings. New version ${newVersion} is now active.`,
      affected_users: [], // Will be populated with club members
      affected_content: [],
      created_at: new Date(),
      read_by: [],
      action_required: true,
      action_url: `/clubs/${clubId}/brand-kit/review-rollback`,
    };

    this.notifications.push(notification);
  }

  /**
   * Create backup version
   */
  private async createBackupVersion(brandKit: BrandKit): Promise<BrandKit> {
    return await BrandKit.create({
      club_id: brandKit.club_id,
      name: `${brandKit.name} (Backup)`,
      version: brandKit.version,
      logos: brandKit.logos,
      color_palette: brandKit.color_palette,
      typography: brandKit.typography,
      tone_guidelines: brandKit.tone_guidelines,
      usage_rules: brandKit.usage_rules,
      brand_voice: brandKit.brand_voice,
      do_and_donts: brandKit.do_and_donts,
      is_active: false,
      compliance_checked: brandKit.compliance_checked,
      created_by: brandKit.created_by,
    });
  }

  /**
   * Schedule compliance recheck
   */
  private async scheduleComplianceRecheck(clubId: string, contentIds: string[]): Promise<void> {
    // In a real implementation, this would schedule background compliance checks
    console.log(`Scheduled compliance recheck for ${contentIds.length} content items in club ${clubId}`);
  }

  /**
   * Generate update message from changes
   */
  private generateUpdateMessage(changes: BrandChange[]): string {
    if (changes.length === 0) {
      return 'Brand kit updated with minor changes.';
    }

    const changeTypes = changes.reduce((acc, change) => {
      acc[change.type] = (acc[change.type] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    const messages: string[] = [];
    
    if (changeTypes.color_added) {
      messages.push(`${changeTypes.color_added} color(s) added`);
    }
    if (changeTypes.color_removed) {
      messages.push(`${changeTypes.color_removed} color(s) removed`);
    }
    if (changeTypes.color_modified) {
      messages.push(`${changeTypes.color_modified} color(s) modified`);
    }
    if (changeTypes.logo_added) {
      messages.push(`${changeTypes.logo_added} logo(s) added`);
    }
    if (changeTypes.logo_removed) {
      messages.push(`${changeTypes.logo_removed} logo(s) removed`);
    }
    if (changeTypes.typography_changed) {
      messages.push('Typography updated');
    }
    if (changeTypes.guidelines_updated) {
      messages.push('Brand guidelines updated');
    }

    return `Brand kit updated: ${messages.join(', ')}.`;
  }
}

export const brandUpdatePropagationService = new BrandUpdatePropagationService();
export default brandUpdatePropagationService;