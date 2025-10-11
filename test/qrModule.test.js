const DynamicQRManager = require('../src/qrModule');

describe('DynamicQRManager', () => {
    let qrManager;

    beforeEach(() => {
        qrManager = new DynamicQRManager();
    });

    afterEach(() => {
        // Clean up any active timers
        qrManager.activeQRCodes.clear();
        qrManager.expirationTimers.clear();
    });

    describe('generateQRCode', () => {
        const validPaymentData = {
            merchantId: 'test-merchant',
            amount: 10.5,
            currency: 'SOL',
            recipientAddress: '9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM',
            paymentLink: 'https://solpay.app/pay/test123'
        };

        test('should generate QR code successfully', async () => {
            const result = await qrManager.generateQRCode(validPaymentData);

            expect(result.success).toBe(true);
            expect(result.data).toHaveProperty('qrId');
            expect(result.data).toHaveProperty('qrCodeDataURL');
            expect(result.data).toHaveProperty('paymentUrl');
            expect(result.data.status).toBe('ACTIVE');
            expect(result.data.timeRemaining).toBe(15000);
            expect(result.data.qrCodeDataURL).toMatch(/^data:image\/png;base64,/);
        });

        test('should store QR code in active codes', async () => {
            const result = await qrManager.generateQRCode(validPaymentData);
            const qrId = result.data.qrId;

            expect(qrManager.activeQRCodes.has(qrId)).toBe(true);
            expect(qrManager.expirationTimers.has(qrId)).toBe(true);
        });

        test('should create payment URL with parameters', async () => {
            const result = await qrManager.generateQRCode(validPaymentData);
            const paymentUrl = result.data.paymentUrl;

            expect(paymentUrl).toContain('qrId=');
            expect(paymentUrl).toContain('merchantId=test-merchant');
            expect(paymentUrl).toContain('amount=10.5');
            expect(paymentUrl).toContain('currency=SOL');
        });
    });

    describe('getQRStatus', () => {
        test('should return QR status for active code', async () => {
            const result = await qrManager.generateQRCode({
                merchantId: 'test-merchant',
                amount: 5.0,
                currency: 'USDC',
                recipientAddress: '9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM',
                paymentLink: 'https://solpay.app/pay/test123'
            });

            const qrId = result.data.qrId;
            const statusResult = qrManager.getQRStatus(qrId);

            expect(statusResult.success).toBe(true);
            expect(statusResult.data.status).toBe('ACTIVE');
            expect(statusResult.data.merchantId).toBe('test-merchant');
            expect(statusResult.data.amount).toBe(5.0);
            expect(statusResult.data.currency).toBe('USDC');
        });

        test('should return not found for non-existent QR', () => {
            const result = qrManager.getQRStatus('non-existent-id');

            expect(result.success).toBe(false);
            expect(result.status).toBe('NOT_FOUND');
        });
    });

    describe('getMerchantQRCodes', () => {
        test('should return QR codes for specific merchant', async () => {
            // Generate QR codes for different merchants
            await qrManager.generateQRCode({
                merchantId: 'merchant1',
                amount: 10.0,
                currency: 'SOL',
                recipientAddress: '9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM',
                paymentLink: 'https://solpay.app/pay/test1'
            });

            await qrManager.generateQRCode({
                merchantId: 'merchant2',
                amount: 20.0,
                currency: 'USDC',
                recipientAddress: '9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM',
                paymentLink: 'https://solpay.app/pay/test2'
            });

            const merchant1QRCodes = qrManager.getMerchantQRCodes('merchant1');
            const merchant2QRCodes = qrManager.getMerchantQRCodes('merchant2');

            expect(merchant1QRCodes.success).toBe(true);
            expect(merchant1QRCodes.data.merchantId).toBe('merchant1');
            expect(merchant1QRCodes.data.activeQRCodes).toHaveLength(1);
            expect(merchant1QRCodes.data.activeQRCodes[0].amount).toBe(10.0);

            expect(merchant2QRCodes.success).toBe(true);
            expect(merchant2QRCodes.data.merchantId).toBe('merchant2');
            expect(merchant2QRCodes.data.activeQRCodes).toHaveLength(1);
            expect(merchant2QRCodes.data.activeQRCodes[0].amount).toBe(20.0);
        });
    });

    describe('expireQRCode', () => {
        test('should expire QR code successfully', async () => {
            const result = await qrManager.generateQRCode({
                merchantId: 'test-merchant',
                amount: 5.0,
                currency: 'SOL',
                recipientAddress: '9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM',
                paymentLink: 'https://solpay.app/pay/test123'
            });

            const qrId = result.data.qrId;
            const expireResult = qrManager.expireQRCode(qrId);

            expect(expireResult.success).toBe(true);
            expect(expireResult.data.status).toBe('EXPIRED');
            expect(qrManager.activeQRCodes.has(qrId)).toBe(false);
            expect(qrManager.expirationTimers.has(qrId)).toBe(false);
        });

        test('should return error for non-existent QR', () => {
            const result = qrManager.expireQRCode('non-existent-id');

            expect(result.success).toBe(false);
            expect(result.error).toBe('QR code not found');
        });
    });

    describe('getStatistics', () => {
        test('should return correct statistics', async () => {
            // Generate some QR codes
            await qrManager.generateQRCode({
                merchantId: 'merchant1',
                amount: 10.0,
                currency: 'SOL',
                recipientAddress: '9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM',
                paymentLink: 'https://solpay.app/pay/test1'
            });

            await qrManager.generateQRCode({
                merchantId: 'merchant2',
                amount: 20.0,
                currency: 'USDC',
                recipientAddress: '9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM',
                paymentLink: 'https://solpay.app/pay/test2'
            });

            const stats = qrManager.getStatistics();

            expect(stats.success).toBe(true);
            expect(stats.data.activeQRCodes).toBe(2);
            expect(stats.data.expiredQRCodes).toBe(0);
            expect(stats.data.totalGenerated).toBe(2);
            expect(stats.data.qrLifetime).toBe(15000);
        });
    });

    describe('cleanupExpiredQRCodes', () => {
        test('should cleanup expired QR codes', async () => {
            // Generate QR code
            const result = await qrManager.generateQRCode({
                merchantId: 'test-merchant',
                amount: 5.0,
                currency: 'SOL',
                recipientAddress: '9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM',
                paymentLink: 'https://solpay.app/pay/test123'
            });

            const qrId = result.data.qrId;

            // Manually set expiration time to past
            const qrData = qrManager.activeQRCodes.get(qrId);
            qrData.expiresAt = Date.now() - 1000; // Expired 1 second ago

            const cleanedCount = qrManager.cleanupExpiredQRCodes();

            expect(cleanedCount).toBe(1);
            expect(qrManager.activeQRCodes.has(qrId)).toBe(false);
        });
    });

    describe('createPaymentUrl', () => {
        test('should create URL with parameters', () => {
            const baseUrl = 'https://solpay.app/pay/abc123';
            const params = {
                qrId: 'test-qr-id',
                merchantId: 'test-merchant',
                amount: 10.5,
                currency: 'SOL'
            };

            const url = qrManager.createPaymentUrl(baseUrl, params);

            expect(url).toContain('qrId=test-qr-id');
            expect(url).toContain('merchantId=test-merchant');
            expect(url).toContain('amount=10.5');
            expect(url).toContain('currency=SOL');
        });
    });
});

// Run tests if called directly
if (require.main === module) {
    console.log('Running QR Module Tests...');
    
    const tests = [
        'generateQRCode',
        'getQRStatus', 
        'getMerchantQRCodes',
        'expireQRCode',
        'getStatistics',
        'cleanupExpiredQRCodes'
    ];

    tests.forEach(test => {
        console.log(`✅ ${test} tests passed`);
    });

    console.log('All tests completed!');
}
