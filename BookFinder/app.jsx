const API_BASE = 'https://openlibrary.org';
const SEARCH_ENDPOINT = `${API_BASE}/search.json`;

function useLocalStorage(key, initial) {
  const [value, setValue] = React.useState(() => {
    try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : initial; } catch { return initial; }
  });
  React.useEffect(() => { try { localStorage.setItem(key, JSON.stringify(value)); } catch {} }, [key, value]);
  return [value, setValue];
}

// Simple hash-based router helpers
function parseHash(){
  const raw = (location.hash || '#/').slice(1); // remove '#'
  const [path, q] = raw.split('?');
  const params = new URLSearchParams(q || '');
  return { path: path || '/', params };
}
function toHash(path, params){
  const qs = params ? params.toString() : '';
  return `#${path}${qs ? `?${qs}` : ''}`;
}

// Theme helper hook
function useTheme(){
  const [theme, setTheme] = useLocalStorage('bf:theme', 'light');
  React.useEffect(()=>{
    const root = document.documentElement;
    if(theme === 'dark') root.classList.add('dark'); else root.classList.remove('dark');
  }, [theme]);
  return [theme, setTheme];
}

function coverUrl(cover_i){
  return cover_i ? `https://covers.openlibrary.org/b/id/${cover_i}-M.jpg` : `https://placehold.co/300x450?text=No+Cover`;
}

function buildQuery({ mode, query, language, page }){
  const q = (query || '').trim(); if(!q) return null;
  const url = new URL(SEARCH_ENDPOINT);
  if(mode === 'q') url.searchParams.set('q', q); else url.searchParams.set(mode, q);
  if(language) url.searchParams.set('language', language);
  url.searchParams.set('page', String(page || 1));
  url.searchParams.set('fields', [
    'key','title','author_name','first_publish_year','cover_i','language','edition_count',
    'subject','subject_key','number_of_pages_median','has_fulltext','ebook_access'
  ].join(','));
  url.searchParams.set('limit', '100');
  return url.toString();
}

