# Seed Data Relationships

## Entity Relationship Diagram

```mermaid
erDiagram
    CLUBS ||--o{ USERS : "has members"
    CLUBS ||--o{ BRAND_KITS : "has"
    CLUBS ||--o{ CONTENT_BRIEFS : "creates"
    CLUBS ||--o{ ANALYTICS_EVENTS : "tracks"
    
    USERS ||--o{ CONTENT_BRIEFS : "creates"
    USERS ||--o{ COMMENTS : "writes"
    USERS ||--o{ NOTIFICATIONS : "receives"
    USERS ||--o{ ANALYTICS_EVENTS : "generates"
    USERS ||--o{ BRAND_KITS : "manages"
    
    CONTENT_BRIEFS ||--|| CREATIVE_PACKS : "generates"
    
    CREATIVE_PACKS ||--o{ ASSETS : "contains"
    
    ASSETS ||--o{ COMMENTS : "has"
    ASSETS ||--o{ NOTIFICATIONS : "triggers"
    ASSETS ||--o{ ANALYTICS_EVENTS : "tracked by"
    
    COMMENTS ||--o{ COMMENTS : "replies to"
    COMMENTS ||--o{ NOTIFICATIONS : "triggers"
    
    CLUBS {
        uuid id PK
        string name
        string description
        string university
        string category
        string logo_url
        boolean is_active
        jsonb settings
    }
    
    USERS {
        uuid id PK
        uuid club_id FK
        string email
        string name
        enum role
        boolean is_active
        timestamp last_login
    }
    
    BRAND_KITS {
        uuid id PK
        uuid club_id FK
        uuid created_by FK
        string name
        int version
        jsonb logos
        jsonb color_palette
        jsonb typography
        text tone_guidelines
        boolean is_active
    }
    
    CONTENT_BRIEFS {
        uuid id PK
        uuid club_id FK
        uuid creator_id FK
        string title
        jsonb event_details
        string target_audience
        array output_types
        enum status
    }
    
    CREATIVE_PACKS {
        uuid id PK
        uuid brief_id FK
        string name
        jsonb generation_metadata
        enum status
        int total_assets
        int completed_assets
    }
    
    ASSETS {
        uuid id PK
        uuid pack_id FK
        enum type
        string name
        jsonb content_data
        array export_formats
        jsonb file_urls
        int version
        enum status
        jsonb compliance_score
    }
    
    COMMENTS {
        uuid id PK
        uuid asset_id FK
        uuid user_id FK
        uuid parent_comment_id FK
        string element_id
        text content
        float position_x
        float position_y
        enum status
    }
    
    NOTIFICATIONS {
        uuid id PK
        uuid user_id FK
        enum type
        string title
        text message
        uuid related_id
        string related_type
        boolean read
    }
    
    ANALYTICS_EVENTS {
        uuid id PK
        uuid asset_id FK
        uuid user_id FK
        uuid club_id FK
        enum event_type
        string event_id
        jsonb metadata
    }
```

## Data Flow

### Content Creation Flow

```
1. User (Student_Organizer) creates Content Brief
   ↓
2. AI Service generates Creative Pack
   ↓
3. Creative Pack contains multiple Assets
   ↓
4. Assets enter review workflow
   ↓
5. Collaborators add Comments
   ↓
6. Notifications sent to relevant users
   ↓
7. Approver reviews and approves/rejects
   ↓
8. Analytics Events track usage
```

### Collaboration Flow

```
User A creates Asset
   ↓
User B (Viewer_Approver) receives Notification
   ↓
User B adds Comment on specific element
   ↓
User A receives Notification about Comment
   ↓
User A replies to Comment
   ↓
User B receives Notification about Reply
   ↓
Comment marked as Resolved
   ↓
Asset approved
   ↓
User A receives Approval Notification
```

### Analytics Flow

```
Asset created
   ↓
Users view Asset → View Events
   ↓
Users click CTAs → Click Events
   ↓
Users export Asset → Export Events
   ↓
Users share Asset → Share Events
   ↓
Users edit Asset → Edit Events
   ↓
Asset reused for new event → Reuse Events
   ↓
Analytics Dashboard aggregates all events
```

## Seeder Execution Order

The seeders must be executed in this specific order due to foreign key dependencies:

```
1. Clubs (no dependencies)
   ↓
2. Users (depends on: Clubs)
   ↓
3. Brand Kits (depends on: Clubs, Users)
   ↓
4. Content Briefs (depends on: Clubs, Users)
   ↓
5. Creative Packs (depends on: Content Briefs)
   ↓
6. Assets (depends on: Creative Packs)
   ↓
7. Comments (depends on: Assets, Users)
   ↓
8. Notifications (depends on: Users, Assets, Comments)
   ↓
9. Analytics Events (depends on: Assets, Users, Clubs)
```

