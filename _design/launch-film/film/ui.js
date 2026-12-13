// Product UI builders. Markup is the mock reel's (Launch Showcase Paper.html), the
// mark is chaptos.com's own SVG; numbers follow one fictional club, Hilltop Robotics.
"use strict";
var PAL = ["lilac", "peach", "mint", "butter", "sky", "rose"];
var NAMES = ["Ana Ruiz","Dev Patel","Kenji Mori","Priya Shah","Jordan Lee","Maya Lin","Theo Grant","Sam Okafor","Lena Fischer","Omar Haddad","Chloe Martin","Ravi Iyer","Zoe Carter","Luis Mendoza","Hana Kim","Ethan Brooks","Aisha Bello","Noah Weiss","Isla Murphy","Mateo Rossi","Grace Wu","Leo Novak","Nadia Rahman","Owen Price","Sofia Alvarez","Ben Adler","Mira Joshi","Caleb Young","Yara Saleh","Finn O'Neil","Elena Petrova","Jamal Reed","Tara Singh","Hugo Laurent","Ivy Chen","Marcus Hill","Lila Torres","Arjun Nair","Rosa Diaz","Kai Tanaka","Freya Lund","Dante Cole"];
function ini(n) { return n.split(" ").map(function (p) { return p[0]; }).join("").slice(0, 2).toUpperCase(); }
function avv(i) { return "var(--" + PAL[i % PAL.length] + ")"; }
function ic(id, cls) { return '<svg class="ic' + (cls ? " " + cls : "") + '"><use href="#d-' + id + '"/></svg>'; }
function avatar(name, col, sm) { return '<span class="avatar' + (sm ? " avatar--sm" : "") + '" style="--av:var(--' + col + ')">' + ini(name) + "</span>"; }

// chaptos.com brand mark (viewBox 40×40): butter rounded rect, ink stroke, two eyes, a smile
function markSVG() {
  return '<svg viewBox="0 0 40 40" aria-hidden="true">' +
    '<rect class="m-rect" x="2.5" y="4.5" width="35" height="31" rx="9" fill="#FFE5A0" stroke="#26211B" stroke-width="2.4"/>' +
    '<path class="m-smile" d="M12 21.5c2.2 3.4 5 5 8.4 5 3.2 0 5.9-1.5 8-4.6" fill="none" stroke="#26211B" stroke-width="2.4" stroke-linecap="round" pathLength="1" stroke-dasharray="1 1"/>' +
    '<circle class="m-eye" cx="14.6" cy="16" r="1.9" fill="#26211B"/><circle class="m-eye" cx="25.4" cy="16" r="1.9" fill="#26211B"/></svg>';
}
var CURSOR_SVG = '<svg viewBox="0 0 24 24"><path d="M4 2.5v17.2l4.6-4.3 3 6.6 3.1-1.4-3-6.5 6.3-.3L4 2.5Z" fill="#26211B" stroke="#FFFCF6" stroke-width="1.6" stroke-linejoin="round"/></svg>';

function chrome(path) { return '<div class="chrome"><i></i><i></i><i></i><span>' + path + "</span></div>"; }

