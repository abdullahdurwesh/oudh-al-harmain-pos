// Add the Project URL and anon/publishable key from Supabase > Project Settings > API.
// Do NOT use the service_role key in a browser.
const SUPABASE_URL = "https://snwrljrccwyuybztyoad.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_qwBDbzlfF_haaZUsDjkW1Q_0s6Qyf6A";



// ==========================================
// SUPABASE CONNECTION
// ==========================================

const db = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_ANON_KEY
);

const message = document.getElementById("message");
const appPanel = document.getElementById("app");
const loginBox = document.getElementById("loginBox");

let currentRole = "";


// ==========================================
// COMMON HELPERS
// ==========================================

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[char]);
}

// ==========================================
// DASHBOARD
// ==========================================
async function loadDashboard() {
    const recent = document.getElementById("dashRecentSales");
    if (!recent) return;
    recent.innerHTML = '<tr><td colspan="4">Loading...</td></tr>';
    const start = new Date(); start.setHours(0, 0, 0, 0);
    const end = new Date(start); end.setDate(end.getDate() + 1);
    try {
        const [salesResult, productsResult] = await Promise.all([
            db.from("pos_sales").select("sale_number,total,payment_method,created_at").gte("created_at", start.toISOString()).lt("created_at", end.toISOString()).order("created_at", {ascending:false}).limit(8),
            db.from("products").select("id,stock,low_stock_limit")
        ]);
        if (salesResult.error) throw salesResult.error;
        if (productsResult.error) throw productsResult.error;
        const sales = salesResult.data || [];
        const products = productsResult.data || [];
        document.getElementById("dashOrders").textContent = String(sales.length);
        document.getElementById("dashProducts").textContent = String(products.length);
        document.getElementById("dashLowStock").textContent = String(products.filter(p => Number(p.stock || 0) <= Number(p.low_stock_limit || 0)).length);
        const salesCard = document.getElementById("dashSalesCard");
        if (salesCard) salesCard.classList.toggle("hidden", currentRole !== "admin");
        const totalEl = document.getElementById("dashSales");
        if (totalEl && currentRole === "admin") {
            const {data: totals, error: totalsError} = await db.from("pos_sales").select("total").gte("created_at", start.toISOString()).lt("created_at", end.toISOString());
            if (totalsError) throw totalsError;
            totalEl.textContent = "Rs. " + (totals || []).reduce((sum,row) => sum + Number(row.total || 0),0).toLocaleString("en-PK", {maximumFractionDigits:2});
        }
        recent.innerHTML = sales.length ? sales.map(row => `<tr><td>${escapeHTML(row.sale_number || "-")}</td><td>${new Date(row.created_at).toLocaleString()}</td><td>${escapeHTML(row.payment_method || "-")}</td><td>Rs. ${Number(row.total || 0).toLocaleString("en-PK", {maximumFractionDigits:2})}</td></tr>`).join("") : '<tr><td colspan="4">No sales recorded today.</td></tr>';
    } catch (error) {
        recent.innerHTML = `<tr><td colspan="4">Dashboard could not load: ${escapeHTML(error.message || "Please check database access.")}</td></tr>`;
        showToast("error", "Dashboard Error", error.message || "Unable to load dashboard data.");
    }
}

function showSection(id) {
    document.querySelectorAll(".section").forEach(section => {
        section.classList.add("hidden");
    });

    const target = document.getElementById(id);

    if (target) target.classList.remove("hidden");

    document.querySelectorAll(".nav-item[data-section]").forEach(button => {
        button.classList.toggle("active", button.dataset.section === id);
    });

    const titleMap = {
        dashboard: "Dashboard",
        billing: "Billing / POS",
        products: "Product Management",
        categories: "Category Management",
        categoryProductsPage: "Category Products",
        sales: "Sales History",
        stock: "Stock Management",
        purchases: "Purchase Management",
        customers: "Customer Management",
        returns: "Returns & Exchanges",
        expenses: "Expenses Management"
    };

    const pageTitle = document.querySelector(".topbar-title");
    if (pageTitle && titleMap[id]) pageTitle.textContent = titleMap[id];
    if (id === "dashboard" && typeof loadDashboard === "function") loadDashboard();

    toggleSidebar(false);
}

function toggleSidebar(forceState) {
    const sidebar = document.getElementById("sidebar");
    const backdrop = document.getElementById("sidebarBackdrop");
    if (!sidebar || !backdrop) return;

    const shouldOpen = typeof forceState === "boolean"
        ? forceState
        : !sidebar.classList.contains("open");

    sidebar.classList.toggle("open", shouldOpen);
    backdrop.classList.toggle("visible", shouldOpen);
    document.body.classList.toggle("sidebar-open", shouldOpen);
}

function showToast(type, title, messageText) {
    const container = document.getElementById("toastContainer");

    if (!container) return;

    const icons = {
        success: "✓",
        error: "✕",
        warning: "⚠",
        info: "ℹ"
    };

    const toast = document.createElement("div");
    toast.className = `toast ${type}`;

    const content = document.createElement("div");
    content.className = "toast-content";

    const heading = document.createElement("div");
    heading.className = "toast-title";
    heading.textContent = `${icons[type] || "ℹ"}  ${title}`;

    const msg = document.createElement("div");
    msg.className = "toast-message";
    msg.textContent = messageText;

    const close = document.createElement("button");
    close.className = "toast-close";
    close.type = "button";
    close.textContent = "×";
    close.onclick = () => toast.remove();

    content.append(heading, msg);
    toast.append(content, close);
    container.appendChild(toast);

    setTimeout(() => toast.remove(), 4000);
}


// ==========================================
// POPUP STYLES
// ==========================================

const popupStyles = document.createElement("style");

popupStyles.textContent = `
.pos-modal-overlay {
    position: fixed;
    inset: 0;
    background: rgba(0,0,0,.65);
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 15px;
    z-index: 9999;
}

.pos-modal {
    background: white;
    color: #222;
    width: 100%;
    max-width: 520px;
    max-height: 90vh;
    overflow-y: auto;
    border-radius: 16px;
    padding: 25px;
    box-shadow: 0 15px 50px rgba(0,0,0,.25);
}

.pos-modal h2 {
    margin-top: 0;
}

.pos-modal .form-field {
    margin-bottom: 14px;
}

.pos-modal input,
.pos-modal select {
    width: 100%;
    box-sizing: border-box;
    padding: 11px;
    border: 1px solid #ddd;
    border-radius: 8px;
}

.pos-modal-actions {
    display: flex;
    gap: 10px;
    justify-content: flex-end;
    margin-top: 20px;
    flex-wrap: wrap;
}

.pos-modal-actions button {
    padding: 11px 20px;
    border: none;
    border-radius: 8px;
    cursor: pointer;
}

.pos-cancel-btn {
    background: #eee;
    color: #333;
}

.pos-save-btn {
    background: #222;
    color: white;
}

.pos-delete-btn {
    background: #dc3545;
    color: white;
}

.product-action-buttons {
    display: flex;
    gap: 6px;
    flex-wrap: wrap;
}

.product-action-buttons button {
    padding: 7px 12px;
    border: none;
    border-radius: 6px;
    cursor: pointer;
}

.edit-product-btn {
    background: #e8edf7;
    color: #244b8f;
}

.delete-product-btn {
    background: #fde8e8;
    color: #c62828;
}

@media(max-width:600px) {
    .pos-modal {
        padding: 18px;
    }

    .product-action-buttons button {
        padding: 8px;
    }
}
`;

document.head.appendChild(popupStyles);


// ==========================================
// CUSTOM CONFIRMATION POPUP
// ==========================================

function showConfirmDialog(title, description, confirmText = "Delete") {
    return new Promise(resolve => {
        const overlay = document.createElement("div");
        overlay.className = "pos-modal-overlay";

        overlay.innerHTML = `
            <div class="pos-modal">
                <h2>${escapeHTML(title)}</h2>
                <p>${escapeHTML(description)}</p>

                <div class="pos-modal-actions">
                    <button class="pos-cancel-btn" type="button">
                        Cancel
                    </button>

                    <button class="pos-delete-btn" type="button">
                        ${escapeHTML(confirmText)}
                    </button>
                </div>
            </div>
        `;

        const close = result => {
            overlay.remove();
            resolve(result);
        };

        overlay.querySelector(".pos-cancel-btn")
            .addEventListener("click", () => close(false));

        overlay.querySelector(".pos-delete-btn")
            .addEventListener("click", () => close(true));

        overlay.addEventListener("click", event => {
            if (event.target === overlay) close(false);
        });

        document.body.appendChild(overlay);
    });
}


// ==========================================
// LOGIN
// ==========================================

document.getElementById("login").addEventListener("click", async () => {
    const email = document.getElementById("email").value.trim();
    const password = document.getElementById("password").value;

    if (!email || !password) {
        message.textContent = "Please enter your email and password.";
        return;
    }

    message.textContent = "Logging in...";

    const { data, error } = await db.auth.signInWithPassword({
        email,
        password
    });

    if (error) {
        message.textContent = error.message;
        return;
    }

    const { data: profile, error: profileError } = await db
        .from("profiles")
        .select("email, role")
        .eq("id", data.user.id)
        .single();

    if (profileError) {
        message.textContent = profileError.message;
        await db.auth.signOut();
        return;
    }

    currentRole = String(profile.role || "").toLowerCase();
    document.querySelectorAll(".admin-only-nav").forEach(el => el.classList.toggle("hidden", currentRole !== "admin"));

    loginBox.classList.add("hidden");
    appPanel.classList.remove("hidden");
    document.body.classList.add("is-authenticated");

    document.getElementById("who").textContent =
        profile.email + " | " + profile.role;

    message.textContent = "";

    await loadCategories();
    await loadProducts();
    await loadBillingProducts();
    await loadCategoryList();
    setupRealtimeSync();
    showSection("billing");

    showToast("success", "Login Successful", "Welcome to your POS system.");
});


// ==========================================
// LOGOUT
// ==========================================

document.getElementById("logout").addEventListener("click", async () => {
    if (posRealtimeChannel) { await db.removeChannel(posRealtimeChannel); posRealtimeChannel = null; }
    const { error } = await db.auth.signOut();

    if (error) {
        showToast("error", "Logout Failed", error.message);
        return;
    }

    currentRole = "";

    appPanel.classList.add("hidden");
    loginBox.classList.remove("hidden");
    document.body.classList.remove("is-authenticated");
    toggleSidebar(false);

    message.textContent = "";

    showToast("success", "Logged Out", "You have been logged out successfully.");
});


// ==========================================
// LOAD CATEGORIES
// ==========================================

async function loadCategories() {
    const { data, error } = await db
        .from("categories")
        .select("id, name")
        .order("name");

    if (error) {
        showToast("error", "Categories Loading Failed", error.message);
        return;
    }

    const select = document.getElementById("productCategory");
    if (!select) return;

    const previousValue = select.value;

    select.innerHTML = '<option value="">Select Category</option>';

    data.forEach(category => {
        const option = document.createElement("option");
        option.value = category.id;
        option.textContent = category.name;
        select.appendChild(option);
    });

    select.value = previousValue;
    updateStockUnitOptions();
}


