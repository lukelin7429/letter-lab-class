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
        <a class="tile t7" href="#/speak" style="grid-column:1/-1;min-height:110px"><span class="glyph">say</span><b>Say It</b><small>Read words out loud and get a score</small></a>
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

  // ---------- speaking: record, score, give feedback ----------
  const SPEECH_URL = 'https://letter-lab-speech.luke-904.workers.dev/assess';
  const PASS = 75, CLOSE = 60, MAX_TRIES = 3, REC_MS = 3000;
  // IPA from Azure -> the letter a child knows, with a keyword
  const IPA = {'æ':['a','apple'],'ɛ':['e','egg'],'ɪ':['i','igloo'],'ɑ':['o','octopus'],'ɔ':['o','octopus'],'ʌ':['u','up'],'ə':['u','up'],
    'i':['ee','see'],'u':['oo','moon'],'eɪ':['ay','day'],'oʊ':['oh','go'],'aɪ':['eye','bike'],'k':['c','cat'],'ɡ':['g','gum'],'dʒ':['j','jam'],
    'ʃ':['sh','ship'],'tʃ':['ch','chin'],'θ':['th','thin'],'ð':['th','this'],'ŋ':['ng','king'],'j':['y','yes'],'ɹ':['r','red']};
  const letterOf = p => (IPA[p] || [p])[0];
  const keyOf = p => (IPA[p] || [p, null])[1];
  let mic = null; // {ctx, stream, src}
  async function openMic(){
    if(mic) return mic;
    const stream = await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true, noiseSuppression:true, channelCount:1}});
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    mic = {ctx, stream, src: ctx.createMediaStreamSource(stream)};
    return mic;
  }
  function closeMic(){ if(!mic) return; mic.stream.getTracks().forEach(t => t.stop()); mic.ctx.close().catch(()=>{}); mic = null; }
  function record(ms, onLevel){
    return new Promise(async (resolve, reject) => {
      try{
        const m = await openMic(); await m.ctx.resume();
        const proc = m.ctx.createScriptProcessor(4096, 1, 1), chunks = [];
        proc.onaudioprocess = e => { const d = e.inputBuffer.getChannelData(0); chunks.push(new Float32Array(d));
          if(onLevel){ let s = 0; for(let i=0;i<d.length;i+=16) s = Math.max(s, Math.abs(d[i])); onLevel(s); } };
        m.src.connect(proc); proc.connect(m.ctx.destination);
        const stop = () => { proc.disconnect(); m.src.disconnect(proc); resolve(toWav(chunks, m.ctx.sampleRate)); };
        record.stop = stop; setTimeout(() => { if(record.stop === stop){ record.stop = null; stop(); } }, ms);
      }catch(e){ reject(e); }
    });
  }
  function toWav(chunks, rate){
    const total = chunks.reduce((n,c) => n + c.length, 0), all = new Float32Array(total); let o = 0;
    chunks.forEach(c => { all.set(c, o); o += c.length; });
    const ratio = rate / 16000, n = Math.floor(total / ratio), pcm = new Int16Array(n);
    for(let i=0;i<n;i++){ const a = Math.floor(i*ratio), b = Math.min(total, Math.floor((i+1)*ratio)); let s = 0; for(let k=a;k<b;k++) s += all[k]; s /= Math.max(1, b-a);
      pcm[i] = Math.max(-32768, Math.min(32767, s * 32767)); }
    const buf = new ArrayBuffer(44 + n*2), v = new DataView(buf), w = (p,s) => [...s].forEach((c,i) => v.setUint8(p+i, c.charCodeAt(0)));
    w(0,'RIFF'); v.setUint32(4, 36 + n*2, true); w(8,'WAVE'); w(12,'fmt '); v.setUint32(16,16,true); v.setUint16(20,1,true); v.setUint16(22,1,true);
    v.setUint32(24,16000,true); v.setUint32(28,32000,true); v.setUint16(32,2,true); v.setUint16(34,16,true); w(36,'data'); v.setUint32(40, n*2, true);
    new Int16Array(buf, 44).set(pcm);
    return new Blob([buf], {type:'audio/wav'});
  }
  // Azure's own score is generous (cut read as "cat" still gets ~84), so a sound whose best match
  // is a different sound counts as wrong and is capped at 40.
  function scoreWord(word, r){
    // Nothing heard, or the word left out entirely: ask again without using up a try.
    if(r.status !== 'Success' || r.error === 'Omission' || !r.phonemes.length) return {silent:true};
    const sounds = r.phonemes.map(p => {
      const top = p.top && p.top[0], wrong = top && top[0] !== p.p && top[1] - (p.top.find(t => t[0] === p.p) || [0,0])[1] > 15;
      return {p: p.p, heard: wrong ? top[0] : null, score: wrong ? Math.min(p.acc, 40) : p.acc};
    });
    const score = Math.round(sounds.reduce((s,x) => s + x.score, 0) / sounds.length);
    return {score, sounds, letters: sounds.length === word.length};
  }
  function speakWords(fi){
    return fi === 'mix' ? pick(FAM.flatMap(f => f[1]), 10) : shuffle(FAM[fi][1]);
  }
  function speakHome(){
    screen('Say It', `
      <div class="muted small">Read the word out loud. The app listens and gives you a score.<br><span class="zh">把字念出來，App 會聽並給你分數。</span></div>
      <div class="fam" style="margin-top:12px"><button data-i="mix" style="grid-column:1/-1">Mixed words (10)</button>
        ${FAM.map((f,i) => `<button data-i="${i}">${f[0]}</button>`).join('')}</div>
      <p class="note">Use a quiet place. The first time, tap Allow so the app can use the microphone.<br>Your voice is sent to Microsoft only to score it. It is not saved.</p>`);
    $$('.fam button').forEach(b => b.onclick = () => { location.hash = '#/speak/' + b.dataset.i; });
  }
  function speakGame(fi){
    if(fi !== 'mix' && !FAM[fi]) return speakHome();
    const words = speakWords(fi), best = [], heardBad = [];
    let k = 0;
    function word(){
      if(k >= words.length) return finish();
      const w = words[k]; let tries = 0, busy = false;
      screen('Say It', `
        <div class="prompt">
          <div class="muted">Read this word</div>
          <div class="tiles-word" id="tw">${w.split('').map(c => `<span class="lt ${VOWELS.includes(c)?'v':''}">${c}</span>`).join('')}</div>
          <div class="row"><button class="big rec" id="rec"><span class="dot"></span><span id="recl">Tap and read</span></button></div>
          <div class="meter" id="meter"><i></i></div>
          <div id="res" class="speak-res"></div>
          <div class="row" id="after" hidden>
            <button class="big soft" id="listen">Listen</button>
            <button class="big soft" id="again">Try again</button>
            <button class="big green" id="next">${k === words.length-1 ? 'Finish' : 'Next word'}</button>
          </div>
        </div>
        <div class="progress">${words.map((_,j) => `<i class="${j<k?(best[j]>=PASS?'ok':'no'):j===k?'now':''}"></i>`).join('')}</div>`);
      const recB = $('#rec'), res = $('#res'), bar = $('#meter i'), after = $('#after');
      $('#listen').onclick = () => play(wordA(w));
      $('#next').onclick = () => { if(best[k] == null) best[k] = 0; k++; word(); };
      $('#again').onclick = () => go();
      recB.onclick = () => { if(record.stop){ const s = record.stop; record.stop = null; s(); } else go(); };
      async function go(){
        if(busy) return; busy = true; player.pause();
        after.hidden = true; res.innerHTML = ''; $$('#tw .lt').forEach(t => t.className = 'lt ' + (VOWELS.includes(t.textContent)?'v':''));
        recB.classList.add('on'); $('#recl').textContent = 'Listening... tap when done';
        let blob;
        try{ blob = await record(REC_MS, lv => bar.style.width = Math.min(100, lv*250) + '%'); }
        catch(e){ busy = false; recB.classList.remove('on'); $('#recl').textContent = 'Tap and read';
          res.innerHTML = `<div class="feedback try">The microphone is off.</div><div class="muted small">Allow the microphone in the browser settings, then try again.<br><span class="zh">請在瀏覽器設定允許使用麥克風。</span></div>`; return; }
        recB.classList.remove('on'); bar.style.width = '0'; $('#recl').textContent = 'Checking...'; recB.disabled = true;
        let r;
        try{
          const resp = await fetch(SPEECH_URL + '?w=' + encodeURIComponent(w), {method:'POST', headers:{'Content-Type':'audio/wav'}, body: blob});
          r = await resp.json(); if(!resp.ok) throw new Error(r.error || resp.status);
        }catch(e){ r = null; }
        busy = false; recB.disabled = false; $('#recl').textContent = 'Tap and read';
        if(!r){ res.innerHTML = `<div class="feedback try">Can't check right now.</div><div class="muted small">Check the internet and try again.<br><span class="zh">請檢查網路後再試一次。</span></div>`; after.hidden = false; return; }
        const s = scoreWord(w, r);
        if(s.silent){ res.innerHTML = `<div class="feedback try">I didn't hear you.</div><div class="muted small">Read a little louder, close to the tablet.<br><span class="zh">大聲一點，靠近平板念。</span></div>`; return; }
        tries++; best[k] = Math.max(best[k] || 0, s.score);
        const tiles = $$('#tw .lt');
        if(s.letters) s.sounds.forEach((x,j) => tiles[j].classList.add(x.score >= PASS ? 'good-l' : x.score >= CLOSE ? 'close-l' : 'bad-l'));
        const bad = s.sounds.filter(x => x.heard), weakest = s.sounds.slice().sort((a,b) => a.score - b.score)[0];
        bad.forEach(x => heardBad.push({a: x.p, p: x.heard, w}));
        let msg, cls, help = '';
        if(s.score >= PASS){ msg = 'Great!'; cls = 'good'; if(tries === 1) star(); }
        else if(s.score >= CLOSE){ msg = 'Almost! Try once more.'; cls = 'try'; }
        else { msg = 'Listen, then try again.'; cls = 'try'; }
        if(bad.length){ const x = bad[0], kw2 = keyOf(x.p);
          help = `Your <b>${esc(letterOf(x.p))}</b> sounded like <b>${esc(letterOf(x.heard))}</b>.${kw2 ? ` Say <b>${esc(letterOf(x.p))}</b> as in <i>${esc(kw2)}</i>.` : ''}`; }
        else if(s.score < PASS && weakest && s.letters) help = `Say the <b>${esc(w[s.sounds.indexOf(weakest)])}</b> sound more clearly.`;
        res.innerHTML = `<div class="pct ${cls}">${s.score}%</div><div class="feedback ${cls}">${msg}</div>${help ? `<div class="small">${help}</div>` : ''}`;
        after.hidden = false;
        $('#again').hidden = s.score >= PASS || tries >= MAX_TRIES;
        if(s.score >= PASS) play(wordA(w)); else if(s.score < CLOSE) play(wordA(w));
      }
    }
    function finish(){
      closeMic();
      const n = words.length, ok = best.filter(x => x >= PASS).length, pct = Math.round(best.reduce((a,b) => a + b, 0) / n);
      const mode = fi === 'mix' ? 'mixed' : FAM[fi][0];
      const before = S.games.filter(g => g.g === 'speak' && g.m === mode), prev = before.reduce((m,g) => Math.max(m, g.pct), -1);
      const miss = words.map((w,j) => ({a: w, s: best[j]})).filter(x => x.s < PASS).map(x => ({a: x.a, p: '', s: x.s}));
      const g = {g:'speak', m: mode, ok, n, pct, miss, sounds: heardBad.slice(0,20), words: words.map((w,j) => [w, best[j]])};
      logGame(g);
      const tips = suggest(S, g);
      screen('Say It', `<div class="prompt done-card"><div class="muted">Your reading score</div><div class="score">${pct}%</div>
        <div style="font-family:var(--kid);font-size:24px;margin-top:6px">${pct>=PASS?'Super reading!':pct>=CLOSE?'Good work!':'Keep practicing!'}</div>
        <div class="muted small" style="margin-top:4px">${ok} of ${n} words at ${PASS}% or more &middot; ${prev < 0 ? 'First time! Great start.' : pct > prev ? 'New best score!' : 'Your best: ' + prev + '%'}</div>
        <div class="wordscores">${words.map((w,j) => `<span class="${best[j]>=PASS?'ok':best[j]>=CLOSE?'mid':'no'}">${w} <b>${best[j]}%</b></span>`).join('')}</div>
        <div class="row"><button class="big blue" id="again">Play again</button><a class="big soft" style="text-decoration:none" href="#/me">My results</a><a class="big soft" style="text-decoration:none" href="#/">Home</a></div></div>
        ${tipsHTML(tips.slice(0,2), 'Tips for you')}`);
      $('#again').onclick = () => speakGame(fi);
    }
    word();
  }

  // ---------- results and suggestions ----------
  const GAME_NAMES = {match:'Big & Small', listen:'Listen & Find', cvc:'Word game', speak:'Say It'};
  const frac = g => g.pct != null ? g.pct/100 : g.ok/g.n;           // 0..1 score of one game
  const shown = g => g.pct != null ? g.pct + '%' : g.ok + ' / ' + g.n; // how a score is written
  const avgOf = (gs) => gs.length ? Math.round(100 * gs.reduce((a,x) => a + frac(x), 0) / gs.length) : null;
  const quizAvg = st => avgOf(st.games.filter(g => g.g !== 'speak'));
  const readAvg = st => avgOf(st.games.filter(g => g.g === 'speak'));
  const SOUND_HOW = {'æ':['open your mouth wide','嘴巴張大'],'ɛ':['smile a little','嘴角微微往兩邊拉'],'ɪ':['keep it short and quick','短短的、快快的'],
    'ɑ':['open your mouth round and low','嘴巴張開成圓形'],'ʌ':['relax your mouth','嘴巴放鬆']};
  const MODE_NAMES = {U:'Big \u2192 small', L:'small \u2192 Big', name:'Letter names', sound:'Letter sounds'};
  const gameLabel = g => GAME_NAMES[g.g] + (g.g === 'cvc' || (g.g === 'speak' && g.m !== 'mixed') ? ' ' + g.m : g.g === 'speak' ? ' (mixed words)' : ' (' + (MODE_NAMES[g.m]||g.m) + ')');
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
    // Say It: sounds read as a different sound, then words under the pass mark
    const sc = {}, scHeard = {};
    pool.filter(x => x.g === 'speak').flatMap(x => x.sounds || []).forEach(x => { sc[x.a] = (sc[x.a]||0) + 1; (scHeard[x.a] = scHeard[x.a] || {})[x.p] = (scHeard[x.a][x.p]||0) + 1; });
    top(sc, 2).forEach(ph => {
      const heard = top(scHeard[ph], 1)[0], how = SOUND_HOW[ph], kw = keyOf(ph);
      tips.push({en:`Your ${letterOf(ph)} sometimes sounded like ${letterOf(heard)}.${kw ? ` Say ${letterOf(ph)} as in ${kw}` : ''}${how ? ': ' + how[0] + '.' : '.'}`,
        zh:`你的 ${letterOf(ph)} 有時聽起來像 ${letterOf(heard)}。${kw ? `念 ${letterOf(ph)} 要像 ${kw} 的 ${letterOf(ph)}` : ''}${how ? '，' + how[1] : ''}。`, href:'#/speak', key:'speak'});
    });
    const lastScore = {}; pool.filter(x => x.g === 'speak').forEach(x => (x.words || []).forEach(([w, v]) => lastScore[w] = v)); // latest try of each word
    const low = Object.keys(lastScore).filter(w => lastScore[w] < PASS).slice(0,4);
    if(low.length) tips.push({en:`Read these words again: ${join(low)}.`, zh:`再念一次這些字：${joinZh(low)}。`, href:'#/speak', key:'speak'});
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
        if(frac(b) > frac(a) && b.at > Date.now() - 7*864e5)
          tips.unshift({en:`Your ${gameLabel(b)} score went up from ${shown(a)} to ${shown(b)}. Well done!`, zh:`你的 ${gameLabel(b)} 分數從 ${shown(a)} 進步到 ${shown(b)}，很棒！`, good:true});
      });
      // Not tried yet
      const played = new Set(st.games.map(g => g.g + (g.g === 'listen' ? g.m : '')));
      const next = [['match','Big & Small','#/match','大小寫配對'],['listenname','Listen & Find','#/listen','聽字母'],['cvc','Read Words','#/cvc','讀單字'],['speak','Say It','#/speak','念單字']]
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
    st.games.forEach(g => { const k = gameLabel(g); const o = by[k] = by[k] || {n:0, last:null, best:0}; o.n++; o.last = g; o.best = Math.max(o.best, frac(g)); });
    return by;
  }
  function resultsBody(st, forTeacher){
    const by = summary(st), traced = Object.keys(st.traced).length;
    const all = st.games, pct = quizAvg(st), rd = readAvg(st);
    return `
      <div class="statrow">
        <div class="stat"><b>${st.stars}</b><small>stars</small></div>
        <div class="stat"><b>${all.length}</b><small>games played</small></div>
        <div class="stat"><b>${pct==null?'&ndash;':pct+'%'}</b><small>game score</small></div>
        <div class="stat"><b>${rd==null?'&ndash;':rd+'%'}</b><small>reading score</small></div>
        <div class="stat"><b>${traced}<span class="of">/52</span></b><small>letters traced</small></div>
      </div>
      ${tipsHTML(forTeacher ? suggest(st).map(t => Object.assign({}, t, {href:null})) : suggest(st).slice(0,4), forTeacher ? 'Suggestions' : 'What to practice next')}
      <h2>Scores</h2>
      ${Object.keys(by).length ? `<table class="tbl"><thead><tr><th>Game</th><th>Played</th><th>Last</th><th>Best</th></tr></thead><tbody>
        ${Object.entries(by).map(([k,o]) => `<tr><td>${esc(k)}</td><td>${o.n}</td><td>${shown(o.last)}</td><td>${o.last.pct != null ? Math.round(o.best*100) + '%' : Math.round(o.best*o.last.n) + ' / ' + o.last.n}</td></tr>`).join('')}
      </tbody></table>` : '<p class="muted small">No games yet. Play a game to see your score here.</p>'}
      ${all.length ? `<h2>Recent games</h2><table class="tbl"><tbody>
        ${all.slice(-12).reverse().map(g => `<tr><td>${esc(gameLabel(g))}<div class="muted small">${fmtDate(g.at)}</div></td><td class="num">${shown(g)}</td>
          <td class="small">${g.g === 'speak' ? esc((g.words||[]).map(([w,sc]) => w + ' ' + sc + '%').join(', ')) : (g.miss||[]).length ? 'Missed: ' + esc([...new Set(g.miss.map(x => x.a))].join(', ')) : 'All correct'}</td></tr>`).join('')}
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
      ${rows.length ? `<table class="tbl click" style="margin-top:12px"><thead><tr><th>No.</th><th>Name</th><th>Games</th><th>Game score</th><th>Reading</th><th>Traced</th><th>Last played</th><th>Needs practice</th></tr></thead><tbody>
        ${rows.map(([id,s]) => { const g = s.games, qa = quizAvg(s), ra = readAvg(s), avg = qa == null ? '&ndash;' : qa + '%', rd = ra == null ? '&ndash;' : ra + '%';
          const need = suggest(s).find(t => !t.good && t.key !== 'new');
          return `<tr data-id="${esc(id)}"><td class="num">${s.seat}</td><td><b>${esc(s.name)}</b></td><td class="num">${g.length}</td><td class="num">${avg}</td><td class="num">${rd}</td><td class="num">${Object.keys(s.traced).length}</td>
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
      rows = [['Class','Seat','Name','Stars','Games played','Game score %','Reading score %','Letters traced (of 52)','Last played','Suggestions']];
      list.forEach(s => { const g = s.games;
        rows.push([s.cls, s.seat, s.name, s.stars, g.length, quizAvg(s) ?? '', readAvg(s) ?? '',
          Object.keys(s.traced).length, day(s.last), suggest(s).filter(t => !t.good).map(t => t.en).join(' | ')]); });
    } else {
      rows = [['Class','Seat','Name','Date','Game','Correct or passed','Out of','Percent','Missed or below ' + PASS + '%','Word scores']];
      list.forEach(s => s.games.forEach(g => rows.push([s.cls, s.seat, s.name, day(g.at), gameLabel(g), g.ok, g.n, Math.round(100*frac(g)),
        [...new Set((g.miss||[]).map(x => x.a))].join(' '), (g.words||[]).map(([w,sc]) => w + ' ' + sc).join('; ')])));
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
    if(!h.startsWith('#/speak/')) closeMic();
    if(h === '#/me') return myResults();
    if(h === '#/speak') return speakHome();
    if((m = h.match(/^#\/speak\/(mix|\d+)$/))) return speakGame(m[1] === 'mix' ? 'mix' : +m[1]);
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
    location.hash = h.startsWith('#/letter/') ? '#/letters' : h.match(/^#\/cvc\/\d/) ? '#/cvc' : h.startsWith('#/speak/') ? '#/speak' : h.startsWith('#/teacher/') || (h === '#/check' && teacherOK) ? '#/teacher' : '#/';
  };
  window.addEventListener('hashchange', route);
  route();
  if('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(()=>{});
})();
