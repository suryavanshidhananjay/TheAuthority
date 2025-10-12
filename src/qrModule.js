const QRCode = require('qrcode');
const { v4: uuidv4 } = require('uuid');

/**
 * Dynamic QR Code Manager for SolPay Payments
 * Handles generation, expiration, and status tracking of payment QR codes
 */
class DynamicQRManager {
    constructor() {
        this.activeQRCodes = new Map(); // Store active QR codes
        this.expirationTimers = new Map(); // Store expiration timers
        this.QR_LIFETIME = 30000; // 30 seconds in milliseconds
    }

    /**
     * Generate a new dynamic QR code for payment
     * @param {Object} paymentData - Payment information
     * @param {string} paymentData.merchantId - Merchant identifier
     * @param {number} paymentData.amount - Payment amount
     * @param {string} paymentData.currency - Currency (e.g., 'SOL', 'USDC')
     * @param {string} paymentData.recipientAddress - Solana wallet address
     * @param {string} paymentData.paymentLink - Existing payment link URL
     * @returns {Object} QR code data with status and metadata
     */
    async generateQRCode(paymentData) {
        try {
            const qrId = uuidv4();
            const timestamp = Date.now();
            
            // Create payment URL with QR-specific parameters
            const paymentUrl = this.createPaymentUrl(paymentData.paymentLink, {
                qrId,
                merchantId: paymentData.merchantId,
                amount: paymentData.amount,
                currency: paymentData.currency,
                timestamp
            });

            // Generate QR code as base64 data URL
            const qrCodeDataURL = await QRCode.toDataURL(paymentUrl, {
                width: 300,
                margin: 2,
                color: {
                    dark: '#000000',
                    light: '#FFFFFF'
                }
            });

            // Store QR code data
            const qrData = {
                id: qrId,
                merchantId: paymentData.merchantId,
                amount: paymentData.amount,
                currency: paymentData.currency,
                recipientAddress: paymentData.recipientAddress,
                paymentUrl,
                qrCodeDataURL,
                status: 'ACTIVE',
                createdAt: timestamp,
                expiresAt: timestamp + this.QR_LIFETIME
            };

            this.activeQRCodes.set(qrId, qrData);

            // Set expiration timer
            const expirationTimer = setTimeout(() => {
                this.expireQRCode(qrId);
            }, this.QR_LIFETIME);

            this.expirationTimers.set(qrId, expirationTimer);

            return {
                success: true,
                data: {
                    qrId,
                    qrCodeDataURL,
                    paymentUrl,
                    status: 'ACTIVE',
                    expiresAt: qrData.expiresAt,
                    timeRemaining: this.QR_LIFETIME
                }
            };
        } catch (error) {
            console.error('Error generating QR code:', error);
            return {
                success: false,
                error: 'Failed to generate QR code',
                details: error.message
            };
        }
    }

    /**
     * Check the status of a QR code
     * @param {string} qrId - QR code identifier
     * @returns {Object} QR code status and metadata
     */
    getQRStatus(qrId) {
        const qrData = this.activeQRCodes.get(qrId);
        
        if (!qrData) {
            return {
                success: false,
                error: 'QR code not found or expired',
                status: 'NOT_FOUND'
            };
        }

        const now = Date.now();
        const timeRemaining = Math.max(0, qrData.expiresAt - now);
        
        // Check if expired
        if (timeRemaining === 0) {
            this.expireQRCode(qrId);
            return {
                success: false,
                error: 'QR code has expired',
                status: 'EXPIRED'
            };
        }

        return {
            success: true,
            data: {
                qrId,
                status: qrData.status,
                merchantId: qrData.merchantId,
                amount: qrData.amount,
                currency: qrData.currency,
                recipientAddress: qrData.recipientAddress,
                paymentUrl: qrData.paymentUrl,
                timeRemaining,
                expiresAt: qrData.expiresAt,
                createdAt: qrData.createdAt
            }
        };
    }

