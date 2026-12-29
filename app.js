const saveBtn = document.getElementById("save-names");
const p1Input = document.getElementById("p1-name");
const p2Input = document.getElementById("p2-name");
const p3Input = document.getElementById("p3-name");
const p4Input = document.getElementById("p4-name");
const labelP1 = document.getElementById("label-p1");
const labelP2 = document.getElementById("label-p2");
const labelP3 = document.getElementById("label-p3");
const labelP4 = document.getElementById("label-p4");
const handScoresEl = document.getElementById("hand-scores");
const totalScoresEl = document.getElementById("total-scores");
const resetBtn = document.getElementById("reset-totals");
const themeSelect = document.getElementById("theme-select");
const toggleHistoryBtn = document.getElementById("toggle-history");
const exportCsvBtn = document.getElementById("export-csv");
const historyListEl = document.getElementById("history-list");
const handP1 = document.getElementById("hand-p1");
const handP2 = document.getElementById("hand-p2");
const handP3 = document.getElementById("hand-p3");
const handP4 = document.getElementById("hand-p4");

// Load saved history, or start with an empty list
let history = JSON.parse(localStorage.getItem("ofc-history") || "[]");

// Load saved totals, or start at zero for each player
let totals = JSON.parse(localStorage.getItem("ofc-totals") || "[0,0,0,0]");
let busted = [false, false, false, false];
// When the page loads, fill in any previously saved names
const saved = JSON.parse(localStorage.getItem("ofc-names") || "null");
if (saved) {
  p1Input.value = saved.p1;
  p2Input.value = saved.p2;
  p3Input.value = saved.p3 || "";
  p4Input.value = saved.p4 || "";
  labelP1.textContent = saved.p1 || "Player 1";
  labelP2.textContent = saved.p2 || "Player 2";
  labelP3.textContent = saved.p3 || "Player 3";
  labelP4.textContent = saved.p4 || "Player 4";
}
// Royalties by row. Keys are lowercase.
const ROYALTIES = {
  front: {
    "66": 1, "77": 2, "88": 3, "99": 4, "tt": 5, "jj": 6,
    "qq": 7, "kk": 8, "aa": 9,
    "222": 10, "333": 11, "444": 12, "555": 13, "666": 14, "777": 15,
    "888": 16, "999": 17, "ttt": 18, "jjj": 19, "qqq": 20, "kkk": 21, "aaa": 22
  },
    middle: {
    "pair": 0, "two pair": 0, "three": 2, "straight": 4, "flush": 8,
    "full house": 12, "quads": 20, "straight flush": 30, "royal flush": 50
  },
  back: {
    "pair": 0, "two pair": 0, "straight": 2, "flush": 4, "full house": 6,
    "quads": 10, "straight flush": 15, "royal flush": 25
  }
};
// Given row name ("front"/"middle"/"back") and typed text,
// return { rank, royalty } where rank is a number for comparison.
// One shared strength scale for every row.
const HAND_RANK = {
  "high card": 0,
  "pair": 1,
  "two pair": 2,
  "three": 3,
  "straight": 4,
  "flush": 5,
  "full house": 6,
  "quads": 7,
  "straight flush": 8,
  "royal flush": 9
};
// Card value for tiebreaking: 2..9 = 2..9, T=10, J=11, Q=12, K=13, A=14
function cardValue(ch) {
  const map = { "2":2,"3":3,"4":4,"5":5,"6":6,"7":7,"8":8,"9":9,
                "t":10,"j":11,"q":12,"k":13,"a":14 };
  return map[ch] || 0;
}

