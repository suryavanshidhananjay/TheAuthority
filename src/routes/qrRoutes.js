const express = require('express');
const router = express.Router();
const DynamicQRManager = require('../qrModule');
const AIService = require('../aiService');

// Initialize QR manager instance
const qrManager = new DynamicQRManager();
const aiService = new AIService();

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

/**
 * GET /api/qr/verify/:qrId
 * Verify payment status on blockchain and compare with local database
 * 
 * Path Parameters:
 * - qrId: The QR code ID to verify
 * 
 * Response:
 * {
 *   "success": true,
 *   "data": {
 *     "qrId": "qr_123456",
 *     "onChainStatus": "Completed",
 *     "localStatus": "ACTIVE",
 *     "isSynced": true,
 *     "verificationTime": "2024-01-15T10:30:00Z"
 *   }
 * }
 */
router.get('/verify/:qrId', (req, res) => {
    try {
        const { qrId } = req.params;
        
        // Get QR code data from local storage
        const qrData = qrManager.getQRCode(qrId);
        if (!qrData) {
            return res.status(404).json({
                success: false,
                error: 'QR code not found',
                message: 'The specified QR code does not exist'
            });
        }

        // Simulate blockchain verification
        // In a real implementation, this would query the actual blockchain
        const now = Date.now();
        const isExpired = qrData.expiresAt < now;
        
        // Simulate on-chain status based on expiration and some randomness
        let onChainStatus;
        if (isExpired) {
            // 80% chance of being completed if expired
            onChainStatus = Math.random() > 0.2 ? 'Completed' : 'Pending';
        } else {
            // 20% chance of being completed if not expired
            onChainStatus = Math.random() > 0.8 ? 'Completed' : 'Pending';
        }

        // Get local status
        const localStatus = isExpired ? 'EXPIRED' : 'ACTIVE';
        
        // Check if statuses are synced
        const isSynced = (onChainStatus === 'Completed' && localStatus === 'EXPIRED') || 
                        (onChainStatus === 'Pending' && localStatus === 'ACTIVE');

        res.json({
            success: true,
            data: {
                qrId: qrId,
                onChainStatus: onChainStatus,
                localStatus: localStatus,
                isSynced: isSynced,
                verificationTime: new Date().toISOString(),
                amount: qrData.amount,
                currency: qrData.currency,
                merchantId: qrData.merchantId
            }
        });

    } catch (error) {
        console.error('Error in QR verification endpoint:', error);
        res.status(500).json({
            success: false,
            error: 'Internal server error',
            details: error.message
        });
    }
});

/**
 * POST /api/qr/ai-analyze/:qrId
 * AI-powered payment analysis and prediction
 * 
 * Path Parameters:
 * - qrId: The QR code ID to analyze
 * 
 * Response:
 * {
 *   "success": true,
 *   "data": {
 *     "qrId": "qr_123456",
 *     "aiAnalysis": {
 *       "successProbability": 85,
 *       "riskFactors": ["High amount", "New merchant"],
 *       "recommendations": ["Enhanced verification"],
 *       "patternAnalysis": "Unusual payment pattern",
 *       "confidenceLevel": 90
 *     },
 *     "fraudRisk": {
 *       "riskScore": 25,
 *       "fraudIndicators": ["Unusual timing"],
 *       "recommendations": ["Manual review"],
 *       "confidence": 80
 *     }
 *   }
 * }
 */
router.post('/ai-analyze/:qrId', async (req, res) => {
    try {
        const { qrId } = req.params;
        
        // Get QR code data
        const qrData = qrManager.getQRCode(qrId);
        if (!qrData) {
            return res.status(404).json({
                success: false,
                error: 'QR code not found',
                message: 'The specified QR code does not exist'
            });
        }

        // Get payment history for analysis
        const merchantQRCodes = qrManager.getMerchantQRCodes(qrData.merchantId);
        const paymentHistory = merchantQRCodes.success ? merchantQRCodes.data.activeQRCodes : [];

        // Run AI analysis
        const [aiAnalysis, fraudRisk] = await Promise.all([
            aiService.analyzePaymentPatterns(paymentHistory, qrData),
            aiService.detectFraudRisk(qrData)
        ]);

        res.json({
            success: true,
            data: {
                qrId: qrId,
                aiAnalysis: aiAnalysis,
                fraudRisk: fraudRisk,
                analyzedAt: new Date().toISOString()
            }
        });

    } catch (error) {
        console.error('Error in AI analysis endpoint:', error);
        res.status(500).json({
            success: false,
            error: 'AI analysis failed',
            details: error.message
        });
    }
});

