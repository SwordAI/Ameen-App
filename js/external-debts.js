/* ==============================================
   ديون خارجية — External Debts (Admin only)
   ============================================== */
const ExternalDebtsPage = (function () {

    let selectedType = 'علي';

    function render() {
        selectedType = 'علي';
        const debts = DB.getExternalDebts();
        const activeDebts = debts.filter(d => d.status === 'قائم');
        const totalOwed = activeDebts.filter(d => d.type === 'علي').reduce((s, d) => s + d.amount, 0);
        const totalOwedToMe = activeDebts.filter(d => d.type === 'لي').reduce((s, d) => s + d.amount, 0);

        return `
            <!-- Summary Cards -->
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:var(--space-sm);margin-bottom:var(--space-md);">
                <div class="metric-card expense">
                    <div class="metric-label">علي (أدين)</div>
                    <div class="metric-value" style="font-size:1.2rem;">${DB.formatNum(totalOwed)}</div>
                </div>
                <div class="metric-card cash">
                    <div class="metric-label">لي (مستحق)</div>
                    <div class="metric-value" style="font-size:1.2rem;">${DB.formatNum(totalOwedToMe)}</div>
                </div>
            </div>

            <!-- Add Debt Form -->
            <div class="card" style="border:2px solid var(--color-border);">
                <div class="d-flex align-center gap-sm mb-md">
                    <span style="font-size:1.3rem;">📝</span>
                    <span style="font-weight:700;">تسجيل دين خارجي جديد</span>
                </div>

                <div class="form-group">
                    <label class="form-label">الوصف</label>
                    <input type="text" class="form-input" id="debt-desc" placeholder="وصف الدين...">
                </div>

                <div class="form-group">
                    <label class="form-label">المبلغ</label>
                    <input type="number" class="form-input" id="debt-amount" min="0.01" step="0.01"
                           placeholder="0.00" style="font-size:1.2rem;font-weight:700;text-align:center;">
                </div>

                <div class="form-group">
                    <label class="form-label">النوع</label>
                    <div class="payment-type-group">
                        <button type="button" class="payment-type-btn active" data-type="علي">علي (أنا مدين)</button>
                        <button type="button" class="payment-type-btn" data-type="لي">لي (مستحق لي)</button>
                    </div>
                </div>

                <button type="button" class="btn btn-accent" id="save-debt-btn">
                    💳 تسجيل الدين
                </button>
            </div>

            <!-- Debts List -->
            <div class="section-divider"><span>كل الديون الخارجية</span></div>

            <div id="debts-list">
                ${renderDebtsList(debts)}
            </div>
        `;
    }

    function renderDebtsList(debts) {
        if (debts.length === 0) {
            return `
                <div class="empty-state">
                    <div class="empty-state-icon">💳</div>
                    <div class="empty-state-text">لا توجد ديون خارجية</div>
                </div>`;
        }

        // Sort: active first, then settled
        const sorted = [...debts].sort((a, b) => {
            if (a.status === 'قائم' && b.status !== 'قائم') return -1;
            if (a.status !== 'قائم' && b.status === 'قائم') return 1;
            return b.id - a.id;
        });

        return sorted.map(d => `
            <div class="list-item ${d.status === 'مسدد' ? 'debt-settled' : ''}" style="cursor:default;">
                <div class="list-item-icon" style="background:${d.type === 'علي' ? 'var(--color-danger-light)' : 'var(--color-success-light)'};color:${d.type === 'علي' ? 'var(--color-danger)' : 'var(--color-success)'};">
                    ${d.type === 'علي' ? '📤' : '📥'}
                </div>
                <div class="list-item-content">
                    <div class="list-item-title">${d.description}</div>
                    <div class="list-item-subtitle">${d.date} — ${d.type === 'علي' ? 'علي' : 'لي'}</div>
                </div>
                <div class="list-item-value">
                    <div class="list-item-amount ${d.type === 'علي' ? 'text-danger' : 'text-success'}">${DB.formatNum(d.amount)}</div>
                    <div class="list-item-tag">
                        ${d.status === 'قائم'
                            ? `<button class="badge-btn-pay" data-id="${d.id}">تسديد</button>`
                            : '<span class="badge badge-cash">مسدد ✓</span>'
                        }
                    </div>
                </div>
            </div>
        `).join('');
    }

    function init() {
        // Type selector
        document.querySelectorAll('.payment-type-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('.payment-type-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                selectedType = btn.dataset.type;
            });
        });

        // Save debt
        const saveBtn = document.getElementById('save-debt-btn');
        if (saveBtn) {
            saveBtn.addEventListener('click', () => {
                const desc = document.getElementById('debt-desc').value.trim();
                if (!desc) {
                    App.toast('الرجاء إدخال وصف الدين', 'error');
                    return;
                }

                const amount = Number(document.getElementById('debt-amount').value);
                if (!amount || amount <= 0) {
                    App.toast('الرجاء إدخال مبلغ صحيح', 'error');
                    return;
                }

                DB.addExternalDebt({
                    description: desc,
                    amount,
                    type: selectedType,
                    status: 'قائم'
                });

                App.toast('تم تسجيل الدين بنجاح ✓', 'success');
                window.location.hash = '#external-debts';
            });
        }

        bindSettleButtons();
    }

    function bindSettleButtons() {
        document.querySelectorAll('.badge-btn-pay').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const id = Number(btn.dataset.id);
                DB.updateExternalDebt(id, { status: 'مسدد' });
                App.toast('تم تسديد الدين ✓', 'success');

                // Refresh
                window.location.hash = '#external-debts';
            });
        });
    }

    return { render, init };
})();
