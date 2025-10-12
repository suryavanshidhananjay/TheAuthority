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
        const symbol = currencySymbols[this.paymentData.currency] || '₹';
        document.querySelector('.currency-symbol').textContent = symbol;
        
        // Update amount breakdown
        document.getElementById('breakdown-amount').textContent = `${symbol}${this.paymentData.amount.toFixed(2)}`;
        document.getElementById('breakdown-total').textContent = `${symbol}${this.paymentData.amount.toFixed(2)}`;
        
        // Update time remaining
        this.timeRemaining = Math.max(0, Math.floor(this.paymentData.timeRemaining / 1000));
        this.updateTimer();
        
        // Add loading animation
        this.animateAmountDisplay();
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
        
        // Add payment method change handler
        const paymentMethods = document.querySelectorAll('input[name="paymentMethod"]');
        paymentMethods.forEach(method => {
            method.addEventListener('change', (e) => {
                this.updatePaymentMethodUI(e.target.value);
            });
        });
        
        // Disable form if payment is processing
        payButton.addEventListener('click', () => {
            if (payButton.disabled) return;
            payButton.disabled = true;
        });
        
        // Add form validation
        this.setupFormValidation();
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
            payButton.innerHTML = '<i class="fas fa-spinner fa-spin"></i><span>Processing...</span><div class="button-shine"></div>';
        } else {
            overlay.style.display = 'none';
            payButton.disabled = false;
            payButton.innerHTML = '<i class="fas fa-lock"></i><span>Pay Securely</span><div class="button-shine"></div>';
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
    
    /**
     * Animate amount display
     */
    animateAmountDisplay() {
        const amountElement = document.getElementById('payment-amount');
        const originalAmount = amountElement.textContent;
        
        // Reset to 0 and animate to target
        amountElement.textContent = '0.00';
        
        const targetAmount = parseFloat(originalAmount);
        const duration = 1000; // 1 second
        const steps = 60;
        const stepAmount = targetAmount / steps;
        let currentStep = 0;
        
        const animation = setInterval(() => {
            currentStep++;
            const currentAmount = stepAmount * currentStep;
            amountElement.textContent = currentAmount.toFixed(2);
            
            if (currentStep >= steps) {
                clearInterval(animation);
                amountElement.textContent = originalAmount;
            }
        }, duration / steps);
    }
    
    /**
     * Update payment method UI
     */
    updatePaymentMethodUI(method) {
        const payButton = document.getElementById('pay-button');
        const icons = {
            'UPI': 'fas fa-mobile-alt',
            'CARD': 'fas fa-credit-card',
            'NETBANKING': 'fas fa-university'
        };
        
        const icon = icons[method] || 'fas fa-lock';
        payButton.innerHTML = `<i class="${icon}"></i><span>Pay Securely</span><div class="button-shine"></div>`;
    }
    
    /**
     * Setup form validation
     */
    setupFormValidation() {
        const form = document.getElementById('upi-payment-form');
        const inputs = form.querySelectorAll('input[required]');
        
        inputs.forEach(input => {
            input.addEventListener('blur', () => {
                this.validateField(input);
            });
            
            input.addEventListener('input', () => {
                this.clearFieldError(input);
            });
        });
    }
    
    /**
     * Validate individual field
     */
    validateField(field) {
        const value = field.value.trim();
        let isValid = true;
        let errorMessage = '';
        
        if (!value) {
            isValid = false;
            errorMessage = 'This field is required';
        } else if (field.type === 'email' && value) {
            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
            if (!emailRegex.test(value)) {
                isValid = false;
                errorMessage = 'Please enter a valid email address';
            }
        } else if (field.type === 'tel') {
            const phoneRegex = /^[0-9]{10}$/;
            if (!phoneRegex.test(value.replace(/[^0-9]/g, ''))) {
                isValid = false;
                errorMessage = 'Please enter a valid 10-digit phone number';
            }
        }
        
        if (!isValid) {
            this.showFieldError(field, errorMessage);
        } else {
            this.clearFieldError(field);
        }
        
        return isValid;
    }
    
    /**
     * Show field error
     */
    showFieldError(field, message) {
        this.clearFieldError(field);
        
        field.style.borderColor = '#ff6b6b';
        
        const errorDiv = document.createElement('div');
        errorDiv.className = 'field-error';
        errorDiv.textContent = message;
        
        field.parentNode.appendChild(errorDiv);
    }
    
    /**
     * Clear field error
     */
    clearFieldError(field) {
        field.style.borderColor = '#e1e5e9';
        
        const existingError = field.parentNode.querySelector('.field-error');
        if (existingError) {
            existingError.remove();
        }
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
