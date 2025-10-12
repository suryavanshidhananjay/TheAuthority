/**
 * Payment Approval Page JavaScript
 * Handles payment approval/disapproval flow with real-time updates
 */
class PaymentApprovalApp {
    constructor() {
        this.qrId = null;
        this.paymentData = null;
        this.timerInterval = null;
        this.statusInterval = null;
        this.timeRemaining = 30;
        
        this.initializeApp();
    }

    /**
     * Initialize the payment approval app
     */
    async initializeApp() {
        try {
            // Get QR ID from URL parameters
            const urlParams = new URLSearchParams(window.location.search);
            this.qrId = urlParams.get('qrId');
            
            if (!this.qrId) {
                this.showError('Invalid payment link. QR ID is missing.');
                return;
            }

            // Load payment data
            await this.loadPaymentData();
            
            // Start countdown timer
            this.startCountdown();
            
            // Start status polling
            this.startStatusPolling();
            
            // Setup event listeners
            this.setupEventListeners();
            
        } catch (error) {
            console.error('Error initializing payment approval app:', error);
            this.showError('Failed to initialize payment approval. Please try again.');
        }
    }

    /**
     * Load payment data from backend
     */
    async loadPaymentData() {
        try {
            const response = await fetch(`/api/qr/status/${this.qrId}`);
            const result = await response.json();
            
            if (result.success) {
                this.paymentData = result.data;
                this.updatePaymentDisplay();
            } else {
                throw new Error(result.error || 'Failed to load payment data');
            }
        } catch (error) {
            console.error('Error loading payment data:', error);
            throw error;
        }
    }

    /**
     * Update payment display with loaded data
     */
    updatePaymentDisplay() {
        if (!this.paymentData) return;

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
        document.getElementById('currency-symbol').textContent = symbol;
        
        // Update recipient address
        document.getElementById('recipient-address').textContent = this.paymentData.recipientAddress;
        
        // Update merchant info
        document.getElementById('merchant-name').textContent = this.paymentData.merchantName || 'ZyncPay Merchant';
        document.getElementById('merchant-id').textContent = this.paymentData.merchantId;
        
        // Update transaction details
        document.getElementById('qr-id').textContent = this.paymentData.qrId;
        
        const createdTime = new Date(this.paymentData.createdAt);
        document.getElementById('created-time').textContent = createdTime.toLocaleString();
        
        const expiresTime = new Date(this.paymentData.expiresAt);
        document.getElementById('expires-time').textContent = expiresTime.toLocaleString();
        
        // Update QR code
        if (this.paymentData.qrCodeDataURL) {
            const qrImage = document.getElementById('qr-code-image');
            const qrPlaceholder = document.getElementById('qr-placeholder');
            
            qrImage.src = this.paymentData.qrCodeDataURL;
            qrImage.style.display = 'block';
            qrPlaceholder.style.display = 'none';
        }
        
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
        const timeElement = document.getElementById('time-remaining');
        const statusElement = document.getElementById('payment-status');
        
        if (timeElement) {
            timeElement.textContent = `${this.timeRemaining}s`;
        }
        
        if (this.timeRemaining <= 10) {
            timeElement.style.color = '#ff6b6b';
            timeElement.style.fontWeight = 'bold';
        } else {
            timeElement.style.color = '#4CAF50';
            timeElement.style.fontWeight = 'normal';
        }
        
        if (statusElement) {
            if (this.timeRemaining <= 0) {
                statusElement.innerHTML = '<i class="fas fa-exclamation-triangle"></i><span>Payment Expired</span>';
                statusElement.style.background = 'rgba(255, 107, 107, 0.2)';
            } else if (this.timeRemaining <= 10) {
                statusElement.innerHTML = '<i class="fas fa-clock"></i><span>Expiring Soon</span>';
                statusElement.style.background = 'rgba(255, 193, 7, 0.2)';
            } else {
                statusElement.innerHTML = '<i class="fas fa-clock"></i><span>Awaiting Approval</span>';
                statusElement.style.background = 'rgba(255, 255, 255, 0.2)';
            }
        }
    }

    /**
     * Start polling for payment status updates
     */
    startStatusPolling() {
        this.statusInterval = setInterval(async () => {
            try {
                const response = await fetch(`/api/qr/status/${this.qrId}`);
                const result = await response.json();
                
                if (result.success) {
                    this.paymentData = result.data;
                    this.updatePaymentDisplay();
                    
                    // Check if payment was processed externally
                    if (result.data.status === 'COMPLETED' || result.data.status === 'EXPIRED') {
                        this.handlePaymentProcessed(result.data);
                    }
                }
            } catch (error) {
                console.error('Error polling payment status:', error);
            }
        }, 2000); // Poll every 2 seconds
    }

