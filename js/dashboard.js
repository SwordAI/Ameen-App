/* ==============================================
   لوحة اليوم — Daily Dashboard
   ============================================== */
const DashboardPage = (function () {

    function render() {
        const stats = DB.getDailyStats();
        const session = DB.getSession();
        const isAdmin = session && session.role === 'admin';

        // Payment type badge
        function payBadge(type) {
            if (type === 'نقدي') return '<span class="badge badge-cash">نقدي</span>';
            if (type === 'دين') return '<span class="badge badge-credit">دين</span>';
            return '<span class="badge badge-mixed">مختلط</span>';
        }

        // Admin quick actions (only for admin)
        let adminActionsHtml = '';
        if (isAdmin) {
            const openingStatus = stats.hasOpening
                ? `<span class="admin-action-status status-done">✓ تم</span>`
                : `<span class="admin-action-status status-pending">⏳ مطلوب</span>`;

            adminActionsHtml = `
                <div class="admin-actions-grid">
                    <a href="#daily-opening" class="admin-action-card opening-card">
                        <div class="admin-action-icon">☀️</div>
                        <div class="admin-action-label">افتتاح اليوم</div>
                        ${openingStatus}
                    </a>
                    <a href="#purchases" class="admin-action-card purchases-card">
                        <div class="admin-action-icon">📥</div>
                        <div class="admin-action-label">المشتريات</div>
                        <span class="admin-action-status">${stats.todayPurchases.length} اليوم</span>
                    </a>
                    <a href="#external-debts" class="admin-action-card debts-card">
                        <div class="admin-action-icon">💳</div>
                        <div class="admin-action-label">ديون خارجية</div>
                    </a>
                </div>
            `;
        }

        // === معي Section ===
        let maeeHtml = `
            <div class="dashboard-section-header">
                <span class="section-icon">💰</span>
                <span class="section-title-text">معي</span>
            </div>
            <div class="metrics-grid metrics-3col">
                <div class="metric-card cash">
                    <div class="metric-label">كاش معي</div>
                    <div class="metric-value">${DB.formatNum(stats.cashOnHand)}</div>
                    <div class="metric-sub">نقدي في اليد</div>
                </div>
                <div class="metric-card sales">
                    <div class="metric-label">بضاعة</div>
                    <div class="metric-value">${DB.formatNum(stats.stockValue)}</div>
                    <div class="metric-sub">قيمة المخزون</div>
                </div>
                <div class="metric-card debt">
                    <div class="metric-label">ذمم الزبائن</div>
                    <div class="metric-value">${DB.formatNum(stats.totalCustomerDebt)}</div>
                    <div class="metric-sub">ديون عند الزبائن</div>
                </div>
            </div>
        `;

        // === علي Section ===
        let alayHtml = `
            <div class="dashboard-section-header alay">
                <span class="section-icon">📤</span>
                <span class="section-title-text">علي</span>
            </div>
            <div class="metrics-grid metrics-2col">
                <div class="metric-card expense">
                    <div class="metric-label">ديون مورد</div>
                    <div class="metric-value">${DB.formatNum(stats.supplierDebts)}</div>
                    <div class="metric-sub">مشتريات دين</div>
                </div>
                <div class="metric-card expense" style="background:linear-gradient(135deg, #FFEDD5 0%, #FED7AA 100%);color:#9A3412;">
                    <div class="metric-label">ديون خارجية</div>
                    <div class="metric-value">${DB.formatNum(stats.externalDebtsOwed)}</div>
                    <div class="metric-sub">التزامات أخرى</div>
                </div>
            </div>
        `;

        // === صافي الربح ===
        let profitHtml = `
            <div class="net-profit-card ${stats.netProfit >= 0 ? 'profit-positive' : 'profit-negative'}">
                <div class="profit-label">صافي الربح</div>
                <div class="profit-value">${DB.formatNum(stats.netProfit)}</div>
                <div class="profit-breakdown">
                    <span>معي: ${DB.formatNum(stats.totalMaee)}</span>
                    <span>—</span>
                    <span>علي: ${DB.formatNum(stats.totalAlay)}</span>
                    <span>—</span>
                    <span>رأس المال: ${DB.formatNum(stats.openingCash)}</span>
                </div>
            </div>
        `;

        // === Today's Activity Summary ===
        let activityHtml = `
            <div class="metrics-grid metrics-3col" style="margin-top:var(--space-sm);">
                <div class="metric-card" style="background:var(--color-surface);border:1px solid var(--color-border);">
                    <div class="metric-label" style="color:var(--color-text-secondary);">مبيعات</div>
                    <div class="metric-value" style="color:var(--color-text);font-size:1.1rem;">${DB.formatNum(stats.totalSales)}</div>
                    <div class="metric-sub" style="color:var(--color-text-muted);">${stats.invoiceCount} فاتورة</div>
                </div>
                <div class="metric-card" style="background:var(--color-surface);border:1px solid var(--color-border);">
                    <div class="metric-label" style="color:var(--color-text-secondary);">تحصيل</div>
                    <div class="metric-value" style="color:var(--color-success);font-size:1.1rem;">${DB.formatNum(stats.totalCollections)}</div>
                    <div class="metric-sub" style="color:var(--color-text-muted);">${stats.todayCollections.length} عملية</div>
                </div>
                <div class="metric-card" style="background:var(--color-surface);border:1px solid var(--color-border);">
                    <div class="metric-label" style="color:var(--color-text-secondary);">مصاريف</div>
                    <div class="metric-value" style="color:var(--color-danger);font-size:1.1rem;">${DB.formatNum(stats.totalExpenses)}</div>
                    <div class="metric-sub" style="color:var(--color-text-muted);">${stats.todayExpenses.length} مصروف</div>
                </div>
            </div>
        `;

        // === Today's invoices list ===
        let invoicesList = '';
        if (stats.todayInvoices.length === 0) {
            invoicesList = `
                <div class="empty-state">
                    <div class="empty-state-icon">🧾</div>
                    <div class="empty-state-text">لا توجد فواتير اليوم</div>
                    <div class="empty-state-sub">ابدأ بإنشاء فاتورة بيع جديدة</div>
                </div>`;
        } else {
            invoicesList = stats.todayInvoices.map(inv => `
                <div class="list-item" onclick="App.viewInvoice(${inv.id})">
                    <div class="list-item-icon" style="background:var(--color-primary-surface);color:var(--color-primary);">🧾</div>
                    <div class="list-item-content">
                        <div class="list-item-title">${inv.customer_name}</div>
                        <div class="list-item-subtitle">${inv.items.length} أصناف${(inv.discount_amount || 0) > 0 ? ' — خصم ' + DB.formatNum(inv.discount_amount) : ''}</div>
                    </div>
                    <div class="list-item-value">
                        <div class="list-item-amount">${DB.formatNum(inv.total_amount)}</div>
                        <div class="list-item-tag">${payBadge(inv.payment_type)}</div>
                    </div>
                </div>
            `).join('');
        }

        return `
            ${adminActionsHtml}
            ${maeeHtml}
            ${alayHtml}
            ${profitHtml}
            ${activityHtml}

            <div class="section-divider"><span>فواتير اليوم</span></div>
            ${invoicesList}
        `;
    }

    function init() {
        // No special event binding needed for dashboard
    }

    return { render, init };
})();