    /**
     * Get all active QR codes for a merchant
     * @param {string} merchantId - Merchant identifier
     * @returns {Object} List of active QR codes
     */
    getMerchantQRCodes(merchantId) {
        const merchantQRCodes = [];
        
        for (const [qrId, qrData] of this.activeQRCodes.entries()) {
            if (qrData.merchantId === merchantId) {
                const now = Date.now();
                const timeRemaining = Math.max(0, qrData.expiresAt - now);
                
                if (timeRemaining > 0) {
                    merchantQRCodes.push({
                        qrId,
                        status: qrData.status,
                        amount: qrData.amount,
                        currency: qrData.currency,
                        timeRemaining,
                        expiresAt: qrData.expiresAt,
                        createdAt: qrData.createdAt
                    });
                } else {
                    // Auto-expire if time is up
                    this.expireQRCode(qrId);
                }
            }
        }

        return {
            success: true,
            data: {
                merchantId,
                activeQRCodes: merchantQRCodes,
                totalCount: merchantQRCodes.length
            }
        };
    }

    /**
     * Manually expire a QR code
     * @param {string} qrId - QR code identifier
     * @returns {Object} Expiration result
     */
    expireQRCode(qrId) {
        const qrData = this.activeQRCodes.get(qrId);
        
        if (!qrData) {
            return {
                success: false,
                error: 'QR code not found'
            };
        }

        // Update status to expired
        qrData.status = 'EXPIRED';
        
        // Clear from active codes
        this.activeQRCodes.delete(qrId);
        
        // Clear expiration timer
        const timer = this.expirationTimers.get(qrId);
        if (timer) {
            clearTimeout(timer);
            this.expirationTimers.delete(qrId);
        }

        return {
            success: true,
            data: {
                qrId,
                status: 'EXPIRED',
                expiredAt: Date.now()
            }
        };
    }

    /**
     * Get QR code data by ID (for verification)
     * @param {string} qrId - QR code identifier
     * @returns {Object|null} QR code data or null if not found
     */
    getQRCode(qrId) {
        return this.activeQRCodes.get(qrId) || null;
    }

    /**
     * Get all QR codes (for CSV export)
     * @returns {Array} Array of all QR code data
     */
    getAllQRCodes() {
        const allQRCodes = [];
        
        for (const [qrId, qrData] of this.activeQRCodes.entries()) {
            allQRCodes.push({
                qrId,
                ...qrData
            });
        }
        
        return allQRCodes;
    }

    /**
     * Create payment URL with QR-specific parameters
     * @param {string} basePaymentLink - Base payment link
     * @param {Object} params - Additional parameters
     * @returns {string} Complete payment URL
     */
    createPaymentUrl(basePaymentLink, params) {
        const url = new URL(basePaymentLink);
        
        // Add QR-specific parameters
        Object.keys(params).forEach(key => {
            url.searchParams.set(key, params[key]);
        });
        
        return url.toString();
    }

    /**
     * Get statistics about QR code usage
     * @returns {Object} Statistics data
     */
    getStatistics() {
        const now = Date.now();
        let activeCount = 0;
        let expiredCount = 0;
        let totalAmount = 0;
        const currencyStats = {
            INR: { active: 0, expired: 0, totalAmount: 0 },
            USD: { active: 0, expired: 0, totalAmount: 0 },
            EUR: { active: 0, expired: 0, totalAmount: 0 }
        };

        for (const qrData of this.activeQRCodes.values()) {
            const isActive = qrData.expiresAt > now;
            
            if (isActive) {
                activeCount++;
                currencyStats[qrData.currency].active++;
                totalAmount += qrData.amount;
                currencyStats[qrData.currency].totalAmount += qrData.amount;
            } else {
                expiredCount++;
                currencyStats[qrData.currency].expired++;
            }
        }

        return {
            success: true,
            data: {
                activeQRCodes: activeCount,
                expiredQRCodes: expiredCount,
                totalGenerated: activeCount + expiredCount,
                totalAmount: parseFloat(totalAmount.toFixed(2)),
                currencyStats,
                qrLifetime: this.QR_LIFETIME
            }
        };
    }

    /**
     * Clean up expired QR codes (maintenance function)
     */
    cleanupExpiredQRCodes() {
        const now = Date.now();
        const expiredIds = [];

        for (const [qrId, qrData] of this.activeQRCodes.entries()) {
            if (qrData.expiresAt <= now) {
                expiredIds.push(qrId);
            }
        }

        expiredIds.forEach(qrId => {
            this.expireQRCode(qrId);
        });

        return expiredIds.length;
    }
}

module.exports = DynamicQRManager;
