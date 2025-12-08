"use strict";

const fs = require("fs");

const path = require("path");

const net = require("net");

const tls = require("tls");

const crypto = require("crypto");

const ROOT = __dirname;

const QUEUE = path.join(ROOT, "queue.csv");

const STATE = path.join(ROOT, "state.json");

const LOG = path.join(ROOT, "sent.log");

const ENV = path.join(ROOT, ".env");

const PROFILES = path.join(ROOT, "profiles.json");

const CONTACTS = path.join(ROOT, "contacts.json");

const PAUSE = path.join(ROOT, "PAUSE");

const SIGNATURE = [ "Внедрено — внедрение ИИ в работу предприятия", "Пилот за 3–4 недели · данные в вашем контуре · NDA", "+375 33 665-48-50 | Telegram: @nazarforce", "info@example.com" ].join("\n");

const TEMPLATES = {
    BASE: `{{salutation}}\n\nМеня зовут Назар, я разработчик. Делаю ИИ-инструменты для белорусских предприятий: не «бота для галочки», а рабочий процесс с измеримым результатом.\n\nВаша сфера — {{what}}. В ней обычно много рутины, которую можно снять без остановки работы:\n{{proposals}}\n\nНачинаем с одного участка: 2–4 недели, фиксированная стоимость. До старта договариваемся о метрике — часы на операцию, доля ошибок, скорость ответа. Если эффекта нет, дальше не идём. Данные остаются у вас: локальный контур или обезличивание, NDA.\n\nПосмотреть, как это работает: https://example.com/\n\nУдобно 15–20 минут, чтобы обсудить одну задачу?\n\nЕсли тема неактуальна — ответьте «отписаться», больше писать не буду.\n\n{{signature}}`,
    IT: `{{salutation}}\n\nМеня зовут Назар, я разработчик. Делаю ИИ-часть проектов: ассистенты по базе знаний, чат-боты, распознавание документов, интеграции с 1С и CRM.\n\nВаша сфера — {{what}}. Такие задачи часто выгоднее отдать подрядом, чем держать в штате под каждый проект:\n{{proposals}}\n\nФормат: фиксированная оценка, NDA, работа по этапам, white-label. Прототип обычно 1–3 недели. Клиент и бренд остаются вашими.\n\nПосмотреть, как это работает: https://example.com/\n\nМожно 20 минут и один проект, где ИИ-часть нужна уже сейчас?\n\nЕсли тема неактуальна — ответьте «отписаться», больше писать не буду.\n\n{{signature}}`,
    PROD: `{{salutation}}\n\nМеня зовут Назар, я разработчик. Делаю ИИ-инструменты для производства и торговли: документы, коммерческие предложения, контроль качества, прогноз спроса.\n\nВаша сфера — {{what}}. Вот что здесь снимает рутину быстрее всего:\n{{proposals}}\n\nНачинаем с одного участка: 2–4 недели, фиксированная стоимость. Метрика до старта: время обработки, доля ошибок, скорость коммерческого предложения, простои. Данные остаются у вас — локальный контур или обезличивание, NDA. Интеграция с 1С и вашим ПО без замены учётной системы.\n\nПосмотреть, как это работает: https://example.com/\n\nМожно 20 минут и один процесс для пилота?\n\nЕсли тема неактуальна — ответьте «отписаться», больше писать не буду.\n\n{{signature}}`,
    LOG: `{{salutation}}\n\nМеня зовут Назар, я разработчик. Делаю ИИ-инструменты для логистики: документы, заявки, статусы, аналитика рейсов.\n\nВаша сфера — {{what}}. Больше всего времени здесь съедают не рейсы, а документы и переписка:\n{{proposals}}\n\nЭффект: меньше ручного ввода, быстрее ответ клиенту, меньше потерь из-за просроченных документов. Пилот 2–4 недели на одном процессе, метрика до старта. Работаю напрямую, с NDA, на ваших обезличенных документах. Интеграция с почтой, Excel, 1С и TMS — по ситуации.\n\nПосмотреть, как это работает: https://example.com/\n\nМожно 15 минут, чтобы понять, где у вас больше всего рутины?\n\nЕсли тема неактуальна — ответьте «отписаться», больше писать не буду.\n\n{{signature}}`,
    MED: `{{salutation}}\n\nМеня зовут Назар, я разработчик. Делаю ИИ-решения для клиник: запись, напоминания, ответы на типовые вопросы, документы.\n\nВаша сфера — {{what}}. Администраторы тратят время на телефон и однотипные обращения:\n{{proposals}}\n\nЭффект: администраторы меньше заняты телефоном, пациент быстрее получает ответ, меньше неявок. Пилот 2–4 недели, метрика до старта: время ответа, доля неявок, загрузка, повторные визиты. Медицинские данные — только локальный контур или обезличивание, NDA.\n\nПосмотреть, как это работает: https://example.com/\n\nОбсудим 15–20 минут?\n\nЕсли тема неактуальна — ответьте «отписаться», больше писать не буду.\n\n{{signature}}`,
    HOTEL: `{{salutation}}\n\nМеня зовут Назар, я разработчик. Делаю ИИ-решения для гостиниц: переписка с гостями, бронирования, отзывы, документы.\n\nВаша сфера — {{what}}. Ресепшен и продажи тратят время на однотипные запросы:\n{{proposals}}\n\nЭффект: быстрее ответ гостю, меньше рутины на ресепшене, выше загрузка и оценки на площадках бронирования. Пилот 2–4 недели, метрика до старта: время ответа, конверсия запросов, доля прямых бронирований. Интеграция с PMS, каналами бронирования и почтой — по ситуации.\n\nПосмотреть, как это работает: https://example.com/\n\nОбсудим 15–20 минут?\n\nЕсли тема неактуальна — ответьте «отписаться», больше писать не буду.\n\n{{signature}}`,
    ENG: `{{salutation}}\n\nМеня зовут Назар, я разработчик. Делаю ИИ-инструменты для проектных, строительных и монтажных компаний: сметы, объёмы, документация, коммерческие предложения.\n\nВаша сфера — {{what}}. Значительная часть времени инженеров уходит на документы и расчёты:\n{{proposals}}\n\nЭффект: быстрее выпуск комплектов и смет, меньше возвратов и замечаний, прозрачная трудоёмкость, быстрее коммерческое предложение. Пилот 3–4 недели на одном разделе, метрика до старта. Работаю в вашем контуре, с NDA: документация не уходит в публичные сервисы. Интеграция с архивом, CAD/PDF и 1С.\n\nПосмотреть, как это работает: https://example.com/\n\nОбсудим 20 минут и один участок?\n\nЕсли тема неактуальна — ответьте «отписаться», больше писать не буду.\n\n{{signature}}`,
    AD: `{{salutation}}\n\nМеня зовут Назар, я разработчик. Делаю ИИ-инструменты для контента и клиентских проектов: генерация и адаптация креативов, отчёты, боты приёма заявок.\n\nВаша сфера — {{what}}. Здесь ИИ даёт быстрый эффект: больше вариантов, меньше рутины, короче цикл:\n{{proposals}}\n\nЭффект: быстрее производство контента, больше вариантов для A/B, меньше времени на правки. Пилот 2–4 недели на одном процессе, метрика до старта. Работаю напрямую, с NDA. Могу быть и подрядчиком, и партнёром под ваши проекты.\n\nПосмотреть, как это работает: https://example.com/\n\nОбсудим 15–20 минут?\n\nЕсли тема неактуальна — ответьте «отписаться», больше писать не буду.\n\n{{signature}}`,
    USL: `{{salutation}}\n\nМеня зовут Назар, я разработчик. Делаю ИИ-инструменты для сервисных компаний: разбор заявок, документы, ответы клиентам, отчётность.\n\nВаша сфера — {{what}}. Вот где обычно теряется время:\n{{proposals}}\n\nЭффект: меньше ручной работы с документами и заявками, быстрее ответ клиенту и отчётность. Пилот 2–4 недели на одном процессе, метрика до старта. Работаю напрямую, с NDA, на ваших обезличенных данных.\n\nПосмотреть, как это работает: https://example.com/\n\nОбсудим 15–20 минут?\n\nЕсли тема неактуальна — ответьте «отписаться», больше писать не буду.\n\n{{signature}}`
};

