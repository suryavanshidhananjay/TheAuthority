class SolPayQRApp {
    constructor() {
        this.apiBase = 'http://localhost:3001/api/qr';
        this.currentQRId = null;
        this.statusInterval = null;
        this.merchantId = 'zyncpay-merchant-123';
        this.recipientAddress = '9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM';
        this.dashboardInitialized = false;
        this.selectedCurrency = 'EUR'; // Default currency
        this.lastStats = {
            activeQRCodes: 0,
            totalGenerated: 0,
            expiredQRCodes: 0,
            totalAmount: 0
        };
        this.transactionHistory = []; // Store transaction history
        this.initializeApp();
    }

    initializeApp() {
        console.log('Initializing ZyncPay app...');
        console.log('Current page:', window.location.pathname);
        this.checkAuthentication();
        this.setupEventListeners();
        this.loadDashboard();
        this.startPeriodicUpdates();
        this.initializeCurrencySelector();
        console.log('ZyncPay app initialized successfully');
    }

    checkAuthentication() {
        // Check if user is authenticated
        const userData = localStorage.getItem('userData');
        console.log('Checking authentication, userData:', userData);
        console.log('Current URL:', window.location.href);
        
        // Don't redirect if we're already on the login page
        if (window.location.pathname === '/login') {
            console.log('Already on login page, skipping redirect');
            return;
        }
        
        // Temporary bypass for testing - remove this in production
        if (!userData) {
            console.log('No user data found, creating temporary user for testing');
            // Create a temporary user for testing
            this.currentUser = {
                name: 'Test Merchant',
                email: 'test@zyncpay.com',
                uid: 'test-uid-123'
            };
            return;
        }
        
        try {
            const user = JSON.parse(userData);
            console.log('Authenticated user:', user);
            this.currentUser = user;
        } catch (error) {
            console.error('Error parsing user data:', error);
            localStorage.removeItem('userData');
            // Create temporary user instead of redirecting
            this.currentUser = {
                name: 'Test Merchant',
                email: 'test@zyncpay.com',
                uid: 'test-uid-123'
            };
        }
    }

    initializeCurrencySelector() {
        // Set initial currency and update payment link
        this.updatePaymentLink();
        console.log('Currency selector initialized with:', this.selectedCurrency);
    }

    setupEventListeners() {
        // Navigation
        document.querySelectorAll('.nav-link').forEach(link => {
            link.addEventListener('click', (e) => {
                e.preventDefault();
                const tab = e.target.closest('.nav-link').dataset.tab;
                this.showTab(tab);
            });
        });

        // Footer links
        document.querySelectorAll('.footer-links a').forEach(link => {
            link.addEventListener('click', (e) => {
                const href = link.getAttribute('href');
                if (href && href.startsWith('#')) {
                    e.preventDefault();
                    const tab = href.substring(1);
                    this.showTab(tab);
                }
            });
        });

        // Currency selector
        document.querySelectorAll('.currency-option').forEach(option => {
            option.addEventListener('click', (e) => {
                this.selectCurrency(option.dataset.currency);
            });
        });

        // Form submission
        document.getElementById('qr-generate-form').addEventListener('submit', (e) => {
            e.preventDefault();
            this.generateQRCode();
        });

        // Statistics buttons
        document.getElementById('refresh-stats-btn')?.addEventListener('click', () => {
            this.loadStatistics();
        });

        document.getElementById('export-csv-btn')?.addEventListener('click', () => {
            this.exportAllDataCSV();
        });

        document.getElementById('export-transactions')?.addEventListener('click', () => {
            this.exportTransactionsCSV();
        });

        document.getElementById('clear-activity')?.addEventListener('click', () => {
            this.clearActivityLog();
        });

        // Verification buttons
        document.getElementById('refresh-verification')?.addEventListener('click', () => {
            this.loadVerificationData();
        });

        document.getElementById('export-verification')?.addEventListener('click', () => {
            this.exportVerificationReport();
        });

        document.getElementById('clear-verification-log')?.addEventListener('click', () => {
            this.clearVerificationLog();
        });

        // AI Insights buttons
        document.getElementById('refresh-ai-insights')?.addEventListener('click', () => {
            this.loadAIInsights();
        });

        // Auto-refresh dashboard every 5 seconds
        setInterval(() => {
            if (document.getElementById('dashboard').classList.contains('active')) {
                this.loadDashboard();
            }
        }, 5000);
    }

    selectCurrency(currency) {
        this.selectedCurrency = currency;
        
        // Update active state
        document.querySelectorAll('.currency-option').forEach(option => {
            option.classList.remove('active');
        });
        document.querySelector(`[data-currency="${currency}"]`).classList.add('active');
        
        // Update currency display
        document.getElementById('currency-display').textContent = currency;
        
        // Update payment link based on currency
        this.updatePaymentLink();
    }

    updatePaymentLink() {
        const baseUrl = 'https://solpay.app/pay/';
        const currencyParam = `?currency=${this.selectedCurrency}`;
        const paymentLink = baseUrl + currencyParam;
        document.getElementById('payment-link').value = paymentLink;
        console.log('Updated payment link:', paymentLink);
    }

    showTab(tabName) {
        // Hide all tabs
        document.querySelectorAll('.tab-content').forEach(tab => {
            tab.classList.remove('active');
        });

        // Remove active class from nav links
        document.querySelectorAll('.nav-link').forEach(link => {
            link.classList.remove('active');
        });

        // Show selected tab
        document.getElementById(tabName).classList.add('active');
        document.querySelector(`[data-tab="${tabName}"]`).classList.add('active');

        // Load tab-specific data
        if (tabName === 'dashboard') {
            this.loadDashboard();
        } else if (tabName === 'statistics') {
            this.loadStatistics();
            this.updateTransactionTable();
        } else if (tabName === 'verification') {
            this.loadVerificationData();
            this.loadAIInsights();
        }
    }

    async generateQRCode() {
        const amount = parseFloat(document.getElementById('amount').value);
        const currency = this.selectedCurrency;
        const paymentLink = document.getElementById('payment-link').value;

        console.log('Generating QR with:', { amount, currency, paymentLink });

        if (!amount || amount <= 0) {
            this.showToast('Please enter a valid amount', 'error');
            return;
        }

        this.showLoading(true);
        this.clearQRPreview();

        try {
            // Ensure payment link is updated with current currency
            this.updatePaymentLink();
            const currentPaymentLink = document.getElementById('payment-link').value;
            
            const requestBody = {
                merchantId: this.merchantId,
                amount,
                currency,
                recipientAddress: this.recipientAddress,
                paymentLink: currentPaymentLink
            };

            console.log('Sending request:', requestBody);

            const response = await fetch(`${this.apiBase}/generate`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(requestBody)
            });

            console.log('Response status:', response.status);

            if (!response.ok) {
                const errorText = await response.text();
                console.error('API Error:', errorText);
                this.showToast(`API Error: ${response.status} - ${errorText}`, 'error');
                return;
            }

            const result = await response.json();
            console.log('API Response:', result);

            if (result.success && result.data) {
                console.log('QR generation successful, displaying QR...');
                this.displayQR(result.data);
                this.startStatusPolling(result.data.qrId);
                this.showToast('QR code generated successfully!', 'success');
                this.addActivityLog('QR code generated', `Amount: ${amount} ${currency}`);
                
                // Add to transaction history
                this.addTransaction({
                    time: new Date().toLocaleTimeString(),
                    amount: amount,
                    currency: currency,
                    status: 'ACTIVE',
                    qrId: result.data.qrId
                });
                
                // Refresh dashboard to update statistics
                setTimeout(() => {
                    this.loadDashboard();
                }, 1000);
            } else {
                console.error('QR generation failed:', result);
                this.showToast(result.error || 'Failed to generate QR code', 'error');
            }
        } catch (error) {
            console.error('Error generating QR:', error);
            this.showToast(`Network error: ${error.message}`, 'error');
        } finally {
            this.showLoading(false);
        }
    }

    displayQR(qrData) {
        console.log('Displaying QR data:', qrData);
        
        const qrPreview = document.getElementById('qr-preview');
        const qrDetails = document.getElementById('qr-details');
        
        if (!qrData || !qrData.qrCodeDataURL) {
            console.error('Invalid QR data:', qrData);
            this.showToast('Invalid QR code data received', 'error');
            return;
        }

        // Create or get QR image
        let qrCodeImg = qrPreview.querySelector('img');
        if (!qrCodeImg) {
            qrCodeImg = this.createQRImage();
        }

        // Set QR code image
        qrCodeImg.src = qrData.qrCodeDataURL;
        qrCodeImg.style.display = 'block';
        qrCodeImg.alt = 'Payment QR Code';

        // Update details
        const statusElement = document.getElementById('qr-status');
        const timeElement = document.getElementById('time-remaining');
        const amountElement = document.getElementById('qr-amount');
        
        if (statusElement) {
            statusElement.textContent = qrData.status || 'ACTIVE';
            statusElement.className = `status ${(qrData.status || 'ACTIVE').toLowerCase()}`;
        }
        
        if (timeElement) {
            timeElement.textContent = `${Math.ceil((qrData.timeRemaining || 15000) / 1000)}s`;
        }
        
        if (amountElement) {
            const amount = qrData.amount || document.getElementById('amount').value;
            const currency = qrData.currency || this.selectedCurrency;
            amountElement.textContent = `${amount} ${currency}`;
        }

        // Show details and hide placeholder
        if (qrDetails) {
            qrDetails.style.display = 'block';
        }
        
        const placeholder = qrPreview.querySelector('.qr-placeholder');
        if (placeholder) {
            placeholder.style.display = 'none';
        }
    }

    createQRImage() {
        const qrPreview = document.getElementById('qr-preview');
        const img = document.createElement('img');
        img.style.display = 'none';
        qrPreview.appendChild(img);
        return img;
    }

    clearQRPreview() {
        const qrPreview = document.getElementById('qr-preview');
        const qrDetails = document.getElementById('qr-details');
        const placeholder = qrPreview.querySelector('.qr-placeholder');
        const img = qrPreview.querySelector('img');

        if (img) img.style.display = 'none';
        if (placeholder) placeholder.style.display = 'block';
        qrDetails.style.display = 'none';

        if (this.statusInterval) {
            clearInterval(this.statusInterval);
            this.statusInterval = null;
        }
    }

    startStatusPolling(qrId) {
        this.currentQRId = qrId;

        if (this.statusInterval) {
            clearInterval(this.statusInterval);
        }

        this.statusInterval = setInterval(async () => {
            try {
                const response = await fetch(`${this.apiBase}/status/${qrId}`);
                const result = await response.json();

                if (result.success) {
                    const timeRemaining = Math.ceil(result.data.timeRemaining / 1000);
                    document.getElementById('time-remaining').textContent = `${timeRemaining}s`;
                    
                    if (timeRemaining <= 0) {
                        this.handleQRExpired();
                    }
                } else {
                    this.handleQRExpired();
                }
            } catch (error) {
                console.error('Error polling QR status:', error);
            }
        }, 1000);
    }

    handleQRExpired() {
        const qrStatus = document.getElementById('qr-status');
        const timeRemaining = document.getElementById('time-remaining');
        const qrCodeImg = document.getElementById('qr-preview').querySelector('img');

        qrStatus.textContent = 'EXPIRED';
        qrStatus.className = 'status expired';
        timeRemaining.textContent = 'Expired';
        
        if (qrCodeImg) {
            qrCodeImg.style.opacity = '0.5';
        }

        if (this.statusInterval) {
            clearInterval(this.statusInterval);
            this.statusInterval = null;
        }

        this.showToast('QR code has expired', 'warning');
        this.addActivityLog('QR code expired', 'Automatic expiration after 15 seconds');
    }

    async loadDashboard() {
        try {
            // Show loading state
            this.showDashboardLoading(true);
            
            // Load merchant QR codes and statistics in parallel
            const [qrResponse, statsResponse] = await Promise.all([
                fetch(`${this.apiBase}/merchant/${this.merchantId}`),
                fetch(`${this.apiBase}/statistics`)
            ]);

            const qrResult = await qrResponse.json();
            const statsResult = await statsResponse.json();

            // Update QR list
            if (qrResult.success) {
                this.updateQRList(qrResult.data.activeQRCodes);
                console.log('QR codes loaded:', qrResult.data.activeQRCodes.length);
            } else {
                console.error('Failed to load QR codes:', qrResult.error);
                this.updateQRList([]);
            }

            // Update statistics
            if (statsResult.success) {
                this.updateStats(statsResult.data);
                console.log('Statistics loaded:', statsResult.data);
            } else {
                console.error('Failed to load statistics:', statsResult.error);
                // Set default values
                this.updateStats({
                    activeQRCodes: 0,
                    totalGenerated: 0,
                    expiredQRCodes: 0
                });
            }

            // Add activity log only if not the initial load
            if (this.dashboardInitialized) {
                this.addActivityLog('Dashboard updated', 'Statistics refreshed');
            } else {
                this.dashboardInitialized = true;
            }
        } catch (error) {
            console.error('Error loading dashboard:', error);
            this.showToast('Failed to load dashboard data', 'error');
            
            // Set default values on error
            this.updateQRList([]);
            this.updateStats({
                activeQRCodes: 0,
                totalGenerated: 0,
                expiredQRCodes: 0
            });
        } finally {
            // Hide loading state
            this.showDashboardLoading(false);
        }
    }

    showDashboardLoading(show) {
        const statsCards = document.querySelectorAll('.stat-card');
        const qrList = document.getElementById('active-qr-list');
        
        if (show) {
            statsCards.forEach(card => {
                card.style.opacity = '0.6';
                card.style.pointerEvents = 'none';
            });
            if (qrList) {
                qrList.style.opacity = '0.6';
            }
        } else {
            statsCards.forEach(card => {
                card.style.opacity = '1';
                card.style.pointerEvents = 'auto';
            });
            if (qrList) {
                qrList.style.opacity = '1';
            }
        }
    }

    updateQRList(qrCodes) {
        const qrList = document.getElementById('active-qr-list');
        
        if (qrCodes.length === 0) {
            qrList.innerHTML = `
                <div class="empty-state">
                    <div class="empty-state-icon">
                        <i class="fas fa-qrcode"></i>
                    </div>
                    <div class="empty-state-content">
                        <h3>No Active QR Codes</h3>
                        <p>Generate your first QR code to start accepting payments</p>
                        <button class="btn btn-primary btn-large" onclick="app.showTab('generate')">
                            <i class="fas fa-plus"></i> Generate QR Code
                        </button>
                    </div>
                    <div class="empty-state-decoration">
                        <div class="decoration-circle circle-1"></div>
                        <div class="decoration-circle circle-2"></div>
                        <div class="decoration-circle circle-3"></div>
                    </div>
                </div>
            `;
            return;
        }

        qrList.innerHTML = qrCodes.map(qr => `
            <div class="qr-item" data-qr-id="${qr.qrId}">
                <div class="qr-item-info">
                    <div class="qr-item-header">
                        <h4>${qr.amount} ${qr.currency}</h4>
                        <span class="status ${qr.status.toLowerCase()}">${qr.status}</span>
                    </div>
                    <div class="qr-item-details">
                        <p><i class="fas fa-clock"></i> Expires in ${Math.ceil(qr.timeRemaining / 1000)}s</p>
                        <p><i class="fas fa-calendar"></i> Created ${new Date(qr.createdAt).toLocaleTimeString()}</p>
                    </div>
                </div>
                <div class="qr-item-actions">
                    <button class="btn btn-secondary btn-sm" onclick="app.viewQR('${qr.qrId}')">
                        <i class="fas fa-eye"></i> View
                    </button>
                    <button class="btn btn-danger btn-sm" onclick="app.expireQR('${qr.qrId}')">
                        <i class="fas fa-times"></i> Expire
                    </button>
                </div>
            </div>
        `).join('');

        // Add CSS for QR items
        if (!document.getElementById('qr-item-styles')) {
            const style = document.createElement('style');
            style.id = 'qr-item-styles';
            style.textContent = `
                .qr-item {
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                    padding: 20px;
                    border: 1px solid var(--gray-200);
                    border-radius: 8px;
                    margin-bottom: 16px;
                    background: linear-gradient(135deg, var(--white) 0%, var(--gray-50) 100%);
                    transition: var(--transition);
                    position: relative;
                    overflow: hidden;
                }
                .qr-item::before {
                    content: '';
                    position: absolute;
                    top: 0;
                    left: 0;
                    right: 0;
                    height: 2px;
                    background: linear-gradient(90deg, var(--accent-color), var(--gray-300));
                }
                .qr-item:hover {
                    box-shadow: var(--box-shadow-lg);
                    transform: translateY(-2px);
                    border-color: var(--gray-300);
                }
                .qr-item-header {
                    display: flex;
                    align-items: center;
                    gap: 12px;
                    margin-bottom: 8px;
                }
                .qr-item-header h4 {
                    font-size: 1.2rem;
                    font-weight: 600;
                    color: var(--gray-800);
                }
                .qr-item-details {
                    display: flex;
                    gap: 20px;
                    color: var(--gray-600);
                    font-size: 14px;
                }
                .qr-item-details p {
                    display: flex;
                    align-items: center;
                    gap: 6px;
                }
                .qr-item-actions {
                    display: flex;
                    gap: 8px;
                }
                .btn-sm {
                    padding: 8px 16px;
                    font-size: 14px;
                    border-radius: 6px;
                }
            `;
            document.head.appendChild(style);
        }
    }

    updateStats(stats) {
        // Update dashboard statistics
        const activeCount = stats.activeQRCodes || 0;
        const totalCount = stats.totalGenerated || 0;
        const expiredCount = stats.expiredQRCodes || 0;
        
        // Update trend indicators based on changes
        this.updateTrendIndicators(activeCount, totalCount, expiredCount);
        
        // Update the display with animation
        this.animateNumber('active-qr-count', activeCount);
        this.animateNumber('total-qr-count', totalCount);
        this.animateNumber('expired-qr-count', expiredCount);
        
        // Pending amount calculation removed as requested
        
        // Store last stats for trend comparison
        this.lastStats = {
            activeQRCodes: activeCount,
            totalGenerated: totalCount,
            expiredQRCodes: expiredCount
        };
    }

    updateTrendIndicators(activeCount, totalCount, expiredCount) {
        // Update trend indicators
        const activeTrend = document.querySelector('.active-card .stat-trend i');
        const totalTrend = document.querySelector('.total-card .stat-trend i');
        const expiredTrend = document.querySelector('.expired-card .stat-trend i');
        
        if (activeTrend) {
            if (activeCount > this.lastStats.activeQRCodes) {
                activeTrend.className = 'fas fa-arrow-up trend-up';
            } else if (activeCount < this.lastStats.activeQRCodes) {
                activeTrend.className = 'fas fa-arrow-down trend-down';
            } else {
                activeTrend.className = 'fas fa-minus trend-neutral';
            }
        }
        
        if (totalTrend) {
            if (totalCount > this.lastStats.totalGenerated) {
                totalTrend.className = 'fas fa-arrow-up trend-up';
            } else if (totalCount < this.lastStats.totalGenerated) {
                totalTrend.className = 'fas fa-arrow-down trend-down';
            } else {
                totalTrend.className = 'fas fa-minus trend-neutral';
            }
        }
        
        if (expiredTrend) {
            if (expiredCount > this.lastStats.expiredQRCodes) {
                expiredTrend.className = 'fas fa-arrow-up trend-up';
            } else if (expiredCount < this.lastStats.expiredQRCodes) {
                expiredTrend.className = 'fas fa-arrow-down trend-down';
            } else {
                expiredTrend.className = 'fas fa-minus trend-neutral';
            }
        }
    }

    animateNumber(elementId, targetValue) {
        const element = document.getElementById(elementId);
        const currentValue = parseInt(element.textContent) || 0;
        
        if (currentValue === targetValue) return;
        
        // Add pulse animation
        element.style.transform = 'scale(1.05)';
        element.style.color = 'var(--accent-color)';
        
        const increment = targetValue > currentValue ? 1 : -1;
        const duration = 500;
        const steps = Math.abs(targetValue - currentValue);
        const stepDuration = Math.max(50, duration / steps);
        
        let current = currentValue;
        const timer = setInterval(() => {
            current += increment;
            element.textContent = current;
            
            if (current === targetValue) {
                clearInterval(timer);
                // Reset animation
                setTimeout(() => {
                    element.style.transform = 'scale(1)';
                    element.style.color = 'var(--gray-900)';
                }, 200);
            }
        }, stepDuration);
    }

    async calculatePendingAmount() {
        try {
            const response = await fetch(`${this.apiBase}/merchant/${this.merchantId}`);
            const result = await response.json();
            
            if (result.success && result.data.activeQRCodes && result.data.activeQRCodes.length > 0) {
                const totalAmount = result.data.activeQRCodes.reduce((sum, qr) => {
                    return sum + (parseFloat(qr.amount) || 0);
                }, 0);
                
                // Get the first currency (assuming all QR codes use the same currency)
                const currency = result.data.activeQRCodes[0].currency || this.selectedCurrency;
                
                // Animate the amount change
                this.animateAmount('total-amount', totalAmount, currency);
            } else {
                this.animateAmount('total-amount', 0, this.selectedCurrency);
            }
        } catch (error) {
            console.error('Error calculating pending amount:', error);
            this.animateAmount('total-amount', 0, this.selectedCurrency);
        }
    }

    animateAmount(elementId, targetAmount, currency) {
        const element = document.getElementById(elementId);
        const currentText = element.textContent;
        const currentAmount = parseFloat(currentText) || 0;
        
        if (currentAmount === targetAmount) return;
        
        // Add pulse animation
        element.style.transform = 'scale(1.05)';
        element.style.color = 'var(--accent-color)';
        
        const increment = targetAmount > currentAmount ? 0.1 : -0.1;
        const duration = 600;
        const steps = Math.abs(targetAmount - currentAmount) / 0.1;
        const stepDuration = Math.max(50, duration / steps);
        
        let current = currentAmount;
        const timer = setInterval(() => {
            current += increment;
            
            if ((increment > 0 && current >= targetAmount) || (increment < 0 && current <= targetAmount)) {
                current = targetAmount;
                clearInterval(timer);
                // Reset animation
                setTimeout(() => {
                    element.style.transform = 'scale(1)';
                    element.style.color = 'var(--gray-900)';
                }, 200);
            }
            
            element.textContent = `${current.toFixed(1)} ${currency}`;
        }, stepDuration);
    }

    async loadStatistics() {
        try {
            const response = await fetch(`${this.apiBase}/statistics`);
            const result = await response.json();

            if (result.success) {
                document.getElementById('stat-active').textContent = result.data.activeQRCodes || 0;
                document.getElementById('stat-total').textContent = result.data.totalGenerated || 0;
                document.getElementById('stat-expired').textContent = result.data.expiredQRCodes || 0;
            }
        } catch (error) {
            console.error('Error loading statistics:', error);
        }
    }

    async expireQR(qrId) {
        try {
            const response = await fetch(`${this.apiBase}/expire/${qrId}`, {
                method: 'DELETE'
            });

            const result = await response.json();

            if (result.success) {
                this.showToast('QR code expired successfully', 'success');
                this.addActivityLog('QR code manually expired', `QR ID: ${qrId}`);
                
                // Refresh dashboard immediately
                this.loadDashboard();
            } else {
                this.showToast(result.error || 'Failed to expire QR code', 'error');
            }
        } catch (error) {
            console.error('Error expiring QR:', error);
            this.showToast('Network error', 'error');
        }
    }

    async viewQR(qrId) {
        try {
            const response = await fetch(`${this.apiBase}/status/${qrId}`);
            const result = await response.json();

            if (result.success) {
                // Switch to generate tab and show the QR
                this.showTab('generate');
                this.displayQR(result.data);
                this.startStatusPolling(qrId);
            } else {
                this.showToast('QR code not found or expired', 'error');
            }
        } catch (error) {
            console.error('Error viewing QR:', error);
            this.showToast('Network error', 'error');
        }
    }

    downloadQR() {
        const qrImg = document.getElementById('qr-preview').querySelector('img');
        if (qrImg && qrImg.src) {
            const link = document.createElement('a');
            link.download = `solpay-qr-${Date.now()}.png`;
            link.href = qrImg.src;
            link.click();
            this.showToast('QR code downloaded', 'success');
        }
    }

    expireQR() {
        if (this.currentQRId) {
            this.expireQR(this.currentQRId);
        }
    }

    addActivityLog(message, details = '') {
        const activityLog = document.getElementById('activity-log');
        const activityItem = document.createElement('div');
        activityItem.className = 'activity-item';
        activityItem.innerHTML = `
            <div class="activity-icon">
                <i class="fas fa-info-circle"></i>
            </div>
            <div class="activity-content">
                <p>${message}${details ? ` - ${details}` : ''}</p>
                <span class="activity-time">${new Date().toLocaleTimeString()}</span>
            </div>
        `;

        // Add to top of log
        activityLog.insertBefore(activityItem, activityLog.firstChild);

        // Keep only last 10 items
        const items = activityLog.querySelectorAll('.activity-item');
        if (items.length > 10) {
            items[items.length - 1].remove();
        }
    }

    showLoading(show) {
        const overlay = document.getElementById('loading-overlay');
        if (show) {
            overlay.classList.add('show');
        } else {
            overlay.classList.remove('show');
        }
    }

    showToast(message, type = 'info') {
        const container = document.getElementById('toast-container');
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        
        const icon = {
            success: 'fas fa-check-circle',
            error: 'fas fa-exclamation-circle',
            warning: 'fas fa-exclamation-triangle',
            info: 'fas fa-info-circle'
        }[type] || 'fas fa-info-circle';

        toast.innerHTML = `
            <i class="${icon}"></i>
            <span>${message}</span>
        `;

        container.appendChild(toast);

        // Auto remove after 5 seconds
        setTimeout(() => {
            if (toast.parentNode) {
                toast.parentNode.removeChild(toast);
            }
        }, 5000);
    }

    startPeriodicUpdates() {
        // Update dashboard every 30 seconds
        setInterval(() => {
            if (document.getElementById('dashboard').classList.contains('active')) {
                this.loadDashboard();
            }
        }, 30000);
    }

    downloadQR() {
        const qrImg = document.querySelector('#qr-preview img');
        if (qrImg && qrImg.src) {
            const link = document.createElement('a');
            link.download = `zyncpay-qr-${Date.now()}.png`;
            link.href = qrImg.src;
            link.click();
            this.showToast('QR code downloaded!', 'success');
        } else {
            this.showToast('No QR code to download', 'error');
        }
    }

    expireQR() {
        if (this.currentQRId) {
            fetch(`${this.apiBase}/expire/${this.currentQRId}`, {
                method: 'DELETE'
            })
            .then(response => response.json())
            .then(result => {
                if (result.success) {
                    this.showToast('QR code expired successfully', 'success');
                    this.clearQRPreview();
                    this.loadDashboard();
                } else {
                    this.showToast('Failed to expire QR code', 'error');
                }
            })
            .catch(error => {
                console.error('Error expiring QR:', error);
                this.showToast('Error expiring QR code', 'error');
            });
        } else {
            this.showToast('No active QR code to expire', 'error');
        }
    }

    // Transaction Management
    addTransaction(transaction) {
        this.transactionHistory.unshift(transaction);
        this.updateTransactionTable();
    }

    updateTransactionTable() {
        const tableBody = document.getElementById('transaction-list');
        if (!tableBody) return;

        if (this.transactionHistory.length === 0) {
            tableBody.innerHTML = '<div class="table-row empty"><div class="col">No transactions yet</div></div>';
            return;
        }

        tableBody.innerHTML = this.transactionHistory.map(transaction => `
            <div class="table-row">
                <div class="col">${transaction.time}</div>
                <div class="col">${transaction.amount}</div>
                <div class="col">${transaction.currency}</div>
                <div class="col">
                    <span class="status ${transaction.status.toLowerCase()}">${transaction.status}</span>
                </div>
                <div class="col">${transaction.qrId.substring(0, 8)}...</div>
            </div>
        `).join('');
    }

    // CSV Export Functions
    exportTransactionsCSV() {
        if (this.transactionHistory.length === 0) {
            this.showToast('No transactions to export', 'error');
            return;
        }

        const csvContent = this.generateTransactionsCSV();
        this.downloadCSV(csvContent, 'zyncpay-transactions.csv');
        this.showToast('Transactions exported successfully!', 'success');
    }

    exportAllDataCSV() {
        const csvContent = this.generateAllDataCSV();
        this.downloadCSV(csvContent, 'zyncpay-complete-data.csv');
        this.showToast('Complete data exported successfully!', 'success');
    }

    generateTransactionsCSV() {
        const headers = ['Time', 'Amount', 'Currency', 'Status', 'QR ID', 'Date'];
        const rows = this.transactionHistory.map(transaction => [
            transaction.time,
            transaction.amount,
            transaction.currency,
            transaction.status,
            transaction.qrId,
            new Date().toLocaleDateString()
        ]);

        return [headers, ...rows].map(row => 
            row.map(field => `"${field}"`).join(',')
        ).join('\n');
    }

    generateAllDataCSV() {
        const headers = ['Time', 'Amount', 'Currency', 'Status', 'QR ID', 'Date', 'Merchant ID', 'Recipient Address'];
        const rows = this.transactionHistory.map(transaction => [
            transaction.time,
            transaction.amount,
            transaction.currency,
            transaction.status,
            transaction.qrId,
            new Date().toLocaleDateString(),
            this.merchantId,
            this.recipientAddress
        ]);

        return [headers, ...rows].map(row => 
            row.map(field => `"${field}"`).join(',')
        ).join('\n');
    }

    downloadCSV(csvContent, filename) {
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        const url = URL.createObjectURL(blob);
        link.setAttribute('href', url);
        link.setAttribute('download', filename);
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    }

    // Statistics Management
    async loadStatistics() {
        try {
            const response = await fetch(`${this.apiBase}/statistics`);
            const result = await response.json();
            
            if (result.success) {
                this.updateStatisticsDisplay(result.data);
                this.updateCurrencyBreakdown(result.data);
            }
        } catch (error) {
            console.error('Error loading statistics:', error);
        }
    }

    updateStatisticsDisplay(data) {
        // Update dashboard statistics
        const activeCountEl = document.getElementById('active-qr-count');
        const totalCountEl = document.getElementById('total-qr-count');
        const expiredCountEl = document.getElementById('expired-qr-count');
        
        if (activeCountEl) activeCountEl.textContent = data.activeQRCodes || 0;
        if (totalCountEl) totalCountEl.textContent = data.totalGenerated || 0;
        if (expiredCountEl) expiredCountEl.textContent = data.expiredQRCodes || 0;
        
        console.log('Dashboard statistics updated:', data);
    }

    updateCurrencyBreakdown(data) {
        // Currency breakdown removed as requested
        console.log('Currency data:', data);
    }

    clearActivityLog() {
        const activityLog = document.getElementById('activity-log');
        if (activityLog) {
            activityLog.innerHTML = '<div class="log-entry"><span class="log-time">Just now</span><span class="log-message">Activity log cleared</span></div>';
        }
        this.showToast('Activity log cleared', 'success');
    }

    // Verification Methods
    async loadVerificationData() {
        try {
            // Load all QR codes for verification
            const response = await fetch(`${this.apiBase}/merchant/${this.merchantId}`);
            const result = await response.json();

            if (result.success && result.data.activeQRCodes) {
                this.displayVerificationTransactions(result.data.activeQRCodes);
                this.updateVerificationStats(result.data.activeQRCodes);
            }
        } catch (error) {
            console.error('Error loading verification data:', error);
            this.showToast('Failed to load verification data', 'error');
        }
    }

    displayVerificationTransactions(qrCodes) {
        const container = document.getElementById('verification-transactions');
        if (!container) return;

        if (qrCodes.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <div class="empty-icon">
                        <i class="fas fa-search"></i>
                    </div>
                    <h3>No Transactions Found</h3>
                    <p>Generate some QR codes to see verification data here</p>
                </div>
            `;
            return;
        }

        container.innerHTML = qrCodes.map(qr => `
            <div class="transaction-row" id="transaction-${qr.qrId}">
                <div class="transaction-info">
                    <div class="transaction-id">
                        <i class="fas fa-qrcode"></i>
                        <span>${qr.qrId.substring(0, 8)}...</span>
                    </div>
                    <div class="transaction-details">
                        <span class="amount">${qr.amount} ${qr.currency}</span>
                        <span class="status status-${qr.status.toLowerCase()}">${qr.status}</span>
                    </div>
                </div>
                <div class="transaction-actions">
                    <button class="btn btn-primary verify-btn" onclick="app.verifyPayment(event, '${qr.qrId}')">
                        <i class="fas fa-check-circle"></i>
                        Verify
                    </button>
                </div>
            </div>
        `).join('');
    }

    async verifyPayment(event, qrId) {
        event.stopPropagation();
        
        const button = event.currentTarget;
        const transactionRow = document.getElementById(`transaction-${qrId}`);
        
        if (!button || !transactionRow) return;

        // Provide immediate UI feedback
        button.disabled = true;
        button.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Verifying...';

        try {
            // Make API request to verify
            const response = await fetch(`${this.apiBase}/verify/${qrId}`);
            const result = await response.json();

            if (result.success) {
                const { onChainStatus, localStatus, isSynced } = result.data;
                
                // Add flash animation based on sync status
                if (isSynced) {
                    transactionRow.classList.add('verified-flash');
                    this.showToast('✓ Payment verified - Database synced', 'success');
                    this.addVerificationLog(qrId, 'Verified', `On-chain: ${onChainStatus}, Local: ${localStatus}`);
                } else {
                    transactionRow.classList.add('error-flash');
                    this.showToast('⚠ Sync issue detected', 'error');
                    this.addVerificationLog(qrId, 'Sync Issue', `On-chain: ${onChainStatus}, Local: ${localStatus}`);
                }

                // Remove flash after 1 second
                setTimeout(() => {
                    transactionRow.classList.remove('verified-flash', 'error-flash');
                }, 1000);

                // Reload verification data
                await this.loadVerificationData();
            } else {
                this.showToast(result.error || 'Verification failed', 'error');
            }
        } catch (error) {
            console.error('Error verifying payment:', error);
            this.showToast('Verification failed', 'error');
        } finally {
            // Reset button after timeout
            setTimeout(() => {
                button.disabled = false;
                button.innerHTML = '<i class="fas fa-check-circle"></i> Verify';
            }, 1000);
        }
    }

    updateVerificationStats(qrCodes) {
        // Verification status cards removed - no longer needed
        console.log('Verification stats updated for', qrCodes.length, 'QR codes');
    }

    addVerificationLog(qrId, status, details) {
        const logContent = document.getElementById('verification-log-content');
        if (!logContent) return;

        const timestamp = new Date().toLocaleTimeString();
        const logEntry = document.createElement('div');
        logEntry.className = 'log-entry';
        logEntry.innerHTML = `
            <span class="log-time">${timestamp}</span>
            <span class="log-message">
                <strong>${qrId.substring(0, 8)}...</strong> - ${status}: ${details}
            </span>
        `;

        logContent.insertBefore(logEntry, logContent.firstChild);

        // Keep only last 50 entries
        while (logContent.children.length > 50) {
            logContent.removeChild(logContent.lastChild);
        }
    }

    clearVerificationLog() {
        const logContent = document.getElementById('verification-log-content');
        if (logContent) {
            logContent.innerHTML = `
                <div class="log-entry">
                    <span class="log-time">Just now</span>
                    <span class="log-message">Verification log cleared</span>
                </div>
            `;
        }
        this.showToast('Verification log cleared', 'success');
    }

    exportVerificationReport() {
        // Generate CSV report
        const timestamp = new Date().toISOString().split('T')[0];
        const filename = `verification-report-${timestamp}.csv`;
        
        const csvContent = 'QR ID,Status,On-Chain Status,Local Status,Synced,Timestamp\n';
        
        this.downloadCSV(csvContent, filename);
        this.showToast('Verification report exported', 'success');
    }

    // AI-Powered Methods
    async loadAIInsights() {
        try {
            this.showToast('Loading AI insights...', 'info');
            
            console.log('Loading AI insights for merchant:', this.merchantId);
            console.log('API Base URL:', this.apiBase);
            
            // Get AI insights for merchant
            const url = `${this.apiBase}/ai-insights?merchantId=${this.merchantId}`;
            console.log('Requesting URL:', url);
            
            const response = await fetch(url);
            console.log('Response status:', response.status);
            console.log('Response headers:', response.headers);
            
            const result = await response.json();
            console.log('AI insights result:', result);

            if (result.success) {
                this.displayAIInsights(result.data);
                this.showToast('AI insights updated', 'success');
            } else {
                console.error('AI insights failed:', result);
                this.showToast('Failed to load AI insights', 'error');
            }
        } catch (error) {
            console.error('Error loading AI insights:', error);
            this.showToast('AI insights unavailable', 'error');
        }
    }

    displayAIInsights(data) {
        console.log('Displaying AI insights:', data);
        
        // Update AI cards
        const successRateEl = document.getElementById('ai-success-rate');
        const riskScoreEl = document.getElementById('ai-risk-score');
        const fraudRiskEl = document.getElementById('ai-fraud-risk');

        console.log('AI elements found:', {
            successRateEl: !!successRateEl,
            riskScoreEl: !!riskScoreEl,
            fraudRiskEl: !!fraudRiskEl
        });

        if (successRateEl) {
            successRateEl.textContent = `${data.insights.successRate}%`;
            console.log('Updated success rate:', data.insights.successRate);
        }

        if (riskScoreEl) {
            riskScoreEl.textContent = data.insights.riskTrend === 'Decreasing' ? 'Low' : 'Medium';
            console.log('Updated risk score:', data.insights.riskTrend);
        }

        if (fraudRiskEl) {
            fraudRiskEl.textContent = data.insights.riskTrend === 'Decreasing' ? 'Low' : 'Medium';
            console.log('Updated fraud risk:', data.insights.riskTrend);
        }

        // Update recommendations
        this.updateAIRecommendations(data.aiRecommendations);
    }

    updateAIRecommendations(recommendations) {
        console.log('Updating AI recommendations:', recommendations);
        const container = document.getElementById('ai-recommendations');
        console.log('Recommendations container found:', !!container);
        
        if (!container) {
            console.error('AI recommendations container not found!');
            return;
        }

        container.innerHTML = recommendations.map(rec => `
            <div class="recommendation-item">
                <i class="fas fa-lightbulb"></i>
                <span>${rec}</span>
            </div>
        `).join('');
        
        console.log('Updated recommendations HTML');
    }

    async analyzePaymentWithAI(qrId) {
        try {
            const response = await fetch(`${this.apiBase}/ai-analyze/${qrId}`, {
                method: 'POST'
            });
            const result = await response.json();

            if (result.success) {
                return result.data;
            } else {
                console.error('AI analysis failed:', result.error);
                return null;
            }
        } catch (error) {
            console.error('Error in AI analysis:', error);
            return null;
        }
    }

    async predictPaymentSuccess(amount, currency) {
        try {
            const response = await fetch(`${this.apiBase}/ai-predict`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    amount: amount,
                    currency: currency,
                    merchantId: this.merchantId
                })
            });
            const result = await response.json();

            if (result.success) {
                return result.data;
            } else {
                console.error('AI prediction failed:', result.error);
                return null;
            }
        } catch (error) {
            console.error('Error in AI prediction:', error);
            return null;
        }
    }

    async enhancedVerifyPayment(event, qrId) {
        event.stopPropagation();
        
        const button = event.currentTarget;
        const transactionRow = document.getElementById(`transaction-${qrId}`);
        
        if (!button || !transactionRow) return;

        // Provide immediate UI feedback
        button.disabled = true;
        button.innerHTML = '<i class="fas fa-brain fa-spin"></i> AI Analyzing...';

        try {
            // Run AI analysis first
            const aiAnalysis = await this.analyzePaymentWithAI(qrId);
            
            // Then run standard verification
            const response = await fetch(`${this.apiBase}/verify/${qrId}`);
            const result = await response.json();

            if (result.success) {
                const { onChainStatus, localStatus, isSynced } = result.data;
                
                // Display AI insights
                if (aiAnalysis) {
                    this.displayAIAnalysis(transactionRow, aiAnalysis);
                }
                
                // Add flash animation based on sync status
                if (isSynced) {
                    transactionRow.classList.add('verified-flash');
                    this.showToast('✓ AI + Payment verified - Database synced', 'success');
                    this.addVerificationLog(qrId, 'AI Verified', `On-chain: ${onChainStatus}, Local: ${localStatus}`);
                } else {
                    transactionRow.classList.add('error-flash');
                    this.showToast('⚠ AI detected sync issue', 'error');
                    this.addVerificationLog(qrId, 'AI Sync Issue', `On-chain: ${onChainStatus}, Local: ${localStatus}`);
                }

                // Remove flash after 1 second
                setTimeout(() => {
                    transactionRow.classList.remove('verified-flash', 'error-flash');
                }, 1000);

                // Reload verification data
                await this.loadVerificationData();
            } else {
                this.showToast(result.error || 'Verification failed', 'error');
            }
        } catch (error) {
            console.error('Error in enhanced verification:', error);
            this.showToast('AI verification failed', 'error');
        } finally {
            // Reset button after timeout
            setTimeout(() => {
                button.disabled = false;
                button.innerHTML = '<i class="fas fa-brain"></i> AI Verify';
            }, 1000);
        }
    }

    displayAIAnalysis(transactionRow, aiAnalysis) {
        // Create AI insights popup or update existing element
        const aiInsights = document.createElement('div');
        aiInsights.className = 'ai-insights-popup';
        aiInsights.innerHTML = `
            <div class="ai-popup-content">
                <h4><i class="fas fa-brain"></i> AI Analysis</h4>
                <div class="ai-metrics">
                    <div class="ai-metric">
                        <span class="metric-label">Success Probability:</span>
                        <span class="metric-value">${aiAnalysis.aiAnalysis.successProbability}%</span>
                    </div>
                    <div class="ai-metric">
                        <span class="metric-label">Risk Score:</span>
                        <span class="metric-value">${aiAnalysis.fraudRisk.riskScore}/100</span>
                    </div>
                    <div class="ai-metric">
                        <span class="metric-label">Confidence:</span>
                        <span class="metric-value">${aiAnalysis.aiAnalysis.confidenceLevel}%</span>
                    </div>
                </div>
                <div class="ai-recommendations">
                    <strong>AI Recommendations:</strong>
                    <ul>
                        ${aiAnalysis.aiAnalysis.recommendations.map(rec => `<li>${rec}</li>`).join('')}
                    </ul>
                </div>
            </div>
        `;

        // Add to transaction row
        transactionRow.appendChild(aiInsights);

        // Remove after 5 seconds
        setTimeout(() => {
            if (aiInsights.parentNode) {
                aiInsights.parentNode.removeChild(aiInsights);
            }
        }, 5000);
    }

}

// Global functions for onclick handlers
function showGenerateTab() {
    app.showTab('generate');
}

function downloadQR() {
    app.downloadQR();
}

function expireQR() {
    app.expireQR();
}

// Initialize app when DOM is loaded
let app;
document.addEventListener('DOMContentLoaded', () => {
    app = new SolPayQRApp();
});
