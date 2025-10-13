# ZyncPay Dynamic QR Code System

A self-contained module for generating dynamic QR codes for ZyncPay decentralized payments with automatic expiration and real-time status tracking.

## Features

- ✅ **Dynamic QR Generation**: Generate QR codes linked to existing payment links
- ⏱️ **15-Second Expiration**: QR codes automatically expire after 15 seconds
- 🔄 **Real-time Status**: Live status tracking (ACTIVE/EXPIRED)
- 🏪 **Merchant Dashboard**: Get all active QR codes for a merchant
- 🧹 **Auto Cleanup**: Automatic cleanup of expired QR codes
- 📊 **Statistics**: Usage statistics and monitoring
- 🚀 **RESTful API**: Complete REST API with JSON responses

## Installation

```bash
npm install express qrcode uuid cors
```

## Quick Start

### 1. Basic Usage

```javascript
const DynamicQRManager = require('./src/qrModule');

const qrManager = new DynamicQRManager();

// Generate a QR code
const result = await qrManager.generateQRCode({
    merchantId: 'merchant123',
    amount: 10.5,
    currency: 'SOL',
    recipientAddress: '9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM',
    paymentLink: 'https://ZyncPay.app/pay/abc123'
});

console.log(result);
```

### 2. Start the Server

```bash
npm start
```

The server will run on `http://localhost:3001`

## API Endpoints

### Generate QR Code
```http
POST /api/qr/generate
Content-Type: application/json

{
    "merchantId": "merchant123",
    "amount": 10.5,
    "currency": "SOL",
    "recipientAddress": "9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM",
    "paymentLink": "https://ZyncPay.app/pay/abc123"
}
```

**Response:**
```json
{
    "success": true,
    "data": {
        "qrId": "uuid-here",
        "qrCodeDataURL": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAA...",
        "paymentUrl": "https://ZyncPay.app/pay/abc123?qrId=uuid&merchantId=merchant123&amount=10.5&currency=SOL&timestamp=1234567890",
        "status": "ACTIVE",
        "expiresAt": 1234567890000,
        "timeRemaining": 15000
    }
}
```

### Check QR Status
```http
GET /api/qr/status/{qrId}
```

**Response:**
```json
{
    "success": true,
    "data": {
        "qrId": "uuid-here",
        "status": "ACTIVE",
        "merchantId": "merchant123",
        "amount": 10.5,
        "currency": "SOL",
        "recipientAddress": "9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM",
        "paymentUrl": "https://ZyncPay.app/pay/abc123?qrId=uuid&...",
        "timeRemaining": 12000,
        "expiresAt": 1234567890000,
        "createdAt": 1234567875000
    }
}
```

### Get Merchant QR Codes
```http
GET /api/qr/merchant/{merchantId}
```

**Response:**
```json
{
    "success": true,
    "data": {
        "merchantId": "merchant123",
        "activeQRCodes": [
            {
                "qrId": "uuid-1",
                "status": "ACTIVE",
                "amount": 10.5,
                "currency": "SOL",
                "timeRemaining": 12000,
                "expiresAt": 1234567890000,
                "createdAt": 1234567875000
            }
        ],
        "totalCount": 1
    }
}
```

### Expire QR Code
```http
DELETE /api/qr/expire/{qrId}
```

### Get Statistics
```http
GET /api/qr/statistics
```

**Response:**
```json
{
    "success": true,
    "data": {
        "activeQRCodes": 5,
        "expiredQRCodes": 0,
        "totalGenerated": 5,
        "qrLifetime": 15000
    }
}
```

## Integration with Existing ZyncPay System

### 1. Add to Your Express App

```javascript
const express = require('express');
const qrRoutes = require('./src/routes/qrRoutes');

const app = express();

// Add QR routes to your existing app
app.use('/api/qr', qrRoutes);

// Your existing routes...
app.use('/api/payments', paymentRoutes);
```

### 2. Frontend Integration

```javascript
// Generate QR code
async function generateQRCode(paymentData) {
    const response = await fetch('/api/qr/generate', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(paymentData)
    });
    
    const result = await response.json();
    
    if (result.success) {
        // Display QR code
        document.getElementById('qr-code').src = result.data.qrCodeDataURL;
        
        // Start status polling
        pollQRStatus(result.data.qrId);
    }
}

// Poll QR status every second
function pollQRStatus(qrId) {
    const interval = setInterval(async () => {
        const response = await fetch(`/api/qr/status/${qrId}`);
        const result = await response.json();
        
        if (result.success) {
            // Update status display
            document.getElementById('qr-status').textContent = result.data.status;
            document.getElementById('time-remaining').textContent = 
                Math.ceil(result.data.timeRemaining / 1000) + 's';
        } else {
            // QR expired
            clearInterval(interval);
            document.getElementById('qr-status').textContent = 'EXPIRED';
            document.getElementById('qr-code').style.opacity = '0.5';
        }
    }, 1000);
}
```

