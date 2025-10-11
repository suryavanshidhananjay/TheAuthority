/**
 * Example integration of SolPay Dynamic QR Code System
 * This shows how to integrate the QR system into an existing SolPay application
 */

const express = require('express');
const cors = require('cors');
const qrRoutes = require('../src/routes/qrRoutes');
const DynamicQRManager = require('../src/qrModule');
const QRCleanupMiddleware = require('../src/middleware/qrCleanup');

const app = express();
const PORT = process.env.PORT || 3000;

// Initialize QR system
const qrManager = new DynamicQRManager();
const qrCleanup = new QRCleanupMiddleware(qrManager);

// Middleware
app.use(cors());
app.use(express.json());

// Start automatic cleanup
qrCleanup.startCleanup();

// Your existing SolPay routes
app.get('/api/payments', (req, res) => {
    // Your existing payment logic
    res.json({
        success: true,
        message: 'Existing SolPay payments endpoint',
        data: []
    });
});

app.post('/api/payments', (req, res) => {
    // Your existing payment creation logic
    const { amount, currency, recipientAddress } = req.body;
    
    // Generate a payment link (your existing logic)
    const paymentId = `pay_${Date.now()}`;
    const paymentLink = `https://solpay.app/pay/${paymentId}`;
    
    res.json({
        success: true,
        data: {
            paymentId,
            paymentLink,
            amount,
            currency,
            recipientAddress,
            status: 'pending'
        }
    });
});

// Integrate QR routes
app.use('/api/qr', qrRoutes);

// Enhanced payment endpoint that also generates QR
app.post('/api/payments/with-qr', async (req, res) => {
    try {
        const { merchantId, amount, currency, recipientAddress } = req.body;
        
        // Generate payment link (your existing logic)
        const paymentId = `pay_${Date.now()}`;
        const paymentLink = `https://solpay.app/pay/${paymentId}`;
        
        // Generate QR code
        const qrResult = await qrManager.generateQRCode({
            merchantId,
            amount,
            currency,
            recipientAddress,
            paymentLink
        });
        
        if (qrResult.success) {
            res.json({
                success: true,
                data: {
                    paymentId,
                    paymentLink,
                    amount,
                    currency,
                    recipientAddress,
                    status: 'pending',
                    qrCode: {
                        qrId: qrResult.data.qrId,
                        qrCodeDataURL: qrResult.data.qrCodeDataURL,
                        status: qrResult.data.status,
                        expiresAt: qrResult.data.expiresAt,
                        timeRemaining: qrResult.data.timeRemaining
                    }
                }
            });
        } else {
            res.status(500).json({
                success: false,
                error: 'Failed to generate QR code',
                details: qrResult.error
            });
        }
    } catch (error) {
        console.error('Error in payment with QR:', error);
        res.status(500).json({
            success: false,
            error: 'Internal server error',
            details: error.message
        });
    }
});

// Merchant dashboard endpoint
app.get('/api/merchant/:merchantId/dashboard', (req, res) => {
    const { merchantId } = req.params;
    
    // Get merchant's active QR codes
    const qrCodes = qrManager.getMerchantQRCodes(merchantId);
    
    // Get statistics
    const stats = qrManager.getStatistics();
    
    res.json({
        success: true,
        data: {
            merchantId,
            qrCodes: qrCodes.data,
            statistics: stats.data,
            timestamp: new Date().toISOString()
        }
    });
});

// Health check with QR system status
app.get('/health', (req, res) => {
    const stats = qrManager.getStatistics();
    const cleanupStats = qrCleanup.getCleanupStats();
    
    res.json({
        success: true,
        message: 'SolPay System with Dynamic QR is running',
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
        qrSystem: {
            statistics: stats.data,
            cleanup: cleanupStats
        }
    });
});

// Root endpoint
app.get('/', (req, res) => {
    res.json({
        success: true,
        message: 'SolPay Payment System with Dynamic QR Codes',
        version: '1.0.0',
        endpoints: {
            // Existing SolPay endpoints
            payments: 'GET /api/payments',
            createPayment: 'POST /api/payments',
            createPaymentWithQR: 'POST /api/payments/with-qr',
            merchantDashboard: 'GET /api/merchant/:merchantId/dashboard',
            
            // QR Code endpoints
            generateQR: 'POST /api/qr/generate',
            qrStatus: 'GET /api/qr/status/:qrId',
            merchantQRCodes: 'GET /api/qr/merchant/:merchantId',
            expireQR: 'DELETE /api/qr/expire/:qrId',
            qrStatistics: 'GET /api/qr/statistics',
            qrCleanup: 'POST /api/qr/cleanup'
        }
    });
});

// Error handling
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

// Graceful shutdown
process.on('SIGTERM', () => {
    console.log('SIGTERM received, shutting down gracefully');
    qrCleanup.stopCleanup();
    process.exit(0);
});

process.on('SIGINT', () => {
    console.log('SIGINT received, shutting down gracefully');
    qrCleanup.stopCleanup();
    process.exit(0);
});

// Start server
app.listen(PORT, () => {
    console.log(`🚀 SolPay System with Dynamic QR running on port ${PORT}`);
    console.log(`📱 Health check: http://localhost:${PORT}/health`);
    console.log(`📋 API docs: http://localhost:${PORT}/`);
    console.log(`🧹 QR cleanup started automatically`);
});

module.exports = app;
