// ═══════════════════════════════════════════════════════════════════
// AUTH - Authentication Module
// ═══════════════════════════════════════════════════════════════════

import api from './api.js?v=7';
import CONFIG from './config.js?v=7';
import { showToast, showLoading, hideLoading } from './utils.js?v=7';

class Auth {
    constructor() {
        this.user = null;
        this.isAuthenticated = false;
        this.modalEl = null;
        this.currentTab = 'login';
        this.pendingVerification = null;
    }
    
    // Initialize auth state
    async init() {
        console.log('🔐 Auth initializing...');
        this.modalEl = document.getElementById('auth-modal');
        this.setupEventListeners();
        
        // Check for Google OAuth callback FIRST
        const hadOAuthCallback = await this.handleOAuthCallback();
        
        // Only check session if we didn't just handle OAuth
        if (!hadOAuthCallback) {
            await this.checkSession();
        }
        
        console.log('🔐 Auth initialized, authenticated:', this.isAuthenticated);
    }
    
    // Setup event listeners
    setupEventListeners() {
        // Auth modal tabs
        document.querySelectorAll('.auth-tab').forEach(tab => {
            tab.addEventListener('click', () => this.switchTab(tab.dataset.tab));
        });
        
        // Login form
        document.getElementById('login-form')?.addEventListener('submit', (e) => {
            e.preventDefault();
            this.handleLogin();
        });
        
        // Register form
        document.getElementById('register-form')?.addEventListener('submit', (e) => {
            e.preventDefault();
            this.handleRegister();
        });
        
        // OTP form
        document.getElementById('otp-form')?.addEventListener('submit', (e) => {
            e.preventDefault();
            this.handleVerifyOtp();
        });
        
        // Google login button
        document.getElementById('google-login-btn')?.addEventListener('click', () => {
            this.handleGoogleLogin();
        });
        
        // Login/Logout button in header
        document.getElementById('login-btn')?.addEventListener('click', () => {
            this.showModal();
        });
        
        document.getElementById('logout-btn')?.addEventListener('click', () => {
            this.handleLogout();
        });
        
        // Modal close
        this.modalEl?.querySelector('.modal-close')?.addEventListener('click', () => {
            this.hideModal();
        });
        
        // Close modal on outside click
        this.modalEl?.addEventListener('click', (e) => {
            if (e.target === this.modalEl) {
                this.hideModal();
            }
        });
        
        // Listen for logout events (from api.js token expiry)
        window.addEventListener('auth:logout', () => {
            this.handleLogout(false);
        });
    }
    
    // Switch auth modal tabs
    switchTab(tab) {
        this.currentTab = tab;
        
        // Update tab buttons
        document.querySelectorAll('.auth-tab').forEach(t => {
            t.classList.toggle('active', t.dataset.tab === tab);
        });
        
        // Update form visibility
        document.getElementById('login-form').style.display = tab === 'login' ? 'block' : 'none';
        document.getElementById('register-form').style.display = tab === 'register' ? 'block' : 'none';
        document.getElementById('otp-form').style.display = tab === 'otp' ? 'block' : 'none';
        
        // Update tabs visibility
        document.querySelector('.auth-tabs').style.display = tab === 'otp' ? 'none' : 'flex';
    }
    
    // Show auth modal
    showModal() {
        this.modalEl?.classList.add('active');
        this.switchTab('login');
    }
    
    // Hide auth modal
    hideModal() {
        this.modalEl?.classList.remove('active');
        this.clearForms();
    }
    
    // Clear form inputs
    clearForms() {
        document.getElementById('login-email').value = '';
        document.getElementById('login-password').value = '';
        document.getElementById('register-email').value = '';
        document.getElementById('otp-code').value = '';
        document.getElementById('otp-password').value = '';
        this.pendingVerification = null;
    }
    
    // Handle login
    async handleLogin() {
        const email = document.getElementById('login-email').value.trim();
        const password = document.getElementById('login-password').value;
        
        if (!email || !password) {
            showToast('Please enter email and password', 'error');
            return;
        }
        
        showLoading();
        
        try {
            const data = await api.login(email, password);
            api.setTokens(data.access_token, data.refresh_token);
            
            await this.fetchUser();
            this.hideModal();
            showToast('Logged in successfully!', 'success');
        } catch (error) {
            showToast(error.message || 'Login failed', 'error');
        } finally {
            hideLoading();
        }
    }
    
    // Handle registration
    async handleRegister() {
        const email = document.getElementById('register-email').value.trim();
        
        if (!email) {
            showToast('Please enter your email', 'error');
            return;
        }
        
        showLoading();
        
        try {
            await api.register(email);
            this.pendingVerification = { email, isNewUser: true };
            
            // Show OTP form
            this.switchTab('otp');
            document.getElementById('otp-email-display').textContent = email;
            document.getElementById('otp-password-group').style.display = 'block';
            
            showToast('Verification code sent to your email!', 'success');
        } catch (error) {
            showToast(error.message || 'Registration failed', 'error');
        } finally {
            hideLoading();
        }
    }
    
    // Handle OTP verification
    async handleVerifyOtp() {
        const otp = document.getElementById('otp-code').value.trim();
        const password = document.getElementById('otp-password').value;
        
        if (!otp) {
            showToast('Please enter the verification code', 'error');
            return;
        }
        
        if (this.pendingVerification?.isNewUser && !password) {
            showToast('Please set a password', 'error');
            return;
        }
        
        showLoading();
        
        try {
            const data = await api.verifyOtp(
                this.pendingVerification.email,
                otp,
                this.pendingVerification.isNewUser ? password : null
            );
            
            api.setTokens(data.access_token, data.refresh_token);
            await this.fetchUser();
            this.hideModal();
            showToast('Email verified successfully!', 'success');
        } catch (error) {
            showToast(error.message || 'Verification failed', 'error');
        } finally {
            hideLoading();
        }
    }
    
