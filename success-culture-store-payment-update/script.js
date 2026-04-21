
const DEFAULT_PRODUCTS = window.DEFAULT_PRODUCTS || [];
const VERSION_KEY = 'scs_products_version';
const PRODUCTS_KEY = 'scs_products';
const CURRENT_VERSION = window.DEFAULT_PRODUCTS_VERSION || 'default';

function ensureLatestProducts(){
  const savedVersion = localStorage.getItem(VERSION_KEY);
  const savedProducts = localStorage.getItem(PRODUCTS_KEY);
  if(savedVersion !== CURRENT_VERSION || !savedProducts){
    localStorage.setItem(PRODUCTS_KEY, JSON.stringify(DEFAULT_PRODUCTS));
    localStorage.setItem(VERSION_KEY, CURRENT_VERSION);
  }
}
ensureLatestProducts();

let PRODUCTS = JSON.parse(localStorage.getItem(PRODUCTS_KEY) || JSON.stringify(DEFAULT_PRODUCTS));
let activeCategory = 'All';
let searchTerm = '';
let cart = JSON.parse(localStorage.getItem('scs_cart') || '[]');
let lastTapTime = 0;
let lastTapProductId = null;

const el = (id) => document.getElementById(id);

function naira(value){
  return new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', maximumFractionDigits: 0 }).format(value);
}
function saveCart(){ localStorage.setItem('scs_cart', JSON.stringify(cart)); }

function getFilteredProducts(){
  let filtered = [...PRODUCTS];
  if(activeCategory !== 'All') filtered = filtered.filter(p => p.category === activeCategory);
  if(searchTerm.trim()){
    const q = searchTerm.trim().toLowerCase();
    filtered = filtered.filter(p => p.name.toLowerCase().includes(q) || p.category.toLowerCase().includes(q) || p.desc.toLowerCase().includes(q));
  }
  const sort = el('sortSelect')?.value || 'default';
  if(sort === 'low-high') filtered.sort((a,b) => a.price - b.price);
  if(sort === 'high-low') filtered.sort((a,b) => b.price - a.price);
  if(sort === 'name-asc') filtered.sort((a,b) => a.name.localeCompare(b.name));
  return filtered;
}

function renderProducts(){
  const grid = el('productGrid');
  const items = getFilteredProducts();
  if(!items.length){
    grid.innerHTML = '<div class="empty-state card" style="grid-column:1/-1">No products match your search.</div>';
    return;
  }
  grid.innerHTML = items.map(product => `
    <article class="product-card">
      <div class="product-media"><img src="${product.image}" alt="${product.name}"></div>
      <div class="product-body">
        <div class="product-category">${product.category}</div>
        <h3 class="product-title">${product.name}</h3>
        <p class="product-desc">${product.desc}</p>
        <div class="stock">${product.stock}</div>
        <div class="price">${naira(product.price)}</div>
        <div class="product-actions">
          <button type="button" class="view-btn" data-action="view" data-id="${product.id}">View details</button>
          <button type="button" class="add-btn" data-action="add" data-id="${product.id}">Add to cart</button>
        </div>
      </div>
    </article>
  `).join('');
}

function getCartCount(){ return cart.reduce((sum, item) => sum + item.qty, 0); }
function getCartTotal(){
  return cart.reduce((sum, item) => {
    const p = PRODUCTS.find(x => x.id === item.id);
    return sum + (p ? p.price * item.qty : 0);
  }, 0);
}

