const API_BASE = '/api/products';
let allProducts = [];

// ─── DOM Refs ─────────────────────────────────────────────────────────────────
const grid         = document.getElementById('productGrid');
const loadingState = document.getElementById('loadingState');
const emptyState   = document.getElementById('emptyState');
const searchInput  = document.getElementById('searchInput');
const countEl      = document.getElementById('productCount');
const totalEl      = document.getElementById('totalProducts');
const toast        = document.getElementById('toast');

// ─── Fetch Products ────────────────────────────────────────────────────────────
async function fetchProducts() {
  showLoading(true);
  try {
    const res  = await fetch(API_BASE);
    const json = await res.json();

    if (!json.success) throw new Error(json.message);

    allProducts = json.data;
    renderProducts(allProducts);
    updateStats(allProducts.length);
  } catch (err) {
    console.error('Fetch error:', err);
    showToast('Failed to load products. Is the server running?', 'error');
    showEmpty();
  } finally {
    showLoading(false);
  }
}

// ─── Render Products ───────────────────────────────────────────────────────────
function renderProducts(products) {
  grid.innerHTML = '';

  if (products.length === 0) {
    showEmpty();
    return;
  }

  emptyState.style.display = 'none';
  countEl.textContent = `${products.length} product${products.length !== 1 ? 's' : ''}`;

  products.forEach((p, i) => {
    const card = document.createElement('div');
    card.className = 'product-card';
    card.style.animationDelay = `${i * 0.06}s`;

    card.innerHTML = `
      <div class="card-image-wrap">
        <img
          src="${p.imageUrl}"
          alt="${escapeHtml(p.title)}"
          loading="lazy"
          onerror="this.src='https://placehold.co/400x300/1a1a2e/8b5cf6?text=No+Image'"
        />
        <div class="card-overlay">
          <a class="overlay-btn" href="${p.affiliateLink}" target="_blank" rel="noopener noreferrer"
             onclick="event.stopPropagation()">
            🛒 Shop Now
          </a>
        </div>
      </div>
      <div class="card-body">
        <p class="card-title">${escapeHtml(p.title)}</p>
        <div class="card-footer">
          <span class="card-tag">Affiliate</span>
          <a class="buy-btn" href="${p.affiliateLink}" target="_blank" rel="noopener noreferrer"
             onclick="event.stopPropagation()">
            Buy Now ↗
          </a>
        </div>
      </div>
    `;

    // Clicking anywhere on the card (except the buttons) also opens the link
    card.addEventListener('click', () => {
      window.open(p.affiliateLink, '_blank', 'noopener,noreferrer');
    });

    grid.appendChild(card);
  });
}

// ─── Search / Filter ───────────────────────────────────────────────────────────
searchInput.addEventListener('input', () => {
  const q = searchInput.value.trim().toLowerCase();
  const filtered = q
    ? allProducts.filter(p => p.title.toLowerCase().includes(q))
    : allProducts;
  renderProducts(filtered);
});

// ─── Stats ─────────────────────────────────────────────────────────────────────
function updateStats(count) {
  if (totalEl) totalEl.textContent = count;
}

// ─── UI Helpers ────────────────────────────────────────────────────────────────
function showLoading(on) {
  loadingState.style.display = on ? 'flex' : 'none';
  if (on) { grid.innerHTML = ''; emptyState.style.display = 'none'; }
}

function showEmpty() {
  emptyState.style.display = 'flex';
  countEl.textContent = '0 products';
}

let toastTimer = null;
function showToast(msg, type = 'success') {
  toast.textContent = msg;
  toast.className   = `show ${type}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.className = ''; }, 3000);
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.appendChild(document.createTextNode(str));
  return div.innerHTML;
}

// ─── Init ──────────────────────────────────────────────────────────────────────
fetchProducts();