### 3. React Component Example

```jsx
import React, { useState, useEffect } from 'react';

const DynamicQRCode = ({ merchantId, amount, currency, recipientAddress, paymentLink }) => {
    const [qrData, setQrData] = useState(null);
    const [status, setStatus] = useState('IDLE');
    const [timeRemaining, setTimeRemaining] = useState(0);

    const generateQR = async () => {
        try {
            const response = await fetch('/api/qr/generate', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    merchantId,
                    amount,
                    currency,
                    recipientAddress,
                    paymentLink
                })
            });
            
            const result = await response.json();
            if (result.success) {
                setQrData(result.data);
                setStatus('ACTIVE');
                setTimeRemaining(15);
            }
        } catch (error) {
            console.error('Error generating QR:', error);
        }
    };

    useEffect(() => {
        if (qrData) {
            const interval = setInterval(async () => {
                const response = await fetch(`/api/qr/status/${qrData.qrId}`);
                const result = await response.json();
                
                if (result.success) {
                    setTimeRemaining(Math.ceil(result.data.timeRemaining / 1000));
                } else {
                    setStatus('EXPIRED');
                    clearInterval(interval);
                }
            }, 1000);

            return () => clearInterval(interval);
        }
    }, [qrData]);

    return (
        <div className="qr-container">
            {!qrData ? (
                <button onClick={generateQR} className="generate-btn">
                    Generate QR Code
                </button>
            ) : (
                <div className="qr-display">
                    <img src={qrData.qrCodeDataURL} alt="Payment QR Code" />
                    <div className="qr-status">
                        Status: <span className={status.toLowerCase()}>{status}</span>
                    </div>
                    {status === 'ACTIVE' && (
                        <div className="time-remaining">
                            Expires in: {timeRemaining}s
                        </div>
                    )}
                    <button onClick={generateQR} className="regenerate-btn">
                        Generate New QR
                    </button>
                </div>
            )}
        </div>
    );
};

export default DynamicQRCode;
```

## Configuration

### Environment Variables

```bash
PORT=3001                    # Server port
QR_LIFETIME=15000          # QR code lifetime in milliseconds
CLEANUP_INTERVAL=30000     # Cleanup interval in milliseconds
```

### Customization

```javascript
// Custom QR code options
const qrManager = new DynamicQRManager();
qrManager.QR_LIFETIME = 30000; // 30 seconds instead of 15

// Custom QR code generation
const qrOptions = {
    width: 400,
    margin: 3,
    color: {
        dark: '#1a1a1a',
        light: '#ffffff'
    }
};
```

## Error Handling

The system provides comprehensive error handling:

```json
{
    "success": false,
    "error": "Error message",
    "details": "Detailed error information"
}
```

Common error scenarios:
- Invalid merchant ID
- Invalid amount (must be positive number)
- Invalid currency
- Invalid Solana address format
- QR code not found or expired
- Server errors

## Security Considerations

1. **Input Validation**: All inputs are validated before processing
2. **Rate Limiting**: Consider adding rate limiting to prevent abuse
3. **Authentication**: Add authentication middleware for production use
4. **HTTPS**: Always use HTTPS in production
5. **CORS**: Configure CORS properly for your domain

## Monitoring and Maintenance

### Automatic Cleanup
The system automatically cleans up expired QR codes every 30 seconds.

### Manual Cleanup
```http
POST /api/qr/cleanup
```

### Health Check
```http
GET /health
```

## Testing

```bash
# Run tests
npm test

# Test QR generation
curl -X POST http://localhost:3001/api/qr/generate \
  -H "Content-Type: application/json" \
  -d '{
    "merchantId": "test123",
    "amount": 1.5,
    "currency": "SOL",
    "recipientAddress": "9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM",
    "paymentLink": "https://ZyncPay.app/pay/test123"
  }'
```

## License

MIT License - see LICENSE file for details.

## Support

For issues and questions, please create an issue in the repository or contact the Authority team.