// ==========================================
// STOCK UNIT SETTINGS
// ==========================================

function updateStockUnitOptions() {
    const categorySelect = document.getElementById("productCategory");
    const stockUnit = document.getElementById("stockUnit");

    if (!categorySelect || !stockUnit) return;

    const selectedOption =
        categorySelect.options[categorySelect.selectedIndex];

    const categoryName = selectedOption
        ? selectedOption.text.trim().toLowerCase()
        : "";

    const previousUnit = stockUnit.value;

    if (categoryName === "attar") {
        stockUnit.innerHTML = `
            <option value="g">Gram (g)</option>
            <option value="masha">Masha</option>
            <option value="tola">Tola</option>
        `;

        if (["g", "masha", "tola"].includes(previousUnit)) {
            stockUnit.value = previousUnit;
        }
    } else {
        stockUnit.innerHTML = `
            <option value="pcs">Pieces (pcs)</option>
        `;
    }
}

document.getElementById("productCategory")
    .addEventListener("change", updateStockUnitOptions);


// ==========================================
// LOAD PRODUCTS
// ==========================================

async function loadProducts() {
    const { data, error } = await db
        .from("products")
        .select("id, sku, name, category_id, selling_price, stock, stock_unit")
        .order("name");

    if (error) {
        showToast("error", "Products Loading Failed", error.message);
        return;
    }

    const list = document.getElementById("productList");
    if (!list) return;

    if (!data.length) {
        list.innerHTML = "<p>No products found.</p>";
        return;
    }

    const { data: categories, error: categoryError } = await db
        .from("categories")
        .select("id, name");

    if (categoryError) {
        showToast("error", "Category Loading Failed", categoryError.message);
        return;
    }

    const categoryMap = {};

    categories.forEach(category => {
        categoryMap[category.id] = category.name;
    });

    list.innerHTML = `
        <table class="products-table">
            <thead>
                <tr>
                    <th>Product Code</th>
                    <th>Product Name</th>
                    <th>Category</th>
                    <th>Selling Price</th>
                    <th>Stock</th>
                    <th>Actions</th>
                </tr>
            </thead>

            <tbody>
                ${data.map(product => `
                    <tr>
                        <td>${escapeHTML(product.sku || "-")}</td>
                        <td>${escapeHTML(product.name)}</td>
                        <td>${escapeHTML(categoryMap[product.category_id] || "N/A")}</td>
                        <td>${product.selling_price == null ? "-" : "Rs. " + escapeHTML(product.selling_price)}</td>
                        <td>${product.stock == null ? "-" : escapeHTML(product.stock) + " " + escapeHTML(product.stock_unit || "pcs")}</td>

                        <td>
                            <div class="product-action-buttons">
                                <button
                                    class="edit-product-btn"
                                    data-edit-id="${product.id}"
                                    type="button">
                                    Edit
                                </button>

                                <button
                                    class="delete-product-btn"
                                    data-delete-id="${product.id}"
                                    type="button">
                                    Delete
                                </button>
                            </div>
                        </td>
                    </tr>
                `).join("")}
            </tbody>
        </table>
    `;

    list.querySelectorAll("[data-edit-id]").forEach(button => {
        button.addEventListener("click", () => {
            const product = data.find(item =>
                String(item.id) === button.dataset.editId
            );

            if (product) openProductEdit(product);
        });
    });

    list.querySelectorAll("[data-delete-id]").forEach(button => {
        button.addEventListener("click", () => {
            deleteProduct(button.dataset.deleteId);
        });
    });

    filterProducts();
}


// ==========================================
// PRODUCT SEARCH
// ==========================================

function filterProducts() {
    const searchInput = document.getElementById("productSearch");
    if (!searchInput) return;

    const search = searchInput.value.toLowerCase();

    document.querySelectorAll("#productList tbody tr").forEach(row => {
        row.style.display = row.textContent.toLowerCase().includes(search)
            ? ""
            : "none";
    });
}


// ==========================================
// ADD PRODUCT
// ==========================================

async function addProduct() {
    const sku = document.getElementById("productSku").value.trim() || null;
    const name = document.getElementById("productName").value.trim();

    const categoryValue = document.getElementById("productCategory").value;
    const sellingValue = document.getElementById("sellingPrice").value;
    const purchaseValue = document.getElementById("purchasePrice").value;
    const stockValue = document.getElementById("productStock").value;
    const lowStockValue = document.getElementById("lowStock").value;

    const stock_unit = document.getElementById("stockUnit").value || "pcs";

    if (!name) {
        showToast("warning", "Missing Information", "Please enter a product name.");
        return;
    }

    const selling_price = sellingValue === "" ? null : Number(sellingValue);
    const purchase_price = purchaseValue === "" ? null : Number(purchaseValue);
    const stock = stockValue === "" ? null : Number(stockValue);
    const low_stock_limit = lowStockValue === "" ? null : Number(lowStockValue);

    const values = [
        ["Selling Price", selling_price],
        ["Purchase Price", purchase_price],
        ["Stock", stock],
        ["Low Stock Limit", low_stock_limit]
    ];

    for (const [label, value] of values) {
        if (value !== null && (!Number.isFinite(value) || value < 0)) {
            showToast("warning", "Invalid Information", `${label} must be a valid non-negative number.`);
            return;
        }
    }

    const { data, error } = await db
        .from("products")
        .insert([{
            sku,
            name,
            category_id: categoryValue ? Number(categoryValue) : null,
            selling_price,
            stock,
            stock_unit,
            low_stock_limit
        }])
        .select()
        .single();

    if (error) {
        showToast("error", "Product Save Failed", error.message);
        return;
    }

    if (purchase_price !== null && currentRole === "admin") {
        const { error: costError } = await db
            .from("product_costs")
            .insert([{
                product_id: data.id,
                purchase_price
            }]);

        if (costError) {
            showToast("warning", "Partially Saved", "Product saved, but purchase price could not be saved: " + costError.message);
            await loadProducts();
            return;
        }
    }

    showToast("success", "Product Saved", "Product added successfully.");

    document.getElementById("productSku").value = "";
    document.getElementById("productName").value = "";
    document.getElementById("productCategory").value = "";
    document.getElementById("sellingPrice").value = "";
    document.getElementById("purchasePrice").value = "";
    document.getElementById("productStock").value = "";
    document.getElementById("lowStock").value = "5";

    updateStockUnitOptions();

    await loadProducts();
}


// ==========================================
// OPEN PRODUCT EDIT POPUP
// ==========================================

async function openProductEdit(product) {
    const isAdmin = currentRole === "admin";

    let purchasePrice = "";

    if (isAdmin) {
        const { data: cost, error } = await db
            .from("product_costs")
            .select("purchase_price")
            .eq("product_id", product.id)
            .maybeSingle();

        if (error) {
            showToast("warning", "Purchase Price Unavailable", error.message);
        } else if (cost) {
            purchasePrice = cost.purchase_price ?? "";
        }
    }

    const { data: categories, error } = await db
        .from("categories")
        .select("id, name")
        .order("name");

    if (error) {
        showToast("error", "Categories Loading Failed", error.message);
        return;
    }

    const overlay = document.createElement("div");
    overlay.className = "pos-modal-overlay";

    overlay.innerHTML = `
        <div class="pos-modal">
            <h2>Edit Product</h2>
            <p>Update the product information below.</p>

            <form id="editProductForm">

                <div class="form-field">
                    <label>Product Code / SKU</label>
                    <input id="editSku" value="${escapeHTML(product.sku || "")}">
                </div>

                <div class="form-field">
                    <label>Product Name</label>
                    <input id="editName" required value="${escapeHTML(product.name)}">
                </div>

                <div class="form-field">
                    <label>Category</label>
                    <select id="editCategory">
                        <option value="">Select Category</option>
                        ${categories.map(category => `
                            <option value="${category.id}"
                                ${String(category.id) === String(product.category_id) ? "selected" : ""}>
                                ${escapeHTML(category.name)}
                            </option>
                        `).join("")}
                    </select>
                </div>

                <div class="form-field">
                    <label>Selling Price (Rs.)</label>
                    <input type="number" min="0" step="any"
                        id="editSellingPrice"
                        value="${product.selling_price ?? ""}">
                </div>

                ${isAdmin ? `
                    <div class="form-field">
                        <label>Purchase Price (Rs.)</label>
                        <input type="number" min="0" step="any"
                            id="editPurchasePrice"
                            value="${escapeHTML(purchasePrice)}">
                    </div>
                ` : ""}

                <div class="form-field">
                    <label>Stock</label>
                    <input type="number" min="0" step="any"
                        id="editStock"
                        value="${product.stock ?? ""}">
                </div>

                <div class="form-field">
                    <label>Stock Unit</label>
                    <select id="editStockUnit">
                        <option value="pcs">Pieces (pcs)</option>
                        <option value="g">Gram (g)</option>
                        <option value="masha">Masha</option>
                        <option value="tola">Tola</option>
                    </select>
                </div>

                <div class="form-field">
                    <label>Low Stock Limit</label>
                    <input type="number" min="0" step="any"
                        id="editLowStock"
                        value="${product.low_stock_limit ?? ""}">
                </div>

                <div class="pos-modal-actions">
                    <button type="button" class="pos-cancel-btn">
                        Cancel
                    </button>

                    <button type="submit" class="pos-save-btn">
                        Save Changes
                    </button>
                </div>

            </form>
        </div>
    `;

    document.body.appendChild(overlay);

    const unitSelect = overlay.querySelector("#editStockUnit");
    const categorySelect = overlay.querySelector("#editCategory");

    unitSelect.value = product.stock_unit || "pcs";

    function updateEditUnits() {
        const selected = categorySelect.options[categorySelect.selectedIndex];
        const isAttar = selected && selected.text.trim().toLowerCase() === "attar";
        const oldUnit = unitSelect.value;

        if (isAttar) {
            unitSelect.innerHTML = `
                <option value="g">Gram (g)</option>
                <option value="masha">Masha</option>
                <option value="tola">Tola</option>
            `;

            unitSelect.value = ["g", "masha", "tola"].includes(oldUnit)
                ? oldUnit : "g";
        } else {
            unitSelect.innerHTML = '<option value="pcs">Pieces (pcs)</option>';
            unitSelect.value = "pcs";
        }
    }

    categorySelect.addEventListener("change", updateEditUnits);

    // Keep the original unit when opening the popup
    const selectedCategory = categorySelect.options[categorySelect.selectedIndex];
    if (selectedCategory && selectedCategory.text.trim().toLowerCase() === "attar") {
        unitSelect.innerHTML = `
            <option value="g">Gram (g)</option>
            <option value="masha">Masha</option>
            <option value="tola">Tola</option>
        `;
        unitSelect.value = product.stock_unit || "g";
    }

    overlay.querySelector(".pos-cancel-btn").onclick = () => overlay.remove();

    overlay.addEventListener("click", event => {
        if (event.target === overlay) overlay.remove();
    });

    overlay.querySelector("#editProductForm").addEventListener("submit", async event => {
        event.preventDefault();

        const newName = overlay.querySelector("#editName").value.trim();

        if (!newName) {
            showToast("warning", "Missing Information", "Please enter a product name.");
            return;
        }

        const getNumber = id => {
            const value = overlay.querySelector(id).value;
            return value === "" ? null : Number(value);
        };

        const selling = getNumber("#editSellingPrice");
        const stock = getNumber("#editStock");
        const lowStock = getNumber("#editLowStock");

        const numbers = [
            ["Selling Price", selling],
            ["Stock", stock],
            ["Low Stock Limit", lowStock]
        ];

        if (isAdmin) {
            numbers.push(["Purchase Price", getNumber("#editPurchasePrice")]);
        }

        for (const [label, value] of numbers) {
            if (value !== null && (!Number.isFinite(value) || value < 0)) {
                showToast("warning", "Invalid Information", `${label} must be a valid non-negative number.`);
                return;
            }
        }

        const updateData = {
            sku: overlay.querySelector("#editSku").value.trim() || null,
            name: newName,
            category_id: categorySelect.value ? Number(categorySelect.value) : null,
            selling_price: selling,
            stock,
            stock_unit: unitSelect.value,
            low_stock_limit: lowStock
        };

        const { error: updateError } = await db
            .from("products")
            .update(updateData)
            .eq("id", product.id);

        if (updateError) {
            showToast("error", "Update Failed", updateError.message);
            return;
        }

        // Admin can update purchase price
        if (isAdmin) {
            const newPurchase = getNumber("#editPurchasePrice");

            if (newPurchase !== null) {
                const { data: existingCost, error: findError } = await db
                    .from("product_costs")
                    .select("id")
                    .eq("product_id", product.id)
                    .maybeSingle();

                if (findError) {
                    showToast("warning", "Product Updated", "Product updated, but purchase price lookup failed: " + findError.message);
                    overlay.remove();
                    await loadProducts();
                    return;
                }

                let costResult;

                if (existingCost) {
                    costResult = await db
                        .from("product_costs")
                        .update({ purchase_price: newPurchase })
                        .eq("id", existingCost.id);
                } else {
                    costResult = await db
                        .from("product_costs")
                        .insert([{
                            product_id: product.id,
                            purchase_price: newPurchase
                        }]);
                }

                if (costResult.error) {
                    showToast("warning", "Partially Updated", "Product updated, but purchase price could not be saved: " + costResult.error.message);
                    overlay.remove();
                    await loadProducts();
                    return;
                }
            }
        }

        overlay.remove();

        showToast("success", "Product Updated", "Product information updated successfully.");

        await loadProducts();
    });
}