    // Handle Google login
    handleGoogleLogin() {
        // Store current URL for redirect back
        sessionStorage.setItem('oauth_redirect', window.location.href);
        const backendUrl = (CONFIG.API_URL || '').replace(/\/$/, '') + '/auth/google';
        console.log('🔁 Navigating to Google OAuth URL:', backendUrl);
        window.location.href = backendUrl;
    }
    
    // Handle OAuth callback - returns true if tokens were found
    async handleOAuthCallback() {
        console.log('🔍 Checking for OAuth callback...');
        console.log('🔍 Current URL:', window.location.href);
        console.log('🔍 Search params:', window.location.search);
        
        const urlParams = new URLSearchParams(window.location.search);
        const accessToken = urlParams.get('access_token');
        const refreshToken = urlParams.get('refresh_token');
        const error = urlParams.get('error');
        
        console.log('🔍 Parsed tokens:', {
            hasAccess: !!accessToken,
            hasRefresh: !!refreshToken,
            accessPreview: accessToken ? accessToken.substring(0, 30) + '...' : null,
            error: error
        });
        
        if (error) {
            showToast(`OAuth error: ${error}`, 'error');
            // Clean URL
            window.history.replaceState({}, document.title, window.location.pathname);
            return false;
        }
        
        if (accessToken && refreshToken) {
            console.log('🎉 OAuth callback detected, storing tokens...');
            
            // Store tokens FIRST
            api.setTokens(accessToken, refreshToken);
            
            // Verify tokens were stored
            const storedAccess = localStorage.getItem('access_token');
            const storedRefresh = localStorage.getItem('refresh_token');
            console.log('🔍 Verified storage:', {
                accessStored: !!storedAccess,
                refreshStored: !!storedRefresh,
                accessMatches: storedAccess === accessToken,
                refreshMatches: storedRefresh === refreshToken
            });
            
            // Clean URL immediately
            window.history.replaceState({}, document.title, window.location.pathname);
            
            // Now fetch user data
            try {
                console.log('📡 Fetching user after OAuth...');
                await this.fetchUser();
                showToast('Logged in with Google!', 'success');
                console.log('✅ OAuth login complete!');
                return true;
            } catch (error) {
                console.error('❌ Failed to fetch user after OAuth:', error);
                showToast('Login failed, please try again', 'error');
                api.clearTokens();
                return false;
            }
        }
        
        console.log('🔍 No OAuth tokens in URL');
        return false;
    }
    
    // Handle logout
    async handleLogout(callApi = true) {
        if (callApi) {
            try {
                await api.logout();
            } catch (error) {
                console.error('Logout error:', error);
            }
        } else {
            api.clearTokens();
        }
        
        this.user = null;
        this.isAuthenticated = false;
        this.updateUI();
        
        // Dispatch event for other modules
        window.dispatchEvent(new CustomEvent('auth:changed', { detail: { user: null } }));
        
        showToast('Logged out successfully', 'info');
    }
    
    // Check existing session
    async checkSession() {
        const token = api.getAccessToken();
        if (!token) {
            console.log('📭 No existing token found');
            this.updateUI();
            return;
        }
        
        console.log('🔍 Found existing token, validating...');
        
        try {
            await this.fetchUser();
            console.log('✅ Session restored');
        } catch (error) {
            console.error('❌ Session check failed:', error);
            api.clearTokens();
            this.updateUI();
        }
    }
    
    // Fetch current user
    async fetchUser() {
        try {
            console.log('👤 Fetching user info...');
            const user = await api.getMe();
            this.user = user;
            this.isAuthenticated = true;
            localStorage.setItem(CONFIG.STORAGE_KEYS.USER, JSON.stringify(user));
            this.updateUI();
            console.log('✅ User fetched:', user.email);
            
            // Dispatch event for other modules
            window.dispatchEvent(new CustomEvent('auth:changed', { detail: { user } }));
            
            return user;
        } catch (error) {
            console.error('❌ Failed to fetch user:', error);
            throw error;
        }
    }
    
    // Update UI based on auth state
    updateUI() {
        const loginBtn = document.getElementById('login-btn');
        const logoutBtn = document.getElementById('logout-btn');
        const authInfo = document.getElementById('auth-info');
        const userEmail = document.getElementById('user-email');
        const userRole = document.getElementById('user-role');
        const userCredits = document.getElementById('user-credits');
        const adminTab = document.querySelector('[data-tab="admin"]');
        
        if (this.isAuthenticated && this.user) {
            loginBtn.style.display = 'none';
            logoutBtn.style.display = 'inline-flex';
            authInfo.style.display = 'flex';
            
            userEmail.textContent = this.user.email;
            userRole.textContent = this.user.role;
            userRole.className = `user-role role-${this.user.role}`;
            userCredits.textContent = `${this.user.credits} credits`;
            
            // Show/hide admin tab
            if (adminTab) {
                adminTab.style.display = this.user.role === 'admin' ? 'inline-flex' : 'none';
            }
        } else {
            loginBtn.style.display = 'inline-flex';
            logoutBtn.style.display = 'none';
            authInfo.style.display = 'none';
            
            if (adminTab) {
                adminTab.style.display = 'none';
            }
        }
    }
    
    // Check if user is admin
    isAdmin() {
        return this.user?.role === 'admin';
    }
    
    // Refresh user data
    async refreshUser() {
        if (this.isAuthenticated) {
            await this.fetchUser();
        }
    }
}

// Export singleton
const auth = new Auth();
export default auth;
