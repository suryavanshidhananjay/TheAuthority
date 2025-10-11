// Landing Page JavaScript with Firebase Authentication
class LandingPage {
    constructor() {
        this.auth = null;
        this.currentUser = null;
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
        // Navigation
        document.getElementById('login-btn')?.addEventListener('click', () => this.showLoginModal());
        document.getElementById('signup-btn')?.addEventListener('click', () => this.showSignupModal());
        document.getElementById('hero-signup')?.addEventListener('click', () => this.showSignupModal());
        document.getElementById('hero-demo')?.addEventListener('click', () => this.showDemo());
        document.getElementById('cta-signup')?.addEventListener('click', () => this.showSignupModal());

        // Forms are now handled on the login page

        // Mobile menu toggle
        document.getElementById('nav-toggle')?.addEventListener('click', () => this.toggleMobileMenu());

        // Close modals on outside click
        document.getElementById('login-modal')?.addEventListener('click', (e) => {
            if (e.target.id === 'login-modal') this.hideLoginModal();
        });
        document.getElementById('signup-modal')?.addEventListener('click', (e) => {
            if (e.target.id === 'signup-modal') this.hideSignupModal();
        });

        // Smooth scrolling for anchor links
        document.querySelectorAll('a[href^="#"]').forEach(anchor => {
            anchor.addEventListener('click', (e) => {
                e.preventDefault();
                const target = document.querySelector(anchor.getAttribute('href'));
                if (target) {
                    target.scrollIntoView({ behavior: 'smooth' });
                }
            });
        });
    }

    checkAuthState() {
        if (!this.auth) return;

        window.onAuthStateChanged(this.auth, (user) => {
            this.currentUser = user;
            this.updateUI();
        });
    }

    updateUI() {
        const loginBtn = document.getElementById('login-btn');
        const signupBtn = document.getElementById('signup-btn');

        if (this.currentUser) {
            // User is logged in
            if (loginBtn) {
                loginBtn.innerHTML = '<i class="fas fa-user"></i> Dashboard';
                loginBtn.onclick = () => this.goToDashboard();
            }
            if (signupBtn) {
                signupBtn.innerHTML = '<i class="fas fa-sign-out-alt"></i> Logout';
                signupBtn.onclick = () => this.handleLogout();
            }
        } else {
            // User is not logged in
            if (loginBtn) {
                loginBtn.innerHTML = 'Login';
                loginBtn.onclick = () => this.showLoginModal();
            }
            if (signupBtn) {
                signupBtn.innerHTML = 'Get Started';
                signupBtn.onclick = () => this.showSignupModal();
            }
        }
    }

    showLoginModal() {
        // Redirect to login page instead of showing modal
        window.location.href = '/login';
    }

    hideLoginModal() {
        // Not needed anymore
    }

    showSignupModal() {
        // Redirect to login page instead of showing modal
        window.location.href = '/login';
    }

    hideSignupModal() {
        // Not needed anymore
    }


    goToDashboard() {
        // Redirect to main application
        window.location.href = '/dashboard';
    }

    showDemo() {
        this.showToast('Demo feature coming soon!', 'info');
    }

    toggleMobileMenu() {
        const navMenu = document.getElementById('nav-menu');
        const navToggle = document.getElementById('nav-toggle');
        
        navMenu?.classList.toggle('active');
        navToggle?.classList.toggle('active');
    }

    clearForm(formId) {
        const form = document.getElementById(formId);
        if (form) {
            form.reset();
        }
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
            'auth/network-request-failed': 'Network error. Please check your connection'
        };

        return errorMessages[error.code] || 'An error occurred. Please try again.';
    }
}

// Initialize the landing page when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    new LandingPage();
});

// Add some smooth scrolling behavior
document.addEventListener('DOMContentLoaded', () => {
    // Add scroll effect to navbar
    const navbar = document.querySelector('.navbar');
    if (navbar) {
        window.addEventListener('scroll', () => {
            if (window.scrollY > 50) {
                navbar.style.background = 'rgba(255, 255, 255, 0.98)';
                navbar.style.boxShadow = '0 2px 20px rgba(0, 0, 0, 0.1)';
            } else {
                navbar.style.background = 'rgba(255, 255, 255, 0.95)';
                navbar.style.boxShadow = 'none';
            }
        });
    }

    // Add intersection observer for animations
    const observerOptions = {
        threshold: 0.1,
        rootMargin: '0px 0px -50px 0px'
    };

    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.style.opacity = '1';
                entry.target.style.transform = 'translateY(0)';
            }
        });
    }, observerOptions);

    // Observe feature cards and pricing cards
    document.querySelectorAll('.feature-card, .pricing-card').forEach(card => {
        card.style.opacity = '0';
        card.style.transform = 'translateY(20px)';
        card.style.transition = 'opacity 0.6s ease, transform 0.6s ease';
        observer.observe(card);
    });
});
