const API_BASE      = '/api/products';
const ADMIN_KEY     = 'affiliate_admin_authed';
let   editingId     = null;   // tracks product being edited
let   toastTimer    = null;

// ─── DOM Refs ─────────────────────────────────────────────────────────────────
const loginScreen   = document.getElementById('loginScreen');
const adminApp      = document.getElementById('adminApp');
const loginForm     = document.getElementById('loginForm');
const loginError    = document.getElementById('loginError');
const loginPassword = document.getElementById('loginPassword');

const uploadForm    = document.getElementById('uploadForm');
const titleInput    = document.getElementById('productTitle');
const linkInput     = document.getElementById('affiliateLink');
const imageInput    = document.getElementById('productImage');
const imagePreview  = document.getElementById('imagePreview');
const submitBtn     = document.getElementById('submitBtn');
const formAlert     = document.getElementById('formAlert');
const formTitle     = document.getElementById('formTitle');
const cancelEdit    = document.getElementById('cancelEdit');

const tableBody     = document.getElementById('tableBody');
const tableEmpty    = document.getElementById('tableEmpty');
const statTotal     = document.getElementById('statTotal');
const toast         = document.getElementById('toast');
const uploadZone    = document.querySelector('.upload-zone');

// ─── Auth Helpers ─────────────────────────────────────────────────────────────
function getPassword() { return sessionStorage.getItem(ADMIN_KEY) || ''; }

function setAuth(pwd) { sessionStorage.setItem(ADMIN_KEY, pwd); }

function clearAuth() { sessionStorage.removeItem(ADMIN_KEY); }

// ─── Login / Logout ────────────────────────────────────────────────────────────
async function checkPassword(pwd) {
  // Validate by making a dummy OPTIONS-equivalent — use a real admin-only request
  const res = await fetch(`${API_BASE}`, {
    method: 'POST',
    headers: { 'x-admin-password': pwd },
    body: (() => { const f = new FormData(); f.append('_check', '1'); return f; })(),
  });
  // A missing required field error (400) confirms the password was accepted
  // A 401/403 means wrong password
  return res.status !== 401 && res.status !== 403;
}

loginForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const pwd = loginPassword.value.trim();
  if (!pwd) return;

  const btn = loginForm.querySelector('button[type="submit"]');
  btn.disabled = true;
  btn.innerHTML = '<span class="spinner"></span> Verifying…';

  const ok = await checkPassword(pwd);

  if (ok) {
    setAuth(pwd);
    showApp();
  } else {
    loginError.style.display = 'block';
    loginError.textContent = '❌ Incorrect password. Please try again.';
    loginPassword.value = '';
    loginPassword.focus();
    btn.disabled = false;
    btn.innerHTML = '🔓 Enter Dashboard';
  }
});

document.getElementById('logoutBtn').addEventListener('click', () => {
  clearAuth();
  loginScreen.style.display = 'flex';
  adminApp.style.display    = 'none';
  loginPassword.value = '';
  loginError.style.display = 'none';
});

function showApp() {
  loginScreen.style.display = 'none';
  adminApp.style.display    = 'block';
  fetchProducts();
}

// Auto-login if already authenticated in session
if (getPassword()) showApp();

// ─── Image Preview ─────────────────────────────────────────────────────────────
imageInput.addEventListener('change', () => {
  const file = imageInput.files[0];
  if (file) {
    const url = URL.createObjectURL(file);
    imagePreview.src     = url;
    imagePreview.style.display = 'block';
  }
});

// Drag & Drop
uploadZone.addEventListener('dragover',  (e) => { e.preventDefault(); uploadZone.classList.add('drag-over'); });
uploadZone.addEventListener('dragleave', ()  => { uploadZone.classList.remove('drag-over'); });
uploadZone.addEventListener('drop',      (e) => {
  e.preventDefault();
  uploadZone.classList.remove('drag-over');
  const files = e.dataTransfer.files;
  if (files.length) {
    imageInput.files = files;
    imageInput.dispatchEvent(new Event('change'));
  }
});

// ─── Reset Form ────────────────────────────────────────────────────────────────
function resetForm() {
  uploadForm.reset();
  imagePreview.style.display = 'none';
  imagePreview.src = '';
  formAlert.className  = 'form-alert';
  formAlert.textContent = '';
  editingId = null;
  formTitle.textContent = '➕ Add New Product';
  cancelEdit.style.display = 'none';
  submitBtn.innerHTML = '🚀 Publish Product';
  titleInput.focus();
}

cancelEdit.addEventListener('click', resetForm);

