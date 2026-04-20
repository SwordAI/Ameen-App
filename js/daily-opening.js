/* ==============================================
   افتتاح اليوم — Daily Opening (Admin only)
   ============================================== */
const DailyOpeningPage = (function () {

    function render() {
        const opening = DB.getTodayOpening();

        if (opening) {
            // Already set — show read-only
            return `
                <div class="card" style="border-right:4px solid var(--color-success);">
                    <div class="d-flex align-center gap-sm mb-md">
                        <span style="font-size:1.5rem;">✅</span>
                        <span style="font-weight:700;color:var(--color-success);">تم تسجيل افتتاح اليوم</span>
                    </div>
                    <div class="opening-display">
                        <div class="opening-display-row">
                            <span class="text-secondary">التاريخ</span>
                            <span class="fw-bold">${opening.date}</span>
                        </div>
                        <div class="opening-display-row">
                            <span class="text-secondary">الكاش الافتتاحي</span>
                            <span class="fw-extra" style="font-size:1.5rem;color:var(--color-primary);">${DB.formatNum(opening.opening_cash)}</span>
                        </div>
                        <div class="opening-display-row">
                            <span class="text-secondary">سُجّل بواسطة</span>
                            <span class="fw-bold">${opening.created_by}</span>
                        </div>
                    </div>
                </div>

                <button type="button" class="btn btn-secondary" onclick="window.location.hash='#dashboard'">
                    ← العودة للوحة اليوم
                </button>
            `;
        }

        // Not set — show form
        return `
            <div class="card" style="border-right:4px solid var(--color-accent);">
                <div class="d-flex align-center gap-sm mb-md">
                    <span style="font-size:1.5rem;">☀️</span>
                    <span style="font-weight:700;color:var(--color-accent-dark);">افتتاح يوم جديد</span>
                </div>
                <p class="text-secondary" style="font-size:0.85rem;margin-bottom:var(--space-md);">
                    أدخل المبلغ النقدي المتوفر لديك في بداية اليوم
                </p>

                <div class="form-group">
                    <label class="form-label">التاريخ</label>
                    <input type="text" class="form-input" value="${DB.getToday()}" readonly
                           style="background:var(--color-bg);font-weight:700;">
                </div>

                <div class="form-group">
                    <label class="form-label">الكاش الافتتاحي</label>
                    <input type="number" class="form-input" id="opening-cash" min="0" step="0.01"
                           placeholder="0.00" style="font-size:1.5rem;font-weight:800;text-align:center;">
                </div>

                <button type="button" class="btn btn-primary" id="save-opening-btn">
                    💰 تسجيل الافتتاح
                </button>
            </div>
        `;
    }

    function init() {
        const saveBtn = document.getElementById('save-opening-btn');
        if (saveBtn) {
            saveBtn.addEventListener('click', () => {
                const cash = Number(document.getElementById('opening-cash').value);
                if (cash < 0) {
                    App.toast('الرجاء إدخال مبلغ صحيح', 'error');
                    return;
                }

                const result = DB.addDailyOpening({ opening_cash: cash });
                if (result) {
                    App.toast('تم تسجيل افتتاح اليوم بنجاح ✓', 'success');
                    window.location.hash = '#dashboard';
                } else {
                    App.toast('تم تسجيل الافتتاح مسبقاً', 'error');
                }
            });

            // Focus on input
            const input = document.getElementById('opening-cash');
            if (input) input.focus();
        }
    }

    return { render, init };
})();
