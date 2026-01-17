'use strict';

const { v4: uuidv4 } = require('uuid');

module.exports = {
  async up(queryInterface, Sequelize) {
    // Get clubs and users
    const clubs = await queryInterface.sequelize.query(
      'SELECT id FROM clubs ORDER BY created_at LIMIT 6',
      { type: Sequelize.QueryTypes.SELECT }
    );

    const users = await queryInterface.sequelize.query(
      'SELECT id, club_id FROM users WHERE role IN (\'Student_Organizer\', \'Club_Admin\') ORDER BY created_at',
      { type: Sequelize.QueryTypes.SELECT }
    );

    const contentBriefs = [
      {
        id: uuidv4(),
        club_id: clubs[0]?.id,
        creator_id: users[0]?.id,
        title: 'Hackathon 2024 - Code for Change',
        event_details: {
          date: '2024-03-15',
          time: '9:00 AM - 9:00 PM',
          venue: 'Engineering Quad',
          description: '24-hour hackathon focused on building solutions for social impact. Teams will compete for prizes while addressing real-world challenges.',
          registration_link: 'https://hackathon.cs-society.stanford.edu',
          prizes: '$5000 in prizes',
          sponsors: ['Google', 'Microsoft', 'AWS']
        },
        target_audience: 'Computer Science students, developers, and tech enthusiasts',
        theme: 'Innovation for Social Good',
        output_types: ['poster', 'social_post', 'email_copy'],
        reference_images: [],
        status: 'completed',
        processing_metadata: {
          generation_time_ms: 4500,
          model_version: 'gpt-4-turbo',
          image_model: 'dall-e-3'
        },
        created_at: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000), // 7 days ago
        updated_at: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
      },
      {
        id: uuidv4(),
        club_id: clubs[1]?.id,
        creator_id: users[2]?.id,
        title: 'Spring Musical: The Phantom of the Opera',
        event_details: {
          date: '2024-04-20',
          time: '7:00 PM',
          venue: 'Memorial Auditorium',
          description: 'Our spring production of Andrew Lloyd Webber\'s timeless masterpiece. Join us for an unforgettable evening of music and drama.',
          ticket_price: '$15 students, $25 general',
          duration: '2 hours 30 minutes',
          director: 'Prof. Sarah Mitchell'
        },
        target_audience: 'Theater lovers, students, faculty, and community members',
        theme: 'Classic Broadway Excellence',
        output_types: ['poster', 'social_post', 'reel'],
        reference_images: ['https://example.com/phantom-reference.jpg'],
        status: 'completed',
        processing_metadata: {
          generation_time_ms: 5200,
          model_version: 'gpt-4-turbo',
          image_model: 'dall-e-3'
        },
        created_at: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000), // 5 days ago
        updated_at: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
      },
      {
        id: uuidv4(),
        club_id: clubs[2]?.id,
        creator_id: users[4]?.id,
        title: 'Campus Cleanup Day',
        event_details: {
          date: '2024-03-22',
          time: '8:00 AM - 12:00 PM',
          venue: 'Main Quad (Meeting Point)',
          description: 'Join us for our monthly campus cleanup initiative. Help keep our campus beautiful and sustainable!',
          what_to_bring: 'Reusable water bottle, sunscreen, comfortable clothes',
          volunteer_hours: 'Community service hours available'
        },
        target_audience: 'All students, faculty, and staff',
        theme: 'Sustainability and Community Action',
        output_types: ['poster', 'social_post', 'email_copy'],
        reference_images: [],
        status: 'completed',
        processing_metadata: {
          generation_time_ms: 3800,
          model_version: 'gpt-4-turbo',
          image_model: 'stable-diffusion-xl'
        },
        created_at: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000), // 10 days ago
        updated_at: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000),
      },
      {
        id: uuidv4(),
        club_id: clubs[3]?.id,
        creator_id: users[5]?.id,
        title: 'Startup Pitch Competition',
        event_details: {
          date: '2024-04-10',
          time: '6:00 PM - 9:00 PM',
          venue: 'Business School Auditorium',
          description: 'Watch student entrepreneurs pitch their innovative startups to a panel of venture capitalists and industry leaders.',
          prize_pool: '$10,000',
          judges: ['VC Partners', 'Successful Alumni Founders'],
          networking: 'Networking reception to follow'
        },
        target_audience: 'Entrepreneurs, business students, investors, and startup enthusiasts',
        theme: 'Innovation and Entrepreneurship',
        output_types: ['poster', 'social_post', 'email_copy', 'reel'],
        reference_images: [],
        status: 'completed',
        processing_metadata: {
          generation_time_ms: 6100,
          model_version: 'gpt-4-turbo',
          image_model: 'dall-e-3'
        },
        created_at: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000), // 3 days ago
        updated_at: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
      },
      {
        id: uuidv4(),
        club_id: clubs[4]?.id,
        creator_id: users[6]?.id,
        title: 'Photography Workshop: Portrait Lighting',
        event_details: {
          date: '2024-03-28',
          time: '2:00 PM - 5:00 PM',
          venue: 'Art Studio Building, Room 201',
          description: 'Learn professional portrait lighting techniques from award-winning photographer James Chen. Hands-on workshop with equipment provided.',
          skill_level: 'Intermediate',
          capacity: '20 participants',
          equipment: 'Cameras and lighting equipment provided'
        },
        target_audience: 'Photography enthusiasts and students',
        theme: 'Professional Photography Techniques',
        output_types: ['poster', 'social_post'],
        reference_images: [],
        status: 'completed',
        processing_metadata: {
          generation_time_ms: 4200,
          model_version: 'gpt-4-turbo',
          image_model: 'stable-diffusion-xl'
        },
        created_at: new Date(Date.now() - 12 * 24 * 60 * 60 * 1000), // 12 days ago
        updated_at: new Date(Date.now() - 12 * 24 * 60 * 60 * 1000),
      },
      {
        id: uuidv4(),
        club_id: clubs[5]?.id,
        creator_id: users[8]?.id,
        title: 'International Food Festival',
        event_details: {
          date: '2024-04-05',
          time: '5:00 PM - 9:00 PM',
          venue: 'Student Center Plaza',
          description: 'Celebrate global diversity through food! Sample cuisines from 30+ countries, enjoy cultural performances, and connect with international students.',
          food_vendors: '30+ countries represented',
          entertainment: 'Live music and cultural performances',
          admission: 'Free entry, pay per dish'
        },
        target_audience: 'All students, faculty, staff, and community members',
        theme: 'Cultural Celebration and Diversity',
        output_types: ['poster', 'social_post', 'reel', 'email_copy'],
        reference_images: [],
        status: 'completed',
        processing_metadata: {
          generation_time_ms: 5800,
          model_version: 'gpt-4-turbo',
          image_model: 'dall-e-3'
        },
        created_at: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000), // 2 days ago
        updated_at: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
      },
      {
        id: uuidv4(),
        club_id: clubs[0]?.id,
        creator_id: users[0]?.id,
        title: 'AI/ML Workshop Series',
        event_details: {
          date: '2024-04-15',
          time: '6:00 PM - 8:00 PM',
          venue: 'Gates Computer Science Building',
          description: 'Weekly workshop series covering machine learning fundamentals, neural networks, and practical AI applications.',
          duration: '4-week series',
          prerequisites: 'Basic Python knowledge',
          materials: 'Laptops required'
        },
        target_audience: 'CS students interested in AI and machine learning',
        theme: 'Artificial Intelligence Education',
        output_types: ['poster', 'email_copy'],
        reference_images: [],
        status: 'processing',
        processing_metadata: {
          started_at: new Date().toISOString()
        },
        created_at: new Date(Date.now() - 2 * 60 * 60 * 1000), // 2 hours ago
        updated_at: new Date(Date.now() - 2 * 60 * 60 * 1000),
      },
      {
        id: uuidv4(),
        club_id: clubs[2]?.id,
        creator_id: users[10]?.id,
        title: 'Earth Week: Sustainability Fair',
        event_details: {
          date: '2024-04-22',
          time: '10:00 AM - 4:00 PM',
          venue: 'White Plaza',
          description: 'Celebrate Earth Day with workshops, eco-friendly vendors, and learn about campus sustainability initiatives.',
          activities: 'Workshops, vendor booths, sustainability talks',
          free_items: 'Reusable bags and water bottles for first 100 attendees'
        },
        target_audience: 'Environmentally conscious students and community members',
        theme: 'Environmental Awareness',
        output_types: ['poster', 'social_post', 'email_copy'],
        reference_images: [],
        status: 'submitted',
        processing_metadata: {},
        created_at: new Date(Date.now() - 30 * 60 * 1000), // 30 minutes ago
        updated_at: new Date(Date.now() - 30 * 60 * 1000),
      }
    ];

    await queryInterface.bulkInsert('content_briefs', contentBriefs, {});
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.bulkDelete('content_briefs', null, {});
  }
};
