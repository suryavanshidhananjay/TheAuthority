const express = require('express');
const router = express.Router();
const UPIPaymentModule = require('../upiModule');

// Initialize UPI payment module
const upiModule = new UPIPaymentModule();

/**
 * Register a new merchant
 * POST /api/upi/merchant/register
 */
router.post('/merchant/register', (req, res) => {
    try {
        const { name, upiId, businessType } = req.body;

        if (!name) {
            return res.status(400).json({
                success: false,
                error: 'Merchant name is required'
            });
        }

        const result = upiModule.registerMerchant({
            name,
            upiId,
            businessType
        });

        res.json(result);
    } catch (error) {
        console.error('Error registering merchant:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to register merchant',
            details: error.message
        });
    }
});

/**
 * Generate UPI payment QR code or link
 * POST /api/upi/generate
 */
router.post('/generate', async (req, res) => {
    try {
        console.log('UPI Route: Generate payment request received:', req.body);
        const { merchantId, merchantName, amount, currency } = req.body;

        // Validate required fields
        if (!merchantId || !merchantName || !amount) {
            return res.status(400).json({
                success: false,
                error: 'Missing required fields: merchantId, merchantName, amount'
            });
        }

        // Validate amount
        const numAmount = parseFloat(amount);
        if (isNaN(numAmount) || numAmount <= 0) {
            return res.status(400).json({
                success: false,
                error: 'Invalid amount. Must be a positive number'
            });
        }

        // Validate currency
        const validCurrencies = ['INR', 'USD', 'EUR'];
        if (currency && !validCurrencies.includes(currency)) {
            return res.status(400).json({
                success: false,
                error: 'Invalid currency. Supported currencies: INR, USD, EUR'
            });
        }

        const result = await upiModule.generateUPIPayment({
            merchantId,
            merchantName,
            amount: numAmount,
            currency: currency || 'INR'
        });

        if (result.success) {
            res.json(result);
        } else {
            res.status(400).json(result);
        }
    } catch (error) {
        console.error('Error generating UPI payment:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to generate UPI payment',
            details: error.message
        });
    }
});

/**
 * Process UPI payment
 * POST /api/upi/pay
 */
router.post('/pay', async (req, res) => {
    try {
        const { sessionId, customerInfo, paymentMethod } = req.body;

        if (!sessionId) {
            return res.status(400).json({
                success: false,
                error: 'Session ID is required'
            });
        }

        const result = await upiModule.processUPIPayment({
            sessionId,
            customerInfo: customerInfo || {
                name: 'Customer',
                phone: '+91-XXXXX-XXXXX',
                email: 'customer@example.com'
            },
            paymentMethod: paymentMethod || 'UPI'
        });

        if (result.success) {
            res.json(result);
        } else {
            res.status(400).json(result);
        }
    } catch (error) {
        console.error('Error processing UPI payment:', error);
        res.status(500).json({
            success: false,
            error: 'Payment processing failed',
            details: error.message
        });
    }
});

/**
 * Get payment status
 * GET /api/upi/status/:sessionId
 */
router.get('/status/:sessionId', (req, res) => {
    try {
        const { sessionId } = req.params;

        if (!sessionId) {
            return res.status(400).json({
                success: false,
                error: 'Session ID is required'
            });
        }

        const result = upiModule.getPaymentStatus(sessionId);

        if (result.success) {
            res.json(result);
        } else {
            res.status(404).json(result);
        }
    } catch (error) {
        console.error('Error getting payment status:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to get payment status',
            details: error.message
        });
    }
});

/**
 * Get merchant transactions
 * GET /api/upi/merchant/:merchantId/transactions
 */
router.get('/merchant/:merchantId/transactions', (req, res) => {
    try {
        const { merchantId } = req.params;

        if (!merchantId) {
            return res.status(400).json({
                success: false,
                error: 'Merchant ID is required'
            });
        }

        const result = upiModule.getMerchantTransactions(merchantId);

        res.json(result);
    } catch (error) {
        console.error('Error getting merchant transactions:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to get merchant transactions',
            details: error.message
        });
    }
});

/**
 * Get UPI module statistics
 * GET /api/upi/statistics
 */
router.get('/statistics', (req, res) => {
    try {
        const result = upiModule.getStatistics();
        res.json(result);
    } catch (error) {
        console.error('Error getting UPI statistics:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to get statistics',
            details: error.message
        });
    }
});

/**
 * Clean up expired payments
 * POST /api/upi/cleanup
 */
router.post('/cleanup', (req, res) => {
    try {
        const cleanedCount = upiModule.cleanupExpiredPayments();
        
        res.json({
            success: true,
            data: {
                cleanedPayments: cleanedCount,
                message: `Cleaned up ${cleanedCount} expired payments`
            }
        });
    } catch (error) {
        console.error('Error cleaning up payments:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to clean up payments',
            details: error.message
        });
    }
});

/**
 * Get payment session details for customer page
 * GET /api/upi/session/:sessionId
 */
router.get('/session/:sessionId', (req, res) => {
    try {
        const { sessionId } = req.params;

        if (!sessionId) {
            return res.status(400).json({
                success: false,
                error: 'Session ID is required'
            });
        }

        const result = upiModule.getPaymentStatus(sessionId);

        if (result.success) {
            // Return only necessary data for customer page
            res.json({
                success: true,
                data: {
                    sessionId: result.data.sessionId,
                    merchantName: result.data.merchantName,
                    amount: result.data.amount,
                    currency: result.data.currency,
                    status: result.data.status,
                    timeRemaining: result.data.timeRemaining,
                    expiresAt: result.data.expiresAt
                }
            });
        } else {
            res.status(404).json(result);
        }
    } catch (error) {
        console.error('Error getting session details:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to get session details',
            details: error.message
        });
    }
});

module.exports = router;