// ==========================================
// DELETE PRODUCT
// ==========================================

async function deleteProduct(id) {
    const confirmed = await showConfirmDialog(
        "Delete Product?",
        "Are you sure you want to permanently delete this product?",
        "Delete Product"
    );

    if (!confirmed) return;

    const { error } = await db
        .from("products")
        .delete()
        .eq("id", id);

    if (error) {
        showToast("error", "Delete Failed", error.message);
        return;
    }

    showToast("success", "Product Deleted", "Product deleted successfully.");

    await loadProducts();
}


// ==========================================
// ADD CATEGORY
// ==========================================

async function addCategory() {
    const name = document.getElementById("categoryName").value.trim();

    if (!name) {
        showToast("warning", "Missing Information", "Please enter a category name.");
        return;
    }

    const { error } = await db
        .from("categories")
        .insert([{ name }]);

    if (error) {
        showToast("error", "Category Save Failed", error.message);
        return;
    }

    document.getElementById("categoryName").value = "";

    showToast("success", "Category Added", "Category added successfully.");

    await loadCategories();
    await loadCategoryList();
}


// ==========================================
// LOAD CATEGORY LIST
// ==========================================

async function loadCategoryList() {
    const { data, error } = await db
        .from("categories")
        .select("id, name")
        .order("name");

    if (error) {
        showToast("error", "Categories Loading Failed", error.message);
        return;
    }

    const list = document.getElementById("categoryList");
    if (!list) return;

    list.innerHTML = "";

    if (!data.length) {
        list.innerHTML = "<p>No categories found.</p>";
        return;
    }

    data.forEach(category => {
        const item = document.createElement("div");
        item.className = "product-item";

        const viewButton = document.createElement("button");
        viewButton.type = "button";
        viewButton.textContent = category.name + " - View Products";

        viewButton.onclick = () => {
            showCategoryProducts(category.id, category.name);
        };

        const deleteButton = document.createElement("button");
        deleteButton.type = "button";
        deleteButton.textContent = "Delete";

        deleteButton.onclick = () => {
            deleteCategory(category.id);
        };

        item.append(viewButton, deleteButton);
        list.appendChild(item);
    });
}


// ==========================================
// SHOW CATEGORY PRODUCTS
// ==========================================

async function showCategoryProducts(categoryId, categoryName) {
    const { data, error } = await db
        .from("products")
        .select("id, sku, name, selling_price, stock, stock_unit")
        .eq("category_id", categoryId)
        .order("name");

    if (error) {
        showToast("error", "Products Loading Failed", error.message);
        return;
    }

    document.getElementById("categoryPageTitle").textContent = categoryName;

    document.getElementById("categoryPageCount").textContent =
        `Total Products: ${data.length}`;

    const grid = document.getElementById("categoryProductsGrid");

    if (!data.length) {
        grid.innerHTML = "<p>No products found in this category.</p>";
    } else {
        grid.innerHTML = data.map(product => `
            <div class="product-card">
                <h3>${escapeHTML(product.name)}</h3>
                <p>Code: ${escapeHTML(product.sku || "-")}</p>
                <p>Selling Price: ${product.selling_price == null ? "-" : "Rs. " + escapeHTML(product.selling_price)}</p>
                <p>Stock: ${product.stock == null ? "-" : escapeHTML(product.stock) + " " + escapeHTML(product.stock_unit || "pcs")}</p>
            </div>
        `).join("");
    }

    showSection("categoryProductsPage");
}


// ==========================================
// DELETE CATEGORY
// ==========================================

async function deleteCategory(id) {
    const confirmed = await showConfirmDialog(
        "Delete Category?",
        "Are you sure you want to delete this category?",
        "Delete Category"
    );

    if (!confirmed) return;

    const { error } = await db
        .from("categories")
        .delete()
        .eq("id", id);

    if (error) {
        showToast("error", "Category Delete Failed", error.message);
        return;
    }

    showToast("success", "Category Deleted", "Category deleted successfully.");

    await loadCategoryList();
    await loadCategories();
}


// ==========================================
// INITIAL PAGE SETUP
// ==========================================

window.addEventListener("load", () => {
    // No database data is loaded until login.
});


// ==========================================
// BILLING SYSTEM - CART
// ==========================================

let billingCart = [];
let billingProducts = [];

async function loadBillingProducts() {
    const { data, error } = await db
        .from("products")
        .select("id, sku, name, selling_price, stock, stock_unit")
        .order("name");

    if (error) {
        showToast("error", "Products Loading Failed", error.message);
        return;
    }

    billingProducts = data || [];
}

function searchBillingProducts() {
    const input = document.getElementById("billingProductSearch");
    const results = document.getElementById("billingSearchResults");

    const search = input.value.trim().toLowerCase();

    if (!search) {
        results.innerHTML = "";
        return;
    }

    const matches = billingProducts.filter(product =>
        product.name.toLowerCase().includes(search) ||
        String(product.sku || "").toLowerCase().includes(search)
    ).slice(0, 20);

    if (!matches.length) {
        results.innerHTML = "<p>No products found.</p>";
        return;
    }

    results.innerHTML = matches.map(product => `
        <div class="product-card">
            <strong>${escapeHTML(product.name)}</strong>
            <p>SKU: ${escapeHTML(product.sku || "-")}</p>
            <p>Price: Rs. ${Number(product.selling_price || 0).toFixed(2)}</p>
            <p>Stock: ${escapeHTML(product.stock ?? 0)} ${escapeHTML(product.stock_unit || "pcs")}</p>
            <button type="button" data-add-cart="${product.id}">
                Add to Cart
            </button>
        </div>
    `).join("");

    results.querySelectorAll("[data-add-cart]").forEach(button => {
        button.addEventListener("click", () => {
            addToBillingCart(button.dataset.addCart);
        });
    });
}

function addToBillingCart(productId) {
    const product = billingProducts.find(item =>
        String(item.id) === String(productId)
    );

    if (!product) return;

    const availableStock = Number(product.stock || 0);

    if (availableStock <= 0) {
        showToast("warning", "Out of Stock", "This product is not available.");
        return;
    }

    const existing = billingCart.find(item =>
        String(item.id) === String(productId)
    );

    if (existing) {
        if (existing.quantity >= availableStock) {
            showToast("warning", "Stock Limit", "Available stock limit reached.");
            return;
        }

        existing.quantity++;
    } else {
        billingCart.push({
            id: product.id,
            name: product.name,
            sku: product.sku,
            price: Number(product.selling_price || 0),
            stock: availableStock,
            unit: product.stock_unit || "pcs",
            quantity: 1
        });
    }

    renderBillingCart();
}

function changeBillingQuantity(productId, change) {
    const item = billingCart.find(product =>
        String(product.id) === String(productId)
    );

    if (!item) return;

    const newQuantity = item.quantity + change;

    if (newQuantity <= 0) {
        billingCart = billingCart.filter(product =>
            String(product.id) !== String(productId)
        );
    } else if (newQuantity <= item.stock) {
        item.quantity = newQuantity;
    } else {
        showToast("warning", "Stock Limit", "Not enough stock available.");
    }

    renderBillingCart();
}

function removeBillingItem(productId) {
    billingCart = billingCart.filter(item =>
        String(item.id) !== String(productId)
    );

    renderBillingCart();
}

function renderBillingCart() {
    const container = document.getElementById("billingCart");

    if (!billingCart.length) {
        container.innerHTML = "<p>Your cart is empty.</p>";
        updateBillingTotals();
        return;
    }

    container.innerHTML = `
        <div class="products-table-wrapper">
            <table class="products-table">
                <thead>
                    <tr>
                        <th>Product</th>
                        <th>Price</th>
                        <th>Quantity</th>
                        <th>Total</th>
                        <th>Action</th>
                    </tr>
                </thead>
                <tbody>
                    ${billingCart.map(item => `
                        <tr>
                            <td>${escapeHTML(item.name)}</td>
                            <td>Rs. ${item.price.toFixed(2)}</td>
                            <td>
                                <button type="button" data-minus="${item.id}">−</button>
                                ${item.quantity} ${escapeHTML(item.unit)}
                                <button type="button" data-plus="${item.id}">+</button>
                            </td>
                            <td>Rs. ${(item.price * item.quantity).toFixed(2)}</td>
                            <td>
                                <button type="button" data-remove="${item.id}">
                                    Remove
                                </button>
                            </td>
                        </tr>
                    `).join("")}
                </tbody>
            </table>
        </div>
    `;

    container.querySelectorAll("[data-minus]").forEach(button => {
        button.onclick = () => changeBillingQuantity(button.dataset.minus, -1);
    });

    container.querySelectorAll("[data-plus]").forEach(button => {
        button.onclick = () => changeBillingQuantity(button.dataset.plus, 1);
    });

    container.querySelectorAll("[data-remove]").forEach(button => {
        button.onclick = () => removeBillingItem(button.dataset.remove);
    });

    updateBillingTotals();
}