    /**
     * Setup event listeners
     */
    setupEventListeners() {
        // Approval buttons
        document.getElementById('approve-payment').addEventListener('click', () => {
            this.approvePayment();
        });
        
        document.getElementById('disapprove-payment').addEventListener('click', () => {
            this.disapprovePayment();
        });
        
        // Copy address button
        document.getElementById('copy-address').addEventListener('click', () => {
            this.copyToClipboard(this.paymentData.recipientAddress);
        });
        
        // Download QR button
        document.getElementById('download-qr').addEventListener('click', () => {
            this.downloadQRCode();
        });
        
        // Refresh QR button
        document.getElementById('refresh-qr').addEventListener('click', () => {
            this.refreshQRCode();
        });
        
        // Modal close button
        document.getElementById('close-modal').addEventListener('click', () => {
            this.closeModal();
        });
        
        document.getElementById('close-approval').addEventListener('click', () => {
            this.closeModal();
        });
        
        // Close modal when clicking outside
        document.getElementById('approval-modal').addEventListener('click', (e) => {
            if (e.target.id === 'approval-modal') {
                this.closeModal();
            }
        });
    }

    /**
     * Approve payment
     */
    async approvePayment() {
        try {
            this.showLoading(true, 'Approving Payment...');
            
            const response = await fetch('/api/qr/approve', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    qrId: this.qrId,
                    action: 'approve',
                    timestamp: new Date().toISOString()
                })
            });
            
            const result = await response.json();
            
            if (result.success) {
                this.showApprovalResult(true, 'Payment has been successfully approved and processed.');
            } else {
                throw new Error(result.error || 'Failed to approve payment');
            }
            
        } catch (error) {
            console.error('Error approving payment:', error);
            this.showApprovalResult(false, 'Failed to approve payment. Please try again.');
        } finally {
            this.showLoading(false);
        }
    }

    /**
     * Disapprove payment
     */
    async disapprovePayment() {
        try {
            this.showLoading(true, 'Disapproving Payment...');
            
            const response = await fetch('/api/qr/approve', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    qrId: this.qrId,
                    action: 'disapprove',
                    timestamp: new Date().toISOString()
                })
            });
            
            const result = await response.json();
            
            if (result.success) {
                this.showApprovalResult(false, 'Payment has been disapproved and cancelled.');
            } else {
                throw new Error(result.error || 'Failed to disapprove payment');
            }
            
        } catch (error) {
            console.error('Error disapproving payment:', error);
            this.showApprovalResult(false, 'Failed to disapprove payment. Please try again.');
        } finally {
            this.showLoading(false);
        }
    }

    /**
     * Show approval result modal
     */
    showApprovalResult(success, message) {
        this.clearIntervals();
        
        const modal = document.getElementById('approval-modal');
        const modalTitle = document.getElementById('modal-title');
        const modalMessage = document.getElementById('modal-message');
        const resultIcon = document.getElementById('result-icon');
        const transactionSummary = document.getElementById('transaction-summary');
        
        // Update modal content
        modalTitle.textContent = success ? 'Payment Approved' : 'Payment Disapproved';
        modalMessage.textContent = message;
        
        // Update icon
        resultIcon.className = `result-icon ${success ? 'success' : 'error'}`;
        resultIcon.innerHTML = `<i class="fas fa-${success ? 'check-circle' : 'times-circle'}"></i>`;
        
        // Update transaction summary
        transactionSummary.innerHTML = `
            <div class="detail-row">
                <span class="label">QR ID:</span>
                <span class="value">${this.paymentData.qrId.substring(0, 8)}...</span>
            </div>
            <div class="detail-row">
                <span class="label">Amount:</span>
                <span class="value">${this.paymentData.currency} ${this.paymentData.amount.toFixed(2)}</span>
            </div>
            <div class="detail-row">
                <span class="label">Merchant:</span>
                <span class="value">${this.paymentData.merchantName}</span>
            </div>
            <div class="detail-row">
                <span class="label">Processed At:</span>
                <span class="value">${new Date().toLocaleString()}</span>
            </div>
        `;
        
        // Show modal
        modal.style.display = 'flex';
        
        // Update header status
        const statusElement = document.getElementById('payment-status');
        if (success) {
            statusElement.innerHTML = '<i class="fas fa-check-circle"></i><span>Payment Approved</span>';
            statusElement.style.background = 'rgba(76, 175, 80, 0.2)';
        } else {
            statusElement.innerHTML = '<i class="fas fa-times-circle"></i><span>Payment Disapproved</span>';
            statusElement.style.background = 'rgba(255, 107, 107, 0.2)';
        }
    }

    /**
     * Handle payment expired
     */
    handlePaymentExpired() {
        this.clearIntervals();
        this.showApprovalResult(false, 'Payment has expired and cannot be processed.');
        
        // Disable action buttons
        document.getElementById('approve-payment').disabled = true;
        document.getElementById('disapprove-payment').disabled = true;
        
        // Update QR status
        const qrStatus = document.getElementById('qr-status');
        qrStatus.innerHTML = `
            <span class="status-badge expired">EXPIRED</span>
            <span class="time-remaining">0s</span>
        `;
    }

    /**
     * Handle payment processed externally
     */
    handlePaymentProcessed(paymentData) {
        this.clearIntervals();
        
        const isCompleted = paymentData.status === 'COMPLETED';
        const message = isCompleted ? 
            'Payment has been completed externally.' : 
            'Payment has expired.';
            
        this.showApprovalResult(isCompleted, message);
        
        // Disable action buttons
        document.getElementById('approve-payment').disabled = true;
        document.getElementById('disapprove-payment').disabled = true;
    }

    /**
     * Copy text to clipboard
     */
    async copyToClipboard(text) {
        try {
            await navigator.clipboard.writeText(text);
            this.showToast('Address copied to clipboard', 'success');
        } catch (error) {
            console.error('Failed to copy to clipboard:', error);
            this.showToast('Failed to copy address', 'error');
        }
    }

    /**
     * Download QR code
     */
    downloadQRCode() {
        if (!this.paymentData.qrCodeDataURL) {
            this.showToast('QR code not available', 'error');
            return;
        }
        
        const link = document.createElement('a');
        link.href = this.paymentData.qrCodeDataURL;
        link.download = `payment-qr-${this.qrId.substring(0, 8)}.png`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        
        this.showToast('QR code downloaded', 'success');
    }

    /**
     * Refresh QR code
     */
    async refreshQRCode() {
        try {
            this.showLoading(true, 'Refreshing QR Code...');
            await this.loadPaymentData();
            this.showToast('QR code refreshed', 'success');
        } catch (error) {
            console.error('Error refreshing QR code:', error);
            this.showToast('Failed to refresh QR code', 'error');
        } finally {
            this.showLoading(false);
        }
    }

    /**
     * Close modal
     */
    closeModal() {
        const modal = document.getElementById('approval-modal');
        modal.style.display = 'none';
        
        // Close the window or redirect
        setTimeout(() => {
            if (window.opener) {
                window.close();
            } else {
                window.location.href = '/dashboard';
            }
        }, 1000);
    }

    /**
     * Show/hide loading overlay
     */
    showLoading(show, message = 'Processing...') {
        const overlay = document.getElementById('loading-overlay');
        const messageElement = document.getElementById('loading-message');
        
        if (show) {
            overlay.style.display = 'flex';
            messageElement.textContent = message;
        } else {
            overlay.style.display = 'none';
        }
    }

    /**
     * Show error message
     */
    showError(message) {
        this.showApprovalResult(false, message);
    }

    /**
     * Show toast notification
     */
    showToast(message, type = 'info') {
        // Create toast element
        const toast = document.createElement('div');
        toast.className = `toast toast-${type}`;
        toast.textContent = message;
        
        // Style the toast
        Object.assign(toast.style, {
            position: 'fixed',
            top: '20px',
            right: '20px',
            background: type === 'success' ? '#4CAF50' : type === 'error' ? '#ff6b6b' : '#667eea',
            color: 'white',
            padding: '12px 20px',
            borderRadius: '8px',
            boxShadow: '0 4px 12px rgba(0, 0, 0, 0.15)',
            zIndex: '1001',
            fontSize: '14px',
            fontWeight: '500',
            transform: 'translateX(100%)',
            transition: 'transform 0.3s ease'
        });
        
        document.body.appendChild(toast);
        
        // Animate in
        setTimeout(() => {
            toast.style.transform = 'translateX(0)';
        }, 100);
        
        // Remove after 3 seconds
        setTimeout(() => {
            toast.style.transform = 'translateX(100%)';
            setTimeout(() => {
                document.body.removeChild(toast);
            }, 300);
        }, 3000);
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
}

// Initialize the app when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    window.paymentApprovalApp = new PaymentApprovalApp();
});

// Cleanup on page unload
window.addEventListener('beforeunload', () => {
    if (window.paymentApprovalApp) {
        window.paymentApprovalApp.clearIntervals();
    }
});

