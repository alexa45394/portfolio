import { pageURL, escapeHTML, fetchJSON, fillIllos, visible, ROOT } from "../global.js";
import { bigHTML } from "../entries.js";

// ---------- drawings, interests, puzzles and games ----------

const entries = visible(await fetchJSON(ROOT + "lib/projects.json")).filter((p) => p.tier === "big");
for (const tab of ["art", "games"]) {
  const list = entries.filter((p) => p.tab === tab);
  if (!list.length) continue;
  document.querySelector(`#${tab}`).innerHTML = list.map(bigHTML).join("");
  document.querySelector(`#${tab}-section`).hidden = false;
}
fillIllos();
const want = decodeURIComponent(location.hash.slice(1));
if (want) requestAnimationFrame(() => document.getElementById(want === "art" || want === "games" ? want + "-section" : want)?.scrollIntoView());


// ---------- elsewhere ----------

const elsewhere = [
  ["build/", "Walkthroughs", "Step by step, how I'm building my projects."],
  ["meta/", "The making of this site", "Every commit to this site's code, charted. Originally a class lab."],
];
document.querySelector("#elsewhere").innerHTML = elsewhere
  .map(([path, name, line]) => `<li><a href="${pageURL(path)}">${name}</a><p>${line}</p></li>`)
  .join("");

// ---------- The Deduction ----------
// Version one is hand-written rules with scores. Once there's a small
// database of "Was I right?" answers, these become training labels for a
// learned model, and the rules become its baseline.

function read(key, fallback = "") {
  try {
    return sessionStorage[key] ?? fallback;
  } catch {
    return fallback;
  }
}

const VERDICTS = {
  recruiter: "A recruiter, between meetings, deciding whether to keep reading. You should.",
  engineer: "An engineer, checking whether there's real work behind the ink. There is.",
  artist: "A fellow artist, or someone who should have been working.",
  friend: "A friend, here because I sent you the link. Hello.",
  curious: "A curious wanderer. The best kind of visitor.",
};
const LABELS = { recruiter: "Recruiter", engineer: "Engineer", artist: "Artist", friend: "Friend", curious: "Just curious" };

function deduce() {
  const score = { recruiter: 0, engineer: 0, artist: 0, friend: 0, curious: 0 };
  const evidence = [];
  const add = (text, pts) => {
    evidence.push(text);
    for (const [k, v] of Object.entries(pts)) score[k] += v;
  };

  const ref = read("entryRef", "direct");
  if (/linkedin/.test(ref)) add("You arrived from LinkedIn.", { recruiter: 3 });
  else if (/github/.test(ref)) add("You arrived from GitHub.", { engineer: 3 });
  else if (/instagram|tiktok|twitter|x\.com|bsky|tumblr/.test(ref)) add("You came here from social media.", { artist: 2, friend: 1 });
  else if (/google|bing|duckduckgo/.test(ref)) add("You searched for me by name.", { recruiter: 1, curious: 1 });
  else add("You typed the address yourself, or someone handed it to you.", { friend: 2 });

  const now = new Date();
  const time = now.toLocaleTimeString("en", { hour: "numeric", minute: "2-digit" });
  const day = now.toLocaleDateString("en", { weekday: "long" });
  const h = now.getHours();
  const weekday = now.getDay() > 0 && now.getDay() < 6;
  if (weekday && h >= 9 && h < 17) add(`It's ${time} on a ${day}: working hours.`, { recruiter: 2, engineer: 1 });
  else if (h >= 23 || h < 5) add(`It's ${time}. Respectable people are asleep.`, { artist: 1, friend: 1, curious: 1 });
  else add(`It's ${time} on a ${day}, your own time.`, { friend: 1, curious: 1 });

  if (innerWidth < 700) add("You're reading this on a phone.", { friend: 1, curious: 1 });
  else add("You're at a proper screen.", { recruiter: 1, engineer: 1 });

  const stamps = Number(read("stampCount", 0));
  if (stamps >= 10) add(`You've pressed ${stamps} little ornaments into the paper.`, { artist: 3 });
  else if (stamps > 0) add(`You found out the paper does something when you click it (${stamps} ${stamps === 1 ? "time" : "times"}).`, { curious: 1, artist: 1 });
  else add("You haven't clicked the paper once.", { recruiter: 1 });

  if (document.documentElement.dataset.theme === "night") add("You're reading by night.", { engineer: 1, artist: 1 });

  const first = read("firstHover");
  const firstText = {
    Resume: ["The first thing your cursor went for was my resume.", { recruiter: 2 }],
    "Répertoire": ["You went for the projects first.", { engineer: 2 }],
    "Prélude": ["You wanted to know who I am before what I've made.", { friend: 2 }],
    Correspondence: ["You looked for a way to contact me first.", { recruiter: 1, friend: 1 }],
    Curiosities: ["You went straight for the odd stuff.", { curious: 3 }],
  }[first];
  if (firstText) add(...firstText);

  const pages = read("pagesVisited").split(",").filter(Boolean);
  if (pages.some((p) => /meta|build/.test(p))) add("You read the making-of notes.", { engineer: 2 });

  const who = Object.entries(score).sort((a, b) => b[1] - a[1])[0][0];
  return { who, evidence };
}

const box = document.querySelector("#deduction");
const { who, evidence } = deduce();

box.innerHTML = `
  <ol>${evidence.map((e) => `<li>${escapeHTML(e)}</li>`).join("")}</ol>
  <p class="muted small">From which I deduce:</p>
  <p class="verdict">${escapeHTML(VERDICTS[who])}</p>
  <div class="ask" id="ask">
    <span>Was I right?</span>
    <button type="button" class="text-button" data-answer="yes">Yes</button>
    <button type="button" class="text-button" data-answer="no">Not quite</button>
  </div>`;

function remember(actual) {
  try {
    const log = JSON.parse(localStorage.deductionLog || "[]");
    log.push({ guessed: who, actual, at: new Date().toISOString() });
    localStorage.deductionLog = JSON.stringify(log.slice(-20));
  } catch {}
}

const ask = box.querySelector("#ask");
ask.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  if (b.dataset.answer === "yes") {
    remember(who);
    ask.innerHTML = `<span>Elementary. Thank you.</span>`;
  } else if (b.dataset.answer === "no") {
    ask.innerHTML =
      `<span>Then who are you?</span>` +
      Object.entries(LABELS)
        .filter(([k]) => k !== who)
        .map(([k, v]) => `<button type="button" class="text-button" data-actual="${k}">${v}</button>`)
        .join("");
  } else if (b.dataset.actual) {
    remember(b.dataset.actual);
    ask.innerHTML = `<span>Noted. Answers like yours will train the next version of this.</span>`;
  }
});