function updateBillingTotals() {
    const subtotal = billingCart.reduce(
        (sum, item) => sum + item.price * item.quantity,
        0
    );

    const discountInput = document.getElementById("billingDiscount");
    const discount = Math.max(0, Number(discountInput.value) || 0);

    document.getElementById("billingSubtotal").value = subtotal.toFixed(2);

    document.getElementById("billingTotal").value =
        Math.max(0, subtotal - discount).toFixed(2);
}

document.getElementById("billingProductSearch")
    .addEventListener("input", searchBillingProducts);

document.getElementById("billingDiscount")
    .addEventListener("input", updateBillingTotals);


// ==========================================
// COMPLETE POS CHECKOUT
// ==========================================

async function checkoutSale() {
    if (!billingCart.length) {
        showToast("warning", "Empty Cart", "Please add products first.");
        return;
    }

    const discount = Number(
        document.getElementById("billingDiscount").value
    ) || 0;

    const subtotal = billingCart.reduce(
        (sum, item) => sum + item.price * item.quantity,
        0
    );

    if (discount < 0 || discount > subtotal) {
        showToast("error", "Invalid Discount", "Please enter a valid discount.");
        return;
    }

    const paymentMethod =
        document.getElementById("billingPaymentMethod").value;
    const cashierName = document.getElementById("cashierName")?.value.trim() || "";
    const customerName = document.getElementById("customerName")?.value.trim() || "";
    const customerPhone = document.getElementById("customerPhone")?.value.trim() || "";

    const items = billingCart.map(item => ({
        id: item.id,
        quantity: item.quantity
    }));

    const checkoutButton = document.querySelector(
        'button[onclick="checkoutSale()"]'
    );

    if (checkoutButton) {
        checkoutButton.disabled = true;
        checkoutButton.textContent = "Processing...";
    }

    try {
        const { data, error } = await db.rpc(
            "checkout_pos_sale",
            {
                p_items: items,
                p_discount: discount,
                p_payment_method: paymentMethod
            }
        );

        if (error) {
            throw error;
        }

        if (!data || !data.success) {
            throw new Error("Sale could not be completed.");
        }

        let saleNamesSaved = true;
        let customerId = null;
        try {
            if (customerName || customerPhone) {
                let customerQuery = db.from("customers").select("id").limit(1);
                if (customerPhone) customerQuery = customerQuery.eq("phone", customerPhone);
                else customerQuery = customerQuery.eq("name", customerName);
                const { data: matchedCustomers, error: customerFindError } = await customerQuery;
                if (customerFindError) throw customerFindError;
                if (matchedCustomers && matchedCustomers.length) {
                    customerId = matchedCustomers[0].id;
                    const { error: customerUpdateError } = await db.from("customers").update({name: customerName || "Customer", phone: customerPhone || null}).eq("id", customerId);
                    if (customerUpdateError) throw customerUpdateError;
                } else {
                    const { data: newCustomer, error: customerInsertError } = await db.from("customers").insert({name: customerName || "Customer", phone: customerPhone || null}).select("id").single();
                    if (customerInsertError) throw customerInsertError;
                    customerId = newCustomer.id;
                }
            }
        } catch (customerError) {
            saleNamesSaved = false;
            console.warn("Customer directory record was not saved; the completed sale is preserved.", customerError);
        }
        const saleUpdate = {cashier_name: cashierName || null, customer_name: customerName || null, customer_phone: customerPhone || null};
        if (customerId !== null) saleUpdate.customer_id = customerId;
        const { error: namesError } = await db.from("pos_sales").update(saleUpdate).eq("sale_number", data.sale_number);
        if (namesError) {
            saleNamesSaved = false;
            console.warn("Cashier/customer details were not fully saved.", namesError);
        }

        const receipt = document.getElementById("receiptContainer");

        receipt.innerHTML = `
            <div class="receipt" id="currentReceipt">
                <div class="receipt-brand">OUDH AL HARMAIN®</div>
                <div class="receipt-since">SINCE 2002</div>
                <div class="receipt-title">SALES RECEIPT</div>
                <div class="receipt-rule"></div>
                <div class="receipt-meta">
                    <div><span>SALE NO</span><strong>${escapeHTML(data.sale_number)}</strong></div>
                    <div><span>DATE</span><strong>${escapeHTML(new Date().toLocaleString())}</strong></div>
                    <div><span>CASHIER</span><strong>${escapeHTML(cashierName || "-")}</strong></div>
                    <div><span>CUSTOMER</span><strong>${escapeHTML(customerName || "WALK-IN")}</strong></div>
                </div>
                <table class="receipt-items">
                    <thead><tr><th>ITEM</th><th>QTY</th><th>PRICE</th><th>AMOUNT</th></tr></thead>
                    <tbody>
                        ${billingCart.map(item => `
                            <tr>
                                <td>${escapeHTML(item.name)}</td>
                                <td>${Number(item.quantity)}</td>
                                <td>${Number(item.price).toFixed(2)}</td>
                                <td>${(Number(item.price) * Number(item.quantity)).toFixed(2)}</td>
                            </tr>
                        `).join("")}
                    </tbody>
                </table>
                <div class="receipt-rule"></div>
                <div class="receipt-totals">
                    <div><span>SUBTOTAL</span><strong>RS. ${Number(data.subtotal).toFixed(2)}</strong></div>
                    <div><span>DISCOUNT</span><strong>RS. ${Number(data.discount).toFixed(2)}</strong></div>
                    <div class="receipt-grand"><span>GRAND TOTAL</span><strong>RS. ${Number(data.total).toFixed(2)}</strong></div>
                    <div><span>PAYMENT METHOD</span><strong>${escapeHTML(paymentMethod)}</strong></div>
                </div>
                <div class="receipt-rule"></div>
                <div class="receipt-thanks">THANK YOU FOR SHOPPING WITH US!</div>
                <div class="receipt-policy">
                    <p>• RETURNS & EXCHANGES ARE ACCEPTED WITHIN 7 DAYS OF PURCHASE.</p>
                    <p>• ORIGINAL PURCHASE RECEIPT MUST BE PRESENTED FOR ANY RETURN OR EXCHANGE.</p>
                    <p>• ALL RETURNS AND EXCHANGES ARE SUBJECT TO PRODUCT INSPECTION AND APPROVAL.</p>
                </div>
                <button type="button" onclick="printCurrentReceipt()">PRINT RECEIPT</button>
            </div>
        `;

        billingCart = [];
        renderBillingCart();
        document.getElementById("cashierName").value = "";
        document.getElementById("customerName").value = "";
        document.getElementById("customerPhone").value = "";
        if (!saleNamesSaved) {
            showToast("warning", "Names Not Saved", "The sale is complete, but cashier/customer names were not saved. Run the supplied SQL migration and check permissions.");
        }

        document.getElementById("billingDiscount").value = 0;

        await loadProducts();
        await loadBillingProducts();

        showToast("success", "Sale Completed", "Sale saved successfully.");

    } catch (error) {
        showToast("error", "Checkout Failed", error.message);
    } finally {
        if (checkoutButton) {
            checkoutButton.disabled = false;
            checkoutButton.textContent = "Complete Sale";
        }
    }
}


// ==========================================
// SALES HISTORY
// ==========================================

async function loadSalesHistory() {
    const list = document.getElementById("salesList");
    const summary = document.getElementById("salesSummary");
    const details = document.getElementById("saleDetails");
    const searchInput = document.getElementById("salesSearch");

    if (!list) return;

    list.innerHTML = "<p>Loading sales...</p>";
    summary.innerHTML = "";
    details.innerHTML = "";

    const searchValue = searchInput ? searchInput.value.trim() : "";

    let query = db
        .from("pos_sales")
        .select("id, sale_number, subtotal, discount, total, payment_method, cashier_name, customer_name, customer_phone, created_at")
        .order("created_at", { ascending: false });

    if (searchValue !== "") {
        const saleNumber = Number(searchValue);
        const digitsOnly = searchValue.replace(/\D/g, "");
        const looksLikeSaleNumber = /^\d+$/.test(searchValue) && digitsOnly.length <= 8 && Number.isSafeInteger(saleNumber) && saleNumber > 0;
        if (looksLikeSaleNumber) {
            query = query.eq("sale_number", saleNumber);
        } else {
            query = query.eq("customer_phone", searchValue);
        }
    } else {
        query = query.limit(100);
    }

    const { data, error } = await query;

    if (error) {
        list.innerHTML = "";
        showToast("error", "Sales Loading Failed", error.message);
        return;
    }

    if (!data || data.length === 0) {
        list.innerHTML = "<p>No sales found.</p>";
        return;
    }

    const totalAmount = data.reduce(
        (sum, sale) => sum + Number(sale.total || 0),
        0
    );

    summary.innerHTML = `
        <div class="product-card">
            <h3>Sales Summary</h3>
            <p>Total Records: ${data.length}</p>
            <p>Total Sales Amount: Rs. ${totalAmount.toFixed(2)}</p>
        </div>
    `;

    list.innerHTML = `
        <div class="products-table-wrapper">
            <table class="products-table">
                <thead>
                    <tr>
                        <th>Sale No.</th>
                        <th>Date & Time</th>
                        <th>Subtotal</th>
                        <th>Discount</th>
                        <th>Total</th>
                        <th>Payment</th>
                        <th>Action</th>
                    </tr>
                </thead>

                <tbody>
                    ${data.map(sale => `
                        <tr>
                            <td>${escapeHTML(sale.sale_number)}</td>
                            <td>${escapeHTML(new Date(sale.created_at).toLocaleString())}</td>
                            <td>Rs. ${Number(sale.subtotal).toFixed(2)}</td>
                            <td>Rs. ${Number(sale.discount).toFixed(2)}</td>
                            <td>Rs. ${Number(sale.total).toFixed(2)}</td>
                            <td>${escapeHTML(sale.payment_method)}</td>
                            <td>
                                <button
                                    type="button"
                                    data-view-sale="${escapeHTML(sale.id)}">
                                    View Receipt
                                </button>
                            </td>
                        </tr>
                    `).join("")}
                </tbody>
            </table>
        </div>

        ${data.length === 100 && !searchValue
            ? "<p>Showing the latest 100 sales.</p>"
            : ""}
    `;

    list.querySelectorAll("[data-view-sale]").forEach(button => {
        button.addEventListener("click", () => {
            viewSaleReceipt(button.dataset.viewSale);
        });
    });
}


// ==========================================
// CLEAR SALES SEARCH
// ==========================================

