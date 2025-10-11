const QRCode = require('qrcode');
const { v4: uuidv4 } = require('uuid');

/**
 * UPI Payment Module for SolPay
 * Handles UPI-style payment simulation with QR codes, payment links, and real-time status updates
 */
class UPIPaymentModule {
    constructor() {
        this.transactions = new Map(); // Store all transactions
        this.activePayments = new Map(); // Store active payment sessions
        this.merchants = new Map(); // Store merchant data
        this.paymentTimeout = 30000; // 30 seconds payment timeout
        this.cleanupInterval = 30000; // 30 seconds cleanup interval
        
        console.log('UPI Payment Module initialized');
        
        // Start cleanup interval
        setInterval(() => {
            this.cleanupExpiredPayments();
        }, this.cleanupInterval);
    }

    /**
     * Register a merchant
     * @param {Object} merchantData - Merchant information
     * @returns {Object} Registration result
     */
    registerMerchant(merchantData) {
        const merchantId = uuidv4();
        const merchant = {
            id: merchantId,
            name: merchantData.name,
            upiId: merchantData.upiId || `${merchantData.name.toLowerCase().replace(/\s+/g, '')}@zyncpay`,
            businessType: merchantData.businessType || 'General',
            createdAt: Date.now(),
            isActive: true
        };

        this.merchants.set(merchantId, merchant);

        return {
            success: true,
            data: {
                merchantId,
                upiId: merchant.upiId,
                message: 'Merchant registered successfully'
            }
        };
    }

    /**
     * Generate UPI payment QR code or link
     * @param {Object} paymentData - Payment information
     * @returns {Object} Payment session data
     */
    async generateUPIPayment(paymentData) {
        try {
            console.log('UPI Module: Generating payment for:', paymentData);
            const transactionId = uuidv4();
            const sessionId = uuidv4();
            const timestamp = Date.now();

            // Create UPI payment URL
            const upiUrl = this.createUPIUrl({
                merchantId: paymentData.merchantId,
                merchantName: paymentData.merchantName,
                amount: paymentData.amount,
                currency: paymentData.currency || 'INR',
                transactionId,
                sessionId
            });

            // Generate QR code
            const qrCodeDataURL = await QRCode.toDataURL(upiUrl, {
                width: 300,
                margin: 2,
                color: {
                    dark: '#000000',
                    light: '#FFFFFF'
                }
            });

            // Create payment session
            const paymentSession = {
                sessionId,
                transactionId,
                merchantId: paymentData.merchantId,
                merchantName: paymentData.merchantName,
                amount: parseFloat(paymentData.amount),
                currency: paymentData.currency || 'INR',
                status: 'PENDING',
                upiUrl,
                qrCodeDataURL,
                createdAt: timestamp,
                expiresAt: timestamp + this.paymentTimeout,
                paymentMethod: 'UPI',
                customerInfo: null,
                paymentDetails: null
            };

            // Store payment session
            this.activePayments.set(sessionId, paymentSession);
            this.transactions.set(transactionId, paymentSession);

            // Set expiration timer
            setTimeout(() => {
                this.expirePayment(sessionId);
            }, this.paymentTimeout);

            return {
                success: true,
                data: {
                    sessionId,
                    transactionId,
                    qrCodeDataURL,
                    upiUrl,
                    amount: paymentSession.amount,
                    currency: paymentSession.currency,
                    merchantName: paymentSession.merchantName,
                    status: 'PENDING',
                    expiresAt: paymentSession.expiresAt,
                    timeRemaining: this.paymentTimeout
                }
            };
        } catch (error) {
            console.error('Error generating UPI payment:', error);
            return {
                success: false,
                error: 'Failed to generate UPI payment',
                details: error.message
            };
        }
    }

    /**
     * Process UPI payment
     * @param {Object} paymentData - Payment processing data
     * @returns {Object} Payment result
     */
    async processUPIPayment(paymentData) {
        try {
            const { sessionId, customerInfo, paymentMethod } = paymentData;
            const paymentSession = this.activePayments.get(sessionId);

            if (!paymentSession) {
                return {
                    success: false,
                    error: 'Payment session not found or expired'
                };
            }

            // Check if payment is still valid
            if (Date.now() > paymentSession.expiresAt) {
                this.expirePayment(sessionId);
                return {
                    success: false,
                    error: 'Payment session has expired'
                };
            }

            // Simulate payment processing delay
            await new Promise(resolve => setTimeout(resolve, 1000 + Math.random() * 2000));

            // Generate payment reference
            const paymentRef = `UPI${Date.now()}${Math.random().toString(36).substr(2, 6).toUpperCase()}`;
            const utrNumber = `${Date.now()}${Math.floor(Math.random() * 10000).toString().padStart(4, '0')}`;

            // Update payment session
            paymentSession.status = 'COMPLETED';
            paymentSession.customerInfo = customerInfo;
            paymentSession.paymentDetails = {
                paymentRef,
                utrNumber,
                paymentMethod: paymentMethod || 'UPI',
                processedAt: Date.now(),
                bankReference: `BANK${Math.random().toString(36).substr(2, 8).toUpperCase()}`,
                gatewayResponse: 'SUCCESS'
            };

            // Update transaction record
            this.transactions.set(paymentSession.transactionId, paymentSession);

            // Remove from active payments
            this.activePayments.delete(sessionId);

            return {
                success: true,
                data: {
                    transactionId: paymentSession.transactionId,
                    paymentRef,
                    utrNumber,
                    amount: paymentSession.amount,
                    currency: paymentSession.currency,
                    status: 'COMPLETED',
                    processedAt: paymentSession.paymentDetails.processedAt,
                    customerInfo: paymentSession.customerInfo,
                    paymentDetails: paymentSession.paymentDetails
                }
            };
        } catch (error) {
            console.error('Error processing UPI payment:', error);
            return {
                success: false,
                error: 'Payment processing failed',
                details: error.message
            };
        }
    }

