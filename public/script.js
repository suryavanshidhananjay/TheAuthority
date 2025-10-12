class SolPayQRApp {
    constructor() {
        this.apiBase = '/api/qr';
        this.currentQRId = null;
        this.statusInterval = null;
        this.merchantId = 'zyncpay-merchant-123';
        this.recipientAddress = this.generateRandomSolanaAddress();
        this.dashboardInitialized = false;
        this.selectedCurrency = 'EUR'; // Default currency
        this.lastStats = {
            activeQRCodes: 0,
            totalGenerated: 0,
            expiredQRCodes: 0,
            totalAmount: 0
        };
        this.transactionHistory = []; // Store transaction history
        this.upiApiBase = '/api/upi'; // UPI API base
        this.currentUPISession = null; // Current UPI payment session
        this.upiTimer = null; // UPI payment timer
        this.verificationLogs = []; // Store verification logs for CSV export
        this.initializeApp();
        this.initializeRecipientAddress();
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

        document.getElementById('export-verification-csv')?.addEventListener('click', () => {
            this.exportVerificationLogsToCSV();
        });

        document.getElementById('export-verification-backend')?.addEventListener('click', () => {
            this.exportVerificationLogsFromBackend();
        });

        // UPI Payment event listeners will be attached when the UPI tab is shown

        // AI Chat buttons
        document.getElementById('clear-chat')?.addEventListener('click', () => {
            this.clearAIChat();
        });

        document.getElementById('new-simulation')?.addEventListener('click', () => {
            this.startNewSimulation();
        });

        document.getElementById('send-message')?.addEventListener('click', () => {
            this.sendChatMessage();
        });

        document.getElementById('chat-input')?.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                this.sendChatMessage();
            }
        });

        // Quick action buttons
        document.querySelectorAll('.quick-action-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const prompt = e.currentTarget.dataset.prompt;
                document.getElementById('chat-input').value = prompt;
                this.sendChatMessage();
            });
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
        const baseUrl = 'https://zynepay-upi.vercel.app/';
        const currencyParam = `?currency=${this.selectedCurrency}`;
        const paymentLink = baseUrl + currencyParam;
        document.getElementById('payment-link').value = paymentLink;
        console.log('Updated payment link:', paymentLink);
    }

    createEnhancedPaymentUrl(amount, currency, recipientAddress) {
        const baseUrl = 'https://zynepay-upi.vercel.app/';
        const params = new URLSearchParams({
            amount: amount,
            currency: currency,
            recipientAddress: recipientAddress,
            merchantId: this.merchantId,
            merchantName: 'ZyncPay Merchant',
            timestamp: Date.now()
        });
        
        return baseUrl + '?' + params.toString();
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
            this.initializeAIChat();
        } else if (tabName === 'upi') {
            console.log('Loading UPI tab');
            this.loadUPITransactions();
            this.attachUPIEventListeners();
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
            // Generate a new random recipient address for each QR code
            const randomRecipientAddress = this.generateRandomSolanaAddress();
            
            // Update the recipient address display
            document.getElementById('recipient-address').value = randomRecipientAddress;
            
            // Create enhanced payment URL with all parameters
            const enhancedPaymentUrl = this.createEnhancedPaymentUrl(amount, currency, randomRecipientAddress);
            
            const requestBody = {
                merchantId: this.merchantId,
                amount,
                currency,
                recipientAddress: randomRecipientAddress,
                paymentLink: enhancedPaymentUrl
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
                const creationTime = new Date().toISOString();
                this.addTransaction({
                    time: new Date().toLocaleTimeString(),
                    amount: amount,
                    currency: currency,
                    status: 'ACTIVE',
                    qrId: result.data.qrId,
                    creationTime: creationTime,
                    deletionTime: null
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
        const recipientElement = document.getElementById('qr-recipient');
        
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
        
        if (recipientElement) {
            // Get the recipient address from the form input
            const recipientAddress = document.getElementById('recipient-address').value;
            recipientElement.textContent = recipientAddress || 'Random address generated';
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

    async handleQRExpired() {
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
        this.addActivityLog('QR code expired', 'Automatic expiration after 30 seconds');

        // Update transaction history to mark as expired
        this.updateTransactionAsExpired();
        
        // Simply clear the UI and redirect to generate new QR
        this.clearExpiredQRFromUI();
    }

    clearExpiredQRFromUI() {
        // Clear the QR preview immediately
        this.clearQRPreview();
        this.currentQRId = null;
        
        // Refresh dashboard
        this.loadDashboard();
        
        // Redirect to generate new QR after a short delay
        setTimeout(() => {
            this.redirectToGenerateNewQR();
        }, 1500);
    }

    updateTransactionAsExpired() {
        // Find and update the transaction in history to mark as expired
        const transactionIndex = this.transactionHistory.findIndex(t => t.qrId === this.currentQRId);
        if (transactionIndex !== -1) {
            this.transactionHistory[transactionIndex].status = 'EXPIRED';
            console.log('Updated transaction as expired:', this.transactionHistory[transactionIndex]);
        }
    }


    redirectToGenerateNewQR() {
        // Show message and redirect to generate tab
        this.showToast('Redirecting to generate new QR code...', 'info');
        
        // Switch to generate tab
        this.showTab('generate');
        
        // Scroll to the generate section
        setTimeout(() => {
            const generateSection = document.querySelector('#generate .content-header');
            if (generateSection) {
                generateSection.scrollIntoView({ behavior: 'smooth' });
            }
        }, 500);
        
        // Focus on amount input
        setTimeout(() => {
            const amountInput = document.getElementById('amount');
            if (amountInput) {
                amountInput.focus();
                amountInput.select();
            }
        }, 1000);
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

    async deleteQR() {
        if (!this.currentQRId) {
            this.showToast('No active QR code to delete', 'error');
            return;
        }

        try {
            // Record deletion time before deleting
            const deletionTime = new Date().toISOString();
            
            const response = await fetch(`${this.apiBase}/expire/${this.currentQRId}`, {
                method: 'DELETE'
            });

            const result = await response.json();

            if (result.success) {
                // Update transaction history with deletion time
                this.updateTransactionWithDeletionTime(this.currentQRId, deletionTime);
                
                this.showToast('QR code deleted successfully', 'success');
                this.addActivityLog('QR code deleted', `QR ID: ${this.currentQRId}`);
                
                // Clear the QR preview
                this.clearQRPreview();
                this.currentQRId = null;
                
                // Refresh dashboard
                this.loadDashboard();
            } else {
                this.showToast(result.error || 'Failed to delete QR code', 'error');
            }
        } catch (error) {
            console.error('Error deleting QR:', error);
            this.showToast('Network error', 'error');
        }
    }

    openPaymentPage() {
        if (!this.currentQRId) {
            this.showToast('No active QR code to open', 'error');
            return;
        }

        // Create payment approval page URL with QR ID
        const paymentUrl = `payment-approval.html?qrId=${this.currentQRId}`;

        console.log('Opening payment approval page:', paymentUrl);
        
        // Open in new tab
        window.open(paymentUrl, '_blank', 'width=1000,height=800');
        
        this.showToast('Payment approval page opened in new tab', 'success');
    }

    generateUUID() {
        return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
            const r = Math.random() * 16 | 0;
            const v = c == 'x' ? r : (r & 0x3 | 0x8);
            return v.toString(16);
        });
    }

    updateTransactionWithDeletionTime(qrId, deletionTime) {
        // Find and update the transaction in history
        const transactionIndex = this.transactionHistory.findIndex(t => t.qrId === qrId);
        if (transactionIndex !== -1) {
            this.transactionHistory[transactionIndex].deletionTime = deletionTime;
            this.transactionHistory[transactionIndex].status = 'DELETED';
            console.log('Updated transaction with deletion time:', this.transactionHistory[transactionIndex]);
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
        // Enhance transaction with additional metadata
        const enhancedTransaction = {
            ...transaction,
            // Add detailed timestamps
            createdAt: transaction.createdAt || new Date().toISOString(),
            createdAtFormatted: new Date(transaction.createdAt || Date.now()).toLocaleString(),
            createdAtDate: new Date(transaction.createdAt || Date.now()).toLocaleDateString(),
            createdAtTime: new Date(transaction.createdAt || Date.now()).toLocaleTimeString(),
            
            // Add processing metadata
            processingTime: transaction.processingTime || null,
            processingTimeFormatted: transaction.processingTime ? 
                new Date(transaction.processingTime).toLocaleString() : null,
            
            // Add deletion metadata
            deletionTime: transaction.deletionTime || null,
            deletionTimeFormatted: transaction.deletionTime ? 
                new Date(transaction.deletionTime).toLocaleString() : null,
            
            // Add expiration metadata
            expiresAt: transaction.expiresAt || null,
            expiresAtFormatted: transaction.expiresAt ? 
                new Date(transaction.expiresAt).toLocaleString() : null,
            
            // Add duration calculations
            duration: transaction.deletionTime ? 
                new Date(transaction.deletionTime) - new Date(transaction.createdAt) : null,
            durationFormatted: transaction.deletionTime ? 
                this.formatDuration(new Date(transaction.deletionTime) - new Date(transaction.createdAt)) : null,
            
            // Add status metadata
            statusReason: transaction.statusReason || this.getStatusReason(transaction.status),
            statusCategory: this.getStatusCategory(transaction.status),
            
            // Add QR code metadata
            qrIdShort: transaction.qrId ? transaction.qrId.substring(0, 8) + '...' : 'N/A',
            qrIdFull: transaction.qrId || 'N/A',
            
            // Add merchant metadata
            merchantName: transaction.merchantName || 'ZyncPay Merchant',
            merchantId: transaction.merchantId || 'unknown',
            
            // Add payment metadata
            paymentMethod: transaction.paymentMethod || 'QR_CODE',
            paymentLink: transaction.paymentLink || 'N/A',
            
            // Add verification metadata
            verificationStatus: transaction.verificationStatus || 'NOT_VERIFIED',
            verificationTime: transaction.verificationTime || null,
            verificationTimeFormatted: transaction.verificationTime ? 
                new Date(transaction.verificationTime).toLocaleString() : null,
            
            // Add approval metadata
            approvalStatus: transaction.approvalStatus || 'PENDING',
            approvalTime: transaction.approvalTime || null,
            approvalTimeFormatted: transaction.approvalTime ? 
                new Date(transaction.approvalTime).toLocaleString() : null,
            approvedBy: transaction.approvedBy || 'SYSTEM',
            
            // Add technical metadata
            sessionId: transaction.sessionId || 'N/A',
            transactionId: transaction.transactionId || transaction.qrId || 'N/A',
            clientIP: transaction.clientIP || 'N/A',
            userAgent: transaction.userAgent || 'N/A',
            
            // Add financial metadata
            amountFormatted: `${transaction.currency} ${transaction.amount.toFixed(2)}`,
            amountInUSD: this.convertToUSD(transaction.amount, transaction.currency),
            amountInEUR: this.convertToEUR(transaction.amount, transaction.currency),
            amountInINR: this.convertToINR(transaction.amount, transaction.currency),
            
            // Add risk metadata
            riskScore: transaction.riskScore || 0,
            riskLevel: this.getRiskLevel(transaction.riskScore || 0),
            fraudIndicators: transaction.fraudIndicators || [],
            
            // Add location metadata
            location: transaction.location || 'Unknown',
            country: transaction.country || 'Unknown',
            region: transaction.region || 'Unknown',
            
            // Add device metadata
            deviceType: transaction.deviceType || 'Unknown',
            browser: transaction.browser || 'Unknown',
            os: transaction.os || 'Unknown'
        };
        
        this.transactionHistory.unshift(enhancedTransaction);
        this.updateTransactionTable();
    }

    // Helper methods for enhanced transaction data
    formatDuration(milliseconds) {
        const seconds = Math.floor(milliseconds / 1000);
        const minutes = Math.floor(seconds / 60);
        const hours = Math.floor(minutes / 60);
        const days = Math.floor(hours / 24);
        
        if (days > 0) return `${days}d ${hours % 24}h ${minutes % 60}m`;
        if (hours > 0) return `${hours}h ${minutes % 60}m ${seconds % 60}s`;
        if (minutes > 0) return `${minutes}m ${seconds % 60}s`;
        return `${seconds}s`;
    }

    getStatusReason(status) {
        const reasons = {
            'ACTIVE': 'Transaction is active and awaiting payment',
            'COMPLETED': 'Payment has been successfully processed',
            'EXPIRED': 'Transaction has expired due to timeout',
            'CANCELLED': 'Transaction was cancelled by user',
            'FAILED': 'Payment processing failed',
            'DELETED': 'Transaction was manually deleted',
            'PENDING': 'Transaction is pending approval',
            'REJECTED': 'Transaction was rejected'
        };
        return reasons[status] || 'Unknown status';
    }

    getStatusCategory(status) {
        const categories = {
            'ACTIVE': 'IN_PROGRESS',
            'COMPLETED': 'SUCCESS',
            'EXPIRED': 'EXPIRED',
            'CANCELLED': 'CANCELLED',
            'FAILED': 'FAILED',
            'DELETED': 'DELETED',
            'PENDING': 'PENDING',
            'REJECTED': 'REJECTED'
        };
        return categories[status] || 'UNKNOWN';
    }

    getRiskLevel(riskScore) {
        if (riskScore >= 80) return 'HIGH';
        if (riskScore >= 50) return 'MEDIUM';
        if (riskScore >= 20) return 'LOW';
        return 'VERY_LOW';
    }

    convertToUSD(amount, currency) {
        const rates = { 'USD': 1, 'EUR': 1.1, 'INR': 0.012 };
        return (amount * (rates[currency] || 1)).toFixed(2);
    }

    convertToEUR(amount, currency) {
        const rates = { 'USD': 0.91, 'EUR': 1, 'INR': 0.011 };
        return (amount * (rates[currency] || 1)).toFixed(2);
    }

    convertToINR(amount, currency) {
        const rates = { 'USD': 83.5, 'EUR': 91.2, 'INR': 1 };
        return (amount * (rates[currency] || 1)).toFixed(2);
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
                <div class="col">${transaction.creationTime ? new Date(transaction.creationTime).toLocaleString() : 'N/A'}</div>
                <div class="col">${transaction.deletionTime ? new Date(transaction.deletionTime).toLocaleString() : 'N/A'}</div>
            </div>
        `).join('');
    }

    // CSV Export Functions
    exportTransactionsCSV() {
        if (this.transactionHistory.length === 0) {
            this.showToast('No transactions to export', 'error');
            return;
        }

        // Create comprehensive CSV content with all available fields
        const headers = [
            // Basic Transaction Info
            'Transaction ID',
            'QR ID (Full)',
            'QR ID (Short)',
            'Session ID',
            
            // Timestamps
            'Created At (ISO)',
            'Created At (Formatted)',
            'Created Date',
            'Created Time',
            'Expires At (ISO)',
            'Expires At (Formatted)',
            'Processing Time (ISO)',
            'Processing Time (Formatted)',
            'Deletion Time (ISO)',
            'Deletion Time (Formatted)',
            'Verification Time (ISO)',
            'Verification Time (Formatted)',
            'Approval Time (ISO)',
            'Approval Time (Formatted)',
            
            // Duration & Timing
            'Duration (ms)',
            'Duration (Formatted)',
            
            // Financial Information
            'Amount',
            'Currency',
            'Amount Formatted',
            'Amount (USD)',
            'Amount (EUR)',
            'Amount (INR)',
            
            // Status Information
            'Status',
            'Status Reason',
            'Status Category',
            'Verification Status',
            'Approval Status',
            'Approved By',
            
            // Merchant Information
            'Merchant ID',
            'Merchant Name',
            
            // Payment Information
            'Payment Method',
            'Payment Link',
            'Recipient Address',
            
            // Risk & Security
            'Risk Score',
            'Risk Level',
            'Fraud Indicators',
            
            // Location Information
            'Location',
            'Country',
            'Region',
            
            // Technical Information
            'Client IP',
            'User Agent',
            'Device Type',
            'Browser',
            'Operating System'
        ];

        const csvContent = [
            headers.join(','),
            ...this.transactionHistory.map(transaction => [
                // Basic Transaction Info
                `"${transaction.transactionId}"`,
                `"${transaction.qrIdFull}"`,
                `"${transaction.qrIdShort}"`,
                `"${transaction.sessionId}"`,
                
                // Timestamps
                `"${transaction.createdAt}"`,
                `"${transaction.createdAtFormatted}"`,
                `"${transaction.createdAtDate}"`,
                `"${transaction.createdAtTime}"`,
                `"${transaction.expiresAt || 'N/A'}"`,
                `"${transaction.expiresAtFormatted || 'N/A'}"`,
                `"${transaction.processingTime || 'N/A'}"`,
                `"${transaction.processingTimeFormatted || 'N/A'}"`,
                `"${transaction.deletionTime || 'N/A'}"`,
                `"${transaction.deletionTimeFormatted || 'N/A'}"`,
                `"${transaction.verificationTime || 'N/A'}"`,
                `"${transaction.verificationTimeFormatted || 'N/A'}"`,
                `"${transaction.approvalTime || 'N/A'}"`,
                `"${transaction.approvalTimeFormatted || 'N/A'}"`,
                
                // Duration & Timing
                `"${transaction.duration || 'N/A'}"`,
                `"${transaction.durationFormatted || 'N/A'}"`,
                
                // Financial Information
                `"${transaction.amount}"`,
                `"${transaction.currency}"`,
                `"${transaction.amountFormatted}"`,
                `"${transaction.amountInUSD}"`,
                `"${transaction.amountInEUR}"`,
                `"${transaction.amountInINR}"`,
                
                // Status Information
                `"${transaction.status}"`,
                `"${transaction.statusReason}"`,
                `"${transaction.statusCategory}"`,
                `"${transaction.verificationStatus}"`,
                `"${transaction.approvalStatus}"`,
                `"${transaction.approvedBy}"`,
                
                // Merchant Information
                `"${transaction.merchantId}"`,
                `"${transaction.merchantName}"`,
                
                // Payment Information
                `"${transaction.paymentMethod}"`,
                `"${transaction.paymentLink}"`,
                `"${transaction.recipientAddress || 'N/A'}"`,
                
                // Risk & Security
                `"${transaction.riskScore}"`,
                `"${transaction.riskLevel}"`,
                `"${transaction.fraudIndicators.join('; ')}"`,
                
                // Location Information
                `"${transaction.location}"`,
                `"${transaction.country}"`,
                `"${transaction.region}"`,
                
                // Technical Information
                `"${transaction.clientIP}"`,
                `"${transaction.userAgent}"`,
                `"${transaction.deviceType}"`,
                `"${transaction.browser}"`,
                `"${transaction.os}"`
            ].join(','))
        ].join('\n');

        // Create and download file
        const timestamp = new Date().toISOString().split('T')[0];
        const filename = `transaction-history-detailed-${timestamp}.csv`;
        
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        
        if (link.download !== undefined) {
            const url = URL.createObjectURL(blob);
            link.setAttribute('href', url);
            link.setAttribute('download', filename);
            link.style.visibility = 'hidden';
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            URL.revokeObjectURL(url);
        }

        this.showToast(`Exported ${this.transactionHistory.length} detailed transactions to CSV`, 'success');
    }

    exportAllDataCSV() {
        const csvContent = this.generateAllDataCSV();
        this.downloadCSV(csvContent, 'zyncpay-complete-data.csv');
        this.showToast('Complete data exported successfully!', 'success');
    }

    generateTransactionsCSV() {
        const headers = ['Time', 'Amount', 'Currency', 'Status', 'QR ID', 'Creation Time', 'Deletion Time', 'Date'];
        const rows = this.transactionHistory.map(transaction => [
            transaction.time,
            transaction.amount,
            transaction.currency,
            transaction.status,
            transaction.qrId,
            transaction.creationTime || 'N/A',
            transaction.deletionTime || 'N/A',
            new Date().toLocaleDateString()
        ]);

        return [headers, ...rows].map(row => 
            row.map(field => `"${field}"`).join(',')
        ).join('\n');
    }

    generateAllDataCSV() {
        const headers = ['Time', 'Amount', 'Currency', 'Status', 'QR ID', 'Creation Time', 'Deletion Time', 'Date', 'Merchant ID', 'Recipient Address'];
        const rows = this.transactionHistory.map(transaction => [
            transaction.time,
            transaction.amount,
            transaction.currency,
            transaction.status,
            transaction.qrId,
            transaction.creationTime || 'N/A',
            transaction.deletionTime || 'N/A',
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

        const timestamp = new Date();
        const timeString = timestamp.toLocaleTimeString();
        const dateString = timestamp.toLocaleDateString();
        
        // Create log entry for display
        const logEntry = document.createElement('div');
        logEntry.className = 'log-entry';
        logEntry.innerHTML = `
            <span class="log-time">${timeString}</span>
            <span class="log-message">
                <strong>${qrId.substring(0, 8)}...</strong> - ${status}: ${details}
            </span>
        `;

        logContent.insertBefore(logEntry, logContent.firstChild);

        // Store log data for CSV export
        const logData = {
            timestamp: timestamp.toISOString(),
            date: dateString,
            time: timeString,
            qrId: qrId,
            qrIdShort: qrId.substring(0, 8) + '...',
            status: status,
            details: details,
            onChainStatus: this.extractOnChainStatus(details),
            localStatus: this.extractLocalStatus(details)
        };
        
        this.verificationLogs.unshift(logData); // Add to beginning

        // Keep only last 100 entries in memory
        if (this.verificationLogs.length > 100) {
            this.verificationLogs = this.verificationLogs.slice(0, 100);
        }

        // Keep only last 50 entries in DOM
        while (logContent.children.length > 50) {
            logContent.removeChild(logContent.lastChild);
        }
    }

    extractOnChainStatus(details) {
        const match = details.match(/On-chain:\s*([^,]+)/);
        return match ? match[1].trim() : 'Unknown';
    }

    extractLocalStatus(details) {
        const match = details.match(/Local:\s*([^,]+)/);
        return match ? match[1].trim() : 'Unknown';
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
        
        // Clear stored logs for CSV export
        this.verificationLogs = [];
        
        this.showToast('Verification log cleared', 'success');
    }

    exportVerificationLogsToCSV() {
        if (this.verificationLogs.length === 0) {
            this.showToast('No verification logs to export', 'warning');
            return;
        }

        // Create CSV content
        const headers = [
            'Timestamp',
            'Date',
            'Time',
            'QR ID',
            'QR ID (Short)',
            'Status',
            'On-Chain Status',
            'Local Status',
            'Details'
        ];

        const csvContent = [
            headers.join(','),
            ...this.verificationLogs.map(log => [
                `"${log.timestamp}"`,
                `"${log.date}"`,
                `"${log.time}"`,
                `"${log.qrId}"`,
                `"${log.qrIdShort}"`,
                `"${log.status}"`,
                `"${log.onChainStatus}"`,
                `"${log.localStatus}"`,
                `"${log.details.replace(/"/g, '""')}"` // Escape quotes in details
            ].join(','))
        ].join('\n');

        // Create and download file
        const timestamp = new Date().toISOString().split('T')[0];
        const filename = `verification-logs-${timestamp}.csv`;
        
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        
        if (link.download !== undefined) {
            const url = URL.createObjectURL(blob);
            link.setAttribute('href', url);
            link.setAttribute('download', filename);
            link.style.visibility = 'hidden';
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            URL.revokeObjectURL(url);
        }

        this.showToast(`Exported ${this.verificationLogs.length} verification logs to CSV`, 'success');
    }

    async exportVerificationLogsFromBackend() {
        try {
            const response = await fetch('/api/qr/verification-logs/csv');
            
            if (!response.ok) {
                throw new Error('Failed to fetch verification logs from backend');
            }
            
            const csvContent = await response.text();
            const timestamp = new Date().toISOString().split('T')[0];
            const filename = `verification-logs-backend-${timestamp}.csv`;
            
            const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
            const link = document.createElement('a');
            
            if (link.download !== undefined) {
                const url = URL.createObjectURL(blob);
                link.setAttribute('href', url);
                link.setAttribute('download', filename);
                link.style.visibility = 'hidden';
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);
                URL.revokeObjectURL(url);
            }
            
            this.showToast('Exported verification logs from backend to CSV', 'success');
        } catch (error) {
            console.error('Error exporting verification logs from backend:', error);
            this.showToast('Failed to export verification logs from backend', 'error');
        }
    }

    exportVerificationReport() {
        // Generate CSV report
        const timestamp = new Date().toISOString().split('T')[0];
        const filename = `verification-report-${timestamp}.csv`;
        
        const csvContent = 'QR ID,Status,On-Chain Status,Local Status,Synced,Timestamp\n';
        
        this.downloadCSV(csvContent, filename);
        this.showToast('Verification report exported', 'success');
    }

    // AI Chat Risk Simulation Methods
    async sendChatMessage() {
        const input = document.getElementById('chat-input');
        const message = input.value.trim();
        
        if (!message) return;

        // Add user message to chat
        this.addChatMessage(message, 'user');
        input.value = '';

        // Show typing indicator
        this.showTypingIndicator();

        // Simulate AI processing time
        setTimeout(() => {
            this.hideTypingIndicator();
            
            // Generate AI response locally
            const aiResponse = this.generateAIResponse(message);
            this.addChatMessage(aiResponse, 'ai');
        }, 1500 + Math.random() * 1000); // 1.5-2.5 seconds delay
    }

    addChatMessage(text, sender) {
        const chatMessages = document.getElementById('chat-messages');
        const messageDiv = document.createElement('div');
        messageDiv.className = `message ${sender}-message`;
        
        const time = new Date().toLocaleTimeString();
        const senderName = sender === 'ai' ? 'AI Risk Analyst' : 'You';
        const avatarIcon = sender === 'ai' ? 'fas fa-robot' : 'fas fa-user';
        
        messageDiv.innerHTML = `
            <div class="message-avatar">
                <i class="${avatarIcon}"></i>
            </div>
            <div class="message-content">
                <div class="message-header">
                    <span class="message-sender">${senderName}</span>
                    <span class="message-time">${time}</span>
                </div>
                <div class="message-text">${text}</div>
            </div>
        `;
        
        chatMessages.appendChild(messageDiv);
        
        // Smooth scroll to bottom
        setTimeout(() => {
            chatMessages.scrollTo({
                top: chatMessages.scrollHeight,
                behavior: 'smooth'
            });
        }, 100);
    }

    showTypingIndicator() {
        const chatMessages = document.getElementById('chat-messages');
        const typingDiv = document.createElement('div');
        typingDiv.className = 'message ai-message typing-indicator';
        typingDiv.id = 'typing-indicator';
        
        typingDiv.innerHTML = `
            <div class="message-avatar">
                <i class="fas fa-robot"></i>
            </div>
            <div class="message-content">
                <div class="message-header">
                    <span class="message-sender">AI Risk Analyst</span>
                    <span class="message-time">Typing...</span>
                </div>
                <div class="message-text">
                    <div class="typing-dots">
                        <span></span>
                        <span></span>
                        <span></span>
                    </div>
                </div>
            </div>
        `;
        
        chatMessages.appendChild(typingDiv);
        
        // Smooth scroll to bottom
        setTimeout(() => {
            chatMessages.scrollTo({
                top: chatMessages.scrollHeight,
                behavior: 'smooth'
            });
        }, 100);
    }

    hideTypingIndicator() {
        const typingIndicator = document.getElementById('typing-indicator');
        if (typingIndicator) {
            typingIndicator.remove();
        }
    }

    generateAIResponse(userMessage) {
        const message = userMessage.toLowerCase();
        
        if (message.includes('analyze') || message.includes('pattern')) {
            const avgAmount = (Math.random() * 200 + 50).toFixed(2);
            const successRate = Math.floor(Math.random() * 20 + 80);
            const riskLevel = Math.random() > 0.5 ? 'Medium' : 'Low';
            
            return `Based on your transaction patterns, I've identified several key insights:

📊 **Transaction Analysis:**
• Average transaction amount: €${avgAmount}
• Success rate: ${successRate}%
• Risk level: ${riskLevel}

🔍 **Pattern Recognition:**
• Peak transaction times: 2-4 PM, 7-9 PM
• Most successful currency: EUR (92% success rate)
• Risk factors: High-value transactions after 10 PM

💡 **Recommendations:**
• Consider implementing time-based risk scoring
• Optimize payment flow for peak hours
• Add additional verification for high-value transactions`;
        }
        
        if (message.includes('fraud') || message.includes('simulation')) {
            const fraudProb = Math.floor(Math.random() * 15) + 5;
            const riskScore = Math.floor(Math.random() * 30) + 10;
            const confidence = Math.floor(Math.random() * 20) + 80;
            
            return `🚨 **Fraud Risk Simulation Results:**

**Current Risk Assessment:**
• Fraud probability: ${fraudProb}%
• Risk score: ${riskScore}/100
• Confidence level: ${confidence}%

**Simulated Scenarios:**
1. **Card Testing Attack**: ${Math.floor(Math.random() * 10) + 10}% probability
2. **Account Takeover**: ${Math.floor(Math.random() * 8) + 5}% probability  
3. **Friendly Fraud**: ${Math.floor(Math.random() * 10) + 8}% probability
4. **Synthetic Identity**: ${Math.floor(Math.random() * 5) + 3}% probability
5. **Chargeback Fraud**: ${Math.floor(Math.random() * 8) + 5}% probability

**Protection Recommendations:**
• Implement velocity checks (max 3 transactions/hour)
• Add device fingerprinting and behavioral analysis
• Enable 3D Secure for transactions >€100
• Monitor for unusual spending patterns
• Implement machine learning fraud detection
• Add geolocation verification for high-risk areas

**Risk Mitigation Strategies:**
• Real-time transaction monitoring
• Automated risk scoring
• Manual review for high-risk transactions
• Customer verification for suspicious activity`;
        }
        
        if (message.includes('optimize') || message.includes('success')) {
            const conversionRate = Math.floor(Math.random() * 10) + 85;
            const processingTime = Math.floor(Math.random() * 2) + 3;
            const satisfaction = Math.floor(Math.random() * 15) + 85;
            
            return `🚀 **Payment Optimization Strategy:**

**Current Performance:**
• Conversion rate: ${conversionRate}%
• Average processing time: ${processingTime}s
• Customer satisfaction: ${satisfaction}%

**Optimization Opportunities:**
1. **Payment Method Diversification**
   - Add digital wallets (Apple Pay, Google Pay)
   - Implement BNPL options (Klarna, Afterpay)
   - Support cryptocurrency payments
   - Add bank transfers and SEPA

2. **UX Improvements**
   - Reduce form fields by 40%
   - Add progress indicators
   - Implement one-click payments
   - Mobile-optimized checkout

3. **Risk Management**
   - Dynamic fraud scoring
   - Real-time risk assessment
   - Automated decision making
   - Machine learning models

**Expected Results:**
• +15% conversion rate improvement
• -30% fraud losses
• +25% customer satisfaction
• -20% processing time

**Implementation Timeline:**
• Phase 1: UX improvements (2-4 weeks)
• Phase 2: Payment diversification (4-6 weeks)
• Phase 3: Advanced risk management (6-8 weeks)`;
        }
        
        if (message.includes('chargeback') || message.includes('dispute')) {
            return `💳 **Chargeback Risk Analysis:**

**Current Chargeback Metrics:**
• Chargeback rate: ${(Math.random() * 0.5 + 0.3).toFixed(2)}%
• Dispute resolution time: ${Math.floor(Math.random() * 10) + 5} days
• Win rate: ${Math.floor(Math.random() * 20) + 70}%

**Common Chargeback Reasons:**
1. **Fraudulent Transactions** (45%)
2. **Product/Service Not Received** (25%)
3. **Unauthorized Transaction** (20%)
4. **Duplicate Processing** (10%)

**Prevention Strategies:**
• Clear transaction descriptors
• Immediate order confirmation emails
• Customer service contact information
• Detailed transaction records
• Proactive customer communication

**Dispute Management:**
• Automated response system
• Evidence collection automation
• Representment optimization
• Customer education programs`;
        }
        
        if (message.includes('compliance') || message.includes('regulation')) {
            return `⚖️ **Compliance & Regulatory Analysis:**

**Key Regulations:**
• **PCI DSS**: Payment card data security
• **GDPR**: Data protection and privacy
• **PSD2**: Strong customer authentication
• **AML/KYC**: Anti-money laundering

**Compliance Status:**
• PCI DSS Level 1: ✅ Compliant
• GDPR: ✅ Compliant
• PSD2 SCA: ✅ Implemented
• AML Monitoring: ✅ Active

**Risk Areas:**
• Data retention policies
• Cross-border transactions
• Cryptocurrency regulations
• Emerging payment methods

**Recommendations:**
• Regular compliance audits
• Staff training programs
• Automated compliance monitoring
• Legal consultation for new features`;
        }
        
        return `I understand you're asking about "${userMessage}". As your AI Risk Analyst, I can help you with:

🔍 **Risk Assessment**: Analyze transaction patterns and identify potential risks
🛡️ **Fraud Detection**: Simulate fraud scenarios and protection strategies  
📈 **Optimization**: Improve payment success rates and user experience
📊 **Analytics**: Deep dive into transaction data and trends
💳 **Chargebacks**: Analyze and prevent payment disputes
⚖️ **Compliance**: Navigate regulatory requirements

Try asking me about specific scenarios like:
• "What if we increase transaction limits?"
• "How can we reduce chargebacks?"
• "Analyze our fraud patterns"
• "Optimize our payment flow"`;
    }

    clearAIChat() {
        const chatMessages = document.getElementById('chat-messages');
        chatMessages.innerHTML = `
            <div class="message ai-message">
                <div class="message-avatar">
                    <i class="fas fa-robot"></i>
                </div>
                <div class="message-content">
                    <div class="message-header">
                        <span class="message-sender">AI Risk Analyst</span>
                        <span class="message-time">Just now</span>
                    </div>
                    <div class="message-text">
                        Chat cleared! I'm ready to help you with risk analysis, fraud simulation, and payment optimization. 
                        What would you like to explore?
                    </div>
                </div>
            </div>
        `;
        this.showToast('Chat cleared', 'success');
    }

    startNewSimulation() {
        this.clearAIChat();
        this.addChatMessage('Starting new risk simulation session...', 'ai');
        this.addChatMessage('I\'m ready to help you simulate various payment scenarios, assess risks, and optimize your payment strategy. What specific scenario would you like to explore?', 'ai');
    }

    initializeAIChat() {
        // Initialize AI chat if not already done
        const chatMessages = document.getElementById('chat-messages');
        if (chatMessages && chatMessages.children.length <= 1) {
            // Chat is already initialized with welcome message
            console.log('AI Chat initialized');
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

    // UPI Payment Methods
    async handleUPIPaymentSubmit(e) {
        e.preventDefault();
        console.log('UPI form submitted');
        
        const formData = new FormData(e.target);
        const paymentData = {
            merchantName: formData.get('merchantName'),
            amount: parseFloat(formData.get('amount')),
            currency: formData.get('currency'),
            businessType: formData.get('businessType')
        };

        console.log('Form data extracted:', paymentData);

        // Validate required fields
        if (!paymentData.merchantName || !paymentData.amount || !paymentData.currency) {
            this.showToast('Please fill in all required fields', 'error');
            return;
        }

        if (isNaN(paymentData.amount) || paymentData.amount <= 0) {
            this.showToast('Please enter a valid amount', 'error');
            return;
        }

        try {
            this.showLoading(true);
            await this.generateUPIPayment(paymentData);
        } catch (error) {
            console.error('Error generating UPI payment:', error);
            this.showToast('Failed to generate UPI payment: ' + error.message, 'error');
        } finally {
            this.showLoading(false);
        }
    }

    async generateUPIPayment(paymentData) {
        try {
            console.log('Generating UPI payment with data:', paymentData);
            console.log('API Base URL:', this.upiApiBase);
            
            const response = await fetch(`${this.upiApiBase}/generate`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    merchantId: this.merchantId,
                    merchantName: paymentData.merchantName,
                    amount: paymentData.amount,
                    currency: paymentData.currency
                })
            });

            console.log('Response status:', response.status);
            const result = await response.json();
            console.log('Response data:', result);

            if (result.success) {
                this.currentUPISession = result.data;
                this.displayUPIPayment(result.data);
                this.startUPITimer();
                this.showToast('UPI payment generated successfully!', 'success');
            } else {
                throw new Error(result.error || 'Failed to generate UPI payment');
            }
        } catch (error) {
            console.error('Error generating UPI payment:', error);
            throw error;
        }
    }

    displayUPIPayment(paymentData) {
        // Show payment display
        document.getElementById('upi-payment-display').style.display = 'block';
        
        // Update payment details
        document.getElementById('upi-merchant-display').textContent = paymentData.merchantName;
        document.getElementById('upi-business-display').textContent = 'Business';
        document.getElementById('upi-amount-display').textContent = paymentData.amount.toFixed(2);
        document.getElementById('upi-currency-display').textContent = paymentData.currency;
        
        // Update currency symbol
        const currencySymbols = {
            'INR': '₹',
            'USD': '$',
            'EUR': '€'
        };
        document.getElementById('upi-currency-symbol').textContent = 
            currencySymbols[paymentData.currency] || '₹';
        
        // Display QR code
        const qrCodeImg = document.getElementById('upi-qr-code');
        const qrPlaceholder = document.getElementById('upi-qr-placeholder');
        
        if (paymentData.qrCodeDataURL) {
            qrCodeImg.src = paymentData.qrCodeDataURL;
            qrCodeImg.style.display = 'block';
            qrPlaceholder.style.display = 'none';
        }
        
        // Update payment link
        document.getElementById('upi-payment-link').value = paymentData.upiUrl;
        
        // Scroll to payment display
        document.getElementById('upi-payment-display').scrollIntoView({ 
            behavior: 'smooth' 
        });
    }

    startUPITimer() {
        if (this.upiTimer) {
            clearInterval(this.upiTimer);
        }
        
        let timeRemaining = 30;
        const timerElement = document.getElementById('upi-timer-text');
        
        this.upiTimer = setInterval(() => {
            timeRemaining--;
            timerElement.textContent = `${timeRemaining} seconds remaining`;
            
            if (timeRemaining <= 0) {
                this.expireUPIPayment();
            }
        }, 1000);
    }

    downloadUPIQR() {
        if (!this.currentUPISession?.qrCodeDataURL) {
            this.showToast('No QR code available', 'error');
            return;
        }
        
        const link = document.createElement('a');
        link.href = this.currentUPISession.qrCodeDataURL;
        link.download = `upi-qr-${this.currentUPISession.transactionId}.png`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        
        this.showToast('QR code downloaded', 'success');
    }

    copyUPILink() {
        const linkInput = document.getElementById('upi-payment-link');
        linkInput.select();
        document.execCommand('copy');
        this.showToast('Payment link copied to clipboard', 'success');
    }

    openPaymentPage() {
        if (!this.currentUPISession?.upiUrl) {
            this.showToast('No payment link available', 'error');
            return;
        }
        
        window.open(this.currentUPISession.upiUrl, '_blank');
    }

    expireUPIPayment() {
        if (this.upiTimer) {
            clearInterval(this.upiTimer);
            this.upiTimer = null;
        }
        
        document.getElementById('upi-timer-text').textContent = 'Payment expired';
        document.getElementById('upi-payment-timer').style.background = '#dc3545';
        
        this.showToast('UPI payment has expired', 'warning');
    }

    generateNewUPI() {
        // Hide current payment display
        document.getElementById('upi-payment-display').style.display = 'none';
        
        // Reset form
        document.getElementById('upi-payment-form').reset();
        
        // Clear current session
        this.currentUPISession = null;
        
        if (this.upiTimer) {
            clearInterval(this.upiTimer);
            this.upiTimer = null;
        }
        
        this.showToast('Ready to generate new UPI payment', 'info');
    }

    async loadUPITransactions() {
        try {
            console.log('Loading UPI transactions for merchant:', this.merchantId);
            const response = await fetch(`${this.upiApiBase}/merchant/${this.merchantId}/transactions`);
            console.log('UPI transactions response status:', response.status);
            
            const result = await response.json();
            console.log('UPI transactions result:', result);
            
            if (result.success) {
                this.displayUPITransactions(result.data.transactions);
                this.updateUPIStats(result.data.statistics);
            } else {
                console.log('UPI transactions failed:', result.error);
                // Don't show error toast for empty transactions, just show empty state
                if (result.error && !result.error.includes('not found')) {
                    this.showToast('Failed to load UPI transactions', 'error');
                }
            }
        } catch (error) {
            console.error('Error loading UPI transactions:', error);
            // Don't show error toast for network issues, just log
            console.log('UPI transactions will show empty state');
        }
    }

    displayUPITransactions(transactions) {
        const container = document.getElementById('upi-transactions-list');
        
        if (transactions.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <div class="empty-icon">
                        <i class="fas fa-mobile-alt"></i>
                    </div>
                    <h3>No UPI Transactions</h3>
                    <p>Generate your first UPI payment to see transactions here</p>
                </div>
            `;
            return;
        }
        
        container.innerHTML = transactions.map(transaction => `
            <div class="upi-transaction-item">
                <div class="transaction-info">
                    <div class="transaction-id">${transaction.transactionId}</div>
                    <div class="transaction-details">
                        <span class="amount">${transaction.currency} ${transaction.amount.toFixed(2)}</span>
                        <span class="status status-${transaction.status.toLowerCase()}">${transaction.status}</span>
                    </div>
                </div>
                <div class="transaction-actions">
                    <button class="btn btn-outline btn-sm" onclick="app.viewUPITransaction('${transaction.transactionId}')">
                        <i class="fas fa-eye"></i>
                        View
                    </button>
                </div>
            </div>
        `).join('');
    }

    updateUPIStats(stats) {
        document.getElementById('upi-active-payments').textContent = stats.pending;
        document.getElementById('upi-completed-payments').textContent = stats.completed;
        
        const currencySymbols = {
            'INR': '₹',
            'USD': '$',
            'EUR': '€'
        };
        
        const symbol = currencySymbols['INR'] || '₹'; // Default to INR for now
        document.getElementById('upi-total-amount').textContent = `${symbol}${stats.totalAmount.toFixed(2)}`;
    }

    async exportUPITransactions() {
        try {
            const response = await fetch(`${this.upiApiBase}/merchant/${this.merchantId}/transactions`);
            const result = await response.json();
            
            if (result.success) {
                this.downloadUPITransactionsCSV(result.data.transactions);
            }
        } catch (error) {
            console.error('Error exporting UPI transactions:', error);
            this.showToast('Failed to export UPI transactions', 'error');
        }
    }

    downloadUPITransactionsCSV(transactions) {
        if (transactions.length === 0) {
            this.showToast('No UPI transactions to export', 'warning');
            return;
        }

        // Create comprehensive UPI transaction CSV
        const headers = [
            // Basic Transaction Info
            'Transaction ID',
            'Session ID',
            'Payment Reference',
            'UTR Number',
            
            // Timestamps
            'Created At (ISO)',
            'Created At (Formatted)',
            'Created Date',
            'Created Time',
            'Expires At (ISO)',
            'Expires At (Formatted)',
            'Processed At (ISO)',
            'Processed At (Formatted)',
            'Updated At (ISO)',
            'Updated At (Formatted)',
            
            // Duration & Timing
            'Duration (ms)',
            'Duration (Formatted)',
            'Processing Time (ms)',
            'Processing Time (Formatted)',
            
            // Financial Information
            'Amount',
            'Currency',
            'Amount Formatted',
            'Amount (USD)',
            'Amount (EUR)',
            'Amount (INR)',
            'Processing Fee',
            'Net Amount',
            
            // Status Information
            'Status',
            'Status Reason',
            'Status Category',
            'Payment Status',
            'Verification Status',
            
            // Merchant Information
            'Merchant ID',
            'Merchant Name',
            'Merchant UPI ID',
            'Business Type',
            
            // Customer Information
            'Customer Name',
            'Customer Phone',
            'Customer Email',
            'Customer UPI ID',
            
            // Payment Information
            'Payment Method',
            'Payment Gateway',
            'Payment Link',
            'UPI Payment URL',
            
            // Risk & Security
            'Risk Score',
            'Risk Level',
            'Fraud Indicators',
            'Security Checks',
            
            // Location Information
            'Customer Location',
            'Customer Country',
            'Customer Region',
            'Merchant Location',
            
            // Technical Information
            'Device Type',
            'Browser',
            'Operating System',
            'App Version',
            'SDK Version',
            
            // Additional Metadata
            'Transaction Type',
            'Payment Category',
            'Refund Status',
            'Refund Amount',
            'Refund Reason',
            'Notes',
            'Tags'
        ];

        const csvContent = [
            headers.join(','),
            ...transactions.map(transaction => [
                // Basic Transaction Info
                `"${transaction.transactionId || transaction.sessionId}"`,
                `"${transaction.sessionId}"`,
                `"${transaction.paymentDetails?.paymentRef || 'N/A'}"`,
                `"${transaction.paymentDetails?.utrNumber || 'N/A'}"`,
                
                // Timestamps
                `"${transaction.createdAt}"`,
                `"${new Date(transaction.createdAt).toLocaleString()}"`,
                `"${new Date(transaction.createdAt).toLocaleDateString()}"`,
                `"${new Date(transaction.createdAt).toLocaleTimeString()}"`,
                `"${transaction.expiresAt || 'N/A'}"`,
                `"${transaction.expiresAt ? new Date(transaction.expiresAt).toLocaleString() : 'N/A'}"`,
                `"${transaction.processedAt || 'N/A'}"`,
                `"${transaction.processedAt ? new Date(transaction.processedAt).toLocaleString() : 'N/A'}"`,
                `"${transaction.updatedAt || 'N/A'}"`,
                `"${transaction.updatedAt ? new Date(transaction.updatedAt).toLocaleString() : 'N/A'}"`,
                
                // Duration & Timing
                `"${transaction.processedAt ? new Date(transaction.processedAt) - new Date(transaction.createdAt) : 'N/A'}"`,
                `"${transaction.processedAt ? this.formatDuration(new Date(transaction.processedAt) - new Date(transaction.createdAt)) : 'N/A'}"`,
                `"${transaction.processingTime || 'N/A'}"`,
                `"${transaction.processingTime ? this.formatDuration(transaction.processingTime) : 'N/A'}"`,
                
                // Financial Information
                `"${transaction.amount}"`,
                `"${transaction.currency}"`,
                `"${transaction.currency} ${transaction.amount.toFixed(2)}"`,
                `"${this.convertToUSD(transaction.amount, transaction.currency)}"`,
                `"${this.convertToEUR(transaction.amount, transaction.currency)}"`,
                `"${this.convertToINR(transaction.amount, transaction.currency)}"`,
                `"${transaction.processingFee || 0}"`,
                `"${transaction.netAmount || transaction.amount}"`,
                
                // Status Information
                `"${transaction.status}"`,
                `"${this.getStatusReason(transaction.status)}"`,
                `"${this.getStatusCategory(transaction.status)}"`,
                `"${transaction.paymentStatus || transaction.status}"`,
                `"${transaction.verificationStatus || 'NOT_VERIFIED'}"`,
                
                // Merchant Information
                `"${transaction.merchantId}"`,
                `"${transaction.merchantName}"`,
                `"${transaction.merchantUPIId || 'N/A'}"`,
                `"${transaction.businessType || 'N/A'}"`,
                
                // Customer Information
                `"${transaction.customerInfo?.name || 'N/A'}"`,
                `"${transaction.customerInfo?.phone || 'N/A'}"`,
                `"${transaction.customerInfo?.email || 'N/A'}"`,
                `"${transaction.customerInfo?.upiId || 'N/A'}"`,
                
                // Payment Information
                `"${transaction.paymentMethod || 'UPI'}"`,
                `"${transaction.paymentGateway || 'ZyncPay'}"`,
                `"${transaction.paymentLink || 'N/A'}"`,
                `"${transaction.upiPaymentUrl || 'N/A'}"`,
                
                // Risk & Security
                `"${transaction.riskScore || 0}"`,
                `"${this.getRiskLevel(transaction.riskScore || 0)}"`,
                `"${transaction.fraudIndicators?.join('; ') || 'N/A'}"`,
                `"${transaction.securityChecks?.join('; ') || 'N/A'}"`,
                
                // Location Information
                `"${transaction.customerLocation || 'Unknown'}"`,
                `"${transaction.customerCountry || 'Unknown'}"`,
                `"${transaction.customerRegion || 'Unknown'}"`,
                `"${transaction.merchantLocation || 'Unknown'}"`,
                
                // Technical Information
                `"${transaction.deviceType || 'Unknown'}"`,
                `"${transaction.browser || 'Unknown'}"`,
                `"${transaction.os || 'Unknown'}"`,
                `"${transaction.appVersion || 'N/A'}"`,
                `"${transaction.sdkVersion || 'N/A'}"`,
                
                // Additional Metadata
                `"${transaction.transactionType || 'PAYMENT'}"`,
                `"${transaction.paymentCategory || 'GENERAL'}"`,
                `"${transaction.refundStatus || 'NONE'}"`,
                `"${transaction.refundAmount || 0}"`,
                `"${transaction.refundReason || 'N/A'}"`,
                `"${transaction.notes || 'N/A'}"`,
                `"${transaction.tags?.join('; ') || 'N/A'}"`
            ].join(','))
        ].join('\n');

        // Create and download file
        const timestamp = new Date().toISOString().split('T')[0];
        const filename = `upi-transactions-detailed-${timestamp}.csv`;
        
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        
        if (link.download !== undefined) {
        const url = URL.createObjectURL(blob);
            link.setAttribute('href', url);
            link.setAttribute('download', filename);
            link.style.visibility = 'hidden';
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
        URL.revokeObjectURL(url);
        }
        
        this.showToast(`Exported ${transactions.length} detailed UPI transactions to CSV`, 'success');
    }

    viewUPITransaction(transactionId) {
        this.showToast(`Viewing transaction: ${transactionId}`, 'info');
        // Add more detailed transaction view if needed
    }

    testUPIPayment() {
        console.log('Testing UPI payment with sample data');
        
        const testData = {
            merchantName: 'Test Merchant',
            amount: 100,
            currency: 'INR',
            businessType: 'Retail'
        };
        
        // Fill the form with test data
        document.getElementById('upi-merchant-name').value = testData.merchantName;
        document.getElementById('upi-amount').value = testData.amount;
        document.getElementById('upi-currency').value = testData.currency;
        document.getElementById('upi-business-type').value = testData.businessType;
        
        // Generate the payment
        this.generateUPIPayment(testData).catch(error => {
            console.error('Test UPI payment failed:', error);
            this.showToast('Test UPI payment failed: ' + error.message, 'error');
        });
    }

    generateRandomSolanaAddress() {
        // Generate a random Solana address (base58 encoded, 32 bytes)
        // Solana addresses are 32 bytes encoded in base58
        const chars = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
        let result = '';
        
        // Generate a random address of length 32-44 characters (typical Solana address length)
        const length = 32 + Math.floor(Math.random() * 13); // 32-44 characters
        
        for (let i = 0; i < length; i++) {
            result += chars.charAt(Math.floor(Math.random() * chars.length));
        }
        
        console.log('Generated random Solana address:', result);
        return result;
    }

    initializeRecipientAddress() {
        // Generate initial random address for the form
        const initialAddress = this.generateRandomSolanaAddress();
        const recipientInput = document.getElementById('recipient-address');
        if (recipientInput) {
            recipientInput.value = initialAddress;
            console.log('Initial recipient address set:', initialAddress);
        }
    }

    attachUPIEventListeners() {
        console.log('Attaching UPI event listeners');
        
        // Attach form submit listener
        const upiForm = document.getElementById('upi-payment-form');
        if (upiForm && !upiForm.hasAttribute('data-listener-attached')) {
            upiForm.addEventListener('submit', (e) => this.handleUPIPaymentSubmit(e));
            upiForm.setAttribute('data-listener-attached', 'true');
            console.log('UPI form event listener attached');
        }
        
        // Attach other UPI button listeners
        const upiButtons = [
            'download-upi-qr',
            'copy-upi-link', 
            'open-payment-page',
            'expire-upi-payment',
            'generate-new-upi',
            'refresh-upi-transactions',
            'export-upi-transactions'
        ];
        
        upiButtons.forEach(buttonId => {
            const button = document.getElementById(buttonId);
            if (button && !button.hasAttribute('data-listener-attached')) {
                switch(buttonId) {
                    case 'download-upi-qr':
                        button.addEventListener('click', () => this.downloadUPIQR());
                        break;
                    case 'copy-upi-link':
                        button.addEventListener('click', () => this.copyUPILink());
                        break;
                    case 'open-payment-page':
                        button.addEventListener('click', () => this.openPaymentPage());
                        break;
                    case 'expire-upi-payment':
                        button.addEventListener('click', () => this.expireUPIPayment());
                        break;
                    case 'generate-new-upi':
                        button.addEventListener('click', () => this.generateNewUPI());
                        break;
                    case 'refresh-upi-transactions':
                        button.addEventListener('click', () => this.loadUPITransactions());
                        break;
                    case 'export-upi-transactions':
                        button.addEventListener('click', () => this.exportUPITransactions());
                        break;
                }
                button.setAttribute('data-listener-attached', 'true');
                console.log(`UPI button ${buttonId} event listener attached`);
            }
        });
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

function openPaymentPage() {
    app.openPaymentPage();
}

function deleteQR() {
    app.deleteQR();
}

function generateNewQR() {
    app.redirectToGenerateNewQR();
}

// Initialize app when DOM is loaded
let app;
document.addEventListener('DOMContentLoaded', () => {
    app = new SolPayQRApp();
});