function clearSalesSearch() {
    const input = document.getElementById("salesSearch");

    if (input) input.value = "";

    loadSalesHistory();
}


// ==========================================
// VIEW PREVIOUS SALE RECEIPT
// ==========================================

async function viewSaleReceipt(saleId) {
    const details = document.getElementById("saleDetails");

    details.innerHTML = "<p>Loading receipt...</p>";

    const { data: sale, error: saleError } = await db
        .from("pos_sales")
        .select("id, sale_number, subtotal, discount, total, payment_method, cashier_name, customer_name, customer_phone, created_at")
        .eq("id", saleId)
        .single();

    if (saleError) {
        details.innerHTML = "";
        showToast("error", "Receipt Loading Failed", saleError.message);
        return;
    }

    const { data: items, error: itemsError } = await db
        .from("pos_sale_items")
        .select("product_name, sku, unit_price, quantity, line_total")
        .eq("sale_id", saleId);

    if (itemsError) {
        details.innerHTML = "";
        showToast("error", "Receipt Items Loading Failed", itemsError.message);
        return;
    }

    details.innerHTML = `
        <div class="receipt" id="previousReceipt">
            <div class="receipt-brand">OUDH AL HARMAIN®</div>
            <div class="receipt-since">SINCE 2002</div>
            <div class="receipt-title">SALES RECEIPT</div>
            <div class="receipt-rule"></div>
            <div class="receipt-meta">
                <div><span>SALE NO</span><strong>${escapeHTML(sale.sale_number)}</strong></div>
                <div><span>DATE</span><strong>${escapeHTML(new Date(sale.created_at).toLocaleString())}</strong></div>
                <div><span>CASHIER</span><strong>${escapeHTML(sale.cashier_name || "-")}</strong></div>
                <div><span>CUSTOMER</span><strong>${escapeHTML(sale.customer_name || "WALK-IN")}</strong></div>
            </div>
            <table class="receipt-items">
                <thead><tr><th>ITEM</th><th>QTY</th><th>PRICE</th><th>AMOUNT</th></tr></thead>
                <tbody>
                    ${items.map(item => `
                        <tr>
                            <td>${escapeHTML(item.product_name)}</td>
                            <td>${Number(item.quantity)}</td>
                            <td>${Number(item.unit_price).toFixed(2)}</td>
                            <td>${Number(item.line_total).toFixed(2)}</td>
                        </tr>
                    `).join("")}
                </tbody>
            </table>
            <div class="receipt-rule"></div>
            <div class="receipt-totals">
                <div><span>SUBTOTAL</span><strong>RS. ${Number(sale.subtotal).toFixed(2)}</strong></div>
                <div><span>DISCOUNT</span><strong>RS. ${Number(sale.discount).toFixed(2)}</strong></div>
                <div class="receipt-grand"><span>GRAND TOTAL</span><strong>RS. ${Number(sale.total).toFixed(2)}</strong></div>
                <div><span>PAYMENT METHOD</span><strong>${escapeHTML(sale.payment_method)}</strong></div>
            </div>
            <div class="receipt-rule"></div>
            <div class="receipt-thanks">THANK YOU FOR SHOPPING WITH US!</div>
            <div class="receipt-policy">
                <p>• RETURNS & EXCHANGES ARE ACCEPTED WITHIN 7 DAYS OF PURCHASE.</p>
                <p>• ORIGINAL PURCHASE RECEIPT MUST BE PRESENTED FOR ANY RETURN OR EXCHANGE.</p>
                <p>• ALL RETURNS AND EXCHANGES ARE SUBJECT TO PRODUCT INSPECTION AND APPROVAL.</p>
            </div>
            <button type="button" onclick="printPreviousReceipt()">PRINT RECEIPT</button>
            <button type="button" onclick="document.getElementById('saleDetails').innerHTML = ''">CLOSE</button>
        </div>
    `;

    details.scrollIntoView({ behavior: "smooth" });
}


// ==========================================
// PRINT PREVIOUS RECEIPT
// ==========================================

function printCurrentReceipt() {
    if (!document.getElementById("currentReceipt")) return;
    document.body.classList.add("printing-current");
    window.onafterprint = () => document.body.classList.remove("printing-current");
    window.print();
}

function printPreviousReceipt() {
    if (!document.getElementById("previousReceipt")) return;
    document.body.classList.add("printing");
    window.onafterprint = () => document.body.classList.remove("printing");
    window.print();
}


// ==========================================
// SALES HISTORY PRINT STYLES
// ==========================================

const salesPrintStyles = document.createElement("style");

salesPrintStyles.textContent = `
@media print {
    body.printing * {
        visibility: hidden !important;
    }

    body.printing #previousReceipt,
    body.printing #previousReceipt * {
        visibility: visible !important;
    }

    body.printing #previousReceipt {
        position: absolute !important;
        left: 0 !important;
        top: 0 !important;
        width: 100% !important;
        background: white !important;
        color: black !important;
        padding: 15px !important;
    }

    body.printing #previousReceipt button {
        display: none !important;
    }
}
`;

document.head.appendChild(salesPrintStyles);



// ==========================================
// SALES DATE FILTER
// ==========================================

async function filterSalesByDate() {
    const startDate = document.getElementById("salesStartDate").value;
    const endDate = document.getElementById("salesEndDate").value;

    const list = document.getElementById("salesList");
    const summary = document.getElementById("salesSummary");
    const details = document.getElementById("saleDetails");

    if (!startDate || !endDate) {
        showToast("error", "Date Required", "Please select both dates.");
        return;
    }

    if (startDate > endDate) {
        showToast("error", "Invalid Date Range", "End date cannot be earlier than start date.");
        return;
    }

    list.innerHTML = "<p>Loading sales...</p>";
    summary.innerHTML = "";
    details.innerHTML = "";

    try {
        // Pakistan local start-of-day
        const start = new Date(startDate + "T00:00:00+05:00");

        // Pakistan local midnight after the selected end date
        const endExclusive = new Date(endDate + "T00:00:00+05:00");
        endExclusive.setUTCDate(endExclusive.getUTCDate() + 1);

        if (
            Number.isNaN(start.getTime()) ||
            Number.isNaN(endExclusive.getTime())
        ) {
            throw new Error("Invalid date selected.");
        }

        const { data, error } = await db
            .from("pos_sales")
            .select("id, sale_number, subtotal, discount, total, payment_method, cashier_name, customer_name, created_at")
            .gte("created_at", start.toISOString())
            .lt("created_at", endExclusive.toISOString())
            .order("created_at", { ascending: false })
            .limit(1000);

        if (error) throw error;

        if (!data || data.length === 0) {
            list.innerHTML = "<p>No sales found for selected dates.</p>";
            summary.innerHTML = `
                <div class="product-card">
                    <h3>Sales Summary</h3>
                    <p>Total Bills: 0</p>
                    <p>Total Sales: Rs. 0.00</p>
                    <p>From: ${escapeHTML(startDate)}</p>
                    <p>To: ${escapeHTML(endDate)}</p>
                </div>
            `;
            return;
        }

        const totalAmount = data.reduce(
            (sum, sale) => sum + Number(sale.total || 0),
            0
        );

        summary.innerHTML = `
            <div class="product-card">
                <h3>Sales Summary</h3>
                <p>Total Bills: ${data.length}</p>
                <p>Total Sales: Rs. ${totalAmount.toFixed(2)}</p>
                <p>From: ${escapeHTML(startDate)}</p>
                <p>To: ${escapeHTML(endDate)}</p>
            </div>
        `;

        list.innerHTML = `
            <div class="products-table-wrapper">
                <table class="products-table">
                    <thead>
                        <tr>
                            <th>Sale No.</th>
                            <th>Date & Time</th>
                            <th>Subtotal</th>
                            <th>Discount</th>
                            <th>Total</th>
                            <th>Payment</th>
                            <th>Action</th>
                        </tr>
                    </thead>

                    <tbody>
                        ${data.map(sale => `
                            <tr>
                                <td>${escapeHTML(sale.sale_number)}</td>

                                <td>
                                    ${escapeHTML(
                                        new Date(sale.created_at).toLocaleString()
                                    )}
                                </td>

                                <td>
                                    Rs. ${Number(sale.subtotal || 0).toFixed(2)}
                                </td>

                                <td>
                                    Rs. ${Number(sale.discount || 0).toFixed(2)}
                                </td>

                                <td>
                                    Rs. ${Number(sale.total || 0).toFixed(2)}
                                </td>

                                <td>
                                    ${escapeHTML(sale.payment_method)}
                                </td>

                                <td>
                                    <button
                                        type="button"
                                        data-view-sale="${escapeHTML(sale.id)}">
                                        View Receipt
                                    </button>
                                </td>
                            </tr>
                        `).join("")}
                    </tbody>
                </table>
            </div>

            ${data.length === 1000
                ? "<p>Showing the latest 1000 matching sales.</p>"
                : ""}
        `;

        list.querySelectorAll("[data-view-sale]").forEach(button => {
            button.addEventListener("click", () => {
                viewSaleReceipt(button.dataset.viewSale);
            });
        });

    } catch (error) {
        console.error("Sales Filter Error:", error);

        list.innerHTML = `
            <p class="error-message">
                Unable to load sales: ${escapeHTML(error.message)}
            </p>
        `;

        showToast("error", "Sales Filter Failed", error.message);
    }
}


// ==========================================
// CLEAR SALES DATE FILTER
// ==========================================

function clearSalesDateFilter() {
    document.getElementById("salesStartDate").value = "";
    document.getElementById("salesEndDate").value = "";

    document.getElementById("salesSummary").innerHTML = "";
    document.getElementById("saleDetails").innerHTML = "";

    loadSalesHistory();
}


// =====================================
// STOCK MANAGEMENT
// =====================================

let stockProducts = [];

async function loadStockManagement() {
    const { data, error } = await db
        .from("products")
        .select("id, sku, name, stock, stock_unit, low_stock_limit")
        .order("name");

    if (error) {
        showToast("error", "Stock Loading Failed", error.message);
        return;
    }

    stockProducts = data || [];

    const total = stockProducts.length;
    const out = stockProducts.filter(p => Number(p.stock) <= 0).length;
    const low = stockProducts.filter(p =>
        Number(p.stock) > 0 &&
        Number(p.stock) <= Number(p.low_stock_limit || 0) &&
        Number(p.low_stock_limit || 0) > 0
    ).length;

    document.getElementById("stockTotalProducts").textContent = total;
    document.getElementById("stockLowProducts").textContent = low;
    document.getElementById("stockOutProducts").textContent = out;

    const select = document.getElementById("adjustProduct");

    select.innerHTML =
        '<option value="">Select Product</option>' +
        stockProducts.map(p => `
            <option value="${escapeHTML(p.id)}">
                ${escapeHTML(p.name)} (${escapeHTML(p.sku || "No SKU")})
            </option>
        `).join("");

    document.getElementById("stockSearch").oninput = renderStockList;
    document.getElementById("stockFilter").onchange = renderStockList;

    renderStockList();
    await loadStockHistory();
}