// ── dashboard (briefing) — mirrors the live site's hero card, Hilltop's numbers ──
function buildDashboard() {
  var r = 62, C = 2 * Math.PI * r;
  return '<div class="db">' +
    '<span class="date">TUE · OCT 13 · WEEK 8 OF FALL ’26</span>' +
    '<span class="hello">Good evening, Priya</span>' +
    '<div class="digest"><span class="pill t-lilac">✦ DIGEST</span><span>Two deadlines land this week, dues are 78% in, and one member just dropped below attendance standing.</span></div>' +
    '<div class="dial"><svg viewBox="0 0 150 150"><circle cx="75" cy="75" r="' + r + '" fill="none" stroke="var(--paper-3)" stroke-width="12"/>' +
      '<circle class="arc" cx="75" cy="75" r="' + r + '" fill="none" stroke="var(--mint-ink)" stroke-width="12" stroke-linecap="round" stroke-dasharray="' + C.toFixed(1) + '" stroke-dashoffset="' + C.toFixed(1) + '"/></svg><b>0</b><small>HEALTH</small></div>' +
    ['ATTENDANCE|92%|▲ 4.2|up', 'DUES IN|$2,325|of $3,000|', 'SERVICE|312 hrs|▲ 38|up', 'BALANCE|$4,812|net|'].map(function (m, i) {
      m = m.split("|"); return '<div class="meas" style="left:' + (40 + i * 296) + 'px"><span class="k">' + m[0] + "</span><b>" + m[1] + '</b><small class="' + m[3] + '">' + m[2] + "</small></div>";
    }).join("") +
    '<div class="na-h">Needs attention <span class="n">3</span></div>' +
    [['OVERDUE', 'peach', 'Submit the fall budget to the advisor', 'Due Oct 10 · Treasurer · 3 days late', 'Mark done'],
     ['DUES', 'butter', 'Maya Lin — $75 outstanding', '12 days past the Oct 1 date', 'Open profile'],
     ['REQUEST', 'sky', 'Reimbursement — $186.40, servo motors', 'Jordan Lee · waiting on a treasurer', 'Review']].map(function (n, i) {
      return '<div class="na" style="top:' + (428 + i * 100) + 'px"><span class="tag" style="background:var(--' + n[1] + '-soft);color:var(--' + n[1] + '-ink)">' + n[0] + '</span><span class="w"><b>' + n[2] + "</b><span>" + n[3] + '</span></span><span class="btn btn--soft btn--sm">' + n[4] + "</span></div>";
    }).join("") + "</div>";
}

