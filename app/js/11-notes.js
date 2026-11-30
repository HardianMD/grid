  // Notifications: a submitted grid is marked as soon as its answers arrive, and the bell says how it went;
  // a puzzle finished before its parsings gets one when they arrive, and so does a clue saved part parsed (x.wait)
  // before the blog had parsed it.
  // Opening the list clears the red dot; each notification stays until its puzzle is opened.
  // Each puzzle's notification of each kind once (another device may have added the same one).
  function notes() {
    var seen = {};
    return ((store.peek("crossword:notes") || {}).list || []).filter(function (n) { var k = n.id + " " + n.res; return !seen[k] && (seen[k] = 1); });
  }
  function setNotes(list) { store.set("crossword:notes", { list: list, at: Date.now() }); bellDot(); }
  function bellDot() { $("bellDot").hidden = !notes().some(function (n) { return !n.seen; }); }
  function checkSubs() {
    var add = [];
    PUZZLES.forEach(function (p) {
      var k = "crossword:" + p.id, s = store.peek(k), m;
      if (!s) return;
      // Records changed here get a new `at`, so other devices take the change rather than notify again.
      if (s.np && p.parsed) { s = store.get(k); delete s.np; s.at = Date.now(); store.set(k, s); add.push({ id: p.id, res: "parse" }); }
      var got = p.blog && Object.keys(s.parses || {}).filter(function (c) { var x = (p.qc || {})[c[0]], q = x && x[c.slice(1)]; return s.parses[c].wait && (!q || q[0]); });
      if (got && got.length) { s = store.get(k); got.forEach(function (c) { delete s.parses[c].wait; if (P && P.id === p.id && myParses[c]) delete myParses[c].wait; }); s.at = Date.now(); store.set(k, s); add.push({ id: p.id, res: "part", n: got.length }); }
      if (P && P.id === p.id && $("home").hidden) return;  // a grid on screen is marked there instead
      if (lateDnf(p, s)) {
        m = markOf(p, s); s = store.get(k); s.sub = { at: s.at, res: "dnf" }; s.at = Date.now(); store.set(k, s);
        return add.push({ id: p.id, res: "dnf", bad: m.bad, gap: m.gap, time: s.time || 0 });
      }
      // a submitted grid is marked again in case its answers arrived or were corrected since
      if (!s.sub || !p.solution) return;
      if (!(m = markOf(p, s)).any || (m.bad ? "dnf" : "ok") === s.sub.res) return;
      s = store.get(k); s.sub.res = m.bad ? "dnf" : "ok"; s.at = Date.now(); store.set(k, s);
      if (P && P.id === p.id) P.stale = true;
      add.push({ id: p.id, res: s.sub.res, bad: m.bad, gap: m.gap, time: s.time || 0 });
    });
    if (add.length) setNotes(notes().concat(add)); else bellDot();
  }
  $("bellBtn").addEventListener("click", function () {
    var list = notes(), box = $("noteList");
    box.innerHTML = "";
    var e = mk("p", "sub");
    e.textContent = list.length ? "Tap a puzzle to review it. Each notification stays here until its puzzle has been opened." : "No notifications.";
    box.appendChild(e);
    list.forEach(function (n) {
      var p = PUZZLES.filter(function (x) { return x.id === n.id; })[0];
      if (!p) return;
      var b = document.createElement("button"), t = document.createElement("b"), r = document.createElement("span");
      b.type = "button"; b.className = "note-item " + n.res;
      t.textContent = p.title.replace(/ No\. /, " ") + (n.res === "parse" ? " has its parsings" : n.res === "part" ? " has blog parsings for clues you part parsed" : " has been checked");
      r.textContent = n.res === "parse" ? "Tap to see how the clues work" : n.res === "part" ? (n.n > 1 ? n.n + " clues" : "One clue") + ": tap to compare with your notes" : n.res === "ok" ? "\u2713 Finished in " + fmt(n.time)
        : dnfText(n.time, n.bad, n.gap);
      b.appendChild(t); b.appendChild(r);
      b.addEventListener("click", function () { $("noteSheet").hidden = true; openPuzzle(p); });
      box.appendChild(b);
    });
    if (list.some(function (n) { return !n.seen; })) setNotes(list.map(function (n) { return Object.assign({}, n, { seen: true }); }));
    $("noteSheet").hidden = false;
  });
  function closeNotes() { $("noteSheet").hidden = true; }
  $("noteDone").addEventListener("click", closeNotes);
  $("noteSheet").addEventListener("click", function (e) { if (e.target === this) closeNotes(); });
  // A grid solved without a submit (Easy or Medium) that answers arriving or corrected since show to be wrong: it was
  // finished before they were known (before Easy and Medium waited for every answer), so it becomes a DNF, marked as a
  // submitted grid would be.
  function lateDnf(p, s) { return !!s.solved && !s.sub && !p.made && !p.qf && !p.ed && !!p.solution && markOf(p, s).bad > 0; }
  // A saved grid against the puzzle's known answers: any (some answer is known), bad (squares wrong or blank), gap (blank).
  function markOf(p, s) {
    var flat = solOf(p), w = p.grid[0].length, m = { any: false, bad: 0, gap: 0 };
    p.grid.forEach(function (row, r) { Array.from(row).forEach(function (ch, c) {
      var a = flat[r * w + c], f = (s.fill && s.fill[r] && s.fill[r][c] || " ").trim();
      if (ch === "#" || !a || a === "?") return;
      m.any = true; if (f !== a) { m.bad++; if (!f) m.gap++; }
    }); });
    return m;
  }