// DISPLAY CURRENT STOCK

function renderStockList() {
    const search = document.getElementById("stockSearch").value
        .toLowerCase().trim();

    const filter = document.getElementById("stockFilter").value;

    const filtered = stockProducts.filter(p => {
        const quantity = Number(p.stock || 0);
        const limit = Number(p.low_stock_limit || 0);

        const matchesSearch =
            (p.name || "").toLowerCase().includes(search) ||
            (p.sku || "").toLowerCase().includes(search);

        const isOut = quantity <= 0;
        const isLow = !isOut && limit > 0 && quantity <= limit;

        const matchesFilter =
            filter === "all" ||
            (filter === "low" && isLow) ||
            (filter === "out" && isOut);

        return matchesSearch && matchesFilter;
    });

    const container = document.getElementById("stockList");

    if (!filtered.length) {
        container.innerHTML = "<p>No products found.</p>";
        return;
    }

    container.innerHTML = `
        <div style="overflow-x:auto">
            <table>
                <thead>
                    <tr>
                        <th>Product</th>
                        <th>SKU</th>
                        <th>Current Stock</th>
                        <th>Stock Status</th>
                    </tr>
                </thead>
                <tbody>
                    ${filtered.map(p => {
                        const quantity = Number(p.stock || 0);
                        const limit = Number(p.low_stock_limit || 0);

                        let status = "In Stock";

                        if (quantity <= 0) {
                            status = "Out of Stock";
                        } else if (limit > 0 && quantity <= limit) {
                            status = "Low Stock";
                        }

                        return `
                            <tr>
                                <td>${escapeHTML(p.name)}</td>
                                <td>${escapeHTML(p.sku || "-")}</td>
                                <td>${quantity} ${escapeHTML(p.stock_unit || "pcs")}</td>
                                <td>${status}</td>
                            </tr>
                        `;
                    }).join("")}
                </tbody>
            </table>
        </div>
    `;
}


// SAVE STOCK ADJUSTMENT

async function saveStockAdjustment() {
    const productId = document.getElementById("adjustProduct").value;
    const type = document.getElementById("adjustmentType").value;
    const quantity = Number(document.getElementById("adjustmentQty").value);
    const note = document.getElementById("adjustmentNote").value.trim();

    if (!productId) {
        showToast("error", "Missing Product", "Please select a product.");
        return;
    }

    if (!Number.isFinite(quantity) || quantity <= 0) {
        showToast("error", "Invalid Quantity", "Enter a quantity greater than zero.");
        return;
    }

    const { error } = await db.rpc("adjust_product_stock", {
        p_product_id: productId,
        p_type: type,
        p_quantity: quantity,
        p_note: note || null
    });

    if (error) {
        showToast("error", "Stock Adjustment Failed", error.message);
        return;
    }

    showToast("success", "Stock Updated", "Stock adjustment saved successfully.");

    document.getElementById("adjustmentQty").value = "";
    document.getElementById("adjustmentNote").value = "";

    await loadStockManagement();
}


// STOCK HISTORY



// =====================================
// CUSTOM DELETE CONFIRMATION
// =====================================

let pendingStockDeleteId = null;

function deleteStockHistory(id) {
    pendingStockDeleteId = id;

    document
        .getElementById("deleteConfirmModal")
        .classList.remove("hidden");
}

function closeDeleteModal() {
    pendingStockDeleteId = null;

    document
        .getElementById("deleteConfirmModal")
        .classList.add("hidden");
}

async function confirmStockHistoryDelete() {
    if (pendingStockDeleteId === null) return;

    const id = pendingStockDeleteId;
    const button = document.querySelector(".confirm-delete-btn");

    button.disabled = true;
    button.textContent = "Deleting...";

    const { error } = await db.rpc("delete_stock_movement", {
        p_movement_id: id
    });

    button.disabled = false;
    button.textContent = "Delete";

    if (error) {
        closeDeleteModal();
        showToast("error", "Delete Failed", error.message);
        return;
    }

    closeDeleteModal();

    showToast(
        "success",
        "History Deleted",
        "Stock history record deleted successfully."
    );

    await loadStockHistory();
}



// =====================================
// LOAD STOCK HISTORY
// =====================================

async function loadStockHistory() {
    const container = document.getElementById("stockHistory");

    const { data, error } = await db
        .from("stock_movements")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(100);

    if (error) {
        container.innerHTML = "<p>Unable to load stock history.</p>";
        showToast("error", "History Loading Failed", error.message);
        return;
    }

    if (!data || data.length === 0) {
        container.innerHTML = "<p>No stock adjustments recorded yet.</p>";
        return;
    }

    container.innerHTML = `
        <div style="overflow-x:auto">
            <table>
                <thead>
                    <tr>
                        <th>Date</th>
                        <th>Product</th>
                        <th>Type</th>
                        <th>Quantity</th>
                        <th>Before</th>
                        <th>After</th>
                        <th>Reason</th>
                        <th>Action</th>
                    </tr>
                </thead>

                <tbody>
                    ${data.map(item => `
                        <tr>
                            <td>${new Date(item.created_at).toLocaleString()}</td>
                            <td>${escapeHTML(item.product_name)}</td>
                            <td>${escapeHTML(item.adjustment_type)}</td>
                            <td>${item.quantity}</td>
                            <td>${item.stock_before}</td>
                            <td>${item.stock_after}</td>
                            <td>${escapeHTML(item.note || "-")}</td>
                            <td>
                                <button
                                    onclick="deleteStockHistory(${Number(item.id)})"
                                    style="background:#dc3545;color:white;"
                                >
                                    Delete
                                </button>
                            </td>
                        </tr>
                    `).join("")}
                </tbody>
            </table>
        </div>
    `;
}

    

// =====================================
// PURCHASE MANAGEMENT
// =====================================

let purchaseCart = [];
let purchaseProducts = [];


async function loadPurchaseManagement() {
    const { data: { user }, error: authError } = await db.auth.getUser();

    if (authError || !user) {
        showToast("error", "Access Denied", "Please login first.");
        return;
    }

    const { data: profile, error: profileError } = await db
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .single();

    if (profileError || profile.role !== "admin") {
        showToast("error", "Access Denied", "Only administrators can access Purchase Management.");
        showSection("billing");
        return;
    }

    const { data, error } = await db
        .from("products")
        .select("id, sku, name, selling_price, stock")
        .order("name");

    if (error) {
        showToast("error", "Products Loading Failed", error.message);
        return;
    }

    purchaseProducts = data || [];

    const select = document.getElementById("purchaseProduct");

    select.innerHTML =
        '<option value="">Select Product</option>' +
        purchaseProducts.map(p => `
            <option value="${escapeHTML(p.id)}">
                ${escapeHTML(p.name)} (${escapeHTML(p.sku || "No SKU")})
            </option>
        `).join("");

    await loadPurchaseHistory();
}



// =====================================
// ADD PURCHASE ITEM
// =====================================

function addPurchaseItem() {
    const productId = document.getElementById("purchaseProduct").value;
    const quantity = Number(document.getElementById("purchaseQuantity").value);
    const unitCost = Number(document.getElementById("purchaseCost").value);

    if (!productId) {
        showToast("error", "Product Required", "Please select a product.");
        return;
    }

    if (!Number.isFinite(quantity) || quantity <= 0) {
        showToast("error", "Invalid Quantity", "Enter a valid quantity.");
        return;
    }

    if (!Number.isFinite(unitCost) || unitCost < 0) {
        showToast("error", "Invalid Price", "Enter a valid purchase price.");
        return;
    }

    const product = purchaseProducts.find(p => p.id === productId);

    if (!product) return;

    const existing = purchaseCart.find(item => item.product_id === productId);

    if (existing) {
        existing.quantity += quantity;
        existing.unit_cost = unitCost;
    } else {
        purchaseCart.push({
            product_id: productId,
            product_name: product.name,
            sku: product.sku,
            quantity: quantity,
            unit_cost: unitCost
        });
    }

    document.getElementById("purchaseQuantity").value = "";
    document.getElementById("purchaseCost").value = "";

    renderPurchaseCart();
}


// =====================================
// RENDER PURCHASE CART
// =====================================

function renderPurchaseCart() {
    const container = document.getElementById("purchaseCart");

    if (!purchaseCart.length) {
        container.innerHTML = "<p>No items added yet.</p>";
        document.getElementById("purchaseTotal").textContent = "0.00";
        return;
    }

    let total = 0;

    container.innerHTML = `
        <div style="overflow-x:auto">
            <table>
                <thead>
                    <tr>
                        <th>Product</th>
                        <th>Quantity</th>
                        <th>Unit Cost</th>
                        <th>Total</th>
                        <th>Action</th>
                    </tr>
                </thead>
                <tbody>
                    ${purchaseCart.map((item, index) => {
                        const lineTotal = item.quantity * item.unit_cost;
                        total += lineTotal;

                        return `
                            <tr>
                                <td>${escapeHTML(item.product_name)}</td>
                                <td>${item.quantity}</td>
                                <td>Rs. ${item.unit_cost.toFixed(2)}</td>
                                <td>Rs. ${lineTotal.toFixed(2)}</td>
                                <td>
                                    <button
                                        onclick="removePurchaseItem(${index})"
                                        style="background:#dc3545;color:white"
                                    >
                                        Remove
                                    </button>
                                </td>
                            </tr>
                        `;
                    }).join("")}
                </tbody>
            </table>
        </div>
    `;

    document.getElementById("purchaseTotal").textContent =
        total.toFixed(2);
}


// =====================================
// REMOVE PURCHASE ITEM
// =====================================

function removePurchaseItem(index) {
    purchaseCart.splice(index, 1);
    renderPurchaseCart();
}


// =====================================
// SAVE PURCHASE
// =====================================

async function savePurchase() {
    if (!purchaseCart.length) {
        showToast("error", "Empty Purchase", "Please add products first.");
        return;
    }

    const supplier = document
        .getElementById("purchaseSupplier")
        .value.trim();

    const note = document
        .getElementById("purchaseNote")
        .value.trim();

    const items = purchaseCart.map(item => ({
        product_id: item.product_id,
        quantity: item.quantity,
        unit_cost: item.unit_cost
    }));

    const { data, error } = await db.rpc("create_purchase", {
        p_supplier_name: supplier || null,
        p_items: items,
        p_note: note || null
    });

    if (error) {
        showToast("error", "Purchase Failed", error.message);
        return;
    }

    purchaseCart = [];

    document.getElementById("purchaseSupplier").value = "";
    document.getElementById("purchaseNote").value = "";

    renderPurchaseCart();

    showToast(
        "success",
        "Purchase Saved",
        "Purchase #" + data.purchase_number +
        " saved successfully. Stock updated."
    );

    await loadPurchaseManagement();
    await loadStockManagement();
}

console.log("Purchase Management JS Loaded");
console.log(typeof loadPurchaseManagement);


