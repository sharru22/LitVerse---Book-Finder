const API_BASE = 'https://openlibrary.org';
const SEARCH_ENDPOINT = `${API_BASE}/search.json`;

const els = {
  form: document.getElementById('search-form'),
  mode: document.getElementById('mode'),
  query: document.getElementById('query'),
  language: document.getElementById('language'),
  yearFrom: document.getElementById('yearFrom'),
  yearTo: document.getElementById('yearTo'),
  sort: document.getElementById('sort'),
  searchBtn: document.getElementById('search-btn'),
  luckyBtn: document.getElementById('lucky-btn'),
  clearBtn: document.getElementById('clear-btn'),
  recent: document.getElementById('recent-searches'),
  resultsGrid: document.getElementById('results-grid'),
  favoritesGrid: document.getElementById('favorites-grid'),
  meta: document.getElementById('meta'),
  prev: document.getElementById('prev-page'),
  next: document.getElementById('next-page'),
  pageIndicator: document.getElementById('page-indicator'),
  clearFavorites: document.getElementById('clear-favorites'),
  modal: document.getElementById('details-modal'),
  modalContent: document.getElementById('details-content'),
  modalTitle: document.getElementById('details-title'),
  bookCardTpl: document.getElementById('book-card-template'),
};

let state = {
  page: 1,
  numFound: 0,
  docs: [],
  lastQuery: null,
  favorites: loadFavorites(),
  recent: loadRecent(),
};

function saveFavorites(list){ localStorage.setItem('bf:favorites', JSON.stringify(list)); }
function loadFavorites(){ try { return JSON.parse(localStorage.getItem('bf:favorites')) || []; } catch { return []; } }
function saveRecent(list){ localStorage.setItem('bf:recent', JSON.stringify(list.slice(0,8))); }
function loadRecent(){ try { return JSON.parse(localStorage.getItem('bf:recent')) || []; } catch { return []; } }

function buildQuery(params){
  const { mode, query, language, page } = params;
  const url = new URL(SEARCH_ENDPOINT);
  const q = (query || '').trim();
  if(!q) return null;
  if(mode === 'q') url.searchParams.set('q', q);
  else url.searchParams.set(mode, q);
  if(language) url.searchParams.set('language', language);
  url.searchParams.set('page', String(page || 1));
  // fields for lighter payload
  url.searchParams.set('fields', ['key','title','author_name','first_publish_year','cover_i','language','edition_count'].join(','));
  url.searchParams.set('limit', '100'); // Open Library may ignore; harmless if unsupported
  return url.toString();
}

