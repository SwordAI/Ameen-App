/* ==============================================
   تسجيل الدخول — Login Page
   ============================================== */
const AuthPage = (function () {

    function render() {
        return `
            <div class="login-screen">
                <div class="login-card">
                    <div class="login-icon-ring">
                        <div class="login-icon">🔐</div>
                    </div>
                    <div class="login-logo">أمين</div>
                    <div class="login-subtitle">نظام إدارة الموزع المتنقل</div>

                    <div class="form-group">
                        <label class="form-label">اسم المستخدم</label>
                        <input type="text" class="form-input" id="login-username"
                               placeholder="أدخل اسم المستخدم" autocomplete="username"
                               dir="ltr" style="text-align:right;">
                    </div>

                    <div class="form-group">
                        <label class="form-label">كلمة المرور</label>
                        <input type="password" class="form-input" id="login-password"
                               placeholder="أدخل كلمة المرور" autocomplete="current-password"
                               dir="ltr" style="text-align:right;">
                    </div>

                    <div id="login-error" class="login-error" style="display:none;"></div>

                    <button type="button" class="btn btn-primary login-btn" id="login-btn">
                        تسجيل الدخول
                    </button>

                    <div class="login-hint">
                        مدير: admin / admin123 &nbsp;|&nbsp; بائع: seller / seller123
                    </div>
                </div>
            </div>
        `;
    }

    function init() {
        const loginBtn = document.getElementById('login-btn');
        const usernameInput = document.getElementById('login-username');
        const passwordInput = document.getElementById('login-password');
        const errorEl = document.getElementById('login-error');

        if (loginBtn) {
            loginBtn.addEventListener('click', doLogin);
        }

        if (passwordInput) {
            passwordInput.addEventListener('keypress', (e) => {
                if (e.key === 'Enter') doLogin();
            });
        }

        if (usernameInput) {
            usernameInput.addEventListener('keypress', (e) => {
                if (e.key === 'Enter') passwordInput.focus();
            });
            usernameInput.focus();
        }

        function doLogin() {
            const username = usernameInput.value.trim();
            const password = passwordInput.value.trim();

            if (!username || !password) {
                showError('الرجاء إدخال اسم المستخدم وكلمة المرور');
                return;
            }

            // Add loading state
            loginBtn.disabled = true;
            loginBtn.textContent = 'جاري الدخول...';

            setTimeout(() => {
                const user = DB.login(username, password);
                if (user) {
                    App.onLoginSuccess();
                } else {
                    showError('اسم المستخدم أو كلمة المرور غير صحيحة');
                    passwordInput.value = '';
                    passwordInput.focus();
                    loginBtn.disabled = false;
                    loginBtn.textContent = 'تسجيل الدخول';
                }
            }, 300);
        }

        function showError(msg) {
            errorEl.textContent = msg;
            errorEl.style.display = 'block';
            errorEl.style.animation = 'none';
            errorEl.offsetHeight;
            errorEl.style.animation = 'fadeIn 0.3s ease';
            setTimeout(() => { errorEl.style.display = 'none'; }, 3000);
        }
    }

    return { render, init };
})();
