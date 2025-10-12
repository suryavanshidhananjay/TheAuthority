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
 * GET /api/qr/verification-logs/csv
 * Export verification logs as CSV
 * 
 * Response:
 * CSV file with verification log data
 */
router.get('/verification-logs/csv', (req, res) => {
    try {
        // Get all QR codes for verification data
        const allQRCodes = qrManager.getAllQRCodes();
        
        // Create CSV headers
        const headers = [
            'Timestamp',
            'Date',
            'Time',
            'QR ID',
            'QR ID (Short)',
            'Status',
            'On-Chain Status',
            'Local Status',
            'Amount',
            'Currency',
            'Merchant ID',
            'Details'
        ];

        // Generate verification data for each QR code
        const csvRows = [];
        const now = Date.now();
        
        allQRCodes.forEach(qrData => {
            const timestamp = new Date(qrData.createdAt);
            const isExpired = qrData.expiresAt < now;
            
            // Simulate on-chain status
            let onChainStatus;
            if (isExpired) {
                onChainStatus = Math.random() > 0.2 ? 'Completed' : 'Pending';
            } else {
                onChainStatus = Math.random() > 0.8 ? 'Completed' : 'Pending';
            }
            
            const localStatus = isExpired ? 'EXPIRED' : 'ACTIVE';
            const status = (onChainStatus === 'Completed' && localStatus === 'EXPIRED') || 
                          (onChainStatus === 'Pending' && localStatus === 'ACTIVE') ? 'Verified' : 'Sync Issue';
            
            const details = `On-chain: ${onChainStatus}, Local: ${localStatus}`;
            
            csvRows.push([
                timestamp.toISOString(),
                timestamp.toLocaleDateString(),
                timestamp.toLocaleTimeString(),
                qrData.qrId,
                qrData.qrId.substring(0, 8) + '...',
                status,
                onChainStatus,
                localStatus,
                qrData.amount,
                qrData.currency,
                qrData.merchantId,
                details
            ]);
        });

        // Create CSV content
        const csvContent = [
            headers.join(','),
            ...csvRows.map(row => row.map(field => `"${String(field).replace(/"/g, '""')}"`).join(','))
        ].join('\n');

        // Set response headers for CSV download
        const timestamp = new Date().toISOString().split('T')[0];
        const filename = `verification-logs-${timestamp}.csv`;
        
        res.setHeader('Content-Type', 'text/csv');
        res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
        res.send(csvContent);

    } catch (error) {
        console.error('Error exporting verification logs CSV:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to export verification logs',
            details: error.message
        });
    }
});

/**
 * POST /api/qr/approve
 * Approve or disapprove a payment
 * 
 * Request Body:
 * {
 *   "qrId": "qr_123456",
 *   "action": "approve" | "disapprove",
 *   "timestamp": "2024-01-15T10:30:00Z"
 * }
 * 
 * Response:
 * {
 *   "success": true,
 *   "data": {
 *     "qrId": "qr_123456",
 *     "action": "approve",
 *     "status": "COMPLETED" | "CANCELLED",
 *     "processedAt": "2024-01-15T10:30:00Z"
 *   }
 * }
 */
router.post('/approve', (req, res) => {
    try {
        const { qrId, action, timestamp } = req.body;

        if (!qrId || !action) {
            return res.status(400).json({
                success: false,
                error: 'Missing required fields: qrId, action'
            });
        }

        if (!['approve', 'disapprove'].includes(action)) {
            return res.status(400).json({
                success: false,
                error: 'Invalid action. Must be "approve" or "disapprove"'
            });
        }

        // Get QR code data
        const qrData = qrManager.getQRCode(qrId);
        if (!qrData) {
            return res.status(404).json({
                success: false,
                error: 'QR code not found or expired'
            });
        }

        // Check if QR code is still active
        const now = Date.now();
        if (qrData.expiresAt < now) {
            return res.status(400).json({
                success: false,
                error: 'QR code has expired and cannot be processed'
            });
        }

        // Process the approval/disapproval
        const newStatus = action === 'approve' ? 'COMPLETED' : 'CANCELLED';
        
        // Update QR code status
        qrData.status = newStatus;
        qrData.processedAt = timestamp || new Date().toISOString();
        qrData.processedBy = 'manual_approval';
        qrData.action = action;

        // Store the updated data
        qrManager.activeQRCodes.set(qrId, qrData);

        // Clear expiration timer since it's been processed
        const timer = qrManager.expirationTimers.get(qrId);
        if (timer) {
            clearTimeout(timer);
            qrManager.expirationTimers.delete(qrId);
        }

        res.json({
            success: true,
            data: {
                qrId: qrId,
                action: action,
                status: newStatus,
                processedAt: qrData.processedAt,
                amount: qrData.amount,
                currency: qrData.currency,
                merchantId: qrData.merchantId,
                recipientAddress: qrData.recipientAddress
            }
        });

    } catch (error) {
        console.error('Error processing payment approval:', error);
        res.status(500).json({
            success: false,
            error: 'Internal server error',
            details: error.message
        });
    }
});

