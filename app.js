// URL Shortener Analytics - Frontend

// Auth utilities
const AUTH = {
    getToken: () => localStorage.getItem('access_token'),
    setToken: (token) => localStorage.setItem('access_token', token),
    clearToken: () => localStorage.removeItem('access_token'),
    headers: () => {
        const token = AUTH.getToken();
        return token ? { 'Authorization': `Bearer ${token}` } : {};
    },
    isAuthenticated: () => !!AUTH.getToken()
};

// API helper with error handling
async function apiFetch(url, options = {}) {
    const response = await fetch(url, {
        ...options,
        headers: {
            ...options.headers,
            ...AUTH.headers(),
            'Content-Type': 'application/json'
        }
    });
    if (!response.ok) {
        const err = await response.json().catch(() => ({detail: 'Error'}));
        throw new Error(err.detail || `HTTP ${response.status}`);
    }
    return response.json();
}

// Utility: show/hide messages
function showError(elementId, message) {
    const el = document.getElementById(elementId);
    el.textContent = message;
    el.classList.remove('hidden');
    setTimeout(() => el.classList.add('hidden'), 5000);
}
function showSuccess(elementId, message) {
    const el = document.getElementById(elementId);
    el.textContent = message;
    el.classList.remove('hidden');
    setTimeout(() => el.classList.add('hidden'), 5000);
}

// Initialization based on page
document.addEventListener('DOMContentLoaded', () => {
    const path = window.location.pathname;
    if (path === '/login') {
        initLogin();
    } else if (path === '/register') {
        initRegister();
    } else if (path === '/dashboard') {
        initDashboard();
    }
});

// === LOGIN PAGE ===
function initLogin() {
    const form = document.getElementById('login-form');
    if (!form) return;

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const email = document.getElementById('email').value;
        const password = document.getElementById('password').value;

        try {
            const data = await apiFetch('/auth/login', {
                method: 'POST',
                body: JSON.stringify({ username: email, password: password })
            });
            AUTH.setToken(data.access_token);
            window.location.href = '/dashboard';
        } catch (err) {
            showError('error-message', err.message);
        }
    });
}

// === REGISTER PAGE ===
function initRegister() {
    const form = document.getElementById('register-form');
    if (!form) return;

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const email = document.getElementById('email').value;
        const password = document.getElementById('password').value;
        const confirmPassword = document.getElementById('confirm-password').value;

        if (password !== confirmPassword) {
            showError('error-message', 'Паролі не співпадають');
            return;
        }
        if (password.length < 8) {
            showError('error-message', 'Пароль має бути не менше 8 символів');
            return;
        }

        try {
            await apiFetch('/auth/register', {
                method: 'POST',
                body: JSON.stringify({ email, password })
            });
            // Show success and redirect to login after delay
            showSuccess('success-message', 'Реєстрація успішна! Тепер увійдіть.');
            setTimeout(() => {
                window.location.href = '/login';
            }, 2000);
        } catch (err) {
            showError('error-message', err.message);
        }
    });
}

// === DASHBOARD ===
async function initDashboard() {
    if (!AUTH.isAuthenticated()) {
        window.location.href = '/login';
        return;
    }

    try {
        // Get user info
        const user = await apiFetch('/auth/me');
        document.getElementById('user-email').textContent = user.email;

        // Load URLs
        await loadUrls();

        // Event listeners
        document.getElementById('logout-btn').addEventListener('click', logout);
        document.getElementById('create-url-form').addEventListener('submit', handleCreateUrl);
        document.getElementById('close-stats').addEventListener('click', closeStatsModal);
        document.getElementById('stats-modal').addEventListener('click', (e) => {
            if (e.target.id === 'stats-modal') closeStatsModal();
        });
    } catch (err) {
        if (err.message.includes('401') || err.message.includes('validation')) {
            AUTH.clearToken();
            window.location.href = '/login';
        } else {
            showError('create-error', err.message);
        }
    }
}

async function loadUrls() {
    try {
        const urls = await apiFetch('/urls/');
        renderUrls(urls);
        document.getElementById('total-urls').textContent = `Всього: ${urls.length}`;
        document.getElementById('urls-loading').classList.add('hidden');
        if (urls.length === 0) {
            document.getElementById('urls-empty').classList.remove('hidden');
        } else {
            document.getElementById('urls-list').classList.remove('hidden');
        }
    } catch (err) {
        showError('create-error', err.message);
    }
}

