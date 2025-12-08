"use strict";

const fs = require("fs");

const path = require("path");

const readline = require("readline");

const {spawnSync: spawnSync, execFileSync: execFileSync} = require("child_process");

const {SmtpClient: SmtpClient} = require("./send-one.js");

const ROOT = __dirname;

const ENV = path.join(ROOT, ".env");

const SELF_LOG = path.join(ROOT, "set-pass.log");

function note(line) {
    const row = (new Date).toISOString() + "\t" + line;
    try {
        fs.appendFileSync(SELF_LOG, row + "\r\n", "utf8");
    } catch (_) {}
    console.log(line);
}

function readEnv() {
    const text = fs.readFileSync(ENV, "utf8");
    const map = {};
    for (const line of text.split(/\r?\n/)) {
        const i = line.indexOf("=");
        if (i > 0) map[line.slice(0, i).trim()] = line.slice(i + 1).trim();
    }
    return {
        text: text,
        map: map
    };
}

function savePass(pass) {
    const {text: text} = readEnv();
    const lines = text.split(/\r?\n/).map(line => /^\s*SMTP_PASS\s*=/.test(line) ? "SMTP_PASS=" + pass : line);
    fs.writeFileSync(ENV, lines.join("\r\n"), "utf8");
}

function clipboardText() {
    try {
        const out = execFileSync("powershell", [ "-NoProfile", "-Command", "Get-Clipboard -Raw" ], {
            encoding: "utf8",
            timeout: 1e4,
            windowsHide: true
        });
        return String(out || "").replace(/\s+/g, "");
    } catch (e) {
        return "";
    }
}

function looksLikePassword(s) {
    return /^[\x21-\x7e]{10,64}$/.test(s) && /[A-Za-z]/.test(s) && /[0-9]/.test(s);
}

function askHidden(question) {
    return new Promise(resolve => {
        const rl = readline.createInterface({
            input: process.stdin,
            output: process.stdout,
            terminal: true
        });
        rl._writeToOutput = function(s) {
            if (s.includes(question.slice(0, 12))) rl.output.write(s); else rl.output.write("*");
        };
        rl.question(question, answer => {
            rl.close();
            process.stdout.write("\n");
            resolve(answer.trim().replace(/\s+/g, ""));
        });
    });
}

async function main() {
    if (!fs.existsSync(ENV)) {
        note("ОШИБКА: рядом со скриптом нет файла .env");
        process.exit(1);
    }
    const {map: map} = readEnv();
    note("--- Запуск установщика пароля ---");
    note("Ящик: " + (map.SMTP_USER || "не указан"));
    let pass = "";
    const fileArg = process.argv.find(a => a.startsWith("--file="));
    if (fileArg) {
        const p = fileArg.slice(7).replace(/^"|"$/g, "");
        if (!fs.existsSync(p)) {
            note("ОШИБКА: файл с паролем не найден: " + p);
            process.exit(1);
        }
        pass = fs.readFileSync(p, "utf8").replace(/\s+/g, "");
        note("Пароль прочитан из файла (" + pass.length + " символов).");
    }
    if (!pass && !process.argv.includes("--prompt-only")) {
        const clip = clipboardText();
        if (looksLikePassword(clip)) {
            pass = clip;
            note("Пароль взят из буфера обмена.");
        } else {
            note("В буфере обмена пароля нет (там " + (clip ? clip.length + " символов" : "пусто") + ").");
        }
    }
    if (!pass) {
        console.log("");
        console.log("Скопируйте пароль ящика info@example.com и перезапустите set-pass.cmd,");
        console.log("либо вставьте его здесь и нажмите Enter.");
        pass = await askHidden("Пароль ящика: ");
    }
    if (!pass) {
        note("Пароль пустой — ничего не изменено.");
        process.exit(1);
    }
    const cfg = {
        host: map.SMTP_HOST || "smtp.hoster.by",
        port: Number(map.SMTP_PORT || 465),
        secure: String(map.SMTP_SECURE || "true").toLowerCase() === "true",
        user: map.SMTP_USER || map.FROM_EMAIL,
        fromEmail: map.FROM_EMAIL || map.SMTP_USER
    };
    note("Проверяю вход на " + cfg.host + ":" + cfg.port + " ...");
    const client = new SmtpClient(cfg);
    try {
        await client.connect();
        await client.auth(cfg.user, pass);
        client.close();
    } catch (e) {
        client.close();
        const msg = String(e.message).replace(/\s+/g, " ");
        if (e.auth) {
            note("Пароль не принят: " + msg);
            note("Проверьте пароль в cp.hoster.by -> Почта -> example.com -> Почтовые ящики -> info.");
        } else {
            note("Ошибка подключения: " + msg);
        }
        note("Пароль не сохранён.");
        process.exit(1);
    }
    savePass(pass);
    note("Вход выполнен, пароль записан в .env.");
    if (fileArg) {
        const p = fileArg.slice(7).replace(/^"|"$/g, "");
        try {
            fs.unlinkSync(p);
            note("Файл с паролем удалён.");
        } catch (_) {}
    }
    note("Отправляю тестовое письмо на " + cfg.fromEmail + " ...");
    const r = spawnSync(process.execPath, [ path.join(ROOT, "send-one.js"), "--test", "--no-jitter" ], {
        stdio: "inherit"
    });
    if (r.status === 0) note("Готово: тестовое письмо отправлено, проверьте ящик."); else note("Пароль сохранён, но тестовая отправка не прошла (код " + r.status + ").");
}

main().catch(e => {
    note("Критическая ошибка: " + e.message);
    process.exit(1);
});
