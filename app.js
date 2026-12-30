const express = require('express');
const jwt = require('jsonwebtoken');
const path = require('path');
const http = require('http');
const { Server } = require('socket.io');
const { isValidObjectId } = require('mongoose');

const userRoutes = require('./routes/userRoutes');
const groupRoutes = require('./routes/groupRoutes');
const resourceRoutes = require('./routes/resourceRoutes');
const feedbackRoutes = require('./routes/feedbackRoutes');
const commentRoutes = require('./routes/commentRoutes');
const examRoutes = require('./routes/examRoutes');
const requestRoutes = require('./routes/requestRoutes');
const notificationRoutes = require('./routes/notificationRoutes');

const User = require('./models/User');
const Group = require('./models/Group');
const Resource = require('./models/Resources');
const { isMember } = require('./middleware/membership');

const cors = require('cors');

function createApp() {
    const app = express();
    // One proxy sits in front in production, so req.ip is the visitor and not the proxy
    if (process.env.NODE_ENV === 'production') app.set('trust proxy', 1);

    // CORS — allow Vite dev server in development
    const corsOptions = {
        origin: process.env.NODE_ENV === 'production'
            ? true  // same-origin in production (served as static files)
            : ['http://localhost:5173', 'http://localhost:5174'],
        credentials: true
    };
    app.use(cors(corsOptions));

    app.use(express.json());

    // ---- HTTP server + Socket.IO ----
    const server = http.createServer(app);
    const io = new Server(server, {
        cors: corsOptions,
        transports: ['websocket', 'polling'],
    });

    // Make io accessible to route handlers via req.app.get('io')
    app.set('io', io);

    // Same login as the API
    io.use(async (socket, next) => {
        try {
            const { id } = jwt.verify(socket.handshake.auth.token, process.env.JWT_SECRET);
            const user = await User.findById(id).select('UserName').lean();
            if (!user) throw new Error('No such user');
            socket.data = { userId: id, userName: user.UserName, chats: new Set() };
            next();
        } catch {
            next(new Error('Please log in again.'));
        }
    });

    io.on('connection', (socket) => {
        const { userId, userName, chats } = socket.data;
        const room = id => `resource:${id}`;
        socket.join(`user:${userId}`);

        socket.on('join_resource', async (resourceId) => {
            chats.add(resourceId);
            try {
                const resource = isValidObjectId(resourceId) && await Resource.findById(resourceId).select('Group_Posted_In').lean();
                // chats is checked last: the chat may have been closed while we looked
                if (resource && await isMember(userId, resource.Group_Posted_In) && chats.has(resourceId)) {
                    socket.join(room(resourceId));
                }
            } catch (err) {
                console.log("Error : ", err);
            }
        });

        socket.on('leave_resource', (resourceId) => {
            chats.delete(resourceId);
            socket.leave(room(resourceId));
        });

        socket.on('typing', (data) => {
            const to = room(data?.resourceId);
            if (socket.rooms.has(to)) socket.to(to).emit('user_typing', { userName });
        });

        socket.on('stop_typing', (data) => {
            const to = room(data?.resourceId);
            if (socket.rooms.has(to)) socket.to(to).emit('user_stop_typing');
        });
    });

    // ---- API Routes (all prefixed with /api) ----
    app.use('/api/user', userRoutes);
    app.use('/api/groups', groupRoutes);
    app.use('/api/resources', resourceRoutes);
    app.use('/api/feedback', feedbackRoutes);
    app.use('/api/comments', commentRoutes);
    app.use('/api/notifications', notificationRoutes);
    app.use('/api/exams', examRoutes);
    app.use('/api/requests', requestRoutes);

    // Public stats endpoint (no auth required)
    app.get('/api/stats', async (req, res) => {
        try {
            const [users, groups, resources] = await Promise.all([
                User.countDocuments(),
                Group.countDocuments(),
                Resource.countDocuments()
            ]);
            res.json({ users, groups, resources });
        } catch (err) {
            res.status(500).json({ users: 0, groups: 0, resources: 0 });
        }
    });

    app.use((err, req, res, next) => {
        console.log("Error : ", err.message);
        res.status(err.status || 500).json({ message: err.status ? "Invalid request." : "Error Occured" });
    });

    // Serve React static build in production
    if (process.env.NODE_ENV === 'production') {
        const clientBuildPath = path.join(__dirname, 'client', 'dist');
        app.use(express.static(clientBuildPath));
        // SPA fallback — Express v5 requires regex instead of '*' wildcard
        app.get(/(.*)/, (req, res) => {
            res.sendFile(path.join(clientBuildPath, 'index.html'));
        });
    }

    return { app, server, io };
}

module.exports = { createApp };
