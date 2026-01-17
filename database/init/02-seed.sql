-- Campus Content Co-Creator Seed Data
-- Sample data for development and testing

-- Insert sample users
INSERT INTO users (id, email, name, role, oauth_provider, oauth_id) VALUES
    ('550e8400-e29b-41d4-a716-446655440001', 'admin@university.edu', 'Admin User', 'Club_Admin', 'google', 'google_123'),
    ('550e8400-e29b-41d4-a716-446655440002', 'organizer@university.edu', 'Student Organizer', 'Student_Organizer', 'google', 'google_456'),
    ('550e8400-e29b-41d4-a716-446655440003', 'designer@university.edu', 'Student Designer', 'Student_Designer', 'microsoft', 'microsoft_789'),
    ('550e8400-e29b-41d4-a716-446655440004', 'approver@university.edu', 'Content Approver', 'Viewer_Approver', 'google', 'google_101');

-- Insert sample clubs
INSERT INTO clubs (id, name, description, university, category, admin_id) VALUES
    ('660e8400-e29b-41d4-a716-446655440001', 'Computer Science Club', 'A club for CS students to collaborate and learn', 'State University', 'Academic', '550e8400-e29b-41d4-a716-446655440001'),
    ('660e8400-e29b-41d4-a716-446655440002', 'Photography Society', 'Capturing moments and sharing visual stories', 'State University', 'Arts', '550e8400-e29b-41d4-a716-446655440001'),
    ('660e8400-e29b-41d4-a716-446655440003', 'Environmental Action Group', 'Working towards a sustainable campus', 'State University', 'Service', '550e8400-e29b-41d4-a716-446655440001');

-- Insert club memberships
INSERT INTO club_members (club_id, user_id, role) VALUES
    ('660e8400-e29b-41d4-a716-446655440001', '550e8400-e29b-41d4-a716-446655440001', 'Club_Admin'),
    ('660e8400-e29b-41d4-a716-446655440001', '550e8400-e29b-41d4-a716-446655440002', 'Student_Organizer'),
    ('660e8400-e29b-41d4-a716-446655440001', '550e8400-e29b-41d4-a716-446655440003', 'Student_Designer'),
    ('660e8400-e29b-41d4-a716-446655440001', '550e8400-e29b-41d4-a716-446655440004', 'Viewer_Approver'),
    ('660e8400-e29b-41d4-a716-446655440002', '550e8400-e29b-41d4-a716-446655440001', 'Club_Admin'),
    ('660e8400-e29b-41d4-a716-446655440002', '550e8400-e29b-41d4-a716-446655440003', 'Student_Designer'),
    ('660e8400-e29b-41d4-a716-446655440003', '550e8400-e29b-41d4-a716-446655440001', 'Club_Admin'),
    ('660e8400-e29b-41d4-a716-446655440003', '550e8400-e29b-41d4-a716-446655440002', 'Student_Organizer');

-- Insert sample brand kits
INSERT INTO brand_kits (id, club_id, name, logo_urls, color_palette, typography, tone_guidelines) VALUES
    ('770e8400-e29b-41d4-a716-446655440001', '660e8400-e29b-41d4-a716-446655440001', 'CS Club Brand Kit', 
     '["https://example.com/cs-logo.png", "https://example.com/cs-logo-alt.png"]',
     '[{"name": "Primary Blue", "hex": "#1E40AF"}, {"name": "Secondary Gray", "hex": "#6B7280"}, {"name": "Accent Orange", "hex": "#F97316"}]',
     '{"primary": "Inter", "secondary": "Roboto Mono", "sizes": {"heading": "24px", "body": "16px"}}',
     'Professional, technical, approachable. Use active voice and clear explanations.'),
    ('770e8400-e29b-41d4-a716-446655440002', '660e8400-e29b-41d4-a716-446655440002', 'Photography Society Brand Kit',
     '["https://example.com/photo-logo.png"]',
     '[{"name": "Deep Purple", "hex": "#7C3AED"}, {"name": "Warm Gold", "hex": "#F59E0B"}, {"name": "Soft Gray", "hex": "#9CA3AF"}]',
     '{"primary": "Playfair Display", "secondary": "Source Sans Pro", "sizes": {"heading": "28px", "body": "16px"}}',
     'Creative, inspiring, artistic. Focus on visual storytelling and emotional connection.'),
    ('770e8400-e29b-41d4-a716-446655440003', '660e8400-e29b-41d4-a716-446655440003', 'Environmental Action Brand Kit',
     '["https://example.com/env-logo.png"]',
     '[{"name": "Forest Green", "hex": "#059669"}, {"name": "Earth Brown", "hex": "#92400E"}, {"name": "Sky Blue", "hex": "#0EA5E9"}]',
     '{"primary": "Nunito", "secondary": "Open Sans", "sizes": {"heading": "26px", "body": "16px"}}',
     'Urgent, hopeful, action-oriented. Emphasize collective responsibility and positive change.');

-- Insert sample content briefs
INSERT INTO content_briefs (id, club_id, creator_id, title, event_details, target_audience, theme, output_types, status) VALUES
    ('880e8400-e29b-41d4-a716-446655440001', '660e8400-e29b-41d4-a716-446655440001', '550e8400-e29b-41d4-a716-446655440002',
     'Hackathon 2024 Announcement', 
     '{"title": "Annual CS Hackathon", "date": "2024-03-15", "venue": "Engineering Building", "description": "24-hour coding competition", "registration_deadline": "2024-03-01"}',
     'Computer Science students, developers, tech enthusiasts',
     'Innovation and Collaboration',
     '{"poster", "social_post", "email"}',
     'submitted'),
    ('880e8400-e29b-41d4-a716-446655440002', '660e8400-e29b-41d4-a716-446655440002', '550e8400-e29b-41d4-a716-446655440003',
     'Photo Walk Event',
     '{"title": "Campus Photo Walk", "date": "2024-02-20", "venue": "Campus Grounds", "description": "Guided photography tour", "meeting_point": "Student Center"}',
     'Photography enthusiasts, art students',
     'Natural Beauty and Campus Life',
     '{"poster", "social_post", "reel"}',
     'submitted'),
    ('880e8400-e29b-41d4-a716-446655440003', '660e8400-e29b-41d4-a716-446655440003', '550e8400-e29b-41d4-a716-446655440002',
     'Earth Day Cleanup',
     '{"title": "Campus Earth Day Cleanup", "date": "2024-04-22", "venue": "Various Campus Locations", "description": "Community cleanup event", "supplies_provided": true}',
     'All students, faculty, staff',
     'Environmental Stewardship',
     '{"poster", "social_post", "email"}',
     'submitted');