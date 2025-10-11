const express = require('express');
const router = express.Router();
const DynamicQRManager = require('../qrModule');

// Initialize QR manager instance
const qrManager = new DynamicQRManager();

// Middleware for JSON parsing
router.use(express.json());

/**
 * POST /api/qr/generate
 * Generate a new dynamic QR code for payment
 * 
 * Request Body:
 * {
 *   "merchantId": "merchant123",
 *   "amount": 10.5,
 *   "currency": "SOL",
 *   "recipientAddress": "9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM",
 *   "paymentLink": "https://solpay.app/pay/abc123"
 * }
 */
router.post('/generate', async (req, res) => {
    try {
        const { merchantId, amount, currency, recipientAddress, paymentLink } = req.body;

        // Validate required fields
        if (!merchantId || !amount || !currency || !recipientAddress || !paymentLink) {
            return res.status(400).json({
                success: false,
                error: 'Missing required fields',
                required: ['merchantId', 'amount', 'currency', 'recipientAddress', 'paymentLink']
            });
        }

        // Validate amount is a positive number
        if (typeof amount !== 'number' || amount <= 0) {
            return res.status(400).json({
                success: false,
                error: 'Amount must be a positive number'
            });
        }

        // Validate currency
        const validCurrencies = ['INR', 'USD', 'EUR'];
        if (!validCurrencies.includes(currency.toUpperCase())) {
            return res.status(400).json({
                success: false,
                error: 'Invalid currency',
                validCurrencies,
                message: 'Supported currencies are INR, USD, and EUR'
            });
        }

        // Validate Solana address format (basic check)
        if (!recipientAddress || recipientAddress.length < 32) {
            return res.status(400).json({
                success: false,
                error: 'Invalid Solana address format'
            });
        }

        // Generate QR code
        const result = await qrManager.generateQRCode({
            merchantId,
            amount,
            currency: currency.toUpperCase(),
            recipientAddress,
            paymentLink
        });

        if (result.success) {
            res.status(201).json(result);
        } else {
            res.status(500).json(result);
        }
    } catch (error) {
        console.error('Error in QR generation endpoint:', error);
        res.status(500).json({
            success: false,
            error: 'Internal server error',
            details: error.message
        });
    }
});

/**
 * GET /api/qr/status/:qrId
 * Check the status of a QR code
 */
router.get('/status/:qrId', (req, res) => {
    try {
        const { qrId } = req.params;

        if (!qrId) {
            return res.status(400).json({
                success: false,
                error: 'QR ID is required'
            });
        }

        const result = qrManager.getQRStatus(qrId);
        
        if (result.success) {
            res.json(result);
        } else {
            res.status(404).json(result);
        }
    } catch (error) {
        console.error('Error in QR status endpoint:', error);
        res.status(500).json({
            success: false,
            error: 'Internal server error',
            details: error.message
        });
    }
});

/**
 * GET /api/qr/merchant/:merchantId
 * Get all active QR codes for a merchant
 */
router.get('/merchant/:merchantId', (req, res) => {
    try {
        const { merchantId } = req.params;

        if (!merchantId) {
            return res.status(400).json({
                success: false,
                error: 'Merchant ID is required'
            });
        }

        const result = qrManager.getMerchantQRCodes(merchantId);
        res.json(result);
    } catch (error) {
        console.error('Error in merchant QR codes endpoint:', error);
        res.status(500).json({
            success: false,
            error: 'Internal server error',
            details: error.message
        });
    }
});

/**
 * DELETE /api/qr/expire/:qrId
 * Manually expire a QR code
 */
router.delete('/expire/:qrId', (req, res) => {
    try {
        const { qrId } = req.params;

        if (!qrId) {
            return res.status(400).json({
                success: false,
                error: 'QR ID is required'
            });
        }

        const result = qrManager.expireQRCode(qrId);
        
        if (result.success) {
            res.json(result);
        } else {
            res.status(404).json(result);
        }
    } catch (error) {
        console.error('Error in QR expiration endpoint:', error);
        res.status(500).json({
            success: false,
            error: 'Internal server error',
            details: error.message
        });
    }
});

/**
 * GET /api/qr/statistics
 * Get QR code usage statistics
 */
router.get('/statistics', (req, res) => {
    try {
        const result = qrManager.getStatistics();
        res.json(result);
    } catch (error) {
        console.error('Error in QR statistics endpoint:', error);
        res.status(500).json({
            success: false,
            error: 'Internal server error',
            details: error.message
        });
    }
});

/**
 * POST /api/qr/cleanup
 * Manually trigger cleanup of expired QR codes
 */
router.post('/cleanup', (req, res) => {
    try {
        const expiredCount = qrManager.cleanupExpiredQRCodes();
        res.json({
            success: true,
            data: {
                expiredQRCodesCleaned: expiredCount,
                message: `Cleaned up ${expiredCount} expired QR codes`
            }
        });
    } catch (error) {
        console.error('Error in QR cleanup endpoint:', error);
        res.status(500).json({
            success: false,
            error: 'Internal server error',
            details: error.message
        });
    }
});

module.exports = router;
