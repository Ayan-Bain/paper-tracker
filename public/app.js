document.addEventListener('DOMContentLoaded', () => {
    // DOM Elements
    const loginView = document.getElementById('login-view');
    const dashboardView = document.getElementById('dashboard-view');
    
    const loginForm = document.getElementById('login-form');
    const loginBtn = document.getElementById('login-btn');
    const loginError = document.getElementById('login-error');
    
    const usageForm = document.getElementById('usage-form');
    const logUsageBtn = document.getElementById('log-usage-btn');
    const usageError = document.getElementById('usage-error');
    const usageSuccess = document.getElementById('usage-success');
    
    const passwordForm = document.getElementById('password-form');
    const changePwdBtn = document.getElementById('change-pwd-btn');
    const pwdError = document.getElementById('pwd-error');
    const pwdSuccess = document.getElementById('pwd-success');
    
    // Modal elements
    const pwdModal = document.getElementById('pwd-modal');
    const openPwdModalBtn = document.getElementById('open-pwd-modal-btn');
    const closeModalBtn = document.getElementById('close-modal-btn');
    const pwdModalDesc = document.getElementById('pwd-modal-desc');

    const logoutBtn = document.getElementById('logout-btn');
    const userDisplay = document.getElementById('user-display');
    const remainingCount = document.getElementById('remaining-count');
    const quotaProgress = document.getElementById('quota-progress');
    const historyList = document.getElementById('history-list');

    // State
    const TOTAL_PAGES = 250;
    
    // Switch View
    const showView = (viewId) => {
        document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
        document.getElementById(viewId).classList.add('active');
    };

    // UI Helpers
    const setButtonLoading = (btn, isLoading) => {
        const textArea = btn.querySelector('.btn-text');
        const loader = btn.querySelector('.loader');
        if (isLoading) {
            btn.disabled = true;
            textArea.classList.add('hidden');
            loader.classList.remove('hidden');
        } else {
            btn.disabled = false;
            textArea.classList.remove('hidden');
            loader.classList.add('hidden');
        }
    };

    const formatDate = (dateString) => {
        const d = new Date(dateString);
        return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
    };

    // Modal Helpers
    let isForcedChange = false;

    const openModal = (forced = false) => {
        isForcedChange = forced;
        pwdModal.classList.remove('hidden');
        // small timeout for transition
        setTimeout(() => pwdModal.classList.add('active'), 10);
        
        if (forced) {
            closeModalBtn.classList.add('hidden');
            pwdModalDesc.textContent = "You must change your password on first login.";
        } else {
            closeModalBtn.classList.remove('hidden');
            pwdModalDesc.textContent = "Please update your credentials.";
        }
    };

    const closeModal = () => {
        if (isForcedChange) return; // Cannot close if forced
        pwdModal.classList.remove('active');
        setTimeout(() => pwdModal.classList.add('hidden'), 300);
        passwordForm.reset();
        pwdError.textContent = '';
        pwdSuccess.textContent = '';
    };

    const renderDashboard = (data) => {
        userDisplay.textContent = data.username.charAt(0).toUpperCase() + data.username.slice(1);
        remainingCount.textContent = data.remainingPages;
        
        // Update Progress Bar
        const percentage = Math.max(0, (data.remainingPages / TOTAL_PAGES) * 100);
        quotaProgress.style.width = `${percentage}%`;
        
        // Color coding progress bar based on remaining
        if (data.remainingPages < 50) {
            quotaProgress.style.backgroundColor = 'var(--error-color)';
        } else if (data.remainingPages < 100) {
            quotaProgress.style.backgroundColor = '#fb8f44';
        } else {
            quotaProgress.style.backgroundColor = 'var(--primary-color)';
        }

        // Render History
        historyList.innerHTML = '';
        if (data.history.length === 0) {
            historyList.innerHTML = '<li class="history-item"><div class="history-details"><div class="history-text">No usage logged yet.</div></div></li>';
        } else {
            data.history.forEach(item => {
                const li = document.createElement('li');
                li.className = 'history-item';
                li.innerHTML = `
                    <div class="history-icon">
                        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>
                    </div>
                    <div class="history-details">
                        <div class="history-text">Logged <strong>${item.amount}</strong> page${item.amount !== 1 ? 's' : ''}</div>
                        <div class="history-date">${formatDate(item.timestamp)}</div>
                    </div>
                `;
                historyList.appendChild(li);
            });
        }
    };

    const checkAuthAndLoad = async () => {
        const token = localStorage.getItem('token');
        if (!token) {
            showView('login-view');
            return;
        }

        try {
            const res = await fetch('/api/me', {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            const data = await res.json();
            
            if (res.ok) {
                renderDashboard(data);
                showView('dashboard-view');

                if (data.isFirstLogin) {
                    openModal(true);
                }
            } else {
                localStorage.removeItem('token');
                showView('login-view');
            }
        } catch (err) {
            console.error(err);
            localStorage.removeItem('token');
            showView('login-view');
        }
    };

    // Event Listeners
    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        loginError.textContent = '';
        setButtonLoading(loginBtn, true);

        const username = document.getElementById('username').value;
        const password = document.getElementById('password').value;

        try {
            const res = await fetch('/api/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username, password })
            });
            
            const data = await res.json();
            
            if (res.ok) {
                localStorage.setItem('token', data.token);
                
                if (data.isFirstLogin) {
                    showView('dashboard-view'); // We still show dashboard behind the modal
                    renderDashboard(data); // Provide some context behind it, wait actually /api/me returns it.
                    openModal(true);
                } else {
                    await checkAuthAndLoad();
                }
                
            } else {
                loginError.textContent = data.error || 'Login failed';
            }
        } catch (err) {
            loginError.textContent = 'Network error. Please try again.';
        } finally {
            setButtonLoading(loginBtn, false);
        }
    });

    usageForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        usageError.textContent = '';
        usageSuccess.textContent = '';
        setButtonLoading(logUsageBtn, true);

        const token = localStorage.getItem('token');
        const amount = document.getElementById('pages-used').value;

        try {
            const res = await fetch('/api/usage', {
                method: 'POST',
                headers: { 
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({ amount })
            });
            
            const data = await res.json();
            
            if (res.ok) {
                usageSuccess.textContent = 'Usage successfully logged!';
                document.getElementById('pages-used').value = '';
                
                // Get updated username implicitly or rely on me call
                // Actually the API returns updated remainingPages and history, but does not return username.
                // We could fetch /api/me again, or just manually update. Let's fetch /api/me for simplicity and consistency.
                await checkAuthAndLoad();
                
                setTimeout(() => { usageSuccess.textContent = ''; }, 3000);
            } else {
                // The prompt requires: "Display a clear, red error message if they attempt to do so [overdraft]"
                usageError.textContent = data.error || 'Failed to log usage.';
            }
        } catch (err) {
            usageError.textContent = 'Network error. Please try again.';
        } finally {
            setButtonLoading(logUsageBtn, false);
        }
    });

    passwordForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        pwdError.textContent = '';
        pwdSuccess.textContent = '';
        setButtonLoading(changePwdBtn, true);

        const token = localStorage.getItem('token');
        const currentPassword = document.getElementById('current-password').value;
        const newPassword = document.getElementById('new-password').value;

        try {
            const res = await fetch('/api/change-password', {
                method: 'POST',
                headers: { 
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({ currentPassword, newPassword })
            });
            
            const data = await res.json();
            
            if (res.ok) {
                pwdSuccess.textContent = 'Password updated!';
                document.getElementById('current-password').value = '';
                document.getElementById('new-password').value = '';
                
                setTimeout(() => { 
                    pwdSuccess.textContent = '';
                    if (isForcedChange) {
                        isForcedChange = false;
                        closeModal();
                    }
                }, 1500);
            } else {
                pwdError.textContent = data.error || 'Failed to update password.';
            }
        } catch (err) {
            pwdError.textContent = 'Network error. Please try again.';
        } finally {
            setButtonLoading(changePwdBtn, false);
        }
    });

    logoutBtn.addEventListener('click', () => {
        localStorage.removeItem('token');
        showView('login-view');
        // Reset form
        document.getElementById('login-form').reset();
    });

    // Modal Listeners
    if (openPwdModalBtn) {
        openPwdModalBtn.addEventListener('click', () => openModal(false));
    }
    closeModalBtn.addEventListener('click', closeModal);

    // Initial load
    checkAuthAndLoad();
});
