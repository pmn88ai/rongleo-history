/**
 * DÒNG CHẢY LỊCH SỬ — Phase 2 + Overlap Fix + Cluster + Density
 *
 * SETUP:
 * 1. npm install @supabase/supabase-js
 * 2. Điền CONFIG bên dưới
 * 3. Chạy SQL migration (cuối file)
 */

import { useState, useRef, useEffect, useCallback, useMemo } from "react";
import { createClient } from "@supabase/supabase-js";

// ============================================================
// CONFIG
// ============================================================
const CONFIG = {
  USER_ID: "RongLeo",
  APP_ID:  "timeline_lich_su",

  SUPABASE_URL:      "https://ejxummgrpimhvzrwatjr.supabase.co",
  SUPABASE_ANON_KEY: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVqeHVtbWdycGltaHZ6cndhdGpyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQ5MjgxMzcsImV4cCI6MjA5MDUwNDEzN30.uqDtqlTVfTlzYNkqj5HoPuXBgrbIBxcvbUuEFCYTWCE",

  AI_PROVIDER: "groq",
  AI_API_KEY:  "",

  // ZOOM LOGIC — chỉnh ở đây
  CLUSTER_THRESHOLD:    300,   // năm — span > 300 → bật cluster
  FULL_RENDER_THRESHOLD: 100,  // năm — span <= 100 → render tất cả
  IMPORTANCE_THRESHOLD:   3,   // khi zoom xa, chỉ render importance >= giá trị này
};

// SUPABASE INIT
let supabase = null;
if (CONFIG.SUPABASE_URL && CONFIG.SUPABASE_ANON_KEY) {
  supabase = createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_ANON_KEY);
}

// ============================================================
// KNOWN_ERAS
// ============================================================
const KNOWN_ERAS = {
  "bắc thuộc lần 1":[-111,-39],"hai bà trưng":[40,43],"bắc thuộc lần 2":[43,544],
  "nhà tiền lý":[544,602],"bắc thuộc lần 3":[602,905],"khúc thị":[905,938],
  "ngô quyền":[939,965],"nhà đinh":[968,980],"nhà tiền lê":[980,1009],
  "nhà lý":[1009,1225],"nhà trần":[1225,1400],"nhà hồ":[1400,1407],
  "bắc thuộc lần 4":[1407,1427],"nhà lê sơ":[1428,1527],"nhà mạc":[1527,1592],
  "nhà lê trung hưng":[1533,1789],"tây sơn":[1778,1802],"nhà nguyễn":[1802,1945],
  "việt nam độc lập":[1945,2025],"nhà tần":[-221,-206],"nhà hán":[-206,220],
  "tam quốc":[220,280],"nhà tấn":[265,420],"nam bắc triều":[420,589],
  "nhà tùy":[581,618],"nhà đường":[618,907],"ngũ đại thập quốc":[907,960],
  "nhà tống":[960,1279],"nhà nguyên":[1271,1368],"nhà minh":[1368,1644],
  "nhà thanh":[1644,1912],"ai cập cổ đại":[-3100,-30],"hy lạp cổ đại":[-800,-146],
  "đế chế la mã":[-27,476],"đế chế byzantine":[330,1453],
  "đế chế mông cổ":[1206,1368],"phục hưng":[1300,1600],
  "thế chiến 1":[1914,1918],"thế chiến 2":[1939,1945],"chiến tranh lạnh":[1947,1991],
};

