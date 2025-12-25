// ═══════════════════════════════════════════════════════════════════
// API - HTTP Client & API Utilities
// ═══════════════════════════════════════════════════════════════════

import CONFIG from './config.js?v=7';

class Api {
    constructor() {
        this.baseUrl = CONFIG.API_URL;
    }
    
    // Get access token from storage
    getAccessToken() {
        return localStorage.getItem(CONFIG.STORAGE_KEYS.ACCESS_TOKEN);
    }
    
    // Get refresh token from storage
    getRefreshToken() {
        return localStorage.getItem(CONFIG.STORAGE_KEYS.REFRESH_TOKEN);
    }
    
    // Set tokens in storage
    setTokens(accessToken, refreshToken = null) {
        if (accessToken) {
            localStorage.setItem(CONFIG.STORAGE_KEYS.ACCESS_TOKEN, accessToken);
        }
        if (refreshToken) {
            localStorage.setItem(CONFIG.STORAGE_KEYS.REFRESH_TOKEN, refreshToken);
        }
        console.log('🔑 Tokens stored:', { 
            access: accessToken ? accessToken.substring(0, 20) + '...' : null,
            refresh: refreshToken ? refreshToken.substring(0, 20) + '...' : null
        });
    }
    
    // Clear tokens from storage
    clearTokens() {
        localStorage.removeItem(CONFIG.STORAGE_KEYS.ACCESS_TOKEN);
        localStorage.removeItem(CONFIG.STORAGE_KEYS.REFRESH_TOKEN);
        localStorage.removeItem(CONFIG.STORAGE_KEYS.USER);
        console.log('🗑️ Tokens cleared');
    }
    
    // Build headers for requests
    buildHeaders(authenticated = true, contentType = 'application/json') {
        const headers = {};
        
        if (contentType) {
            headers['Content-Type'] = contentType;
        }
        
        if (authenticated) {
            const token = this.getAccessToken();
            console.log('🔑 Building headers, token:', token ? token.substring(0, 30) + '...' : 'NONE');
            if (token) {
                headers['Authorization'] = `Bearer ${token}`;
            }
        }
        
        return headers;
    }
    
    // Generic request method
    async request(endpoint, options = {}) {
        const {
            method = 'GET',
            body = null,
            authenticated = true,
            contentType = 'application/json',
            params = {}
        } = options;
        
        // Build URL with query params
        let url = `${this.baseUrl}${endpoint}`;
        const queryParams = new URLSearchParams();
        
        Object.entries(params).forEach(([key, value]) => {
            if (value !== null && value !== undefined && value !== '') {
                queryParams.append(key, value);
            }
        });
        
        const queryString = queryParams.toString();
        if (queryString) {
            url += `?${queryString}`;
        }
        
        // Build request config
        const config = {
            method,
            headers: this.buildHeaders(authenticated, contentType)
        };
        
        if (body && method !== 'GET') {
            config.body = contentType === 'application/json' 
                ? JSON.stringify(body) 
                : body;
        }
        
        console.log(`📡 API ${method} ${endpoint}`, { authenticated, hasBody: !!body });
        
        try {
            const response = await fetch(url, config);
            
            // Handle token refresh if 401
            if (response.status === 401 && authenticated) {
                console.log('⚠️ Got 401, attempting token refresh...');
                const refreshed = await this.refreshAccessToken();
                if (refreshed) {
                    // Retry request with new token
                    config.headers = this.buildHeaders(true, contentType);
                    const retryResponse = await fetch(url, config);
                    return this.handleResponse(retryResponse);
                } else {
                    // Clear tokens and throw
                    this.clearTokens();
                    window.dispatchEvent(new CustomEvent('auth:logout'));
                    throw new Error('Session expired. Please login again.');
                }
            }
            
            return this.handleResponse(response);
        } catch (error) {
            console.error('❌ API Error:', error);
            throw error;
        }
    }
    
    // Handle response parsing and error handling
    async handleResponse(response) {
        let data;
        const contentType = response.headers.get('content-type');
        
        if (contentType && contentType.includes('application/json')) {
            data = await response.json();
        } else {
            data = await response.text();
        }
        
        if (!response.ok) {
            const error = new Error(data.detail || data.message || 'Request failed');
            error.status = response.status;
            error.data = data;
            throw error;
        }
        
        return data;
    }
    