const FALLBACK = {
    BASE: {
        what: "документы, заказы и клиенты",
        cases: [ "распознавание документов", "ответы клиентам", "подготовка коммерческих предложений", "прогноз по данным" ]
    },
    IT: {
        what: "разработка и автоматизация",
        cases: [ "ассистенты по базе знаний", "чат-боты", "распознавание документов", "интеграции с 1С и CRM" ]
    },
    PROD: {
        what: "производство и торговля",
        cases: [ "распознавание документов", "подготовка коммерческих предложений", "прогноз спроса", "контроль качества" ]
    },
    LOG: {
        what: "перевозки и экспедирование",
        cases: [ "распознавание CMR и заявок", "ответы клиентам", "контроль сроков", "аналитика рейсов" ]
    },
    MED: {
        what: "клиника",
        cases: [ "запись и напоминания", "ответы на вопросы", "разбор отзывов", "контент для соцсетей" ]
    },
    HOTEL: {
        what: "гостиничный сервис",
        cases: [ "ответы гостям и бронированиям", "разбор отзывов", "переводы и описания номеров", "документы для отчётности" ]
    },
    ENG: {
        what: "проектирование и строительство",
        cases: [ "сметы и объёмы", "распознавание документации", "поиск по архиву", "подготовка коммерческих предложений" ]
    },
    AD: {
        what: "реклама и контент",
        cases: [ "генерация креативов", "адаптация под форматы", "отчёты по кампаниям", "боты приёма заявок" ]
    },
    USL: {
        what: "услуги для бизнеса",
        cases: [ "разбор заявок", "автоматизация документов", "ответы клиентам", "отчётность" ]
    }
};