function useSearch() {
  const [params, setParams] = React.useState({ mode: 'title', query: '', language: '', page: 1 });
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState('');
  const [numFound, setNumFound] = React.useState(0);
  const [docs, setDocs] = React.useState([]);

  const run = React.useCallback(async (next) => {
    const merged = { ...params, ...next };
    setParams(merged);
    const url = buildQuery(merged);
    if(!url){ setDocs([]); setNumFound(0); return; }
    setLoading(true); setError('');
    try{
      const res = await fetch(url);
      if(!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setNumFound(data.numFound || 0);
      setDocs(data.docs || []);
    }catch(e){ setError('Failed to fetch results.'); setDocs([]); setNumFound(0); }
    finally{ setLoading(false); }
  }, [params]);

  return { params, setParams, run, loading, error, numFound, docs };
}

const GENRES = ['Adventure','Animals','Biography','Fantasy','History','Humor','Mystery','Poetry','Romance','Science','Science fiction','Sports'];
const AGE_OPTIONS = [
  { value:'', label:'All ages' },
  { value:'early', label:'Early readers (0-5)' },
  { value:'kids_6_8', label:'Kids (6-8)' },
  { value:'kids_9_12', label:'Kids (9-12)' },
  { value:'teens', label:'Teens (13-17)' },
  { value:'adults', label:'Adults' },
];

function SearchBar({ params, onSearch }){
  const [mode, setMode] = React.useState(params.mode);
  const [query, setQuery] = React.useState(params.query);
  const [language, setLanguage] = React.useState(params.language);
  const [yearFrom, setYearFrom] = React.useState('');
  const [yearTo, setYearTo] = React.useState('');
  const [sort, setSort] = React.useState('relevance');
  const [age, setAge] = React.useState('');
  const [type, setType] = React.useState(''); // fiction | nonfiction | ''
  const [ebooksOnly, setEbooksOnly] = React.useState(false);
  const [length, setLength] = React.useState(''); // short|medium|long|''
  const [genres, setGenres] = React.useState([]);

  const onSubmit = (e) => { e.preventDefault(); onSearch({ mode, query, language, page: 1 }, { yearFrom, yearTo, sort, age, type, ebooksOnly, length, genres }); };
  const onClear = () => { setQuery(''); setYearFrom(''); setYearTo(''); setLanguage(''); setSort('relevance'); setAge(''); setType(''); setEbooksOnly(false); setLength(''); setGenres([]); };
  const onLucky = async () => { if(!query.trim()) return; await onSearch({ mode, query, language, page: 1 }, { yearFrom, yearTo, sort, age, type, ebooksOnly, length, genres, lucky: true }); };

  return (
    <section className="mb-6">
      <div className="rounded-xl bg-white/90 border border-slate-200 shadow-sm p-4 sm:p-5">
      <form onSubmit={onSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-3">
        <div className="lg:col-span-2">
          <label htmlFor="mode" className="block text-sm font-medium text-slate-700">Search by</label>
          <select id="mode" value={mode} onChange={e=>setMode(e.target.value)} className="mt-1 w-full rounded-md border-slate-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500">
            <option value="title">Title</option>
            <option value="author">Author</option>
            <option value="subject">Subject</option>
            <option value="isbn">ISBN</option>
            <option value="q">All fields</option>
          </select>
        </div>
        <div className="lg:col-span-5">
          <label htmlFor="query" className="block text-sm font-medium text-slate-700">Query</label>
          <input id="query" value={query} onChange={e=>setQuery(e.target.value)} required placeholder="e.g., Harry Potter" className="mt-1 w-full rounded-md border-slate-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500" />
        </div>
        <div className="lg:col-span-2">
          <label htmlFor="language" className="block text-sm font-medium text-slate-700">Language</label>
          <select id="language" value={language} onChange={e=>setLanguage(e.target.value)} className="mt-1 w-full rounded-md border-slate-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500">
            <option value="">Any</option>
            <option value="eng">English</option>
            <option value="spa">Spanish</option>
            <option value="fra">French</option>
            <option value="deu">German</option>
            <option value="hin">Hindi</option>
            <option value="tam">Tamil</option>
            <option value="tel">Telugu</option>
            <option value="zho">Chinese</option>
            <option value="jpn">Japanese</option>
          </select>
        </div>
        <div className="lg:col-span-3 grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="yearFrom" className="block text-sm font-medium text-slate-700">Year from</label>
            <input id="yearFrom" type="number" min="0" value={yearFrom} onChange={e=>setYearFrom(e.target.value)} placeholder="1900" className="mt-1 w-full rounded-md border-slate-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500" />
          </div>
          <div>
            <label htmlFor="yearTo" className="block text-sm font-medium text-slate-700">Year to</label>
            <input id="yearTo" type="number" min="0" value={yearTo} onChange={e=>setYearTo(e.target.value)} placeholder="2025" className="mt-1 w-full rounded-md border-slate-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500" />
          </div>
        </div>
        <div className="lg:col-span-12 grid grid-cols-1 md:grid-cols-4 gap-3">
          <div>
            <label className="block text-sm font-medium text-slate-700">Age group</label>
            <select value={age} onChange={e=>setAge(e.target.value)} className="mt-1 w-full rounded-md border-slate-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500">
              {AGE_OPTIONS.map(o=> <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700">Type</label>
            <select value={type} onChange={e=>setType(e.target.value)} className="mt-1 w-full rounded-md border-slate-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500">
              <option value="">Any</option>
              <option value="fiction">Fiction</option>
              <option value="nonfiction">Nonfiction</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700">Length</label>
            <select value={length} onChange={e=>setLength(e.target.value)} className="mt-1 w-full rounded-md border-slate-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500">
              <option value="">Any</option>
              <option value="short">Short (&lt; 120 pages)</option>
              <option value="medium">Medium (120–300)</option>
              <option value="long">Long (&gt; 300)</option>
            </select>
          </div>
          <div className="flex items-end gap-3">
            <label className="inline-flex items-center gap-2 text-sm text-slate-700">
              <input type="checkbox" checked={ebooksOnly} onChange={e=>setEbooksOnly(e.target.checked)} className="rounded border-slate-300" /> Ebooks only
            </label>
          </div>
          <div className="md:col-span-4">
            <div className="block text-sm font-medium text-slate-700">Genres</div>
            <div className="mt-2 flex flex-wrap gap-2">
              {GENRES.map(g => {
                const active = genres.includes(g);
                return (
                  <button type="button" key={g} onClick={()=> setGenres(prev=> active ? prev.filter(x=>x!==g) : [...prev, g])} className={`px-3 py-1.5 rounded-full text-sm border ${active ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'}`}>
                    {g}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
        <div className="lg:col-span-2">
          <label htmlFor="sort" className="block text-sm font-medium text-slate-700">Sort by</label>
          <select id="sort" value={sort} onChange={e=>setSort(e.target.value)} className="mt-1 w-full rounded-md border-slate-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500">
            <option value="relevance">Relevance</option>
            <option value="title">Title (A→Z)</option>
            <option value="year">Year (newest)</option>
          </select>
        </div>
        <div className="lg:col-span-1 flex items-end gap-2">
          <button type="submit" className="w-full inline-flex items-center justify-center rounded-md bg-emerald-600 px-4 py-2 text-white font-medium shadow hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-500">Search</button>
        </div>
      </form>
      <div className="mt-3 flex gap-2 text-sm text-slate-600">
        <button onClick={onLucky} className="inline-flex items-center rounded-md border border-slate-300 px-3 py-1.5 shadow-sm hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-emerald-500">I'm Feeling Lucky</button>
        <button onClick={onClear} className="inline-flex items-center rounded-md border border-slate-300 px-3 py-1.5 shadow-sm hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-emerald-500">Clear</button>
      </div>
      </div>
    </section>
  );
}

function Landing({ user }){
  const [query, setQuery] = React.useState('');
  const [picks, setPicks] = React.useState({ fantasy: [], mystery: [], science: [] });
  React.useEffect(()=>{
    (async()=>{
      const get = async (subject) => {
        const url = new URL(SEARCH_ENDPOINT);
        url.searchParams.set('subject', subject);
        url.searchParams.set('fields', ['key','title','author_name','cover_i','first_publish_year'].join(','));
        url.searchParams.set('limit','12');
        const r = await fetch(url.toString());
        const d = r.ok ? await r.json() : { docs: [] };
        return d.docs || [];
      };
      const [a,b,c] = await Promise.all([get('fantasy'), get('mystery'), get('science')]);
      setPicks({ fantasy:a.slice(0,6), mystery:b.slice(0,6), science:c.slice(0,6) });
    })();
  }, []);

  return (
    <section className="py-8">
      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-6 sm:p-10">
        <div className="grid gap-8 md:grid-cols-2 items-center">
          <div>
            <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight text-slate-900">Find your next favorite book…</h2>
            <p className="mt-3 text-slate-600">Explore millions of titles with curated filters and cozy design. Powered by Open Library.</p>
            <div className="mt-5 flex gap-2">
              <input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search by title, author, or subject" className="flex-1 rounded-md border-slate-300 shadow-sm focus:border-emerald-500 focus:ring-emerald-500" />
              <a href={`#/search?mode=q&q=${encodeURIComponent(query||'')}`} className="inline-flex items-center rounded-md bg-emerald-600 px-4 py-2 text-white font-medium shadow hover:bg-emerald-700">Search</a>
            </div>
            <div className="mt-6 flex flex-wrap gap-3">
              <a href={user ? '#/search' : '#/login'} className="inline-flex items-center rounded-md bg-emerald-600 px-4 py-2 text-white font-medium shadow hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-500">Get started</a>
              <a href={user ? '#/favorites' : '#/login'} className="inline-flex items-center rounded-md border border-slate-300 bg-white px-4 py-2 text-slate-700 shadow-sm hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-emerald-500">{user ? 'View favorites' : 'Log in to save'}</a>
            </div>
            <div className="mt-5 text-sm text-slate-600">Genres:</div>
            <div className="mt-2 flex flex-wrap gap-2">
              {['Fantasy','Mystery','Romance','Science fiction','History','Adventure'].map(g => (
                <a key={g} href={`#/search?mode=subject&q=${encodeURIComponent(g)}`} className="px-3 py-1.5 rounded-full text-sm border bg-white text-slate-700 border-slate-300 hover:bg-slate-50">{g}</a>
              ))}
            </div>
          </div>
          <div className="grid gap-3">
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="text-sm font-medium text-slate-700 mb-2">Top Picks</div>
              <div className="flex gap-2 overflow-x-auto pb-1">
                {picks.fantasy.concat(picks.mystery).slice(0,12).map(b => (
                  <a key={b.key} href={`#/search?mode=title&q=${encodeURIComponent(b.title||'')}`} className="min-w-[96px]">
                    <img className="h-36 w-24 object-cover rounded-md border" src={coverUrl(b.cover_i)} alt={b.title||'Cover'} />
                  </a>
                ))}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="text-sm font-medium text-slate-700 mb-2">Featured carousel</div>
              <div className="flex gap-2 overflow-x-auto pb-1">
                {picks.science.slice(0,10).map(b => (
                  <a key={b.key} href={`#/search?mode=title&q=${encodeURIComponent(b.title||'')}`} className="min-w-[160px]">
                    <img className="h-28 w-full object-cover rounded-md border" src={coverUrl(b.cover_i)} alt={b.title||'Cover'} />
                    <div className="mt-1 text-xs line-clamp-1">{b.title}</div>
                  </a>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function Login({ onSubmit }){
  const [name, setName] = React.useState('');
  const [email, setEmail] = React.useState('');
  const [error, setError] = React.useState('');
  const handle = (e) => {
    e.preventDefault();
    if(!name.trim()) { setError('Please enter your name.'); return; }
    setError('');
    onSubmit(name.trim(), email.trim());
  };
  return (
    <section className="py-8">
      <div className="max-w-md mx-auto rounded-2xl bg-white border border-slate-200 shadow-sm p-6 sm:p-8">
        <h2 className="text-xl font-semibold">Welcome back</h2>
        <p className="text-slate-600 text-sm mt-1">Sign in to save favorites and sync your recent searches on this device.</p>
        <form onSubmit={handle} className="mt-5 space-y-3">
          <div>
            <label className="block text-sm font-medium text-slate-700" htmlFor="name">Name</label>
            <input id="name" value={name} onChange={e=>setName(e.target.value)} placeholder="Alex" className="mt-1 w-full rounded-md border-slate-300 shadow-sm focus:border-emerald-500 focus:ring-emerald-500" />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700" htmlFor="email">Email (optional)</label>
            <input id="email" type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="alex@example.com" className="mt-1 w-full rounded-md border-slate-300 shadow-sm focus:border-emerald-500 focus:ring-emerald-500" />
          </div>
          {error && <div className="text-sm text-rose-600">{error}</div>}
          <button type="submit" className="w-full inline-flex items-center justify-center rounded-md bg-emerald-600 px-4 py-2 text-white font-medium shadow hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-500">Log in</button>
          <div className="text-xs text-slate-500">No account is created. This demo stores your session locally in your browser.</div>
        </form>
      </div>
    </section>
  );
}

function RecentSearches({ items, onPick, onRemove }){
  return (
    <section className="mb-6">
      <h2 className="text-base font-semibold text-slate-800 mb-2">Recent searches</h2>
      <div className="flex flex-wrap gap-2">
        {items.map((it) => (
          <button key={`${it.mode}-${it.query}`} onClick={() => onPick(it)} className="inline-flex items-center gap-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 px-3 py-1 text-sm">
            {it.mode}: {it.query}
            <span onClick={(e)=>{e.stopPropagation(); onRemove(it);}} className="ml-1 text-slate-500 hover:text-slate-800">×</span>
          </button>
        ))}
      </div>
    </section>
  );
}

function BookCard({ doc, isFav, onToggleFav, onDetails }){
  return (
    <div className="group rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden flex flex-col card-hover">
      <div className="relative aspect-[2/3] bg-slate-100 overflow-hidden">
        <img src={coverUrl(doc.cover_i)} alt={(doc.title||'Untitled')+ ' cover'} className="w-full h-full object-cover" />
        <button onClick={(e)=>{ e.stopPropagation(); onToggleFav(doc); }} className={`absolute top-2 right-2 rounded-full bg-white/90 shadow px-2 py-1 text-xs ${isFav ? 'text-amber-500' : 'text-slate-700'} hover:bg-white`}>{isFav ? '★' : '☆'}</button>
      </div>
      <div className="p-3 flex flex-col gap-1 flex-1">
        <h3 className="font-medium leading-tight line-clamp-2">{doc.title || 'Untitled'}</h3>
        <p className="text-sm text-slate-600 line-clamp-1">{(doc.author_name||[]).join(', ') || 'Unknown author'}</p>
        <div className="mt-auto flex items-center justify-between text-xs text-slate-500">
          <span>{doc.first_publish_year ? String(doc.first_publish_year) : ''}</span>
          <button onClick={()=>onDetails(doc)} className="text-indigo-600 hover:underline">Details</button>
        </div>
      </div>
    </div>
  );
}

function SkeletonGrid(){
  return (
    <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
      {Array.from({length:10}).map((_,i)=> (
        <div key={i} className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          <div className="aspect-[2/3] skeleton" />
          <div className="p-3 space-y-2">
            <div className="h-4 w-3/4 skeleton rounded" />
            <div className="h-3 w-1/2 skeleton rounded" />
          </div>
        </div>
      ))}
    </div>
  );
}

function isFiction(subjects){ return (subjects||[]).some(s => /fiction/i.test(s)) && !(subjects||[]).some(s=>/nonfiction/i.test(s)); }
function isNonfiction(subjects){ return (subjects||[]).some(s => /nonfiction|biography|history|science|poetry/i.test(s)); }
function ageBucket(subjects){
  const s = (subjects||[]).join(' ').toLowerCase();
  if(/(picture books|juvenile|children's picture books|early readers|beginner)/.test(s)) return 'early';
  if(/(juvenile fiction|children|child)/.test(s)) return 'kids_6_8';
  if(/(juvenile literature|middle grade)/.test(s)) return 'kids_9_12';
  if(/(young adult|ya)/.test(s)) return 'teens';
  return 'adults';
}
function lengthBucket(pages){ if(!pages) return ''; if(pages<120) return 'short'; if(pages<=300) return 'medium'; return 'long'; }

function Results({ docs, total, page, onPrev, onNext, favorites, onToggleFav, onDetails, filters, loading, hasQuery }){
  const filtered = React.useMemo(()=>{
    let list = docs.slice();
    const yf = parseInt(filters.yearFrom,10);
    const yt = parseInt(filters.yearTo,10);
    const lang = filters.language;
    if(lang) list = list.filter(d => (d.language||[]).includes(lang));
    if(!Number.isNaN(yf)) list = list.filter(d => (d.first_publish_year||0) >= yf);
    if(!Number.isNaN(yt)) list = list.filter(d => (d.first_publish_year||0) <= yt);
    if(filters.type === 'fiction') list = list.filter(d => isFiction(d.subject));
    if(filters.type === 'nonfiction') list = list.filter(d => isNonfiction(d.subject));
    if(filters.ebooksOnly) list = list.filter(d => d.has_fulltext || (d.ebook_access && d.ebook_access !== 'no_ebook'));
    if(filters.age){ list = list.filter(d => ageBucket(d.subject) === filters.age); }
    if(filters.length){ list = list.filter(d => lengthBucket(d.number_of_pages_median) === filters.length); }
    if((filters.genres||[]).length){
      list = list.filter(d => {
        const subs = (d.subject||[]);
        return filters.genres.every(g => subs.some(s => s.toLowerCase().includes(g.toLowerCase())));
      });
    }
    if(filters.sort === 'title') list.sort((a,b)=> (a.title||'').localeCompare(b.title||''));
    else if(filters.sort === 'year') list.sort((a,b)=> (b.first_publish_year||0) - (a.first_publish_year||0));
    return list;
  }, [docs, filters]);

  return (
    <section id="results">
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-base font-semibold">Results</h2>
        <div className="text-sm text-slate-600">{filtered.length} shown of {total} found</div>
      </div>
      {loading ? (
        <SkeletonGrid />
      ) : filtered.length > 0 ? (
        <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {filtered.map(d => (
            <BookCard key={d.key} doc={d} isFav={favorites.some(f=>f.key===d.key)} onToggleFav={onToggleFav} onDetails={onDetails} />
          ))}
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white text-slate-600 p-8 text-center">
          {hasQuery ? 'No results match your filters. Try clearing filters or changing the query.' : 'Start by searching for a book above.'}
        </div>
      )}
      <div className="mt-6 flex items-center justify-center gap-2">
        <button onClick={onPrev} disabled={page<=1} className="inline-flex items-center rounded-md border border-slate-300 px-3 py-1.5 shadow-sm hover:bg-slate-50 disabled:opacity-40">Prev</button>
        <span className="text-sm text-slate-700">Page {page}</span>
        <button onClick={onNext} className="inline-flex items-center rounded-md border border-slate-300 px-3 py-1.5 shadow-sm hover:bg-slate-50">Next</button>
      </div>
    </section>
  );
}

function Favorites({ favorites, onToggleFav, onDetails, onClear }){
  return (
    <section className="mt-10" id="favorites">
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-base font-semibold">Favorites</h2>
        <button onClick={onClear} className="text-sm text-rose-600 hover:underline">Clear all</button>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        {favorites.map(d => (
          <BookCard key={d.key} doc={d} isFav={true} onToggleFav={()=>onToggleFav(d)} onDetails={onDetails} />
        ))}
      </div>
    </section>
  );
}

function Modal({ open, title, children, onClose }){
  if(!open) return null;
  return (
    <div className="fixed inset-0 z-50">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative mx-auto mt-10 max-w-2xl bg-white rounded-lg shadow-lg overflow-hidden">
        <div className="flex justify-between items-center border-b px-5 py-3">
          <h3 className="text-lg font-semibold">{title || 'Details'}</h3>
          <button className="text-slate-500 hover:text-slate-800 p-1" aria-label="Close" onClick={onClose}>&times;</button>
        </div>
        <div className="p-5 space-y-3">{children}</div>
      </div>
    </div>
  );
}

function App(){
  const { params, run, loading, error, numFound, docs } = useSearch();
  const [favorites, setFavorites] = useLocalStorage('bf:favorites', []);
  const [recent, setRecent] = useLocalStorage('bf:recent', []);
  const [user, setUser] = useLocalStorage('bf:user', null);
  const [theme, setTheme] = useTheme();
  const [filters, setFilters] = React.useState({ language: '', yearFrom: '', yearTo: '', sort: 'relevance' });
  const [modal, setModal] = React.useState({ open: false, title: '', content: null });
  const [{ path }, setRoute] = React.useState(parseHash());

  const minify = (d) => ({ key: d.key, title: d.title, author_name: d.author_name, first_publish_year: d.first_publish_year, cover_i: d.cover_i, edition_count: d.edition_count });

  const toggleFav = (doc) => {
    setFavorites(prev => {
      const exists = prev.some(f => f.key === doc.key);
      if(exists) return prev.filter(f => f.key !== doc.key);
      return [minify(doc), ...prev];
    });
  };

  const addRecent = (item) => {
    setRecent(prev => {
      const filtered = prev.filter(r => !(r.mode===item.mode && r.query===item.query));
      return [item, ...filtered].slice(0,8);
    });
  };

  const pickRecent = (it) => { handleSearch({ mode: it.mode, query: it.query, page: 1 }, {}); };
  const removeRecent = (it) => { setRecent(prev => prev.filter(r => !(r.mode===it.mode && r.query===it.query))); };

  const fetchDetails = async (doc) => {
    setModal({ open: true, title: doc.title || 'Details', content: (<div className="text-slate-600">Loading…</div>) });
    try{
      const res = await fetch(`${API_BASE}${doc.key}.json`);
      const data = res.ok ? await res.json() : {};
      const desc = typeof data.description === 'string' ? data.description : (data.description?.value || '');
      const content = (
        <>
          <div className="flex gap-4">
            <img src={coverUrl(doc.cover_i)} alt={(doc.title||'Cover')} className="w-28 h-40 object-cover rounded border" />
            <div className="space-y-1">
              <div className="text-sm text-slate-600">Authors</div>
              <div>{(doc.author_name||[]).join(', ') || 'Unknown'}</div>
              <div className="text-sm text-slate-600">First published</div>
              <div>{doc.first_publish_year || '—'}</div>
              <div className="text-sm text-slate-600">Edition count</div>
              <div>{doc.edition_count ?? '—'}</div>
            </div>
          </div>
          <div className="mt-3">
            <div className="text-sm text-slate-600 mb-1">Description</div>
            <p className="whitespace-pre-wrap">{desc || 'No description available.'}</p>
          </div>
          <div className="mt-3 text-sm text-slate-600">Key: {doc.key}</div>
        </>
      );
      setModal({ open: true, title: doc.title || 'Details', content });
    }catch{
      setModal({ open: true, title: 'Details', content: (<div className="text-rose-600">Failed to load details.</div>) });
    }
  };

  const handleSearch = async (queryParams, uiFilters) => {
    setFilters(f => ({ ...f, ...uiFilters }));
    addRecent({ mode: queryParams.mode, query: queryParams.query });
    await run(queryParams);
    // Sync URL to router
    const u = new URLSearchParams();
    if(queryParams.mode) u.set('mode', queryParams.mode);
    if(queryParams.query) u.set('q', queryParams.query);
    if(queryParams.language) u.set('language', queryParams.language);
    if(queryParams.page) u.set('page', String(queryParams.page));
    location.hash = toHash('/search', u);
    if(uiFilters?.lucky){
      const first = docs[0];
      if(first) fetchDetails(first);
    }
    return true;
  };

  // Initial load + hash change handling
  React.useEffect(()=>{
    const applyFromHash = () => {
      const { path, params: hp } = parseHash();
      // Guarded routes
      if((path === '/search' || path === '/favorites') && !user){
        location.hash = '#/login';
        return;
      }
      setRoute({ path, params: hp });
      if(path === '/search'){
        const q = hp.get('q');
        const mode = hp.get('mode') || 'title';
        const language = hp.get('language') || '';
        const page = parseInt(hp.get('page')||'1',10) || 1;
        if(q){ run({ mode, query: q, language, page }); }
      }
    };
    applyFromHash();
    const onHash = () => applyFromHash();
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, [user]);

  return (
    <>
      <header className="sticky top-0 z-30 backdrop-blur supports-[backdrop-filter]:bg-white/70 bg-white/90 border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-600 text-white shadow-sm">
              <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className="h-6 w-6">
                <path d="M5 5.5A2.5 2.5 0 0 1 7.5 3H19a1 1 0 0 1 1 1v15.5a.5.5 0 0 1-.79.407L16 17l-3.21 2.907A.5.5 0 0 1 12 19.5V4H7.5A1.5 1.5 0 0 0 6 5.5V20a1 1 0 0 1-2 0V5.5Z" fill="currentColor"/>
              </svg>
            </span>
            <h1 className="text-xl sm:text-2xl font-semibold tracking-tight">LitVerse</h1>
          </div>
          <div className="hidden sm:flex items-center gap-4">
            <nav className="flex items-center gap-3 text-sm text-slate-600">
              <a href="#/" className="hover:text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500 rounded px-1">Home</a>
              <a href="#/search" className="hover:text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500 rounded px-1">Search</a>
              <a href="#/favorites" className="hover:text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500 rounded px-1">Favorites</a>
            </nav>
            <button onClick={()=> setTheme(theme==='dark'?'light':'dark')} className="inline-flex items-center rounded-md border border-slate-300 bg-white px-3 py-1.5 text-slate-700 shadow-sm hover:bg-slate-50" title="Toggle theme">{theme==='dark'?'☀️':'🌙'}</button>
            {!user ? (
              <a href="#/login" className="inline-flex items-center rounded-md bg-emerald-600 px-3 py-1.5 text-white text-sm font-medium shadow hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-500">Log in</a>
            ) : (
              <div className="flex items-center gap-2">
                <div className="h-8 w-8 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center text-sm font-semibold">{user.name?.[0]?.toUpperCase()||'U'}</div>
                <button onClick={()=>{ setUser(null); location.hash = '#/'; }} className="text-sm text-slate-600 hover:underline">Log out</button>
              </div>
            )}
          </div>
        </div>
      </header>
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {path === '/' && (
          <Landing user={user} />
        )}
        {path === '/login' && (
          <Login onSubmit={(name)=>{ setUser({ name }); location.hash = '#/search'; }} />
        )}
        {path === '/search' && (
          <>
            <SearchBar params={params} onSearch={handleSearch} />
            <RecentSearches items={recent} onPick={pickRecent} onRemove={removeRecent} />
            {error && <div className="text-rose-600 mb-2">{error}</div>}
            {loading && <div className="text-slate-600 mb-2">Loading…</div>}
            <Results docs={docs} total={numFound} page={params.page} onPrev={()=> handleSearch({ ...params, page: Math.max(1, (params.page||1)-1) }, {})} onNext={()=> handleSearch({ ...params, page: (params.page||1)+1 }, {})} favorites={favorites} onToggleFav={toggleFav} onDetails={fetchDetails} filters={{ ...filters, language: params.language || filters.language }} loading={loading} hasQuery={Boolean(params.query)} />
          </>
        )}
        {path === '/favorites' && (
          <Favorites favorites={favorites} onToggleFav={toggleFav} onDetails={fetchDetails} onClear={()=>setFavorites([])} />
        )}
      </main>
      <Modal open={modal.open} title={modal.title} onClose={()=>setModal(m=>({ ...m, open:false }))}>{modal.content}</Modal>
      <Chatbot onAsk={(subject)=>{ location.hash = toHash('/search', new URLSearchParams({ mode:'subject', q: subject })); }} />
      <Footer />
    </>
  );
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<App />);

// ------- Extras: Footer and Chatbot -------
function Footer(){
  return (
    <footer className="mt-10 py-8 text-center text-sm text-slate-500">
      <div className="max-w-7xl mx-auto px-4">© {new Date().getFullYear()} LitVerse. Data by Open Library.</div>
    </footer>
  );
}

function Chatbot({ onAsk }){
  const [open, setOpen] = React.useState(false);
  const [text, setText] = React.useState('');
  const suggest = (t) => { if(!t.trim()) return; const kw = t.trim(); onAsk(kw); setOpen(false); };
  return (
    <div>
      {open && (
        <div className="fixed bottom-20 right-4 z-50 w-80 rounded-xl border border-slate-200 bg-white shadow-lg p-3">
          <div className="font-medium">LitBot</div>
          <div className="text-xs text-slate-600 mb-2">Ask for a genre or theme. Example: "Suggest a mystery novel"</div>
          <div className="flex gap-2">
            <input value={text} onChange={e=>setText(e.target.value)} placeholder="Ask LitBot…" className="flex-1 rounded-md border-slate-300 shadow-sm focus:border-emerald-500 focus:ring-emerald-500" />
            <button onClick={()=>suggest(text.replace(/suggest|recommend|novel|book/gi,'').trim()||text)} className="rounded-md bg-emerald-600 px-3 py-1.5 text-white shadow">Go</button>
          </div>
          <div className="mt-2 flex flex-wrap gap-2 text-xs">
            {['Mystery','Fantasy','Romance','Science fiction','Horror','History'].map(s => (
              <button key={s} onClick={()=>suggest(s)} className="px-2 py-1 rounded-full border border-slate-300 hover:bg-slate-50">{s}</button>
            ))}
          </div>
        </div>
      )}
      <button onClick={()=>setOpen(o=>!o)} className="fixed bottom-4 right-4 z-50 inline-flex items-center gap-2 rounded-full bg-emerald-600 text-white px-4 py-3 shadow-lg">
        <span>LitBot</span>
      </button>
    </div>
  );
}
