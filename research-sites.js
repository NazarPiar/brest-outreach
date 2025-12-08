"use strict";

const fs = require("fs");

const path = require("path");

const ROOT = __dirname;

const QUEUE = path.join(ROOT, "queue.csv");

const OUT = path.join(ROOT, "research");

fs.mkdirSync(OUT, {
    recursive: true
});

function parseCsv(text) {
    const rows = [];
    let row = [], cell = "", q = false;
    for (let i = 0; i < text.length; i++) {
        const c = text[i];
        if (q) {
            if (c === '"' && text[i + 1] === '"') {
                cell += '"';
                i++;
            } else if (c === '"') q = false; else cell += c;
        } else if (c === '"') q = true; else if (c === ";") {
            row.push(cell);
            cell = "";
        } else if (c === "\n") {
            row.push(cell);
            rows.push(row);
            row = [];
            cell = "";
        } else if (c !== "\r") cell += c;
    }
    if (cell || row.length) {
        row.push(cell);
        rows.push(row);
    }
    const header = rows.shift().map(h => h.replace(/^\uFEFF/, "").trim());
    return rows.filter(r => r.some(Boolean)).map(r => {
        const o = {};
        header.forEach((h, i) => o[h] = (r[i] || "").trim());
        return o;
    });
}

function decodeBody(buf, contentType) {
    let charset = (contentType.match(/charset=([^;]+)/i) || [])[1];
    if (!charset) {
        const head = buf.slice(0, 4e3).toString("latin1");
        charset = (head.match(/charset=["']?([\w-]+)/i) || [])[1];
    }
    charset = (charset || "utf-8").trim().toLowerCase().replace(/["']/g, "");
    try {
        return new TextDecoder(charset).decode(buf);
    } catch {
        return new TextDecoder("utf-8").decode(buf);
    }
}

function textOf(html) {
    return html.replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ").replace(/<noscript[\s\S]*?<\/noscript>/gi, " ").replace(/<br\s*\/?>/gi, "\n").replace(/<\/(p|div|li|h[1-6]|tr)>/gi, "\n").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#\d+;/g, " ").replace(/[ \t]+/g, " ").replace(/\n\s*\n+/g, "\n").trim();
}

function pick(html, re) {
    const out = [];
    let m;
    while ((m = re.exec(html)) && out.length < 12) out.push(textOf(m[1]).replace(/\s+/g, " ").trim());
    return out.filter(Boolean);
}

async function get(url, ms = 15e3) {
    const ctrl = new AbortController;
    const t = setTimeout(() => ctrl.abort(), ms);
    try {
        const r = await fetch(url, {
            redirect: "follow",
            signal: ctrl.signal,
            headers: {
                "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131 Safari/537.36",
                "Accept-Language": "ru,be;q=0.8"
            }
        });
        const buf = Buffer.from(await r.arrayBuffer());
        return {
            status: r.status,
            url: r.url,
            html: decodeBody(buf, r.headers.get("content-type") || "")
        };
    } finally {
        clearTimeout(t);
    }
}

function extract(html) {
    const title = (html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || "";
    const meta = name => (html.match(new RegExp("<meta[^>]+name=[\"']" + name + "[\"'][^>]*content=[\"']([^\"']*)", "i")) || [])[1] || "";
    const og = name => (html.match(new RegExp("<meta[^>]+property=[\"']og:" + name + "[\"'][^>]*content=[\"']([^\"']*)", "i")) || [])[1] || "";
    const h = pick(html, /<h([1-3])[^>]*>([\s\S]*?)<\/h\1>/gi).slice(0, 12);
    const links = pick(html, /<a[^>]*>([\s\S]*?)<\/a>/gi).slice(0, 40);
    const body = textOf(html.replace(/<head[\s\S]*?<\/head>/i, " ")).slice(0, 2500);
    return {
        title: textOf(title).replace(/\s+/g, " ").trim(),
        description: meta("description") || og("description"),
        keywords: meta("keywords"),
        headings: h,
        links: [ ...new Set(links) ],
        body: body
    };
}

async function one(row) {
    const site = row["Сайт"];
    if (!site) return {
        site: "",
        ok: false,
        error: "no site"
    };
    const hosts = [ site.startsWith("http") ? site : "https://" + site, site.startsWith("http") ? site : "http://" + site ];
    let lastErr = "";
    for (const url of hosts) {
        try {
            const r = await get(url);
            if (r.status >= 200 && r.status < 400 && r.html) {
                const data = extract(r.html);
                return {
                    site: site,
                    finalUrl: r.url,
                    ok: true,
                    ...data
                };
            }
            lastErr = "HTTP " + r.status;
        } catch (e) {
            lastErr = e.name === "AbortError" ? "timeout" : e.message;
        }
    }
    return {
        site: site,
        ok: false,
        error: lastErr
    };
}

(async () => {
    const rows = parseCsv(fs.readFileSync(QUEUE, "utf8").replace(/^\uFEFF/, ""));
    const todo = rows.filter(r => r["E-mail"] && !fs.existsSync(path.join(OUT, safe(r["E-mail"]) + ".json")));
    console.log("rows", rows.length, "todo", todo.length);
    let i = 0;
    const workers = Array.from({
        length: 6
    }, async () => {
        while (i < todo.length) {
            const row = todo[i++];
            const res = await one(row);
            res.email = row["E-mail"];
            res.company = row["Компания"];
            res.segment = row["Сегмент"];
            fs.writeFileSync(path.join(OUT, safe(row["E-mail"]) + ".json"), JSON.stringify(res, null, 1), "utf8");
            console.log(res.ok ? "OK " : "ERR", row["E-mail"], res.ok ? (res.title || "").slice(0, 60) : res.error);
        }
    });
    await Promise.all(workers);
    console.log("done");
})();

function safe(s) {
    return s.replace(/[^\w.@-]/g, "_");
}