function renderUrls(urls) {
    const container = document.getElementById('urls-list');
    container.innerHTML = urls.map(url => `
        <div class="bg-white bg-opacity-5 p-4 rounded-lg border border-white border-opacity-10 hover:bg-opacity-10 transition">
            <div class="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                <div class="flex-1 min-w-0">
                    <div class="flex items-center gap-2 mb-1">
                        <span class="text-pink-400 font-mono text-lg">${url.short_code}</span>
                        <span class="text-xs px-2 py-1 bg-green-500 bg-opacity-20 text-green-300 rounded-full">Active</span>
                    </div>
                    <a href="${url.original_url}" target="_blank" class="text-gray-300 hover:text-white truncate block mb-1" title="${url.original_url}">
                        ${url.original_url}
                    </a>
                    <div class="text-sm text-gray-400">
                        Створено: ${new Date(url.created_at).toLocaleDateString('uk-UA')} |
                        Кліків: <span class="text-pink-400 font-bold">${url.click_count}</span>
                    </div>
                </div>
                <div class="flex gap-2">
                    <button onclick="viewStats(${url.id})" class="px-4 py-2 bg-blue-500 bg-opacity-20 hover:bg-opacity-30 border border-blue-500 rounded-lg text-sm">
                        📊 Статистика
                    </button>
                    <button onclick="deleteUrl(${url.id})" class="px-4 py-2 bg-red-500 bg-opacity-20 hover:bg-opacity-30 border border-red-500 rounded-lg text-sm">
                        🗑️ Видалити
                    </button>
                </div>
            </div>
        </div>
    `).join('');
}

async function handleCreateUrl(e) {
    e.preventDefault();
    const originalUrl = document.getElementById('original-url').value;
    const customCode = document.getElementById('custom-code').value.trim() || null;
    const expiresDays = document.getElementById('expires-days').value.trim();

    const payload = { original_url: originalUrl };
    if (customCode) payload.custom_code = customCode;
    if (expiresDays) payload.expires_in_days = parseInt(expiresDays);

    try {
        const newUrl = await apiFetch('/urls/', {
            method: 'POST',
            body: JSON.stringify(payload)
        });

        e.target.reset();
        document.getElementById('create-error').classList.add('hidden');
        document.getElementById('new-short-url').textContent = `${window.location.origin}/s/${newUrl.short_code}`;
        document.getElementById('create-success').classList.remove('hidden');
        setTimeout(loadUrls, 1000);
    } catch (err) {
        showError('create-error', err.message);
    }
}

async function deleteUrl(urlId) {
    if (!confirm('Ви впевнені, що хочете видалити це посилання?')) return;
    try {
        await apiFetch(`/urls/${urlId}`, { method: 'DELETE' });
        loadUrls();
    } catch (err) {
        showError('create-error', err.message);
    }
}

async function viewStats(urlId) {
    try {
        const stats = await apiFetch(`/urls/${urlId}/stats`);
        renderStats(stats);
        document.getElementById('stats-modal').classList.remove('hidden');
    } catch (err) {
        showError('create-error', err.message);
    }
}

function renderStats(stats) {
    const container = document.getElementById('stats-content');
    const clicksByDayHtml = Object.entries(stats.clicks_by_day)
        .map(([day, count]) => `
            <div class="flex justify-between py-2 border-b border-gray-700">
                <span>${day}</span>
                <span class="font-bold text-pink-400">${count} кліків</span>
            </div>
        `).join('');

    const recentHtml = stats.recent_clicks.map(click => `
        <div class="text-sm py-2 border-b border-gray-700">
            <div class="flex justify-between">
                <span>${new Date(click.timestamp).toLocaleString('uk-UA')}</span>
                <span class="text-gray-400">${click.ip_address || 'N/A'}</span>
            </div>
            <div class="text-gray-500 truncate">${click.referrer || 'Direct'}</div>
        </div>
    `).join('');

    container.innerHTML = `
        <div class="grid md:grid-cols-2 gap-6 mb-6">
            <div class="bg-white bg-opacity-10 p-4 rounded-lg text-center">
                <div class="text-4xl font-bold text-pink-400">${stats.total_clicks}</div>
                <div class="text-sm text-gray-400">Всього кліків</div>
            </div>
            <div class="bg-white bg-opacity-10 p-4 rounded-lg text-center">
                <div class="text-4xl font-bold text-blue-400">${Object.keys(stats.clicks_by_day).length}</div>
                <div class="text-sm text-gray-400">Унікальних днів</div>
            </div>
        </div>

        <h4 class="text-lg font-bold mb-3">Кліки по днях</h4>
        <div class="bg-white bg-opacity-5 p-4 rounded-lg mb-6 max-h-48 overflow-y-auto">
            ${clicksByDayHtml || '<p class="text-gray-400">Немає даних</p>'}
        </div>

        <h4 class="text-lg font-bold mb-3">Останні кліки</h4>
        <div class="bg-white bg-opacity-5 p-4 rounded-lg max-h-64 overflow-y-auto">
            ${recentHtml || '<p class="text-gray-400">Немає даних</p>'}
        </div>
    `;
}

function closeStatsModal() {
    document.getElementById('stats-modal').classList.add('hidden');
}

function logout() {
    AUTH.clearToken();
    window.location.href = '/';
}