function renderCart(){
  el('cartCount').textContent = getCartCount();
  const wrap = el('cartItems');
  if(!cart.length){
    wrap.innerHTML = '<div class="empty-state">Your cart is empty.</div>';
    el('cartTotal').textContent = naira(0);
    renderCheckout();
    return;
  }
  wrap.innerHTML = cart.map(item => {
    const p = PRODUCTS.find(x => x.id === item.id);
    return `
      <div class="cart-row">
        <img src="${p.image}" alt="${p.name}">
        <div>
          <h4>${p.name}</h4>
          <p>${naira(p.price)} × ${item.qty}</p>
          <div class="cart-controls">
            <button type="button" class="qty-btn" data-cart="decrease" data-id="${p.id}">−</button>
            <strong>${item.qty}</strong>
            <button type="button" class="qty-btn" data-cart="increase" data-id="${p.id}">+</button>
            <button type="button" class="remove-btn" data-cart="remove" data-id="${p.id}">Remove</button>
          </div>
        </div>
        <strong>${naira(p.price * item.qty)}</strong>
      </div>
    `;
  }).join('');
  el('cartTotal').textContent = naira(getCartTotal());
  renderCheckout();
}

function buildWhatsAppMessage(){
  const lines = cart.map(item => {
    const p = PRODUCTS.find(x => x.id === item.id);
    return `- ${p.name} x ${item.qty} (${naira(p.price * item.qty)})`;
  }).join('\n');
  return `Hello Success Culture Store,%0A%0AI want to order:%0A${encodeURIComponent(lines || '- No items yet')}%0A%0ATotal: ${encodeURIComponent(naira(getCartTotal()))}%0A%0APayment Method: Payment on Delivery`;
}

function updateWhatsAppLinks(){
  const msg = buildWhatsAppMessage();
  const wa1 = el('waBtn1');
  const wa2 = el('waBtn2');
  if(wa1) wa1.href = `https://wa.me/2349161055007?text=${msg}`;
  if(wa2) wa2.href = `https://wa.me/2347044440277?text=${msg}`;
}

function renderCheckout(){
  const wrap = el('checkoutItems');
  if(!wrap) return;
  if(!cart.length){
    wrap.innerHTML = '<div class="empty-state">No items in your order yet.</div>';
    el('checkoutTotal').textContent = naira(0);
    updateWhatsAppLinks();
    return;
  }
  wrap.innerHTML = cart.map(item => {
    const p = PRODUCTS.find(x => x.id === item.id);
    return `<div class="total-row"><span>${p.name} × ${item.qty}</span><strong>${naira(p.price * item.qty)}</strong></div>`;
  }).join('');
  el('checkoutTotal').textContent = naira(getCartTotal());
  updateWhatsAppLinks();
}

function addToCart(id){
  const now = Date.now();
  if(lastTapProductId === id && now - lastTapTime < 600) return;
  lastTapProductId = id;
  lastTapTime = now;

  const item = cart.find(x => x.id === id);
  if(item) item.qty += 1;
  else cart.push({id, qty: 1});
  saveCart();
  renderCart();
}

function viewProduct(id){
  const p = PRODUCTS.find(x => x.id === id);
  if(!p) return;
  el('productDetails').innerHTML = `
    <div class="detail-grid">
      <img src="${p.image}" alt="${p.name}">
      <div class="detail-body">
        <div class="product-category">${p.category}</div>
        <h2>${p.name}</h2>
        <div class="price">${naira(p.price)}</div>
        <div class="stock" style="margin:10px 0 14px">${p.stock}</div>
        <p>${p.desc}</p>
        
        <div class="detail-actions">
          <button type="button" class="add-btn" data-action="add" data-id="${p.id}">Add to cart</button>
          <button type="button" class="view-btn" data-action="detail-whatsapp" data-id="${p.id}">WhatsApp Checkout</button>
        </div>
      </div>
    </div>
  `;
  toggleDrawer('productDrawer', true);
}

function toggleDrawer(id, open){
  const node = el(id);
  if(node) node.classList.toggle('open', open);
}


function openProductWhatsAppCheckout(id){
  const p = PRODUCTS.find(x => x.id === id);
  if(!p) return;
  const message = `Hello Success Culture Store,%0A%0AI want to order this pulpit:%0A- ${encodeURIComponent(p.name)}%0APrice: ${encodeURIComponent(naira(p.price))}%0A%0APayment Method: Payment on Delivery`;
  window.open(`https://wa.me/2349161055007?text=${message}`, '_blank');
}

