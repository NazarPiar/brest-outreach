"use strict";

const fs = require("fs");

const path = require("path");

const {proposalFor: proposalFor} = require("./proposals");

const ROOT = __dirname;

const LEADS = path.join(ROOT, "leads-brest.json");

const QUEUE = path.join(ROOT, "queue.csv");

const PROFILES = path.join(ROOT, "profiles.json");

const REVIEW = path.join(ROOT, "campaign-review.txt");

const EXCLUDE = [ /Госэнергогазнадзор/i ];

const SEGMENT = {
    "ИТ, ТЕХНОПАРК, ЦИФРОВЫЕ КОМПАНИИ": "ИТ и технопарк",
    "РЕКЛАМА, МАРКЕТИНГ, DIGITAL": "Реклама и маркетинг",
    "ЛОГИСТИКА И ТРАНСПОРТ": "Логистика",
    "МЕДИЦИНА, ОТЕЛИ, ТУРИЗМ": "Медицина, отели, сервис",
    "ЧАСТНОЕ ПРОИЗВОДСТВО И ТОРГОВЛЯ": "Производство и торговля",
    "СРЕДНИЙ И КРУПНЫЙ ЧАСТНЫЙ БИЗНЕС": "Крупный бизнес",
    "УСЛУГИ ДЛЯ БИЗНЕСА": "Услуги для бизнеса"
};

const ENG_RE = /строительств|под ключ|кровл|сантех|потолк|окна|двери|ворота|шлагбаум|гидроизоляц|металлоконструкц|сэндвич|быстровозводим|скважин|теплоснабж|энергосбереж|энергонадзор|проектн|смет|благоустройств|монтажн/i;

const ENG_NAME_RE = /трест|жилстрой|строймонтаж|стройтрест|стройуправлен|строительн\S*\s+(компани|управлен|трест|подряд)|кровл|сантехмонтаж|отделк/i;

const HOTEL_RE = /гостиниц|отел|хостел|санатор|турбаз|туристич|сельск\S*\s+туризм/i;

const IT_RE = /сайт|приложен|CRM|ERP|программн|ПО для|софт|автоматизац|мониторинг|цифров|консалтинг|интеграц|СКУД|видеонаблюден|видеоаналитик|расчётн|расчетн|платеж|бухгалтер|кадров|юридическ|перевод|реклам|дизайн|SEO|WEB/i;

const GLOSS = [ [ /OCR накладных/gi, "распознавание накладных" ], [ /OCR документов/gi, "распознавание документов" ], [ /OCR/gi, "распознавание документов" ], [ /КП/g, "коммерческие предложения" ], [ /ТЗ/g, "технические задания" ], [ /СКУД/g, "системы контроля доступа" ] ];

function cleanWhat(s) {
    let w = s.replace(/Заход\s*:[^.]*\.?/gi, "").replace(/\s*[ABC]\.?\s*$/, "").trim();
    w = w.split(/\.\s+/)[0].replace(/\.+$/, "").trim();
    if (!w) w = "бизнес";
    if (/^[А-ЯЁA-Z]{2,}/.test(w)) return w;
    return w.charAt(0).toLowerCase() + w.slice(1);
}

