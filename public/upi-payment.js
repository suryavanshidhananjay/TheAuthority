/**
 * UPI Payment Page JavaScript
 * Handles customer payment flow, real-time updates, and payment processing
 */
class UPIPaymentApp {
    constructor() {
        this.sessionId = null;
        this.paymentData = null;
        this.timerInterval = null;
        this.statusInterval = null;
        this.timeRemaining = 15;
        
        this.initializeApp();
    }

    /**
     * Initialize the payment app
     */
    async initializeApp() {
        try {
            // Get session ID from URL parameters
            const urlParams = new URLSearchParams(window.location.search);
            this.sessionId = urlParams.get('sessionId');
            
            if (!this.sessionId) {
                this.showError('Invalid payment link. Session ID is missing.');
                return;
            }

            // Load payment session data
            await this.loadPaymentSession();
            
            // Start countdown timer
            this.startCountdown();
            
            // Start status polling
            this.startStatusPolling();
            
            // Setup form submission
            this.setupFormSubmission();
            
        } catch (error) {
            console.error('Error initializing payment app:', error);
            this.showError('Failed to initialize payment. Please try again.');
        }
    }

    /**
     * Load payment session data from backend
     */
    async loadPaymentSession() {
        try {
            const response = await fetch(`/api/upi/session/${this.sessionId}`);
            const result = await response.json();
            
            if (result.success) {
                this.paymentData = result.data;
                this.updatePaymentDisplay();
            } else {
                throw new Error(result.error || 'Failed to load payment session');
            }
        } catch (error) {
            console.error('Error loading payment session:', error);
            throw error;
        }
    }

    /**
     * Update payment display with loaded data
     */
    updatePaymentDisplay() {
        if (!this.paymentData) return;

        // Update merchant info
        document.getElementById('merchant-name').textContent = this.paymentData.merchantName;
        
        // Update amount
        document.getElementById('payment-amount').textContent = this.paymentData.amount.toFixed(2);
        document.getElementById('currency-code').textContent = this.paymentData.currency;
        
        // Update currency symbol
        const currencySymbols = {
            'INR': '₹',
            'USD': '$',
            'EUR': '€'
        };
        document.querySelector('.currency-symbol').textContent = 
            currencySymbols[this.paymentData.currency] || '₹';
        
        // Update time remaining
        this.timeRemaining = Math.max(0, Math.floor(this.paymentData.timeRemaining / 1000));
        this.updateTimer();
    }

    /**
     * Start countdown timer
     */
    startCountdown() {
        this.timerInterval = setInterval(() => {
            this.timeRemaining--;
            this.updateTimer();
            
            if (this.timeRemaining <= 0) {
                this.handlePaymentExpired();
            }
        }, 1000);
    }

    /**
     * Update timer display
     */
    updateTimer() {
        const timerElement = document.getElementById('timer-seconds');
        const progressElement = document.getElementById('timer-progress');
        
        if (timerElement) {
            timerElement.textContent = this.timeRemaining;
        }
        
        if (progressElement) {
            const progress = (this.timeRemaining / 15) * 100;
            const circumference = 2 * Math.PI * 45;
            const offset = circumference - (progress / 100) * circumference;
            progressElement.style.strokeDashoffset = offset;
        }
    }

    /**
     * Start polling for payment status updates
     */
    startStatusPolling() {
        this.statusInterval = setInterval(async () => {
            try {
                const response = await fetch(`/api/upi/status/${this.sessionId}`);
                const result = await response.json();
                
                if (result.success && result.data.status !== 'PENDING') {
                    this.handlePaymentStatusChange(result.data);
                }
            } catch (error) {
                console.error('Error polling payment status:', error);
            }
        }, 2000); // Poll every 2 seconds
    }

    /**
     * Handle payment status change
     */
    handlePaymentStatusChange(paymentData) {
        this.clearIntervals();
        
        if (paymentData.status === 'COMPLETED') {
            this.showPaymentSuccess(paymentData);
        } else if (paymentData.status === 'EXPIRED') {
            this.showPaymentExpired();
        }
    }

    /**
     * Handle payment expired
     */
    handlePaymentExpired() {
        this.clearIntervals();
        this.showPaymentExpired();
    }

    /**
     * Show payment success
     */
    showPaymentSuccess(paymentData) {
        // Hide payment form
        document.getElementById('payment-form').style.display = 'none';
        document.getElementById('payment-details').style.display = 'none';
        
        // Show success screen
        const successElement = document.getElementById('payment-success');
        successElement.style.display = 'block';
        
        // Update success details
        document.getElementById('transaction-id').textContent = paymentData.transactionId;
        document.getElementById('payment-reference').textContent = paymentData.paymentDetails?.paymentRef || '-';
        document.getElementById('utr-number').textContent = paymentData.paymentDetails?.utrNumber || '-';
        document.getElementById('amount-paid').textContent = 
            `${paymentData.currency} ${paymentData.amount.toFixed(2)}`;
        
        // Update header status
        const statusElement = document.getElementById('payment-status');
        statusElement.innerHTML = '<i class="fas fa-check-circle"></i><span>Payment Successful</span>';
        statusElement.style.background = 'rgba(76, 175, 80, 0.2)';
    }

