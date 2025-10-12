// In-memory storage (same as generate.js)
const activeQRCodes = new Map();

module.exports = async (req, res) => {
    // Set CORS headers
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

    if (req.method === 'OPTIONS') {
        res.status(200).end();
        return;
    }

    if (req.method !== 'GET') {
        return res.status(405).json({
            success: false,
            error: 'Method not allowed'
        });
    }

    try {
        const now = Date.now();
        let activeCount = 0;
        let expiredCount = 0;
        let totalGenerated = 0;
        const currencyStats = { INR: 0, USD: 0, EUR: 0 };

        // Calculate statistics
        for (const [qrId, qrData] of activeQRCodes) {
            totalGenerated++;
            
            if (qrData.status === 'ACTIVE' && qrData.expiresAt > now) {
                activeCount++;
            } else {
                expiredCount++;
            }

            // Count by currency
            if (currencyStats.hasOwnProperty(qrData.currency)) {
                currencyStats[qrData.currency]++;
            }
        }

        res.json({
            success: true,
            data: {
                activeQRCodes: activeCount,
                expiredQRCodes: expiredCount,
                totalGenerated,
                currencyBreakdown: currencyStats,
                timestamp: new Date().toISOString()
            }
        });

    } catch (error) {
        console.error('Error getting statistics:', error);
        res.status(500).json({
            success: false,
            error: 'Internal server error'
        });
    }
};