// ============================================================
// SEED EVENTS
// ============================================================
const SEED_EVENTS = [
  {id:"vn1",title:"Nước Văn Lang — Hùng Vương",start_year:-2879,end_year:-258,region:"VN",tags:["huyền sử","triều đại"],importance:5,description:"18 đời Hùng Vương trị vì nước Văn Lang, thủ đô đặt tại Phong Châu (Phú Thọ ngày nay)."},
  {id:"vn2",title:"An Dương Vương — Nước Âu Lạc",start_year:-257,end_year:-207,region:"VN",tags:["triều đại"],importance:4,description:"Thục Phán lập nước Âu Lạc, xây thành Cổ Loa, tạo nỏ thần."},
  {id:"vn3",title:"Nhà Hán đô hộ Việt Nam",start_year:-111,end_year:40,region:"VN",tags:["bắc thuộc"],importance:5,description:"Nhà Hán thôn tính Nam Việt, bắt đầu thời kỳ Bắc thuộc lần thứ nhất."},
  {id:"vn4",title:"Khởi nghĩa Hai Bà Trưng",start_year:40,end_year:43,region:"VN",tags:["khởi nghĩa","chiến tranh"],importance:5,description:"Trưng Trắc và Trưng Nhị khởi nghĩa chống nhà Hán, giành độc lập trong 3 năm."},
  {id:"vn5",title:"Bà Triệu khởi nghĩa",start_year:248,end_year:248,region:"VN",tags:["khởi nghĩa"],importance:4,description:"Triệu Thị Trinh lãnh đạo khởi nghĩa chống nhà Ngô."},
  {id:"vn6",title:"Lý Bí — Nhà Tiền Lý",start_year:544,end_year:602,region:"VN",tags:["triều đại","khởi nghĩa"],importance:4,description:"Lý Bí đánh đuổi nhà Lương, lập nước Vạn Xuân."},
  {id:"vn7",title:"Ngô Quyền — Chiến thắng Bạch Đằng",start_year:938,end_year:938,region:"VN",tags:["chiến thắng","chiến tranh"],importance:5,description:"Ngô Quyền đánh tan quân Nam Hán trên sông Bạch Đằng, kết thúc 1000 năm Bắc thuộc."},
  {id:"vn8",title:"Nhà Đinh",start_year:968,end_year:980,region:"VN",tags:["triều đại"],importance:4,description:"Đinh Bộ Lĩnh dẹp loạn 12 sứ quân, lập nước Đại Cồ Việt."},
  {id:"vn9",title:"Lý Thái Tổ dời đô ra Thăng Long",start_year:1010,end_year:1010,region:"VN",tags:["sự kiện lớn"],importance:5,description:"Lý Công Uẩn dời đô từ Hoa Lư ra Đại La, đổi tên là Thăng Long, nay là Hà Nội."},
  {id:"vn10",title:"Nhà Lý",start_year:1009,end_year:1225,region:"VN",tags:["triều đại"],importance:5,description:"Nhà Lý 216 năm, xây dựng Văn Miếu, thống nhất đất nước."},
  {id:"vn11",title:"Lý Thường Kiệt — Sông Như Nguyệt",start_year:1077,end_year:1077,region:"VN",tags:["chiến thắng"],importance:5,description:"Lý Thường Kiệt đánh tan quân Tống tại sông Như Nguyệt."},
  {id:"vn12",title:"Nhà Trần",start_year:1225,end_year:1400,region:"VN",tags:["triều đại"],importance:5,description:"Nhà Trần ba lần đánh bại đội quân Mông Cổ hùng mạnh nhất thế giới."},
  {id:"vn13",title:"Lê Lợi — Khởi nghĩa Lam Sơn",start_year:1418,end_year:1427,region:"VN",tags:["khởi nghĩa","chiến tranh"],importance:5,description:"Lê Lợi lãnh đạo 10 năm kháng chiến chống nhà Minh."},
  {id:"vn14",title:"Nguyễn Huệ — Đại phá quân Thanh",start_year:1789,end_year:1789,region:"VN",tags:["chiến thắng"],importance:5,description:"Nguyễn Huệ (Quang Trung) đại phá 20 vạn quân Thanh trong 5 ngày Tết Kỷ Dậu."},
  {id:"vn15",title:"Tuyên ngôn Độc lập 2/9/1945",start_year:1945,end_year:1945,region:"VN",tags:["sự kiện lớn"],importance:5,description:"Hồ Chí Minh đọc Tuyên ngôn Độc lập tại Quảng trường Ba Đình."},
  {id:"vn16",title:"Chiến thắng Điện Biên Phủ",start_year:1954,end_year:1954,region:"VN",tags:["chiến thắng","chiến tranh"],importance:5,description:"Quân đội Việt Nam tiêu diệt cứ điểm Điện Biên Phủ."},
  {id:"vn17",title:"Thống nhất đất nước",start_year:1975,end_year:1975,region:"VN",tags:["sự kiện lớn"],importance:5,description:"30/4/1975, Sài Gòn giải phóng, đất nước thống nhất sau 30 năm chiến tranh."},
  {id:"cn1",title:"Tần Thủy Hoàng thống nhất Trung Hoa",start_year:-221,end_year:-221,region:"CN",tags:["sự kiện lớn"],importance:5,description:"Tần Vương Chính thôn tính 6 nước, lập ra đế chế đầu tiên."},
  {id:"cn2",title:"Nhà Hán",start_year:-206,end_year:220,region:"CN",tags:["triều đại"],importance:5,description:"Nhà Hán kéo dài hơn 400 năm, mở rộng Con đường tơ lụa."},
  {id:"cn3",title:"Trận Xích Bích",start_year:208,end_year:208,region:"CN",tags:["chiến tranh"],importance:4,description:"Liên minh Lưu Bị — Tôn Quyền đánh tan Tào Tháo, mở ra thời Tam Quốc."},
  {id:"cn4",title:"Tam Quốc",start_year:220,end_year:280,region:"CN",tags:["triều đại","chiến tranh"],importance:5,description:"Ba nước Ngụy, Thục, Ngô tranh hùng — giai đoạn nổi tiếng nhất lịch sử Trung Hoa."},
  {id:"cn5",title:"Nhà Đường",start_year:618,end_year:907,region:"CN",tags:["triều đại"],importance:5,description:"Nhà Đường là đỉnh cao văn minh Trung Hoa."},
  {id:"cn6",title:"Đế chế Mông Cổ",start_year:1206,end_year:1368,region:"CN",tags:["triều đại","chiến tranh"],importance:5,description:"Thành Cát Tư Hãn lập đế chế lớn nhất lịch sử."},
  {id:"cn7",title:"Nhà Minh",start_year:1368,end_year:1644,region:"CN",tags:["triều đại"],importance:4,description:"Nhà Minh xây Tử Cấm Thành, cử Trịnh Hòa đi thám hiểm 7 lần."},
  {id:"cn8",title:"Nhà Thanh",start_year:1644,end_year:1912,region:"CN",tags:["triều đại"],importance:4,description:"Triều đại Mãn Châu cuối cùng của Trung Hoa."},
  {id:"cn9",title:"CHND Trung Hoa thành lập",start_year:1949,end_year:1949,region:"CN",tags:["sự kiện lớn"],importance:5,description:"Mao Trạch Đông tuyên bố thành lập CHND Trung Hoa ngày 1/10/1949."},
  {id:"w1",title:"Kim tự tháp Giza",start_year:-2560,end_year:-2540,region:"WORLD",tags:["văn minh"],importance:4,description:"Kim tự tháp lớn Giza — kỳ quan duy nhất còn tồn tại."},
  {id:"w2",title:"Alexandre Đại đế chinh phục",start_year:-334,end_year:-323,region:"WORLD",tags:["chiến tranh"],importance:5,description:"Alexandre chinh phục từ Hy Lạp đến Ấn Độ."},
  {id:"w3",title:"Đế chế La Mã",start_year:-27,end_year:476,region:"WORLD",tags:["triều đại"],importance:5,description:"Đế chế La Mã thống trị châu Âu và Địa Trung Hải 500 năm."},
  {id:"w4",title:"Hồi giáo ra đời",start_year:610,end_year:632,region:"WORLD",tags:["tôn giáo"],importance:5,description:"Muhammad nhận Thiên Khải, khai sinh Hồi giáo."},
  {id:"w5",title:"Thập Tự Chinh",start_year:1096,end_year:1291,region:"WORLD",tags:["chiến tranh","tôn giáo"],importance:4,description:"8 cuộc Thập Tự Chinh giữa Kitô giáo và Hồi giáo ở Thánh địa Jerusalem."},
  {id:"w6",title:"Dịch Hạch Đen",start_year:1347,end_year:1351,region:"WORLD",tags:["thiên tai"],importance:5,description:"Dịch hạch giết chết 1/3 dân số châu Âu."},
  {id:"w7",title:"Columbus khám phá châu Mỹ",start_year:1492,end_year:1492,region:"WORLD",tags:["khám phá"],importance:5,description:"Columbus đặt chân lên châu Mỹ, mở ra kỷ nguyên thực dân hóa."},
  {id:"w8",title:"Cách mạng Công nghiệp",start_year:1760,end_year:1840,region:"WORLD",tags:["văn minh"],importance:5,description:"Anh dẫn đầu cách mạng công nghiệp."},
  {id:"w9",title:"Cách mạng Pháp",start_year:1789,end_year:1799,region:"WORLD",tags:["cách mạng"],importance:5,description:"Lật đổ chế độ phong kiến — Tự do, Bình đẳng, Bác ái."},
  {id:"w10",title:"Thế chiến thứ nhất",start_year:1914,end_year:1918,region:"WORLD",tags:["chiến tranh"],importance:5,description:"Chiến tranh thế giới lần I giết chết 20 triệu người."},
  {id:"w11",title:"Cách mạng Tháng Mười Nga",start_year:1917,end_year:1917,region:"WORLD",tags:["cách mạng"],importance:5,description:"Lenin lãnh đạo cách mạng Bolshevik, lập ra Liên Xô."},
  {id:"w12",title:"Thế chiến thứ hai",start_year:1939,end_year:1945,region:"WORLD",tags:["chiến tranh"],importance:5,description:"Chiến tranh thế giới lần II — 70-85 triệu người thiệt mạng."},
  {id:"w13",title:"Người đầu tiên lên Mặt Trăng",start_year:1969,end_year:1969,region:"WORLD",tags:["khoa học"],importance:5,description:"Neil Armstrong đặt chân lên Mặt Trăng ngày 20/7/1969, Apollo 11."},
  {id:"w14",title:"Liên Xô sụp đổ",start_year:1991,end_year:1991,region:"WORLD",tags:["sự kiện lớn"],importance:5,description:"Liên Xô giải thể ngày 25/12/1991, kết thúc Chiến tranh Lạnh."},
  {id:"w15",title:"World Wide Web ra đời",start_year:1991,end_year:1991,region:"WORLD",tags:["khoa học"],importance:5,description:"Tim Berners-Lee phát minh World Wide Web."},
];

const RC = {
  VN:    {label:"Việt Nam",    color:"#4ade80", bg:"rgba(74,222,128,.07)"},
  CN:    {label:"Trung Quốc", color:"#f87171", bg:"rgba(248,113,113,.07)"},
  WORLD: {label:"Thế giới",   color:"#facc15", bg:"rgba(250,204,21,.07)"},
};
const TAG_COLORS = {
  "chiến tranh":"#ef4444","khởi nghĩa":"#f97316","triều đại":"#a78bfa",
  "sự kiện lớn":"#38bdf8","chiến thắng":"#4ade80","tôn giáo":"#fb923c",
  "văn minh":"#e879f9","khoa học":"#67e8f9","cách mạng":"#fbbf24",
  "khám phá":"#34d399","thiên tai":"#94a3b8","huyền sử":"#c4b5fd","bắc thuộc":"#f43f5e",
};

const LS_KEY = "tls_ue_fallback";
const CW = 4000;
const LANE_H  = 32;   // DYNAMIC REGION HEIGHT — height mỗi lane
const LANE_G  = 5;    // gap giữa lanes
const RLH     = 32;   // region label height
const RANGE_H = 22;
const POINT_R = 7;
const HEADER_H = 48;