function loadEnv() {
    if (!fs.existsSync(ENV)) return;
    const text = fs.readFileSync(ENV, "utf8");
    for (const raw of text.split(/\r?\n/)) {
        const line = raw.trim();
        if (!line || line.startsWith("#")) continue;
        const i = line.indexOf("=");
        if (i < 0) continue;
        const k = line.slice(0, i).trim();
        let v = line.slice(i + 1).trim();
        if (v.startsWith('"') && v.endsWith('"') || v.startsWith("'") && v.endsWith("'")) {
            v = v.slice(1, -1);
        }
        if (!process.env[k]) process.env[k] = v;
    }
}

function parseCsv(text) {
    const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/).filter(l => l.trim() !== "");
    const rows = [];
    for (const line of lines) {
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
        rows.push(cells);
    }
    return rows;
}

function loadQueue() {
    const rows = parseCsv(fs.readFileSync(QUEUE, "utf8"));
    if (rows.length < 2) throw new Error("queue.csv пустой");
    const header = rows[0].map(h => h.trim());
    return rows.slice(1).map(cells => {
        const row = {};
        header.forEach((h, i) => {
            row[h] = (cells[i] || "").trim();
        });
        return row;
    }).filter(r => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(r["E-mail"] || ""));
}

function loadState() {
    if (!fs.existsSync(STATE)) return {
        sent: {},
        attempts: {},
        inflight: null
    };
    try {
        const s = JSON.parse(fs.readFileSync(STATE, "utf8"));
        s.sent = s.sent || {};
        s.attempts = s.attempts || {};
        s.inflight = s.inflight || null;
        return s;
    } catch {
        return {
            sent: {},
            attempts: {},
            inflight: null
        };
    }
}

function saveState(s) {
    fs.writeFileSync(STATE, JSON.stringify(s, null, 2), "utf8");
}

function log(line) {
    fs.appendFileSync(LOG, line + "\r\n", "utf8");
}

function encodeHeader(s) {
    return "=?UTF-8?B?" + Buffer.from(s, "utf8").toString("base64") + "?=";
}

function wrap76(s) {
    return s.replace(/(.{76})/g, "$1\r\n");
}

