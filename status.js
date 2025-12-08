"use strict";

const fs = require("fs");

const path = require("path");

const ROOT = __dirname;

const QUEUE = path.join(ROOT, "queue.csv");

const STATE = path.join(ROOT, "state.json");

const LOG = path.join(ROOT, "sent.log");

const PAUSE = path.join(ROOT, "PAUSE");

function parseCsv(text) {
    const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/).filter(l => l.trim() !== "");
    const header = lines.shift().split(";").map(h => h.replace(/^"|"$/g, "").trim());
    return lines.map(line => {
        const cells = [];
        let cur = "";
        let inQ = false;
        for (let i = 0; i < line.length; i++) {
            const c = line[i];
            if (inQ) {
                if (c === '"') {
                    if (line[i + 1] === '"') {
                        cur += '"';
                        i++;
                    } else {
                        inQ = false;
                    }
                } else {
                    cur += c;
                }
            } else if (c === '"') {
                inQ = true;
            } else if (c === ";") {
                cells.push(cur);
                cur = "";
            } else {
                cur += c;
            }
        }
        cells.push(cur);
        const row = {};
        header.forEach((h, i) => {
            row[h] = (cells[i] || "").trim();
        });
        return row;
    }).filter(r => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(r["E-mail"] || ""));
}

const rows = parseCsv(fs.readFileSync(QUEUE, "utf8"));

const state = JSON.parse(fs.readFileSync(STATE, "utf8"));

const lines = fs.existsSync(LOG) ? fs.readFileSync(LOG, "utf8").split(/\r?\n/).filter(Boolean).map(l => l.split("\t")) : [];

const today = (new Date).toISOString().slice(0, 10);

const sentToday = lines.filter(c => c[2] === "OK" && String(c[0]).startsWith(today)).length;

const errors = lines.filter(c => c[2] === "ERROR");

const recent = lines.slice(-12);

const recentBad = recent.filter(c => c[2] === "ERROR").length;

const rank = {
    A: 0,
    B: 1,
    C: 2
};

const next = rows.filter(r => !(state.sent || {})[r["E-mail"]] && ((state.attempts || {})[r["E-mail"]] || 0) < 3).sort((a, b) => (rank[a["Приоритет"]] ?? 9) - (rank[b["Приоритет"]] ?? 9) || Number(a["№"]) - Number(b["№"]))[0];

console.log("Внедрено — состояние рассылки");

console.log("--------------------------------------");

console.log("Пауза: " + (fs.existsSync(PAUSE) ? "ДА (файл PAUSE)" : "нет"));

console.log("Отправлено сегодня: " + sentToday + " из 10");

console.log("Всего отправлено: " + Object.keys(state.sent || {}).length + " из " + rows.length);

console.log("Ошибок за всё время: " + errors.length);

console.log("Ошибок в последних запусках: " + recentBad + " из " + recent.length + " (автопауза при 30%)");

console.log("Следующий адрес: " + (next ? `${next["Компания"]} <${next["E-mail"]}>` : "очередь пуста"));

if (errors.length) {
    console.log("");
    console.log("Последние ошибки:");
    for (const e of errors.slice(-5)) console.log("  " + e[0] + "  " + e[1] + "  " + e[3]);
}
