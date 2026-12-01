const config = {
  url: process.env.CALDERA_URL || 'http://localhost:8888',
  apiKey: process.env.CALDERA_API_KEY || 'ADMIN123',
  get headers() {
    return {
      'KEY': this.apiKey,
      'Content-Type': 'application/json',
    };
  },
};

module.exports = config;