const fmt = y => y < 0 ? `${Math.abs(Math.round(y))} TCN` : `${Math.round(y)}`;
const nanoid = () => "u_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2,7);

// ============================================================
// LANE ASSIGNMENT — greedy, chuẩn không overlap
// ============================================================
/**
 * Overlap rule: A overlap B nếu A.start <= B.end && A.end >= B.start
 * Mỗi event đặt vào lane đầu tiên không overlap với event cuối của lane đó.
 * Sort stable theo start_year + id để đảm bảo deterministic.
 */
function assignLanes(events) {
  const sorted = [...events].sort((a, b) =>
    a.start_year - b.start_year || (a.id < b.id ? -1 : 1)
  );
  // laneEnds[i] = end_year của event cuối cùng trong lane i
  const laneEnds = [];
  return sorted.map(ev => {
    const evEnd = ev.end_year ?? ev.start_year;
    // LANE ASSIGNMENT: tìm lane đầu tiên không overlap
    // Không overlap khi: lane.lastEnd < ev.start_year
    // (dùng buffer 1 năm để tránh event liền kề dính nhau)
    let lane = laneEnds.findIndex(end => end < ev.start_year - 1);
    if (lane === -1) {
      lane = laneEnds.length;
      laneEnds.push(evEnd);
    } else {
      laneEnds[lane] = evEnd;
    }
    return { ...ev, lane };
  });
}

// ============================================================
// CLUSTER LOGIC
// ============================================================
/**
 * Gom events vào buckets theo thời gian khi zoom xa.
 * bucketSize = span / 40 — tự động điều chỉnh theo zoom level.
 * Mỗi bucket: { bucketYear (center), count, events[], region }
 */
function clusterEvents(events, vrStart, vrEnd) {
  const span = vrEnd - vrStart;
  const bucketSize = Math.max(span / 40, 5); // ít nhất 5 năm/bucket
  const buckets = new Map();

  for (const ev of events) {
    const key = Math.floor(ev.start_year / bucketSize);
    if (!buckets.has(key)) {
      buckets.set(key, {
        id:         `cluster_${key}_${ev.region}`,
        bucketYear: key * bucketSize + bucketSize / 2,
        startYear:  key * bucketSize,
        endYear:    (key + 1) * bucketSize,
        count:      0,
        events:     [],
        region:     ev.region,
        maxImportance: 0,
      });
    }
    const b = buckets.get(key);
    b.count++;
    b.events.push(ev);
    b.maxImportance = Math.max(b.maxImportance, ev.importance || 3);
  }
  return [...buckets.values()].sort((a, b) => a.bucketYear - b.bucketYear);
}

// ============================================================
// NORMALIZE + VALIDATE
// ============================================================
function normalizeEvent(raw, index) {
  if (!raw.title || raw.start_year === undefined || raw.start_year === null)
    throw new Error(`Sự kiện #${index+1} thiếu "title" hoặc "start_year"`);
  const sy = Number(raw.start_year);
  if (!isFinite(sy)) throw new Error(`Sự kiện #${index+1}: start_year không hợp lệ`);
  const ey = raw.end_year != null && raw.end_year !== "" ? Number(raw.end_year) : null;
  if (ey !== null && !isFinite(ey)) throw new Error(`Sự kiện #${index+1}: end_year không hợp lệ`);
  if (ey !== null && ey < sy) throw new Error(`Sự kiện #${index+1} "${raw.title}": end_year (${ey}) < start_year (${sy})`);
  return {
    id:          String(raw.id || nanoid()),
    title:       String(raw.title).trim(),
    start_year:  sy,
    end_year:    ey,
    region:      ["VN","CN","WORLD"].includes(raw.region) ? raw.region : "WORLD",
    tags:        Array.isArray(raw.tags) ? raw.tags.map(String) : [],
    importance:  Math.min(5, Math.max(1, Number(raw.importance) || 3)),
    description: String(raw.description || "").trim(),
  };
}

function eventsAreEqual(a, b) {
  return a.title === b.title && a.start_year === b.start_year &&
    a.end_year === b.end_year && a.region === b.region;
}

// ============================================================
// SUPABASE DATA LAYER
// ============================================================
async function sbLoad() {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from("events").select("*")
    .eq("id_user", CONFIG.USER_ID).eq("id_app", CONFIG.APP_ID)
    .order("start_year", { ascending: true });
  if (error) { console.warn("[Supabase] Load:", error.message); return null; }
  return data;
}
async function sbInsert(ev) {
  if (!supabase) return null;
  const { error } = await supabase.from("events").insert({
    id: ev.id, id_user: CONFIG.USER_ID, id_app: CONFIG.APP_ID,
    title: ev.title, start_year: ev.start_year, end_year: ev.end_year,
    region: ev.region, tags: ev.tags, importance: ev.importance, description: ev.description,
  });
  if (error) { console.warn("[Supabase] Insert:", error.message); return null; }
  return true;
}
async function sbUpsert(evs) {
  if (!supabase) return null;
  const rows = evs.map(ev => ({
    id: ev.id, id_user: CONFIG.USER_ID, id_app: CONFIG.APP_ID,
    title: ev.title, start_year: ev.start_year, end_year: ev.end_year,
    region: ev.region, tags: ev.tags, importance: ev.importance, description: ev.description,
  }));
  const { error } = await supabase.from("events").upsert(rows, { onConflict: "id" });
  if (error) { console.warn("[Supabase] Upsert:", error.message); return null; }
  return true;
}
async function sbDelete(id) {
  if (!supabase) return null;
  const { error } = await supabase.from("events").delete()
    .eq("id", id).eq("id_user", CONFIG.USER_ID).eq("id_app", CONFIG.APP_ID);
  if (error) { console.warn("[Supabase] Delete:", error.message); return null; }
  return true;
}
function lsLoad() { try { return JSON.parse(localStorage.getItem(LS_KEY) || "[]"); } catch { return []; } }
function lsSave(evs) { try { localStorage.setItem(LS_KEY, JSON.stringify(evs)); } catch {} }

// AI READY — placeholder Phase 3
async function aiSearch(query, allEvents) { // eslint-disable-line
  // TODO Phase 3: KNOWN_ERAS match → bypass AI; nếu không → Groq parse intent → query → summarize
  console.log("[AI Search] Placeholder. Query:", query);
  return null;
}

