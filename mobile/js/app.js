(function () {
  "use strict";

  const T = MT.TYPES;
  const app = document.getElementById("app");
  const toastEl = document.getElementById("toast");

  const UI = {
    tab: "record",
    view: "tabs",
    topicId: null,
    entryId: null,
    draft: null,
    session: null,
    sheet: null,
    entryDraft: {}, // { [entryId]: content } —— 按条目隔离的草稿缓存，单一事实源
    newError: "",
    courseId: null,
    account: null,
    authMode: "login",
    authError: "",
    authName: "",
  };

  // ------------------------------------------------------------------ utils
  function esc(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function badge(type, cls) {
    const meta = T[type] || T.event;
    return '<span class="badge ' + (cls || "") + '" style="background:' + meta.soft + ";color:" + meta.color + '">' + meta.badge + "</span>";
  }

  function icon(name) {
    const paths = {
      record: '<path d="M5 4h11l3 3v13H5z"/><path d="M8 9h8M8 13h8M8 17h5"/>',
      mark: '<circle cx="12" cy="12" r="8.5"/><path d="M8.4 12.4l2.6 2.6 4.6-5.2"/>',
      method: '<circle cx="12" cy="12" r="4.2"/><path d="M12 3v2.4M12 18.6V21M3 12h2.4M18.6 12H21M5.6 5.6l1.7 1.7M16.7 16.7l1.7 1.7M18.4 5.6l-1.7 1.7M7.3 16.7l-1.7 1.7"/>',
      practice: '<path d="M20 12a8 8 0 1 1-2.34-5.66"/><path d="M20 4v4h-4"/>',
      test: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="3.2"/><path d="M12 3v1.8M12 19.2V21M3 12h1.8M19.2 12H21"/>',
      user: '<circle cx="12" cy="8.5" r="3.4"/><path d="M5 19.5c1.2-3.2 3.8-4.8 7-4.8s5.8 1.6 7 4.8"/>',
      close: '<path d="M6 6l12 12M18 6L6 18"/>',
      back: '<path d="M14.5 5.5L8 12l6.5 6.5"/>',
      plus: '<circle cx="12" cy="12" r="8.5"/><path d="M12 8.5v7M8.5 12h7"/>',
      chevron: '<path d="M9.5 5.5L16 12l-6.5 6.5"/>',
      hint: '<path d="M9.5 18h5"/><path d="M10 21h4"/><path d="M12 3a6 6 0 0 0-3.6 10.8c.5.4.8 1 .8 1.6v.6h5.6v-.6c0-.6.3-1.2.8-1.6A6 6 0 0 0 12 3Z"/>',
    };
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + (paths[name] || "") + "</svg>";
  }

  function toast(message) {
    toastEl.textContent = message;
    toastEl.hidden = false;
    requestAnimationFrame(function () {
      toastEl.classList.add("show");
    });
    clearTimeout(toast._timer);
    toast._timer = setTimeout(function () {
      toastEl.classList.remove("show");
      setTimeout(function () {
        toastEl.hidden = true;
      }, 220);
    }, 2200);
  }

  function topbar(title, sub, right, left) {
    return (
      '<div class="topbar">' +
      (left || "") +
      '<div class="grow"><h1>' + esc(title) + "</h1>" + (sub ? '<div class="sub">' + esc(sub) + "</div>" : "") + "</div>" +
      (right || "") +
      "</div>"
    );
  }

  function backBtn(action) {
    return '<button class="icon-btn" data-action="' + action + '" aria-label="返回">' + icon("back") + "</button>";
  }

  function tabbar() {
    const tabs = [
      { key: "record", label: "记录", icon: "record" },
      { key: "mark", label: "标记", icon: "mark" },
      { key: "method", label: "方法", icon: "method" },
      { key: "practice", label: "练习", icon: "practice" },
      { key: "test", label: "测试", icon: "test" },
    ];
    return (
      '<nav class="tabbar">' +
      tabs
        .map(function (tab) {
          return '<button class="tab ' + (UI.tab === tab.key ? "active" : "") + '" data-action="tab" data-tab="' + tab.key + '">' + icon(tab.icon) + "<span>" + tab.label + "</span></button>";
        })
        .join("") +
      "</nav>"
    );
  }

  // ------------------------------------------------------------------ 数据辅助
  function newDraft() {
    return { type: null, name: "", step: 0, selected: [], customFields: [], templateId: null };
  }

  function baseFields(type) {
    return (MT.FORM_FIELDS[type] || []).slice();
  }

  function draftCatalog(d) {
    if (!d || !d.type) return [];
    return baseFields(d.type).concat(d.customFields || []);
  }

  function selectedDraftFields(d) {
    return draftCatalog(d).filter(function (f) {
      return d.selected.indexOf(f.key) >= 0;
    });
  }

  function topicEntries(topicId) {
    return MT.Store.entries(topicId);
  }

  function entryPreview(entry) {
    const text = String(entry.content || "").trim();
    if (!text) return "未填写";
    return text.length > 46 ? text.slice(0, 46) + "…" : text;
  }

  function methodTag(entry) {
    const label = MT.methodLabel(entry);
    const on = entry.method && entry.method.type !== "none";
    return '<span class="method-tag' + (on ? " on" : "") + '">' + esc(label) + "</span>";
  }

  // ------------------------------------------------------------------ 记录
  function recordView() {
    const topics = MT.Store.topics();
    const entryTotal = MT.Store.data.entries.length;
    const marked = MT.Store.markedEntries().length;

    let html = topbar(
      "记录",
      "输入生活经验与思考",
      '<button class="icon-btn" data-action="open-me" aria-label="我的">' + icon("user") + "</button>"
    );
    html += '<div class="main">';
    html +=
      '<div class="hero"><div class="eyebrow">记忆工作台</div><div class="count">' +
      topics.length +
      ' <small>个主题</small></div><div class="hint">' +
      entryTotal + " 个条目 · " + marked + " 条已标记训练</div>" +
      '<div class="hero-actions"><button class="btn primary" data-action="new-topic">+ 新建主题</button></div></div>';

    if (!topics.length) {
      html +=
        '<div class="empty"><div class="mark">' + icon("record") + '</div><h3>还没有主题</h3><p>一个主题可以是一个人、一件事、一个物体、一组数字、一个流程或一条空间路线。先建主题，再往里加条目。</p><div class="actions"><button class="btn primary" data-action="new-topic">+ 新建主题</button><button class="btn ghost" data-action="seed-demo">载入示例</button></div></div>';
    } else {
      html += '<div class="list">';
      topics
        .slice()
        .sort(function (a, b) { return String(b.updated_at).localeCompare(String(a.updated_at)); })
        .forEach(function (topic) {
          const entries = topicEntries(topic.id);
          const done = entries.filter(function (e) { return String(e.content || "").trim(); }).length;
          const mk = entries.filter(function (e) { return e.marked; }).length;
          html +=
            '<button class="list-row" data-action="open-topic" data-id="' + topic.id + '">' +
            badge(topic.type) +
            '<div class="grow"><div class="title">' + esc(topic.name) + "</div>" +
            '<div class="meta">' + entries.length + " 个条目 · 已填 " + done + " · 标记 " + mk + "</div></div>" +
            '<span class="chev">' + icon("chevron") + "</span></button>";
        });
      html += "</div>";
    }
    html += '<div class="tiny mt16" style="text-align:center;opacity:.55">记录 → 标记 → 方法 → 练习 → 测试</div>';
    html += "</div>";
    return html;
  }

  // ------------------------------------------------------------------ 新建主题
  function newTopicView() {
    const d = UI.draft || (UI.draft = newDraft());
    let html = topbar("新建主题", d.step === 0 ? "第 1 步 · 选择主题类型" : "第 2 步 · 设置名称与条目", "", backBtn("draft-back"));
    html += '<div class="main">';

    if (d.step === 0) {
      html += '<div class="section-title">这个主题是什么？</div><div class="type-grid">';
      MT.TYPE_ORDER.forEach(function (key) {
        const meta = T[key];
        html +=
          '<button class="type-card ' + (d.type === key ? "selected" : "") + '" data-action="new-type" data-type="' + key + '">' +
          '<div class="name">' + esc(meta.label) + '</div><div class="sub">' + esc(meta.sub) + '</div></button>';
      });
      html += "</div>";
      html += '<button class="btn primary block mt16" data-action="draft-next">下一步</button>';
    } else {
      html +=
        '<div class="card"><div class="field" style="margin:0"><label for="topic-name">主题名称<span class="req">*</span></label>' +
        '<input class="input" id="topic-name" data-topic-name value="' + esc(d.name) + '" placeholder="例如：王海涛 / 与 A 厂确认首批交付 / 三号包装机" />' +
        '<div class="hint">先定主题，再决定这次要记它的哪些方面（条目）。</div></div></div>';

      const tpls = MT.Store.templates(d.type);
      html += '<div class="card mt12"><div class="row"><div class="grow" style="font-weight:700">从模板开始</div><button class="link-btn" data-action="open-templates">管理模板</button></div>';
      if (tpls.length) {
        html += '<div class="chips mt12">' + tpls.map(function (tpl) {
          return '<button class="chip' + (d.templateId === tpl.id ? " active" : "") + '" data-action="apply-template" data-id="' + tpl.id + '">' + esc(tpl.name) + "</button>";
        }).join("") + "</div>";
      } else {
        html += '<div class="banner info mt12">还没有模板。选好条目后可点下方「保存为模板」复用。</div>';
      }
      html += "</div>";

      const catalog = draftCatalog(d);
      html += '<div class="card mt12"><div style="font-weight:700">选择条目</div><div class="tiny mt8">条目是记忆材料的基本单位。只勾选这次要记的方面，内容稍后逐条填写。</div>' +
        '<div class="chips mt12">' + catalog.map(function (field) {
          const on = d.selected.indexOf(field.key) >= 0;
          return '<button class="chip' + (on ? " active" : "") + '" data-action="toggle-entry" data-key="' + esc(field.key) + '">' + (on ? "✓ " : "+ ") + esc(field.label) + "</button>";
        }).join("") + "</div>" +
        '<button class="btn soft block mt12" data-action="add-custom-entry">+ 自定义条目</button></div>';

      html += '<div class="tiny mt12">已选 ' + selectedDraftFields(d).length + " 项。保存后会进入主题页，可逐条填写内容。</div>";
      html += '<div class="row mt16"><button class="btn ghost grow" data-action="draft-back">上一步</button><button class="btn soft grow" data-action="save-template-from-draft">保存为模板</button><button class="btn primary grow" data-action="save-topic">保存主题</button></div>';
    }

    html += "</div>";
    return html;
  }

  // ------------------------------------------------------------------ 主题详情
  function topicView() {
    const topic = MT.Store.getTopic(UI.topicId);
    if (!topic) return recordView();
    const entries = topicEntries(topic.id);
    const done = entries.filter(function (e) { return String(e.content || "").trim(); }).length;

    let html = topbar(topic.name, (T[topic.type] || {}).label + " · " + entries.length + " 个条目，已填 " + done, "", backBtn("topic-back"));
    html += '<div class="main">';

    if (!entries.length) {
      html += '<div class="empty"><div class="mark">' + icon("record") + "</div><h3>这个主题还没有条目</h3><p>条目是主题的一个方面，比如人物的「独有特征」、设备的「外观」。</p></div>";
    } else {
      html += '<div class="list">';
      entries.forEach(function (entry) {
        const filled = String(entry.content || "").trim();
        html +=
          '<button class="list-row" data-action="open-entry" data-id="' + entry.id + '">' +
          '<span class="status-dot" style="background:' + (filled ? "var(--good)" : "var(--line)") + '"></span>' +
          '<div class="grow"><div class="title">' + esc(entry.label) + "</div>" +
          '<div class="meta">' + esc(entryPreview(entry)) + "</div></div>" +
          '<span class="chev">' + icon("chevron") + "</span></button>";
      });
      html += "</div>";
    }

    html += '<div class="stack mt16">';
    html += '<button class="btn soft block" data-action="add-entry-sheet">+ 添加条目</button>';
    html += '<div class="row"><button class="btn ghost grow" data-action="save-template-from-topic">保存为模板</button><button class="btn danger grow" data-action="delete-topic">删除主题</button></div>';
    html += "</div>";
    html += "</div>";
    return html;
  }

  // ------------------------------------------------------------------ 条目编辑器（只显示一个条目）
  function entryEditView() {
    const entry = MT.Store.getEntry(UI.entryId);
    const topic = entry ? MT.Store.getTopic(entry.topic_id) : null;
    if (!entry || !topic) return topicView();

    const list = topicEntries(entry.topic_id);
    const index = list.findIndex(function (e) { return e.id === entry.id; });
    const hasPrev = index > 0;
    const hasNext = index >= 0 && index < list.length - 1;

    // 草稿优先，回退到 Store 里已存的 content
    const draftContent = UI.entryDraft[entry.id] ?? entry.content ?? "";

    let html = topbar(topic.name, "填写条目内容", "", backBtn("entry-back"));
    html += '<div class="main">';
    html +=
      '<div class="card"><div class="tiny">条目</div><div style="font-size:21px;font-weight:800;letter-spacing:-.01em;margin:2px 0 12px">' +
      esc(entry.label) + "</div>" +
      '<textarea class="textarea" id="entry-content" data-entry-content style="min-height:150px" placeholder="写下这条的内容，越具体越好">' + esc(draftContent) + "</textarea></div>";
    html += '<div class="row mt16">';
    if (hasPrev) html += '<button class="btn ghost grow" data-action="prev-entry">上一条</button>';
    else html += '<button class="btn ghost grow" disabled style="opacity:.35;cursor:not-allowed">已是第一条</button>';
    if (hasNext) html += '<button class="btn primary grow" data-action="next-entry">下一条</button>';
    else html += '<button class="btn primary grow" data-action="entry-back">完成</button>';
    html += "</div>";
    html += "</div>";
    return html;
  }

  // ------------------------------------------------------------------ 标记
  function markView() {
    const topics = MT.Store.topics();
    const marked = MT.Store.markedEntries().length;

    let html = topbar("标记", "从记录中挑选要记忆的材料");
    html += '<div class="main">';
    html += '<div class="card"><div class="row"><div class="grow"><div style="font-weight:700">已标记 ' + marked + ' 条</div><div class="tiny">标记后的条目会进入方法、练习和测试。</div></div><button class="btn primary sm" data-action="tab" data-tab="method">去设置方法</button></div></div>';

    if (!topics.length) {
      html += '<div class="empty"><div class="mark">' + icon("mark") + '</div><h3>还没有可标记的内容</h3><p>先去「记录」里新建主题和条目。</p><div class="actions"><button class="btn primary" data-action="tab" data-tab="record">去记录</button></div></div>';
    } else {
      topics.forEach(function (topic) {
        const entries = topicEntries(topic.id);
        if (!entries.length) return;
        const all = entries.every(function (e) { return e.marked; });
        html += '<div class="card mt12"><div class="row"><div class="grow"><div style="font-weight:700">' + badge(topic.type) + " " + esc(topic.name) + "</div></div>" +
          '<button class="link-btn" data-action="mark-all" data-id="' + topic.id + '" data-on="' + (all ? "0" : "1") + '">' + (all ? "全不选" : "全选") + "</button></div>";
        html += '<div class="stack mt8">';
        entries.forEach(function (entry) {
          html +=
            '<button class="check-row' + (entry.marked ? " on" : "") + '" data-action="toggle-mark" data-id="' + entry.id + '">' +
            '<span class="tick">' + (entry.marked ? "✓" : "") + "</span>" +
            '<span class="grow"><span class="cr-title">' + esc(entry.label) + '</span><span class="cr-sub">' +
            (String(entry.content || "").trim() ? esc(entryPreview(entry)) : "未填写内容") + "</span></span></button>";
        });
        html += "</div></div>";
      });
    }
    html += "</div>";
    return html;
  }

  // ------------------------------------------------------------------ 方法
  function methodView() {
    const marked = MT.Store.markedEntries();
    const done = marked.filter(function (e) { return e.method && e.method.type !== "none"; }).length;
    const topics = MT.Store.topics();

    let html = topbar("方法", "为每条材料设定记忆方法");
    html += '<div class="main">';
    html += '<div class="card"><div class="row"><div class="grow"><div style="font-weight:700">已设置 ' + done + " / " + marked.length + '</div><div class="tiny">不同材料用不同方法，练习时会给出对应提示。</div></div><button class="btn primary sm" data-action="tab" data-tab="practice">去练习</button></div>' +
      '<div class="progress mt12"><i style="width:' + (marked.length ? Math.round((done / marked.length) * 100) : 0) + '%"></i></div></div>';

    if (!marked.length) {
      html += '<div class="empty"><div class="mark">' + icon("method") + '</div><h3>还没有标记的材料</h3><p>先去「标记」里挑选要记忆的条目。</p><div class="actions"><button class="btn primary" data-action="tab" data-tab="mark">去标记</button></div></div>';
    } else {
      topics.forEach(function (topic) {
        const entries = topicEntries(topic.id).filter(function (e) { return e.marked; });
        if (!entries.length) return;
        html += '<div class="card mt12"><div style="font-weight:700">' + badge(topic.type) + " " + esc(topic.name) + "</div><div class=\"stack mt8\">";
        entries.forEach(function (entry) {
          html +=
            '<button class="list-row" data-action="open-method" data-id="' + entry.id + '">' +
            '<div class="grow"><div class="title">' + esc(entry.label) + "</div>" +
            '<div class="meta">' + esc(MT.methodHint(entry)) + "</div></div>" + methodTag(entry) + "</button>";
        });
        html += "</div></div>";
      });
    }
    html += "</div>";
    return html;
  }

  // ------------------------------------------------------------------ 练习
  function practiceIntroView() {
    const marked = MT.Store.markedEntries();
    const topics = MT.Store.topics().filter(function (t) {
      return MT.Store.entries(t.id).some(function (e) { return e.marked; });
    });

    let html = topbar("练习", "用不同方法练习记忆材料");
    html += '<div class="main">';
    if (!marked.length) {
      html += '<div class="empty"><div class="mark">' + icon("practice") + '</div><h3>还没有可练习的材料</h3><p>先在「标记」里挑选条目，再到「方法」里设定记忆方法。</p><div class="actions"><button class="btn primary" data-action="tab" data-tab="mark">去标记</button></div></div>';
    } else {
      html += '<div class="hero"><div class="eyebrow">练习</div><div class="count">' + marked.length + ' <small>条材料</small></div><div class="hint">练习时可以看提示、看答案，不计入测试成绩。</div><div class="hero-actions"><button class="btn primary" data-action="start-practice">开始练习</button></div></div>';
      html += '<div class="list mt12">';
      topics.forEach(function (topic) {
        const n = MT.Store.entries(topic.id).filter(function (e) { return e.marked; }).length;
        html += '<button class="list-row" data-action="start-practice-topic" data-id="' + topic.id + '">' + badge(topic.type) + '<div class="grow"><div class="title">' + esc(topic.name) + '</div><div class="meta">' + n + ' 条材料</div></div><span class="chev">' + icon("chevron") + "</span></button>";
      });
      html += "</div>";
    }
    html += "</div>";
    return html;
  }

  // ------------------------------------------------------------------ 测试
  function testIntroView() {
    const due = MT.dueEntries();
    const all = MT.Store.markedEntries();
    const topics = MT.Store.topics().filter(function (t) {
      return MT.Store.entries(t.id).some(function (e) { return e.marked; });
    });

    let html = topbar("测试", "检验记忆效果");
    html += '<div class="main">';
    if (!all.length) {
      html += '<div class="empty"><div class="mark">' + icon("test") + '</div><h3>还没有可测试的材料</h3><p>先记录、标记，再回来测试。</p><div class="actions"><button class="btn primary" data-action="tab" data-tab="record">去记录</button></div></div>';
    } else {
      html += '<div class="hero"><div class="eyebrow">测试</div><div class="count">' + due.length + ' <small>条到期</small></div><div class="hint">共 ' + all.length + ' 条已标记 · 测试后会安排下次复习时间</div><div class="hero-actions">' +
        (due.length
          ? '<button class="btn primary" data-action="start-test">开始测试到期（' + due.length + "）</button>"
          : '<button class="btn primary" data-action="start-test-all">全部测试</button><button class="btn glass" data-action="start-test">再测到期</button>') +
        "</div></div>";
      html += '<div class="list mt12">';
      topics.forEach(function (topic) {
        const n = MT.Store.entries(topic.id).filter(function (e) { return e.marked; }).length;
        html += '<button class="list-row" data-action="start-test-topic" data-id="' + topic.id + '">' + badge(topic.type) + '<div class="grow"><div class="title">' + esc(topic.name) + '</div><div class="meta">' + n + ' 条材料</div></div><span class="chev">' + icon("chevron") + "</span></button>";
      });
      html += "</div>";
    }
    html += "</div>";
    return html;
  }

  // ------------------------------------------------------------------ 复习会话（练习 / 测试共用）
  function sessionView() {
    const s = UI.session;
    if (!s || !s.current) return UI.tab === "test" ? testIntroView() : practiceIntroView();
    const cur = s.current;
    const entry = MT.Store.getEntry(cur.entryId);
    if (!entry) return UI.tab === "test" ? testIntroView() : practiceIntroView();
    const topic = MT.Store.getTopic(entry.topic_id);
    const total = s.ids.length;
    const isTest = s.mode === "test";

    let html = topbar(isTest ? "测试中" : "练习中", (topic ? topic.name : "") + " · 第 " + (s.i + 1) + " / " + total + " 条", "", '<button class="icon-btn" data-action="exit-session" aria-label="退出">' + icon("close") + "</button>");
    html += '<div class="progress"><i style="width:' + Math.round((s.i / total) * 100) + '%"></i></div>';
    html += '<div class="main">';

    if (!cur.revealed) {
      html +=
        '<div class="card"><div class="row">' + badge(topic ? topic.type : "event") +
        '<div class="grow"><div class="tiny">' + esc(topic ? topic.name : "") + '</div><div style="font-weight:700">' + esc(entry.label) + "</div></div></div>" +
        '<div class="mt16" style="font-size:19px;font-weight:800;line-height:1.45">回忆这个主题的「' + esc(entry.label) + "」</div>" +
        '<div class="clue-strip"><div class="k">' + (isTest ? "记忆方法" : "提示") + '</div><div class="v">' + esc(MT.methodHint(entry)) + "</div></div>" +
        '<textarea class="textarea mt16" id="answer-input" style="min-height:100px" placeholder="先写下你此刻能回忆出的内容">' + esc(cur.answer) + "</textarea></div>";

      html += '<div class="stack mt12">';
      if (isTest) {
        html += '<button class="btn primary block" data-action="submit-answer">提交作答</button>';
        html += '<button class="btn ghost sm block" data-action="give-up">想不起来，直接看答案</button>';
      } else {
        html += '<button class="btn primary block" data-action="reveal-answer">看答案</button>';
      }
      html += "</div>";
    } else {
      html +=
        '<div class="card"><div class="row">' + badge(topic ? topic.type : "event") +
        '<div class="grow"><div class="tiny">' + esc(topic ? topic.name : "") + '</div><div style="font-weight:700">' + esc(entry.label) + "</div></div></div>" +
        '<div class="divider"></div><div style="font-size:12px;color:var(--faint);font-weight:600;margin-bottom:6px">你的作答</div>' +
        '<div class="your-answer">' + esc(cur.answer || "（未填写，直接核对）") + "</div>" +
        '<div style="font-size:12px;color:var(--faint);font-weight:600;margin:14px 0 6px">正确内容</div>' +
        '<div class="answer-card"><div class="row"><span class="k">' + esc(entry.label) + '</span><span class="v">' + esc(entry.content || "（这条还没有填写内容）") + "</span></div></div></div>";

      if (isTest) {
        html += '<div class="card"><div style="font-weight:700">对照正确内容，选择本次提取情况</div>';
        html += '<div class="tiny mt8">若提取不顺利，主要原因是：</div><div class="chips">';
        MT.ERROR_TAGS.forEach(function (tag) {
          html += '<button class="chip ' + (cur.errorTag === tag.key ? "active" : "") + '" data-action="pick-error-tag" data-tag="' + tag.key + '">' + esc(tag.label) + "</button>";
        });
        html += "</div>";
        html += '<div class="rating-grid mt12">' +
          '<button class="rating pass" data-action="rate-entry" data-rating="pass"><span>顺利提取</span><small>记得清楚</small></button>' +
          '<button class="rating fuzzy" data-action="rate-entry" data-rating="fuzzy"><span>模糊提取</span><small>需要巩固</small></button>' +
          '<button class="rating fail" data-action="rate-entry" data-rating="fail"><span>提取失败</span><small>重新编码</small></button>' +
          "</div></div>";
      } else {
        html += '<div class="stack mt12"><button class="btn primary block" data-action="session-next">下一条</button><button class="btn ghost sm block" data-action="practice-again">再看一次题面</button></div>';
      }
    }

    html += "</div>";
    return html;
  }

  function summaryView() {
    const s = UI.session;
    const results = (s && s.results) || [];
    const pass = results.filter(function (r) { return r.rating === "pass"; }).length;
    const fuzzy = results.filter(function (r) { return r.rating === "fuzzy"; }).length;
    const fail = results.filter(function (r) { return r.rating === "fail"; }).length;

    let html = topbar("测试完成", "本次测试结果");
    html += '<div class="main"><div class="hero"><div class="eyebrow">本次测试</div><div class="count">' + results.length + ' <small>条</small></div><div class="hint">顺利 ' + pass + " · 模糊 " + fuzzy + " · 失败 " + fail + "</div></div>";
    html += '<div class="stats"><div class="stat"><div class="num" style="color:var(--good)">' + pass + '</div><div class="lbl">顺利提取</div></div><div class="stat"><div class="num" style="color:var(--warn)">' + fuzzy + '</div><div class="lbl">模糊提取</div></div><div class="stat"><div class="num" style="color:var(--bad)">' + fail + '</div><div class="lbl">提取失败</div></div></div>';
    html += '<button class="btn primary block mt16" data-action="summary-done">完成</button></div>';
    return html;
  }

  // ------------------------------------------------------------------ 我的
  function meView() {
    const account = UI.account || {};
    const topics = MT.Store.topics().length;
    const entries = MT.Store.data.entries.length;
    const reviews = MT.Store.data.reviews.length;

    let html = topbar("我的", "", "", backBtn("me-back"));
    html += '<div class="main">';
    html += '<div class="card"><div class="row">' + icon("user") + '<div class="grow"><div style="font-weight:700">' + esc(account.username || "本机账号") + '</div><div class="tiny">数据保存在本机，仅当前账号可见</div></div></div></div>';
    html += '<div class="stats mt12"><div class="stat"><div class="num">' + topics + '</div><div class="lbl">主题</div></div><div class="stat"><div class="num">' + entries + '</div><div class="lbl">条目</div></div><div class="stat"><div class="num">' + reviews + '</div><div class="lbl">测试记录</div></div></div>';

    html += '<div class="card mt12"><div style="font-weight:700">管理</div><div class="stack mt8">';
    html += meRow("open-templates", "素材模板", "分类、名称与条目组合");
    html += meRow("open-pegs", "地点桩库", "场景桩 / 序列桩");
    html += meRow("open-insights", "能力诊断", "测试表现与方法分布");
    html += meRow("open-courses", "记忆微课", "六节短课");
    html += "</div></div>";

    html += '<div class="card mt12"><div style="font-weight:700">备份</div><div class="stack mt8">';
    html += meRow("export-json", "导出备份（JSON）", "含主题、条目、模板，可与电脑互导");
    html += meRow("export-csv", "导出表格（CSV）", "用 Excel 打开查看");
    html += meRow("import-json", "导入备份", "从 JSON 文件恢复");
    html += '<input type="file" id="import-file" accept="application/json,.json" hidden />';
    html += "</div></div>";

    html += '<button class="btn danger block mt16" data-action="logout">退出登录</button>';
    html += "</div>";
    return html;
  }

  function meRow(action, title, sub) {
    return '<button class="list-row" data-action="' + action + '"><div class="grow"><div class="title">' + esc(title) + '</div><div class="meta">' + esc(sub) + "</div></div><span class=\"chev\">" + icon("chevron") + "</span></button>";
  }

  // ------------------------------------------------------------------ 模板管理
  function templatesView() {
    const cats = MT.Store.templateCategories();
    const tpls = MT.Store.templates();
    let html = topbar("素材模板", "分类与条目组合", "", backBtn("me-back"));
    html += '<div class="main">';
    html += '<div class="row"><button class="btn soft grow" data-action="new-category">+ 新建分类</button><button class="btn grow" data-action="new-template">+ 新建模板</button></div>';

    if (!cats.length && !tpls.length) {
      html += '<div class="empty"><div class="mark">' + icon("record") + "</div><h3>还没有模板</h3><p>模板是一组条目的组合。新建主题选好条目后，也可以直接「保存为模板」。</p></div>";
    }

    function renderCategory(parentId, depth) {
      let out = "";
      MT.Store.categoryChildren(parentId).forEach(function (cat) {
        out += '<div class="cat-row" style="padding-left:' + depth * 14 + 'px"><div class="grow"><div style="font-weight:700">' + esc(cat.name) + '</div></div><button class="link-btn" data-action="new-subcategory" data-id="' + cat.id + '">子类</button><button class="icon-btn" data-action="delete-category" data-id="' + cat.id + '" aria-label="删除分类">' + icon("close") + "</button></div>";
        const list = tpls.filter(function (t) { return Number(t.category_id) === cat.id; });
        list.forEach(function (tpl) { out += templateRow(tpl); });
        out += renderCategory(cat.id, depth + 1);
      });
      return out;
    }

    html += '<div class="mt12">' + renderCategory(null, 0) + "</div>";
    const loose = tpls.filter(function (t) { return t.category_id == null; });
    if (loose.length) {
      html += '<div class="section-title mt16">未分类</div>' + loose.map(templateRow).join("");
    }
    if (!tpls.length) {
      html += '<div class="banner info mt12">模板可以为空，先在主题里「保存为模板」最方便。</div>';
    }
    html += "</div>";
    return html;
  }

  function templateRow(tpl) {
    const meta = T[tpl.type] || T.event;
    return '<button class="list-row" data-action="edit-template" data-id="' + tpl.id + '">' + badge(tpl.type) +
      '<div class="grow"><div class="title">' + esc(tpl.name) + '</div><div class="meta">' + esc(meta.label) + " · " + tpl.fields.length + ' 个条目</div></div><span class="chev">' + icon("chevron") + "</span></button>";
  }

  // ------------------------------------------------------------------ 地点桩
  function pegsView() {
    const groups = MT.Store.groups();
    let html = topbar("地点桩库", "场景桩 / 序列桩", "", backBtn("me-back"));
    html += '<div class="main">';
    html += '<button class="btn primary block" data-action="new-group">+ 新建桩组</button>';
    if (!groups.length) {
      html += '<div class="empty"><div class="mark">' + icon("method") + "</div><h3>还没有桩组</h3><p>场景桩适合人物、事件、物体；序列桩适合流程步骤。</p></div>";
    }
    groups.forEach(function (group) {
      const pegs = MT.Store.pegsFor(group.id);
      html += '<div class="card mt12"><div class="row"><div class="grow"><div style="font-weight:700">' + esc(group.name) + '</div><div class="tiny">' + (group.kind === "sequence" ? "序列桩" : "场景桩") + " · " + pegs.length + ' 个桩点</div></div><button class="icon-btn" data-action="delete-group" data-id="' + group.id + '" aria-label="删除">' + icon("close") + "</button></div>";
      if (pegs.length) {
        html += '<div class="stack mt8">' + pegs.map(function (peg, i) {
          return '<div class="list-row"><span class="pill">' + MT.pad(i + 1) + '</span><div class="grow"><div class="title">' + esc(peg.label) + '</div>' + (peg.description ? '<div class="meta">' + esc(peg.description) + "</div>" : "") + "</div>" +
            '<button class="icon-btn" data-action="delete-peg" data-id="' + peg.id + '" aria-label="删除桩点">' + icon("close") + "</button></div>";
        }).join("") + "</div>";
      }
      html += '<button class="btn soft sm block mt8" data-action="new-peg" data-id="' + group.id + '">+ 添加桩点</button></div>';
    });
    html += "</div>";
    return html;
  }

  // ------------------------------------------------------------------ 能力诊断
  function insightsView() {
    const reviews = MT.Store.data.reviews || [];
    const marked = MT.Store.markedEntries();
    const pass = reviews.filter(function (r) { return r.rating === "pass"; }).length;
    const rate = reviews.length ? Math.round((pass / reviews.length) * 100) : 0;
    const methodCounts = {};
    marked.forEach(function (e) {
      const key = (e.method && e.method.type) || "none";
      methodCounts[key] = (methodCounts[key] || 0) + 1;
    });

    let html = topbar("能力诊断", "测试表现与方法分布", "", backBtn("me-back"));
    html += '<div class="main">';
    html += '<div class="stats"><div class="stat"><div class="num">' + rate + '%</div><div class="lbl">顺利提取率</div></div><div class="stat"><div class="num">' + reviews.length + '</div><div class="lbl">测试次数</div></div><div class="stat"><div class="num">' + marked.length + '</div><div class="lbl">训练材料</div></div></div>';

    html += '<div class="card mt12"><div style="font-weight:700">方法分布</div>';
    if (!marked.length) {
      html += '<div class="tiny mt8">还没有标记的材料。</div>';
    } else {
      MT.METHODS.forEach(function (m) {
        const n = methodCounts[m.key] || 0;
        if (!n) return;
        html += '<div class="kv"><span class="k">' + esc(m.label) + '</span><span class="v">' + n + " 条</span></div>";
      });
    }
    html += "</div>";

    html += '<div class="card mt12"><div style="font-weight:700">最近测试</div>';
    const recent = reviews.slice(-8).reverse();
    if (!recent.length) {
      html += '<div class="tiny mt8">还没有测试记录。</div>';
    } else {
      recent.forEach(function (r) {
        const entry = MT.Store.getEntry(r.entry_id);
        const topic = entry ? MT.Store.getTopic(entry.topic_id) : null;
        html += '<div class="kv"><span class="k">' + esc((topic ? topic.name + " · " : "") + (entry ? entry.label : "已删除条目")) + '</span><span class="v">' + esc(MT.RATING_LABELS[r.rating] || r.rating) + "</span></div>";
      });
    }
    html += "</div>";
    html += "</div>";
    return html;
  }

  // ------------------------------------------------------------------ 微课
  function coursesView() {
    if (UI.courseId) {
      const course = MT.COURSES.find(function (c) { return c.id === UI.courseId; });
      if (!course) return coursesViewList();
      let html = topbar(course.title, "第 " + course.no + " 课 · " + course.duration, "", backBtn("course-back"));
      html += '<div class="main">';
      course.sections.forEach(function (section) {
        html += '<div class="card mt12"><div style="font-weight:700">' + esc(section.heading) + "</div>";
        section.paragraphs.forEach(function (p) { html += '<div class="mt8" style="font-size:13px;line-height:1.8;color:var(--ink-2)">' + esc(p) + "</div>"; });
        if (section.bullets && section.bullets.length) {
          html += '<div class="course-list mt8">' + section.bullets.map(function (b) { return '<div class="mt8" style="font-size:13px;line-height:1.7;color:var(--muted)">· ' + esc(b) + "</div>"; }).join("") + "</div>";
        }
        html += "</div>";
      });
      html += '<button class="btn primary block mt16" data-action="course-done">标记为已读</button>';
      html += "</div>";
      return html;
    }
    return coursesViewList();
  }

  function coursesViewList() {
    let html = topbar("记忆微课", "六节短课", "", backBtn("me-back"));
    html += '<div class="main"><div class="list">';
    MT.COURSES.forEach(function (course) {
      const done = MT.Store.data.courses.indexOf(course.id) >= 0;
      html += '<button class="list-row" data-action="open-course" data-id="' + course.id + '"><span class="pill">' + course.no + '</span><div class="grow"><div class="title">' + esc(course.title) + (done ? " ✓" : "") + '</div><div class="meta">' + esc(course.summary) + "</div></div></button>";
    });
    html += "</div></div>";
    return html;
  }

  // ------------------------------------------------------------------ 弹层
  function sheetView() {
    const s = UI.sheet;
    if (!s) return "";
    let body = "";
    if (s.type === "method") {
      const m = s.method || {};
      const kind = m.type === "sequence" ? "sequence" : "scene";
      const groups = MT.Store.groups(kind);
      body =
        '<div class="sheet-head"><div class="grow"><div style="font-weight:800">设置记忆方法</div><div class="tiny">' + esc(s.entryLabel || "") + "</div></div><button class=\"icon-btn\" data-action=\"close-sheet\" aria-label=\"关闭\">" + icon("close") + "</button></div>" +
        '<div class="chips mt12">' + MT.METHODS.filter(function (x) { return x.key !== "none"; }).map(function (x) {
          return '<button class="chip ' + (m.type === x.key ? "active" : "") + '" data-action="pick-method" data-key="' + x.key + '">' + esc(x.label) + "</button>";
        }).join("") + "</div>" +
        (m.type === "custom"
          ? '<div class="field mt12"><label>方法名称</label><input class="input" id="method-custom" value="' + esc(m.custom || "") + '" placeholder="例如：身体定位法" /></div>'
          : "") +
        (m.type === "scene" || m.type === "sequence"
          ? '<div class="field mt12"><label>桩组</label><select class="input" id="method-group">' + '<option value="">不绑定</option>' +
            groups.map(function (g) { return '<option value="' + g.id + '"' + (Number(m.peg_group_id) === g.id ? " selected" : "") + ">" + esc(g.name) + "</option>"; }).join("") + "</select></div>" +
            '<div class="field"><label>桩点</label><select class="input" id="method-peg"><option value="">不指定</option>' +
            (m.peg_group_id ? MT.Store.pegsFor(m.peg_group_id).map(function (p) { return '<option value="' + p.id + '"' + (Number(m.peg_id) === p.id ? " selected" : "") + ">" + esc(p.label) + "</option>"; }).join("") : "") +
            "</select></div>"
          : "") +
        '<div class="field mt12"><label>备注（可选）</label><input class="input" id="method-note" value="' + esc(m.note || "") + '" placeholder="例如：挂到南门门岗" /></div>' +
        '<button class="btn primary block mt16" data-action="save-method">保存方法</button>';
    } else if (s.type === "template") {
      const catalog = baseFields(s.tplType).concat(s.fields.filter(function (f) { return f.custom; }));
      body =
        '<div class="sheet-head"><div class="grow"><div style="font-weight:800">' + (s.templateId ? "编辑模板" : "新建模板") + '</div><div class="tiny">模板是一组条目的组合</div></div><button class="icon-btn" data-action="close-sheet" aria-label="关闭">' + icon("close") + "</button></div>" +
        '<div class="field mt12"><label>模板名称</label><input class="input" id="tpl-name" value="' + esc(s.name || "") + '" placeholder="例如：客户速记" /></div>' +
        '<div class="field"><label>类型</label><select class="input" id="tpl-type">' + MT.TYPE_ORDER.map(function (k) { return '<option value="' + k + '"' + (s.tplType === k ? " selected" : "") + ">" + esc(T[k].label) + "</option>"; }).join("") + "</select></div>" +
        '<div class="field"><label>分类</label><select class="input" id="tpl-category"><option value="">未分类</option>' +
        MT.Store.templateCategories().map(function (c) { return '<option value="' + c.id + '"' + (Number(s.categoryId) === c.id ? " selected" : "") + ">" + esc(c.name) + "</option>"; }).join("") + "</select></div>" +
        '<div class="tiny mt12">包含的条目</div><div class="chips mt8">' + catalog.map(function (f) {
          const on = s.fields.some(function (x) { return x.key === f.key; });
          return '<button class="chip' + (on ? " active" : "") + '" data-action="tpl-toggle-field" data-key="' + esc(f.key) + '">' + (on ? "✓ " : "+ ") + esc(f.label) + "</button>";
        }).join("") + "</div>" +
        '<div class="row mt12"><input class="input grow" id="tpl-custom" placeholder="自定义条目名称" /><button class="btn soft" style="flex:none;white-space:nowrap" data-action="tpl-add-custom">添加</button></div>' +
        '<div class="row mt16"><button class="btn ghost grow" data-action="delete-template" data-id="' + (s.templateId || "") + '">删除</button><button class="btn primary grow" data-action="save-template-sheet">保存模板</button></div>';
    } else if (s.type === "category") {
      body =
        '<div class="sheet-head"><div class="grow"><div style="font-weight:800">' + (s.parentId ? "新建子分类" : "新建分类") + '</div></div><button class="icon-btn" data-action="close-sheet" aria-label="关闭">' + icon("close") + "</button></div>" +
        '<div class="field mt12"><label>分类名称</label><input class="input" id="cat-name" value="' + esc(s.name || "") + '" placeholder="例如：客户类 / 设备类" /></div>' +
        '<div class="field"><label>上级分类</label><select class="input" id="cat-parent"><option value="">无（顶层）</option>' +
        MT.Store.templateCategories().filter(function (c) { return Number(c.id) !== Number(s.categoryId); }).map(function (c) { return '<option value="' + c.id + '"' + (Number(s.parentId) === c.id ? " selected" : "") + ">" + esc(c.name) + "</option>"; }).join("") + "</select></div>" +
        '<button class="btn primary block mt16" data-action="save-category">保存分类</button>';
    } else if (s.type === "entryAdd") {
      const existing = MT.Store.entries(s.topicId).map(function (e) { return e.key; });
      const catalog = baseFields(s.topicType).filter(function (f) { return existing.indexOf(f.key) < 0; });
      body =
        '<div class="sheet-head"><div class="grow"><div style="font-weight:800">添加条目</div></div><button class="icon-btn" data-action="close-sheet" aria-label="关闭">' + icon("close") + "</button></div>" +
        (catalog.length
          ? '<div class="chips mt12">' + catalog.map(function (f) { return '<button class="chip" data-action="add-entry" data-key="' + esc(f.key) + '" data-label="' + esc(f.label) + '">+ ' + esc(f.label) + "</button>"; }).join("") + "</div>"
          : '<div class="tiny mt12">预设条目都已添加，可在下方自定义。</div>') +
        '<div class="row mt12"><input class="input grow" id="entry-custom" placeholder="自定义条目名称" /><button class="btn soft" style="flex:none;white-space:nowrap" data-action="add-custom-topic-entry">添加</button></div>';
    } else if (s.type === "group") {
      body =
        '<div class="sheet-head"><div class="grow"><div style="font-weight:800">新建桩组</div></div><button class="icon-btn" data-action="close-sheet" aria-label="关闭">' + icon("close") + "</button></div>" +
        '<div class="field mt12"><label>名称</label><input class="input" id="group-name" placeholder="例如：城东工厂 · 客户接待动线" /></div>' +
        '<div class="field"><label>类型</label><select class="input" id="group-kind"><option value="scene">场景桩</option><option value="sequence">序列桩</option></select></div>' +
        '<div class="field"><label>说明（可选）</label><input class="input" id="group-desc" placeholder="这组桩对应哪条真实空间或顺序" /></div>' +
        '<button class="btn primary block mt16" data-action="save-group">创建桩组</button>';
    } else if (s.type === "peg") {
      body =
        '<div class="sheet-head"><div class="grow"><div style="font-weight:800">添加桩点</div></div><button class="icon-btn" data-action="close-sheet" aria-label="关闭">' + icon("close") + "</button></div>" +
        '<div class="field mt12"><label>桩点名称</label><input class="input" id="peg-name" placeholder="例如：三层质检室" /></div>' +
        '<div class="field"><label>说明（可选）</label><input class="input" id="peg-desc" placeholder="例如：右转第二间，门口有蓝色地垫" /></div>' +
        '<button class="btn primary block mt16" data-action="save-peg">添加桩点</button>';
    }
    return '<div class="sheet-mask" data-action="close-sheet"><div class="sheet" data-stop="1"><div class="sheet-body">' + body + "</div></div></div>";
  }

  function authHtml() {
    const isLogin = UI.authMode === "login";
    return (
      '<div class="auth-wrap"><div class="auth-brand"><div class="auth-logo">忆</div><div class="auth-title">忆迹 MemTrace</div><div class="auth-sub">记录 · 标记 · 方法 · 练习 · 测试</div></div>' +
      '<div class="card auth-card"><div class="auth-tabs">' +
      '<button type="button" class="' + (isLogin ? "active" : "") + '" data-action="auth-tab" data-mode="login">登录</button>' +
      '<button type="button" class="' + (!isLogin ? "active" : "") + '" data-action="auth-tab" data-mode="register">注册</button></div>' +
      '<form id="auth-form" autocomplete="off">' +
      '<div class="field"><label>账号</label><input class="input" id="auth-username" value="' + esc(UI.authName) + '" placeholder="2~20 个字符，不含空格" autocomplete="username" /></div>' +
      '<div class="field"><label>密码</label><input class="input" id="auth-password" type="password" placeholder="至少 6 位" autocomplete="' + (isLogin ? "current-password" : "new-password") + '" /></div>' +
      (!isLogin ? '<div class="field"><label>确认密码</label><input class="input" id="auth-confirm" type="password" placeholder="再输入一次密码" autocomplete="new-password" /></div>' : "") +
      (UI.authError ? '<div class="banner" style="background:#FDECEC;color:#C0392B">' + esc(UI.authError) + "</div>" : "") +
      '<button class="btn primary block mt12" type="submit">' + (isLogin ? "登录" : "注册并开始") + "</button>" +
      "</form></div></div>"
    );
  }

  // ------------------------------------------------------------------ 渲染
  // syncDom 把当前 DOM 的 textarea 值写回 entryDraft + Store。
  // 传入 skipEntryContent 时，完全跳过 entry-content 同步（主动切条目场景）。
  function syncDom(opts) {
    const skipEntry = !!(opts && opts.skipEntryContent);
    if (!skipEntry && UI.view === "entry" && UI.entryId != null) {
      const entryBox = document.getElementById("entry-content");
      if (entryBox && entryBox.value !== (UI.entryDraft[UI.entryId] ?? "")) {
        UI.entryDraft[UI.entryId] = entryBox.value;
        MT.Store.updateEntry(UI.entryId, { content: entryBox.value });
      }
    }
    const answerBox = document.getElementById("answer-input");
    if (answerBox && UI.session && UI.session.current && !UI.session.current.revealed) {
      UI.session.current.answer = answerBox.value;
    }
    if (UI.sheet && UI.sheet.type === "template") {
      const n = document.getElementById("tpl-name");
      if (n) UI.sheet.name = n.value;
      const t = document.getElementById("tpl-type");
      if (t) UI.sheet.tplType = t.value;
      const c = document.getElementById("tpl-category");
      if (c) UI.sheet.categoryId = c.value ? Number(c.value) : null;
    }
    if (UI.sheet && UI.sheet.type === "category") {
      const n = document.getElementById("cat-name");
      if (n) UI.sheet.name = n.value;
    }
    if (UI.sheet && UI.sheet.type === "method") {
      const c = document.getElementById("method-custom");
      if (c) UI.sheet.method.custom = c.value;
      const note = document.getElementById("method-note");
      if (note) UI.sheet.method.note = note.value;
      const g = document.getElementById("method-group");
      if (g) UI.sheet.method.peg_group_id = g.value ? Number(g.value) : null;
      const p = document.getElementById("method-peg");
      if (p) UI.sheet.method.peg_id = p.value ? Number(p.value) : null;
    }
    if (UI.draft && UI.view === "newtopic") {
      const nameEl = document.getElementById("topic-name");
      if (nameEl) UI.draft.name = nameEl.value;
    }
  }

  function render(opts) {
    syncDom(opts);
    let html = "";
    let withTabs = true;

    if (UI.view === "tabs") {
      if (UI.tab === "record") html = recordView();
      else if (UI.tab === "mark") html = markView();
      else if (UI.tab === "method") html = methodView();
      else if (UI.tab === "practice") html = UI.session ? sessionView() : practiceIntroView();
      else html = UI.session ? sessionView() : testIntroView();
      if ((UI.tab === "practice" || UI.tab === "test") && UI.session) withTabs = false;
    } else if (UI.view === "newtopic") {
      html = newTopicView();
      withTabs = false;
    } else if (UI.view === "topic") {
      html = topicView();
      withTabs = false;
    } else if (UI.view === "entry") {
      html = entryEditView();
      withTabs = false;
    } else if (UI.view === "summary") {
      html = summaryView();
      withTabs = false;
    } else if (UI.view === "me") {
      html = meView();
      withTabs = false;
    } else if (UI.view === "templates") {
      html = templatesView();
      withTabs = false;
    } else if (UI.view === "pegs") {
      html = pegsView();
      withTabs = false;
    } else if (UI.view === "insights") {
      html = insightsView();
      withTabs = false;
    } else if (UI.view === "courses") {
      html = coursesView();
      withTabs = false;
    }

    app.innerHTML = (withTabs ? '<div class="view">' + html + "</div>" + tabbar() : html) + sheetView();
    app.classList.toggle("no-tabs", !withTabs);
    if (!UI.session) window.scrollTo(0, 0);
  }

  function renderAuth() {
    app.innerHTML = authHtml();
    app.classList.add("no-tabs");
  }

  function goTab(tab) {
    UI.tab = tab;
    UI.view = "tabs";
    UI.session = null;
    UI.sheet = null;
    render();
  }

  function goHome() {
    UI.view = "tabs";
    UI.tab = "record";
    UI.session = null;
    UI.sheet = null;
    UI.topicId = null;
    UI.entryId = null;
    render();
  }

  // ------------------------------------------------------------------ 业务动作
  function saveTopicDraft(asTemplate) {
    const d = UI.draft;
    if (!d) return;
    const name = String(d.name || "").trim();
    if (!name) {
      toast("请先填写主题名称");
      return;
    }
    const fields = selectedDraftFields(d);
    if (!fields.length) {
      toast("至少选择一项条目");
      return;
    }
    const topic = MT.Store.createTopic({ type: d.type, name: name });
    fields.forEach(function (f) {
      MT.Store.createEntry({ topic_id: topic.id, key: f.key, label: f.label, content: "", custom: !!f.custom });
    });
    UI.draft = null;
    UI.topicId = topic.id;
    UI.view = "topic";
    render();
    toast("主题已保存");

    if (asTemplate) {
      UI.sheet = {
        type: "template",
        templateId: null,
        tplType: topic.type,
        name: name,
        categoryId: null,
        fields: fields.map(function (f) { return { key: f.key, label: f.label, placeholder: "", hint: "", multiline: false, custom: !!f.custom }; }),
      };
      render();
    }
  }

  function openEntry(id) {
    // 先保证当前正在编辑的那条内容落库（写回 entryDraft + Store），再切到目标条目。
    // 切条目一律 skipEntryContent：render 还没重建 DOM，旧 textarea 还活着，
    // 它属于"即将被离开的旧条目"，不能反向污染新条目的草稿。
    saveEntryContent(true);
    const entry = MT.Store.getEntry(id);
    if (!entry) return;
    UI.entryId = entry.id;
    UI.view = "entry";
    render({ skipEntryContent: true });
  }

  function saveEntryContent(silent) {
    const entry = MT.Store.getEntry(UI.entryId);
    if (!entry) return false;
    const box = document.getElementById("entry-content");
    const value = box ? box.value : (UI.entryDraft[UI.entryId] ?? entry.content ?? "");
    UI.entryDraft[UI.entryId] = value;
    MT.Store.updateEntry(entry.id, { content: value });
    if (!silent) toast("已保存");
    return true;
  }

  function nextEntry() {
    saveEntryContent(true);
    const entry = MT.Store.getEntry(UI.entryId);
    if (!entry) return;
    const list = topicEntries(entry.topic_id);
    const index = list.findIndex(function (e) { return e.id === entry.id; });
    if (index < 0 || index >= list.length - 1) {
      toast("已是最后一条");
      return;
    }
    const next = list[index + 1];
    UI.entryId = next.id;
    window.scrollTo(0, 0);
    render({ skipEntryContent: true });
  }

  function prevEntry() {
    saveEntryContent(true);
    const entry = MT.Store.getEntry(UI.entryId);
    if (!entry) return;
    const list = topicEntries(entry.topic_id);
    const index = list.findIndex(function (e) { return e.id === entry.id; });
    if (index <= 0) {
      toast("已是第一条");
      return;
    }
    const prev = list[index - 1];
    UI.entryId = prev.id;
    window.scrollTo(0, 0);
    render({ skipEntryContent: true });
  }

  function startSession(mode, ids) {
    if (!ids.length) {
      toast(mode === "test" ? "没有可测试的条目" : "没有可练习的条目");
      return;
    }
    UI.session = { mode: mode, ids: ids.slice(), i: 0, results: [], current: null };
    prepareQuestion();
    UI.view = "tabs";
    UI.tab = mode === "test" ? "test" : "practice";
    render();
  }

  function prepareQuestion() {
    const s = UI.session;
    if (!s) return;
    const entry = MT.Store.getEntry(s.ids[s.i]);
    if (!entry) {
      s.i += 1;
      if (s.i < s.ids.length) prepareQuestion();
      else finishSession();
      return;
    }
    s.current = { entryId: entry.id, answer: "", revealed: false, errorTag: "clue_missing" };
  }

  function finishSession() {
    const s = UI.session;
    if (!s) return;
    if (s.mode === "test" && s.results.length) {
      UI.view = "summary";
      render();
      return;
    }
    UI.session = null;
    UI.view = "tabs";
    render();
    toast("练习完成");
  }

  function sessionNext() {
    const s = UI.session;
    if (!s) return;
    s.i += 1;
    if (s.i >= s.ids.length) {
      finishSession();
      return;
    }
    prepareQuestion();
    render();
  }

  function rateEntry(rating) {
    const s = UI.session;
    const cur = s && s.current;
    if (!cur) return;
    const entry = MT.Store.getEntry(cur.entryId);
    if (!entry) {
      sessionNext();
      return;
    }
    const result = MT.scheduleEntry(entry, rating);
    MT.Store.updateEntry(entry.id, result);
    MT.Store.addReview({
      entry_id: entry.id,
      topic_id: entry.topic_id,
      mode: "test",
      rating: rating,
      answer_text: cur.answer,
      clue_used: MT.methodHint(entry),
      error_tag: rating === "pass" ? null : cur.errorTag,
    });
    s.results.push({ entryId: entry.id, rating: rating });
    sessionNext();
  }

  // ------------------------------------------------------------------ 事件
  app.addEventListener("input", function (event) {
    const el = event.target;
    if (!el) return;
    if (el.id === "entry-content") {
      UI.entryDraft[UI.entryId] = el.value;
    } else if (el.id === "answer-input" && UI.session && UI.session.current) {
      UI.session.current.answer = el.value;
    } else if (el.id === "topic-name" && UI.draft) {
      UI.draft.name = el.value;
    } else if (el.id === "tpl-name" && UI.sheet) {
      UI.sheet.name = el.value;
    } else if (el.id === "cat-name" && UI.sheet) {
      UI.sheet.name = el.value;
    } else if (el.id === "method-custom" && UI.sheet) {
      UI.sheet.method.custom = el.value;
    } else if (el.id === "method-note" && UI.sheet) {
      UI.sheet.method.note = el.value;
    }
  });

  app.addEventListener("change", function (event) {
    const el = event.target;
    if (!el) return;
    if (el.id === "method-group" && UI.sheet) {
      UI.sheet.method.peg_group_id = el.value ? Number(el.value) : null;
      UI.sheet.method.peg_id = null;
      render();
    } else if (el.id === "method-peg" && UI.sheet) {
      UI.sheet.method.peg_id = el.value ? Number(el.value) : null;
    } else if (el.id === "tpl-type" && UI.sheet) {
      UI.sheet.tplType = el.value;
      UI.sheet.fields = UI.sheet.fields.filter(function (f) {
        return baseFields(el.value).some(function (b) { return b.key === f.key; }) || f.custom;
      });
      render();
    } else if (el.id === "tpl-category" && UI.sheet) {
      UI.sheet.categoryId = el.value ? Number(el.value) : null;
    } else if (el.id === "import-file") {
      const file = el.files && el.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = function () {
        try {
          const result = MT.Store.importJson(String(reader.result || ""));
          toast("导入完成：主题 " + (result.topics || 0) + " · 条目 " + (result.entries || 0));
          render();
        } catch (err) {
          toast("导入失败：" + (err && err.message ? err.message : "文件无法解析"));
        }
      };
      reader.readAsText(file);
    }
  });

  app.addEventListener("click", function (event) {
    const target = event.target.closest("[data-action]");
    if (!target) return;
    const action = target.dataset.action;
    if (action === "close-sheet" && target.classList.contains("sheet-mask") && event.target.closest(".sheet")) return;

    switch (action) {
      case "tab":
        goTab(target.dataset.tab);
        break;
      case "open-me":
        UI.view = "me";
        render();
        break;
      case "me-back":
        UI.session = null;
        UI.courseId = null;
        goHome();
        break;
      case "seed-demo":
        MT.seedDemo();
        render();
        toast("已载入示例");
        break;
      case "new-topic":
        UI.draft = newDraft();
        UI.view = "newtopic";
        render();
        break;
      case "draft-back":
        if (UI.draft && UI.draft.step === 1) {
          UI.draft.step = 0;
          render();
        } else {
          UI.draft = null;
          goHome();
        }
        break;
      case "new-type":
        UI.draft.type = target.dataset.type;
        UI.draft.selected = baseFields(target.dataset.type).map(function (f) { return f.key; });
        UI.draft.customFields = [];
        UI.draft.templateId = null;
        UI.draft.step = 1;
        render();
        break;
      case "draft-next":
        if (!UI.draft.type) {
          toast("先选择主题类型");
          return;
        }
        UI.draft.step = 1;
        render();
        break;
      case "toggle-entry": {
        const key = target.dataset.key;
        const idx = UI.draft.selected.indexOf(key);
        if (idx >= 0) UI.draft.selected.splice(idx, 1);
        else UI.draft.selected.push(key);
        UI.draft.templateId = null;
        render();
        break;
      }
      case "add-custom-entry": {
        const label = window.prompt("自定义条目名称");
        if (!label) break;
        const key = "custom_" + Date.now();
        UI.draft.customFields.push({ key: key, label: label.trim(), placeholder: "", hint: "", multiline: false, custom: true });
        UI.draft.selected.push(key);
        UI.draft.templateId = null;
        render();
        break;
      }
      case "apply-template": {
        const tpl = MT.Store.getTemplate(target.dataset.id);
        if (!tpl) break;
        UI.draft.type = tpl.type;
        UI.draft.selected = tpl.fields.map(function (f) { return f.key; });
        UI.draft.customFields = tpl.fields.filter(function (f) { return f.custom; }).map(function (f) { return Object.assign({}, f); });
        UI.draft.templateId = tpl.id;
        render();
        toast("已套用模板：" + tpl.name);
        break;
      }
      case "save-topic":
        saveTopicDraft(false);
        break;
      case "save-template-from-draft":
        saveTopicDraft(true);
        break;
      case "open-topic":
        UI.topicId = Number(target.dataset.id);
        UI.view = "topic";
        render();
        break;
      case "topic-back":
        UI.view = "tabs";
        UI.tab = "record";
        UI.topicId = null;
        render();
        break;
      case "delete-topic":
        if (window.confirm("删除这个主题？其下所有条目会一并删除。")) {
          MT.Store.deleteTopic(UI.topicId);
          UI.topicId = null;
          UI.view = "tabs";
          UI.tab = "record";
          render();
          toast("主题已删除");
        }
        break;
      case "open-entry":
        openEntry(Number(target.dataset.id));
        break;
      case "entry-back":
        saveEntryContent(true);
        UI.view = "topic";
        UI.entryId = null;
        render({ skipEntryContent: true });
        break;
      case "prev-entry":
        prevEntry();
        break;
      case "next-entry":
        nextEntry();
        break;
      case "add-entry-sheet": {
        const topic = MT.Store.getTopic(UI.topicId);
        if (!topic) break;
        UI.sheet = { type: "entryAdd", topicId: topic.id, topicType: topic.type };
        render();
        break;
      }
      case "add-entry": {
        const topic = MT.Store.getTopic(UI.topicId);
        if (!topic) break;
        MT.Store.createEntry({ topic_id: topic.id, key: target.dataset.key, label: target.dataset.label, content: "", custom: false });
        UI.sheet = null;
        render();
        toast("已添加条目");
        break;
      }
      case "add-custom-topic-entry": {
        const input = document.getElementById("entry-custom");
        const label = input ? input.value.trim() : "";
        if (!label) {
          toast("请输入条目名称");
          return;
        }
        const topic = MT.Store.getTopic(UI.topicId);
        if (!topic) break;
        MT.Store.createEntry({ topic_id: topic.id, key: "custom_" + Date.now(), label: label, content: "", custom: true });
        UI.sheet = null;
        render();
        toast("已添加条目");
        break;
      }
      case "save-template-from-topic": {
        const topic = MT.Store.getTopic(UI.topicId);
        if (!topic) break;
        const entries = topicEntries(topic.id);
        if (!entries.length) {
          toast("这个主题还没有条目");
          return;
        }
        UI.sheet = {
          type: "template",
          templateId: null,
          tplType: topic.type,
          name: topic.name,
          categoryId: null,
          fields: entries.map(function (e) { return { key: e.key, label: e.label, placeholder: "", hint: "", multiline: false, custom: !!e.custom }; }),
        };
        render();
        break;
      }
      case "toggle-mark": {
        const entry = MT.Store.getEntry(target.dataset.id);
        if (!entry) break;
        MT.Store.updateEntry(entry.id, { marked: !entry.marked });
        render();
        break;
      }
      case "mark-all": {
        const on = target.dataset.on === "1";
        MT.Store.entries(target.dataset.id).forEach(function (e) {
          MT.Store.updateEntry(e.id, { marked: on });
        });
        render();
        break;
      }
      case "open-method": {
        const entry = MT.Store.getEntry(target.dataset.id);
        if (!entry) break;
        UI.sheet = { type: "method", entryId: entry.id, entryLabel: entry.label, method: Object.assign(MT.defaultMethod(), entry.method || {}) };
        render();
        break;
      }
      case "pick-method": {
        if (!UI.sheet) break;
        UI.sheet.method.type = target.dataset.key;
        if (target.dataset.key !== "scene" && target.dataset.key !== "sequence") {
          UI.sheet.method.peg_group_id = null;
          UI.sheet.method.peg_id = null;
        }
        render();
        break;
      }
      case "save-method": {
        if (!UI.sheet) break;
        syncDom();
        MT.Store.updateEntry(UI.sheet.entryId, { method: UI.sheet.method });
        UI.sheet = null;
        render();
        toast("记忆方法已保存");
        break;
      }
      case "start-practice":
        startSession("practice", MT.Store.markedEntries().map(function (e) { return e.id; }));
        break;
      case "start-practice-topic": {
        const ids = MT.Store.entries(target.dataset.id).filter(function (e) { return e.marked; }).map(function (e) { return e.id; });
        startSession("practice", ids);
        break;
      }
      case "p-again":
        break;
      case "reveal-answer": {
        const cur = UI.session && UI.session.current;
        if (!cur) break;
        const box = document.getElementById("answer-input");
        if (box) cur.answer = box.value;
        cur.revealed = true;
        render();
        break;
      }
      case "practice-again": {
        const cur = UI.session && UI.session.current;
        if (!cur) break;
        cur.revealed = false;
        cur.answer = "";
        render();
        break;
      }
      case "submit-answer": {
        const cur = UI.session && UI.session.current;
        if (!cur) break;
        const box = document.getElementById("answer-input");
        const value = box ? box.value.trim() : "";
        if (!value) {
          toast("先写下你此刻能回忆出的内容");
          return;
        }
        cur.answer = value;
        cur.revealed = true;
        render();
        break;
      }
      case "give-up": {
        const cur = UI.session && UI.session.current;
        if (!cur) break;
        cur.answer = cur.answer || "";
        cur.revealed = true;
        render();
        break;
      }
      case "pick-error-tag": {
        const cur = UI.session && UI.session.current;
        if (cur) cur.errorTag = target.dataset.tag;
        render();
        break;
      }
      case "rate-entry":
        rateEntry(target.dataset.rating);
        break;
      case "session-next":
        sessionNext();
        break;
      case "exit-session":
        UI.session = null;
        render();
        break;
      case "summary-done":
        UI.session = null;
        UI.view = "tabs";
        UI.tab = "test";
        render();
        break;
      case "start-test":
        startSession("test", MT.dueEntries().map(function (e) { return e.id; }));
        break;
      case "start-test-all":
        startSession("test", MT.Store.markedEntries().map(function (e) { return e.id; }));
        break;
      case "start-test-topic": {
        const ids = MT.Store.entries(target.dataset.id).filter(function (e) { return e.marked; }).map(function (e) { return e.id; });
        startSession("test", ids);
        break;
      }
      case "open-templates":
        UI.sheet = null;
        UI.view = "templates";
        render();
        break;
      case "new-category":
        UI.sheet = { type: "category", parentId: null, name: "" };
        render();
        break;
      case "new-subcategory":
        UI.sheet = { type: "category", parentId: Number(target.dataset.id), name: "" };
        render();
        break;
      case "save-category": {
        syncDom();
        const s = UI.sheet;
        if (!s || !String(s.name || "").trim()) {
          toast("请填写分类名称");
          return;
        }
        MT.Store.createCategory(s.name, s.parentId);
        UI.sheet = null;
        render();
        toast("分类已创建");
        break;
      }
      case "delete-category":
        if (window.confirm("删除该分类及其子分类？分类下的模板会变为未分类。")) {
          MT.Store.deleteCategory(Number(target.dataset.id));
          render();
        }
        break;
      case "new-template": {
        const type = MT.TYPE_ORDER[0];
        UI.sheet = { type: "template", templateId: null, tplType: type, name: "", categoryId: null, fields: baseFields(type).slice(0, 2).map(function (f) { return Object.assign({}, f); }) };
        render();
        break;
      }
      case "edit-template": {
        const tpl = MT.Store.getTemplate(target.dataset.id);
        if (!tpl) break;
        UI.sheet = { type: "template", templateId: tpl.id, tplType: tpl.type, name: tpl.name, categoryId: tpl.category_id, fields: tpl.fields.map(function (f) { return Object.assign({}, f); }) };
        render();
        break;
      }
      case "tpl-toggle-field": {
        const s = UI.sheet;
        if (!s) break;
        const key = target.dataset.key;
        const exists = s.fields.some(function (f) { return f.key === key; });
        if (exists) s.fields = s.fields.filter(function (f) { return f.key !== key; });
        else {
          const field = baseFields(s.tplType).find(function (f) { return f.key === key; });
          if (field) s.fields.push(Object.assign({}, field));
        }
        render();
        break;
      }
      case "tpl-add-custom": {
        const input = document.getElementById("tpl-custom");
        const label = input ? input.value.trim() : "";
        if (!label) {
          toast("请输入条目名称");
          return;
        }
        UI.sheet.fields.push({ key: "custom_" + Date.now(), label: label, placeholder: "", hint: "", multiline: false, custom: true });
        render();
        break;
      }
      case "save-template-sheet": {
        syncDom();
        const s = UI.sheet;
        if (!s) break;
        const name = String(s.name || "").trim();
        if (!name) {
          toast("请填写模板名称");
          return;
        }
        if (!s.fields.length) {
          toast("模板至少需要一项条目");
          return;
        }
        if (s.templateId) MT.Store.updateTemplate(s.templateId, { name: name, type: s.tplType, category_id: s.categoryId, fields: s.fields });
        else MT.Store.createTemplate({ name: name, type: s.tplType, category_id: s.categoryId, fields: s.fields });
        UI.sheet = null;
        render();
        toast("模板已保存");
        break;
      }
      case "delete-template":
        if (UI.sheet && UI.sheet.templateId) {
          if (window.confirm("删除这个模板？已保存的主题不受影响。")) {
            MT.Store.deleteTemplate(UI.sheet.templateId);
            UI.sheet = null;
            render();
            toast("模板已删除");
          }
        }
        break;
      case "close-sheet":
        UI.sheet = null;
        render();
        break;
      case "open-pegs":
        UI.view = "pegs";
        render();
        break;
      case "new-group":
        UI.sheet = { type: "group" };
        render();
        break;
      case "save-group": {
        const nameEl = document.getElementById("group-name");
        const kindEl = document.getElementById("group-kind");
        const descEl = document.getElementById("group-desc");
        const name = nameEl ? nameEl.value.trim() : "";
        if (!name) {
          toast("请填写桩组名称");
          return;
        }
        MT.Store.createGroup(kindEl ? kindEl.value : "scene", name, descEl ? descEl.value.trim() : "");
        UI.sheet = null;
        render();
        toast("桩组已创建");
        break;
      }
      case "new-peg":
        UI.sheet = { type: "peg", groupId: Number(target.dataset.id) };
        render();
        break;
      case "save-peg": {
        const nameEl = document.getElementById("peg-name");
        const descEl = document.getElementById("peg-desc");
        const name = nameEl ? nameEl.value.trim() : "";
        if (!name) {
          toast("请填写桩点名称");
          return;
        }
        MT.Store.createPeg(UI.sheet.groupId, name, descEl ? descEl.value.trim() : "");
        UI.sheet = null;
        render();
        toast("桩点已添加");
        break;
      }
      case "delete-group":
        if (window.confirm("删除这个桩组？组内桩点会一并删除，已绑定的条目会自动解绑。")) {
          MT.Store.deleteGroup(Number(target.dataset.id));
          render();
          toast("桩组已删除");
        }
        break;
      case "delete-peg":
        MT.Store.deletePeg(Number(target.dataset.id));
        render();
        toast("桩点已删除");
        break;
      case "open-insights":
        UI.view = "insights";
        render();
        break;
      case "open-courses":
        UI.view = "courses";
        UI.courseId = null;
        render();
        break;
      case "open-course":
        UI.courseId = target.dataset.id;
        render();
        break;
      case "course-back":
        UI.courseId = null;
        render();
        break;
      case "course-done":
        MT.Store.markCourse(UI.courseId);
        UI.courseId = null;
        render();
        toast("已标记为已读");
        break;
      case "export-json": {
        const blob = new Blob([MT.Store.exportJson()], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "memtrace-backup-" + new Date().toISOString().slice(0, 10) + ".json";
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
        toast("备份已导出");
        break;
      }
      case "export-csv": {
        const blob = new Blob([MT.Store.exportCsv()], { type: "text/csv;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "memtrace-" + new Date().toISOString().slice(0, 10) + ".csv";
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
        toast("表格已导出");
        break;
      }
      case "import-json": {
        const input = document.getElementById("import-file");
        if (input) input.click();
        break;
      }
      case "logout":
        if (window.confirm("退出当前账号？数据会保留在本机，重新登录后可见。")) {
          Auth.logout();
          UI.account = null;
          MT.Store.accountId = null;
          MT.Store.data = null;
          showAuth("login");
        }
        break;
      case "auth-tab":
        UI.authMode = target.dataset.mode;
        UI.authError = "";
        renderAuth();
        break;
      default:
        break;
    }
  });

  app.addEventListener("submit", function (event) {
    if (event.target && event.target.id === "auth-form") {
      event.preventDefault();
      if (UI.authMode === "login") doLogin();
      else doRegister();
    }
  });

  // ------------------------------------------------------------------ 账号
  function authValue(id) {
    const el = document.getElementById(id);
    return el ? el.value : "";
  }

  async function doLogin() {
    const name = authValue("auth-username").trim();
    const password = authValue("auth-password");
    UI.authName = name;
    if (!name || !password) {
      UI.authError = "请输入账号和密码";
      renderAuth();
      return;
    }
    try {
      const account = await Auth.login(name, password);
      enterAccount(account, false);
    } catch (err) {
      UI.authError = err && err.message ? err.message : "登录失败";
      renderAuth();
    }
  }

  async function doRegister() {
    const name = authValue("auth-username").trim();
    const password = authValue("auth-password");
    const confirm = authValue("auth-confirm");
    UI.authName = name;
    if (password !== confirm) {
      UI.authError = "两次输入的密码不一致";
      renderAuth();
      return;
    }
    try {
      const account = await Auth.register(name, password);
      const migrated = MT.Store.migrateLegacy(account.id);
      enterAccount(account, migrated);
    } catch (err) {
      UI.authError = err && err.message ? err.message : "注册失败";
      renderAuth();
    }
  }

  function enterAccount(account, migrated) {
    UI.account = account;
    MT.Store.setAccount(account.id);
    UI.view = "tabs";
    UI.tab = "record";
    UI.session = null;
    UI.sheet = null;
    UI.authError = "";
    render();
    if (migrated) toast("已把本机原有数据迁入该账号");
  }

  function showAuth(mode) {
    UI.authMode = mode || (Auth.accounts().length ? "login" : "register");
    UI.authError = "";
    renderAuth();
  }

  // ------------------------------------------------------------------ boot
  function boot() {
    const account = Auth.current();
    if (account) enterAccount(account, false);
    else showAuth();
  }

  if ("serviceWorker" in navigator) {
    const secure = location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1";
    if (secure) {
      // 页面已有 SW 控制时，若新 SW 接管则自动刷新一次，保证更新立刻生效
      const hadController = !!navigator.serviceWorker.controller;
      let reloading = false;
      navigator.serviceWorker.addEventListener("controllerchange", function () {
        if (!hadController || reloading) return;
        reloading = true;
        location.reload();
      });
      window.addEventListener("load", function () {
        navigator.serviceWorker
          .register("./sw.js")
          .then(function (reg) {
            if (reg && reg.update) reg.update().catch(function () {});
          })
          .catch(function () {});
      });
    }
  }

  boot();
})();
