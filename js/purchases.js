/* ==============================================
   المشتريات — Purchases (Admin only)
   ============================================== */
const PurchasesPage = (function () {

    function render() {
        const products = DB.getProducts();
        const todayPurchases = DB.getTodayPurchases();
        const totalToday = todayPurchases.reduce((s, p) => s + (p.total_cost || 0), 0);

        return `
            <!-- Add Purchase Form -->
            <div class="card" style="border:2px solid var(--color-border);">
                <div class="d-flex align-center gap-sm mb-md">
                    <span style="font-size:1.3rem;">📥</span>
                    <span style="font-weight:700;">تسجيل مشتراة جديدة</span>
                </div>

                <div class="form-group">
                    <label class="form-label">الصنف</label>
                    <select class="form-select" id="pur-product">
                        <option value="">اختر صنف...</option>
                        ${products.map(p => `
                            <option value="${p.id}">${p.name} (مخزون: ${p.current_stock} ${p.unit})</option>
                        `).join('')}
                    </select>
                </div>

                <div style="display:grid;grid-template-columns:1fr 1fr;gap:var(--space-sm);">
                    <div class="form-group">
                        <label class="form-label">الكمية</label>
                        <input type="number" class="form-input" id="pur-quantity" min="1" step="1"
                               placeholder="0" style="text-align:center;">
                    </div>
                    <div class="form-group">
                        <label class="form-label">سعر الشراء</label>
                        <input type="number" class="form-input" id="pur-purchase-price" min="0" step="0.01"
                               placeholder="0.00" style="text-align:center;">
                    </div>
                </div>

                <div style="display:grid;grid-template-columns:1fr 1fr;gap:var(--space-sm);">
                    <div class="form-group">
                        <label class="form-label">سعر البيع</label>
                        <input type="number" class="form-input" id="pur-selling-price" min="0" step="0.01"
                               placeholder="0.00" style="text-align:center;">
                    </div>
                    <div class="form-group">
                        <label class="form-label">الإجمالي</label>
                        <input type="text" class="form-input" id="pur-total" value="0.00" readonly
                               style="text-align:center;background:var(--color-primary-surface);font-weight:700;color:var(--color-primary);">
                    </div>
                </div>

                <div class="form-group">
                    <label class="form-label">طريقة الدفع</label>
                    <div class="payment-type-group">
                        <button type="button" class="payment-type-btn active" data-type="نقدي">نقدي</button>
                        <button type="button" class="payment-type-btn" data-type="دين">دين</button>
                    </div>
                </div>

                <div class="form-group">
                    <label class="form-label">اسم المورد (اختياري)</label>
                    <input type="text" class="form-input" id="pur-supplier" placeholder="اسم المورد...">
                </div>

                <button type="button" class="btn btn-primary" id="save-purchase-btn">
                    📥 تسجيل المشتراة
                </button>
            </div>

            <!-- Today's Purchases -->
            <div class="section-divider">
                <span>مشتريات اليوم (${DB.formatNum(totalToday)})</span>
            </div>

            <div id="purchases-list">
                ${renderPurchasesList(todayPurchases)}
            </div>
        `;
    }

    function renderPurchasesList(purchases) {
        if (purchases.length === 0) {
            return `
                <div class="empty-state">
                    <div class="empty-state-icon">📥</div>
                    <div class="empty-state-text">لا توجد مشتريات اليوم</div>
                </div>`;
        }

        return purchases.map(p => `
            <div class="list-item" style="cursor:default;">
                <div class="list-item-icon" style="background:var(--color-info-light);color:var(--color-info);">📦</div>
                <div class="list-item-content">
                    <div class="list-item-title">${p.product_name || 'صنف'}</div>
                    <div class="list-item-subtitle">${p.quantity} × ${DB.formatNum(p.purchase_price)}${p.supplier_name ? ' — ' + p.supplier_name : ''}</div>
                </div>
                <div class="list-item-value">
                    <div class="list-item-amount">${DB.formatNum(p.total_cost)}</div>
                    <div class="list-item-tag">
                        ${p.payment_type === 'نقدي'
                            ? '<span class="badge badge-cash">نقدي</span>'
                            : `<span class="badge badge-credit">دين</span>${!p.paid ? '<button class="badge-btn-pay" data-id="' + p.id + '">سداد</button>' : '<span class="badge badge-cash" style="margin-top:2px;">مسدد</span>'}`
                        }
                    </div>
                </div>
            </div>
        `).join('');
    }

    let selectedPaymentType = 'نقدي';

    function init() {
        selectedPaymentType = 'نقدي';

        // Auto-fill prices when product is selected
        const productSelect = document.getElementById('pur-product');
        if (productSelect) {
            productSelect.addEventListener('change', () => {
                const product = DB.getProduct(Number(productSelect.value));
                if (product) {
                    document.getElementById('pur-purchase-price').value = product.purchase_price;
                    document.getElementById('pur-selling-price').value = product.selling_price;
                    calcTotal();
                }
            });
        }

        // Calculate total on input
        const qtyInput = document.getElementById('pur-quantity');
        const priceInput = document.getElementById('pur-purchase-price');
        if (qtyInput) qtyInput.addEventListener('input', calcTotal);
        if (priceInput) priceInput.addEventListener('input', calcTotal);

        // Payment type buttons
        document.querySelectorAll('.payment-type-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('.payment-type-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                selectedPaymentType = btn.dataset.type;
            });
        });

        // Save purchase
        const saveBtn = document.getElementById('save-purchase-btn');
        if (saveBtn) {
            saveBtn.addEventListener('click', savePurchase);
        }

        // Bind pay buttons for unpaid debts
        bindPayButtons();
    }

    function calcTotal() {
        const qty = Number(document.getElementById('pur-quantity').value) || 0;
        const price = Number(document.getElementById('pur-purchase-price').value) || 0;
        const totalEl = document.getElementById('pur-total');
        if (totalEl) totalEl.value = DB.formatNum(qty * price);
    }

    function savePurchase() {
        const productId = Number(document.getElementById('pur-product').value);
        if (!productId) {
            App.toast('الرجاء اختيار صنف', 'error');
            return;
        }

        const quantity = Number(document.getElementById('pur-quantity').value);
        if (!quantity || quantity <= 0) {
            App.toast('الرجاء إدخال كمية صحيحة', 'error');
            return;
        }

        const purchasePrice = Number(document.getElementById('pur-purchase-price').value);
        const sellingPrice = Number(document.getElementById('pur-selling-price').value);

        if (purchasePrice <= 0) {
            App.toast('الرجاء إدخال سعر شراء صحيح', 'error');
            return;
        }

        const product = DB.getProduct(productId);

        DB.addPurchase({
            product_id: productId,
            product_name: product ? product.name : '',
            quantity,
            purchase_price: purchasePrice,
            selling_price: sellingPrice,
            payment_type: selectedPaymentType,
            supplier_name: document.getElementById('pur-supplier').value.trim() || ''
        });

        App.toast('تم تسجيل المشتراة بنجاح ✓', 'success');

        // Refresh the page
        window.location.hash = '#purchases';
    }

    function bindPayButtons() {
        document.querySelectorAll('.badge-btn-pay').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const id = Number(btn.dataset.id);
                DB.markPurchasePaid(id);
                App.toast('تم تسجيل السداد ✓', 'success');
                // Refresh list
                const todayPurchases = DB.getTodayPurchases();
                const totalToday = todayPurchases.reduce((s, p) => s + (p.total_cost || 0), 0);
                document.getElementById('purchases-list').innerHTML = renderPurchasesList(todayPurchases);
                const divider = document.querySelector('.section-divider span');
                if (divider) divider.textContent = `مشتريات اليوم (${DB.formatNum(totalToday)})`;
                bindPayButtons();
            });
        });
    }

    return { render, init };
})();
