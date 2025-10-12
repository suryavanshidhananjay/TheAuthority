module.exports = (req, res) => {
    res.json({
        success: true,
        message: 'ZyncPay Dynamic QR Service is running',
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
        environment: process.env.NODE_ENV || 'development'
    });
};