## Key Relationships

### One-to-Many Relationships

| Parent | Child | Description |
|--------|-------|-------------|
| Club | Users | Each club has multiple members |
| Club | Brand Kits | Each club has brand kits (versioned) |
| Club | Content Briefs | Each club creates multiple briefs |
| User | Content Briefs | Each user can create multiple briefs |
| User | Comments | Each user can write multiple comments |
| User | Notifications | Each user receives multiple notifications |
| Content Brief | Creative Pack | Each brief generates one pack |
| Creative Pack | Assets | Each pack contains multiple assets |
| Asset | Comments | Each asset can have multiple comments |
| Asset | Analytics Events | Each asset has multiple analytics events |
| Comment | Comments | Comments can have replies (self-referential) |

### Many-to-Many Relationships

While not explicitly implemented with junction tables, these logical relationships exist:

- **Users ↔ Assets**: Through creation, editing, and approval
- **Users ↔ Clubs**: Through membership and roles
- **Assets ↔ Events**: Through reuse tracking in analytics

## Data Integrity

### Foreign Key Constraints

All relationships enforce referential integrity:

- **ON DELETE CASCADE**: Child records deleted when parent is deleted
  - Users → Content Briefs
  - Content Briefs → Creative Packs
  - Creative Packs → Assets
  - Assets → Comments
  - Assets → Analytics Events

- **ON DELETE SET NULL**: Reference cleared when parent is deleted
  - Users → Analytics Events (user_id)
  - Clubs → Analytics Events (club_id)

### Validation Rules

1. **Users**: Must belong to a club
2. **Content Briefs**: Must have valid output_types array
3. **Assets**: Must have valid type enum
4. **Comments**: Can optionally reference parent comment
5. **Notifications**: Must have valid type enum
6. **Analytics Events**: Must have valid event_type enum

## Sample Queries

### Get all assets for a club

```sql
SELECT a.* 
FROM assets a
JOIN creative_packs cp ON a.pack_id = cp.id
JOIN content_briefs cb ON cp.brief_id = cb.id
WHERE cb.club_id = 'club-uuid';
```

### Get analytics summary for an asset

```sql
SELECT 
    event_type,
    COUNT(*) as count
FROM analytics_events
WHERE asset_id = 'asset-uuid'
GROUP BY event_type;
```

### Get unread notifications for a user

```sql
SELECT *
FROM notifications
WHERE user_id = 'user-uuid'
AND read = false
ORDER BY created_at DESC;
```

### Get comment threads for an asset

```sql
WITH RECURSIVE comment_tree AS (
    SELECT *, 0 as depth
    FROM comments
    WHERE asset_id = 'asset-uuid' AND parent_comment_id IS NULL
    
    UNION ALL
    
    SELECT c.*, ct.depth + 1
    FROM comments c
    JOIN comment_tree ct ON c.parent_comment_id = ct.id
)
SELECT * FROM comment_tree ORDER BY depth, created_at;
```

## Data Volume Summary

| Entity | Count | Average per Parent |
|--------|-------|-------------------|
| Clubs | 6 | - |
| Users | 12 | 2 per club |
| Brand Kits | 6 | 1 per club |
| Content Briefs | 8 | 1.3 per club |
| Creative Packs | 6 | 1 per completed brief |
| Assets | 21+ | 3.5 per pack |
| Comments | 7+ | 0.3 per asset |
| Notifications | 10+ | 0.8 per user |
| Analytics Events | 1000+ | 50+ per asset |

## Performance Considerations

### Indexes

All seeders create data that benefits from these indexes (already in migrations):

- **Clubs**: None needed (small table)
- **Users**: club_id, role
- **Brand Kits**: club_id, is_active
- **Content Briefs**: club_id, creator_id, status, created_at
- **Creative Packs**: brief_id, status, created_at
- **Assets**: pack_id, type, status, version, created_at
- **Comments**: asset_id, user_id, parent_comment_id, element_id
- **Notifications**: user_id, type, read, created_at
- **Analytics Events**: asset_id, event_type, user_id, club_id, created_at

### Query Optimization

The seed data is designed to test:

1. **Pagination**: Large analytics events table
2. **Filtering**: Multiple status values across entities
3. **Aggregation**: Analytics event grouping
4. **Joins**: Multi-level relationships (club → brief → pack → asset)
5. **Recursive queries**: Comment threads