    /**
     * Show payment expired
     */
    showPaymentExpired() {
        this.showError('Payment session has expired. Please request a new payment link.');
    }

    /**
     * Show error message
     */
    showError(message) {
        // Hide other elements
        document.getElementById('payment-form').style.display = 'none';
        document.getElementById('payment-details').style.display = 'none';
        
        // Show error screen
        const errorElement = document.getElementById('payment-error');
        errorElement.style.display = 'block';
        
        // Update error message
        document.getElementById('error-message').textContent = message;
        
        // Update header status
        const statusElement = document.getElementById('payment-status');
        statusElement.innerHTML = '<i class="fas fa-exclamation-triangle"></i><span>Payment Failed</span>';
        statusElement.style.background = 'rgba(255, 107, 107, 0.2)';
    }

    /**
     * Setup form submission
     */
    setupFormSubmission() {
        const form = document.getElementById('upi-payment-form');
        const payButton = document.getElementById('pay-button');
        
        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            await this.processPayment();
        });
        
        // Disable form if payment is processing
        payButton.addEventListener('click', () => {
            if (payButton.disabled) return;
            payButton.disabled = true;
        });
    }

    /**
     * Process payment
     */
    async processPayment() {
        try {
            this.showLoading(true);
            
            const formData = new FormData(document.getElementById('upi-payment-form'));
            const customerInfo = {
                name: formData.get('customerName'),
                phone: formData.get('customerPhone'),
                email: formData.get('customerEmail') || null
            };
            
            const paymentMethod = formData.get('paymentMethod');
            
            const response = await fetch('/api/upi/pay', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    sessionId: this.sessionId,
                    customerInfo,
                    paymentMethod
                })
            });
            
            const result = await response.json();
            
            if (result.success) {
                // Payment processed successfully
                this.paymentData = result.data;
                this.handlePaymentStatusChange(result.data);
            } else {
                throw new Error(result.error || 'Payment processing failed');
            }
            
        } catch (error) {
            console.error('Error processing payment:', error);
            this.showError('Payment processing failed. Please try again.');
        } finally {
            this.showLoading(false);
        }
    }

    /**
     * Show/hide loading overlay
     */
    showLoading(show) {
        const overlay = document.getElementById('loading-overlay');
        const payButton = document.getElementById('pay-button');
        
        if (show) {
            overlay.style.display = 'flex';
            payButton.disabled = true;
            payButton.innerHTML = '<i class="fas fa-spinner fa-spin"></i><span>Processing...</span>';
        } else {
            overlay.style.display = 'none';
            payButton.disabled = false;
            payButton.innerHTML = '<i class="fas fa-credit-card"></i><span>Pay Now</span>';
        }
    }

    /**
     * Clear all intervals
     */
    clearIntervals() {
        if (this.timerInterval) {
            clearInterval(this.timerInterval);
            this.timerInterval = null;
        }
        
        if (this.statusInterval) {
            clearInterval(this.statusInterval);
            this.statusInterval = null;
        }
    }

    /**
     * Download payment receipt
     */
    downloadReceipt() {
        if (!this.paymentData) return;
        
        const receiptData = {
            transactionId: this.paymentData.transactionId,
            paymentRef: this.paymentData.paymentDetails?.paymentRef,
            utrNumber: this.paymentData.paymentDetails?.utrNumber,
            amount: this.paymentData.amount,
            currency: this.paymentData.currency,
            merchantName: this.paymentData.merchantName,
            processedAt: new Date().toISOString()
        };
        
        const receiptText = `
UPI Payment Receipt
==================
Transaction ID: ${receiptData.transactionId}
Payment Reference: ${receiptData.paymentRef}
UTR Number: ${receiptData.utrNumber}
Amount: ${receiptData.currency} ${receiptData.amount}
Merchant: ${receiptData.merchantName}
Processed At: ${receiptData.processedAt}
        `.trim();
        
        const blob = new Blob([receiptText], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `payment-receipt-${receiptData.transactionId}.txt`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    }

    /**
     * Close payment window
     */
    closePayment() {
        if (window.opener) {
            window.close();
        } else {
            window.location.href = '/';
        }
    }

    /**
     * Retry payment
     */
    retryPayment() {
        window.location.reload();
    }
}

// Global functions for HTML onclick handlers
function downloadReceipt() {
    if (window.upiApp) {
        window.upiApp.downloadReceipt();
    }
}

function closePayment() {
    if (window.upiApp) {
        window.upiApp.closePayment();
    }
}

function retryPayment() {
    if (window.upiApp) {
        window.upiApp.retryPayment();
    }
}

// Initialize the app when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    window.upiApp = new UPIPaymentApp();
});

// Cleanup on page unload
window.addEventListener('beforeunload', () => {
    if (window.upiApp) {
        window.upiApp.clearIntervals();
    }
});
