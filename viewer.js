const http = require("http");
const P = [];
const add = (id, x0, x1, z0, z1) => P.push({ id, x0: x0 + 0.5, x1: x1 + 0.5, z0: z0 + 0.5, z1: z1 + 0.5 });
[[-464,-368],[-352,-256],[-240,-144],[-128,-32]].forEach(([a,b], i) => { add("six-" + (i+1), 31, 223, a, b); add("six-" + (i+5), 248, 440, a, b); });
[[-574,-454],[-434,-314],[-294,-174],[-154,-34]].forEach(([a,b], i) => { add("eleven-" + (i+1), -542, -302, a, b); add("eleven-" + (i+5), -274, -34, a, b); });
add("stadium-1", -718, -478, 92, 212);
add("stadium-2", -327, -87, 92, 212);
const things = new Map();
const unique = new Map();
let online = false;
function move(id, pos) {
 const t = things.get(String(id));
 if (!t || !pos) return;
 if (pos.x !== undefined) t.x = pos.x;
 if (pos.z !== undefined) t.z = pos.z;
}
function attach(client) {
 things.clear(); unique.clear();
 client.on("spawn", () => { online = true; });
 client.on("close", () => { online = false; things.clear(); });
 client.on("add_player", (p) => {
 const id = String(p.runtime_id ?? p.runtime_entity_id);
 things.set(id, { name: p.username, x: p.position.x, z: p.position.z });
 if (p.unique_id !== undefined) unique.set(String(p.unique_id), id);
 });
 client.on("add_entity", (p) => {
 if (p.entity_type !== "fc:ball") return;
 const id = String(p.runtime_id);
 things.set(id, { ball: true, x: p.position.x, z: p.position.z });
 unique.set(String(p.unique_id), id);
 });
 client.on("move_player", (p) => move(p.runtime_id, p.position));
 client.on("move_entity", (p) => move(p.runtime_entity_id, p.position));
 client.on("move_entity_delta", (p) => move(p.runtime_entity_id, p));
 client.on("remove_entity", (p) => {
 const u = String(p.entity_id_self);
 things.delete(unique.get(u) ?? u);
 unique.delete(u);
 });
}
const inside = (p, t) => t.x >= p.x0 - 3 && t.x <= p.x1 + 3 && t.z >= p.z0 - 3 && t.z <= p.z1 + 3;
function state(wanted) {
 const all = [...things.values()];
 const count = (p) => all.reduce((n, t) => n + (inside(p, t) ? (t.ball ? 100 : 1) : 0), 0);
 const pitch = P.find((p) => p.id === wanted) || P.reduce((a, b) => (count(b) > count(a) ? b : a));
 return { online, pitch, pitches: P.map((p) => p.id), things: all.filter((t) => inside(pitch, t)) };
}
const PAGE = `<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>ماتش RIVO</title>
<style>body{margin:0;background:#10261b;color:#f2f7f0;font:16px system-ui;text-align:center}
header{padding:12px}select{font:inherit;padding:4px 8px}canvas{width:100%;max-width:1100px;direction:ltr}</style>
<header><select id="s"><option value="">الملعب تلقائي</option></select> <span id="m"></span></header>
<canvas id="c" width="1100" height="580"></canvas>
<script>
const g=c.getContext("2d"),key=new URLSearchParams(location.search).get("key");
function dot(x,y,r,f){g.beginPath();g.arc(x,y,r,0,7);g.fillStyle=f;g.fill()}
async function tick(){
 try{
 const d=await (await fetch("/state?key="+encodeURIComponent(key)+"&pitch="+s.value)).json();
 if(s.length===1)d.pitches.forEach(n=>s.add(new Option(n,n)));
 const p=d.pitch,W=1060,H=W*(p.z1-p.z0)/(p.x1-p.x0),T=(580-H)/2;
 for(let i=0;i<10;i++){g.fillStyle=i%2?"#2f7d3e":"#358a46";g.fillRect(i*110,0,110,580)}
 g.strokeStyle="#fff";g.lineWidth=3;g.strokeRect(20,T,W,H);
 g.beginPath();g.moveTo(550,T);g.lineTo(550,T+H);g.stroke();g.beginPath();g.arc(550,290,60,0,7);g.stroke();
 g.textAlign="center";g.font="18px system-ui";
 for(const t of d.things.sort((a,b)=>!!a.ball-!!b.ball)){
 const x=20+(t.x-p.x0)/(p.x1-p.x0)*W,y=T+(t.z-p.z0)/(p.z1-p.z0)*H;
 if(t.ball){dot(x,y,11,"#111");dot(x,y,8,"#fff")}else{dot(x,y,10,"#ffd23f");g.fillStyle="#fff";g.fillText(t.name,x,y-16)}
 }
 m.textContent=d.online?p.id+(d.things.some(t=>t.ball)?"":" (مفيش كرة)"):"البوت مش متصل";
 }catch(e){m.textContent="مش قادر أوصل، راجع اللينك"}
 setTimeout(tick,200);
}
tick();
</script></html>`;
http.createServer((req, res) => {
 const url = new URL(req.url, "http://x");
 if (!process.env.VIEW_KEY || url.searchParams.get("key") !== process.env.VIEW_KEY) { res.writeHead(403); return res.end("Forbidden"); }
 if (url.pathname === "/state") {
 res.writeHead(200, { "content-type": "application/json" });
 return res.end(JSON.stringify(state(url.searchParams.get("pitch"))));
 }
 res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
 res.end(PAGE);
}).listen(process.env.PORT || 3000);
module.exports = { attach };
