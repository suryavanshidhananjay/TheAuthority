const DynamicQRManager = require('../qrModule');

/**
 * Middleware for automatic QR code cleanup
 * Runs cleanup every 30 seconds to remove expired QR codes
 */
class QRCleanupMiddleware {
    constructor(qrManager) {
        this.qrManager = qrManager;
        this.cleanupInterval = null;
        this.cleanupIntervalMs = 30000; // 30 seconds
    }

    /**
     * Start the automatic cleanup process
     */
    startCleanup() {
        if (this.cleanupInterval) {
            console.log('QR cleanup already running');
            return;
        }

        console.log(`Starting automatic QR cleanup every ${this.cleanupIntervalMs / 1000} seconds`);
        
        this.cleanupInterval = setInterval(() => {
            try {
                const expiredCount = this.qrManager.cleanupExpiredQRCodes();
                if (expiredCount > 0) {
                    console.log(`🧹 Cleaned up ${expiredCount} expired QR codes`);
                }
            } catch (error) {
                console.error('Error during automatic QR cleanup:', error);
            }
        }, this.cleanupIntervalMs);
    }

    /**
     * Stop the automatic cleanup process
     */
    stopCleanup() {
        if (this.cleanupInterval) {
            clearInterval(this.cleanupInterval);
            this.cleanupInterval = null;
            console.log('QR cleanup stopped');
        }
    }

    /**
     * Express middleware to add cleanup functionality to requests
     */
    middleware() {
        return (req, res, next) => {
            // Add cleanup method to request object
            req.cleanupExpiredQRCodes = () => {
                return this.qrManager.cleanupExpiredQRCodes();
            };
            next();
        };
    }

    /**
     * Get cleanup statistics
     */
    getCleanupStats() {
        return {
            isRunning: !!this.cleanupInterval,
            intervalMs: this.cleanupIntervalMs,
            nextCleanup: this.cleanupInterval ? 
                new Date(Date.now() + this.cleanupIntervalMs).toISOString() : 
                null
        };
    }
}

module.exports = QRCleanupMiddleware;
