require('dotenv').config({
    path: '.env'
});

const express = require("express");
const path = require('path');
const fs = require('fs');
const cors = require("cors");
const mongoose = require("mongoose");

const conexao = require('./src/db');
const BcriptService = require('./src/BcriptService');
const JWTService = require('./src/JWTService');
const UserService = require('./src/UserService');
const UserController = require('./src/UserController');

const port = process.env.RENDER ? (Number(process.env.PORT) || 3000) : 3000;
const host = '0.0.0.0';
const app = express();

app.set('trust proxy', 1);

async function ensureDbConnection() {
    if (!process.env.MONGODB_URI) {
        return false;
    }
    if (mongoose.connection.readyState === 1) {
        return true;
    }
    return await conexao(process.env.MONGODB_URI);
}

// Kick off initial connection in background for long-lived Node servers
if (process.env.MONGODB_URI) {
    ensureDbConnection();
} else {
    console.log("Modo local: Nenhuma MONGODB_URI definida, operando em modo offline.");
}

app.use(cors({
    origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        try {
            const parsed = new URL(origin);
            const appHost = process.env.APP_URL ? new URL(process.env.APP_URL).hostname : null;
            const allowed =
                parsed.hostname === 'localhost' ||
                parsed.hostname === '127.0.0.1' ||
                parsed.hostname.endsWith('.vercel.app') ||
                parsed.hostname.endsWith('.onrender.com') ||
                parsed.hostname.endsWith('.run.app') ||
                (appHost && parsed.hostname === appHost);
            return callback(null, allowed);
        } catch {
            return callback(null, false);
        }
    }
}));
app.use(express.json({ limit: '4mb' }));
app.use(express.urlencoded({ extended: true, limit: '4mb' }));

// Health check route (available even if DB is still connecting/offline)
app.get('/api/health', async (req, res) => {
    const connected = await ensureDbConnection();
    res.json({
        ok: true,
        database: connected ? 'connected' : (process.env.MONGODB_URI ? 'disconnected' : 'offline-memory')
    });
});

// Ensure MongoDB connection before handling API or OAuth routes (critical for Vercel Serverless)
app.use(['/api', '/auth'], async (req, res, next) => {
    if (process.env.MONGODB_URI) {
        const connected = await ensureDbConnection();
        if (!connected && req.path !== '/health' && req.path !== '/auth/google/url') {
            return res.status(503).json({
                message: 'Não foi possível conectar ao MongoDB. Verifique MONGODB_URI e o acesso de rede no Atlas.'
            });
        }
    }
    next();
});

// Services and controllers
const bcriptService = new BcriptService();
const jwtService = new JWTService(null, null, bcriptService);
const userService = new UserService(bcriptService);
const userController = new UserController(userService, jwtService);

// API routes
app.use('/api', userController.router);

// OAuth callback routes (handle trailing slash variations)
app.get(['/auth/callback', '/auth/callback/'], userController.googleCallback.bind(userController));

// Mongoose / MongoDB offline graceful fallback middleware
app.use((err, req, res, next) => {
    if (err.name === 'MongooseError' || err.name === 'MongoNetworkError' || (err.message && err.message.includes('buffering timed out'))) {
        console.warn('[Server] Database offline — returning fallback');
        if (req.method === 'GET') {
            return res.json(req.path.endsWith('s') || req.path.endsWith('s/') ? [] : {});
        }
        return res.status(503).json({ error: 'Service temporarily unavailable (database offline)' });
    }
    next(err);
});

const clientDistPath = path.join(__dirname, '../client/dist');

async function startServer() {
    if (process.env.DEV_VITE === '1') {
        const { createServer } = require(path.join(__dirname, '../client/node_modules/vite'));
        const vite = await createServer({
            configFile: path.join(__dirname, '../client/vite.config.ts'),
            root: path.join(__dirname, '../client'),
            server: {
                middlewareMode: true,
                hmr: false,
            },
            appType: 'spa',
        });
        app.use(vite.middlewares);
    } else {
        // Serve static frontend assets
        app.use(express.static(clientDistPath));

        // SPA fallback
        app.get('*', (req, res) => {
            const indexPath = path.join(clientDistPath, 'index.html');
            if (fs.existsSync(indexPath)) {
                res.sendFile(indexPath);
            } else {
                res.send('Ficha FM - Client build in progress or not found. Please run build.');
            }
        });
    }

    app.listen(port, host, () => {
        console.log(`Rodando em http://${host}:${port}`);
    });
}

if (require.main === module && !process.env.VERCEL) {
    startServer().catch((err) => {
        console.error('Erro ao iniciar servidor:', err);
        process.exit(1);
    });
}

module.exports = { app, ensureDbConnection, startServer };