function parseRow(row, text) {
  const key = text.trim().toLowerCase();

  // ---- Front row: only pairs and trips allowed ----
  if (row === "front") {
    if (ROYALTIES.front[key] !== undefined) {
      const isTrips = key.length === 3;
      return {
        category: isTrips ? HAND_RANK["three"] : HAND_RANK["pair"],
        kicker: cardValue(key[0]),
        tiebreak: 0,
        royalty: ROYALTIES.front[key],
        label: key
      };
    }
        if (/^[2-9tjqka]hc$/.test(key)) {
      return {
        category: HAND_RANK["high card"],
        kicker: 0,
        tiebreak: cardValue(key[0]),
        royalty: 0,
        label: key
      };
    }
    return { category: HAND_RANK["high card"], kicker: 0, tiebreak: 0, royalty: 0, label: "high card" };
  }

  // ---- Middle and back: shorthand patterns ----

  // Full house: <rank>fh  e.g. afh, kfh
  if (/^[2-9tjqka]fh$/.test(key)) {
    return {
      category: HAND_RANK["full house"],
      kicker: 0,
      tiebreak: cardValue(key[0]),
      royalty: ROYALTIES[row]["full house"],
      label: key
    };
  }

  // Straight flush: <top>strf or <top>strfl  e.g. 8strf, tstrfl
  if (/^[2-9tjqka]strf(l)?$/.test(key)) {
    return {
      category: HAND_RANK["straight flush"],
      kicker: 0,
      tiebreak: cardValue(key[0]),
      royalty: ROYALTIES[row]["straight flush"],
      label: key
    };
  }

  // Straight: <top>str  e.g. 5str, tstr, qstr
  if (/^[2-9tjqka]str$/.test(key)) {
    return {
      category: HAND_RANK["straight"],
      kicker: 0,
      tiebreak: cardValue(key[0]),
      royalty: ROYALTIES[row]["straight"],
      label: key
    };
  }

  // Flush: <deciding card>fl  e.g. afl, kfl
  if (/^[2-9tjqka]fl$/.test(key)) {
    return {
      category: HAND_RANK["flush"],
      kicker: 0,
      tiebreak: cardValue(key[0]),
      royalty: ROYALTIES[row]["flush"],
      label: key
    };
  }

  // Two pair: <top><second>  e.g. aakk, qq99
  if (/^[2-9tjqka]{4}$/.test(key) && key[0] === key[1] && key[2] === key[3] && key[0] !== key[2]) {
    const high = cardValue(key[0]);
    const low = cardValue(key[2]);
    return {
      category: HAND_RANK["two pair"],
      kicker: high,
      tiebreak: low,
      royalty: ROYALTIES[row]["two pair"],
      label: key
    };
  }

  // Quads: <rank><rank><rank><rank>  e.g. aaaa, 7777
  if (/^([2-9tjqka])\1{3}$/.test(key)) {
    return {
      category: HAND_RANK["quads"],
      kicker: cardValue(key[0]),
      tiebreak: 0,
      royalty: ROYALTIES[row]["quads"],
      label: key
    };
  }

  // Pair: <rank><rank>  e.g. qq, kk
  if (/^([2-9tjqka])\1$/.test(key)) {
    return {
      category: HAND_RANK["pair"],
      kicker: cardValue(key[0]),
      tiebreak: 0,
      royalty: 0,
      label: key
    };
  }

  // Trips: <rank><rank><rank>  e.g. aaa, 888
  if (/^([2-9tjqka])\1{2}$/.test(key)) {
    return {
      category: HAND_RANK["three"],
      kicker: cardValue(key[0]),
      tiebreak: 0,
      royalty: (row === "middle") ? ROYALTIES.middle["three"] : 0,
      label: key
    };
  }
 // High card: <rank>hc  e.g. ahc, khc, qhc
  if (/^[2-9tjqka]hc$/.test(key)) {
    return {
      category: HAND_RANK["high card"],
      kicker: 0,
      tiebreak: cardValue(key[0]),
      royalty: 0,
      label: key
    };
  }
  // Royal flush
  if (key === "royal" || key === "royal flush") {
    return {
      category: HAND_RANK["royal flush"],
      kicker: 0,
      tiebreak: 0,
      royalty: ROYALTIES[row]["royal flush"],
      label: key
    };
  }
 

  // Plain-name fallback (full house, flush, straight, two pair, pair, three, quads,
  // straight flush) — these work but tie with each other
  if (ROYALTIES[row][key] !== undefined) {
    return {
      category: HAND_RANK[key],
      kicker: 0,
      tiebreak: 0,
      royalty: ROYALTIES[row][key],
      label: key
    };
  }

  return { category: HAND_RANK["high card"], kicker: 0, tiebreak: 0, royalty: 0, label: "high card" };
}
// Takes an array of { front, middle, back } (each is a parsed row object)
// and returns { foul, royalties, net } where net is an array of numbers,
// one per player (positive = wins, negative = loses, sums to zero).
function settle(players) {
  const n = players.length;
  const fouls = [];
  const royalties = players.map(function (p) {
    const f = compareRow(p.front, p.middle) > 0 || compareRow(p.middle, p.back) > 0;
    fouls.push(f);
    return f ? 0 : (p.front.royalty + p.middle.royalty + p.back.royalty);
  });

  const net = new Array(n).fill(0);

  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const a = players[i], b = players[j];
      const aFoul = fouls[i], bFoul = fouls[j];

      if (aFoul && bFoul) continue;
            if (aFoul) {
        const pay = 6 + royalties[j];
        net[j] += pay; net[i] -= pay; continue;
      }
      if (bFoul) {
        const pay = 6 + royalties[i];
        net[i] += pay; net[j] -= pay; continue;
      }

      let aWins = 0, bWins = 0;
      ["front", "middle", "back"].forEach(function (row) {
        const c = compareRow(a[row], b[row]);
        if (c > 0) {
          net[i] += 1 + a[row].royalty - b[row].royalty;
          net[j] -= 1 + a[row].royalty - b[row].royalty;
          aWins++;
        } else if (c < 0) {
          net[j] += 1 + b[row].royalty - a[row].royalty;
          net[i] -= 1 + b[row].royalty - a[row].royalty;
          bWins++;
        }
      });

      if (aWins === 3) { net[i] += 3; net[j] -= 3; }
      if (bWins === 3) { net[j] += 3; net[i] -= 3; }
    }
  }

  return { fouls: fouls, royalties: royalties, net: net };
}

