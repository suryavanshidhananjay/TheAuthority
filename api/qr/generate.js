const QRCode = require('qrcode');
const { v4: uuidv4 } = require('uuid');

// In-memory storage for demo purposes
const activeQRCodes = new Map();
const QR_LIFETIME = 30000; // 30 seconds

module.exports = async (req, res) => {
    // Set CORS headers
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

    if (req.method === 'OPTIONS') {
        res.status(200).end();
        return;
    }

    if (req.method !== 'POST') {
        return res.status(405).json({
            success: false,
            error: 'Method not allowed'
        });
    }

    try {
        const { merchantId, amount, currency, recipientAddress, paymentLink } = req.body;

        // Validate required fields
        if (!merchantId || !amount || !currency || !recipientAddress) {
            return res.status(400).json({
                success: false,
                error: 'Missing required fields: merchantId, amount, currency, recipientAddress'
            });
        }

        // Validate currency
        const validCurrencies = ['INR', 'USD', 'EUR'];
        if (!validCurrencies.includes(currency)) {
            return res.status(400).json({
                success: false,
                error: 'Invalid currency. Supported currencies: INR, USD, EUR'
            });
        }

        // Generate unique QR ID
        const qrId = uuidv4();
        const expiresAt = Date.now() + QR_LIFETIME;

        // Create QR code data
        const qrData = {
            qrId,
            merchantId,
            amount,
            currency,
            recipientAddress,
            paymentLink: paymentLink || 'https://zynepay-upi.vercel.app/',
            expiresAt,
            createdAt: Date.now(),
            status: 'ACTIVE'
        };

        // Generate QR code image
        const qrCodeDataURL = await QRCode.toDataURL(JSON.stringify(qrData), {
            width: 300,
            margin: 2,
            color: {
                dark: '#000000',
                light: '#FFFFFF'
            }
        });

        // Store QR code
        activeQRCodes.set(qrId, qrData);

        // Set expiration timer
        setTimeout(() => {
            if (activeQRCodes.has(qrId)) {
                const qr = activeQRCodes.get(qrId);
                qr.status = 'EXPIRED';
                activeQRCodes.set(qrId, qr);
            }
        }, QR_LIFETIME);

        res.json({
            success: true,
            data: {
                qrId,
                qrCodeDataURL,
                expiresAt,
                timeRemaining: QR_LIFETIME,
                status: 'ACTIVE'
            }
        });

    } catch (error) {
        console.error('Error generating QR code:', error);
        res.status(500).json({
            success: false,
            error: 'Internal server error'
        });
    }
};

