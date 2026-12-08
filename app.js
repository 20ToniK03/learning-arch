/* ============================================================
   Учебник по архитектуре ПО — интерактивность и тест
   ============================================================ */
(function () {
  "use strict";

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const LETTERS = ["A", "B", "C", "D"];

  /* ---------------- тема ---------------- */
  const themeKey = "arch-textbook-theme";
  const root = document.documentElement;
  const savedTheme = localStorage.getItem(themeKey);
  if (savedTheme === "dark") root.setAttribute("data-theme", "dark");
  syncThemeIcon();

  function syncThemeIcon() {
    const dark = root.getAttribute("data-theme") === "dark";
    $$(".theme-toggle").forEach((b) => {
      b.innerHTML = dark ? "☀️ <span>Светлая тема</span>" : "🌙 <span>Тёмная тема</span>";
      b.setAttribute("aria-label", dark ? "Включить светлую тему" : "Включить тёмную тему");
    });
  }

  $$(".theme-toggle").forEach((btn) => {
    btn.addEventListener("click", () => {
      const dark = root.getAttribute("data-theme") === "dark";
      if (dark) root.removeAttribute("data-theme");
      else root.setAttribute("data-theme", "dark");
      localStorage.setItem(themeKey, dark ? "light" : "dark");
      syncThemeIcon();
    });
  });

  /* ---------------- мобильное меню ---------------- */
  const sidebar = $(".sidebar");
  const overlay = $(".overlay");
  const navToggle = $(".nav-toggle");

  function setNav(open) {
    if (!sidebar) return;
    sidebar.classList.toggle("open", open);
    overlay.classList.toggle("show", open);
    document.body.classList.toggle("no-scroll", open);
    if (navToggle) navToggle.setAttribute("aria-expanded", String(open));
  }
  if (navToggle) navToggle.addEventListener("click", () => setNav(!sidebar.classList.contains("open")));
  if (overlay) overlay.addEventListener("click", () => setNav(false));
  $$(".nav a").forEach((a) => a.addEventListener("click", () => setNav(false)));

  /* ---------------- прогресс чтения ---------------- */
  const progress = $("#read-progress");
  function onScroll() {
    const doc = document.documentElement;
    const max = doc.scrollHeight - window.innerHeight;
    const p = max > 0 ? (window.scrollY / max) * 100 : 0;
    if (progress) progress.style.width = p + "%";
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  /* ---------------- активный пункт меню ---------------- */
  const navLinks = $$(".nav a");
  const sections = navLinks
    .map((a) => document.getElementById(a.getAttribute("href").slice(1)))
    .filter(Boolean);

  if ("IntersectionObserver" in window && sections.length) {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          navLinks.forEach((a) => a.classList.toggle("active", a.getAttribute("href") === "#" + entry.target.id));
        });
      },
      { rootMargin: "-15% 0px -72% 0px", threshold: 0 }
    );
    sections.forEach((s) => io.observe(s));
  }

  /* ---------------- утилиты ---------------- */
  function toast(message) {
    let el = $(".toast");
    if (!el) {
      el = document.createElement("div");
      el.className = "toast";
      document.body.appendChild(el);
    }
    el.textContent = message;
    el.classList.add("show");
    clearTimeout(el._t);
    el._t = setTimeout(() => el.classList.remove("show"), 2200);
  }

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function plural(n, one, few, many) {
    const mod10 = n % 10;
    const mod100 = n % 100;
    if (mod10 === 1 && mod100 !== 11) return one;
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
    return many;
  }

  const TOPICS = window.QUIZ_TOPICS || [];
  const GLOSSARY = window.GLOSSARY || [];
  const totalQuestions = TOPICS.reduce((s, t) => s + t.questions.length, 0);

  /* ---------------- глоссарий ---------------- */
  const glossList = $("#gloss-list");
  const glossSearch = $("#gloss-search");
  const glossFilter = $("#gloss-filter");
  const glossCount = $("#gloss-count");

  if (glossList && GLOSSARY.length) {
    const cats = Array.from(new Set(GLOSSARY.map((g) => g.k))).sort((a, b) => {
      const rank = (s) => {
        if (s === "UML") return 3.5;
        const m = s.match(/\d+/);
        return m ? parseInt(m[0], 10) : 99;
      };
      return rank(a) - rank(b);
    });
    cats.forEach((c) => {
      const opt = document.createElement("option");
      opt.value = c;
      opt.textContent = c;
      glossFilter.appendChild(opt);
    });

    function renderGloss() {
      const q = (glossSearch.value || "").trim().toLowerCase();
      const cat = glossFilter.value;
      const items = GLOSSARY.filter((g) => {
        const okCat = !cat || g.k === cat;
        const okQ = !q || g.t.toLowerCase().includes(q) || g.d.toLowerCase().includes(q);
        return okCat && okQ;
      });
      glossList.innerHTML = "";
      if (!items.length) {
        glossList.innerHTML = '<div class="gloss-empty">Ничего не найдено. Попробуйте другой запрос.</div>';
      } else {
        const frag = document.createDocumentFragment();
        items.forEach((g) => {
          const wrap = document.createElement("dl");
          wrap.className = "gloss-item";
          const dt = document.createElement("dt");
          dt.textContent = g.t;
          const tag = document.createElement("span");
          tag.className = "g-topic";
          tag.textContent = g.k;
          dt.appendChild(tag);
          const dd = document.createElement("dd");
          dd.textContent = g.d;
          wrap.append(dt, dd);
          frag.appendChild(wrap);
        });
        glossList.appendChild(frag);
      }
      if (glossCount) glossCount.textContent = `${items.length} ${plural(items.length, "термин", "термина", "терминов")} из ${GLOSSARY.length}`;
    }
    glossSearch.addEventListener("input", renderGloss);
    glossFilter.addEventListener("change", renderGloss);
    renderGloss();
  }

  /* ============================================================
     ТЕСТ
     ============================================================ */
  const quiz = {
    mode: "basic",
    session: [],
    index: 0,
    answered: false,
    results: [],
    settings: null,
  };

  const el = {
    tabBasic: $("#tab-basic"),
    tabCustom: $("#tab-custom"),
    paneBasic: $("#pane-basic"),
    paneCustom: $("#pane-custom"),
    basicSummary: $("#basic-summary"),
    basicStart: $("#basic-start"),
    customList: $("#custom-list"),
    customTotal: $("#custom-total"),
    customStart: $("#custom-start"),
    customAll: $("#custom-all"),
    customNone: $("#custom-none"),
    config: $("#quiz-config"),
    run: $("#quiz-run"),
    result: $("#quiz-result"),
    runTopic: $("#run-topic"),
    runCount: $("#run-count"),
    qbar: $("#qbar-fill"),
    qText: $("#q-text"),
    options: $("#options"),
    explain: $("#explain"),
    nextBtn: $("#next-btn"),
    quitBtn: $("#quit-btn"),
    ring: $("#score-ring"),
    scoreNum: $("#score-num"),
    scoreTotal: $("#score-total"),
    resultTitle: $("#result-title"),
    resultDesc: $("#result-desc"),
    statCorrect: $("#stat-correct"),
    statWrong: $("#stat-wrong"),
    statPercent: $("#stat-percent"),
    breakdown: $("#topic-breakdown"),
    review: $("#review-list"),
    retry: $("#retry-btn"),
    configure: $("#configure-btn"),
  };

  /* ---- переключение режимов ---- */
  function setMode(mode) {
    quiz.mode = mode;
    const basic = mode === "basic";
    el.tabBasic.classList.toggle("active", basic);
    el.tabCustom.classList.toggle("active", !basic);
    el.tabBasic.setAttribute("aria-selected", String(basic));
    el.tabCustom.setAttribute("aria-selected", String(!basic));
    el.paneBasic.classList.toggle("active", basic);
    el.paneCustom.classList.toggle("active", !basic);
  }
  el.tabBasic.addEventListener("click", () => setMode("basic"));
  el.tabCustom.addEventListener("click", () => setMode("custom"));

  /* ---- сводка базового режима ---- */
  if (el.basicSummary) {
    const min = TOPICS.length * 2;
    const max = TOPICS.reduce((s, t) => s + Math.min(3, t.questions.length), 0);
    el.basicSummary.innerHTML =
      `<span class="summary-text"><b>${TOPICS.length}</b> ${plural(TOPICS.length, "тема", "темы", "тем")} · по 2–3 случайных вопроса · всего от <b>${min}</b> до <b>${max}</b> вопросов</span>`;
  }

  /* ---- кастомный режим: список тем ---- */
  function buildCustomList() {
    el.customList.innerHTML = "";
    TOPICS.forEach((topic) => {
      const row = document.createElement("div");
      row.className = "topic-row";
      const chkId = "chk-" + topic.id;
      row.innerHTML = `
        <input class="chk" type="checkbox" id="${chkId}" data-topic="${topic.id}" checked>
        <label for="${chkId}">${topic.title}<span class="t-meta">${topic.lecture} · ${topic.questions.length} ${plural(topic.questions.length, "вопрос", "вопроса", "вопросов")}</span></label>
        <div class="stepper" data-stepper="${topic.id}">
          <button type="button" data-act="dec" aria-label="Меньше вопросов">−</button>
          <input type="number" name="count-${topic.id}" min="1" max="${topic.questions.length}" value="${Math.min(3, topic.questions.length)}" aria-label="Количество вопросов из темы">
          <span class="of">из ${topic.questions.length}</span>
          <button type="button" data-act="inc" aria-label="Больше вопросов">+</button>
          <button type="button" class="all-btn" data-act="all">все</button>
        </div>`;
      el.customList.appendChild(row);
    });

    el.customList.addEventListener("change", (e) => {
      const chk = e.target.closest(".chk");
      if (chk) {
        const row = chk.closest(".topic-row");
        row.classList.toggle("disabled", !chk.checked);
        row.querySelectorAll("button, input[type=number]").forEach((c) => {
          if (c !== chk) c.disabled = !chk.checked;
        });
        updateCustomTotal();
      }
      const num = e.target.closest("input[type=number]");
      if (num) {
        clampInput(num);
        updateCustomTotal();
      }
    });

    el.customList.addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-act]");
      if (!btn) return;
      const stepper = btn.closest(".stepper");
      const num = stepper.querySelector("input[type=number]");
      const max = Number(num.max) || 1;
      const act = btn.dataset.act;
      if (act === "inc") num.value = Math.min(max, (Number(num.value) || 1) + 1);
      if (act === "dec") num.value = Math.max(1, (Number(num.value) || 1) - 1);
      if (act === "all") num.value = max;
      updateCustomTotal();
    });

    updateCustomTotal();
  }

  function clampInput(input) {
    const min = Number(input.min) || 1;
    const max = Number(input.max) || 1;
    let v = Number(input.value);
    if (!Number.isFinite(v)) v = min;
    v = Math.max(min, Math.min(max, Math.round(v)));
    input.value = v;
  }

  function getCustomSelection() {
    const rows = $$(".topic-row", el.customList);
    const selected = [];
    rows.forEach((row) => {
      const chk = row.querySelector(".chk");
      if (!chk.checked) return;
      const num = row.querySelector("input[type=number]");
      const topic = TOPICS.find((t) => t.id === chk.dataset.topic);
      if (!topic) return;
      let count = Number(num.value) || 1;
      count = Math.max(1, Math.min(topic.questions.length, count));
      selected.push({ topic, count });
    });
    return selected;
  }

  function updateCustomTotal() {
    const sel = getCustomSelection();
    const total = sel.reduce((s, x) => s + x.count, 0);
    el.customTotal.innerHTML = `<span class="summary-text">Выбрано: <b>${total}</b> ${plural(total, "вопрос", "вопроса", "вопросов")} · <b>${sel.length}</b> ${plural(sel.length, "тема", "темы", "тем")}</span>`;
    el.customStart.disabled = total === 0;
  }

  buildCustomList();

  el.customAll.addEventListener("click", () => {
    $$(".chk", el.customList).forEach((chk) => {
      chk.checked = true;
      const row = chk.closest(".topic-row");
      row.classList.remove("disabled");
      row.querySelectorAll("button, input[type=number]").forEach((c) => {
        if (c !== chk) c.disabled = false;
      });
    });
    updateCustomTotal();
  });

  el.customNone.addEventListener("click", () => {
    $$(".chk", el.customList).forEach((chk) => {
      chk.checked = false;
      const row = chk.closest(".topic-row");
      row.classList.add("disabled");
      row.querySelectorAll("button, input[type=number]").forEach((c) => {
        if (c !== chk) c.disabled = true;
      });
    });
    updateCustomTotal();
  });

  /* ---- формирование сессии ---- */
  function makeBasicSession() {
    const session = [];
    TOPICS.forEach((topic) => {
      const n = topic.questions.length <= 2 ? topic.questions.length : Math.random() < 0.5 ? 2 : 3;
      const chosen = shuffle(topic.questions.map((q, i) => ({ q, i })))
        .slice(0, n)
        .sort((a, b) => a.i - b.i)
        .map((x) => x.q);
      chosen.forEach((q) => {
        session.push({
          topicId: topic.id,
          topicTitle: topic.short,
          topicFull: topic.title,
          lecture: topic.lecture,
          q: q.q,
          o: q.o,
          a: q.a,
          e: q.e,
        });
      });
    });
    return { list: session, label: "Базовый тест" };
  }

  function makeCustomSession() {
    const selection = getCustomSelection();
    if (!selection.length) return { list: [], label: "Свой тест" };
    const session = [];
    selection.forEach(({ topic, count }) => {
      const chosen = shuffle(topic.questions.map((q, i) => ({ q, i })))
        .slice(0, count)
        .sort((a, b) => a.i - b.i)
        .map((x) => x.q);
      chosen.forEach((q) => {
        session.push({
          topicId: topic.id,
          topicTitle: topic.short,
          topicFull: topic.title,
          lecture: topic.lecture,
          q: q.q,
          o: q.o,
          a: q.a,
          e: q.e,
        });
      });
    });
    return { list: session, label: "Свой тест" };
  }

  function startQuiz(list) {
    if (!list.length) {
      toast("Выберите хотя бы одну тему и вопрос");
      return;
    }
    quiz.session = list;
    quiz.index = 0;
    quiz.answered = false;
    quiz.results = [];
    quiz.settings = { mode: quiz.mode };

    el.config.style.display = "none";
    el.result.classList.remove("active");
    el.run.classList.add("active");
    renderQuestion();
    el.run.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  el.basicStart.addEventListener("click", () => {
    quiz.mode = "basic";
    startQuiz(makeBasicSession().list);
  });

  el.customStart.addEventListener("click", () => {
    quiz.mode = "custom";
    if (getCustomSelection().length === 0) {
      toast("Выберите хотя бы одну тему");
      return;
    }
    startQuiz(makeCustomSession().list);
  });

  /* ---- отрисовка вопроса ---- */
  function renderQuestion() {
    const item = quiz.session[quiz.index];
    quiz.answered = false;

    el.runTopic.textContent = `${item.lecture} · ${item.topicFull}`;
    el.runCount.textContent = `Вопрос ${quiz.index + 1} из ${quiz.session.length}`;
    el.qbar.style.width = ((quiz.index) / quiz.session.length) * 100 + "%";
    el.qText.textContent = item.q;
    el.explain.className = "explain";
    el.explain.innerHTML = "";
    el.nextBtn.disabled = true;
    el.nextBtn.textContent = quiz.index === quiz.session.length - 1 ? "Завершить тест →" : "Следующий вопрос →";

    el.options.innerHTML = "";
    item.o.forEach((text, i) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "option";
      btn.dataset.index = i;
      btn.innerHTML = `<span class="key">${LETTERS[i]}</span><span class="tx"></span><span class="mark"></span>`;
      btn.querySelector(".tx").textContent = text;
      btn.addEventListener("click", () => chooseOption(i));
      el.options.appendChild(btn);
    });
  }

  function chooseOption(i) {
    if (quiz.answered) return;
    quiz.answered = true;
    const item = quiz.session[quiz.index];
    const correct = i === item.a;
    const buttons = $$(".option", el.options);

    buttons.forEach((btn, idx) => {
      btn.classList.add("locked");
      if (idx === item.a) {
        btn.classList.add("correct");
        btn.querySelector(".mark").textContent = "✓";
      } else if (idx === i) {
        btn.classList.add("wrong");
        btn.querySelector(".mark").textContent = "✕";
      } else {
        btn.classList.add("dim");
      }
    });

    quiz.results.push({
      item,
      chosen: i,
      correct,
    });

    el.explain.className = "explain show " + (correct ? "ok" : "bad");
    el.explain.innerHTML =
      `<div class="ex-title">${correct ? "Верно" : "Неверно"}</div>` +
      (correct
        ? `<p>${item.e}</p>`
        : `<p>Правильный ответ: <span class="term">${item.o[item.a]}</span>.</p><p>${item.e}</p>`);

    el.nextBtn.disabled = false;
    el.nextBtn.focus({ preventScroll: true });
    el.qbar.style.width = ((quiz.index + 1) / quiz.session.length) * 100 + "%";
  }

  el.nextBtn.addEventListener("click", () => {
    if (!quiz.answered) return;
    if (quiz.index < quiz.session.length - 1) {
      quiz.index++;
      renderQuestion();
      const top = el.run.getBoundingClientRect().top;
      if (top < 70) el.run.scrollIntoView({ behavior: "smooth", block: "start" });
    } else {
      finishQuiz();
    }
  });

  el.quitBtn.addEventListener("click", () => {
    if (quiz.results.length && !confirm("Прервать тест? Текущие результаты не сохранятся.")) return;
    showConfig();
  });

  /* ---- клавиатура ---- */
  document.addEventListener("keydown", (e) => {
    if (!el.run.classList.contains("active")) return;
    if (quiz.index >= quiz.session.length && quiz.results.length) return;
    const tag = (e.target.tagName || "").toLowerCase();
    if (tag === "input" || tag === "textarea" || tag === "select" || tag === "a") return;
    if (tag === "button" && !e.target.closest("#next-btn") && !e.target.closest(".option")) return;

    if (!quiz.answered && /^[1-4]$/.test(e.key)) {
      const i = Number(e.key) - 1;
      if (i < quiz.session[quiz.index].o.length) {
        e.preventDefault();
        chooseOption(i);
      }
    } else if (quiz.answered && (e.key === "Enter" || e.key === " ")) {
      e.preventDefault();
      el.nextBtn.click();
    }
  });

  /* ---- результаты ---- */
  function finishQuiz() {
    el.run.classList.remove("active");
    el.result.classList.add("active");

    const total = quiz.results.length;
    const correct = quiz.results.filter((r) => r.correct).length;
    const percent = total ? Math.round((correct / total) * 100) : 0;

    el.scoreNum.textContent = percent + "%";
    el.scoreTotal.textContent = `${correct} из ${total}`;
    el.statCorrect.textContent = correct;
    el.statWrong.textContent = total - correct;
    el.statPercent.textContent = percent + "%";
    el.ring.style.setProperty("--p", percent);
    el.ring.style.setProperty("--c", percent >= 70 ? "var(--green)" : percent >= 40 ? "var(--amber)" : "var(--rose)");

    if (percent === 100) {
      el.resultTitle.textContent = "Безупречно! 🏆";
      el.resultDesc.textContent = "Все ответы верны. Материал усвоен отлично — можно переходить к более сложным вопросам.";
    } else if (percent >= 85) {
      el.resultTitle.textContent = "Отличный результат";
      el.resultDesc.textContent = "Вы уверенно владеете материалом. Просмотрите разбор ошибок, чтобы закрыть оставшиеся пробелы.";
    } else if (percent >= 70) {
      el.resultTitle.textContent = "Хороший результат";
      el.resultDesc.textContent = "База усвоена. Обратите внимание на темы с наибольшим числом ошибок и повторите их.";
    } else if (percent >= 50) {
      el.resultTitle.textContent = "Есть над чем поработать";
      el.resultDesc.textContent = "Материал усвоен наполовину. Вернитесь к разделам с ошибками и попробуйте снова.";
    } else {
      el.resultTitle.textContent = "Нужно повторить материал";
      el.resultDesc.textContent = "Просмотрите конспект и глоссарий, затем пройдите тест повторно — вопросы будут другими.";
    }

    // разбивка по темам
    const byTopic = new Map();
    quiz.results.forEach((r) => {
      const key = r.item.topicId;
      if (!byTopic.has(key)) {
        byTopic.set(key, { title: r.item.topicFull, lecture: r.item.lecture, done: 0, correct: 0 });
      }
      const row = byTopic.get(key);
      row.done++;
      if (r.correct) row.correct++;
    });

    el.breakdown.innerHTML = "";
    byTopic.forEach((row) => {
      const p = Math.round((row.correct / row.done) * 100);
      const div = document.createElement("div");
      div.className = "tb-row";
      div.innerHTML = `
        <div class="tb-name">${row.lecture} · ${row.title}</div>
        <div class="tb-score">${row.correct}/${row.done}</div>
        <div class="tb-bar"><span style="width:${p}%"></span></div>`;
      el.breakdown.appendChild(div);
    });

    // разбор
    el.review.innerHTML = "";
    const frag = document.createDocumentFragment();
    quiz.results.forEach((r, idx) => {
      const div = document.createElement("div");
      div.className = "review-item " + (r.correct ? "ok" : "bad");
      const your = r.item.o[r.chosen];
      const right = r.item.o[r.item.a];
      div.innerHTML = `
        <div class="review-q">${idx + 1}. ${r.item.q}</div>
        <div class="review-a ${r.correct ? "right" : "wrong"}"><span class="lbl">Ваш ответ:</span> ${your}</div>
        ${r.correct ? "" : `<div class="review-a right"><span class="lbl">Правильный ответ:</span> ${right}</div>`}
        <div class="review-exp">${r.item.e}</div>`;
      frag.appendChild(div);
    });
    el.review.appendChild(frag);

    el.result.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function showConfig() {
    el.run.classList.remove("active");
    el.result.classList.remove("active");
    el.config.style.display = "";
    quiz.results = [];
    quiz.session = [];
    el.config.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  el.configure.addEventListener("click", showConfig);

  el.retry.addEventListener("click", () => {
    if (quiz.mode === "custom") {
      const sel = getCustomSelection();
      if (!sel.length) {
        showConfig();
        toast("Выберите темы для нового теста");
        return;
      }
      const again = makeCustomSession();
      startQuiz(again.list);
    } else {
      const again = makeBasicSession();
      startQuiz(again.list);
    }
  });

  /* ---- счётчик вопросов в hero ---- */
  $$("[data-total-questions]").forEach((n) => (n.textContent = totalQuestions));
  const qWord = plural(totalQuestions, "вопрос", "вопроса", "вопросов");
  $$("[data-question-word]").forEach((n) => (n.textContent = qWord));
})();
