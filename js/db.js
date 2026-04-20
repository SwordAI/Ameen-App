/* ==============================================
   أمين — Data Layer (localStorage)
   ============================================== */
const DB = (function () {
    const KEYS = {
        products: 'ameen_products',
        customers: 'ameen_customers',
        invoices: 'ameen_invoices',
        collections: 'ameen_collections',
        expenses: 'ameen_expenses',
        users: 'ameen_users',
        session: 'ameen_session',
        dailyOpening: 'ameen_daily_opening',
        purchases: 'ameen_purchases',
        entitlements: 'ameen_entitlements',
        externalDebts: 'ameen_external_debts',
        initialized: 'ameen_initialized'
    };

    // ---- Helpers ----
    function getData(key) {
        try {
            const d = localStorage.getItem(key);
            return d ? JSON.parse(d) : [];
        } catch (e) { return []; }
    }

    function setData(key, data) {
        localStorage.setItem(key, JSON.stringify(data));
    }

    function nextId(items) {
        if (!items.length) return 1;
        return Math.max(...items.map(i => i.id || 0)) + 1;
    }

    function getToday() {
        const d = new Date();
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        return `${y}-${m}-${day}`;
    }

    function isToday(dateStr) {
        return dateStr === getToday();
    }

    function formatNum(n) {
        return Number(n || 0).toLocaleString('en', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        });
    }

    // ---- Auth ----
    function getUsers() { return getData(KEYS.users); }

    function login(username, password) {
        const users = getUsers();
        const user = users.find(u => u.username === username && u.password === password);
        if (user) {
            localStorage.setItem(KEYS.session, JSON.stringify({ username: user.username, role: user.role }));
            return user;
        }
        return null;
    }

    function logout() {
        localStorage.removeItem(KEYS.session);
    }

    function getSession() {
        try {
            const s = localStorage.getItem(KEYS.session);
            return s ? JSON.parse(s) : null;
        } catch (e) { return null; }
    }

    function isAdmin() {
        const s = getSession();
        return s && s.role === 'admin';
    }

    function isSeller() {
        const s = getSession();
        return s && s.role === 'seller';
    }

    // ---- Products ----
    function getProducts() { return getData(KEYS.products); }
    function getProduct(id) { return getProducts().find(p => p.id === Number(id)); }

    function addProduct(p) {
        const all = getProducts();
        p.id = nextId(all);
        p.current_stock = Number(p.current_stock) || 0;
        p.purchase_price = Number(p.purchase_price) || 0;
        p.selling_price = Number(p.selling_price) || 0;
        p.unit = p.unit || 'قطعة';
        all.push(p);
        setData(KEYS.products, all);
        return p;
    }

    function updateProduct(id, updates) {
        const all = getProducts();
        const idx = all.findIndex(p => p.id === Number(id));
        if (idx === -1) return null;
        if (updates.purchase_price !== undefined) updates.purchase_price = Number(updates.purchase_price);
        if (updates.selling_price !== undefined) updates.selling_price = Number(updates.selling_price);
        if (updates.current_stock !== undefined) updates.current_stock = Number(updates.current_stock);
        all[idx] = { ...all[idx], ...updates };
        setData(KEYS.products, all);
        return all[idx];
    }

    // ---- Customers ----
    function getCustomers() { return getData(KEYS.customers); }
    function getCustomer(id) { return getCustomers().find(c => c.id === Number(id)); }

    function addCustomer(c) {
        const all = getCustomers();
        c.id = nextId(all);
        c.balance = Number(c.balance) || 0;
        all.push(c);
        setData(KEYS.customers, all);
        return c;
    }

    function updateCustomer(id, updates) {
        const all = getCustomers();
        const idx = all.findIndex(c => c.id === Number(id));
        if (idx === -1) return null;
        all[idx] = { ...all[idx], ...updates };
        setData(KEYS.customers, all);
        return all[idx];
    }

    // ---- Invoices ----
    function getInvoices() { return getData(KEYS.invoices); }
    function getInvoice(id) { return getInvoices().find(i => i.id === Number(id)); }
    function getTodayInvoices() { return getInvoices().filter(i => isToday(i.date)); }
    function getCustomerInvoices(cid) { return getInvoices().filter(i => i.customer_id === Number(cid)); }

    function addInvoice(inv) {
        const all = getInvoices();
        inv.id = nextId(all);
        inv.date = inv.date || getToday();

        // Calculate subtotal from items
        const subtotal = inv.items.reduce((s, it) => s + (it.line_total || 0), 0);
        inv.subtotal = subtotal;

        // Calculate discount
        inv.discount_type = inv.discount_type || 'مبلغ ثابت';
        inv.discount_value = Number(inv.discount_value) || 0;

        if (inv.discount_type === 'نسبة مئوية') {
            inv.discount_amount = subtotal * (inv.discount_value / 100);
        } else {
            inv.discount_amount = inv.discount_value;
        }
        inv.discount_amount = Math.min(inv.discount_amount, subtotal);

        // Final total after discount
        inv.total_amount = subtotal - inv.discount_amount;

        // Payment logic
        if (inv.payment_type === 'نقدي') {
            inv.cash_amount = inv.total_amount;
            inv.credit_amount = 0;
        } else if (inv.payment_type === 'دين') {
            inv.cash_amount = 0;
            inv.credit_amount = inv.total_amount;
        }
        // For مختلط the values are already set by the form

        inv.cash_amount = Number(inv.cash_amount) || 0;
        inv.credit_amount = Number(inv.credit_amount) || 0;

        // Damaged goods default
        inv.damaged_items = inv.damaged_items || [];

        // Created by
        const session = getSession();
        inv.created_by = session ? session.username : '';

        all.push(inv);
        setData(KEYS.invoices, all);

        // Reduce stock for sold items
        const products = getProducts();
        inv.items.forEach(item => {
            const pidx = products.findIndex(p => p.id === item.product_id);
            if (pidx !== -1) {
                products[pidx].current_stock = Math.max(0, products[pidx].current_stock - item.quantity);
            }
        });

        // Process damaged items
        inv.damaged_items.forEach(dmg => {
            if (dmg.action === 'مستحقات') {
                // Add damaged quantity back to stock (took them from customer)
                const pidx = products.findIndex(p => p.id === dmg.product_id);
                if (pidx !== -1) {
                    products[pidx].current_stock += Number(dmg.quantity);
                }
                // Create entitlement record
                addEntitlement({
                    customer_id: inv.customer_id,
                    product_id: dmg.product_id,
                    product_name: dmg.product_name,
                    quantity_owed: Number(dmg.quantity),
                    invoice_id: inv.id,
                    date: inv.date,
                    status: 'معلق'
                });
            }
            // If action = 'استُبدل': net zero stock change, just recorded
        });

        setData(KEYS.products, products);

        // Add credit to customer balance
        if (inv.credit_amount > 0) {
            const cust = getCustomer(inv.customer_id);
            if (cust) {
                updateCustomer(cust.id, { balance: (cust.balance || 0) + inv.credit_amount });
            }
        }

        return inv;
    }

    // ---- Debt Collections ----
    function getCollections() { return getData(KEYS.collections); }
    function getTodayCollections() { return getCollections().filter(c => isToday(c.date)); }
    function getCustomerCollections(cid) { return getCollections().filter(c => c.customer_id === Number(cid)); }

    function addCollection(col) {
        const all = getCollections();
        col.id = nextId(all);
        col.date = col.date || getToday();
        col.amount = Number(col.amount) || 0;
        const session = getSession();
        col.created_by = session ? session.username : '';
        all.push(col);
        setData(KEYS.collections, all);

        // Reduce customer balance
        const cust = getCustomer(col.customer_id);
        if (cust) {
            const newBal = Math.max(0, (cust.balance || 0) - col.amount);
            updateCustomer(cust.id, { balance: newBal });
        }

        return col;
    }

    // ---- Expenses ----
    function getExpenses() { return getData(KEYS.expenses); }
    function getTodayExpenses() { return getExpenses().filter(e => isToday(e.date)); }

    function addExpense(exp) {
        const all = getExpenses();
        exp.id = nextId(all);
        exp.date = exp.date || getToday();
        exp.amount = Number(exp.amount) || 0;
        const session = getSession();
        exp.created_by = session ? session.username : '';
        all.push(exp);
        setData(KEYS.expenses, all);
        return exp;
    }

    function deleteExpense(id) {
        let all = getExpenses();
        all = all.filter(e => e.id !== Number(id));
        setData(KEYS.expenses, all);
    }

    // ---- Daily Opening (افتتاح اليوم) ----
    function getDailyOpenings() { return getData(KEYS.dailyOpening); }

    function getTodayOpening() {
        return getDailyOpenings().find(o => o.date === getToday()) || null;
    }

    function addDailyOpening(opening) {
        const all = getDailyOpenings();
        // Only one per day
        if (all.find(o => o.date === getToday())) return null;
        opening.id = nextId(all);
        opening.date = getToday();
        opening.opening_cash = Number(opening.opening_cash) || 0;
        const session = getSession();
        opening.created_by = session ? session.username : '';
        all.push(opening);
        setData(KEYS.dailyOpening, all);
        return opening;
    }

    // ---- Purchases (المشتريات) ----
    function getPurchases() { return getData(KEYS.purchases); }
    function getTodayPurchases() { return getPurchases().filter(p => isToday(p.date)); }

    function addPurchase(pur) {
        const all = getPurchases();
        pur.id = nextId(all);
        pur.date = pur.date || getToday();
        pur.quantity = Number(pur.quantity) || 0;
        pur.purchase_price = Number(pur.purchase_price) || 0;
        pur.selling_price = Number(pur.selling_price) || 0;
        pur.total_cost = pur.quantity * pur.purchase_price;
        pur.paid = pur.payment_type === 'نقدي'; // cash purchases are auto-paid
        const session = getSession();
        pur.created_by = session ? session.username : '';
        all.push(pur);
        setData(KEYS.purchases, all);

        // Update product stock and prices
        const product = getProduct(pur.product_id);
        if (product) {
            updateProduct(pur.product_id, {
                current_stock: product.current_stock + pur.quantity,
                purchase_price: pur.purchase_price,
                selling_price: pur.selling_price
            });
        }

        return pur;
    }

    function markPurchasePaid(id) {
        const all = getPurchases();
        const idx = all.findIndex(p => p.id === Number(id));
        if (idx === -1) return null;
        all[idx].paid = true;
        setData(KEYS.purchases, all);
        return all[idx];
    }

    // ---- Customer Entitlements (مستحقات الزبائن) ----
    function getEntitlements() { return getData(KEYS.entitlements); }
    function getCustomerEntitlements(cid) { return getEntitlements().filter(e => e.customer_id === Number(cid)); }
    function getPendingEntitlements(cid) { return getCustomerEntitlements(cid).filter(e => e.status === 'معلق'); }
    function getAllPendingEntitlements() { return getEntitlements().filter(e => e.status === 'معلق'); }

    function addEntitlement(ent) {
        const all = getEntitlements();
        ent.id = nextId(all);
        all.push(ent);
        setData(KEYS.entitlements, all);
        return ent;
    }

    function fulfillEntitlement(id) {
        const all = getEntitlements();
        const idx = all.findIndex(e => e.id === Number(id));
        if (idx === -1) return null;
        all[idx].status = 'تم التوفية';
        setData(KEYS.entitlements, all);

        // Reduce stock for the replacement items given
        const ent = all[idx];
        const product = getProduct(ent.product_id);
        if (product) {
            updateProduct(ent.product_id, {
                current_stock: Math.max(0, product.current_stock - ent.quantity_owed)
            });
        }

        return all[idx];
    }

    // ---- External Debts (ديون خارجية) ----
    function getExternalDebts() { return getData(KEYS.externalDebts); }

    function addExternalDebt(debt) {
        const all = getExternalDebts();
        debt.id = nextId(all);
        debt.date = debt.date || getToday();
        debt.amount = Number(debt.amount) || 0;
        const session = getSession();
        debt.created_by = session ? session.username : '';
        all.push(debt);
        setData(KEYS.externalDebts, all);
        return debt;
    }

    function updateExternalDebt(id, updates) {
        const all = getExternalDebts();
        const idx = all.findIndex(d => d.id === Number(id));
        if (idx === -1) return null;
        all[idx] = { ...all[idx], ...updates };
        setData(KEYS.externalDebts, all);
        return all[idx];
    }

    // ---- Daily Dashboard Stats ----
    function getDailyStats() {
        const inv = getTodayInvoices();
        const col = getTodayCollections();
        const exp = getTodayExpenses();
        const pur = getTodayPurchases();
        const opening = getTodayOpening();
        const allProducts = getProducts();
        const allCustomers = getCustomers();
        const allPurchases = getPurchases();
        const allExternalDebts = getExternalDebts();

        const totalSales = inv.reduce((s, i) => s + (i.total_amount || 0), 0);
        const totalCash = inv.reduce((s, i) => s + (i.cash_amount || 0), 0);
        const totalCredit = inv.reduce((s, i) => s + (i.credit_amount || 0), 0);
        const totalCollections = col.reduce((s, c) => s + c.amount, 0);
        const totalExpenses = exp.reduce((s, e) => s + e.amount, 0);

        // Purchases today
        const cashPurchasesToday = pur.filter(p => p.payment_type === 'نقدي').reduce((s, p) => s + (p.total_cost || 0), 0);
        const debtPurchasesToday = pur.filter(p => p.payment_type === 'دين').reduce((s, p) => s + (p.total_cost || 0), 0);

        // Opening cash
        const openingCash = opening ? opening.opening_cash : 0;

        // === معي (What I have) ===
        const cashOnHand = openingCash + totalCash + totalCollections - totalExpenses - cashPurchasesToday;
        const stockValue = allProducts.reduce((s, p) => s + (p.current_stock * p.purchase_price), 0);
        const totalCustomerDebt = allCustomers.reduce((s, c) => s + (c.balance || 0), 0);

        // === علي (What I owe) ===
        const supplierDebts = allPurchases.filter(p => p.payment_type === 'دين' && !p.paid).reduce((s, p) => s + (p.total_cost || 0), 0);
        const externalDebtsOwed = allExternalDebts.filter(d => d.type === 'علي' && d.status === 'قائم').reduce((s, d) => s + d.amount, 0);

        // Profit calculation (per invoice, minus discounts)
        let totalProfit = 0;
        inv.forEach(i => {
            let invoiceProfit = 0;
            (i.items || []).forEach(it => {
                invoiceProfit += ((it.unit_price || 0) - (it.cost_price || 0)) * (it.quantity || 0);
            });
            invoiceProfit -= (i.discount_amount || 0);
            totalProfit += invoiceProfit;
        });

        // Net calculations
        const totalMaee = cashOnHand + stockValue + totalCustomerDebt;
        const totalAlay = supplierDebts + externalDebtsOwed;
        const netProfit = (totalMaee - totalAlay) - openingCash;

        return {
            totalSales,
            totalCash,
            cashReceived: totalCash + totalCollections,
            totalCredit,
            totalCollections,
            totalExpenses,
            netCash: totalCash + totalCollections - totalExpenses,
            totalProfit,
            invoiceCount: inv.length,
            todayInvoices: inv,
            todayExpenses: exp,
            todayCollections: col,
            todayPurchases: pur,
            // New dashboard fields
            openingCash,
            cashOnHand,
            stockValue,
            totalCustomerDebt,
            supplierDebts,
            externalDebtsOwed,
            cashPurchasesToday,
            debtPurchasesToday,
            totalMaee,
            totalAlay,
            netProfit,
            hasOpening: !!opening
        };
    }

    // ---- Seed Data ----
    function initSeedData() {
        // Always ensure users exist
        if (!localStorage.getItem(KEYS.users) || getData(KEYS.users).length === 0) {
            setData(KEYS.users, [
                { id: 1, username: 'admin', password: 'admin123', role: 'admin' },
                { id: 2, username: 'seller', password: 'seller123', role: 'seller' }
            ]);
        }

        if (localStorage.getItem(KEYS.initialized)) return;

        const today = getToday();

        const products = [
            { id: 1, name: 'زيت عباد الشمس 1 لتر', purchase_price: 2.5, selling_price: 3.5, unit: 'قطعة', current_stock: 95 },
            { id: 2, name: 'أرز بسمتي 5 كغ', purchase_price: 12, selling_price: 15, unit: 'كيس', current_stock: 48 },
            { id: 3, name: 'سكر أبيض 1 كغ', purchase_price: 3, selling_price: 4, unit: 'كيس', current_stock: 73 },
            { id: 4, name: 'طحين 2 كغ', purchase_price: 4, selling_price: 5.5, unit: 'كيس', current_stock: 58 },
            { id: 5, name: 'شاي أحمر 100 كيس', purchase_price: 5, selling_price: 7, unit: 'علبة', current_stock: 38 },
            { id: 6, name: 'حليب بودرة 400غ', purchase_price: 8, selling_price: 10.5, unit: 'علبة', current_stock: 35 },
            { id: 7, name: 'معجون طماطم 400غ', purchase_price: 2, selling_price: 3, unit: 'علبة', current_stock: 67 },
            { id: 8, name: 'صابون غسيل', purchase_price: 3, selling_price: 4.5, unit: 'قطعة', current_stock: 45 },
            { id: 9, name: 'معكرونة 500غ', purchase_price: 1.5, selling_price: 2.5, unit: 'كيس', current_stock: 86 },
            { id: 10, name: 'زيت زيتون 1 لتر', purchase_price: 15, selling_price: 19, unit: 'قطعة', current_stock: 23 }
        ];

        const customers = [
            { id: 1, name: 'سوبرماركت الأمانة', phone: '0791234567', balance: 150 },
            { id: 2, name: 'بقالة النور', phone: '0797654321', balance: 138 },
            { id: 3, name: 'ميني ماركت الصفا', phone: '0781112233', balance: 19 },
            { id: 4, name: 'سوبرماركت الفرح', phone: '0799887766', balance: 150 },
            { id: 5, name: 'بقالة الشام', phone: '0785556677', balance: 0 }
        ];

        const invoices = [
            {
                id: 1, date: today, customer_id: 1, customer_name: 'سوبرماركت الأمانة',
                payment_type: 'نقدي', cash_amount: 45.5, credit_amount: 0,
                subtotal: 45.5, discount_type: 'مبلغ ثابت', discount_value: 0, discount_amount: 0,
                total_amount: 45.5,
                items: [
                    { product_id: 1, product_name: 'زيت عباد الشمس 1 لتر', quantity: 5, unit_price: 3.5, cost_price: 2.5, line_total: 17.5 },
                    { product_id: 3, product_name: 'سكر أبيض 1 كغ', quantity: 7, unit_price: 4, cost_price: 3, line_total: 28 }
                ],
                damaged_items: [], notes: '', created_by: 'admin'
            },
            {
                id: 2, date: today, customer_id: 2, customer_name: 'بقالة النور',
                payment_type: 'دين', cash_amount: 0, credit_amount: 63,
                subtotal: 63, discount_type: 'مبلغ ثابت', discount_value: 0, discount_amount: 0,
                total_amount: 63,
                items: [
                    { product_id: 2, product_name: 'أرز بسمتي 5 كغ', quantity: 2, unit_price: 15, cost_price: 12, line_total: 30 },
                    { product_id: 5, product_name: 'شاي أحمر 100 كيس', quantity: 2, unit_price: 7, cost_price: 5, line_total: 14 },
                    { product_id: 9, product_name: 'معكرونة 500غ', quantity: 4, unit_price: 2.5, cost_price: 1.5, line_total: 10 },
                    { product_id: 7, product_name: 'معجون طماطم 400غ', quantity: 3, unit_price: 3, cost_price: 2, line_total: 9 }
                ],
                damaged_items: [], notes: '', created_by: 'admin'
            },
            {
                id: 3, date: today, customer_id: 3, customer_name: 'ميني ماركت الصفا',
                payment_type: 'مختلط', cash_amount: 30, credit_amount: 19,
                subtotal: 49, discount_type: 'مبلغ ثابت', discount_value: 0, discount_amount: 0,
                total_amount: 49,
                items: [
                    { product_id: 10, product_name: 'زيت زيتون 1 لتر', quantity: 2, unit_price: 19, cost_price: 15, line_total: 38 },
                    { product_id: 4, product_name: 'طحين 2 كغ', quantity: 2, unit_price: 5.5, cost_price: 4, line_total: 11 }
                ],
                damaged_items: [], notes: '', created_by: 'admin'
            }
        ];

        const collections = [
            { id: 1, date: today, customer_id: 4, customer_name: 'سوبرماركت الفرح', amount: 50, notes: 'دفعة جزئية', created_by: 'admin' }
        ];

        const expenses = [
            { id: 1, date: today, category: 'ديزل', amount: 25, notes: 'تعبئة الصباح', created_by: 'admin' },
            { id: 2, date: today, category: 'أكل', amount: 8, notes: 'غداء', created_by: 'admin' }
        ];

        setData(KEYS.products, products);
        setData(KEYS.customers, customers);
        setData(KEYS.invoices, invoices);
        setData(KEYS.collections, collections);
        setData(KEYS.expenses, expenses);
        localStorage.setItem(KEYS.initialized, 'true');
    }

    // ---- Reset All Data ----
    function resetAllData() {
        // Clear all transactional data
        setData(KEYS.invoices, []);
        setData(KEYS.collections, []);
        setData(KEYS.expenses, []);
        setData(KEYS.dailyOpening, []);
        setData(KEYS.purchases, []);
        setData(KEYS.entitlements, []);
        setData(KEYS.externalDebts, []);

        // Reset customer balances to 0
        const customers = getData(KEYS.customers);
        customers.forEach(c => { c.balance = 0; });
        setData(KEYS.customers, customers);

        // Reset product stock to 0
        const products = getData(KEYS.products);
        products.forEach(p => { p.current_stock = 0; });
        setData(KEYS.products, products);
    }

    // ---- Public API ----
    return {
        initSeedData,
        // Auth
        login, logout, getSession, isAdmin, isSeller,
        // Products
        getProducts, getProduct, addProduct, updateProduct,
        // Customers
        getCustomers, getCustomer, addCustomer, updateCustomer,
        // Invoices
        getInvoices, getInvoice, getTodayInvoices, getCustomerInvoices, addInvoice,
        // Collections
        getCollections, getTodayCollections, getCustomerCollections, addCollection,
        // Expenses
        getExpenses, getTodayExpenses, addExpense, deleteExpense,
        // Daily Opening
        getDailyOpenings, getTodayOpening, addDailyOpening,
        // Purchases
        getPurchases, getTodayPurchases, addPurchase, markPurchasePaid,
        // Entitlements
        getEntitlements, getCustomerEntitlements, getPendingEntitlements, getAllPendingEntitlements,
        addEntitlement, fulfillEntitlement,
        // External Debts
        getExternalDebts, addExternalDebt, updateExternalDebt,
        // Stats & Helpers
        getDailyStats, getToday, formatNum,
        // Reset
        resetAllData
    };
})();