// ─── Submit Form (Create / Update) ────────────────────────────────────────────
uploadForm.addEventListener('submit', async (e) => {
  e.preventDefault();

  const title = titleInput.value.trim();
  const link  = linkInput.value.trim();
  const file  = imageInput.files[0];

  if (!title) { showFormAlert('Product title is required.', 'error'); return; }
  if (!link)  { showFormAlert('Affiliate link is required.', 'error'); return; }
  if (!editingId && !file) { showFormAlert('Please select a product image.', 'error'); return; }

  const fd = new FormData();
  fd.append('title', title);
  fd.append('affiliateLink', link);
  if (file) fd.append('image', file);

  submitBtn.disabled = true;
  submitBtn.innerHTML = '<span class="spinner"></span> Saving…';

  try {
    const method = editingId ? 'PUT' : 'POST';
    const url    = editingId ? `${API_BASE}/${editingId}` : API_BASE;

    const res  = await fetch(url, {
      method,
      headers: { 'x-admin-password': getPassword() },
      body: fd,
    });
    const json = await res.json();

    if (!json.success) throw new Error(json.message);

    showFormAlert(
      editingId ? '✅ Product updated successfully!' : '✅ Product published successfully!',
      'success'
    );
    showToast(editingId ? 'Product updated!' : 'Product added!', 'success');
    resetForm();
    fetchProducts();
  } catch (err) {
    showFormAlert(`❌ ${err.message}`, 'error');
    showToast('Operation failed.', 'error');
  } finally {
    submitBtn.disabled = false;
    submitBtn.innerHTML = editingId ? '💾 Save Changes' : '🚀 Publish Product';
  }
});

// ─── Fetch & Render Products ───────────────────────────────────────────────────
async function fetchProducts() {
  tableBody.innerHTML = `
    <tr>
      <td colspan="5" style="text-align:center; padding:2rem; color:var(--text-muted)">
        <span class="spinner"></span> Loading…
      </td>
    </tr>`;
  tableEmpty.style.display = 'none';

  try {
    const res  = await fetch(API_BASE);
    const json = await res.json();

    if (!json.success) throw new Error(json.message);
    renderTable(json.data);
    statTotal.textContent = json.data.length;
  } catch (err) {
    tableBody.innerHTML = '';
    tableEmpty.style.display = 'flex';
    showToast('Failed to load products.', 'error');
  }
}

function renderTable(products) {
  tableBody.innerHTML = '';

  if (products.length === 0) {
    tableEmpty.style.display = 'flex';
    return;
  }

  tableEmpty.style.display = 'none';
  products.forEach((p) => {
    const date = new Date(p.createdAt).toLocaleDateString('en-US', {
      month: 'short', day: 'numeric', year: 'numeric',
    });

    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>
        <img class="product-thumb"
             src="${p.imageUrl}"
             alt="${escapeHtml(p.title)}"
             onerror="this.src='https://placehold.co/80x60/1a1a2e/8b5cf6?text=N/A'"
        />
      </td>
      <td class="product-title-cell" title="${escapeHtml(p.title)}">${escapeHtml(p.title)}</td>
      <td class="affiliate-link-cell">
        <a href="${p.affiliateLink}" target="_blank" rel="noopener noreferrer"
           title="${p.affiliateLink}">
          ${p.affiliateLink}
        </a>
      </td>
      <td style="color:var(--text-muted); font-size:0.82rem;">${date}</td>
      <td>
        <div class="actions-cell">
          <button class="btn btn-edit" onclick="editProduct('${p._id}', \`${escapeAttr(p.title)}\`, \`${escapeAttr(p.affiliateLink)}\`)">
            ✏️ Edit
          </button>
          <button class="btn btn-danger" onclick="deleteProduct('${p._id}', this)">
            🗑️ Delete
          </button>
        </div>
      </td>
    `;
    tableBody.appendChild(tr);
  });
}

// ─── Edit Product ──────────────────────────────────────────────────────────────
function editProduct(id, title, link) {
  editingId = id;
  titleInput.value = title;
  linkInput.value  = link;
  imagePreview.style.display = 'none';
  formTitle.textContent = '✏️ Edit Product';
  cancelEdit.style.display = 'inline-flex';
  submitBtn.innerHTML = '💾 Save Changes';
  formAlert.className = 'form-alert';
  // Scroll to form
  document.getElementById('uploadForm').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// ─── Delete Product ────────────────────────────────────────────────────────────
async function deleteProduct(id, btn) {
  if (!confirm('Are you sure you want to delete this product?')) return;

  const originalText = btn.innerHTML;
  btn.disabled = true;
  btn.innerHTML = '<span class="spinner"></span>';

  try {
    const res  = await fetch(`${API_BASE}/${id}`, {
      method: 'DELETE',
      headers: { 'x-admin-password': getPassword() },
    });
    const json = await res.json();

    if (!json.success) throw new Error(json.message);

    showToast('Product deleted!', 'success');
    fetchProducts();
  } catch (err) {
    showToast(`Delete failed: ${err.message}`, 'error');
    btn.disabled = false;
    btn.innerHTML = originalText;
  }
}

// ─── UI Helpers ────────────────────────────────────────────────────────────────
function showFormAlert(msg, type) {
  formAlert.textContent  = msg;
  formAlert.className    = `form-alert ${type}`;
}

function showToast(msg, type = 'success') {
  toast.textContent = msg;
  toast.className   = `${type} show`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.className = type; }, 3000);
}

function escapeHtml(str) {
  const d = document.createElement('div');
  d.appendChild(document.createTextNode(String(str)));
  return d.innerHTML;
}

function escapeAttr(str) {
  return String(str).replace(/`/g, '\\`').replace(/\$/g, '\\$');
}

// Expose functions used inline in HTML
window.editProduct   = editProduct;
window.deleteProduct = deleteProduct;
