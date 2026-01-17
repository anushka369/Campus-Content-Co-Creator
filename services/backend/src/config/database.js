require('dotenv').config();

module.exports = {
  development: {
    url: process.env.DATABASE_URL || 'postgresql://campus_user:campus_password@localhost:5432/campus_content',
    dialect: 'postgres',
    logging: console.log
  },
  test: {
    url: process.env.TEST_DATABASE_URL || 'postgresql://campus_user:campus_password@localhost:5432/campus_content_test',
    dialect: 'postgres',
    logging: false
  },
  production: {
    url: process.env.DATABASE_URL,
    dialect: 'postgres',
    logging: false,
    dialectOptions: {
      ssl: {
        require: true,
        rejectUnauthorized: false
      }
    }
  }
};