function cleanName(row) {
    let name = (row["Короткое_имя"] || row["Компания"] || "").trim();
    if (/^Речной порт\s+«/i.test(name)) {
        return name.replace(/^Речной порт\s+«(.+)»$/i, "Речной порт $1");
    }
    const lead = name.match(/^([^()«»]{2,60}?)\s*\(/);
    if (lead && !/^(ООО|ОАО|ЗАО|ЧУП|УП|СООО|ОДО|СП|ИП|КУП|РУП|ГП|ПУП)\b/i.test(lead[1].trim())) {
        name = lead[1].trim();
    }
    const quoted = name.match(/[«"]([^»"]{2,80})[»"]/);
    if (quoted) name = quoted[1].trim();
    const inner = name.match(/«([^«»]+)»?$/);
    if (inner) name = inner[1].trim();
    name = name.replace(/^(ООО|ОАО|ЗАО|ЧУП|УП|СООО|ОДО|СП|ИП|КУП|РУП|ГП|ПУП)\s+/i, "").replace(/^[«"]|[»"]$/g, "").trim();
    return name || (row["Компания"] || "").trim();
}

function chooseTemplate(row) {
    const tplCol = String(row["Шаблон"] || "").trim();
    if (TEMPLATES[tplCol]) return tplCol;
    const seg = row["Сегмент"] || "";
    const name = row["Компания"] || "";
    if (seg === "ИТ и технопарк") return "IT";
    if (seg === "Реклама и маркетинг") return "AD";
    if (seg === "Логистика") return "LOG";
    if (seg === "Медицина, отели, сервис") {
        if (/гостиниц|отел|хостел|санатор|турбаз|гостиничн/i.test(name)) return "HOTEL";
        return "MED";
    }
    if (seg === "Инженерия и строительство") return "ENG";
    if (seg === "Услуги для бизнеса") return "USL";
    if (seg === "Производство и торговля") return "PROD";
    if (/трест|жилстрой|экспертиз|проектн|строймонтаж|строительн\w*\s+управлен/i.test(name)) return "ENG";
    if (/мясо|молок|пекар|хлеб|морожен|савушкин|бремор|санта бремор|белалко|пище|ликеро|маш|бэмз|бэлз|чулоч|материал|комбинат/i.test(name)) return "PROD";
    return "BASE";
}

function subjectFor(row, tpl) {
    const p = loadProfiles()[String(row["E-mail"] || "").toLowerCase()];
    if (p && p.subject) return p.subject;
    const clean = cleanName(row);
    const short = /[«»]/.test(clean) ? clean : `«${clean}»`;
    if (tpl === "IT") return `ИИ-субподряд для компании ${short}`;
    if (tpl === "AD") return `ИИ-контент для ${short}: быстрый пилот`;
    if (tpl === "LOG") return `Меньше ручной работы с документами — пилот для ${short}`;
    if (tpl === "MED" || tpl === "HOTEL") return `${short}: меньше рутины на ресепшене`;
    if (tpl === "ENG") return `ИИ для ${short}: чертежи, объёмы, сметы`;
    return `ИИ для ${short}: документы, коммерческие предложения, качество`;
}

function loadProfiles() {
    try {
        return JSON.parse(fs.readFileSync(PROFILES, "utf8"));
    } catch {
        return {};
    }
}

function loadContacts() {
    try {
        return JSON.parse(fs.readFileSync(CONTACTS, "utf8"));
    } catch {
        return {};
    }
}

function salutationFor(row) {
    const email = String(row["E-mail"] || "").toLowerCase();
    const p = loadProfiles()[email];
    const contact = String(loadContacts()[email] || "").trim();
    if (/^[А-ЯЁ][а-яё-]{1,20}$/.test(contact)) return `Здравствуйте, ${contact}!`;
    if (p && p.salutation) return p.salutation;
    if (p && p.hello) return `Здравствуйте, коллеги из «${p.hello}»!`;
    return `Здравствуйте!`;
}

function profileFor(row, tpl) {
    const p = loadProfiles()[String(row["E-mail"] || "").toLowerCase()];
    return p || FALLBACK[tpl] || FALLBACK.BASE;
}

function formatCases(cases) {
    const items = cases.slice(0, 4);
    return items.map((c, i) => "— " + c + (i === items.length - 1 ? "." : ";")).join("\n");
}

function formatProposals(p) {
    const items = Array.isArray(p.proposals) ? p.proposals.slice(0, 3) : [];
    if (!items.length) return formatCases(p.cases || []);
    return items.map(t => "— " + t).join("\n");
}

function buildBody(row, tpl) {
    const p = profileFor(row, tpl);
    const template = TEMPLATES[tpl] || TEMPLATES.BASE;
    return template.replace(/\{\{salutation\}\}/g, salutationFor(row)).replace(/\{\{company\}\}/g, cleanName(row)).replace(/\{\{what\}\}/g, p.what).replace(/\{\{proposals\}\}/g, formatProposals(p)).replace(/\{\{signature\}\}/g, SIGNATURE);
}

function buildMessage(cfg, row, toEmail, opts) {
    const tpl = chooseTemplate(row);
    let subject = subjectFor(row, tpl);
    let body = buildBody(row, tpl);
    const toName = cleanName(row) || toEmail;
    if (opts.test) {
        subject = "[ТЕСТ] " + subject;
        body = "Это тестовое письмо для проверки отправки. Реальному получателю оно не ушло.\n\n" + body;
    }
    const fromDomain = (String(cfg.fromEmail).split("@")[1] || "example.com").trim();
    const messageId = `<${Date.now()}.${crypto.randomBytes(6).toString("hex")}@${fromDomain}>`;
    const headers = [ `From: ${encodeHeader(cfg.fromName)} <${cfg.fromEmail}>`, `To: ${encodeHeader(toName)} <${toEmail}>`, `Subject: ${encodeHeader(subject)}`, `Date: ${(new Date).toUTCString()}`, `Message-ID: ${messageId}`, `Reply-To: ${cfg.fromEmail}`, "MIME-Version: 1.0", "Content-Type: text/plain; charset=UTF-8", "Content-Transfer-Encoding: base64", `List-Unsubscribe: <mailto:${cfg.fromEmail}?subject=unsubscribe>`, "List-Unsubscribe-Post: List-Unsubscribe=One-Click" ].join("\r\n");
    const data = headers + "\r\n\r\n" + wrap76(Buffer.from(body, "utf8").toString("base64")) + "\r\n";
    return {
        subject: subject,
        body: body,
        data: data,
        messageId: messageId,
        tpl: tpl,
        toName: toName
    };
}

class SmtpClient {
    constructor(cfg) {
        this.host = cfg.host;
        this.port = cfg.port;
        this.secure = cfg.secure;
        this.timeout = 45e3;
        this.buffer = "";
        this.responses = [];
        this.waiters = [];
        this.closed = false;
    }
    connect() {
        return new Promise((resolve, reject) => {
            const onError = e => reject(e);
            const options = {
                host: this.host,
                port: this.port
            };
            if (this.secure) {
                this.socket = tls.connect({
                    ...options,
                    servername: this.host
                }, () => {
                    this.socket.removeListener("error", onError);
                    resolve();
                });
            } else {
                this.socket = net.connect(options, () => {
                    this.socket.removeListener("error", onError);
                    resolve();
                });
            }
            this.socket.once("error", onError);
            this.socket.setTimeout(this.timeout, () => reject(new Error("SMTP: таймаут подключения")));
        }).then(async () => {
            this._attach();
            const greet = await this.readResponse();
            if (greet.code !== 220) throw new Error("SMTP приветствие: " + greet.text);
            await this._ehlo();
            if (!this.secure) {
                const r = await this.cmd("STARTTLS");
                if (r.code !== 220) throw new Error("STARTTLS: " + r.text);
                const plain = this.socket;
                plain.removeAllListeners("data");
                plain.removeAllListeners("error");
                plain.removeAllListeners("close");
                plain.removeAllListeners("timeout");
                this.buffer = "";
                this.responses = [];
                this.waiters = [];
                this.socket = tls.connect({
                    socket: plain,
                    servername: this.host
                });
                await new Promise((res, rej) => {
                    this.socket.once("secureConnect", res);
                    this.socket.once("error", rej);
                });
                this._attach();
                await this._ehlo();
            }
        });
    }
    _attach() {
        this.socket.on("data", d => {
            this.buffer += d.toString("utf8");
            this._flush();
        });
        this.socket.on("error", e => this._fail(e));
        this.socket.on("close", () => this._fail(new Error("SMTP: соединение закрыто")));
        this.socket.setTimeout(this.timeout, () => this._fail(new Error("SMTP: таймаут")));
    }
    _flush() {
        while (true) {
            const lines = this.buffer.split(/\r?\n/);
            let end = -1;
            for (let i = 0; i < lines.length; i++) {
                if (/^\d{3} /.test(lines[i])) {
                    end = i;
                    break;
                }
            }
            if (end === -1) return;
            const chunk = lines.slice(0, end + 1);
            this.buffer = lines.slice(end + 1).join("\n");
            const code = parseInt(chunk[end].slice(0, 3), 10);
            const text = chunk.join("\n");
            const waiter = this.waiters.shift();
            if (waiter) waiter.resolve({
                code: code,
                text: text
            }); else this.responses.push({
                code: code,
                text: text
            });
        }
    }
    _fail(err) {
        if (this.closed) return;
        this.closed = true;
        try {
            this.socket.destroy();
        } catch (_) {}
        for (const w of this.waiters.splice(0)) w.reject(err);
    }
    readResponse() {
        if (this.responses.length) return Promise.resolve(this.responses.shift());
        return new Promise((resolve, reject) => this.waiters.push({
            resolve: resolve,
            reject: reject
        }));
    }
    async cmd(line) {
        if (this.closed) throw new Error("SMTP: соединение закрыто");
        this.socket.write(line + "\r\n");
        return this.readResponse();
    }
    async _ehlo() {
        const r = await this.cmd("EHLO example.com");
        if (r.code !== 250) throw new Error("EHLO: " + r.text);
    }
    async auth(user, pass) {
        let r = await this.cmd("AUTH LOGIN");
        if (r.code !== 334) throw new Error("AUTH LOGIN: " + r.text);
        r = await this.cmd(Buffer.from(user, "utf8").toString("base64"));
        if (r.code !== 334) throw new Error("AUTH user: " + r.text);
        r = await this.cmd(Buffer.from(pass, "utf8").toString("base64"));
        if (r.code !== 235) {
            const e = new Error("SMTP auth: " + r.text);
            e.auth = true;
            throw e;
        }
    }
    async send(from, to, data) {
        let r = await this.cmd(`MAIL FROM:<${from}>`);
        if (r.code !== 250) throw new Error("MAIL FROM: " + r.text);
        r = await this.cmd(`RCPT TO:<${to}>`);
        if (r.code !== 250 && r.code !== 251) throw new Error("RCPT TO: " + r.text);
        r = await this.cmd("DATA");
        if (r.code !== 354) throw new Error("DATA: " + r.text);
        this.socket.write(data + ".\r\n");
        r = await this.readResponse();
        if (r.code !== 250) throw new Error("Отправка: " + r.text);
    }
    close() {
        if (this.closed) return;
        this.closed = true;
        try {
            this.socket.write("QUIT\r\n");
        } catch (_) {}
        try {
            this.socket.end();
        } catch (_) {}
    }
}

function imapQuote(s) {
    return '"' + String(s).replace(/\\/g, "\\\\").replace(/"/g, '\\"') + '"';
}

function lastQuoted(line) {
    const m = line.match(/"(?:[^"\\]|\\.)*"\s*$/);
    if (!m) return "";
    return m[0].replace(/^"/, "").replace(/"\s*$/, "").replace(/\\(.)/g, "$1");
}

class ImapClient {
    constructor(cfg) {
        this.host = cfg.host;
        this.port = cfg.port;
        this.user = cfg.user;
        this.pass = cfg.pass;
        this.timeout = 3e4;
        this.buffer = "";
        this.lineWaiter = null;
        this.tagN = 0;
        this.closed = false;
    }
    connect() {
        return new Promise((resolve, reject) => {
            this.socket = tls.connect({
                host: this.host,
                port: this.port,
                servername: this.host
            }, resolve);
            this.socket.once("error", reject);
            this.socket.setTimeout(this.timeout, () => reject(new Error("IMAP: таймаут подключения")));
        }).then(async () => {
            this.socket.on("error", e => this._fail(e));
            this.socket.on("close", () => this._fail(new Error("IMAP: соединение закрыто")));
            this.socket.setTimeout(this.timeout, () => this._fail(new Error("IMAP: таймаут")));
            this.socket.on("data", d => {
                this.buffer += d.toString("utf8");
                if (this.lineWaiter && this.buffer.indexOf("\n") >= 0) {
                    const w = this.lineWaiter;
                    this.lineWaiter = null;
                    w.resolve();
                }
            });
            const greet = await this._nextLine();
            if (!/^\* (OK|PREAUTH)/i.test(greet)) throw new Error("IMAP приветствие: " + greet);
        });
    }
    _nextLine() {
        const i = this.buffer.indexOf("\n");
        if (i >= 0) {
            const line = this.buffer.slice(0, i).replace(/\r$/, "");
            this.buffer = this.buffer.slice(i + 1);
            return Promise.resolve(line);
        }
        return new Promise((resolve, reject) => {
            this.lineWaiter = {
                resolve: () => {
                    const j = this.buffer.indexOf("\n");
                    const line = this.buffer.slice(0, j).replace(/\r$/, "");
                    this.buffer = this.buffer.slice(j + 1);
                    resolve(line);
                },
                reject: reject
            };
        });
    }
    _fail(err) {
        if (this.closed) return;
        this.closed = true;
        try {
            this.socket.destroy();
        } catch (_) {}
        if (this.lineWaiter) {
            const w = this.lineWaiter;
            this.lineWaiter = null;
            w.reject(err);
        }
    }
    async exec(cmd) {
        if (this.closed) throw new Error("IMAP: соединение закрыто");
        const tag = "B" + ++this.tagN;
        this.socket.write(tag + " " + cmd + "\r\n");
        const lines = [];
        while (true) {
            const line = await this._nextLine();
            lines.push(line);
            if (line.startsWith(tag + " ")) {
                const text = line.slice(tag.length + 1);
                if (!/^OK\b/i.test(text)) {
                    const e = new Error("IMAP " + cmd.split(" ")[0] + ": " + text);
                    if (/^LOGIN\b/i.test(cmd)) e.auth = true;
                    throw e;
                }
                return lines;
            }
        }
    }
    async login() {
        await this.exec("LOGIN " + imapQuote(this.user) + " " + imapQuote(this.pass));
    }
    async findSentFolder() {
        const lines = await this.exec('LIST "" "*"');
        const folders = lines.filter(l => /^\* (LIST|LSUB)\b/i.test(l)).map(l => ({
            line: l,
            name: lastQuoted(l)
        })).filter(f => f.name);
        const special = folders.find(f => /\\Sent\b/i.test(f.line));
        if (special) return special.name;
        const guess = folders.find(f => /(^|[\s/])(sent|отправлен)/i.test(f.name));
        return guess ? guess.name : "[Gmail]/Sent Mail";
    }
    async append(folder, raw, when) {
        const tag = "B" + ++this.tagN;
        const bytes = Buffer.from(raw, "utf8");
        const stamp = when ? ' "' + when + '"' : "";
        this.socket.write(`${tag} APPEND ${imapQuote(folder)} (\\Seen)${stamp} {${bytes.length}}\r\n`);
        const first = await this._nextLine();
        if (!first.startsWith("+")) throw new Error("IMAP APPEND: " + first);
        this.socket.write(bytes);
        this.socket.write("\r\n");
        while (true) {
            const line = await this._nextLine();
            if (line.startsWith(tag + " ")) {
                const text = line.slice(tag.length + 1);
                if (!/^OK\b/i.test(text)) throw new Error("IMAP APPEND: " + text);
                const uid = text.match(/APPENDUID\s+\d+\s+(\d+)/i);
                return uid ? uid[1] : null;
            }
        }
    }
    close() {
        if (this.closed) return;
        const tag = "B" + ++this.tagN;
        try {
            this.socket.write(tag + " LOGOUT\r\n");
        } catch (_) {}
        try {
            this.socket.end();
        } catch (_) {}
        this.closed = true;
    }
}

async function saveCopy(cfg, raw) {
    const imap = new ImapClient({
        host: process.env.IMAP_HOST || "imap.hoster.by",
        port: Number(process.env.IMAP_PORT || 993),
        user: cfg.user,
        pass: cfg.pass
    });
    try {
        await imap.connect();
        await imap.login();
        const folder = process.env.IMAP_SENT_FOLDER || await imap.findSentFolder();
        const uid = await imap.append(folder, raw);
        imap.close();
        return {
            folder: folder,
            uid: uid
        };
    } catch (e) {
        imap.close();
        throw e;
    }
}

async function saveGmailCopy(raw) {
    const user = process.env.GMAIL_IMAP_USER || "";
    const pass = process.env.GMAIL_IMAP_PASS || "";
    if (!user || !pass) return null;
    const imap = new ImapClient({
        host: "imap.gmail.com",
        port: 993,
        user: user,
        pass: pass
    });
    try {
        await imap.connect();
        await imap.login();
        const folder = process.env.GMAIL_SENT_FOLDER || await imap.findSentFolder();
        const uid = await imap.append(folder, raw);
        imap.close();
        return {
            folder: folder,
            uid: uid
        };
    } catch (e) {
        imap.close();
        throw e;
    }
}

function sleep(ms) {
    return new Promise(r => setTimeout(r, ms));
}

function logCells() {
    if (!fs.existsSync(LOG)) return [];
    return fs.readFileSync(LOG, "utf8").split(/\r?\n/).filter(Boolean).map(l => l.split("\t"));
}

function sentToday() {
    const today = (new Date).toISOString().slice(0, 10);
    return logCells().filter(c => c[2] === "OK" && String(c[0]).startsWith(today)).length;
}

function spamGuard() {
    const recent = logCells().slice(-12);
    if (recent.length < 8) return null;
    const bad = recent.filter(c => c[2] === "ERROR").length;
    if (bad / recent.length < .3) return null;
    return `за последние ${recent.length} запусков ошибок: ${bad}`;
}

async function main() {
    loadEnv();
    const args = process.argv.slice(2);
    const dryRun = args.includes("--dry-run");
    const test = args.includes("--test");
    const toArg = args.find(a => a.startsWith("--to="));
    const manualTo = toArg ? toArg.slice(5).trim().toLowerCase() : null;
    const testToArg = args.find(a => a.startsWith("--test-to="));
    const testTo = testToArg ? testToArg.slice(10).trim().toLowerCase() : null;
    const isTest = test || !!testTo;
    if (fs.existsSync(PAUSE) && !dryRun) {
        console.log("Отправка на паузе: " + PAUSE);
        console.log("Удалите файл PAUSE, чтобы продолжить.");
        return;
    }
    const cfg = {
        host: process.env.SMTP_HOST || "smtp.hoster.by",
        port: Number(process.env.SMTP_PORT || 465),
        secure: String(process.env.SMTP_SECURE || "true").toLowerCase() === "true",
        user: process.env.SMTP_USER || process.env.FROM_EMAIL || "",
        pass: process.env.SMTP_PASS || "",
        fromName: process.env.FROM_NAME || "Внедрено",
        fromEmail: process.env.FROM_EMAIL || process.env.SMTP_USER || ""
    };
    const rows = loadQueue();
    const state = loadState();
    const dailyLimit = Number(process.env.DAILY_LIMIT || 10);
    if (!isTest && !manualTo) {
        const todayCount = sentToday();
        if (todayCount >= dailyLimit) {
            console.log(`Дневной лимит исчерпан: сегодня отправлено ${todayCount} из ${dailyLimit}.`);
            return;
        }
        const guard = spamGuard();
        if (guard) {
            fs.writeFileSync(PAUSE, `Автопауза: ${guard}, ${(new Date).toISOString()}\r\n`, "utf8");
            console.error(`Автопауза: ${guard}.`);
            console.error("Проверьте sent.log и причину ошибок, устраните её и удалите файл PAUSE.");
            process.exit(5);
        }
    }
    if (state.inflight && !state.sent[state.inflight.email]) {
        state.sent[state.inflight.email] = {
            ts: state.inflight.ts,
            status: "unknown"
        };
        log(`${(new Date).toISOString()}\t${state.inflight.email}\tUNKNOWN\tпредыдущая отправка прервана, пропущено`);
        delete state.inflight;
        saveState(state);
    }
    let row = null;
    if (manualTo) {
        row = rows.find(r => r["E-mail"].toLowerCase() === manualTo);
        if (!row) {
            console.error("Адрес не найден в queue.csv: " + manualTo);
            process.exit(3);
        }
    } else {
        const rank = {
            A: 0,
            B: 1,
            C: 2
        };
        const sorted = rows.slice().sort((a, b) => (rank[a["Приоритет"]] ?? 9) - (rank[b["Приоритет"]] ?? 9) || Number(a["№"]) - Number(b["№"]));
        row = sorted.find(r => !state.sent[r["E-mail"]] && (state.attempts[r["E-mail"]] || 0) < 3);
    }
    if (!row) {
        console.log("Очередь пуста: все адреса отправлены или исчерпаны попытки.");
        return;
    }
    const toEmail = testTo || (test ? cfg.fromEmail : row["E-mail"]);
    const msg = buildMessage(cfg, row, toEmail, {
        test: isTest
    });
    if (dryRun) {
        console.log("РЕЖИМ ПРОВЕРКИ (письмо не отправляется)");
        console.log("Кому: " + toEmail);
        console.log("Тема: " + msg.subject);
        console.log("Шаблон: " + msg.tpl);
        console.log("");
        console.log(msg.body);
        return;
    }
    if (!cfg.user || !cfg.pass) {
        console.error("Нет доступа к SMTP. Создайте файл .env по образцу .env.example");
        console.error("и укажите пароль ящика info@example.com в SMTP_PASS.");
        process.exit(3);
    }
    const jitter = isTest || args.includes("--no-jitter") ? 0 : Number(process.env.JITTER_MIN || 0);
    if (jitter > 0) {
        const ms = Math.floor(Math.random() * jitter * 6e4);
        console.log(`Пауза ${Math.round(ms / 1e3)} сек. перед отправкой...`);
        await sleep(ms);
    }
    state.inflight = {
        email: row["E-mail"],
        ts: (new Date).toISOString()
    };
    saveState(state);
    const client = new SmtpClient(cfg);
    try {
        await client.connect();
        await client.auth(cfg.user, cfg.pass);
        await client.send(cfg.fromEmail, toEmail, msg.data);
        client.close();
        let copyNote = "SENT-SKIP";
        if (String(process.env.SAVE_TO_SENT || "true").toLowerCase() !== "false") {
            try {
                const copy = await saveCopy(cfg, msg.data);
                copyNote = "SENT-OK" + (copy.uid ? "/" + copy.uid : "");
                console.log("Копия в «" + copy.folder + "» сохранена.");
            } catch (e) {
                copyNote = "SENT-ERR";
                console.error("Копия в «Отправленные» не сохранена: " + e.message);
            }
        }
        if (process.env.GMAIL_IMAP_USER && process.env.GMAIL_IMAP_PASS) {
            try {
                const gcopy = await saveGmailCopy(msg.data);
                copyNote += " GMAIL-OK" + (gcopy.uid ? "/" + gcopy.uid : "");
                console.log("Копия в Gmail «" + gcopy.folder + "» сохранена.");
            } catch (e) {
                copyNote += " GMAIL-ERR";
                console.error("Копия в Gmail «Отправленные» не сохранена: " + e.message);
            }
        } else {
            copyNote += " GMAIL-NOCREDS";
        }
        if (!isTest) {
            state.sent[row["E-mail"]] = {
                ts: (new Date).toISOString(),
                status: "sent"
            };
            delete state.attempts[row["E-mail"]];
        }
        delete state.inflight;
        saveState(state);
        log(`${(new Date).toISOString()}\t${toEmail}\t${isTest ? "TEST" : "OK"}\t${msg.messageId}\t${copyNote}`);
        console.log("Отправлено: " + toEmail);
        console.log("Тема: " + msg.subject);
    } catch (e) {
        client.close();
        delete state.inflight;
        if (!isTest) state.attempts[row["E-mail"]] = (state.attempts[row["E-mail"]] || 0) + 1;
        saveState(state);
        log(`${(new Date).toISOString()}\t${toEmail}\tERROR\t${String(e.message).replace(/\s+/g, " ")}`);
        if (e.auth) {
            fs.writeFileSync(PAUSE, "SMTP authentication failed at " + (new Date).toISOString() + "\r\n" + e.message + "\r\n", "utf8");
            console.error("Ошибка авторизации SMTP. Отправка поставлена на паузу.");
            console.error("Проверьте SMTP_USER и пароль ящика info@example.com в .env, затем удалите файл PAUSE.");
            process.exit(4);
        }
        console.error("Ошибка отправки: " + e.message);
        process.exit(1);
    }
}

if (require.main === module) {
    main().catch(e => {
        console.error("Критическая ошибка: " + e.message);
        process.exit(1);
    });
}

module.exports = {
    SmtpClient: SmtpClient,
    ImapClient: ImapClient,
    saveCopy: saveCopy,
    loadEnv: loadEnv,
    buildMessage: buildMessage,
    loadQueue: loadQueue,
    chooseTemplate: chooseTemplate,
    parseCsv: parseCsv
};
