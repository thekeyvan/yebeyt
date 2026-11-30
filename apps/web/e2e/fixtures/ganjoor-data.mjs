// A tiny stand-in for ganjoor-data (raw.githubusercontent.com/ganjoor/ganjoor-data/<sha>/): the e2e server reads it through GANJOOR_DATA_URL.
// It has one category and one poem of Saadi's ghazals (not a bundled book); every other path is a 404.
import { createServer } from "node:http";

const verse = (order, position, text, couplet, summary) => ({ VOrder: order, Position: position, Text: text, CoupletIndex: couplet, ...(summary ? { CoupletSummary: summary } : {}) });

const files = {
  "/poets/saadi/divan/ghazals/_cat.json": {
    Id: 99,
    Title: "غزلیات",
    FullUrl: "/saadi/divan/ghazals",
    ChildCats: [],
    Poems: [
      { Id: 99001, Title: "غزل شمارهٔ ۱", FullUrl: "/saadi/divan/ghazals/sh1" },
      { Id: 99002, Title: "غزل شمارهٔ ۲", FullUrl: "/saadi/divan/ghazals/sh2" },
    ],
  },
  "/poets/saadi/divan/ghazals/sh1.json": {
    Id: 99001,
    Title: "غزل شمارهٔ ۱",
    FullUrl: "/saadi/divan/ghazals/sh1",
    PoemSummary: "هوش مصنوعی: شاعر از عشق می‌گوید.",
    Metre: { Rhythm: "فعولن فعولن (متقارب)" },
    Verses: [
      verse(1, "Right", "ای نسیم سحر آرامگه یار کجاست", 0, "هوش مصنوعی: منزل یار کجاست؟"),
      verse(2, "Left", "منزل آن مه عاشق کش عیار کجاست", 0),
      verse(3, "Right", "شب تار است و ره وادی ایمن در پیش", 1),
      verse(4, "Left", "آتش طور کجا موعد دیدار کجاست", 1),
    ],
  },
};

const port = Number(process.argv[2] ?? 4175);
createServer((request, response) => {
  const file = files[new URL(request.url ?? "/", "http://x").pathname];
  response.writeHead(file ? 200 : 404, { "content-type": "application/json" });
  response.end(JSON.stringify(file ?? {}));
}).listen(port, "127.0.0.1", () => console.log(`ganjoor-data fixtures on ${port}`));
