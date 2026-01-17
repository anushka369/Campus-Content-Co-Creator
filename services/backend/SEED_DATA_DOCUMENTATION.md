# Seed Data Documentation

## Overview

This document describes the comprehensive seed data created for the Campus Content Co-Creator platform. The seed data provides a realistic demonstration environment with sample clubs, users, content briefs, creative packs, assets, and analytics.

## Data Structure

### 1. Clubs (6 clubs)

The platform includes 6 diverse campus clubs representing different categories:

1. **Computer Science Society** (Academic)
   - Focus: Technology, hackathons, workshops
   - Brand: Professional blue color scheme
   - Active events and high engagement

2. **Drama Club** (Arts & Culture)
   - Focus: Theater productions, performances
   - Brand: Dramatic red and purple with gold accents
   - Theatrical aesthetic

3. **Environmental Action Group** (Environmental)
   - Focus: Sustainability, campus cleanup, awareness
   - Brand: Earth tones (green, brown, blue)
   - Action-oriented messaging

4. **Business Innovation Society** (Business)
   - Focus: Entrepreneurship, startups, networking
   - Brand: Corporate navy and success green
   - Professional and ambitious

5. **Photography Club** (Arts & Culture)
   - Focus: Photography workshops, exhibitions
   - Brand: Black and orange with silver accents
   - Visual storytelling emphasis

6. **International Students Association** (Cultural)
   - Focus: Cultural exchange, diversity celebration
   - Brand: Vibrant multi-color palette
   - Inclusive and welcoming

### 2. Users (12 users)

Users are distributed across all clubs with different roles:

#### Role Distribution:
- **Club_Admin** (3 users): Full administrative access
  - Alice Chen (CS Society)
  - Emma Wilson (Environmental Action)
  - Isabel Rodriguez (ISA)

- **Student_Designer** (3 users): Advanced editing capabilities
  - Bob Martinez (CS Society)
  - Grace Lee (Photography Club)
  - Kate Nguyen (Environmental Action)

- **Student_Organizer** (4 users): Content brief creation
  - Carol Johnson (Drama Club)
  - Frank Garcia (Business Innovation)
  - Jack Thompson (ISA)
  - Additional organizers

- **Viewer_Approver** (2 users): Content review and approval
  - David Kim (Drama Club)
  - Henry Patel (Photography Club)
  - Liam Brown (Business Innovation)

### 3. Brand Kits (6 brand kits)

Each club has a comprehensive brand kit including:

- **Logos**: Primary, icon, wordmark variations
- **Color Palettes**: 3-4 colors with hex/RGB values and usage guidelines
- **Typography**: Primary and secondary fonts with weights and styles
- **Tone Guidelines**: Voice and messaging guidance
- **Usage Rules**: Do's and don'ts for brand application
- **Compliance**: All brand kits are validated for accessibility

### 4. Content Briefs (8 briefs)

Sample event briefs covering various event types:

1. **Hackathon 2024 - Code for Change** (CS Society)
   - Status: Completed
   - Outputs: Poster, social post, email copy
   - Theme: Innovation for Social Good

2. **Spring Musical: The Phantom of the Opera** (Drama Club)
   - Status: Completed
   - Outputs: Poster, social post, reel
   - Theme: Classic Broadway Excellence

3. **Campus Cleanup Day** (Environmental Action)
   - Status: Completed
   - Outputs: Poster, social post, email copy
   - Theme: Sustainability and Community Action

4. **Startup Pitch Competition** (Business Innovation)
   - Status: Completed
   - Outputs: All formats (poster, social, email, reel)
   - Theme: Innovation and Entrepreneurship

5. **Photography Workshop: Portrait Lighting** (Photography Club)
   - Status: Completed
   - Outputs: Poster, social post
   - Theme: Professional Photography Techniques

6. **International Food Festival** (ISA)
   - Status: Completed
   - Outputs: All formats
   - Theme: Cultural Celebration and Diversity

7. **AI/ML Workshop Series** (CS Society)
   - Status: Processing (in progress)
   - Outputs: Poster, email copy
   - Theme: Artificial Intelligence Education

8. **Earth Week: Sustainability Fair** (Environmental Action)
   - Status: Submitted (pending)
   - Outputs: Poster, social post, email copy
   - Theme: Environmental Awareness

### 5. Creative Packs (6 packs)

Generated for all completed briefs, each containing:
- Generation metadata (timing, models used)
- Brand kit application confirmation
- Compliance checking status
- 3-4 assets per pack

### 6. Assets (21+ assets)

Comprehensive asset collection including:

#### Asset Types:
- **Posters** (1080x1920): Event posters with full details
- **Social Posts** (1080x1080): Square posts for Instagram/Facebook
- **Email Copy**: HTML and text email templates
- **Reels** (1080x1920): Video storyboards for short-form content