function cleanShort(s) {
    let n = String(s || "").trim();
    if ((n.match(/«/g) || []).length > (n.match(/»/g) || []).length) {
        n = n.slice(n.lastIndexOf("«") + 1).trim();
    }
    n = n.replace(/^(ООО|ОАО|ЗАО|ЧУП|УП|СООО|ОДО|СП|ИП|КУП|РУП|ГП|ПУП|Учреждение|Общество с ограниченной ответственностью)\s+/i, "");
    const q = n.match(/[«"]([^»"]{2,80})[»"]/);
    if (q) n = q[1].trim();
    n = n.replace(/^[«"]|[»"]$/g, "").trim();
    return n || String(s || "").trim();
}

const POLISH = {
    "каталог": "каталог продукции: карточки и описания",
    "контент": "контент для сайта и соцсетей",
    "отчёты": "автоматическая отчётность",
    "подбор": "подбор под задачу клиента",
    "документы": "распознавание документов",
    "сметы": "сметы и объёмы работ",
    "спецификации": "спецификации и коммерческие предложения",
    "интеграции": "интеграции с 1С и CRM",
    "алерты": "оповещения об отклонениях",
    "бронирования": "ответы по бронированиям",
    "напоминания": "напоминания пациентам",
    "ассистент": "ассистент для сотрудников",
    "ИИ-ассистент": "ассистент для сотрудников",
    "ИИ-модули": "ИИ-модули под ваши продукты",
    "чат-боты": "чат-боты для клиентов",
    "чат-бот": "чат-бот для клиентов",
    "визуализация": "визуализация для клиента",
    "конфигуратор": "конфигуратор заказа",
    "копирайт": "тексты для сайта",
    "переводы": "переводы документов",
    "фото": "обработка фото",
    "карточки": "карточки товара",
    "закупки": "анализ закупок",
    "расчёт": "расчёт стоимости",
    "качество": "контроль качества",
    "аналитика": "аналитика продаж",
    "статусы": "статусы заявок",
    "планировки": "планировки и схемы",
    "замеры": "обработка замеров",
    "макеты": "макеты для печати",
    "тексты": "тексты для сайта",
    "отзывы": "разбор отзывов",
    "документация": "работа с документацией",
    "автозаказы": "автоматические заказы",
    "автопостинг": "автопостинг",
    "ИИ-гид": "гид по каталогу",
    "голосовой/чат-бот": "голосовой и чат-бот",
    "разбор писем/заявок": "разбор писем и заявок",
    "ассистенты для врачей/продавцов": "ассистенты для врачей и продавцов",
    "примерка/визуализация": "примерка и визуализация",
    "калькулятор/конфигуратор": "калькулятор-конфигуратор",
    "расчёт/подбор": "расчёт и подбор под заказ",
    "подбор линии": "подбор линии оборудования",
    "подбор модели": "подбор модели по параметрам",
    "подбор запчасти по фото/VIN": "подбор запчасти по фото или VIN",
    "подбор цвета/продукта": "подбор цвета и продукта",
    "распознавание документов паспортов": "распознавание паспортов оборудования"
};

function polishCase(s) {
    const key = s.trim();
    if (POLISH[key]) return POLISH[key];
    if (/^RAG$/i.test(key)) return "поиск по базе знаний";
    return s;
}

function cleanCases(s) {
    let c = s.replace(/Заход\s*:[^.]*\.?/gi, "").replace(/\s*[ABC]\.?\s*$/, "").trim().replace(/\.+$/, "");
    for (const [re, to] of GLOSS) c = c.replace(re, to);
    c = c.replace(/\b(\p{L}+)(\s+\1\b)+/giu, "$1");
    const items = c.split(/,\s*/).map(x => polishCase(x.trim().replace(/\.$/, ""))).filter(Boolean);
    const seen = new Set;
    const out = [];
    for (let it of items) {
        it = it.replace(/^и\s+/i, "");
        const key = it.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        out.push(it);
        if (out.length === 4) break;
    }
    return out;
}

function isPerson(name) {
    return /^[А-ЯЁ][а-яё-]+\s+[А-ЯЁ]\.\s?[А-ЯЁ]\.$/.test(name.trim());
}

const SUBJ_FOCUS = {
    "Санта Рест": "заявки и бронирования",
    "4ROOM Мир Живых Игр": "заявки на праздники",
    "Юш-Ан-Трэвел": "туры и бронирования",
    AUTOEVOLUTION: "таможенные документы",
    "Белполкард": "заказы и макеты карт",
    "Гутик С.В.": "аренда авто без рутины",
    "Денси": "заявки на ремонт"
};

const OFFER_OVERRIDES = {
    "4ROOM Мир Живых Игр": "разбор заявок, ответы гостям, контент, отчёты",
    "Санта Рест": "бот бронирования, ответы гостям, контент, отзывы"
};

function chooseTpl(section, short, desc) {
    const d = short + " " + desc;
    if (section === "ИТ, ТЕХНОПАРК, ЦИФРОВЫЕ КОМПАНИИ") {
        if (IT_RE.test(d)) return "IT";
        return ENG_RE.test(d) || ENG_NAME_RE.test(short) ? "ENG" : "PROD";
    }
    if (section === "РЕКЛАМА, МАРКЕТИНГ, DIGITAL" && !/пластиков/i.test(d)) return "AD";
    if (/мероприят|праздник|торжеств|аренда|прокат|шиномонтаж|автосервис|таможен|турфирм|туристическ\S*\s+агентств/i.test(d)) return "USL";
    if (/перевоз|логистик|экспедир|грузоперевоз|грузов|грузы|груза|склад|TIR|CMR/i.test(desc) && !/оборудован|запчаст|техник|навигац|аренд|прокат|ремонт/i.test(desc)) return "LOG";
    if (section === "ЛОГИСТИКА И ТРАНСПОРТ" && !/оборудован|запчаст|техник|навигац|аренд|прокат|ремонт/i.test(d)) return "LOG";
    if (section === "МЕДИЦИНА, ОТЕЛИ, ТУРИЗМ") return HOTEL_RE.test(d) ? "HOTEL" : "MED";
    if (section === "УСЛУГИ ДЛЯ БИЗНЕСА") return "USL";
    if (/магазин|торговл|опт/i.test(d)) return "PROD";
    if (ENG_RE.test(d) || ENG_NAME_RE.test(short)) return "ENG";
    return "PROD";
}

function subjectFor(tpl, short, person, focus, cases) {
    if (!focus || /^ИИ\b|^ИИ-/i.test(focus)) {
        focus = cases.find(c => !/^ИИ\b|^ИИ-/i.test(c)) || "рутинные задачи";
        focus = focus.replace(/^OCR$/i, "распознавание документов").replace(/^OCR\s+/i, "распознавание ").replace(/^AI-/i, "");
    }
    const nm = person ? "" : `«${short}» — `;
    const nmColon = person ? "" : `«${short}»: `;
    if (tpl === "IT") return person ? "ИИ-субподряд для ваших проектов" : `ИИ-субподряд для «${short}»`;
    if (tpl === "AD") return `${nm}ИИ-контент без рутины`;
    if (tpl === "LOG") return person ? "Меньше рутины с документами в перевозках" : `${nmColon}меньше рутины с документами`;
    if (tpl === "MED") return person ? "Меньше рутины у администраторов клиники" : `${nmColon}меньше рутины у администраторов`;
    if (tpl === "HOTEL") return person ? "Меньше рутины на ресепшене" : `${nmColon}меньше рутины на ресепшене`;
    if (tpl === "ENG") return `${nm}ИИ для смет и документов`;
    return `${nm}ИИ: ${focus}`;
}

function main() {
    const leads = JSON.parse(fs.readFileSync(LEADS, "utf8"));
    const rows = [];
    const profiles = {};
    const review = [];
    const seen = new Set;
    let skipped = 0;
    for (const l of leads) {
        const email = String(l.email || "").trim().toLowerCase();
        if (!email || !email.includes("@")) continue;
        if (EXCLUDE.some(re => re.test(l.short) || re.test(l.name))) {
            skipped++;
            continue;
        }
        if (seen.has(email)) {
            skipped++;
            continue;
        }
        seen.add(email);
        const person = isPerson(l.short) || l.short === "Стоматология";
        const short = cleanShort(l.short);
        const [rawWhat, rawCases = ""] = l.description.replace(/\s*[ABC]\.?\s*$/, "").split(/ИИ\s*:/);
        const what = cleanWhat(rawWhat || "");
        const tpl = chooseTpl(l.section, short, what);
        const cases = cleanCases(rawCases);
        const subjectCases = rawCases.split(/,\s*/).map(x => x.trim().replace(/\.$/, "")).filter(Boolean);
        const props = proposalFor(OFFER_OVERRIDES[short] || l.offer);
        const focus = SUBJ_FOCUS[short];
        const subject = focus ? person ? `ИИ: ${focus}` : `«${short}» — ИИ: ${focus}` : subjectFor(tpl, short, person, props.length ? props[0].label : "", subjectCases);
        rows.push({
            company: l.name,
            short: short,
            email: email,
            segment: SEGMENT[l.section] || "Производство и торговля",
            priority: l.priority || "C",
            site: l.site || "",
            subject: subject,
            tpl: tpl
        });
        profiles[email] = {
            name: l.name,
            hello: person ? "" : short,
            salutation: person ? "Здравствуйте!" : "",
            what: what,
            cases: cases,
            proposals: props.map(p => p.text),
            subject: subject
        };
        review.push([ email, short, tpl, l.priority || "C", subject, "Сфера: " + what, "Задачи: " + cases.join("; "), "Предложения: " + props.map(p => p.text).join(" / ") ].join(" | "));
    }
    const header = [ "№", "Компания", "Короткое_имя", "E-mail", "Сегмент", "Приоритет", "Сайт", "Тема", "Шаблон", "Статус", "Комментарий" ];
    const esc = v => '"' + String(v).replace(/"/g, '""') + '"';
    const lines = [ header.map(esc).join(";") ];
    rows.forEach((r, i) => {
        lines.push([ i + 1, r.company, r.short, r.email, r.segment, r.priority, r.site, r.subject, r.tpl, "", "" ].map(esc).join(";"));
    });
    fs.writeFileSync(QUEUE, "\ufeff" + lines.join("\r\n") + "\r\n", "utf8");
    fs.writeFileSync(PROFILES, JSON.stringify(profiles, null, 1), "utf8");
    fs.writeFileSync(REVIEW, review.join("\r\n") + "\r\n", "utf8");
    const byTpl = {};
    const byPrio = {};
    for (const r of rows) {
        byTpl[r.tpl] = (byTpl[r.tpl] || 0) + 1;
        byPrio[r.priority] = (byPrio[r.priority] || 0) + 1;
    }
    console.log("Адресов в очереди: " + rows.length + " (пропущено " + skipped + ")");
    console.log("Шаблоны:", byTpl);
    console.log("Приоритеты:", byPrio);
}

main();