async function loadPurchaseHistory() {
    const container = document.getElementById("purchaseHistoryList");

    container.innerHTML = "<p>Loading purchase history...</p>";

    const { data: { user } } = await db.auth.getUser();

    if (!user) {
        container.innerHTML = "<p>Please login first.</p>";
        return;
    }

    const { data: profile, error: profileError } = await db
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .single();

    if (profileError || profile.role !== "admin") {
        container.innerHTML = "<p>Access denied.</p>";
        return;
    }

    let query = db
        .from("purchases")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(200);

    const search = document.getElementById("purchaseHistorySearch").value.trim();

    if (search) {
        const number = Number(search);

        if (!Number.isInteger(number) || number <= 0) {
            container.innerHTML = "<p>Enter a valid purchase number.</p>";
            return;
        }

        query = query.eq("purchase_number", number);
    }

    const { data, error } = await query;

    if (error) {
        container.innerHTML = "<p>Unable to load purchase history.</p>";
        showToast("error", "History Loading Failed", error.message);
        return;
    }

    if (!data || data.length === 0) {
        container.innerHTML = "<p>No purchase records found.</p>";
        return;
    }

    container.innerHTML = `
        <div style="overflow-x:auto">
            <table>
                <thead>
                    <tr>
                        <th>Purchase No.</th>
                        <th>Supplier</th>
                        <th>Date</th>
                        <th>Total</th>
                        <th>Actions</th>
                    </tr>
                </thead>
                <tbody>
                    ${data.map(p => `
                        <tr>
                            <td>#${p.purchase_number}</td>
                            <td>${escapeHTML(p.supplier_name || "N/A")}</td>
                            <td>${new Date(p.created_at).toLocaleString()}</td>
                            <td>Rs. ${Number(p.total_amount).toFixed(2)}</td>
                            <td>
                                <button onclick="viewPurchaseDetails(${p.id})">
                                    Details
                                </button>
                                <button
                                    onclick="deletePurchase(${p.id}, ${p.purchase_number})"
                                    style="background:#dc3545;color:white"
                                >
                                    Delete
                                </button>
                            </td>
                        </tr>
                    `).join("")}
                </tbody>
            </table>
        </div>
    `;
}


async function viewPurchaseDetails(purchaseId) {
    const container = document.getElementById("purchaseDetails");

    container.innerHTML = "<p>Loading purchase details...</p>";

    const { data, error } = await db
        .from("purchase_items")
        .select("*")
        .eq("purchase_id", purchaseId);

    if (error) {
        container.innerHTML = "<p>Unable to load purchase details.</p>";
        showToast("error", "Details Loading Failed", error.message);
        return;
    }

    if (!data || data.length === 0) {
        container.innerHTML = "<p>No purchase items found.</p>";
        return;
    }

    container.innerHTML = `
        <div class="products-table-wrapper">
            <h3>Purchase Details</h3>

            <div style="overflow-x:auto">
                <table>
                    <thead>
                        <tr>
                            <th>Product</th>
                            <th>Quantity</th>
                            <th>Unit Cost</th>
                            <th>Total</th>
                        </tr>
                    </thead>

                    <tbody>
                        ${data.map(item => `
                            <tr>
                                <td>${escapeHTML(item.product_name)}</td>
                                <td>${item.quantity}</td>
                                <td>Rs. ${Number(item.unit_cost).toFixed(2)}</td>
                                <td>Rs. ${Number(item.line_total).toFixed(2)}</td>
                            </tr>
                        `).join("")}
                    </tbody>
                </table>
            </div>
        </div>
    `;
}



let pendingPurchaseDeleteId = null;
let pendingPurchaseDeleteNumber = null;

function deletePurchase(purchaseId, purchaseNumber) {
    pendingPurchaseDeleteId = purchaseId;
    pendingPurchaseDeleteNumber = purchaseNumber;

    document.getElementById("purchaseDeleteMessage").textContent =
        "Are you sure you want to delete Purchase #" +
        purchaseNumber +
        "? Its stock quantity will also be reversed.";

    document.getElementById("purchaseDeleteModal")
        .classList.remove("hidden");
}

function closePurchaseDeleteModal() {
    pendingPurchaseDeleteId = null;
    pendingPurchaseDeleteNumber = null;

    document.getElementById("purchaseDeleteModal")
        .classList.add("hidden");
}

async function confirmPurchaseDelete() {
    if (pendingPurchaseDeleteId === null) return;

    const purchaseId = pendingPurchaseDeleteId;
    const button = document.querySelector(".purchase-confirm-btn");

    button.disabled = true;
    button.textContent = "Deleting...";

    const { data, error } = await db.rpc("delete_purchase", {
        p_purchase_id: purchaseId
    });

    button.disabled = false;
    button.textContent = "Delete Purchase";

    if (error) {
        closePurchaseDeleteModal();

        showToast("error", "Purchase Delete Failed", error.message);
        return;
    }

    closePurchaseDeleteModal();

    document.getElementById("purchaseDetails").innerHTML = "";

    showToast(
        "success",
        "Purchase Deleted",
        "Purchase #" + data.purchase_number + " deleted successfully."
    );

    await loadPurchaseHistory();
    await loadStockManagement();
}

// ==========================================


// ==========================================
// CROSS-DEVICE REALTIME SYNC
// ==========================================
let posRealtimeChannel = null;
function setupRealtimeSync() {
    if (posRealtimeChannel) db.removeChannel(posRealtimeChannel);
    posRealtimeChannel = db.channel("oudh-al-harmain-pos-live")
        .on("postgres_changes", {event:"*", schema:"public", table:"products"}, async () => {
            await loadProducts(); await loadBillingProducts();
            if (!document.getElementById("stock").classList.contains("hidden")) await loadStockManagement();
            if (!document.getElementById("dashboard").classList.contains("hidden")) await loadDashboard();
        })
        .on("postgres_changes", {event:"*", schema:"public", table:"categories"}, async () => {
            await loadCategories(); await loadCategoryList();
        })
        .on("postgres_changes", {event:"*", schema:"public", table:"pos_sales"}, async () => {
            if (!document.getElementById("sales").classList.contains("hidden")) await loadSalesHistory();
            if (!document.getElementById("dashboard").classList.contains("hidden")) await loadDashboard();
            if (!document.getElementById("customers").classList.contains("hidden")) await loadCustomers();
        })
        .on("postgres_changes", {event:"*", schema:"public", table:"customers"}, async () => {
            if (!document.getElementById("customers").classList.contains("hidden")) await loadCustomers();
        })
        .on("postgres_changes", {event:"*", schema:"public", table:"expenses"}, async () => {
            if (currentRole === "admin" && !document.getElementById("expenses").classList.contains("hidden")) await loadExpenses();
        })
        .on("postgres_changes", {event:"*", schema:"public", table:"sales_returns"}, async () => {
            if (currentRole === "admin" && !document.getElementById("returns").classList.contains("hidden")) await loadReturns();
        })
        .subscribe((status) => {
            if (status === "SUBSCRIBED") showToast("success", "Live Sync Connected", "Changes from other devices will appear automatically.");
            if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") showToast("warning", "Live Sync Interrupted", "The app will continue saving to the cloud. Check your connection or Realtime settings.");
        });
}
window.addEventListener("online", () => showToast("success", "Connection Restored", "Internet connection is available again."));
window.addEventListener("offline", () => showToast("warning", "Offline", "Changes cannot sync until the internet connection returns."));

// ==========================================
// CUSTOMER MANAGEMENT
// ==========================================
let cachedCustomers = [];
let activeReturnSale = null;
let activeReturnItems = [];

async function loadCustomers() {
    const host = document.getElementById("customerList");
    if (!host) return;
    host.innerHTML = "<p>Loading customers...</p>";
    const {data, error} = await db.from("customers").select("id,name,phone,created_at").order("created_at", {ascending:false}).limit(1000);
    if (error) { host.innerHTML = ""; showToast("error", "Customers Loading Failed", error.message); return; }
    cachedCustomers = data || [];
    renderCustomers(cachedCustomers);
}

function renderCustomers(rows) {
    const host = document.getElementById("customerList");
    if (!host) return;
    host.innerHTML = rows.length ? `<table class="products-table"><thead><tr><th>Name</th><th>Phone</th><th>Added</th><th>Action</th></tr></thead><tbody>${rows.map(c => `<tr><td>${escapeHTML(c.name)}</td><td>${escapeHTML(c.phone || "-")}</td><td>${c.created_at ? escapeHTML(new Date(c.created_at).toLocaleDateString()) : "-"}</td><td><button type="button" data-customer-history="${c.id}">Purchase History</button></td></tr>`).join("")}</tbody></table>` : "<p>No customers found.</p>";
    host.querySelectorAll("[data-customer-history]").forEach(btn => btn.addEventListener("click", () => loadCustomerPurchaseHistory(Number(btn.dataset.customerHistory))));
}

function filterCustomerRows() {
    const q = (document.getElementById("customerSearch")?.value || "").trim().toLowerCase();
    renderCustomers(cachedCustomers.filter(c => `${c.name || ""} ${c.phone || ""}`.toLowerCase().includes(q)));
}

async function saveCustomer() {
    const name = document.getElementById("newCustomerName").value.trim();
    const phone = document.getElementById("newCustomerPhone").value.trim();
    if (!name) return showToast("warning", "Name Required", "Please enter the customer name.");
    const {error} = await db.from("customers").insert({name, phone: phone || null});
    if (error) return showToast("error", "Customer Save Failed", error.message);
    document.getElementById("newCustomerName").value = "";
    document.getElementById("newCustomerPhone").value = "";
    showToast("success", "Customer Saved", "Customer record added successfully.");
    await loadCustomers();
}

async function loadCustomerPurchaseHistory(customerId) {
    const host = document.getElementById("customerPurchaseHistory");
    host.innerHTML = "<p>Loading purchase history...</p>";
    const customer = cachedCustomers.find(c => c.id === customerId);
    if (!customer) return;
    let query = db.from("pos_sales").select("id,sale_number,total,payment_method,created_at").order("created_at", {ascending:false}).limit(500);
    query = customer.phone ? query.eq("customer_phone", customer.phone) : query.eq("customer_name", customer.name);
    const {data, error} = await query;
    if (error) { host.innerHTML = ""; return showToast("error", "History Loading Failed", error.message); }
    const rows = data || [];
    const total = rows.reduce((sum, sale) => sum + Number(sale.total || 0), 0);
    host.innerHTML = `<p><strong>${escapeHTML(customer.name)}</strong> · ${rows.length} purchase(s) · Total Rs. ${total.toFixed(2)}</p>` + (rows.length ? `<table class="products-table"><thead><tr><th>Sale No.</th><th>Date</th><th>Total</th><th>Payment</th><th>Receipt</th></tr></thead><tbody>${rows.map(s => `<tr><td>${escapeHTML(s.sale_number)}</td><td>${escapeHTML(new Date(s.created_at).toLocaleString())}</td><td>Rs. ${Number(s.total).toFixed(2)}</td><td>${escapeHTML(s.payment_method || "-")}</td><td><button type="button" data-customer-sale="${s.id}">View Receipt</button></td></tr>`).join("")}</tbody></table>` : "<p>No purchases found for this customer.</p>");
    host.querySelectorAll("[data-customer-sale]").forEach(btn => btn.addEventListener("click", async () => { const saleId = btn.dataset.customerSale; showSection("sales"); await loadSalesHistory(); await viewSaleReceipt(saleId); }));
}

