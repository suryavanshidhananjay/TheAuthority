const express = require('express');
const cors = require('cors');
const path = require('path');
const qrRoutes = require('../src/routes/qrRoutes');
const upiRoutes = require('../src/routes/upiRoutes');
const DynamicQRManager = require('../src/qrModule');

const app = express();

// Initialize QR manager
const qrManager = new DynamicQRManager();

// Middleware
app.use(cors({
    origin: process.env.NODE_ENV === 'production' ? true : true,
    credentials: true
}));
app.use(express.json());

// Routes
app.use('/api/qr', qrRoutes);
app.use('/api/upi', upiRoutes);

// Health check endpoint
app.get('/api/health', (req, res) => {
    res.json({
        success: true,
        message: 'ZyncPay Dynamic QR Service is running',
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
        environment: process.env.NODE_ENV || 'development'
    });
});

// Serve static files from public directory
app.use(express.static(path.join(__dirname, '../public')));

// Catch-all handler for SPA routing (must be last)
app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, '../public/index.html'));
});

// Export the Express app for Vercel
module.exports = app;