    /**
     * Get payment status
     * @param {string} sessionId - Payment session ID
     * @returns {Object} Payment status
     */
    getPaymentStatus(sessionId) {
        const paymentSession = this.activePayments.get(sessionId) || 
                              Array.from(this.transactions.values()).find(t => t.sessionId === sessionId);

        if (!paymentSession) {
            return {
                success: false,
                error: 'Payment session not found'
            };
        }

        const now = Date.now();
        const timeRemaining = Math.max(0, paymentSession.expiresAt - now);

        return {
            success: true,
            data: {
                sessionId: paymentSession.sessionId,
                transactionId: paymentSession.transactionId,
                status: paymentSession.status,
                amount: paymentSession.amount,
                currency: paymentSession.currency,
                merchantName: paymentSession.merchantName,
                timeRemaining,
                expiresAt: paymentSession.expiresAt,
                createdAt: paymentSession.createdAt,
                customerInfo: paymentSession.customerInfo,
                paymentDetails: paymentSession.paymentDetails
            }
        };
    }

    /**
     * Get merchant transactions
     * @param {string} merchantId - Merchant ID
     * @returns {Object} Merchant transactions
     */
    getMerchantTransactions(merchantId) {
        const merchantTransactions = Array.from(this.transactions.values())
            .filter(transaction => transaction.merchantId === merchantId)
            .sort((a, b) => b.createdAt - a.createdAt);

        const stats = {
            total: merchantTransactions.length,
            completed: merchantTransactions.filter(t => t.status === 'COMPLETED').length,
            pending: merchantTransactions.filter(t => t.status === 'PENDING').length,
            expired: merchantTransactions.filter(t => t.status === 'EXPIRED').length,
            totalAmount: merchantTransactions
                .filter(t => t.status === 'COMPLETED')
                .reduce((sum, t) => sum + t.amount, 0)
        };

        return {
            success: true,
            data: {
                merchantId,
                transactions: merchantTransactions,
                statistics: stats
            }
        };
    }

    /**
     * Create UPI payment URL
     * @param {Object} params - URL parameters
     * @returns {string} UPI payment URL
     */
    createUPIUrl(params) {
        const baseUrl = process.env.BASE_URL || 'http://localhost:3001';
        return `${baseUrl}/upi/pay?` + new URLSearchParams({
            sessionId: params.sessionId,
            merchantId: params.merchantId,
            merchantName: params.merchantName,
            amount: params.amount,
            currency: params.currency,
            transactionId: params.transactionId
        }).toString();
    }

    /**
     * Expire a payment session
     * @param {string} sessionId - Session ID
     */
    expirePayment(sessionId) {
        const paymentSession = this.activePayments.get(sessionId);
        if (paymentSession) {
            paymentSession.status = 'EXPIRED';
            this.activePayments.delete(sessionId);
            this.transactions.set(paymentSession.transactionId, paymentSession);
        }
    }

    /**
     * Clean up expired payments
     */
    cleanupExpiredPayments() {
        const now = Date.now();
        const expiredSessions = [];

        for (const [sessionId, paymentSession] of this.activePayments.entries()) {
            if (paymentSession.expiresAt <= now) {
                expiredSessions.push(sessionId);
            }
        }

        expiredSessions.forEach(sessionId => {
            this.expirePayment(sessionId);
        });

        return expiredSessions.length;
    }

    /**
     * Get module statistics
     * @returns {Object} Module statistics
     */
    getStatistics() {
        const allTransactions = Array.from(this.transactions.values());
        const activePayments = Array.from(this.activePayments.values());

        return {
            success: true,
            data: {
                totalTransactions: allTransactions.length,
                activePayments: activePayments.length,
                completedPayments: allTransactions.filter(t => t.status === 'COMPLETED').length,
                expiredPayments: allTransactions.filter(t => t.status === 'EXPIRED').length,
                totalMerchants: this.merchants.size,
                totalAmount: allTransactions
                    .filter(t => t.status === 'COMPLETED')
                    .reduce((sum, t) => sum + t.amount, 0),
                averagePaymentTime: this.calculateAveragePaymentTime(),
                successRate: this.calculateSuccessRate()
            }
        };
    }

    /**
     * Calculate average payment time
     * @returns {number} Average payment time in seconds
     */
    calculateAveragePaymentTime() {
        const completedPayments = Array.from(this.transactions.values())
            .filter(t => t.status === 'COMPLETED' && t.paymentDetails);

        if (completedPayments.length === 0) return 0;

        const totalTime = completedPayments.reduce((sum, payment) => {
            return sum + (payment.paymentDetails.processedAt - payment.createdAt);
        }, 0);

        return Math.round(totalTime / completedPayments.length / 1000);
    }

    /**
     * Calculate success rate
     * @returns {number} Success rate percentage
     */
    calculateSuccessRate() {
        const allTransactions = Array.from(this.transactions.values());
        if (allTransactions.length === 0) return 0;

        const completedCount = allTransactions.filter(t => t.status === 'COMPLETED').length;
        return Math.round((completedCount / allTransactions.length) * 100);
    }
}

module.exports = UPIPaymentModule;