// ==========================================
// RETURNS & EXCHANGES (ADMIN ONLY)
// ==========================================
async function loadReturns() {
    if (currentRole !== "admin") return showToast("error", "Access Restricted", "Only administrators can process returns.");
    const host = document.getElementById("returnHistory");
    host.innerHTML = "<p>Loading return history...</p>";
    const {data, error} = await db.from("sales_returns").select("id,sale_id,total_amount,reason,created_at,pos_sales(sale_number)").order("created_at", {ascending:false}).limit(200);
    if (error) { host.innerHTML = ""; return showToast("error", "Return History Failed", error.message); }
    host.innerHTML = data?.length ? `<table class="products-table"><thead><tr><th>Return ID</th><th>Sale No.</th><th>Date</th><th>Amount</th><th>Reason</th></tr></thead><tbody>${data.map(r => `<tr><td>${r.id}</td><td>${escapeHTML(r.pos_sales?.sale_number ?? "-")}</td><td>${escapeHTML(new Date(r.created_at).toLocaleString())}</td><td>Rs. ${Number(r.total_amount || 0).toFixed(2)}</td><td>${escapeHTML(r.reason || "-")}</td></tr>`).join("")}</tbody></table>` : "<p>No returns recorded.</p>";
}

async function findReturnSale() {
    if (currentRole !== "admin") return showToast("error", "Access Restricted", "Only administrators can process returns.");
    const number = Number(document.getElementById("returnSaleNumber").value);
    const host = document.getElementById("returnSaleDetails");
    const button = document.getElementById("processReturnButton");
    activeReturnSale = null; activeReturnItems = []; button.disabled = true;
    if (!Number.isSafeInteger(number) || number <= 0) return showToast("warning", "Sale Number Required", "Enter a valid sale number.");
    host.innerHTML = "<p>Finding sale...</p>";
    const {data:sale, error} = await db.from("pos_sales").select("id,sale_number,created_at,customer_name,total").eq("sale_number", number).maybeSingle();
    if (error || !sale) { host.innerHTML = "<p>Sale not found.</p>"; return showToast("error", "Sale Not Found", error?.message || "No matching sale was found."); }
    const {data:items, error:itemError} = await db.from("pos_sale_items").select("id,product_id,product_name,sku,unit_price,quantity,line_total").eq("sale_id", sale.id);
    if (itemError) { host.innerHTML = ""; return showToast("error", "Sale Items Failed", itemError.message); }
    const ageDays = (Date.now() - new Date(sale.created_at).getTime()) / 86400000;
    if (ageDays > 7) { host.innerHTML = `<p>Sale #${escapeHTML(sale.sale_number)} is outside the 7-day return period.</p>`; return; }
    const {data: priorReturns, error: priorError} = await db.from("sales_returns").select("id").eq("sale_id", sale.id);
    if (priorError) { host.innerHTML = ""; return showToast("error", "Return Check Failed", priorError.message); }
    let returnedByItem = {};
    if (priorReturns?.length) {
        const {data: priorItems, error: priorItemsError} = await db.from("return_items").select("sale_item_id,quantity").in("return_id", priorReturns.map(r => r.id));
        if (priorItemsError) { host.innerHTML = ""; return showToast("error", "Return Check Failed", priorItemsError.message); }
        (priorItems || []).forEach(row => returnedByItem[row.sale_item_id] = (returnedByItem[row.sale_item_id] || 0) + Number(row.quantity || 0));
    }
    activeReturnSale = sale; activeReturnItems = items || [];
    host.innerHTML = `<p><strong>Sale #${escapeHTML(sale.sale_number)}</strong> · ${escapeHTML(new Date(sale.created_at).toLocaleString())} · Customer: ${escapeHTML(sale.customer_name || "Walk-in")}</p><table class="products-table"><thead><tr><th>Product</th><th>Sold Qty</th><th>Previously Returned</th><th>Return Qty</th><th>Unit Price</th></tr></thead><tbody>${activeReturnItems.map((it,i) => { const remaining = Math.max(0, Number(it.quantity) - (returnedByItem[it.id] || 0)); return `<tr><td>${escapeHTML(it.product_name)}</td><td>${Number(it.quantity)}</td><td>${returnedByItem[it.id] || 0}</td><td><input type="number" min="0" max="${remaining}" step="1" value="0" id="returnQty${i}" style="max-width:100px" ${remaining === 0 ? "disabled" : ""}></td><td>Rs. ${Number(it.unit_price).toFixed(2)}</td></tr>`; }).join("")}</tbody></table>`;
    button.disabled = !activeReturnItems.length;
}

async function submitSaleReturn() {
    if (currentRole !== "admin" || !activeReturnSale) return showToast("error", "Cannot Process Return", "Find an eligible sale first.");
    const items = [];
    activeReturnItems.forEach((it,i) => { const qty = Number(document.getElementById(`returnQty${i}`)?.value || 0); if (qty > 0) items.push({sale_item_id: it.id, quantity: qty}); });
    if (!items.length) return showToast("warning", "No Items Selected", "Enter a return quantity for at least one item.");
    if (items.some(it => !Number.isInteger(it.quantity) || it.quantity <= 0)) return showToast("error", "Invalid Quantity", "Return quantities must be whole numbers greater than zero.");
    const reason = document.getElementById("returnReason").value.trim();
    const btn = document.getElementById("processReturnButton"); btn.disabled = true; btn.textContent = "Processing...";
    try {
        const {data,error} = await db.rpc("process_sale_return", {p_sale_id: activeReturnSale.id, p_items: items, p_reason: reason || null});
        if (error) throw error;
        if (!data || data.success === false) throw new Error(data?.message || "Return could not be processed.");
        showToast("success", "Return Processed", `Return recorded successfully. Amount: Rs. ${Number(data.total_amount || data.total || 0).toFixed(2)}`);
        document.getElementById("returnSaleDetails").innerHTML = ""; document.getElementById("returnSaleNumber").value = ""; document.getElementById("returnReason").value = "";
        activeReturnSale = null; activeReturnItems = []; await loadReturns(); await loadProducts(); await loadBillingProducts();
    } catch (error) { showToast("error", "Return Failed", error.message); }
    finally { btn.disabled = false; btn.textContent = "Process Return"; }
}

// ==========================================
// EXPENSE MANAGEMENT (ADMIN ONLY)
// ==========================================
async function loadExpenses() {
    if (currentRole !== "admin") return showToast("error", "Access Restricted", "Only administrators can view expenses.");
    const host = document.getElementById("expenseList"); host.innerHTML = "<p>Loading expenses...</p>";
    const {data,error} = await db.from("expenses").select("id,title,amount,category,note,created_at").order("created_at", {ascending:false}).limit(1000);
    if (error) { host.innerHTML = ""; return showToast("error", "Expenses Loading Failed", error.message); }
    const rows = data || []; const total = rows.reduce((sum,r) => sum + Number(r.amount || 0),0);
    document.getElementById("expenseTotal").textContent = "Rs. " + total.toFixed(2); document.getElementById("expenseCount").textContent = String(rows.length);
    host.innerHTML = rows.length ? `<table class="products-table"><thead><tr><th>Date</th><th>Title</th><th>Category</th><th>Amount</th><th>Note</th><th>Actions</th></tr></thead><tbody>${rows.map(r => `<tr><td>${escapeHTML(new Date(r.created_at).toLocaleString())}</td><td>${escapeHTML(r.title)}</td><td>${escapeHTML(r.category || "-")}</td><td>Rs. ${Number(r.amount).toFixed(2)}</td><td>${escapeHTML(r.note || "-")}</td><td><button type="button" data-expense-edit="${r.id}">Edit</button><button type="button" class="delete-product-btn" data-expense-delete="${r.id}">Delete</button></td></tr>`).join("")}</tbody></table>` : "<p>No expenses recorded.</p>";
    host.querySelectorAll("[data-expense-edit]").forEach(btn => btn.addEventListener("click", () => editExpense(Number(btn.dataset.expenseEdit), rows)));
    host.querySelectorAll("[data-expense-delete]").forEach(btn => btn.addEventListener("click", () => deleteExpense(Number(btn.dataset.expenseDelete))));
}

function resetExpenseForm() { ["expenseTitle","expenseAmount","expenseCategory","expenseNote","editingExpenseId"].forEach(id => document.getElementById(id).value = ""); document.getElementById("saveExpenseButton").textContent = "Save Expense"; }
function editExpense(id, rows) { const r = rows.find(x => x.id === id); if (!r) return; document.getElementById("editingExpenseId").value = String(id); document.getElementById("expenseTitle").value = r.title; document.getElementById("expenseAmount").value = r.amount; document.getElementById("expenseCategory").value = r.category || ""; document.getElementById("expenseNote").value = r.note || ""; document.getElementById("saveExpenseButton").textContent = "Update Expense"; document.getElementById("expenses").scrollIntoView({behavior:"smooth"}); }

async function saveExpense() {
    if (currentRole !== "admin") return showToast("error", "Access Restricted", "Only administrators can manage expenses.");
    const title = document.getElementById("expenseTitle").value.trim(); const amount = Number(document.getElementById("expenseAmount").value); const category = document.getElementById("expenseCategory").value.trim(); const note = document.getElementById("expenseNote").value.trim(); const id = document.getElementById("editingExpenseId").value;
    if (!title || !Number.isFinite(amount) || amount <= 0) return showToast("warning", "Required Information", "Enter an expense title and an amount greater than zero.");
    const rpc = id ? "update_expense" : "add_expense"; const args = id ? {p_expense_id:Number(id),p_title:title,p_amount:amount,p_category:category||null,p_note:note||null} : {p_title:title,p_amount:amount,p_category:category||null,p_note:note||null};
    const {error} = await db.rpc(rpc,args); if (error) return showToast("error", "Expense Save Failed", error.message);
    resetExpenseForm(); showToast("success", "Expense Saved", "Expense record saved successfully."); await loadExpenses();
}

async function deleteExpense(id) {
    const accepted = await showConfirmDialog("Delete Expense?", "This expense record will be permanently deleted.", "Delete Expense");
    if (!accepted) return;
    const {error} = await db.rpc("delete_expense", {p_expense_id:id});
    if (error) return showToast("error", "Expense Delete Failed", error.message);
    showToast("success", "Expense Deleted", "Expense record deleted successfully."); await loadExpenses();
}
// SHOW / HIDE PASSWORD

document.addEventListener("click", function (event) {

    if (event.target.id === "togglePassword") {

        const passwordInput = document.getElementById("password");
        const toggleButton = document.getElementById("togglePassword");

        if (passwordInput.type === "password") {
            passwordInput.type = "text";
            toggleButton.textContent = "Hide";
        } else {
            passwordInput.type = "password";
            toggleButton.textContent = "Show";
        }

    }

});
