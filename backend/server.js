const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
require('dotenv').config();
const uploadErrorHandler = require('./middleware/uploadErrorHandler');
const seedAdmin = require('./seedAdmin');

const app = express();
if (process.env.NODE_ENV === 'production') app.set('trust proxy', 1);

// CORS configuration
const configuredOrigins = (process.env.FRONTEND_ORIGINS || process.env.FRONTEND_URL || 'https://agaciro.onrender.com,https://agaciro.vercel.app')
    .split(',').map(origin => origin.trim()).filter(Boolean);
const isDevelopmentOrigin = (origin) => {
    try {
        const url = new URL(origin);
        const host = url.hostname.replace(/^\[|\]$/g, '');
        const privateIp = /^10\./.test(host) || /^192\.168\./.test(host) || /^172\.(1[6-9]|2\d|3[01])\./.test(host);
        return url.protocol === 'http:' && (host === 'localhost' || host === '127.0.0.1' || host === '::1' || privateIp);
    } catch { return false; }
};
const isAllowedOrigin = (origin) => configuredOrigins.includes(origin) || (process.env.NODE_ENV !== 'production' && isDevelopmentOrigin(origin));
const corsOptions = {
    origin: (origin, callback) => {
        if (!origin || isAllowedOrigin(origin)) {
            callback(null, true);
        } else {
            callback(new Error('Origin is not allowed by CORS'));
        }
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type']
};

app.use(cors(corsOptions));
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));
app.use((req, res, next) => {
    if (['GET', 'HEAD', 'OPTIONS'].includes(req.method) || !req.headers.origin || isAllowedOrigin(req.headers.origin)) return next();
    return res.status(403).json({ message: 'Request origin is not allowed.' });
});

//Routes
app.use('/api/auth', require('./routes/userRoutes'));
app.use('/api/products', require('./routes/productRoutes'));
app.use('/api/stock', require('./routes/stockRoutes'));
app.use('/api/orders', require('./routes/orderRoutes'));

app.get('/', (req, res) => {
    res.send("Backend is running...");
});
app.get('/healthz', (_req, res) => {
    const ready = mongoose.connection.readyState === 1;
    res.status(ready ? 200 : 503).json({ status: ready ? 'ok' : 'unavailable' });
});

app.use(uploadErrorHandler);

const PORT = process.env.PORT || 3000;
async function startServer() {
    try {
        if (!process.env.MONGO_URI) throw new Error('MONGO_URI is required');
        await mongoose.connect(process.env.MONGO_URI);
        console.log('Connected to MongoDB:', mongoose.connection.name);
        await seedAdmin();
        return app.listen(PORT, () => console.log(`Server ready on port ${PORT}`));
    } catch (error) {
        console.error('Application startup failed:', error.message);
        process.exitCode = 1;
        throw error;
    }
}

if (require.main === module) startServer().catch(() => process.exit(1));

module.exports = { app, startServer };