// Returns 1 if x > y, -1 if x < y, 0 if tie.
function compareRow(x, y) {
  if (x.category !== y.category) return x.category > y.category ? 1 : -1;
  if (x.kicker !== y.kicker) return x.kicker > y.kicker ? 1 : -1;
  if (x.tiebreak !== y.tiebreak) return x.tiebreak > y.tiebreak ? 1 : -1;
  return 0;
}
// When the button is clicked, save the names
saveBtn.addEventListener("click", function () {
  const data = { p1: p1Input.value, p2: p2Input.value,
                 p3: p3Input.value, p4: p4Input.value };
  localStorage.setItem("ofc-names", JSON.stringify(data));
  labelP1.textContent = data.p1 || "Player 1";
  labelP2.textContent = data.p2 || "Player 2";
  labelP3.textContent = data.p3 || "Player 3";
  labelP4.textContent = data.p4 || "Player 4";
  alert("Saved!");
    updateVisibleHands();

    
  });

const calcBtn = document.getElementById("calc-btn");

//start of calculate handler
calcBtn.addEventListener("click", function () {
  const fronts = document.querySelectorAll(".front");
  const middles = document.querySelectorAll(".middle");
  const backs = document.querySelectorAll(".back");

    // Only include players who entered at least one row
  const active = [];
  fronts.forEach(function (box, i) {
    if (busted[i] || box.value.trim() || middles[i].value.trim() || backs[i].value.trim()) {
      active.push(i);
    }
  });

   const players = active.map(function (i) {
    if (busted[i]) {
      return {
        front: parseRow("front", "aa"),
        middle: parseRow("middle", "hc"),
        back: parseRow("back", "hc")
      };
    }
    return {
      front: parseRow("front", fronts[i].value),
      middle: parseRow("middle", middles[i].value),
      back: parseRow("back", backs[i].value)
    };
  });
  const names = [
    p1Input.value || "Player 1",
    p2Input.value || "Player 2",
    p3Input.value || "Player 3",
    p4Input.value || "Player 4"
  ];
  const result = settle(players);
    // Save this hand to history
  const entry = {
    timestamp: new Date().toISOString(),
    players: active.map(function (idx, i) {
      return {
        name: names[idx],
        front: fronts[idx].value,
        middle: middles[idx].value,
        back: backs[idx].value,
        foul: result.fouls[i],
        royalties: result.royalties[i],
        net: result.net[i]
      };
    })
  };
  history.push(entry);
  localStorage.setItem("ofc-history", JSON.stringify(history));

 active.forEach(function (idx, i) {
    totals[idx] = (totals[idx] || 0) + result.net[i];
  });
  localStorage.setItem("ofc-totals", JSON.stringify(totals));


  let handHtml = "";
    players.forEach(function (p, i) {
    const idx = active[i];
    const foul = result.fouls[i] ? " <strong>FOUL</strong>" : "";
    handHtml += "<p>" + names[idx] + foul +
                ": net " + result.net[i] +
                " (royalties " + result.royalties[i] + ")</p>";
  });
  handScoresEl.innerHTML = handHtml;

 let totalHtml = "";
  active.forEach(function (idx, i) {
    totalHtml += "<p>" + names[idx] + ": " + totals[idx] + "</p>";
  });
  totalScoresEl.innerHTML = totalHtml;
});
//end of calculate handler

