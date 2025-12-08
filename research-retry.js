"use strict";

const fs = require("fs");

const path = require("path");

const ROOT = __dirname, OUT = path.join(ROOT, "research");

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

async function get(url, ms) {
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
    const meta = n => (html.match(new RegExp("<meta[^>]+name=[\"']" + n + "[\"'][^>]*content=[\"']([^\"']*)", "i")) || [])[1] || "";
    const og = n => (html.match(new RegExp("<meta[^>]+property=[\"']og:" + n + "[\"'][^>]*content=[\"']([^\"']*)", "i")) || [])[1] || "";
    return {
        title: textOf(title).replace(/\s+/g, " ").trim(),
        description: meta("description") || og("description"),
        keywords: meta("keywords"),
        headings: pick(html, /<h([1-3])[^>]*>([\s\S]*?)<\/h\1>/gi).slice(0, 12),
        links: [ ...new Set(pick(html, /<a[^>]*>([\s\S]*?)<\/a>/gi)) ].slice(0, 40),
        body: textOf(html.replace(/<head[\s\S]*?<\/head>/i, " ")).slice(0, 2500)
    };
}

(async () => {
    const files = fs.readdirSync(OUT).filter(f => f.endsWith(".json"));
    for (const f of files) {
        const p = path.join(OUT, f);
        const j = JSON.parse(fs.readFileSync(p, "utf8"));
        if (j.ok || !j.site) continue;
        const host = j.site.replace(/^https?:\/\//, "").replace(/\/.*$/, "");
        const urls = [ "https://www." + host, "http://www." + host, "http://" + host ];
        for (const u of urls) {
            try {
                const r = await get(u, 25e3);
                if (r.status >= 200 && r.status < 400 && r.html) {
                    Object.assign(j, {
                        ok: true,
                        finalUrl: r.url
                    }, extract(r.html));
                    console.log("OK ", j.email, u, (j.title || "").slice(0, 50));
                    break;
                }
            } catch (e) {}
        }
        if (!j.ok) console.log("ERR", j.email, j.error);
        fs.writeFileSync(p, JSON.stringify(j, null, 1), "utf8");
    }
    console.log("retry done");
})();