/**
 * GET /api/qr/transactions/csv
 * Export all QR transactions as detailed CSV
 * 
 * Response:
 * CSV file with comprehensive transaction data
 */
router.get('/transactions/csv', (req, res) => {
    try {
        // Get all QR codes for transaction data
        const allQRCodes = qrManager.getAllQRCodes();
        
        // Create comprehensive CSV headers
        const headers = [
            // Basic Transaction Info
            'Transaction ID',
            'QR ID (Full)',
            'QR ID (Short)',
            'Session ID',
            
            // Timestamps
            'Created At (ISO)',
            'Created At (Formatted)',
            'Created Date',
            'Created Time',
            'Expires At (ISO)',
            'Expires At (Formatted)',
            'Processing Time (ISO)',
            'Processing Time (Formatted)',
            'Deletion Time (ISO)',
            'Deletion Time (Formatted)',
            'Verification Time (ISO)',
            'Verification Time (Formatted)',
            'Approval Time (ISO)',
            'Approval Time (Formatted)',
            
            // Duration & Timing
            'Duration (ms)',
            'Duration (Formatted)',
            
            // Financial Information
            'Amount',
            'Currency',
            'Amount Formatted',
            'Amount (USD)',
            'Amount (EUR)',
            'Amount (INR)',
            
            // Status Information
            'Status',
            'Status Reason',
            'Status Category',
            'Verification Status',
            'Approval Status',
            'Approved By',
            
            // Merchant Information
            'Merchant ID',
            'Merchant Name',
            
            // Payment Information
            'Payment Method',
            'Payment Link',
            'Recipient Address',
            
            // Risk & Security
            'Risk Score',
            'Risk Level',
            'Fraud Indicators',
            
            // Location Information
            'Location',
            'Country',
            'Region',
            
            // Technical Information
            'Client IP',
            'User Agent',
            'Device Type',
            'Browser',
            'Operating System'
        ];

        // Generate comprehensive transaction data
        const csvRows = [];
        const now = Date.now();
        
        allQRCodes.forEach(qrData => {
            const createdAt = new Date(qrData.createdAt);
            const expiresAt = new Date(qrData.expiresAt);
            const isExpired = qrData.expiresAt < now;
            
            // Calculate duration
            const duration = qrData.processedAt ? 
                new Date(qrData.processedAt) - createdAt : 
                (qrData.deletionTime ? new Date(qrData.deletionTime) - createdAt : null);
            
            // Format duration
            const formatDuration = (ms) => {
                if (!ms) return 'N/A';
                const seconds = Math.floor(ms / 1000);
                const minutes = Math.floor(seconds / 60);
                const hours = Math.floor(minutes / 60);
                const days = Math.floor(hours / 24);
                
                if (days > 0) return `${days}d ${hours % 24}h ${minutes % 60}m`;
                if (hours > 0) return `${hours}h ${minutes % 60}m ${seconds % 60}s`;
                if (minutes > 0) return `${minutes}m ${seconds % 60}s`;
                return `${seconds}s`;
            };
            
            // Get status reason
            const getStatusReason = (status) => {
                const reasons = {
                    'ACTIVE': 'Transaction is active and awaiting payment',
                    'COMPLETED': 'Payment has been successfully processed',
                    'EXPIRED': 'Transaction has expired due to timeout',
                    'CANCELLED': 'Transaction was cancelled by user',
                    'FAILED': 'Payment processing failed',
                    'DELETED': 'Transaction was manually deleted',
                    'PENDING': 'Transaction is pending approval',
                    'REJECTED': 'Transaction was rejected'
                };
                return reasons[status] || 'Unknown status';
            };
            
            // Get status category
            const getStatusCategory = (status) => {
                const categories = {
                    'ACTIVE': 'IN_PROGRESS',
                    'COMPLETED': 'SUCCESS',
                    'EXPIRED': 'EXPIRED',
                    'CANCELLED': 'CANCELLED',
                    'FAILED': 'FAILED',
                    'DELETED': 'DELETED',
                    'PENDING': 'PENDING',
                    'REJECTED': 'REJECTED'
                };
                return categories[status] || 'UNKNOWN';
            };
            
            // Get risk level
            const getRiskLevel = (riskScore) => {
                if (riskScore >= 80) return 'HIGH';
                if (riskScore >= 50) return 'MEDIUM';
                if (riskScore >= 20) return 'LOW';
                return 'VERY_LOW';
            };
            
            // Currency conversion rates
            const convertToUSD = (amount, currency) => {
                const rates = { 'USD': 1, 'EUR': 1.1, 'INR': 0.012 };
                return (amount * (rates[currency] || 1)).toFixed(2);
            };
            
            const convertToEUR = (amount, currency) => {
                const rates = { 'USD': 0.91, 'EUR': 1, 'INR': 0.011 };
                return (amount * (rates[currency] || 1)).toFixed(2);
            };
            
            const convertToINR = (amount, currency) => {
                const rates = { 'USD': 83.5, 'EUR': 91.2, 'INR': 1 };
                return (amount * (rates[currency] || 1)).toFixed(2);
            };
            
            csvRows.push([
                // Basic Transaction Info
                qrData.id || qrData.qrId,
                qrData.qrId,
                qrData.qrId.substring(0, 8) + '...',
                qrData.sessionId || 'N/A',
                
                // Timestamps
                qrData.createdAt,
                createdAt.toLocaleString(),
                createdAt.toLocaleDateString(),
                createdAt.toLocaleTimeString(),
                qrData.expiresAt,
                expiresAt.toLocaleString(),
                qrData.processedAt || 'N/A',
                qrData.processedAt ? new Date(qrData.processedAt).toLocaleString() : 'N/A',
                qrData.deletionTime || 'N/A',
                qrData.deletionTime ? new Date(qrData.deletionTime).toLocaleString() : 'N/A',
                qrData.verificationTime || 'N/A',
                qrData.verificationTime ? new Date(qrData.verificationTime).toLocaleString() : 'N/A',
                qrData.approvalTime || 'N/A',
                qrData.approvalTime ? new Date(qrData.approvalTime).toLocaleString() : 'N/A',
                
                // Duration & Timing
                duration || 'N/A',
                formatDuration(duration),
                
                // Financial Information
                qrData.amount,
                qrData.currency,
                `${qrData.currency} ${qrData.amount.toFixed(2)}`,
                convertToUSD(qrData.amount, qrData.currency),
                convertToEUR(qrData.amount, qrData.currency),
                convertToINR(qrData.amount, qrData.currency),
                
                // Status Information
                qrData.status,
                getStatusReason(qrData.status),
                getStatusCategory(qrData.status),
                qrData.verificationStatus || 'NOT_VERIFIED',
                qrData.approvalStatus || 'PENDING',
                qrData.approvedBy || 'SYSTEM',
                
                // Merchant Information
                qrData.merchantId,
                qrData.merchantName || 'ZyncPay Merchant',
                
                // Payment Information
                qrData.paymentMethod || 'QR_CODE',
                qrData.paymentUrl || 'N/A',
                qrData.recipientAddress || 'N/A',
                
                // Risk & Security
                qrData.riskScore || 0,
                getRiskLevel(qrData.riskScore || 0),
                (qrData.fraudIndicators || []).join('; '),
                
                // Location Information
                qrData.location || 'Unknown',
                qrData.country || 'Unknown',
                qrData.region || 'Unknown',
                
                // Technical Information
                qrData.clientIP || 'N/A',
                qrData.userAgent || 'N/A',
                qrData.deviceType || 'Unknown',
                qrData.browser || 'Unknown',
                qrData.os || 'Unknown'
            ]);
        });

        // Create CSV content
        const csvContent = [
            headers.join(','),
            ...csvRows.map(row => row.map(field => `"${String(field).replace(/"/g, '""')}"`).join(','))
        ].join('\n');

        // Set response headers for CSV download
        const timestamp = new Date().toISOString().split('T')[0];
        const filename = `qr-transactions-detailed-${timestamp}.csv`;
        
        res.setHeader('Content-Type', 'text/csv');
        res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
        res.send(csvContent);

    } catch (error) {
        console.error('Error exporting QR transactions CSV:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to export QR transactions',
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
