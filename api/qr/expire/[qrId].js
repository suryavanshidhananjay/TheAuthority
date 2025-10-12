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

    if (req.method !== 'DELETE') {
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

        // Mark as expired
        qrData.status = 'EXPIRED';
        activeQRCodes.set(qrId, qrData);

        res.json({
            success: true,
            message: 'QR code expired successfully',
            data: {
                qrId,
                status: 'EXPIRED'
            }
        });

    } catch (error) {
        console.error('Error expiring QR code:', error);
        res.status(500).json({
            success: false,
            error: 'Internal server error'
        });
    }
};