//start of reset totals 
resetBtn.addEventListener("click", function () {
  totals = totals.map(function () { return 0; });
  localStorage.setItem("ofc-totals", JSON.stringify(totals));
  handScoresEl.innerHTML = "";
  totalScoresEl.innerHTML = "";
  alert("Totals reset.");
    history = [];
  localStorage.setItem("ofc-history", JSON.stringify(history));
});

  themeSelect.addEventListener("change", function () {
  const theme = themeSelect.value;
  if (theme === "casino") {
    document.documentElement.removeAttribute("data-theme");
  } else {
    document.documentElement.setAttribute("data-theme", theme);
  }
  localStorage.setItem("ofc-theme", theme);
});
const savedTheme = localStorage.getItem("ofc-theme") || "casino";
themeSelect.value = savedTheme;
if (savedTheme !== "casino") {
  document.documentElement.setAttribute("data-theme", savedTheme);
}

function renderHistory() {
  if (history.length === 0) {
    historyListEl.innerHTML = "<p>No hands yet.</p>";
    return;
  }
  let html = "";
  history.slice().reverse().forEach(function (entry) {
    const time = new Date(entry.timestamp).toLocaleString();
    html += "<p><strong>" + time + "</strong></p>";
    entry.players.forEach(function (p) {
      const foul = p.foul ? " FOUL" : "";
      html += "<p>" + p.name + " (" + p.front + " / " + p.middle + " / " + p.back + ")" +
              foul + ": net " + p.net + ", royalties " + p.royalties + "</p>";
    });
  });
  historyListEl.innerHTML = html;
}
toggleHistoryBtn.addEventListener("click", function () {
  const hidden = historyListEl.style.display === "none";
  historyListEl.style.display = hidden ? "block" : "none";
  toggleHistoryBtn.textContent = hidden ? "Hide history" : "Show history";
  if (hidden) renderHistory();
});
exportCsvBtn.addEventListener("click", function () {
  if (history.length === 0) {
    alert("No hands to export.");
    return;
  }
  let csv = "timestamp,player,front,middle,back,foul,royalties,net\n";
  history.forEach(function (entry) {
    entry.players.forEach(function (p) {
      const row = [
        entry.timestamp,
        p.name,
        p.front,
        p.middle,
        p.back,
        p.foul ? "yes" : "no",
        p.royalties,
        p.net
      ];
      csv += row.map(function (v) {
        const s = String(v);
        return /[,"]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
      }).join(",") + "\n";
    });
  });

  const blob = new Blob([csv], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "ofc-history.csv";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
});
//hiding the players not playing
function updateVisibleHands() {
  const hands = [handP1, handP2, handP3, handP4];
  const inputs = [p1Input, p2Input, p3Input, p4Input];
  hands.forEach(function (hand, i) {
    hand.style.display = inputs[i].value.trim() ? "block" : "none";
  });
}
updateVisibleHands();
document.querySelectorAll(".bust-btn").forEach(function (btn) {
  btn.addEventListener("click", function () {
    const idx = Number(btn.getAttribute("data-player")) - 1;
    busted[idx] = !busted[idx];
    btn.textContent = busted[idx] ? "Busted" : "Bust";
    const seat = document.getElementById("hand-p" + (idx + 1));
    seat.querySelectorAll("input").forEach(function (input) {
      input.disabled = busted[idx];
      input.style.opacity = busted[idx] ? "0.4" : "1";
    });
  });
});