// ============================================================
// MAIN APP
// ============================================================
export default function App() {
  const sysDark = typeof window !== "undefined" && window.matchMedia("(prefers-color-scheme: dark)").matches;
  const [dark, setDark] = useState(() => {
    try { const s = localStorage.getItem("tls_theme"); return s ? s === "dark" : sysDark; } catch { return true; }
  });
  useEffect(() => { try { localStorage.setItem("tls_theme", dark ? "dark" : "light"); } catch {} }, [dark]);

  const [regions, setRegions]   = useState(["VN","CN","WORLD"]);
  const [tags, setTags]         = useState([]);
  const [selEv, setSelEv]       = useState(null);
  const [selCluster, setSelCluster] = useState(null);
  const [showFilter, setShowFilter] = useState(false);
  const [showAdd, setShowAdd]   = useState(false);
  const [showIO, setShowIO]     = useState(false);
  const [userEvs, setUserEvs]   = useState([]);
  const [loading, setLoading]   = useState(true);
  const [usingFallback, setUsingFallback] = useState(false);
  const [search, setSearch]     = useState("");
  const [vr, setVr]             = useState({ start: -300, end: 2025 });
  const [toast, setToast]       = useState(null);
  const [deleteConfirm, setDeleteConfirm] = useState("");

  const showT = (msg, type="ok") => { setToast({ msg, type }); setTimeout(() => setToast(null), 3500); };

  // SUPABASE LOAD
  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const data = await sbLoad();
      if (data !== null) {
        setUserEvs(data.map((r,i) => normalizeEvent(r, i)));
        setUsingFallback(false);
        lsSave(data);
      } else throw new Error("null");
    } catch {
      setUserEvs(lsLoad());
      setUsingFallback(true);
    } finally { setLoading(false); }
  }, []);

  useEffect(() => {
    loadData();
    const onFocus = () => loadData();
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [loadData]);

  // ADD
  const addEvent = async (ev) => {
    const newEv = { ...ev, id: nanoid() };
    try {
      const ok = await sbInsert(newEv);
      if (!ok) throw new Error();
      setUserEvs(prev => { const next = [...prev, newEv]; lsSave(next); return next; });
      showT("Đã thêm: " + newEv.title);
    } catch {
      setUserEvs(prev => { const next = [...prev, newEv]; lsSave(next); return next; });
      showT("Đã thêm (offline): " + newEv.title, "warn");
    }
  };

  // DELETE
  const deleteEvent = async (id) => {
    try {
      const ok = await sbDelete(id);
      if (!ok) throw new Error();
      setUserEvs(prev => { const next = prev.filter(e => e.id !== id); lsSave(next); return next; });
      showT("Đã xóa sự kiện");
    } catch {
      setUserEvs(prev => { const next = prev.filter(e => e.id !== id); lsSave(next); return next; });
      showT("Đã xóa (offline)");
    }
  };

  // IMPORT
  const doImport = e => {
    const file = e.target.files?.[0]; if (!file) return;
    const reader = new FileReader();
    reader.onload = async ev => {
      try {
        const parsed = JSON.parse(ev.target.result);
        const raw = Array.isArray(parsed) ? parsed : (Array.isArray(parsed.events) ? parsed.events : null);
        if (!raw) throw new Error('Không tìm thấy trường "events"');
        const normalized = raw.map((x,i) => normalizeEvent(x,i));
        const existingMap = new Map(userEvs.map(e => [e.id, e]));
        const toInsert=[], toUpdate=[], newEvs=[];
        let dupCount=0;
        for (const inc of normalized) {
          const exist = existingMap.get(inc.id);
          if (!exist) { toInsert.push(inc); newEvs.push(inc); }
          else if (eventsAreEqual(exist, inc)) { toUpdate.push(inc); }
          else { const r = { ...inc, id: nanoid() }; toInsert.push(r); newEvs.push(r); dupCount++; }
        }
        try { if ([...toInsert,...toUpdate].length > 0) await sbUpsert([...toInsert,...toUpdate]); } catch {}
        setUserEvs(prev => {
          const map = new Map(prev.map(e => [e.id, e]));
          for (const u of toUpdate) map.set(u.id, u);
          for (const n of newEvs)   map.set(n.id, n);
          const next = [...map.values()]; lsSave(next); return next;
        });
        showT(`Nhập xong: ${newEvs.length} mới${toUpdate.length?`, ${toUpdate.length} cập nhật`:""}${dupCount?` (${dupCount} ID trùng → tạo mới)`:""}`);
        setShowIO(false);
      } catch(err) { showT("Lỗi: " + err.message, "err"); }
    };
    reader.readAsText(file); e.target.value="";
  };

  // EXPORT
  const doExport = () => {
    const payload = { version:"1.0", exported_at:new Date().toISOString(), total_events:userEvs.length, app:CONFIG.APP_ID, events:userEvs };
    const blob = new Blob([JSON.stringify(payload,null,2)], { type:"application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href=url; a.download=`timeline-${new Date().toISOString().slice(0,10)}.json`; a.click();
    URL.revokeObjectURL(url);
    showT(`Đã xuất ${userEvs.length} sự kiện`);
  };

  // DELETE ALL
  const doDeleteAll = async () => {
    if (deleteConfirm !== "XÓA") return;
    try {
      if (supabase) { await supabase.from("events").delete().eq("id_user",CONFIG.USER_ID).eq("id_app",CONFIG.APP_ID); }
    } catch {}
    setUserEvs([]); lsSave([]);
    setDeleteConfirm(""); showT("Đã xóa toàn bộ sự kiện cá nhân"); setShowIO(false);
  };

  // DRAG
  const drag = useRef({ on:false, x:0, r:{start:0,end:0} });
  const onMD = e => { if (e.target.closest(".eh")) return; drag.current={ on:true, x:e.clientX, r:{...vr} }; };
  const onMM = useCallback(e => {
    if (!drag.current.on) return;
    const ypp = (drag.current.r.end - drag.current.r.start) / CW;
    setVr({ start: drag.current.r.start - (e.clientX - drag.current.x) * ypp, end: drag.current.r.end - (e.clientX - drag.current.x) * ypp });
  }, []);
  const onMU = () => { drag.current.on = false; };
  useEffect(() => {
    window.addEventListener("mousemove", onMM); window.addEventListener("mouseup", onMU);
    return () => { window.removeEventListener("mousemove", onMM); window.removeEventListener("mouseup", onMU); };
  }, [onMM]);

  const touch = useRef(null);
  const onTS = e => { touch.current = { x: e.touches[0].clientX, r: { ...vr } }; };
  const onTM = e => {
    if (!touch.current) return;
    const ypp = (touch.current.r.end - touch.current.r.start) / CW;
    setVr({ start: touch.current.r.start - (e.touches[0].clientX - touch.current.x) * ypp, end: touch.current.r.end - (e.touches[0].clientX - touch.current.x) * ypp });
  };

  const sc = useCallback(y => ((y - vr.start) / (vr.end - vr.start)) * CW, [vr]);
  const span = vr.end - vr.start;

  // ZOOM LOGIC
  const zoomTo = useCallback(s => {
    const c = (vr.start + vr.end) / 2;
    const clamped = Math.max(10, Math.min(6000, s));
    setVr({ start: c - clamped/2, end: c + clamped/2 });
  }, [vr]);
  const zoomBy = useCallback(f => zoomTo(span * f), [span, zoomTo]);
  const jumpToEra = useCallback(name => {
    const m = KNOWN_ERAS[name.toLowerCase()]; if (!m) return;
    const pad = Math.max((m[1]-m[0])*.2, 20);
    setVr({ start: m[0]-pad, end: m[1]+pad });
  }, []);

  // Click cluster → zoom vào bucket đó
  const zoomToCluster = useCallback((cluster) => {
    const pad = Math.max((cluster.endYear - cluster.startYear) * .15, 5);
    setVr({ start: cluster.startYear - pad, end: cluster.endYear + pad });
    setSelCluster(null);
  }, []);

  const all = useMemo(() => [...SEED_EVENTS, ...userEvs], [userEvs]);

  const filtered = useMemo(() => {
    let e = all.filter(x => regions.includes(x.region));
    if (tags.length) e = e.filter(x => x.tags?.some(t => tags.includes(t)));
    if (search.trim()) { const q = search.toLowerCase(); e = e.filter(x => x.title.toLowerCase().includes(q) || x.description?.toLowerCase().includes(q)); }
    return e;
  }, [all, regions, tags, search]);

  useEffect(() => {
    if (!search.trim() || filtered.length === 0) return;
    const ys = filtered.flatMap(e => [e.start_year, e.end_year ?? e.start_year]);
    const mn = Math.min(...ys), mx = Math.max(...ys);
    const s = Math.min((mx - mn) * 1.3 + 60, 500);
    setVr({ start: (mn+mx)/2 - s/2, end: (mn+mx)/2 + s/2 });
  }, [search]); // eslint-disable-line

  // ZOOM LOGIC — quyết định render mode
  const isClusterMode   = span > CONFIG.CLUSTER_THRESHOLD;
  const isFullRender    = span <= CONFIG.FULL_RENDER_THRESHOLD;

  // IMPORTANCE FILTER — zoom xa thì lọc importance
  const visibleFiltered = useMemo(() => {
    if (isFullRender) return filtered; // render tất cả
    if (isClusterMode) return filtered.filter(e => (e.importance||3) >= CONFIG.IMPORTANCE_THRESHOLD);
    // vùng giữa (100-300 năm): lọc nhẹ importance >= 2
    return filtered.filter(e => (e.importance||3) >= 2);
  }, [filtered, isClusterMode, isFullRender]);

  // CLUSTER per region khi zoom xa
  const clustersByRegion = useMemo(() => {
    if (!isClusterMode) return {};
    const result = {};
    for (const r of ["VN","CN","WORLD"]) {
      result[r] = clusterEvents(visibleFiltered.filter(e => e.region === r), vr.start, vr.end);
    }
    return result;
  }, [visibleFiltered, isClusterMode, vr.start, vr.end]);

  // LANE ASSIGNMENT per region khi không cluster
  const lanesByRegion = useMemo(() => {
    if (isClusterMode) return {};
    const result = {};
    for (const r of ["VN","CN","WORLD"]) {
      result[r] = assignLanes(visibleFiltered.filter(e => e.region === r));
    }
    return result;
  }, [visibleFiltered, isClusterMode]);

  const maxLanes = useMemo(() => {
    const c = {};
    for (const r of ["VN","CN","WORLD"]) {
      c[r] = isClusterMode
        ? 1  // cluster mode = 1 lane
        : Math.max(1, ...(lanesByRegion[r]?.map(e => e.lane + 1) || [1]));
    }
    return c;
  }, [lanesByRegion, isClusterMode]);

  // DYNAMIC REGION HEIGHT — height = số lanes * laneHeight
  const regionOffsets = useMemo(() => {
    const o = {}; let y = HEADER_H + 8;
    for (const r of ["VN","CN","WORLD"]) {
      o[r] = y;
      if (regions.includes(r)) {
        const laneCount = maxLanes[r] || 1;
        y += RLH + laneCount * (LANE_H + LANE_G) + 12;
      }
    }
    return o;
  }, [maxLanes, regions]);

  const totalH = useMemo(() => {
    let h = HEADER_H + 8;
    for (const r of ["VN","CN","WORLD"]) {
      if (!regions.includes(r)) continue;
      h += RLH + (maxLanes[r]||1) * (LANE_H + LANE_G) + 12;
    }
    return Math.max(h + 24, 400);
  }, [maxLanes, regions]);

  const ticks = useMemo(() => {
    const step = span > 1500 ? 500 : span > 500 ? 100 : span > 150 ? 50 : span > 50 ? 10 : 5;
    const t = [], first = Math.ceil(vr.start / step) * step;
    for (let y = first; y <= vr.end; y += step) t.push(y);
    return t;
  }, [vr, span]);

  const bg=dark?"#080f0b":"#f0fdf4", sf=dark?"#0e1a13":"#ffffff", bd=dark?"#1a3a26":"#d1fae5";
  const tx=dark?"#dff7ec":"#052e16", mu=dark?"#5a8a70":"#4a7060", ac="#2effa8";
  const IS={ background:dark?"#060e09":"#f8fffe", border:`1px solid ${bd}`, borderRadius:8, padding:"9px 12px", color:tx, fontSize:14, boxSizing:"border-box", fontFamily:"inherit", width:"100%" };
  const LS={ fontSize:12, color:mu, marginBottom:4, display:"block" };
  const BS=(on,col)=>({ border:`1.5px solid ${on?col:bd}`, background:on?col+"22":"transparent", color:on?col:mu, borderRadius:8, padding:"5px 12px", cursor:"pointer", fontSize:13, fontFamily:"inherit" });

  return (
    <div style={{ background:bg, color:tx, minHeight:"100vh", fontFamily:"'Be Vietnam Pro','Segoe UI',sans-serif" }}>
      <style>{`@import url('https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@300;400;500;600;700&display=swap');
.eh{cursor:pointer;}.eh:hover{opacity:.72;}.sb::-webkit-scrollbar{display:none;}*{-webkit-tap-highlight-color:transparent;box-sizing:border-box;}`}</style>

      {/* TOPBAR */}
      <div style={{ background:sf, borderBottom:`1px solid ${bd}`, padding:"10px 14px", display:"flex", alignItems:"center", gap:8, position:"sticky", top:0, zIndex:100, flexWrap:"wrap" }}>
        <span style={{ fontSize:20 }}>🐉</span>
        <span style={{ fontWeight:700, fontSize:16, color:ac, letterSpacing:-0.5, whiteSpace:"nowrap" }}>Dòng Chảy Lịch Sử</span>
        {!loading && (
          <span style={{ fontSize:11, background:usingFallback?"#f97316":"#4ade80", color:"#000", borderRadius:5, padding:"2px 7px", fontWeight:600 }}>
            {usingFallback?"⚠ Offline":"● Supabase"}
          </span>
        )}
        {/* Zoom mode badge */}
        <span style={{ fontSize:11, background:isClusterMode?"#a78bfa22":"#4ade8022", color:isClusterMode?"#a78bfa":ac, border:`1px solid ${isClusterMode?"#a78bfa44":ac+"44"}`, borderRadius:5, padding:"2px 8px" }}>
          {isClusterMode ? "● Cluster" : isFullRender ? "● Chi tiết" : "● Trung bình"}
        </span>

        <div style={{ flex:1, minWidth:160, maxWidth:300, position:"relative" }}>
          <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Tìm sự kiện..."
            style={{ ...IS, padding:"7px 30px 7px 32px", width:"100%" }} />
          <span style={{ position:"absolute", left:10, top:"50%", transform:"translateY(-50%)", opacity:.4, fontSize:14, pointerEvents:"none" }}>🔍</span>
          {search && <button onClick={()=>setSearch("")} style={{ position:"absolute", right:8, top:"50%", transform:"translateY(-50%)", background:"none", border:"none", color:mu, cursor:"pointer", fontSize:14 }}>✕</button>}
        </div>
        <button onClick={()=>setShowFilter(true)} style={{ ...BS(false,ac), padding:"7px 11px" }}>⚙️ Lọc</button>
        <button onClick={()=>setShowIO(true)}     style={{ ...BS(false,ac), padding:"7px 11px" }}>📦 Dữ liệu</button>
        <button onClick={()=>setShowAdd(true)}    style={{ background:ac, border:"none", borderRadius:8, padding:"7px 13px", color:"#000", cursor:"pointer", fontWeight:700, fontSize:14 }}>＋ Thêm</button>
        <button onClick={()=>setDark(!dark)}      style={{ background:"none", border:`1px solid ${bd}`, borderRadius:8, padding:"7px 9px", cursor:"pointer", fontSize:16 }}>{dark?"☀️":"🌙"}</button>
      </div>

      {/* ZOOM + NAV */}
      <div style={{ background:sf, borderBottom:`1px solid ${bd}`, padding:"7px 14px", display:"flex", alignItems:"center", gap:7, flexWrap:"wrap" }}>
        <span style={{ fontSize:12, color:mu }}>Phóng:</span>
        {[[2500,"Toàn bộ"],[1000,"1000n"],[300,"300n"],[100,"100n"],[30,"30n"]].map(([s,l])=>(
          <button key={s} onClick={()=>zoomTo(s)} style={{ ...BS(false,ac), padding:"4px 9px", fontSize:12 }}>{l}</button>
        ))}
        <button onClick={()=>zoomBy(.65)} style={{ ...BS(true,ac), padding:"4px 10px", fontWeight:700 }}>+</button>
        <button onClick={()=>zoomBy(1.5)} style={{ ...BS(true,ac), padding:"4px 10px", fontWeight:700 }}>−</button>
        <div style={{ width:1, height:16, background:bd, margin:"0 3px" }} />
        <span style={{ fontSize:12, color:mu }}>Nhảy:</span>
        {["Nhà Lý","Nhà Trần","Nhà Hán","Tam Quốc","Nhà Đường","Thế chiến 2"].map(era=>(
          <button key={era} onClick={()=>jumpToEra(era)} style={{ ...BS(false,mu), padding:"4px 9px", fontSize:12 }}>{era}</button>
        ))}
        <span style={{ marginLeft:"auto", fontSize:11, color:mu }}>{fmt(vr.start)} → {fmt(vr.end)} ({Math.round(span)} năm)</span>
      </div>

      {/* REGION TOGGLES */}
      <div style={{ background:sf, borderBottom:`1px solid ${bd}`, padding:"6px 14px", display:"flex", gap:14, alignItems:"center", flexWrap:"wrap" }}>
        {Object.entries(RC).map(([r,cfg])=>(
          <label key={r} style={{ display:"flex", alignItems:"center", gap:6, cursor:"pointer", userSelect:"none" }}>
            <input type="checkbox" style={{ display:"none" }} checked={regions.includes(r)}
              onChange={()=>setRegions(p=>p.includes(r)?p.filter(x=>x!==r):[...p,r])} />
            <div style={{ width:11, height:11, borderRadius:3, background:regions.includes(r)?cfg.color:"#333", transition:"background .2s" }} />
            <span style={{ fontSize:13, color:regions.includes(r)?tx:mu }}>{cfg.label}</span>
          </label>
        ))}
        <span style={{ marginLeft:"auto", fontSize:11, color:mu }}>
          {visibleFiltered.length}/{filtered.length} sự kiện hiển thị
          {isClusterMode ? " • Cluster mode" : ""}
        </span>
      </div>

      {/* SVG TIMELINE */}
      <div className="sb" style={{ overflowX:"auto", overflowY:"auto", maxHeight:"calc(100vh - 172px)", cursor:"grab", userSelect:"none" }}
        onMouseDown={onMD} onTouchStart={onTS} onTouchMove={onTM}>
        <svg width={CW} height={totalH} style={{ display:"block" }}>
          <rect width={CW} height={totalH} fill={bg} />

          {/* TICKS */}
          {ticks.map(y=>(
            <g key={y}>
              <line x1={sc(y)} x2={sc(y)} y1={0} y2={totalH} stroke={bd} strokeWidth={1} opacity={y%500===0?.5:.22} strokeDasharray={y%500===0?"none":"3,5"} />
              <text x={sc(y)+4} y={20} fill={mu} fontSize={11} fontFamily="'Be Vietnam Pro',sans-serif">{fmt(y)}</text>
            </g>
          ))}
          {vr.start<2026&&vr.end>2025&&(
            <g>
              <line x1={sc(2025)} x2={sc(2025)} y1={0} y2={totalH} stroke={ac} strokeWidth={1.5} opacity={.45}/>
              <text x={sc(2025)+4} y={36} fill={ac} fontSize={10} opacity={.7}>Nay</text>
            </g>
          )}

          {/* REGIONS */}
          {["VN","CN","WORLD"].filter(r=>regions.includes(r)).map(region=>{
            const cfg = RC[region];
            const ry  = regionOffsets[region];
            const laneCount = maxLanes[region] || 1;
            const sh  = RLH + laneCount*(LANE_H+LANE_G) + 4;

            return (
              <g key={region}>
                <rect x={0} y={ry} width={CW} height={sh} fill={cfg.bg} />
                <rect x={0} y={ry} width={CW} height={1}  fill={cfg.color} opacity={.35}/>
                <text x={14} y={ry+22} fill={cfg.color} fontSize={13} fontWeight="600" fontFamily="'Be Vietnam Pro',sans-serif">{cfg.label}</text>
                {/* lane count badge */}
                {!isClusterMode && laneCount > 1 && (
                  <text x={14} y={ry+22} fill={cfg.color} fontSize={10} opacity={.5} fontFamily="'Be Vietnam Pro',sans-serif" dx={60}>
                    {laneCount} lanes
                  </text>
                )}

                {/* CLUSTER LOGIC — render clusters khi zoom xa */}
                {isClusterMode && (clustersByRegion[region]||[]).map(cluster=>{
                  const cx = sc(cluster.bucketYear);
                  const cy = ry + RLH + (LANE_H/2);
                  const r  = 14 + Math.min(cluster.count * 1.5, 12); // bán kính to theo số event
                  return (
                    <g key={cluster.id} className="eh" onClick={()=>{ setSelCluster(cluster); }}>
                      <circle cx={cx} cy={cy} r={r+4} fill={cfg.color} opacity={.1}/>
                      <circle cx={cx} cy={cy} r={r}   fill={cfg.color} opacity={.25}/>
                      <circle cx={cx} cy={cy} r={r}   fill="none" stroke={cfg.color} strokeWidth={1.5} opacity={.7}/>
                      <text x={cx} y={cy+1} fill={cfg.color} fontSize={12} fontWeight="700" textAnchor="middle" dominantBaseline="middle" fontFamily="'Be Vietnam Pro',sans-serif" style={{ pointerEvents:"none" }}>
                        {cluster.count}
                      </text>
                    </g>
                  );
                })}

                {/* FULL RENDER — render events khi zoom gần/trung bình */}
                {!isClusterMode && (lanesByRegion[region]||[]).map(ev=>{
                  const isPt = !ev.end_year || ev.end_year===ev.start_year;
                  const cx   = sc(ev.start_year);
                  const ey   = ry + RLH + ev.lane*(LANE_H+LANE_G);
                  const col  = cfg.color;
                  // nhạt dần theo importance khi không phải full render
                  const opacity = isFullRender ? 1 : 0.5 + (ev.importance||3) * 0.1;

                  if (isPt) return (
                    <g key={ev.id} className="eh" onClick={()=>setSelEv(ev)}>
                      <circle cx={cx} cy={ey+POINT_R} r={POINT_R+4} fill={col} opacity={.12*opacity}/>
                      <circle cx={cx} cy={ey+POINT_R} r={POINT_R}   fill={col} opacity={.9*opacity}/>
                      <text x={cx+POINT_R+5} y={ey+POINT_R+4} fill={col} fontSize={11} fontFamily="'Be Vietnam Pro',sans-serif" opacity={.9*opacity} style={{ pointerEvents:"none" }}>
                        {ev.title.length>26?ev.title.slice(0,26)+"…":ev.title}
                      </text>
                    </g>
                  );
                  const rw = Math.max(sc(ev.end_year)-cx, 18);
                  return (
                    <g key={ev.id} className="eh" onClick={()=>setSelEv(ev)}>
                      <rect x={cx} y={ey+2} width={rw} height={RANGE_H} rx={4} fill={col} opacity={.18*opacity}/>
                      <rect x={cx} y={ey+2} width={4}  height={RANGE_H} rx={2} fill={col} opacity={.9*opacity}/>
                      <text x={cx+9} y={ey+2+14} fill={col} fontSize={11} fontFamily="'Be Vietnam Pro',sans-serif" opacity={.95*opacity} style={{ pointerEvents:"none" }}>
                        {ev.title.length>34?ev.title.slice(0,34)+"…":ev.title}
                      </text>
                    </g>
                  );
                })}
              </g>
            );
          })}
        </svg>
      </div>

      {/* TOAST */}
      {toast && (
        <div style={{ position:"fixed", bottom:80, left:"50%", transform:"translateX(-50%)", background:toast.type==="err"?"#7f1d1d":sf, border:`1px solid ${toast.type==="err"?"#ef4444":toast.type==="warn"?"#f97316":ac}`, color:toast.type==="err"?"#fca5a5":toast.type==="warn"?"#fdba74":ac, borderRadius:10, padding:"10px 20px", fontSize:13, zIndex:999, boxShadow:"0 4px 20px #0009", maxWidth:"90vw" }}>
          {toast.type==="err"?"❌":toast.type==="warn"?"⚠️":"✅"} {toast.msg}
        </div>
      )}

      {/* CLUSTER DETAIL MODAL — click cluster → xem list + zoom */}
      {selCluster && (
        <div style={{ position:"fixed", inset:0, zIndex:300 }}>
          <div onClick={()=>setSelCluster(null)} style={{ position:"absolute", inset:0, background:"#000b" }}/>
          <div style={{ position:"absolute", bottom:0, left:0, right:0, background:sf, borderRadius:"20px 20px 0 0", padding:22, maxHeight:"75vh", overflowY:"auto" }}>
            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:12 }}>
              <span style={{ fontWeight:700, fontSize:17 }}>
                📍 {selCluster.count} sự kiện — {fmt(selCluster.startYear)} đến {fmt(selCluster.endYear)}
              </span>
              <button onClick={()=>setSelCluster(null)} style={{ background:"none", border:"none", color:tx, cursor:"pointer", fontSize:22 }}>✕</button>
            </div>
            <button onClick={()=>zoomToCluster(selCluster)}
              style={{ width:"100%", background:ac+"22", border:`1.5px solid ${ac}`, borderRadius:10, padding:11, color:ac, fontWeight:700, fontSize:14, cursor:"pointer", marginBottom:14 }}>
              🔍 Zoom vào giai đoạn này
            </button>
            <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
              {selCluster.events.map(ev=>(
                <div key={ev.id} className="eh" onClick={()=>{ setSelEv(ev); setSelCluster(null); }}
                  style={{ background:dark?"#0a1a10":"#f0fdf4", border:`1px solid ${RC[ev.region].color}33`, borderRadius:10, padding:"10px 14px" }}>
                  <div style={{ fontSize:13, fontWeight:600, color:RC[ev.region].color }}>{ev.title}</div>
                  <div style={{ fontSize:12, color:mu, marginTop:3 }}>{fmt(ev.start_year)}{ev.end_year&&ev.end_year!==ev.start_year?` – ${fmt(ev.end_year)}`:""}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* FILTER */}
      {showFilter && <Sheet onClose={()=>setShowFilter(false)} sf={sf} bd={bd} tx={tx} title="⚙️ Bộ lọc">
        <div style={{ marginBottom:16 }}>
          <div style={{ fontSize:13, color:mu, marginBottom:8 }}>Khu vực</div>
          <div style={{ display:"flex", gap:8, flexWrap:"wrap" }}>
            {Object.entries(RC).map(([r,cfg])=>(
              <button key={r} onClick={()=>setRegions(p=>p.includes(r)?p.filter(x=>x!==r):[...p,r])} style={BS(regions.includes(r),cfg.color)}>{cfg.label}</button>
            ))}
          </div>
        </div>
        <div>
          <div style={{ fontSize:13, color:mu, marginBottom:8 }}>Loại sự kiện</div>
          <div style={{ display:"flex", gap:6, flexWrap:"wrap" }}>
            {Object.entries(TAG_COLORS).map(([tag,col])=>(
              <button key={tag} onClick={()=>setTags(p=>p.includes(tag)?p.filter(x=>x!==tag):[...p,tag])} style={BS(tags.includes(tag),col)}>{tag}</button>
            ))}
          </div>
          {tags.length>0 && <button onClick={()=>setTags([])} style={{ marginTop:10, ...BS(false,mu) }}>Bỏ tất cả</button>}
        </div>
      </Sheet>}

      {/* IO SHEET */}
      {showIO && <Sheet onClose={()=>{ setShowIO(false); setDeleteConfirm(""); }} sf={sf} bd={bd} tx={tx} title="📦 Xuất / Nhập dữ liệu">
        <div style={{ display:"flex", flexDirection:"column", gap:12 }}>
          <div style={{ background:dark?"#0a1a10":"#f0fdf4", border:`1px solid ${bd}`, borderRadius:12, padding:16 }}>
            <div style={{ fontWeight:600, marginBottom:6 }}>Xuất dữ liệu (Export)</div>
            <div style={{ fontSize:13, color:mu, marginBottom:12 }}>Lưu {userEvs.length} sự kiện cá nhân ra file JSON.</div>
            <button onClick={doExport} disabled={userEvs.length===0}
              style={{ background:ac, border:"none", borderRadius:8, padding:"10px 20px", color:"#000", fontWeight:700, cursor:userEvs.length>0?"pointer":"not-allowed", opacity:userEvs.length>0?1:.4, fontSize:14 }}>
              ⬇️ Xuất {userEvs.length} sự kiện
            </button>
          </div>
          <div style={{ background:dark?"#0a1a10":"#f0fdf4", border:`1px solid ${bd}`, borderRadius:12, padding:16 }}>
            <div style={{ fontWeight:600, marginBottom:6 }}>Nhập dữ liệu (Import)</div>
            <div style={{ fontSize:13, color:mu, marginBottom:12 }}>Trùng ID + nội dung giống → cập nhật. Trùng ID nhưng khác nội dung → tạo bản mới.</div>
            <label style={{ display:"inline-block", background:dark?"#0f2018":"#dcfce7", border:`1.5px solid ${ac}`, borderRadius:8, padding:"10px 20px", color:ac, fontWeight:700, cursor:"pointer", fontSize:14 }}>
              ⬆️ Chọn file JSON
              <input type="file" accept=".json,application/json" style={{ display:"none" }} onChange={doImport} />
            </label>
          </div>
          <div style={{ background:dark?"#0a1a10":"#f0fdf4", border:`1px solid ${bd}`, borderRadius:12, padding:16 }}>
            <div style={{ fontWeight:600, marginBottom:8, fontSize:14 }}>Định dạng file JSON</div>
            <pre style={{ fontSize:11, color:mu, margin:0, overflowX:"auto", lineHeight:1.7, fontFamily:"monospace" }}>{`{
  "version": "1.0",
  "events": [
    {
      "id": "ten_su_kien_1",
      "title": "Tên sự kiện",
      "start_year": -208,
      "end_year": null,
      "region": "VN",
      "tags": ["chiến tranh"],
      "importance": 4,
      "description": "..."
    }
  ]
}`}</pre>
          </div>
          {userEvs.length>0 && (
            <div style={{ background:dark?"#1a0a0a":"#fff5f5", border:"1px solid #ef444433", borderRadius:12, padding:16 }}>
              <div style={{ fontWeight:600, marginBottom:6, color:"#ef4444" }}>⚠️ Xóa toàn bộ dữ liệu cá nhân</div>
              <div style={{ fontSize:13, color:mu, marginBottom:10 }}>Nhập <strong style={{ color:"#ef4444" }}>XÓA</strong> để xác nhận. Không thể hoàn tác.</div>
              <input value={deleteConfirm} onChange={e=>setDeleteConfirm(e.target.value)}
                placeholder='Nhập "XÓA" để xác nhận'
                style={{ ...IS, marginBottom:10, borderColor:deleteConfirm==="XÓA"?"#ef4444":bd }} />
              <button onClick={doDeleteAll} disabled={deleteConfirm!=="XÓA"}
                style={{ background:deleteConfirm==="XÓA"?"#ef4444":"none", border:"1px solid #ef4444", borderRadius:8, padding:"9px 16px", color:deleteConfirm==="XÓA"?"#fff":"#ef4444", cursor:deleteConfirm==="XÓA"?"pointer":"not-allowed", opacity:deleteConfirm==="XÓA"?1:.5, fontSize:13 }}>
                🗑️ Xóa {userEvs.length} sự kiện cá nhân
              </button>
            </div>
          )}
        </div>
      </Sheet>}

      {/* ADD */}
      {showAdd && <AddSheet dark={dark} sf={sf} bd={bd} tx={tx} mu={mu} ac={ac} IS={IS} LS={LS} BS={BS}
        onClose={()=>setShowAdd(false)} onAdd={addEvent} />}

      {/* DETAIL */}
      {selEv && <DetailSheet ev={selEv} sf={sf} bd={bd} tx={tx} mu={mu} ac={ac}
        onClose={()=>setSelEv(null)}
        onJump={(y1,y2)=>{ const pad=Math.max(((y2||y1)-y1)*.3,20); setVr({ start:y1-pad, end:(y2||y1)+pad }); setSelEv(null); }}
        onDelete={deleteEvent} />}
    </div>
  );
}

// ============================================================
// SHARED COMPONENTS
// ============================================================
function Sheet({ children, onClose, sf, bd, tx, title }) {
  return (
    <div style={{ position:"fixed", inset:0, zIndex:200 }}>
      <div onClick={onClose} style={{ position:"absolute", inset:0, background:"#000b" }} />
      <div style={{ position:"absolute", bottom:0, left:0, right:0, background:sf, borderRadius:"20px 20px 0 0", padding:22, maxHeight:"82vh", overflowY:"auto" }}>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:16 }}>
          <span style={{ fontWeight:700, fontSize:17 }}>{title}</span>
          <button onClick={onClose} style={{ background:"none", border:"none", color:tx, cursor:"pointer", fontSize:22, lineHeight:1 }}>✕</button>
        </div>
        {children}
      </div>
    </div>
  );
}

function AddSheet({ dark, sf, bd, tx, mu, ac, IS, LS, BS, onClose, onAdd }) {
  const [f, setF] = useState({ title:"", start_year:"", end_year:"", region:"VN", tags:"", description:"", importance:3 });
  const [err, setErr] = useState("");
  const set = (k,v) => setF(p=>({...p,[k]:v}));
  const submit = () => {
    try {
      const norm = normalizeEvent({ id:"tmp", ...f, end_year:f.end_year||null, tags:f.tags.split(",").map(t=>t.trim()).filter(Boolean) }, 0);
      onAdd(norm);
    } catch(e) { setErr(e.message); }
  };
  return (
    <Sheet onClose={onClose} sf={sf} bd={bd} tx={tx} title="➕ Thêm sự kiện mới">
      <div style={{ display:"flex", flexDirection:"column", gap:14 }}>
        <div><label style={LS}>Tên sự kiện *</label><input style={IS} value={f.title} onChange={e=>set("title",e.target.value)} placeholder="VD: Trận Bạch Đằng" /></div>
        <div style={{ display:"flex", gap:10 }}>
          <div style={{ flex:1 }}><label style={LS}>Năm bắt đầu * (TCN = số âm)</label><input style={IS} type="number" value={f.start_year} onChange={e=>set("start_year",e.target.value)} placeholder="-208 hoặc 938" /></div>
          <div style={{ flex:1 }}><label style={LS}>Năm kết thúc (để trống nếu là điểm)</label><input style={IS} type="number" value={f.end_year} onChange={e=>set("end_year",e.target.value)} placeholder="Tùy chọn" /></div>
        </div>
        <div>
          <label style={LS}>Khu vực</label>
          <div style={{ display:"flex", gap:8 }}>
            {[["VN","🇻🇳 Việt Nam"],["CN","🇨🇳 Trung Quốc"],["WORLD","🌍 Thế giới"]].map(([r,l])=>(
              <button key={r} onClick={()=>set("region",r)} style={{ ...BS(f.region===r,ac), flex:1, padding:"8px 4px" }}>{l}</button>
            ))}
          </div>
        </div>
        <div><label style={LS}>Tags (phẩy cách nhau)</label><input style={IS} value={f.tags} onChange={e=>set("tags",e.target.value)} placeholder="VD: chiến tranh, triều đại" /></div>
        <div><label style={LS}>Mô tả</label><textarea style={{ ...IS, minHeight:70, resize:"vertical" }} value={f.description} onChange={e=>set("description",e.target.value)} placeholder="Ghi chú thêm..." /></div>
        <div>
          <label style={LS}>Độ quan trọng: {f.importance}/5</label>
          <input type="range" min={1} max={5} value={f.importance} onChange={e=>set("importance",e.target.value)} style={{ width:"100%", accentColor:ac }} />
        </div>
        {err && <div style={{ color:"#f87171", fontSize:13, background:"#f8717120", borderRadius:8, padding:"8px 12px" }}>{err}</div>}
        <button onClick={submit} style={{ background:ac, border:"none", borderRadius:10, padding:12, color:"#000", fontWeight:700, fontSize:15, cursor:"pointer" }}>＋ Thêm sự kiện</button>
      </div>
    </Sheet>
  );
}

function DetailSheet({ ev, sf, bd, tx, mu, ac, onClose, onJump, onDelete }) {
  const cfg = RC[ev.region], isR = ev.end_year && ev.end_year !== ev.start_year;
  const isUser = !SEED_EVENTS.find(s => s.id === ev.id);
  return (
    <Sheet onClose={onClose} sf={sf} bd={bd} tx={tx} title="">
      <div style={{ fontSize:12, color:cfg.color, fontWeight:600, marginBottom:4 }}>{cfg.label}</div>
      <h2 style={{ margin:"0 0 8px", fontSize:19, fontWeight:700, lineHeight:1.3 }}>{ev.title}</h2>
      <div style={{ display:"flex", alignItems:"center", gap:10, marginBottom:14 }}>
        <span style={{ fontSize:15, color:cfg.color, fontWeight:500 }}>{isR?`${fmt(ev.start_year)} – ${fmt(ev.end_year)}`:fmt(ev.start_year)}</span>
        {isR && <span style={{ fontSize:12, color:mu }}>({ev.end_year-ev.start_year} năm)</span>}
      </div>
      {ev.description && <p style={{ fontSize:14, lineHeight:1.7, opacity:.85, margin:"0 0 14px" }}>{ev.description}</p>}
      {ev.tags?.length>0 && (
        <div style={{ display:"flex", gap:6, flexWrap:"wrap", marginBottom:14 }}>
          {ev.tags.map(t=><span key={t} style={{ background:(TAG_COLORS[t]||"#888")+"22", color:TAG_COLORS[t]||"#888", border:`1px solid ${(TAG_COLORS[t]||"#888")}44`, borderRadius:6, padding:"3px 10px", fontSize:12 }}>{t}</span>)}
        </div>
      )}
      <div style={{ display:"flex", alignItems:"center", gap:5, marginBottom:16 }}>
        <span style={{ fontSize:12, color:mu }}>Quan trọng:</span>
        {[1,2,3,4,5].map(i=><span key={i} style={{ fontSize:15, opacity:i<=(ev.importance||3)?1:.2 }}>⭐</span>)}
      </div>
      <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
        <button onClick={()=>onJump(ev.start_year,ev.end_year)} style={{ background:ac+"22", border:`1.5px solid ${ac}`, borderRadius:10, padding:11, color:ac, fontWeight:600, fontSize:14, cursor:"pointer" }}>
          🎯 Nhảy đến trên timeline
        </button>
        {isUser && <button onClick={()=>{ if(window.confirm("Xóa sự kiện này?")) onDelete(ev.id); }}
          style={{ background:"none", border:"1px solid #ef4444", borderRadius:10, padding:11, color:"#ef4444", cursor:"pointer", fontSize:14 }}>
          🗑️ Xóa sự kiện này
        </button>}
      </div>
    </Sheet>
  );
}

/*
============================================================
SQL MIGRATION
============================================================

create table if not exists events (
  id          text primary key default gen_random_uuid()::text,
  id_user     text not null,
  id_app      text not null,
  title       text not null,
  start_year  integer not null,
  end_year    integer,
  region      text check (region in ('VN','CN','WORLD')),
  tags        text[] default '{}',
  importance  integer default 3 check (importance between 1 and 5),
  description text default '',
  created_at  timestamptz default now()
);

create index if not exists events_user_app  on events (id_user, id_app);
create index if not exists events_start_year on events (start_year);

-- App cá nhân không dùng Auth → tắt RLS, dùng id_user filter trong code
alter table events disable row level security;

============================================================
*/