function openWhatsAppCheckout(){
  if(!cart.length){
    toggleDrawer('checkoutDrawer', true);
    return;
  }
  updateWhatsAppLinks();
  const wa1 = el('waBtn1');
  if(wa1 && wa1.href){
    window.open(wa1.href, '_blank');
  } else {
    toggleDrawer('checkoutDrawer', true);
  }
}

function setupCarousel(){
  const slides = Array.from(document.querySelectorAll('.hero-slide'));
  const dotsWrap = el('heroDots');
  if(!slides.length) return;
  let index = 0;
  let timer;

  function renderDots(){
    dotsWrap.innerHTML = slides.map((_, i) => `<button type="button" class="${i === index ? 'active' : ''}" aria-label="Slide ${i+1}"></button>`).join('');
    Array.from(dotsWrap.children).forEach((dot, i) => dot.addEventListener('click', () => { show(i); restart(); }));
  }

  function show(i){
    index = (i + slides.length) % slides.length;
    slides.forEach((slide, idx) => slide.classList.toggle('active', idx === index));
    renderDots();
  }

  function restart(){
    clearInterval(timer);
    timer = setInterval(() => show(index + 1), 3500);
  }

  el('heroPrev')?.addEventListener('click', () => { show(index - 1); restart(); });
  el('heroNext')?.addEventListener('click', () => { show(index + 1); restart(); });
  show(0);
  restart();
}

document.addEventListener('click', (event) => {
  const closeBtn = event.target.closest('[data-close]');
  if(closeBtn){
    toggleDrawer(closeBtn.dataset.close, false);
    return;
  }

  const actionBtn = event.target.closest('[data-action][data-id]');
  if(actionBtn){
    event.preventDefault();
    event.stopPropagation();
    const id = Number(actionBtn.dataset.id);
    if(actionBtn.dataset.action === 'add'){ addToCart(id); return; }
    if(actionBtn.dataset.action === 'view'){ viewProduct(id); return; }
    if(actionBtn.dataset.action === 'detail-whatsapp'){ openProductWhatsAppCheckout(id); return; }
  }

  const cartBtn = event.target.closest('#cartBtn');
  if(cartBtn){ toggleDrawer('cartDrawer', true); return; }

  const qtyBtn = event.target.closest('[data-cart][data-id]');
  if(qtyBtn){
    const id = Number(qtyBtn.dataset.id);
    const item = cart.find(x => x.id === id);
    if(!item) return;
    if(qtyBtn.dataset.cart === 'increase') item.qty += 1;
    if(qtyBtn.dataset.cart === 'decrease') item.qty -= 1;
    if(qtyBtn.dataset.cart === 'remove') item.qty = 0;
    cart = cart.filter(x => x.qty > 0);
    saveCart();
    renderCart();
    return;
  }

  const catBtn = event.target.closest('.category-btn[data-category]');
  if(catBtn){
    activeCategory = catBtn.dataset.category;
    document.querySelectorAll('.category-btn').forEach(btn => btn.classList.toggle('active', btn.dataset.category === activeCategory));
    renderProducts();
    return;
  }

  if(event.target.classList.contains('drawer')){
    event.target.classList.remove('open');
  }
});

document.addEventListener('DOMContentLoaded', () => {
  PRODUCTS = JSON.parse(localStorage.getItem(PRODUCTS_KEY) || JSON.stringify(DEFAULT_PRODUCTS));
  renderProducts();
  renderCart();
  renderCheckout();
  setupCarousel();

  el('searchForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    searchTerm = el('searchInput').value || '';
    renderProducts();
    document.getElementById('products')?.scrollIntoView({behavior: 'smooth'});
  });

  el('sortSelect')?.addEventListener('change', renderProducts);
  el('menuBtn')?.addEventListener('click', () => el('mainNav')?.classList.toggle('open'));
  el('checkoutBtn')?.addEventListener('click', openWhatsAppCheckout);
});
