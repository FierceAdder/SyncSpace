require('dotenv').config(); // first: the routes read these settings as they load
const mongoose = require('mongoose');
const { createApp } = require('./app');

const PORT = process.env.PORT || 3000;
const { server } = createApp();

mongoose.connect(process.env.MONGO_URI)
    .then(() => console.log('✅ Connected to MongoDB'))
    .catch(err => console.error('❌ MongoDB connection error:', err));

// Use server.listen (not app.listen) so Socket.IO works
server.listen(PORT, () => {
    console.log(`🚀 Server running on port ${PORT} [${process.env.NODE_ENV || 'development'}]`);
});
