const express = require('express');
const cors = require('cors');
const path = require('path');
const qrRoutes = require('./routes/qrRoutes');
const upiRoutes = require('./routes/upiRoutes');
const DynamicQRManager = require('./qrModule');

const app = express();
const PORT = process.env.PORT || 3001;

// Initialize QR manager
const qrManager = new DynamicQRManager();

// Middleware
app.use(cors({
    origin: process.env.NODE_ENV === 'production' ? ['https://your-vercel-app.vercel.app'] : true,
    credentials: true
}));
app.use(express.json());

// Serve static files from public directory
app.use(express.static(path.join(__dirname, '../public')));

// Routes
app.use('/api/qr', qrRoutes);
app.use('/api/upi', upiRoutes);

// Health check endpoint
app.get('/health', (req, res) => {
    res.json({
        success: true,
        message: 'ZyncPay Dynamic QR Service is running',
        timestamp: new Date().toISOString(),
        uptime: process.uptime()
    });
});

// Root endpoint - serve the landing page
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, '../public/landing.html'));
});

// Login endpoint - serve the login page
app.get('/login', (req, res) => {
    res.sendFile(path.join(__dirname, '../public/login.html'));
});

// Dashboard endpoint - serve the main UI (requires authentication)
app.get('/dashboard', (req, res) => {
    res.sendFile(path.join(__dirname, '../public/index.html'));
});

// UPI payment page - serve the customer payment page
app.get('/upi/pay', (req, res) => {
    res.sendFile(path.join(__dirname, '../public/upi-payment.html'));
});

// Payment approval page - serve the payment approval interface
app.get('/payment-approval', (req, res) => {
    res.sendFile(path.join(__dirname, '../public/payment-approval.html'));
});

// UPI test page
app.get('/test-upi', (req, res) => {
    res.sendFile(path.join(__dirname, '../public/test-upi.html'));
});

// Error handling middleware
app.use((error, req, res, next) => {
    console.error('Unhandled error:', error);
    res.status(500).json({
        success: false,
        error: 'Internal server error',
        message: error.message
    });
});

// 404 handler
app.use('*', (req, res) => {
    res.status(404).json({
        success: false,
        error: 'Endpoint not found',
        path: req.originalUrl
    });
});

// Catch-all handler for SPA routing (must be last)
app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, '../public/index.html'));
});

// Start server
app.listen(PORT, () => {
    console.log(`🚀 ZyncPay Dynamic QR Service running on port ${PORT}`);
    console.log(`🌐 Web Interface: http://localhost:${PORT}/`);
    console.log(`📱 Health check: http://localhost:${PORT}/health`);
    console.log(`📋 QR API endpoints: http://localhost:${PORT}/api/qr/*`);
    console.log(`💳 UPI API endpoints: http://localhost:${PORT}/api/upi/*`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
    console.log('SIGTERM received, shutting down gracefully');
    process.exit(0);
});

process.on('SIGINT', () => {
    console.log('SIGINT received, shutting down gracefully');
    process.exit(0);
});

module.exports = app;
