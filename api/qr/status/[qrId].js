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
        const { qrId } = req.query;

        if (!qrId) {
            return res.status(400).json({
                success: false,
                error: 'QR ID is required'
            });
        }

        const qrData = activeQRCodes.get(qrId);

        if (!qrData) {
            return res.status(404).json({
                success: false,
                error: 'QR code not found'
            });
        }

        const timeRemaining = Math.max(0, qrData.expiresAt - Date.now());
        const status = timeRemaining > 0 ? 'ACTIVE' : 'EXPIRED';

        res.json({
            success: true,
            data: {
                qrId: qrData.qrId,
                status,
                timeRemaining,
                expiresAt: qrData.expiresAt,
                amount: qrData.amount,
                currency: qrData.currency,
                recipientAddress: qrData.recipientAddress
            }
        });

    } catch (error) {
        console.error('Error checking QR status:', error);
        res.status(500).json({
            success: false,
            error: 'Internal server error'
        });
    }
};