    // Refresh access token - sends refresh_token in body as expected by backend
    async refreshAccessToken() {
        const refreshToken = this.getRefreshToken();
        if (!refreshToken) {
            console.log('❌ No refresh token available');
            return false;
        }
        
        try {
            console.log('🔄 Refreshing token...');
            const response = await fetch(`${this.baseUrl}/auth/refresh`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ refresh_token: refreshToken })
            });
            
            if (!response.ok) {
                console.log('❌ Token refresh failed:', response.status);
                return false;
            }
            
            const data = await response.json();
            this.setTokens(data.access_token, data.refresh_token);
            console.log('✅ Token refreshed successfully');
            return true;
        } catch (error) {
            console.error('❌ Token refresh error:', error);
            return false;
        }
    }
    
    // ═══════════════════════════════════════════════════════════════════
    // AUTH ENDPOINTS
    // ═══════════════════════════════════════════════════════════════════
    
    async register(email) {
        return this.request('/auth/register', {
            method: 'POST',
            body: { email },
            authenticated: false
        });
    }
    
    async verifyOtp(email, otp, password = null) {
        const body = { email, otp };
        if (password) body.password = password;
        
        return this.request('/auth/verify', {
            method: 'POST',
            body,
            authenticated: false
        });
    }
    
    async login(email, password) {
        return this.request('/auth/login', {
            method: 'POST',
            body: { email, password },
            authenticated: false
        });
    }
    
    async logout() {
        const refreshToken = this.getRefreshToken();
        if (refreshToken) {
            try {
                await this.request('/auth/logout', {
                    method: 'POST',
                    body: { refresh_token: refreshToken }
                });
            } catch (error) {
                console.error('Logout error:', error);
            }
        }
        this.clearTokens();
    }
    
    async getMe() {
        return this.request('/auth/me');
    }
    
    async setPassword(password) {
        return this.request('/auth/set-password', {
            method: 'POST',
            body: { password }
        });
    }
    
    getGoogleAuthUrl() {
        return `${this.baseUrl}/auth/google`;
    }
    
    // ═══════════════════════════════════════════════════════════════════
    // JOBS ENDPOINTS
    // ═══════════════════════════════════════════════════════════════════
    
    async getJobs(params = {}) {
        return this.request('/jobs', { params });
    }
    
    async refreshJobs() {
        return this.request('/jobs/refresh', { method: 'POST' });
    }
    
    async saveJob(jobId) {
        return this.request(`/jobs/${jobId}/action`, { 
            method: 'POST',
            body: { action: 'saved' }
        });
    }
    
    async unsaveJob(jobId) {
        return this.request(`/jobs/${jobId}/action`, { 
            method: 'POST',
            body: { action: 'new' }
        });
    }
    
    async applyJob(jobId) {
        return this.request(`/jobs/${jobId}/action`, { 
            method: 'POST',
            body: { action: 'applied' }
        });
    }
    
    async hideJob(jobId) {
        return this.request(`/jobs/${jobId}/action`, { 
            method: 'POST',
            body: { action: 'hidden' }
        });
    }
    
    async unhideJob(jobId) {
        return this.request(`/jobs/${jobId}/action`, { 
            method: 'POST',
            body: { action: 'new' }
        });
    }
    
    // ═══════════════════════════════════════════════════════════════════
    // CONTESTS ENDPOINTS
    // ═══════════════════════════════════════════════════════════════════
    
    async getContests(params = {}) {
        return this.request('/contests', { params });
    }
    
    async refreshContests() {
        return this.request('/contests/refresh', { method: 'GET' });
    }
    
    async addContestToCalendar(contestId) {
        return this.request(`/contests/${contestId}/calendar`, { method: 'POST' });
    }
    
    // ═══════════════════════════════════════════════════════════════════
    // ADMIN ENDPOINTS
    // ═══════════════════════════════════════════════════════════════════
    
    async getUsers(params = {}) {
        return this.request('/admin/users', { params });
    }
    
    async updateUserRole(email, role) {
        return this.request('/admin/promote', {
            method: 'POST',
            body: { email, role }
        });
    }
    
    async updateUserCredits(email, newCredits, currentCredits) {
        // Backend expects adjustment amount, not absolute value
        const amount = newCredits - currentCredits;
        return this.request('/admin/credits', {
            method: 'POST',
            body: { email, amount }
        });
    }
    
    async toggleUserActive(userId) {
        // TODO: Add backend endpoint for this
        throw new Error('Toggle active not implemented');
    }
}

// Export singleton instance
const api = new Api();
export default api;
