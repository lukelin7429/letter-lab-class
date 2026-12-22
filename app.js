(function(){
  const L = window.LETTERS, FAM = window.FAMILIES, SOUNDS = window.SOUNDS || {};
  const VOWELS = 'aeiou';
  const KEY = 'mari-letterlab-v1';
  const view = document.getElementById('view'), back = document.getElementById('back');
  const titleEl = document.getElementById('title'), starsEl = document.getElementById('stars'), whoEl = document.getElementById('who');

  // ---------- state ----------
  // DB holds every student who has used this device. S is the student playing now.
  const blank = () => ({stars:0,traced:{},fams:{},heard:{},games:[],tries:{}});
  function loadDB(){ try{ return Object.assign({students:{},cur:null,pin:null,lastClass:''}, JSON.parse(localStorage.getItem(KEY))||{}); }catch(e){ return {students:{},cur:null,pin:null,lastClass:''}; } }
  let DB = loadDB();
  let S = DB.cur && DB.students[DB.cur] || null;
  if(S) S = Object.assign(blank(), S), DB.students[DB.cur] = S;
  let teacherOK = false;
  function save(){
    localStorage.setItem(KEY, JSON.stringify(DB));
    starsEl.textContent = S ? S.stars : ''; starsEl.hidden = !S;
    whoEl.hidden = !S; whoEl.textContent = S ? S.name : '';
  }
  function star(n=1){ if(!S) return; S.stars += n; save(); }
  function logGame(g){ if(!S) return; g.at = Date.now(); S.games.push(g); S.last = g.at; if(S.games.length > 400) S.games = S.games.slice(-400); save(); }
  save();

  // ---------- audio ----------
  const player = new Audio(); let queue = [], qDone = null;
  function play(list, onDone){
    queue = (Array.isArray(list)?list:[list]).slice(); qDone = onDone || null; next();
  }
  function next(){
    if(!queue.length){ const f = qDone; qDone = null; if(f) f(); return; }
    const item = queue.shift();
    if(typeof item === 'function'){ item(); return next(); }
    if(typeof item === 'number'){ return setTimeout(next, item); }
    player.src = item; player.onended = () => setTimeout(next, 120); player.onerror = next;
    player.play().catch(next);
  }
  const nameA = l => `audio/name_${l}.mp3`;
  const wordA = w => `audio/word_${w}.mp3`;
  const soundA = l => SOUNDS[l] ? `audio/sound_${l}.mp3` : null;
  const hasSounds = () => Object.keys(SOUNDS).length >= 26;

  // ---------- helpers ----------
  const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const shuffle = a => { a = a.slice(); for(let i=a.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } return a; };
  const pick = (a,n) => shuffle(a).slice(0,n);
  const letters = L.map(x => x[0]);
  const vcls = l => VOWELS.includes(l) ? 'vowel' : '';
  function screen(title, html, showBack=true){
    titleEl.textContent = title; back.hidden = !showBack; view.innerHTML = html; window.scrollTo(0,0);
  }
  const $ = s => view.querySelector(s), $$ = s => [...view.querySelectorAll(s)];
  function kw(word, l){ // keyword with its target letter highlighted
    const i = l === 'x' ? word.indexOf('x') : 0;
    return esc(word.slice(0,i)) + '<b>' + esc(word[i]) + '</b>' + esc(word.slice(i+1));
  }

  // ---------- home ----------
  // ---------- sign in ----------
  const normClass = c => String(c).trim().replace(/\s+/g,'').replace(/[年班]/g,'-').replace(/-+$/,'').replace(/^-+/,'');
  const sid = (c, seat) => normClass(c) + '|' + (+seat);
  const sortedStudents = () => Object.entries(DB.students).sort((a,b) =>
    a[1].cls.localeCompare(b[1].cls, undefined, {numeric:true}) || a[1].seat - b[1].seat);
  const label = s => `${esc(s.cls)} &middot; No. ${s.seat} &middot; ${esc(s.name)}`;
  function signIn(){
    const list = sortedStudents();
    screen('Letter Lab', `
      <h1>Hello! Who are you?</h1>
      <div class="muted small">你是誰？第一次玩請填下面的表格。</div>
      <form class="card form" id="f" autocomplete="off">
        <label>English name <small>英文名字</small><input id="nm" maxlength="20" placeholder="Amy" required></label>
        <div class="two">
          <label>Class <small>班級</small><input id="cl" maxlength="8" placeholder="3-1" value="${esc(DB.lastClass||'')}" required></label>
          <label>Seat number <small>座號</small><input id="st" type="number" inputmode="numeric" min="1" max="60" placeholder="12" required></label>
        </div>
        <div class="feedback try" id="err"></div>
        <div class="row" style="margin-top:4px"><button class="big green" type="submit">Start</button></div>
      </form>
      ${list.length ? `<h2>Played here before? Tap your name.</h2>
        <div class="who-list">${list.map(([id,s]) => `<button data-id="${esc(id)}">${label(s)}</button>`).join('')}</div>` : ''}
      <p class="note">Results are saved on this tablet. Your teacher can see them.<br><a href="#/teacher" style="color:inherit">Teacher</a></p>`, false);
    $$('.who-list button').forEach(b => b.onclick = () => useStudent(b.dataset.id));
    $('#f').onsubmit = e => {
      e.preventDefault();
      const name = $('#nm').value.trim().replace(/\s+/g,' '), cls = normClass($('#cl').value), seat = parseInt($('#st').value, 10);
      const err = $('#err');
      if(!/^[A-Za-z][A-Za-z .'-]*$/.test(name)){ err.textContent = 'Please type your English name.'; return; }
      if(!cls){ err.textContent = 'Please type your class.'; return; }
      if(!(seat >= 1 && seat <= 60)){ err.textContent = 'Please type your seat number.'; return; }
      const id = sid(cls, seat), old = DB.students[id];
      if(old && old.name.toLowerCase() !== name.toLowerCase()){
        err.innerHTML = `Class ${esc(cls)} No. ${seat} is <b>${esc(old.name)}</b>. Check your seat number, or ask your teacher.`; return;
      }
      if(!old) DB.students[id] = Object.assign(blank(), {name: name[0].toUpperCase() + name.slice(1), cls, seat, since: Date.now()});
      DB.lastClass = cls; useStudent(id);
    };
  }
  function useStudent(id){
    DB.cur = id; S = DB.students[id] = Object.assign(blank(), DB.students[id]); save();
    location.hash = '#/'; route();
  }
  whoEl.onclick = () => {
    if(confirm(`Stop playing as ${S.name}?\nThe next student can sign in.`)){ DB.cur = null; S = null; save(); location.hash = '#/'; route(); }
  };

  function home(){
    screen('Letter Lab', `
      <h1>Hi, ${esc(S.name)}! Let's learn letters!</h1>
      <div class="muted small">Tap a game to start. Turn the sound on.</div>
      <div class="tiles">
        <a class="tile t1" href="#/letters"><span class="glyph">Aa</span><b>Letters</b><small>Names and sounds</small></a>
        <a class="tile t2" href="#/trace/a"><span class="glyph">&#9998;</span><b>Trace</b><small>Write the letters</small></a>
        <a class="tile t3" href="#/match"><span class="glyph">Bb</span><b>Big &amp; Small</b><small>Match the letters</small></a>
        <a class="tile t5" href="#/listen"><span class="glyph">?</span><b>Listen &amp; Find</b><small>Hear it, tap it</small></a>
        <a class="tile t4" href="#/cvc" style="grid-column:1/-1;min-height:110px"><span class="glyph">cat</span><b>Read Words</b><small>Blend sounds into CVC words: c-a-t, cat</small></a>
        <a class="tile t6" href="#/me" style="grid-column:1/-1;min-height:96px"><span class="glyph">&#9733;</span><b>My Results</b><small>Scores and what to practice next</small></a>
      </div>
      ${tipsHTML(suggest(S).slice(0,1), 'Next step')}
      <p class="note">Not ${esc(S.name)}? Tap the name at the top to switch.</p>`, false);
  }

  // ---------- letters ----------
  function letterGrid(){
    screen('Letters', `<div class="grid">${letters.map(l =>
      `<button class="letter ${vcls(l)} ${S.traced[l+'U']&&S.traced[l+'L']?'done':''}" data-l="${l}">${l.toUpperCase()}${l}</button>`).join('')}</div>
      <p class="note">Orange letters are vowels. A green box means both Big and Small have been traced.</p>`);
    $$('.letter').forEach(b => b.onclick = () => { location.hash = '#/letter/' + b.dataset.l; });
  }
  function letterPage(l){
    const i = letters.indexOf(l); if(i < 0) return letterGrid();
    const words = L[i][1], snd = soundA(l);
    screen('Letter ' + l.toUpperCase(), `
      <div class="hero">
        <div class="big-letter ${vcls(l)}">${l.toUpperCase()}${l}</div>
        <div class="row">
          <button class="big blue" id="bName">Say the name</button>
          <button class="big sun" id="bSound">${snd ? 'Say the sound' : 'Hear the words'}</button>
        </div>
        <div class="chips">${words.map(w => `<button class="chip" data-w="${w}">${kw(w,l)}</button>`).join('')}</div>
        <div class="row"><a class="big soft" style="text-decoration:none" href="#/trace/${l}">Trace ${l.toUpperCase()}${l}</a></div>
      </div>
      <div class="pager">
        ${i>0?`<a class="big soft" style="text-decoration:none;min-width:0" href="#/letter/${letters[i-1]}">&#8249; ${letters[i-1].toUpperCase()}${letters[i-1]}</a>`:'<span></span>'}
        ${i<25?`<a class="big soft" style="text-decoration:none;min-width:0" href="#/letter/${letters[i+1]}">${letters[i+1].toUpperCase()}${letters[i+1]} &#8250;</a>`:'<span></span>'}
      </div>
      ${l==='x'?'<p class="note">X usually comes at the end of a word: box, fox, six.</p>':''}`);
    $('#bName').onclick = () => play(nameA(l));
    $('#bSound').onclick = () => play(snd ? [snd, 250, snd, 400, wordA(words[0])] : words.flatMap(w => [wordA(w), 300]));
    $$('.chip').forEach(c => c.onclick = () => play(snd ? [wordA(c.dataset.w), 250, snd] : wordA(c.dataset.w)));
    if(!S.heard[l]){ S.heard[l] = 1; save(); }
    play(nameA(l));
  }

  // ---------- trace ----------
  const W = 600, H = 420, TOP = 70, MID = 180, BASE = 290, DESC = 360;
  let traceCase = 'U';
  function traceScreen(l){
    if(!letters.includes(l)) l = 'a';
    const i = letters.indexOf(l);
    screen('Trace ' + l.toUpperCase() + l, `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
        <div class="seg"><button data-c="U">Big ${l.toUpperCase()}</button><button data-c="L">Small ${l}</button></div>
        <button class="big soft" id="hear" style="min-width:0;padding:10px 16px">Hear it</button>
      </div>
      <div class="canvas-wrap"><canvas id="cv"></canvas></div>
      <div class="feedback" id="fb"></div>
      <div class="row">
        <button class="big soft" id="clear">Clear</button>
        <button class="big green" id="check">Check</button>
      </div>
      <div class="pager">
        ${i>0?`<a class="big soft" style="text-decoration:none;min-width:0" href="#/trace/${letters[i-1]}">&#8249; ${letters[i-1]}</a>`:'<span></span>'}
        <a class="big soft" style="text-decoration:none;min-width:0" href="#/letter/${l}">Letter page</a>
        ${i<25?`<a class="big soft" style="text-decoration:none;min-width:0" href="#/trace/${letters[i+1]}">${letters[i+1]} &#8250;</a>`:'<span></span>'}
      </div>
      <p class="note">Trace over the gray letter with your finger. Tap Check when you finish.</p>`);
    const cv = $('#cv'), dpr = Math.min(window.devicePixelRatio||1, 2);
    cv.width = W*dpr; cv.height = H*dpr;
    const ctx = cv.getContext('2d'); ctx.scale(dpr,dpr);
    const ink = document.createElement('canvas'); ink.width = W; ink.height = H; const ictx = ink.getContext('2d');
    const mask = document.createElement('canvas'); mask.width = W; mask.height = H; const mctx = mask.getContext('2d');
    let strokes = [], cur = null, glyph = '', fontPx = 200;

    function sizeFont(){
      // Fit cap height between TOP and BASE.
      const m = document.createElement('canvas').getContext('2d');
      m.font = `700 100px Andika, sans-serif`;
      const cap = m.measureText('H').actualBoundingBoxAscent || 70;
      fontPx = Math.round(100 * (BASE - TOP) / cap);
    }
    function drawGlyph(c, color, outline){
      c.font = `700 ${fontPx}px Andika, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
      if(outline){ c.lineWidth = outline; c.lineJoin = 'round'; c.strokeStyle = color; c.strokeText(glyph, W/2, BASE); }
      c.fillStyle = color; c.fillText(glyph, W/2, BASE);
    }
    function render(){
      ctx.clearRect(0,0,W,H);
      ctx.strokeStyle = '#9db7de'; ctx.lineWidth = 2; ctx.setLineDash([]);
      [TOP, BASE].forEach(y => { ctx.beginPath(); ctx.moveTo(10,y); ctx.lineTo(W-10,y); ctx.stroke(); });
      ctx.strokeStyle = '#f0a090'; ctx.setLineDash([12,10]);
      ctx.beginPath(); ctx.moveTo(10,MID); ctx.lineTo(W-10,MID); ctx.stroke();
      ctx.strokeStyle = '#d8dee8'; ctx.setLineDash([]);
      ctx.beginPath(); ctx.moveTo(10,DESC); ctx.lineTo(W-10,DESC); ctx.stroke();
      drawGlyph(ctx, '#dfe4ec');
      ctx.strokeStyle = '#2b5fa8'; ctx.lineWidth = 22; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      strokes.concat(cur?[cur]:[]).forEach(s => { ctx.beginPath(); s.forEach((p,k) => k?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1])); if(s.length===1) ctx.lineTo(s[0][0]+.1,s[0][1]); ctx.stroke(); });
    }
    function setCase(c){
      traceCase = c; glyph = c === 'U' ? l.toUpperCase() : l; strokes = []; cur = null;
      $$('.seg button').forEach(b => b.classList.toggle('on', b.dataset.c === c));
      $('#fb').textContent = ''; render();
    }
    const pos = e => { const r = cv.getBoundingClientRect(); return [(e.clientX-r.left)*W/r.width, (e.clientY-r.top)*H/r.height]; };
    cv.onpointerdown = e => { cv.setPointerCapture(e.pointerId); cur = [pos(e)]; render(); };
    cv.onpointermove = e => { if(!cur) return; cur.push(pos(e)); render(); };
    cv.onpointerup = cv.onpointercancel = () => { if(cur){ strokes.push(cur); cur = null; } };
    $('#clear').onclick = () => { strokes = []; $('#fb').textContent = ''; render(); };
    $('#hear').onclick = () => play(nameA(l));
    $$('.seg button').forEach(b => b.onclick = () => setCase(b.dataset.c));
    $('#check').onclick = () => {
      const fb = $('#fb');
      if(!strokes.length){ fb.className = 'feedback try'; fb.textContent = 'Trace the gray letter first.'; return; }
      // Ink layer
      ictx.clearRect(0,0,W,H); ictx.strokeStyle = '#000'; ictx.lineWidth = Math.max(48, fontPx*0.2); ictx.lineCap = 'round'; ictx.lineJoin = 'round';
      strokes.forEach(s => { ictx.beginPath(); s.forEach((p,k) => k?ictx.lineTo(p[0],p[1]):ictx.moveTo(p[0],p[1])); if(s.length===1) ictx.lineTo(s[0][0]+.1,s[0][1]); ictx.stroke(); });
      const inkD = ictx.getImageData(0,0,W,H).data;
      // Exact glyph, and a widened glyph for "close enough"
      mctx.clearRect(0,0,W,H); drawGlyph(mctx, '#000');
      const g = mctx.getImageData(0,0,W,H).data;
      mctx.clearRect(0,0,W,H); drawGlyph(mctx, '#000', 70);
      const gw = mctx.getImageData(0,0,W,H).data;
      let gt=0, gc=0, it=0, io=0;
      for(let y=0;y<H;y+=5) for(let x=0;x<W;x+=5){
        const k = (y*W+x)*4+3;
        if(g[k] > 128){ gt++; if(inkD[k] > 128) gc++; }
        if(inkD[k] > 128){ it++; if(gw[k] < 128) io++; }
      }
      const cover = gc/Math.max(gt,1), outside = io/Math.max(it,1);
      const pass = cover >= .7 && outside <= .3, tk = l + traceCase;
      const tr = S.tries[tk] = S.tries[tk] || {ok:0, no:0}; pass ? tr.ok++ : tr.no++; tr.at = Date.now(); S.last = tr.at;
      if(pass){
        fb.className = 'feedback good'; fb.textContent = 'Great job!';
        const key = l + traceCase; if(!S.traced[key]){ S.traced[key] = 1; star(); } else save();
        play(nameA(l));
      } else {
        save();
        fb.className = 'feedback try';
        fb.textContent = outside > .3 ? 'Try to stay on the gray letter.' : 'Almost! Trace all of the gray letter.';
      }
    };
    sizeFont(); setCase(traceCase);
    document.fonts && document.fonts.load('700 100px Andika').then(() => { sizeFont(); render(); });
  }

  // ---------- quiz engine ----------
  function quiz({title, rounds, ask, mount, game, mode}){
    let r = 0, results = [], miss = [];
    function step(){
      if(r >= rounds.length){
        const ok = results.filter(Boolean).length, n = rounds.length;
        const before = S.games.filter(g => g.g === game && g.m === mode);
        const best = before.reduce((m,g) => Math.max(m, g.ok/g.n), -1);
        logGame({g: game, m: mode, ok, n, miss});
        const tips = suggest(S, {g: game, m: mode, miss});
        const msg = ok>=n-1 ? 'Super!' : ok>=n/2 ? 'Good work!' : 'Keep practicing!';
        const vsBest = best < 0 ? 'First time! Great start.' : ok/n > best ? 'New best score!' : `Your best: ${Math.round(best*n)} / ${n}`;
        screen(title, `<div class="prompt done-card"><div class="muted">Your score</div><div class="score">${ok} / ${n}</div>
          <div style="font-family:var(--kid);font-size:24px;margin-top:6px">${msg}</div>
          <div class="muted small" style="margin-top:4px">${vsBest}</div>
          <div class="row"><button class="big blue" id="again">Play again</button><a class="big soft" style="text-decoration:none" href="#/me">My results</a><a class="big soft" style="text-decoration:none" href="#/">Home</a></div></div>
          ${tipsHTML(tips.slice(0,2), 'Tips for you')}`);
        $('#again').onclick = () => mount();
        return;
      }
      const q = rounds[r];
      screen(title, `${ask(q)}
        <div class="opts">${q.opts.map(o => `<button class="opt ${q.word?'word':''}" data-o="${esc(o)}">${esc(o)}</button>`).join('')}</div>
        <div class="progress">${rounds.map((_,k) => `<i class="${k<r?(results[k]?'ok':'no'):k===r?'now':''}"></i>`).join('')}</div>`);
      if(q.say){ const rp = $('#replay'); if(rp) rp.onclick = () => play(q.say); play(q.say); }
      let tries = 0;
      $$('.opt').forEach(b => b.onclick = () => {
        if(b.disabled) return;
        if(b.dataset.o === q.answer){
          b.classList.add('right'); $$('.opt').forEach(x => x.disabled = true);
          if(tries === 0) star();
          results[r] = tries === 0;
          play(q.after || q.say || [], () => {}); setTimeout(() => { r++; step(); }, 1100);
        } else {
          if(tries === 0) miss.push({a: q.answer.toLowerCase(), p: b.dataset.o.toLowerCase()});
          tries++; b.classList.add('wrong'); b.disabled = true;
        }
      });
    }
    step();
  }
  const CONFUSE = {b:'dpq',d:'bpq',p:'qbd',q:'pgd',n:'umh',u:'nvw',m:'nwh',w:'mvu',i:'ljt',l:'itj',j:'ig',g:'qyj',a:'oed',e:'aoc',o:'ace',c:'oe',h:'nbk',f:'tl',t:'fl',v:'wuy',y:'vgj',k:'hx',x:'kz',z:'sx',s:'zc',r:'nv'};
  function choicesFor(l, n=4){
    const near = (CONFUSE[l]||'').split('').filter(Boolean);
    const pool = shuffle(letters.filter(x => x!==l && !near.includes(x)));
    return shuffle([l, ...pick(near, Math.min(near.length, 2)), ...pool].slice(0,n));
  }

  // Big & Small
  let matchMode = 'U';
  function matchGame(){
    const rounds = pick(letters, 10).map(l => {
      const opts = choicesFor(l).map(x => matchMode==='U' ? x : x.toUpperCase());
      return { l, opts, answer: matchMode==='U' ? l : l.toUpperCase(), show: matchMode==='U' ? l.toUpperCase() : l, after: nameA(l) };
    });
    quiz({ title:'Big & Small', rounds, mount: matchGame, game:'match', mode: matchMode, ask: q => `
      <div style="text-align:center;margin-bottom:10px"><div class="seg"><button class="${matchMode==='U'?'on':''}" data-m="U">Big &#8594; small</button><button class="${matchMode==='L'?'on':''}" data-m="L">small &#8594; Big</button></div></div>
      <div class="prompt"><div class="muted">Find the ${matchMode==='U'?'small':'big'} letter</div><div class="show">${q.show}</div></div>` });
    $$('.seg button').forEach(b => b.onclick = () => { matchMode = b.dataset.m; matchGame(); });
  }

  // Listen & Find
  let listenMode = 'name';
  function listenGame(){
    if(listenMode === 'sound' && !hasSounds()) listenMode = 'name';
    const rounds = pick(letters, 10).map(l => ({ l, opts: choicesFor(l), answer: l, say: listenMode==='sound' ? soundA(l) : nameA(l) }));
    quiz({ title:'Listen & Find', rounds, mount: listenGame, game:'listen', mode: listenMode, ask: () => `
      <div style="text-align:center;margin-bottom:10px"><div class="seg"><button class="${listenMode==='name'?'on':''}" data-m="name">Letter name</button><button class="${listenMode==='sound'?'on':''}" data-m="sound" ${hasSounds()?'':'disabled style="opacity:.4"'}>Letter sound</button></div></div>
      <div class="prompt"><div class="muted">Listen, then tap the letter</div><div class="row"><button class="big sun" id="replay">Play again</button></div></div>` });
    $$('.seg button').forEach(b => b.onclick = () => { if(!b.disabled){ listenMode = b.dataset.m; listenGame(); } });
  }

  // ---------- CVC ----------
  function cvcHome(){
    screen('Read Words', `
      <div class="muted small">Pick a word family. Each family has the same ending.</div>
      <div class="fam" style="margin-top:12px">${FAM.map((f,i) => `<button class="${S.fams[i]?'done':''}" data-i="${i}">${f[0]}</button>`).join('')}</div>
      <p class="note">Short a: -at -an -ap &middot; short i: -ig -it -in &middot; short o: -op -ot &middot; short u: -ug -un &middot; short e: -ed -en -et</p>`);
    $$('.fam button').forEach(b => b.onclick = () => { location.hash = '#/cvc/' + b.dataset.i; });
  }
  function cvcFamily(fi){
    const f = FAM[fi]; if(!f) return cvcHome();
    let wi = 0;
    function draw(){
      const w = f[1][wi];
      screen(f[0] + ' words', `
        <div class="prompt">
          <div class="tiles-word">${w.split('').map((c,k) => `<button class="lt ${VOWELS.includes(c)?'v':''}" data-k="${k}">${c}</button>`).join('')}</div>
          <div class="row">
            <button class="big sun" id="blend">${hasSounds()?'Sound it out':'Say it slowly'}</button>
            <button class="big blue" id="say">Read the word</button>
          </div>
          <div class="wordlist">${f[1].map((x,k) => `<button class="${k===wi?'on':''}" data-k="${k}">${x}</button>`).join('')}</div>
        </div>
        <div class="row"><button class="big green" id="quiz">Word game</button><a class="big soft" style="text-decoration:none" href="#/cvc">All families</a></div>
        <p class="note">${hasSounds()?'Tap each letter to hear its sound, then blend them together.':'Tap each letter to see it light up. Letter sounds will be added soon.'}</p>`);
      const tiles = $$('.lt');
      const lit = k => () => tiles.forEach((t,j) => t.classList.toggle('lit', j===k));
      tiles.forEach((t,k) => t.onclick = () => { lit(k)(); const s = soundA(w[k]); if(s) play(s, () => setTimeout(lit(-1), 300)); else setTimeout(lit(-1), 500); });
      $('#say').onclick = () => { tiles.forEach(t => t.classList.add('lit')); play(wordA(w), () => tiles.forEach(t => t.classList.remove('lit'))); };
      $('#blend').onclick = () => {
        const seq = [];
        w.split('').forEach((c,k) => { seq.push(lit(k)); const s = soundA(c); seq.push(s ? s : 550); seq.push(150); });
        seq.push(lit(-1), 250, () => tiles.forEach(t => t.classList.add('lit')), wordA(w), () => tiles.forEach(t => t.classList.remove('lit')));
        play(seq);
        S.fams[fi] = S.fams[fi] || {}; if(!S.fams[fi][w]){ S.fams[fi][w] = 1; star(); }
      };
      $$('.wordlist button').forEach(b => b.onclick = () => { wi = +b.dataset.k; draw(); });
      $('#quiz').onclick = () => cvcQuiz(fi);
    }
    draw();
  }
  function cvcQuiz(fi){
    const f = FAM[fi];
    // Mix in words from another family with the same ending vowel? Keep to the onset: same family plus one near family.
    const sameVowel = FAM.filter(x => x[0][1] === f[0][1]).flatMap(x => x[1]);
    const rounds = shuffle(f[1]).map(w => {
      const others = pick(sameVowel.filter(x => x !== w), 2);
      return { opts: shuffle([w, ...others]), answer: w, say: wordA(w), word: true };
    });
    quiz({ title: f[0] + ' word game', rounds, mount: () => cvcQuiz(fi), game:'cvc', mode: f[0], ask: () => `
      <div class="prompt"><div class="muted">Listen, then tap the word you hear</div><div class="row"><button class="big sun" id="replay">Play again</button></div></div>` });
  }

  // ---------- results and suggestions ----------
  const GAME_NAMES = {match:'Big & Small', listen:'Listen & Find', cvc:'Word game'};
  const MODE_NAMES = {U:'Big \u2192 small', L:'small \u2192 Big', name:'Letter names', sound:'Letter sounds'};
  const gameLabel = g => GAME_NAMES[g.g] + (g.g === 'cvc' ? ' ' + g.m : ' (' + (MODE_NAMES[g.m]||g.m) + ')');
  const SHORT = {a:'short a', e:'short e', i:'short i', o:'short o', u:'short u'};
  const ul = l => l.toUpperCase() + l;
  const join = a => a.length < 2 ? a.join('') : a.slice(0,-1).join(', ') + ' and ' + a[a.length-1];
  const joinZh = a => a.join('、');
  const famFor = v => FAM.findIndex(f => f[0][1] === v);
  function top(counts, n=3){ return Object.entries(counts).sort((a,b) => b[1]-a[1]).slice(0,n).map(x => x[0]); }

  // Returns tips, most useful first. With `just`, the tips are about that one game.
  function suggest(st, just){
    const tips = [], recent = st.games.slice(-30);
    const pool = just ? [just] : recent;
    const misses = (g, m) => pool.filter(x => x.g === g && (m == null || x.m === m)).flatMap(x => x.miss || []);
    // Big & Small
    const mm = misses('match');
    const flips = mm.filter(x => 'bdpq'.includes(x.a) && 'bdpq'.includes(x.p));
    if(flips.length){
      const ls = [...new Set(flips.flatMap(x => [x.a, x.p]))].sort();
      tips.push({en:`${join(ls)} look alike. Play Big & Small again and look at which way each letter faces.`,
        zh:`${joinZh(ls)} 長得很像，再玩一次 Big & Small，看清楚字母朝哪一邊。`, href:'#/match', key:'match'});
    }
    const mOther = {}; mm.filter(x => !flips.includes(x)).forEach(x => mOther[x.a] = (mOther[x.a]||0) + 1);
    if(Object.keys(mOther).length){
      const ls = top(mOther);
      tips.push({en:`Practice big and small letters: ${join(ls.map(ul))}.`, zh:`再練習大小寫：${joinZh(ls.map(ul))}。`, href:'#/match', key:'match'});
    }
    // Listen & Find
    [['name','names','名稱'],['sound','sounds','發音']].forEach(([m, en, zh]) => {
      const c = {}; misses('listen', m).forEach(x => c[x.a] = (c[x.a]||0) + 1);
      if(Object.keys(c).length){
        const ls = top(c);
        tips.push({en:`Listen to the letter ${en} of ${join(ls)} again. Tap each letter on the Letters page.`,
          zh:`再聽一次 ${joinZh(ls)} 的字母${zh}，到 Letters 頁點字母來聽。`, href:'#/letter/' + ls[0], key:'listen'});
      }
    });
    // Word game: group misses by vowel
    const wv = {}; misses('cvc').forEach(x => { const v = [...x.a].find(c => VOWELS.includes(c)); if(v) wv[v] = (wv[v]||0) + 1; });
    if(Object.keys(wv).length){
      const v = top(wv, 1)[0], fams = FAM.filter(f => f[0][1] === v).map(f => f[0]);
      const words = [...new Set(misses('cvc').filter(x => x.a.includes(v)).map(x => x.a))].slice(0,3);
      tips.push({en:`Words with ${SHORT[v]} were hard (${join(words)}). Practice ${join(fams)}: tap each letter, then read the word.`,
        zh:`${SHORT[v]} 的字比較難（${joinZh(words)}），再練習 ${joinZh(fams)}：一個一個字母點，再念整個字。`, href:'#/cvc/' + famFor(v), key:'cvc'});
    }
    // Trace: letters that failed more than they passed (whole history; not for a single game)
    if(!just){
      const hard = Object.entries(st.tries).filter(([k,t]) => t.no >= 2 && t.no > t.ok).sort((a,b) => b[1].no - a[1].no).slice(0,3)
        .map(([k]) => k[1] === 'U' ? k[0].toUpperCase() : k[0]);
      if(hard.length) tips.push({en:`Trace ${join(hard)} again, slowly. Stay on the gray letter.`, zh:`再慢慢描一次 ${joinZh(hard)}，筆要留在灰色字上。`, href:'#/trace/' + hard[0].toLowerCase(), key:'trace'});
      // Getting better?
      const by = {}; st.games.forEach(g => (by[g.g+'|'+g.m] = by[g.g+'|'+g.m] || []).push(g));
      Object.values(by).forEach(list => {
        if(list.length < 2) return;
        const a = list[list.length-2], b = list[list.length-1];
        if(b.ok/b.n > a.ok/a.n && b.at > Date.now() - 7*864e5)
          tips.unshift({en:`Your ${gameLabel(b)} score went up from ${a.ok} to ${b.ok}. Well done!`, zh:`你的 ${gameLabel(b)} 分數從 ${a.ok} 進步到 ${b.ok}，很棒！`, good:true});
      });
      // Not tried yet
      const played = new Set(st.games.map(g => g.g + (g.g === 'listen' ? g.m : '')));
      const next = [['match','Big & Small','#/match','大小寫配對'],['listenname','Listen & Find','#/listen','聽字母'],['cvc','Read Words','#/cvc','讀單字']]
        .find(([k]) => !played.has(k));
      if(next) tips.push({en:`Try ${next[1]} next.`, zh:`下一個試試 ${next[1]}（${next[3]}）。`, href:next[2], key:'new'});
      else if(hasSounds() && !played.has('listensound'))
        tips.push({en:'Try Listen & Find with Letter sound.', zh:'試試 Listen & Find 的「Letter sound」（聽發音找字母）。', href:'#/listen', key:'new'});
      if(!Object.keys(st.traced).length) tips.push({en:'Try tracing letters too.', zh:'也試試描寫字母。', href:'#/trace/a', key:'new'});
    }
    if(!tips.length && (just || st.games.length))
      tips.push({en: just ? 'No mistakes. Try a new game or a harder mode!' : 'Great work! Keep playing a little every day.',
        zh: just ? '全對！試試新的遊戲或比較難的模式。' : '做得很好！每天玩一點。', good:true});
    return tips;
  }
  function tipsHTML(tips, head){
    if(!tips.length) return '';
    return `<div class="tips"><h2>${head}</h2>${tips.map(t =>
      `<${t.href?`a href="${t.href}"`:'div'} class="tip ${t.good?'good-tip':''}"><span>${esc(t.en)}</span><small>${esc(t.zh)}</small></${t.href?'a':'div'}>`).join('')}</div>`;
  }
  const fmtDate = t => new Date(t).toLocaleString('en-US', {month:'short', day:'numeric', hour:'numeric', minute:'2-digit'});
  function summary(st){
    const by = {};
    st.games.forEach(g => { const k = gameLabel(g); const o = by[k] = by[k] || {n:0, last:null, best:0}; o.n++; o.last = g; o.best = Math.max(o.best, g.ok/g.n); });
    return by;
  }
  function resultsBody(st, forTeacher){
    const by = summary(st), traced = Object.keys(st.traced).length;
    const all = st.games, pct = all.length ? Math.round(100 * all.reduce((s,g) => s + g.ok/g.n, 0) / all.length) : null;
    return `
      <div class="statrow">
        <div class="stat"><b>${st.stars}</b><small>stars</small></div>
        <div class="stat"><b>${all.length}</b><small>games played</small></div>
        <div class="stat"><b>${pct==null?'&ndash;':pct+'%'}</b><small>average score</small></div>
        <div class="stat"><b>${traced}<span class="of">/52</span></b><small>letters traced</small></div>
      </div>
      ${tipsHTML(forTeacher ? suggest(st).map(t => Object.assign({}, t, {href:null})) : suggest(st).slice(0,4), forTeacher ? 'Suggestions' : 'What to practice next')}
      <h2>Scores</h2>
      ${Object.keys(by).length ? `<table class="tbl"><thead><tr><th>Game</th><th>Played</th><th>Last</th><th>Best</th></tr></thead><tbody>
        ${Object.entries(by).map(([k,o]) => `<tr><td>${esc(k)}</td><td>${o.n}</td><td>${o.last.ok} / ${o.last.n}</td><td>${Math.round(o.best*o.last.n)} / ${o.last.n}</td></tr>`).join('')}
      </tbody></table>` : '<p class="muted small">No games yet. Play a game to see your score here.</p>'}
      ${all.length ? `<h2>Recent games</h2><table class="tbl"><tbody>
        ${all.slice(-12).reverse().map(g => `<tr><td>${esc(gameLabel(g))}<div class="muted small">${fmtDate(g.at)}</div></td><td class="num">${g.ok} / ${g.n}</td>
          <td class="small">${(g.miss||[]).length ? 'Missed: ' + esc([...new Set(g.miss.map(x => x.a))].join(', ')) : 'All correct'}</td></tr>`).join('')}
      </tbody></table>` : ''}`;
  }
  function myResults(){
    screen('My Results', `<h1>${esc(S.name)}</h1><div class="muted small">Class ${esc(S.cls)} &middot; No. ${S.seat}</div>${resultsBody(S, false)}`);
  }

  // ---------- teacher ----------
  function teacherGate(then){
    if(teacherOK) return then();
    const setting = !DB.pin;
    screen('Teacher', `<form class="card form" id="pf" autocomplete="off" style="max-width:360px;margin:20px auto">
      <h2 style="margin-top:0">${setting ? 'Set a teacher PIN' : 'Teacher PIN'}</h2>
      <div class="muted small">${setting ? 'Choose 4 digits. Students will not see the results page without it.' : 'Type your 4-digit PIN.'}</div>
      <label><input id="pin" type="password" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" required style="text-align:center;letter-spacing:8px;font-size:28px"></label>
      <div class="feedback try" id="err"></div>
      <div class="row"><button class="big green" type="submit">${setting ? 'Save PIN' : 'Open'}</button></div></form>`);
    $('#pin').focus();
    $('#pf').onsubmit = e => {
      e.preventDefault(); const v = $('#pin').value;
      if(!/^\d{4}$/.test(v)){ $('#err').textContent = 'Use 4 digits.'; return; }
      if(setting){ DB.pin = v; save(); }
      else if(v !== DB.pin){ $('#err').textContent = 'Wrong PIN.'; $('#pin').value = ''; return; }
      teacherOK = true; then();
    };
  }
  let teacherClass = null;
  function teacherHome(){
    const list = sortedStudents(), classes = [...new Set(list.map(([,s]) => s.cls))];
    if(!classes.includes(teacherClass)) teacherClass = classes[0] || null;
    const rows = list.filter(([,s]) => s.cls === teacherClass);
    screen('Class results', `
      ${classes.length ? `<div class="seg wrap">${classes.map(c => `<button class="${c===teacherClass?'on':''}" data-c="${esc(c)}">Class ${esc(c)}</button>`).join('')}</div>` : ''}
      ${rows.length ? `<table class="tbl click" style="margin-top:12px"><thead><tr><th>No.</th><th>Name</th><th>Games</th><th>Avg</th><th>Traced</th><th>Last played</th><th>Needs practice</th></tr></thead><tbody>
        ${rows.map(([id,s]) => { const g = s.games, avg = g.length ? Math.round(100*g.reduce((a,x) => a + x.ok/x.n, 0)/g.length) + '%' : '&ndash;';
          const need = suggest(s).find(t => !t.good && t.key !== 'new');
          return `<tr data-id="${esc(id)}"><td class="num">${s.seat}</td><td><b>${esc(s.name)}</b></td><td class="num">${g.length}</td><td class="num">${avg}</td><td class="num">${Object.keys(s.traced).length}</td>
            <td class="small">${s.last ? fmtDate(s.last) : '&ndash;'}</td><td class="small">${need ? esc(need.en) : ''}</td></tr>`; }).join('')}
      </tbody></table>` : '<p class="muted">No students have played on this tablet yet.</p>'}
      <h2>Download</h2>
      <div class="muted small">Results stay on this tablet. To combine several tablets, download from each one and put the files together in Excel or Google Sheets.</div>
      <div class="row" style="justify-content:flex-start">
        <button class="big blue" id="csv1">Class summary (CSV)</button>
        <button class="big soft" id="csv2">Every game (CSV)</button>
      </div>
      <h2>Settings</h2>
      <div class="row" style="justify-content:flex-start">
        <button class="big soft" id="pinc">Change PIN</button>
        <a class="big soft" style="text-decoration:none" href="#/check">Sound check</a>
        <button class="big soft" id="lock">Lock teacher page</button>
      </div>`);
    $$('.seg button').forEach(b => b.onclick = () => { teacherClass = b.dataset.c; teacherHome(); });
    $$('tr[data-id]').forEach(t => t.onclick = () => { location.hash = '#/teacher/' + encodeURIComponent(t.dataset.id); });
    $('#csv1').onclick = () => downloadCSV('summary');
    $('#csv2').onclick = () => downloadCSV('games');
    $('#pinc').onclick = () => { DB.pin = null; teacherOK = false; save(); teacherGate(teacherHome); };
    $('#lock').onclick = () => { teacherOK = false; location.hash = '#/'; };
  }
  function teacherStudent(id){
    const s = DB.students[id]; if(!s) return teacherHome();
    screen(s.name, `<h1>${esc(s.name)}</h1><div class="muted small">Class ${esc(s.cls)} &middot; No. ${s.seat}${s.last ? ' &middot; last played ' + fmtDate(s.last) : ''}</div>
      ${resultsBody(Object.assign(blank(), s), true)}
      <div class="row" style="margin-top:28px"><button class="big soft" id="del" style="color:var(--red)">Delete this student</button></div>`);
    $('#del').onclick = () => {
      if(!confirm(`Delete ${s.name} (Class ${s.cls}, No. ${s.seat}) and all their results from this tablet?`)) return;
      delete DB.students[id]; if(DB.cur === id){ DB.cur = null; S = null; } save(); location.hash = '#/teacher';
    };
  }
  function downloadCSV(kind){
    const q = v => { v = String(v ?? ''); return /[",\n]/.test(v) ? '"' + v.replace(/"/g,'""') + '"' : v; };
    const day = t => t ? new Date(t).toISOString().slice(0,16).replace('T',' ') : '';
    const list = sortedStudents().map(([,s]) => Object.assign(blank(), s));
    let rows;
    if(kind === 'summary'){
      rows = [['Class','Seat','Name','Stars','Games played','Average score %','Letters traced (of 52)','Last played','Suggestions']];
      list.forEach(s => { const g = s.games;
        rows.push([s.cls, s.seat, s.name, s.stars, g.length, g.length ? Math.round(100*g.reduce((a,x) => a + x.ok/x.n, 0)/g.length) : '',
          Object.keys(s.traced).length, day(s.last), suggest(s).filter(t => !t.good).map(t => t.en).join(' | ')]); });
    } else {
      rows = [['Class','Seat','Name','Date','Game','Score','Out of','Percent','Missed']];
      list.forEach(s => s.games.forEach(g => rows.push([s.cls, s.seat, s.name, day(g.at), gameLabel(g), g.ok, g.n, Math.round(100*g.ok/g.n),
        [...new Set((g.miss||[]).map(x => x.a))].join(' ')])));
    }
    const blob = new Blob(['\ufeff' + rows.map(r => r.map(q).join(',')).join('\r\n')], {type:'text/csv'});
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
    a.download = `letter-lab-${kind}-${new Date().toISOString().slice(0,10)}.csv`;
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }

  // ---------- sound check (for the teacher) ----------
  function soundCheck(){
    screen('Sound check', `<div class="muted small">Tap each letter to hear its sound, then the first keyword.</div>
      <div class="grid" style="margin-top:12px">${letters.map(l => `<button class="letter ${vcls(l)}" data-l="${l}">${l}</button>`).join('')}</div>`);
    $$('.letter').forEach(b => b.onclick = () => { const l = b.dataset.l, w = L[letters.indexOf(l)][1][0]; play([soundA(l), 350, soundA(l), 500, wordA(w)].filter(Boolean)); });
  }

  // ---------- router ----------
  function route(){
    player.pause(); queue = []; qDone = null;
    const h = location.hash; let m;
    if(h === '#/teacher') return teacherGate(teacherHome);
    if((m = h.match(/^#\/teacher\/(.+)$/))) return teacherGate(() => teacherStudent(decodeURIComponent(m[1])));
    if(h === '#/check') return soundCheck();
    if(!S) return signIn();
    if(h === '#/me') return myResults();
    if(h === '#/letters') return letterGrid();
    if((m = h.match(/^#\/letter\/([a-z])$/))) return letterPage(m[1]);
    if((m = h.match(/^#\/trace\/([a-z])$/))) return traceScreen(m[1]);
    if(h === '#/match') return matchGame();
    if(h === '#/listen') return listenGame();
    if(h === '#/cvc') return cvcHome();
    if((m = h.match(/^#\/cvc\/(\d+)$/))) return cvcFamily(+m[1]);
    home();
  }
  back.onclick = () => {
    const h = location.hash;
    location.hash = h.startsWith('#/letter/') ? '#/letters' : h.match(/^#\/cvc\/\d/) ? '#/cvc' : h.startsWith('#/teacher/') || (h === '#/check' && teacherOK) ? '#/teacher' : '#/';
  };
  window.addEventListener('hashchange', route);
  route();
  if('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(()=>{});
})();
