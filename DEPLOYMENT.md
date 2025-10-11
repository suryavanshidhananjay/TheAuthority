# Vercel Deployment Guide for ZyncPay

## Quick Fix for Network Error

The "network error" occurs because your frontend is trying to connect to `localhost:3001` which doesn't exist on Vercel.

## Solution Steps:

### 1. Update Frontend URLs ✅
- Changed `http://localhost:3001/api/qr` to `/api/qr`
- Changed `http://localhost:3001/api/upi` to `/api/upi`

### 2. Vercel Configuration ✅
- Created `vercel.json` for proper routing
- Added CORS configuration for production

### 3. Deploy to Vercel

#### Option A: Deploy via Vercel CLI
```bash
# Install Vercel CLI
npm i -g vercel

# Login to Vercel
vercel login

# Deploy
vercel

# Follow the prompts:
# - Link to existing project? No
# - Project name: zyncpay-qr
# - Directory: ./
# - Override settings? No
```

#### Option B: Deploy via GitHub
1. Push your code to GitHub
2. Connect GitHub repo to Vercel
3. Vercel will auto-deploy

### 4. Update CORS Origin
After deployment, update the CORS origin in `src/server.js`:
```javascript
origin: process.env.NODE_ENV === 'production' ? ['https://your-actual-vercel-url.vercel.app'] : true,
```

## File Structure for Vercel:
```
├── vercel.json          # Vercel configuration
├── .vercelignore        # Files to ignore
├── package.json         # Dependencies
├── src/
│   ├── server.js        # Main server file
│   ├── qrModule.js      # QR logic
│   ├── upiModule.js     # UPI logic
│   └── routes/          # API routes
└── public/              # Frontend files
    ├── index.html
    ├── script.js        # Updated with relative URLs
    └── styles.css
```

## Environment Variables (Optional):
In Vercel dashboard, add:
- `NODE_ENV=production`

## Testing:
1. Deploy to Vercel
2. Visit your Vercel URL
3. Test QR generation
4. Check browser console for errors

## Common Issues:
- **CORS errors**: Update origin URL in server.js
- **404 errors**: Check vercel.json routing
- **Module errors**: Ensure all dependencies are in package.json
