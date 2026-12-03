require('dotenv').config({
    path: '.env'
});

const express = require("express");
const path = require('path');
const fs = require('fs');
const cors = require("cors");

const conexao = require('./src/db');
const BcriptService = require('./src/BcriptService');
const JWTService = require('./src/JWTService');
const UserService = require('./src/UserService');
const UserController = require('./src/UserController');

const port = 3000;
const host = '0.0.0.0';
const app = express();

// Initialize database connection
if (process.env.MONGODB_URI) {
    conexao(process.env.MONGODB_URI);
} else {
    console.log("Modo local: Nenhuma MONGODB_URI definida, operando em modo offline.");
}

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Services and controllers
const bcriptService = new BcriptService();
const jwtService = new JWTService(null, null, bcriptService);
const userService = new UserService(bcriptService);
const userController = new UserController(userService, jwtService);

// API routes
app.use('/api', userController.router);

// OAuth callback routes (handle trailing slash variations)
app.get(['/auth/callback', '/auth/callback/'], userController.googleCallback.bind(userController));

// Serve static frontend assets
const clientDistPath = path.join(__dirname, '../client/dist');
app.use(express.static(clientDistPath));

// Mongoose / MongoDB offline graceful fallback middleware
app.use((err, req, res, next) => {
    if (err.name === 'MongooseError' || err.name === 'MongoNetworkError' || (err.message && err.message.includes('buffering timed out'))) {
        console.warn('[AI Studio] Database offline — returning fallback');
        if (req.method === 'GET') {
            return res.json(req.path.endsWith('s') || req.path.endsWith('s/') ? [] : {});
        }
        return res.status(503).json({ error: 'Service temporarily unavailable (database offline)' });
    }
    next(err);
});

// SPA fallback
app.get('*', (req, res) => {
    const indexPath = path.join(clientDistPath, 'index.html');
    if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
    } else {
        res.send('Ficha FM - Client build in progress or not found. Please run build.');
    }
});

app.listen(port, host, () => {
    console.log(`Rodando em http://${host}:${port}`);
});