async function search(params){
  const url = buildQuery(params);
  if(!url) return { numFound: 0, docs: [] };
  els.meta.textContent = 'Loading…';
  try{
    const res = await fetch(url);
    if(!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    return { numFound: data.numFound || 0, docs: data.docs || [] };
  }catch(err){
    console.error(err);
    toast('Failed to fetch results. Please try again.');
    return { numFound: 0, docs: [] };
  }
}

function toast(msg){
  const el = document.createElement('div');
  el.className = 'fixed bottom-4 left-1/2 -translate-x-1/2 bg-slate-900 text-white text-sm px-3 py-2 rounded shadow z-50';
  el.textContent = msg;
  document.body.appendChild(el);
  setTimeout(()=> el.remove(), 2200);
}

function coverUrl(cover_i){
  return cover_i ? `https://covers.openlibrary.org/b/id/${cover_i}-M.jpg` : `https://placehold.co/300x450?text=No+Cover`;
}

function applyFiltersAndSort(docs){
  const yf = parseInt(els.yearFrom.value, 10);
  const yt = parseInt(els.yearTo.value, 10);
  const lang = els.language.value;
  let list = docs.slice();
  if(lang){ list = list.filter(d => (d.language || []).includes(lang)); }
  if(!Number.isNaN(yf)){ list = list.filter(d => (d.first_publish_year || 0) >= yf); }
  if(!Number.isNaN(yt)){ list = list.filter(d => (d.first_publish_year || 0) <= yt); }
  const sort = els.sort.value;
  if(sort === 'title') list.sort((a,b)=> (a.title||'').localeCompare(b.title||''));
  else if(sort === 'year') list.sort((a,b)=> (b.first_publish_year||0) - (a.first_publish_year||0));
  return list;
}

function renderResults(){
  const filtered = applyFiltersAndSort(state.docs);
  els.resultsGrid.innerHTML = '';
  els.meta.textContent = `${filtered.length} shown of ${state.numFound} found`;
  els.pageIndicator.textContent = `Page ${state.page}`;

  for(const d of filtered){
    const node = els.bookCardTpl.content.firstElementChild.cloneNode(true);
    const img = node.querySelector('[data-img]');
    const title = node.querySelector('[data-title]');
    const author = node.querySelector('[data-author]');
    const year = node.querySelector('[data-year]');
    const more = node.querySelector('[data-more-btn]');
    const favBtn = node.querySelector('[data-fav-btn]');

    img.src = coverUrl(d.cover_i);
    img.alt = `${d.title || 'Untitled'} cover`;
    title.textContent = d.title || 'Untitled';
    author.textContent = (d.author_name || []).join(', ') || 'Unknown author';
    year.textContent = d.first_publish_year ? String(d.first_publish_year) : '';

    more.addEventListener('click', () => openDetails(d));

    const favKey = d.key; // e.g., "/works/OL..W" or edition key
    updateFavBtn(favBtn, favKey);
    favBtn.addEventListener('click', (e)=>{
      e.stopPropagation();
      toggleFavorite(favKey, d);
      updateFavBtn(favBtn, favKey);
      renderFavorites();
    });

    els.resultsGrid.appendChild(node);
  }
}

function updateFavBtn(btn, key){
  const isFav = state.favorites.some(f => f.key === key);
  btn.textContent = isFav ? '★' : '☆';
  btn.classList.toggle('text-amber-500', isFav);
}

function toggleFavorite(key, doc){
  const idx = state.favorites.findIndex(f => f.key === key);
  if(idx >= 0) state.favorites.splice(idx,1);
  else state.favorites.unshift(minifyDoc(doc));
  saveFavorites(state.favorites);
}

function minifyDoc(d){
  return {
    key: d.key,
    title: d.title,
    author_name: d.author_name,
    first_publish_year: d.first_publish_year,
    cover_i: d.cover_i,
  };
}

function renderFavorites(){
  const grid = els.favoritesGrid;
  grid.innerHTML = '';
  for(const d of state.favorites){
    const node = els.bookCardTpl.content.firstElementChild.cloneNode(true);
    const img = node.querySelector('[data-img]');
    const title = node.querySelector('[data-title]');
    const author = node.querySelector('[data-author]');
    const year = node.querySelector('[data-year]');
    const more = node.querySelector('[data-more-btn]');
    const favBtn = node.querySelector('[data-fav-btn]');

    img.src = coverUrl(d.cover_i);
    img.alt = `${d.title || 'Untitled'} cover`;
    title.textContent = d.title || 'Untitled';
    author.textContent = (d.author_name || []).join(', ') || 'Unknown author';
    year.textContent = d.first_publish_year ? String(d.first_publish_year) : '';

    updateFavBtn(favBtn, d.key);
    favBtn.addEventListener('click', (e)=>{
      e.stopPropagation();
      toggleFavorite(d.key, d);
      renderFavorites();
      renderResults();
    });
    more.addEventListener('click', () => openDetails(d));

    grid.appendChild(node);
  }
}

function renderRecent(){
  els.recent.innerHTML = '';
  for(const item of state.recent){
    const btn = document.createElement('button');
    btn.className = 'inline-flex items-center gap-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 px-3 py-1 text-sm';
    btn.textContent = `${item.mode}: ${item.query}`;
    btn.addEventListener('click', ()=>{
      els.mode.value = item.mode;
      els.query.value = item.query;
      doSearch(1);
    });
    const x = document.createElement('span');
    x.textContent = '×';
    x.className = 'ml-1 text-slate-500 hover:text-slate-800';
    x.addEventListener('click', (e)=>{
      e.stopPropagation();
      state.recent = state.recent.filter(r => !(r.mode===item.mode && r.query===item.query));
      saveRecent(state.recent);
      renderRecent();
    });
    btn.appendChild(x);
    els.recent.appendChild(btn);
  }
}

async function doSearch(page){
  const params = {
    mode: els.mode.value,
    query: els.query.value,
    language: els.language.value,
    page: page || 1,
  };
  state.lastQuery = params;
  state.page = params.page;
  const { numFound, docs } = await search(params);
  state.numFound = numFound;
  state.docs = docs;
  updateRecent(params);
  renderResults();
}

function updateRecent(params){
  const item = { mode: params.mode, query: params.query };
  state.recent = [item, ...state.recent.filter(r => !(r.mode===item.mode && r.query===item.query))];
  saveRecent(state.recent);
  renderRecent();
}

async function openDetails(doc){
  const key = doc.key; // works or editions
  els.modal.classList.remove('hidden');
  els.modalTitle.textContent = doc.title || 'Details';
  els.modalContent.innerHTML = '<div class="text-slate-600">Loading…</div>';
  try{
    const url = `${API_BASE}${key}.json`;
    const res = await fetch(url);
    const data = res.ok ? await res.json() : {};
    const desc = typeof data.description === 'string' ? data.description : (data.description?.value || '');
    const authors = (doc.author_name || []).join(', ') || 'Unknown';

    els.modalContent.innerHTML = `
      <div class="flex gap-4">
        <img src="${coverUrl(doc.cover_i)}" alt="${doc.title || 'Cover'}" class="w-28 h-40 object-cover rounded border" />
        <div class="space-y-1">
          <div class="text-sm text-slate-600">Authors</div>
          <div>${authors}</div>
          <div class="text-sm text-slate-600">First published</div>
          <div>${doc.first_publish_year || '—'}</div>
          <div class="text-sm text-slate-600">Edition count</div>
          <div>${doc.edition_count ?? '—'}</div>
        </div>
      </div>
      <div class="mt-3">
        <div class="text-sm text-slate-600 mb-1">Description</div>
        <p class="whitespace-pre-wrap">${desc || 'No description available.'}</p>
      </div>
      <div class="mt-3 text-sm text-slate-600">Key: ${key}</div>
    `;
  }catch(e){
    console.error(e);
    els.modalContent.innerHTML = '<div class="text-rose-600">Failed to load details.</div>';
  }
}

function attachEvents(){
  els.form.addEventListener('submit', (e)=>{ e.preventDefault(); doSearch(1); });
  els.clearBtn.addEventListener('click', ()=>{
    els.query.value=''; els.yearFrom.value=''; els.yearTo.value=''; els.language.value=''; els.sort.value='relevance';
    els.query.focus();
  });
  els.luckyBtn.addEventListener('click', async ()=>{
    if(!els.query.value.trim()) return;
    await doSearch(1);
    const first = state.docs[0];
    if(first) openDetails(first); else toast('No results');
  });
  els.prev.addEventListener('click', ()=>{ if(state.page>1){ doSearch(state.page-1); }});
  els.next.addEventListener('click', ()=>{ doSearch(state.page+1); });
  els.modal.addEventListener('click', (e)=>{ if(e.target.hasAttribute('data-close')) els.modal.classList.add('hidden'); });
  els.clearFavorites.addEventListener('click', ()=>{ state.favorites=[]; saveFavorites(state.favorites); renderFavorites(); renderResults(); });
}

function init(){
  attachEvents();
  renderFavorites();
  renderRecent();
  const params = new URLSearchParams(location.search);
  const q = params.get('q');
  if(q){ els.mode.value = params.get('mode') || 'title'; els.query.value = q; doSearch(1); }
}

init();