// ── the six desk plates (mock markup, Hilltop story) ──
var PLATES = [
  { id: "p1", tc: "butter", path: "chaptos.app/hilltop/members", kick: "Members", head: [["One", "link."], ["You", "*approve."]], mk: "butter",
    html: function () {
      return '<div class="s1"><div class="charter"><span class="tape"></span><span class="badge on">HR</span><span class="k">Charter · No. 0417</span><h3>Hilltop Robotics</h3>' +
        '<div class="fld"><span class="k">Kind</span><div class="chips"><span class="chip on t-butter">Club</span><span class="chip">Team</span><span class="chip">Society</span><span class="chip">Council</span></div></div>' +
        '<div class="fld"><span class="k">Term</span><span class="v">Fall 2026 · Aug 24 – Dec 11</span></div>' +
        '<div class="fld"><span class="k">Keep track of</span><div class="chips"><span class="chip on t-mint">Attendance</span><span class="chip on t-peach">Dues</span><span class="chip on t-lilac">Events</span><span class="chip on t-sky">Tasks</span><span class="chip on t-rose">Minutes</span></div></div>' +
        '<span class="rubber" data-k="stamp">Chartered<small>Aug 24 · 2026</small></span></div>' +
        '<div class="side"><div class="ticket">' + ic("link") + '<span class="u">chaptos.app/join/hilltop-7k2q</span><button class="btn btn--sm" data-k="copy" style="--hs:var(--sky)">' + ic("copy") + '<span>Copy</span></button></div>' +
        '<div class="rq-h">Join requests <span class="n" data-k="rqn">0</span><span class="left" data-k="seats">3 seats left</span></div><ul class="reqs">' +
        [["Dev Patel", "dev.patel@hilltop.edu", "peach"], ["Kenji Mori", "kmori@hilltop.edu", "mint"], ["Priya Shah", "priya.s@hilltop.edu", "butter"]].map(function (r) {
          return '<li class="req">' + avatar(r[0], r[2]) + '<span class="who"><b>' + r[0] + "</b><span>" + r[1] + ' · via link</span></span><span class="acts"><button class="btn btn--soft btn--sm">Decline</button><button class="btn btn--sm" style="--hs:var(--mint)">Approve</button></span><span class="done">' + ic("check") + "On the roster</span></li>";
        }).join("") + '</ul><div class="roster"><span class="faces" data-k="faces">' +
        ["Ana Ruiz|lilac", "Omar Haddad|sky", "Hana Kim|rose", "Leo Novak|mint"].map(function (a) { a = a.split("|"); return avatar(a[0], a[1], 1); }).join("") +
        avatar("Dev Patel", "peach", 1) + avatar("Kenji Mori", "mint", 1) + avatar("Priya Shah", "butter", 1) +
        '</span><span class="k">On the roster</span><span class="n" data-k="rn">39<small>members</small></span></div></div></div>';
    } },
  { id: "p2", tc: "lilac", path: "chaptos.app/hilltop/timeline", kick: "Events", head: [["Add", "it", "once."], ["Everyone", "*sees", "*it."]], mk: "lilac",
    html: function () {
      var ev = { 6: ["Build night", "sky"], 10: ["Car wash", "mint"], 13: ["Build night", "sky"], 16: ["Game night", "peach"], 20: ["Build night", "sky"], 24: ["Regionals", "butter"], 27: ["Build night", "sky"] };
      var g = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"].map(function (d) { return '<span class="dh">' + d + "</span>"; }).join("");
      for (var b = 0; b < 4; b++) g += '<div class="d x"></div>';
      for (var d = 1; d <= 31; d++) g += '<div class="d' + (d === 13 ? " today" : "") + '" data-d="' + d + '"><span class="n">' + d + "</span>" + (ev[d] ? '<span class="tk t-' + ev[d][1] + '">' + ev[d][0] + "</span>" : "") + "</div>";
      return '<div class="s2"><div class="evf"><div class="hd">' + ic("plus") + 'New event</div>' +
        '<div class="fld"><span class="k">Title</span><span class="v" data-k="title"></span></div>' +
        '<div class="fld"><span class="k">When</span><span class="v" data-k="when"></span></div>' +
        '<div class="fld"><span class="k">Where</span><span class="v" data-k="where"></span></div>' +
        '<div class="fld"><span class="k">Kind</span><div class="chips" data-k="kind"><span class="chip t-lilac">Meeting</span><span class="chip t-peach">Social</span><span class="chip t-mint">Service</span><span class="chip t-sky">Build</span></div></div>' +
        '<div class="sw" data-k="att"><i></i>Take attendance</div><button class="btn" data-k="add">' + ic("cal") + 'Add to Timeline</button></div>' +
        '<div><div class="cal"><div class="cal-h"><b>October</b><span data-k="evn">2026 · 7 events</span></div><div class="cal-g">' + g + "</div></div>" +
        '<div class="upnext" data-k="up"><span class="dt"><small>THU</small><b>15</b></span><span class="w"><b>General Meeting</b><span>7:00 PM · Eng Hall 204 · attendance on</span></span><span class="pill t-lilac"><span class="dot"></span>Meeting</span></div></div></div>' +
        '<div class="toast" data-k="toast">' + ic("check") + "On the Timeline for all 42 members</div>";
    } },
  { id: "p3", tc: "mint", path: "chaptos.app/hilltop · check-in", kick: "Attendance", head: [["Roll", "call", "that"], ["*takes", "*itself."]], mk: "mint",
    html: function () {
      var EX = [18, 29];
      return '<div class="s3"><div><div class="band" data-k="band"><span class="live"></span><span class="t"><b data-k="bt">Check-in open · General Meeting</b><span>Thu Oct 15 · Eng Hall 204</span></span><span class="clock" data-k="clock">59:58</span><button class="btn btn--sm" data-k="close" style="--hs:var(--mint)">Close &amp; record</button></div>' +
        '<div class="count"><span class="big" data-k="n">0</span><span class="of">here of <b>40</b> expected<br><span style="color:var(--ink-3)">42 members · 2 excused</span></span></div>' +
        '<div class="meter" style="--mc:var(--mint-ink)"><i data-k="m"></i></div><div class="seats">' +
        NAMES.map(function (n, i) { return '<span class="seat' + (EX.indexOf(i) > -1 ? " ex" : "") + '" style="--av:' + avv(i) + '">' + ini(n) + "</span>"; }).join("") + "</div>" +
        '<div class="legend"><span><i style="background:var(--mint-ink)"></i>Here</span><span><i style="background:var(--butter)"></i>Excused</span><span><i style="border:1.5px dashed var(--line-2)"></i>Not yet</span></div></div>' +
        '<div class="phone" data-k="phone"><div class="ev"><b>General Meeting</b><span>Eng Hall 204 · open now</span></div><div class="who">Signed in as Jordan Lee</div><button class="here-btn" data-k="here">I’m here</button><div class="rcpt"><div class="tick">' + ic("check") + "</div><b>You’re checked in</b><span>7:02 PM · undo</span></div></div>" +
        '<span class="rubber" data-k="stamp">Recorded<small>38 of 40 · 95%</small></span></div>';
    } },
  { id: "p4", tc: "peach", path: "chaptos.app/hilltop/treasury", kick: "Treasury", head: [["Know", "who", "owes."], ["No", "*spreadsheet."]], mk: "peach",
    html: function () {
      return '<div class="s4"><div class="tr-top"><div class="bal"><span class="k">Balance</span><div class="v" data-k="bal">$4,812.50</div><span class="s">Fall 2026 · as of today</span></div>' +
        '<div class="dues"><span class="k">Fall dues · $75 each</span><div class="row"><b data-k="col">$2,325</b><span>of $3,000</span><span class="pct" data-k="pct">78%</span></div><div class="meter"><i data-k="dm"></i></div></div></div>' +
        '<div class="tr-body"><div class="led"><div class="led-h"><b>Ledger · October</b><button class="btn btn--sm" data-k="log" style="--hs:var(--mint)">' + ic("plus") + 'Log payment</button></div><div class="rows" data-k="rows" style="overflow:hidden"><div data-k="rin">' +
        '<div class="lrow nr" data-k="newrow"><span class="d">Oct 13</span><span class="w">Dues · Maya Lin</span><span class="pill t-mint">Dues</span><span class="a in">+$75.00</span></div>' +
        '<div class="lrow"><span class="d">Oct 7</span><span class="w">Arcadia Labs sponsorship</span><span class="pill t-sky">Sponsor</span><span class="a in">+$500.00</span></div>' +
        '<div class="lrow"><span class="d">Oct 5</span><span class="w">Servo motors × 6</span><span class="pill t-lilac">Parts</span><span class="a">−$186.40</span></div>' +
        '<div class="lrow"><span class="d">Oct 3</span><span class="w">Dues · Kenji Mori</span><span class="pill t-mint">Dues</span><span class="a in">+$75.00</span></div>' +
        '<div class="lrow"><span class="d">Oct 2</span><span class="w">Pizza · build night</span><span class="pill t-peach">Food</span><span class="a">−$64.18</span></div></div></div></div>' +
        '<div class="owes"><div class="led-h"><b>Who owes</b><span class="n" data-k="on">9</span></div>' +
        '<div class="ow" data-k="maya">' + avatar("Maya Lin", "rose", 1) + 'Maya Lin<span class="a">$75</span></div>' +
        ["Theo Grant|sky", "Sam Okafor|butter", "Lena Fischer|mint", "Omar Haddad|peach"].map(function (a) { a = a.split("|"); return '<div class="ow">' + avatar(a[0], a[1], 1) + a[0] + '<span class="a">$75</span></div>'; }).join("") +
        '<div class="ow more">+ 4 more</div></div></div>' +
        '<div class="scrim" data-k="scrim"></div><div class="sheet" data-k="sheet"><div class="grab"></div><div class="hd">' + ic("receipt") + 'Log a payment</div>' +
        '<div class="two"><div class="fld"><span class="k">From</span><span class="v" data-k="from"></span></div><div class="fld"><span class="k">Amount</span><span class="v mono" data-k="amt"></span></div></div>' +
        '<div class="fld"><span class="k">Category</span><div class="chips" data-k="cat"><span class="chip t-mint">Dues</span><span class="chip t-sky">Sponsor</span><span class="chip t-lilac">Parts</span><span class="chip t-peach">Food</span></div></div>' +
        '<button class="btn" data-k="save">' + ic("check") + "Save to ledger</button></div></div>";
    } },
  { id: "p5", tc: "sky", path: "chaptos.app/hilltop/chapter · minutes", kick: "Meetings", head: [["Minutes", "that"], ["*turn", "*into", "*work."]], mk: "sky",
    html: function () {
      var AG = [["Call to order", "7:02 PM, quorum met (38 of 40)."], ["Treasurer’s report", "Balance $4,887.50. Dues 80% in, Maya paid tonight."], ["Old business", "Servo order arrived. Drivetrain rebuild on track."], ["New business", "Spring showcase moving to Eng Hall, 120 seats."], ["Action items", null]];
      return '<div class="s5"><div class="tpls"><span class="tpl on">Weekly GM</span><span class="tpl">Exec board</span><span class="tpl">Election night</span><span class="k">Agenda templates</span></div>' +
        '<div class="pad"><div class="ph"><b>General Meeting</b><span>THU OCT 15 · 38 HERE</span></div><div class="ag">' +
        AG.map(function (a, i) { return '<h4><em>' + (i + 1) + ".</em>" + a[0] + "</h4>" + (a[1] ? '<p data-line="' + i + '"></p>' : ""); }).join("") +
        '<p class="ai" data-ai="0"><span class="box"></span><span class="tx"></span></p><p class="ai" data-ai="1"><span class="box"></span><span class="tx"></span></p></div></div>' +
        '<div class="tasks5"><span class="k">' + ic("box") + 'Became tasks</span>' +
        '<div class="tcard" data-k="t0" style="--r:1.6deg"><b>Book Eng Hall for the spring showcase</b><div class="m">' + avatar("Jordan Lee", "lilac", 1) + 'Jordan Lee<span class="pill t-peach">Fri Oct 16</span></div><span class="src">from General Meeting · Oct 15</span></div>' +
        '<div class="tcard" data-k="t1" style="--r:-1.4deg"><b>Post the regionals carpool sheet</b><div class="m">' + avatar("Ana Ruiz", "butter", 1) + 'Ana Ruiz<span class="pill t-sky">Mon Oct 19</span></div><span class="src">from General Meeting · Oct 15</span></div></div></div>';
    } },
  { id: "p6", tc: "rose", path: "chaptos.app/hilltop/tasks", kick: "Tasks · Roles", head: [["Roles", "hand"], ["out", "the", "*keys."]], mk: "rose",
    html: function () {
      var who = [[4, "2m"], [0, "1h"], [2, "3h"], [5, "5h"], [9, "now"], [11, "1d"]];
      return '<div class="s6"><div class="task6"><div class="ttl">Sign the regionals travel waiver</div><div class="meta"><span class="pill t-rose"><span class="dot"></span>Everyone · each</span><span class="pill t-butter">Due Fri Oct 23</span></div>' +
        '<div class="prog"><b data-k="tn">21</b><span>of 42 signed</span></div><div class="meter" style="--mc:var(--rose-ink)"><i data-k="tm"></i></div><div style="margin-top:10px">' +
        who.map(function (w) { return '<div class="mem">' + '<span class="avatar avatar--sm" style="--av:' + avv(w[0]) + '">' + ini(NAMES[w[0]]) + '</span><span class="nm">' + NAMES[w[0]] + '</span><span class="when">' + w[1] + '</span><span class="cb">' + ic("check") + "</span></div>"; }).join("") +
        '</div><div class="more">+ 36 more members, each with their own checkbox</div></div>' +
        '<div><div class="roles"><div class="hd">' + ic("key") + "Roles</div>" +
        '<div class="role"><div class="rt"><b>President</b><span class="slot"><span class="mchip">' + avatar("Ana Ruiz", "butter", 1) + 'Ana</span></span></div><div class="keys"><span class="key on">Everything</span></div></div>' +
        '<div class="role"><div class="rt"><b>Treasurer</b><span class="slot empty" data-k="tslot"></span></div><div class="keys" data-k="tkeys"><span class="key">' + ic("wallet") + 'Treasury</span><span class="key">' + ic("receipt") + 'Dues</span><span class="key">' + ic("send") + "Reminders</span></div></div>" +
        '<div class="role"><div class="rt"><b>Secretary</b><span class="slot"><span class="mchip">' + avatar("Kenji Mori", "mint", 1) + 'Kenji</span></span></div><div class="keys"><span class="key on">Minutes</span><span class="key on">Attendance</span></div></div>' +
        '<div class="role"><div class="rt"><b>Member</b><span class="slot" data-k="mslot"><span class="mchip" data-k="priya">' + avatar("Priya Shah", "peach", 1) + 'Priya</span><span class="k" data-k="mn">+38</span></span></div></div></div>' +
        '<div class="mininav"><span class="k">Priya’s sidebar</span><div class="mn">' + ic("home") + "Dashboard</div><div class=\"mn\">" + ic("timeline") + 'Timeline</div><div class="mn locked" data-k="tre">' + ic("wallet") + 'Treasury<svg class="ic lk" data-k="lk"><use href="#d-lock"/></svg></div></div></div></div>';
    } },
];
function buildPlate(p) {
  var w = el("div", "plate t-" + p.tc);
  w.innerHTML = '<div class="stage" style="--hs:var(--' + p.tc + ')">' + chrome(p.path) + '<div class="inner">' + p.html() + "</div></div>";
  w.q = function (k) { return w.querySelector('[data-k="' + k + '"]'); };
  return w;
}