#### Asset Features:
- Canvas data with Fabric.js format
- Export formats (PNG, PDF, MP4, SVG, JSON)
- Compliance scores (plagiarism, NSFW, bias, accessibility)
- Version tracking
- Status workflow (draft → in_review → approved → published)

#### Status Distribution:
- Approved: First 4 assets (ready for publication)
- Draft: Remaining assets (in progress)

### 7. Comments (7+ comments)

Realistic collaboration examples:

- Element-specific comments with canvas coordinates
- Comment threads with replies
- Status tracking (active, resolved)
- Various comment types:
  - Design feedback
  - Approval comments
  - Accessibility suggestions
  - General feedback

### 8. Notifications (10+ notifications)

Comprehensive notification examples:

#### Notification Types:
- **content_ready_for_review**: Alerts for approvers
- **content_approved**: Success notifications for creators
- **content_rejected**: Revision requests with feedback
- **comment_added**: New comment alerts
- **comment_reply**: Reply notifications
- **brand_kit_updated**: Brand change notifications

#### Read Status:
- Mix of read and unread notifications
- Recent notifications (last 2 hours to 7 days)

### 9. Analytics Events (1000+ events)

Realistic usage analytics across multiple event types:

#### Event Types:
- **View** (50-200 per asset): Content impressions
- **Click** (~30% of views): CTA and link clicks
- **Export** (3-8 per asset): Download events
- **Share** (~15% of views): Social sharing
- **Edit** (2-6 per asset): Content modifications
- **Reuse** (1-3 for popular assets): Cross-event usage

#### Analytics Features:
- User attribution (70% authenticated, 30% anonymous)
- Metadata (source, duration, platform, referrer)
- IP addresses and user agents
- Event IDs for reuse tracking
- Time distribution across asset lifecycle

## Data Relationships

```
Clubs (6)
├── Users (12) - distributed across clubs
├── Brand Kits (6) - one per club
└── Content Briefs (8)
    └── Creative Packs (6)
        └── Assets (21+)
            ├── Comments (7+)
            ├── Notifications (10+)
            └── Analytics Events (1000+)
```

## Usage Scenarios

The seed data supports demonstrating:

1. **Content Creation Workflow**
   - Brief submission → AI generation → Creative pack creation

2. **Collaboration Features**
   - Comments on specific elements
   - Approval workflows
   - Notifications

3. **Brand Management**
   - Brand kit application
   - Consistency across assets
   - Multi-club branding

4. **Analytics Dashboard**
   - View counts and engagement
   - Asset reuse tracking
   - Export history

5. **Role-Based Access**
   - Different user capabilities
   - Permission enforcement
   - Workflow routing

## Running the Seeders

To populate the database with seed data:

```bash
cd services/backend

# Run all seeders in order
npx sequelize-cli db:seed:all

# Or run specific seeders
npx sequelize-cli db:seed --seed 20240101000001-demo-clubs.js
npx sequelize-cli db:seed --seed 20240101000002-demo-users.js
npx sequelize-cli db:seed --seed 20240101000003-demo-brand-kits.js
npx sequelize-cli db:seed --seed 20240101000004-demo-content-briefs.js
npx sequelize-cli db:seed --seed 20240101000005-demo-creative-packs.js
npx sequelize-cli db:seed --seed 20240101000006-demo-assets.js
npx sequelize-cli db:seed --seed 20240101000007-demo-comments.js
npx sequelize-cli db:seed --seed 20240101000008-demo-notifications.js
npx sequelize-cli db:seed --seed 20240101000009-demo-analytics-events.js
```

To reset the database:

```bash
# Undo all seeders
npx sequelize-cli db:seed:undo:all

# Undo specific seeder
npx sequelize-cli db:seed:undo --seed 20240101000009-demo-analytics-events.js
```

## Data Quality

All seed data includes:

- ✅ Realistic content and descriptions
- ✅ Proper foreign key relationships
- ✅ Timestamp distribution (recent to 2 weeks ago)
- ✅ Status workflow progression
- ✅ Compliance scores and validation
- ✅ Metadata and configuration objects
- ✅ Mixed read/unread states
- ✅ Diverse user roles and permissions
- ✅ Representative analytics patterns

## Notes

- All URLs are placeholder examples (example.com)
- Analytics events use randomization for realistic distribution
- Timestamps are relative to seeder execution time
- Some briefs are intentionally in "processing" or "submitted" status to show workflow states
- Asset content_data uses Fabric.js canvas format for editor compatibility
- Compliance scores are realistic but simulated
- Brand kits include accessibility validation
