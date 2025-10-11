// Login Page JavaScript with Firebase Authentication
class LoginPage {
    constructor() {
        this.auth = null;
        this.currentUser = null;
        this.isLoginForm = true;
        this.initializeApp();
    }

    initializeApp() {
        // Wait for Firebase to load
        this.waitForFirebase().then(() => {
            this.setupEventListeners();
            this.checkAuthState();
        });
    }

    async waitForFirebase() {
        return new Promise((resolve) => {
            const checkFirebase = () => {
                if (window.firebaseAuth) {
                    this.auth = window.firebaseAuth;
                    resolve();
                } else {
                    setTimeout(checkFirebase, 100);
                }
            };
            checkFirebase();
        });
    }

    setupEventListeners() {
        // Form submissions
        document.getElementById('login-form')?.addEventListener('submit', (e) => this.handleLogin(e));
        document.getElementById('signup-form')?.addEventListener('submit', (e) => this.handleSignup(e));

        // Form switching
        document.getElementById('switch-form')?.addEventListener('click', () => this.switchForm());

        // Password toggles
        document.getElementById('login-password-toggle')?.addEventListener('click', () => 
            this.togglePassword('login-password', 'login-password-toggle'));
        document.getElementById('signup-password-toggle')?.addEventListener('click', () => 
            this.togglePassword('signup-password', 'signup-password-toggle'));
        document.getElementById('signup-confirm-toggle')?.addEventListener('click', () => 
            this.togglePassword('signup-confirm', 'signup-confirm-toggle'));

        // Enter key handling
        document.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                const activeForm = document.querySelector('.auth-form.active');
                if (activeForm) {
                    activeForm.dispatchEvent(new Event('submit'));
                }
            }
        });
    }

    checkAuthState() {
        if (!this.auth) return;

        window.onAuthStateChanged(this.auth, (user) => {
            this.currentUser = user;
            console.log('Login page - Auth state changed:', user);
            
            // Only redirect if user is authenticated AND we have user data in localStorage
            if (user) {
                const userData = localStorage.getItem('userData');
                if (userData) {
                    console.log('User is authenticated and has data, redirecting to dashboard');
                    this.redirectToDashboard();
                } else {
                    console.log('User is authenticated but no localStorage data, staying on login page');
                }
            }
        });
    }

    switchForm() {
        const loginForm = document.getElementById('login-form');
        const signupForm = document.getElementById('signup-form');
        const switchText = document.getElementById('switch-text');
        const switchButton = document.getElementById('switch-form');

        this.isLoginForm = !this.isLoginForm;

        if (this.isLoginForm) {
            loginForm.classList.add('active');
            signupForm.classList.remove('active');
            switchText.textContent = "Don't have an account?";
            switchButton.textContent = "Sign up";
        } else {
            loginForm.classList.remove('active');
            signupForm.classList.add('active');
            switchText.textContent = "Already have an account?";
            switchButton.textContent = "Sign in";
        }

        // Clear forms
        this.clearForms();
    }

    togglePassword(inputId, toggleId) {
        const input = document.getElementById(inputId);
        const toggle = document.getElementById(toggleId);
        const icon = toggle.querySelector('i');

        if (input.type === 'password') {
            input.type = 'text';
            icon.className = 'fas fa-eye-slash';
        } else {
            input.type = 'password';
            icon.className = 'fas fa-eye';
        }
    }

    async handleLogin(e) {
        e.preventDefault();
        this.showLoading(true);

        const email = document.getElementById('login-email').value;
        const password = document.getElementById('login-password').value;

        try {
            const userCredential = await window.signInWithEmailAndPassword(this.auth, email, password);
            await this.storeUserData(userCredential.user);
            this.showToast('Login successful! Redirecting to dashboard...', 'success');
            setTimeout(() => this.redirectToDashboard(), 1500);
        } catch (error) {
            console.error('Login error:', error);
            this.showToast(this.getErrorMessage(error), 'error');
        } finally {
            this.showLoading(false);
        }
    }

    async handleSignup(e) {
        e.preventDefault();
        this.showLoading(true);

        const name = document.getElementById('signup-name').value;
        const email = document.getElementById('signup-email').value;
        const password = document.getElementById('signup-password').value;
        const confirmPassword = document.getElementById('signup-confirm').value;

        // Validate passwords match
        if (password !== confirmPassword) {
            this.showToast('Passwords do not match', 'error');
            this.showLoading(false);
            return;
        }

        // Validate password length
        if (password.length < 6) {
            this.showToast('Password must be at least 6 characters', 'error');
            this.showLoading(false);
            return;
        }

        // Validate terms agreement
        const agreeTerms = document.getElementById('agree-terms').checked;
        if (!agreeTerms) {
            this.showToast('Please agree to the Terms of Service and Privacy Policy', 'error');
            this.showLoading(false);
            return;
        }

        try {
            const userCredential = await window.createUserWithEmailAndPassword(this.auth, email, password);
            await this.storeUserData(userCredential.user, { name, email });
            this.showToast('Account created successfully! Redirecting to dashboard...', 'success');
            setTimeout(() => this.redirectToDashboard(), 1500);
        } catch (error) {
            console.error('Signup error:', error);
            this.showToast(this.getErrorMessage(error), 'error');
        } finally {
            this.showLoading(false);
        }
    }

    async storeUserData(user, additionalData = {}) {
        const userData = {
            uid: user.uid,
            email: user.email,
            name: additionalData.name || user.displayName || 'ZyncPay Merchant',
            createdAt: new Date().toISOString(),
            lastLogin: new Date().toISOString()
        };

        localStorage.setItem('userData', JSON.stringify(userData));
        console.log('User data stored:', userData);
    }

    redirectToDashboard() {
        window.location.href = '/dashboard';
    }

    clearForms() {
        document.getElementById('login-form')?.reset();
        document.getElementById('signup-form')?.reset();
    }

    showLoading(show) {
        const overlay = document.getElementById('loading-overlay');
        if (overlay) {
            overlay.classList.toggle('active', show);
        }
    }

    showToast(message, type = 'info') {
        const container = document.getElementById('toast-container');
        if (!container) return;

        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        
        const icon = this.getToastIcon(type);
        toast.innerHTML = `
            <i class="${icon}"></i>
            <span>${message}</span>
        `;

        container.appendChild(toast);

        // Auto remove after 5 seconds
        setTimeout(() => {
            toast.remove();
        }, 5000);
    }

    getToastIcon(type) {
        const icons = {
            success: 'fas fa-check-circle',
            error: 'fas fa-exclamation-circle',
            warning: 'fas fa-exclamation-triangle',
            info: 'fas fa-info-circle'
        };
        return icons[type] || icons.info;
    }

    getErrorMessage(error) {
        const errorMessages = {
            'auth/user-not-found': 'No account found with this email address',
            'auth/wrong-password': 'Incorrect password',
            'auth/email-already-in-use': 'An account with this email already exists',
            'auth/weak-password': 'Password is too weak',
            'auth/invalid-email': 'Invalid email address',
            'auth/user-disabled': 'This account has been disabled',
            'auth/too-many-requests': 'Too many failed attempts. Please try again later',
            'auth/network-request-failed': 'Network error. Please check your connection',
            'auth/operation-not-allowed': 'This sign-in method is not enabled',
            'auth/invalid-credential': 'Invalid email or password'
        };

        return errorMessages[error.code] || 'An error occurred. Please try again.';
    }
}

// Initialize the login page when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    new LoginPage();
});

// Add some visual enhancements
document.addEventListener('DOMContentLoaded', () => {
    // Add focus effects to inputs
    const inputs = document.querySelectorAll('input');
    inputs.forEach(input => {
        input.addEventListener('focus', () => {
            input.parentElement.style.transform = 'scale(1.02)';
        });
        
        input.addEventListener('blur', () => {
            input.parentElement.style.transform = 'scale(1)';
        });
    });

    // Add ripple effect to buttons
    const buttons = document.querySelectorAll('.btn');
    buttons.forEach(button => {
        button.addEventListener('click', (e) => {
            const ripple = document.createElement('span');
            const rect = button.getBoundingClientRect();
            const size = Math.max(rect.width, rect.height);
            const x = e.clientX - rect.left - size / 2;
            const y = e.clientY - rect.top - size / 2;
            
            ripple.style.width = ripple.style.height = size + 'px';
            ripple.style.left = x + 'px';
            ripple.style.top = y + 'px';
            ripple.classList.add('ripple');
            
            button.appendChild(ripple);
            
            setTimeout(() => {
                ripple.remove();
            }, 600);
        });
    });
});