/**
 * POST /api/qr/ai-predict
 * AI-powered payment success prediction
 * 
 * Request Body:
 * {
 *   "amount": 100.50,
 *   "currency": "USD",
 *   "merchantId": "merchant123"
 * }
 * 
 * Response:
 * {
 *   "success": true,
 *   "data": {
 *     "successProbability": 85,
 *     "riskLevel": "Medium",
 *     "keyFactors": ["High amount", "Currency stability"],
 *     "recommendation": "Proceed with enhanced verification"
 *   }
 * }
 */
router.post('/ai-predict', async (req, res) => {
    try {
        const { amount, currency, merchantId } = req.body;

        if (!amount || !currency || !merchantId) {
            return res.status(400).json({
                success: false,
                error: 'Missing required fields',
                message: 'Amount, currency, and merchantId are required'
            });
        }

        const paymentData = {
            amount: parseFloat(amount),
            currency: currency,
            merchantId: merchantId,
            createdAt: new Date().toISOString(),
            status: 'PENDING'
        };

        // Get AI prediction
        const prediction = await aiService.predictPaymentSuccess(paymentData);

        res.json({
            success: true,
            data: {
                ...prediction,
                predictedAt: new Date().toISOString()
            }
        });

    } catch (error) {
        console.error('Error in AI prediction endpoint:', error);
        res.status(500).json({
            success: false,
            error: 'AI prediction failed',
            details: error.message
        });
    }
});

/**
 * GET /api/qr/ai-insights
 * Get AI-powered insights for merchant
 * 
 * Query Parameters:
 * - merchantId: Merchant identifier
 * 
 * Response:
 * {
 *   "success": true,
 *   "data": {
 *     "merchantId": "merchant123",
 *     "insights": {
 *       "totalTransactions": 50,
 *       "successRate": 92,
 *       "averageAmount": 125.50,
 *       "riskTrend": "Decreasing",
 *       "recommendations": ["Monitor high-value transactions"]
 *     },
 *     "aiRecommendations": [
 *       "Consider implementing fraud detection",
 *       "Optimize payment timing for better success rates"
 *     ]
 *   }
 * }
 */
router.get('/ai-insights', async (req, res) => {
    try {
        const { merchantId } = req.query;

        if (!merchantId) {
            return res.status(400).json({
                success: false,
                error: 'Merchant ID required',
                message: 'Please provide merchantId as query parameter'
            });
        }

        // Get merchant data
        const merchantData = qrManager.getMerchantQRCodes(merchantId);
        const statistics = qrManager.getStatistics();

        if (!merchantData.success) {
            return res.status(404).json({
                success: false,
                error: 'Merchant not found',
                message: 'No data found for the specified merchant'
            });
        }

        // Generate AI insights
        const insights = {
            totalTransactions: merchantData.data.totalCount,
            successRate: Math.round((statistics.data.activeQRCodes / statistics.data.totalGenerated) * 100) || 0,
            averageAmount: statistics.data.totalAmount / statistics.data.totalGenerated || 0,
            riskTrend: 'Stable',
            recommendations: [
                'Monitor transaction patterns',
                'Implement real-time fraud detection',
                'Optimize payment flow for better conversion'
            ]
        };

        res.json({
            success: true,
            data: {
                merchantId: merchantId,
                insights: insights,
                aiRecommendations: [
                    'Consider implementing AI-powered fraud detection',
                    'Optimize payment timing based on historical data',
                    'Implement dynamic pricing based on risk assessment'
                ],
                generatedAt: new Date().toISOString()
            }
        });

    } catch (error) {
        console.error('Error in AI insights endpoint:', error);
        res.status(500).json({
            success: false,
            error: 'AI insights generation failed',
            details: error.message
        });
    }
});

module.exports = router;
