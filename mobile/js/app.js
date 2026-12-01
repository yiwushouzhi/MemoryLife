(function () {
  "use strict";

  const T = MT.TYPES;
  const app = document.getElementById("app");
  const toastEl = document.getElementById("toast");

  const UI = {
    tab: "home",
    view: "tabs",
    draft: null,
    session: null,
    recode: null,
    detailId: null,
    itemFilter: "all",
    newError: "",
    done: null,
    pegKind: "scene",
    pegSheet: null,
    tplSheet: null,
    matSheet: false,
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
    const meta = T[type];
    return (
      '<span class="badge ' +
      (cls || "") +
      '" style="background:' +
      meta.soft +
      ";color:" +
      meta.color +
      '">' +
      meta.badge +
      "</span>"
    );
  }

  function emptyMark() {
    return (
      '<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' +
      '<path d="M4 7.5A2.5 2.5 0 0 1 6.5 5H19a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H6.5A2.5 2.5 0 0 1 4 17.5v-10Z"/>' +
      '<path d="M8 5v15M11.5 9h5M11.5 13h3"/>' +
      "</svg>"
    );
  }

  function icon(name) {
    const paths = {
      home: '<path d="M20 12a8 8 0 1 1-2.34-5.66"/><path d="M20 4v4h-4"/>',
      plus: '<circle cx="12" cy="12" r="8.5"/><path d="M12 8.5v7M8.5 12h7"/>',
      list: '<path d="M8 7h11M8 12h11M8 17h7"/><circle cx="4.7" cy="7" r="1.1" fill="currentColor" stroke="none"/><circle cx="4.7" cy="12" r="1.1" fill="currentColor" stroke="none"/><circle cx="4.7" cy="17" r="1.1" fill="currentColor" stroke="none"/>',
      user: '<circle cx="12" cy="8.5" r="3.4"/><path d="M5 19.5c1.2-3.2 3.8-4.8 7-4.8s5.8 1.6 7 4.8"/>',
      close: '<path d="M6 6l12 12M18 6L6 18"/>',
      back: '<path d="M14.5 5.5L8 12l6.5 6.5"/>',
      hint: '<path d="M9.5 18h5"/><path d="M10 21h4"/><path d="M12 3a6 6 0 0 0-3.6 10.8c.5.4.8 1 .8 1.6v.6h5.6v-.6c0-.6.3-1.2.8-1.6A6 6 0 0 0 12 3Z"/>',
    };
    return (
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' +
      paths[name] +
      "</svg>"
    );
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
      '<div class="grow"><h1>' +
      esc(title) +
      "</h1>" +
      (sub ? '<div class="sub">' + esc(sub) + "</div>" : "") +
      "</div>" +
      (right || "") +
      "</div>"
    );
  }

  function tabbar() {
    const tabs = [
      { key: "home", label: "复习", icon: "home" },
      { key: "new", label: "新建", icon: "plus" },
      { key: "items", label: "条目", icon: "list" },
      { key: "me", label: "我的", icon: "user" },
    ];
    return (
      '<nav class="tabbar">' +
      tabs
        .map(function (tab) {
          return (
            '<button class="tab ' +
            (UI.tab === tab.key ? "active" : "") +
            '" data-action="tab" data-tab="' +
            tab.key +
            '">' +
            icon(tab.icon) +
            "<span>" +
            tab.label +
            "</span></button>"
          );
        })
        .join("") +
      "</nav>"
    );
  }

  // ------------------------------------------------------------------ home
  function homeView() {
    const due = MT.dueItems();
    const items = MT.Store.items();
    const reviews = MT.Store.data.reviews;
    const todayKey = new Date().toDateString();
    const todayReviews = reviews.filter(function (r) {
      return new Date(r.ts).toDateString() === todayKey;
    });
    const todayPass = todayReviews.filter(function (r) {
      return r.rating === "pass";
    }).length;
    const minutes = Math.max(1, Math.round(due.length * 1.5));
    const trainingCount = items.filter(function (i) {
      return i.status === "training";
    }).length;

    let html = topbar("今日概览", MT.todayLabel(), "");

    html += '<div class="main">';

    if (!items.length) {
      html +=
        '<div class="card empty"><div class="mark">' +
        emptyMark() +
        "</div><h3>还没有记忆条目</h3>" +
        "<p>先判断什么值得记住，再为它搭建能在现实中唤醒的线索。可以先载入示例数据熟悉流程。</p>" +
        '<div class="actions"><button class="btn primary" data-action="new-item">新建条目</button>' +
        '<button class="btn soft" data-action="seed-demo">载入示例数据</button></div></div>';
      html += "</div>";
      return html + tabbar();
    }

    html +=
      '<section class="hero">' +
      '<div class="eyebrow">今日待复习</div>' +
      '<div class="count">' +
      due.length +
      "<small>条</small></div>" +
      '<div class="hint">' +
      (due.length
        ? "预计 " + minutes + " 分钟 · 今日已完成 " + todayReviews.length + " 次提取"
        : "今天没有到期条目，可以新建或回看素材") +
      "</div>" +
      '<div class="hero-actions">' +
      '<button class="btn primary" data-action="start-training"' +
      (due.length ? "" : " disabled") +
      ">开始训练</button>" +
      '<button class="btn glass" data-action="new-item">新建条目</button>' +
      "</div></section>";

    html +=
      '<section class="stats">' +
      '<div class="stat"><div class="num">' +
      trainingCount +
      '</div><div class="lbl">训练中条目</div></div>' +
      '<div class="stat"><div class="num">' +
      todayReviews.length +
      '</div><div class="lbl">今日复习</div></div>' +
      '<div class="stat"><div class="num">' +
      (todayReviews.length ? Math.round((todayPass / todayReviews.length) * 100) + "%" : "—") +
      '</div><div class="lbl">今日顺利率</div></div>' +
      "</section>";

    html += '<div class="section-title">今日待复习</div>';
    if (due.length) {
      html += '<div class="list">';
      due.slice(0, 5).forEach(function (item) {
        html +=
          '<button class="list-row" data-action="open-item" data-id="' +
          item.id +
          '">' +
          badge(item.type) +
          '<div class="grow"><div class="title">' +
          esc(item.title) +
          '</div><div class="meta">' +
          esc(T[item.type].label) +
          " · " +
          esc(MT.formatDue(item.due_at)) +
          "</div></div>" +
          '<span class="pill">待复习</span></button>';
      });
      html += "</div>";
      if (due.length > 5) {
        html += '<div class="tiny mt8">还有 ' + (due.length - 5) + " 条，开始训练后依次出现。</div>";
      }
    } else {
      html +=
        '<div class="card"><div class="row"><span class="status-dot"></span>' +
        '<div class="grow"><div style="font-weight:600">今天的复习已完成</div>' +
        '<div class="tiny">保持短时、高频的节奏，比一次背很多更有效。</div></div></div>' +
        '<button class="btn soft block mt12" data-action="start-training" disabled>暂无到期条目</button></div>';
    }

    if (todayReviews.length) {
      html += '<div class="section-title">最近训练</div><div class="list">';
      todayReviews
        .slice(-4)
        .reverse()
        .forEach(function (r) {
          const item = MT.Store.getItem(r.item_id) || { title: "已删除条目", type: "person" };
          const tone =
            r.rating === "pass"
              ? { bg: "var(--good-soft)", fg: "var(--good)", text: "顺利" }
              : r.rating === "fuzzy"
              ? { bg: "var(--warn-soft)", fg: "var(--warn)", text: "模糊" }
              : { bg: "var(--bad-soft)", fg: "var(--bad)", text: "失败" };
          html +=
            '<div class="list-row">' +
            badge(item.type) +
            '<div class="grow"><div class="title">' +
            esc(item.title) +
            '</div><div class="meta">' +
            new Date(r.ts).toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" }) +
            " · " +
            esc(T[item.type].label) +
            "</div></div>" +
            '<span class="pill" style="background:' +
            tone.bg +
            ";color:" +
            tone.fg +
            '">' +
            tone.text +
            "</span></div>";
        });
      html += "</div>";
    }

    html += '<div class="section-title">工具</div><div class="list">' +
      '<button class="list-row" data-action="open-templates">' +
      '<span class="badge" style="background:#F9F0E4;color:#B07A45">模</span>' +
      '<div class="grow"><div class="title">素材模板</div><div class="meta">常用素材组合一键套用</div></div>' +
      '<span class="pill">' + (MT.Store.data.templates || []).length + " 个</span></button>" +
      '<button class="list-row" data-action="open-view" data-view="pegs">' +
      '<span class="badge" style="background:#F0EDFE;color:#8B7BEF">桩</span>' +
      '<div class="grow"><div class="title">地点桩库</div><div class="meta">场景桩与序列桩，绑定真实空间</div></div>' +
      '<span class="pill">' + MT.Store.data.pegGroups.length + " 组</span></button>" +
      '<button class="list-row" data-action="open-view" data-view="insights">' +
      '<span class="badge" style="background:#E9F7F1;color:#3FAE86">诊</span>' +
      '<div class="grow"><div class="title">能力诊断</div><div class="meta">看曲线与错误归因</div></div>' +
      '<span class="pill">' + MT.Store.data.reviews.length + " 次</span></button>" +
      '<button class="list-row" data-action="open-view" data-view="courses">' +
      '<span class="badge" style="background:#FBEBF0;color:#D46B8C">课</span>' +
      '<div class="grow"><div class="title">学习微课</div><div class="meta">先懂原理再练</div></div>' +
      '<span class="pill">' + MT.Store.data.courses.length + "/" + MT.COURSES.length + "</span></button></div>";

    html += "</div>";
    return html + (UI.detailId ? detailSheet() : "") + tabbar();
  }

  // ------------------------------------------------------------------ wizard
  const STEP_NAMES = ["分类", "素材", "线索", "入队"];

  function stepIndicator(step) {
    let html = '<div class="stepper">';
    STEP_NAMES.forEach(function (name, index) {
      const cls = index < step ? "done" : index === step ? "now" : "";
      html += '<span class="dot ' + cls + '">' + (index < step ? "✓" : index + 1) + "</span>";
      if (index === step) html += '<span class="name now">' + name + "</span>";
      if (index < STEP_NAMES.length - 1) html += '<span class="bar"></span>';
    });
    return html + "</div>";
  }

  function newDraft() {
    return {
      step: 0,
      type: null,
      name: "",
      form: {},
      steps: [{ text: "", purpose: "" }],
      clues: [""],
      photos: [],
      selected: [],
      customFields: [],
      templateId: null,
      group: null,
      peg: null,
      queue: "long",
    };
  }

  function namePlaceholder(type) {
    const map = {
      person: "王海涛",
      event: "与 A 厂确认交付",
      number: "A 厂首批订单量",
      process: "设备进水故障排查",
      space: "城东工厂接待路线",
      object: "三号包装机",
    };
    return map[type] || "给这条记忆起个名字";
  }

  function baseMaterials(type) {
    return (MT.FORM_FIELDS[type] || []).filter(function (field) {
      return field.key !== "title" && field.key !== "name";
    });
  }

  function materialCatalog(draft) {
    return baseMaterials(draft.type).concat(draft.customFields || []);
  }

  function selectedMaterials(draft) {
    const catalog = materialCatalog(draft);
    return catalog.filter(function (field) {
      return draft.selected.indexOf(field.key) >= 0;
    });
  }

  function defaultSelected(type) {
    return baseMaterials(type).map(function (field) {
      return field.key;
    });
  }

  function wizardView() {
    const d = UI.draft;
    const meta = d.type ? T[d.type] : null;
    const titles = ["选择分类", "录入素材", "构建线索", "价值判定"];
    const subs = [
      "分类决定训练方式",
      "素材是答案本身，先别混入线索",
      "让线索能在现实中被唤醒",
      "训练队列要克制",
    ];

    let html =
      topbar(
        "新建记忆条目",
        titles[d.step] + " · " + subs[d.step],
        "",
        '<button class="icon-btn" data-action="new-cancel" aria-label="退出">' + icon("close") + "</button>"
      ) +
      stepIndicator(d.step) +
      '<div class="main">';

    if (UI.newError) {
      html += '<div class="banner">' + esc(UI.newError) + "</div>";
    }

    if (d.step === 0) {
      html += '<div class="type-grid mt12">';
      MT.TYPE_ORDER.forEach(function (key) {
        const info = T[key];
        html +=
          '<button class="type-card ' +
          (d.type === key ? "selected" : "") +
          '" data-action="new-type" data-type="' +
          key +
          '">' +
          badge(key) +
          '<div class="name">' +
          info.label +
          '</div><div class="sub">' +
          info.sub +
          '</div><div class="q">' +
          info.question +
          "</div></button>";
      });
      html += "</div>";
    } else if (d.step === 1) {
      html += '<h2 class="section-title" style="margin-top:10px">录入' + esc(meta.label) + "素材</h2>";
      html += '<div class="card">';
      html += '<div class="card"><div class="field" style="margin:0"><label for="item-name">条目名称<span class="req">*</span></label>' +
        '<input class="input" id="item-name" data-item-name value="' + esc(d.name || "") +
        '" placeholder="例如：' + esc(namePlaceholder(d.type)) + '" />' +
        '<div class="hint">先定名称，也就是回忆的终点；接下来只选这次要记的素材。</div></div></div>';

      const tpls = MT.Store.templates(d.type);
      html += '<div class="card mt12"><div class="row"><div class="grow" style="font-weight:700">从模板开始</div>' +
        '<button class="link-btn" data-action="open-templates">管理模板</button></div>' +
        '<div class="tiny mt8">模板是一组预设素材，套用后只显示模板里的素材项。</div>';
      if (tpls.length) {
        html += '<div class="chips mt12">' + tpls.map(function (tpl) {
          return '<button class="chip' + (d.templateId === tpl.id ? " selected" : "") +
            '" data-action="apply-template" data-id="' + tpl.id + '">' + esc(tpl.name) + "</button>";
        }).join("") + "</div>";
      } else {
        html += '<div class="banner info mt12">还没有模板。选好素材后，点下方「保存为模板」即可复用。</div>';
      }
      html += "</div>";

      const catalog = materialCatalog(d);
      html += '<div class="card mt12"><div style="font-weight:700">选择素材</div>' +
        '<div class="tiny mt8">只勾选这次需要记的内容；未勾选的素材不会出现在答案里。</div>' +
        '<div class="chips mt12">' + catalog.map(function (field) {
          const on = d.selected.indexOf(field.key) >= 0;
          return '<button class="chip' + (on ? " selected" : "") + '" data-action="toggle-material" data-key="' +
            esc(field.key) + '">' + (on ? "✓ " : "+ ") + esc(field.label) + "</button>";
        }).join("") + "</div>" +
        '<div class="row mt12"><button class="btn soft" data-action="add-custom-material">+ 自定义素材</button>' +
        '<button class="btn" data-action="save-template">保存为模板</button></div></div>';

      const fields = selectedMaterials(d);
      if (fields.length) {
        html += '<div class="card mt12">';
        fields.forEach(function (field) {
          const value = d.form[field.key] || "";
          html +=
            '<div class="field"><div class="row" style="justify-content:space-between"><label for="f-' +
            field.key + '">' + esc(field.label) + "</label>" +
            '<button class="icon-btn" data-action="remove-material" data-key="' + esc(field.key) +
            '" aria-label="移除素材">' + icon("close") + "</button></div>" +
            (field.multiline
              ? '<textarea class="textarea" id="f-' + field.key + '" data-field="' + esc(field.key) +
                '" placeholder="' + esc(field.placeholder) + '">' + esc(value) + "</textarea>"
              : '<input class="input" id="f-' + field.key + '" data-field="' + esc(field.key) +
                '" value="' + esc(value) + '" placeholder="' + esc(field.placeholder) + '" />') +
            (field.hint ? '<div class="hint">' + esc(field.hint) + "</div>" : "") +
            "</div>";
        });
        html += "</div>";
      } else {
        html += '<div class="card mt12"><div class="tiny">还没有选择素材。至少勾选一项，才能记录这条记忆的答案内容。</div></div>';
      }

      if (d.type === "process") {
        html += '<div class="divider"></div><div style="font-weight:700">步骤列表<span class="req" style="color:var(--bad)">*</span></div>';
        html += '<div class="hint">按实际操作顺序录入。目的与易错点会帮助理解顺序，而不是死背。</div>';
        d.steps.forEach(function (step, index) {
          html +=
            '<div class="step-row"><div class="idx">' +
            MT.pad(index + 1) +
            '</div><div class="grow">' +
            '<input class="input" data-step-text="' +
            index +
            '" value="' +
            esc(step.text || "") +
            '" placeholder="这一步做什么" />' +
            '<input class="input" data-step-purpose="' +
            index +
            '" value="' +
            esc(step.purpose || "") +
            '" placeholder="目的 / 易错点（可选）" /></div>' +
            '<button class="icon-btn" data-action="remove-step" data-index="' +
            index +
            '" aria-label="删除步骤">' +
            icon("close") +
            "</button></div>";
        });
        html += '<button class="btn soft block mt12" data-action="add-step">+ 添加步骤</button>';
      }

      if (d.type === "person" || d.type === "space" || d.type === "object") {
        const photoLabel = d.type === "person" ? "人脸照片（可选）" : d.type === "object" ? "实物照片（可选）" : "实景照片（可选）";
        html += '<div class="divider"></div><div style="font-weight:700">' + photoLabel + "</div>";
        html += '<div class="hint">照片只保存在本机，训练时会作为现实线索先出现。</div>';
        if (d.photos.length) {
          html += '<div class="photo-grid">';
          d.photos.forEach(function (src, index) {
            html += '<div class="photo-thumb"><img src="' + src + '" alt="" />' +
              '<button data-action="remove-photo" data-index="' + index + '" aria-label="删除照片">×</button></div>';
          });
          html += "</div>";
        }
        html += '<button class="btn soft block mt12" data-action="pick-photo">+ 添加照片</button>';
        html += '<input type="file" id="photo-input" accept="image/*" hidden />';
      }

      html += "</div>";
      html += '<div class="tiny mt12">素材是答案本身；提取线索在第 3 步单独构建，不要混在一起。</div>';
    } else if (d.step === 2) {
      html += '<div class="card">';
      html += '<div style="font-weight:700">提取线索</div>';
      html += '<div class="tiny mt8">问自己：在现实里，我会先看到、听到或想到什么，才可能想起它？线索是入口，不是答案。</div>';
      d.clues.forEach(function (clue, index) {
        html +=
          '<div class="clue-row"><input class="input" data-clue="' +
          index +
          '" value="' +
          esc(clue || "") +
          '" placeholder="现实中会先出现、并指向这条信息的东西" />' +
          (d.clues.length > 1
            ? '<button class="icon-btn" data-action="remove-clue" data-index="' +
              index +
              '" aria-label="删除线索">' +
              icon("close") +
              "</button>"
            : "") +
          "</div>";
      });
      html += '<button class="btn soft block mt12" data-action="add-clue">+ 添加一条提取线索</button>';
      html += '<div class="tiny mt12">可以从这些角度想：</div><div class="chips">';
      meta.clues.forEach(function (text) {
        html += '<button class="chip" data-action="add-suggest-clue" data-text="' + esc(text) + '">' + esc(text) + "</button>";
      });
      html += "</div></div>";

      html +=
        '<div class="card mt12"><div style="font-weight:700">好线索的三个标准</div>' +
        '<div class="mt8" style="font-size:13px;color:var(--muted);line-height:1.8">' +
        "· 独有：不会和别的条目混淆<br/>· 多路：至少两条不同角度<br/>· 真实：在现实场景中确实会出现</div></div>";

      const pegKind = d.type === "process" ? "sequence" : "scene";
      const groups = MT.Store.groups(pegKind);
      html += '<div class="card mt12"><div style="font-weight:700">绑定地点桩</div>' +
        '<div class="tiny mt8">' +
        (pegKind === "sequence" ? "流程建议绑定序列桩，顺序固定更适合推演。" : "人物、事件、物体与路线建议绑定真实场景桩。") +
        "</div>";
      if (!groups.length) {
        html += '<div class="banner info mt12">还没有' + (pegKind === "sequence" ? "序列桩" : "场景桩") +
          '。可以先保存条目，之后再从「地点桩库」创建并绑定。</div>';
      } else {
        html += '<div class="field"><label>桩组</label><select class="input" data-peg-group>' +
          '<option value="">不绑定地点桩</option>' +
          groups.map(function (group) {
            return '<option value="' + group.id + '"' + (Number(d.group) === group.id ? " selected" : "") + ">" + esc(group.name) + "</option>";
          }).join("") + "</select></div>";
        const pegs = d.group ? MT.Store.pegsFor(d.group) : [];
        html += '<div class="field"><label>桩点</label><select class="input" data-peg-point>' +
          '<option value="">不指定桩点</option>' +
          pegs.map(function (peg) {
            return '<option value="' + peg.id + '"' + (Number(d.peg) === peg.id ? " selected" : "") + ">" + esc(peg.label) + "</option>";
          }).join("") + "</select></div>";
      }
      html += "</div>";
    } else if (d.step === 3) {
      MT.QUEUE_OPTIONS.forEach(function (option) {
        html +=
          '<button class="choice ' +
          (d.queue === option.key ? "selected" : "") +
          '" data-action="pick-queue" data-queue="' +
          option.key +
          '"><div class="head"><span class="title">' +
          option.title +
          '</span><span class="tag">' +
          option.tag +
          '</span></div><div class="desc">' +
          option.desc +
          "</div></button>";
      });

      const title = d.name;
      html +=
        '<div class="card mt16"><div style="font-weight:700">保存前确认</div>' +
        '<div class="kv"><span>标题</span><span class="v">' +
        esc(title || "未填写") +
        "</span></div>" +
        '<div class="kv"><span>分类</span><span class="v">' +
        esc(meta.label) +
        "</span></div>" +
        '<div class="kv"><span>素材</span><span class="v">' +
        selectedMaterials(d).length +
        " 项</span></div>" +
        '<div class="kv"><span>提取线索</span><span class="v">' +
        d.clues.filter(function (c) {
          return c.trim();
        }).length +
        " 条</span></div>" +
        '<div class="kv"><span>队列</span><span class="v">' +
        (MT.QUEUE_OPTIONS.find(function (q) {
          return q.key === d.queue;
        }) || {}).title +
        "</span></div></div>";
      html += '<div class="tiny mt12">保存后会立即进入对应队列，训练时先回忆、提交后才显示答案。</div>';
    }

    html += "</div>";

    html += '<div class="wizard-footer">';
    if (d.step > 0) {
      html += '<button class="btn" data-action="new-back">上一步</button>';
    }
    html +=
      d.step === 3
        ? '<button class="btn primary" data-action="save-item">保存并加入队列</button>'
        : '<button class="btn primary" data-action="new-next">下一步</button>';
    html += "</div>";

    return html + (UI.tplSheet ? tplSheetView() : "") + (UI.matSheet ? matSheetView() : "");
  }

  function validateStep(step) {
    const d = UI.draft;
    if (step === 0) {
      return d.type ? "" : "请先选择记忆分类";
    }
    if (step === 1) {
      if (!(d.name || "").trim()) return "请填写条目名称";
      if (d.type === "process") {
        const valid = d.steps.some(function (s) {
          return (s.text || "").trim();
        });
        if (!valid) return "请至少录入一个步骤";
      }
    }
    return "";
  }

  function goStep(step) {
    UI.draft.step = step;
    UI.newError = "";
    render();
  }

  function saveItem() {
    const d = UI.draft;
    const title = (d.name || "").trim();
    const clues = d.clues.map(function (c) {
      return c.trim();
    }).filter(Boolean);

    if (!title) {
      UI.draft.step = 1;
      UI.newError = "条目名称不能为空，请回到「录入素材」补全后再保存";
      render();
      return;
    }
    if (!selectedMaterials(d).length) {
      UI.draft.step = 1;
      UI.newError = "请至少选择一项素材，否则这条记忆没有可回忆的答案内容。";
      render();
      return;
    }
    if (d.queue !== "none" && !clues.length) {
      UI.draft.step = 2;
      UI.newError = "还差提取线索：训练条目至少需要 1 条线索。请补一条，或改选「仅存档备查」。";
      render();
      return;
    }

    const details = {};
    selectedMaterials(d).forEach(function (field) {
      const value = d.form[field.key];
      if (value != null && String(value).trim()) {
        details[field.key] = value;
      }
    });
    if (d.type === "person") details.name = title;
    if (d.type === "process") {
      details.steps = d.steps.filter(function (s) {
        return (s.text || "").trim();
      });
    }
    if ((d.type === "person" || d.type === "space" || d.type === "object") && d.photos.length) {
      details.photos = d.photos.slice();
    }

    try {
      const item = MT.Store.createItem({
        type: d.type,
        title: title,
        details: details,
        clues: clues,
        question: T[d.type].question,
        queue: d.queue,
        peg_group_id: d.group || null,
        peg_id: d.peg || null,
      });
      UI.done = { item: item, queue: d.queue };
      UI.view = "done";
      UI.draft = null;
      UI.newError = "";
      render();
      if (MT.Store.saveFailed) {
        toast("本地存储空间不足，条目已保存但照片可能缺失，建议先导出备份");
      }
    } catch (err) {
      UI.newError = "保存失败：" + (err && err.message ? err.message : "未知错误");
      render();
    }
  }

  function doneView() {
    const item = UI.done.item;
    const queueText = {
      long: "已加入长期知识库队列",
      short: "已加入短期情景队列，完成 3 轮复习后自动归档",
      none: "已存入素材备查库，不进入训练队列",
    }[UI.done.queue];
    return (
      topbar("保存成功", "条目已写入本机", "") +
      '<div class="main"><div class="card empty">' +
      '<div class="mark" style="background:var(--good-soft);color:var(--good)">' +
      '<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.2 4.2L19 6.8"/></svg>' +
      "</div><h3>" +
      esc(item.title) +
      "</h3><p>" +
      esc(queueText) +
      "</p>" +
      '<div class="row" style="justify-content:center">' +
      badge(item.type) +
      '<span class="pill">' +
      esc(T[item.type].label) +
      "</span><span class=\"pill\">" +
      item.clues.length +
      " 条线索</span></div>" +
      '<div class="actions mt20"><button class="btn" data-action="done-again">再录一条</button>' +
      '<button class="btn primary" data-action="done-home">返回首页</button></div></div></div>'
    );
  }

  // ------------------------------------------------------------------ items
  function itemsView() {
    let items = MT.Store.items().sort(function (a, b) {
      return Date.parse(b.updated_at || 0) - Date.parse(a.updated_at || 0);
    });
    const filter = UI.itemFilter;
    if (filter === "training") items = items.filter(function (i) { return i.status === "training"; });
    if (filter === "reference") items = items.filter(function (i) { return i.status === "reference"; });
    if (filter === "archived") items = items.filter(function (i) { return i.status === "archived"; });

    let html = topbar("素材库", MT.Store.items().length + " 条记忆条目", "");
    html += '<div class="main">';
    html += '<div class="seg">';
    [
      { key: "all", label: "全部" },
      { key: "training", label: "训练中" },
      { key: "reference", label: "备查" },
      { key: "archived", label: "已归档" },
    ].forEach(function (f) {
      html +=
        '<button class="' + (filter === f.key ? "active" : "") + '" data-action="filter" data-filter="' + f.key + '">' + f.label + "</button>";
    });
    html += "</div>";

    if (!items.length) {
      html +=
        '<div class="card empty mt12"><div class="mark">' +
        emptyMark() +
        "</div><h3>这里还是空的</h3><p>新建一条记忆，或者载入示例数据先体验训练流程。</p>" +
        '<div class="actions"><button class="btn primary" data-action="new-item">新建条目</button>' +
        '<button class="btn soft" data-action="seed-demo">载入示例</button></div></div>';
    } else {
      html += '<div class="list mt12">';
      items.forEach(function (item) {
        const statusPill =
          item.status === "training"
            ? '<span class="pill" style="background:var(--good-soft);color:var(--good)">' + esc(MT.formatDue(item.due_at)) + "</span>"
            : item.status === "reference"
            ? '<span class="pill">备查</span>'
            : '<span class="pill" style="background:var(--warn-soft);color:var(--warn)">已归档</span>';
        html +=
          '<button class="list-row" data-action="open-item" data-id="' +
          item.id +
          '">' +
          badge(item.type) +
          '<div class="grow"><div class="title">' +
          esc(item.title) +
          '</div><div class="meta">' +
          esc(T[item.type].label) +
          " · " +
          (item.queue === "short" ? "短期队列" : item.queue === "long" ? "长期队列" : "未入队") +
          "</div></div>" +
          statusPill +
          "</button>";
      });
      html += "</div>";
    }
    html += "</div>";

    if (UI.detailId) {
      html += detailSheet();
    }
    return html + tabbar();
  }

  function detailSheet() {
    const item = MT.Store.getItem(UI.detailId);
    if (!item) return "";
    const blocks = MT.answerBlocks(item);
    const statusText = { training: "训练中", reference: "仅备查", archived: "已归档" }[item.status] || "";
    let body = '<div class="sheet"><div class="sheet-head">' + badge(item.type, "lg") +
      '<div class="grow"><div style="font-weight:700;font-size:18px">' + esc(item.title) + "</div>" +
      '<div class="tiny">' + esc(T[item.type].label) + "</div></div>" +
      '<button class="icon-btn" data-action="close-sheet" aria-label="关闭">' + icon("close") + "</button></div>" +
      '<div class="row" style="flex-wrap:wrap;gap:6px"><span class="pill">' + statusText + "</span>" +
      '<span class="pill">' + (item.queue === "short" ? "短期队列" : item.queue === "long" ? "长期队列" : "未入队") + "</span>" +
      (item.status === "training" ? '<span class="pill">' + esc(MT.formatDue(item.due_at)) + "</span>" : "") +
      "</div>";

    if (item.details && item.details.photos && item.details.photos[0]) {
      body += '<div class="sheet-photo"><img src="' + item.details.photos[0] + '" alt="现实线索" /></div>';
    }

    body += '<div class="divider"></div>';
    if (blocks.length) {
      body += '<div style="font-size:12px;color:var(--faint);font-weight:600;margin-bottom:8px">参考答案</div>' +
        '<div class="answer-card">' +
        blocks.map(function (b) {
          return '<div class="row"><span class="k">' + esc(b.label) + '</span><span class="v">' + esc(b.value) + "</span></div>";
        }).join("") +
        "</div>";
    }

    if (item.clues.length) {
      body += '<div class="divider"></div><div style="font-size:12px;color:var(--faint);font-weight:600;margin-bottom:6px">提取线索</div>';
      item.clues.forEach(function (c) {
        body += '<div style="font-size:14px;padding:3px 0">· ' + esc(c) + "</div>";
      });
    }

    const group = item.peg_group_id ? MT.Store.getGroup(item.peg_group_id) : null;
    if (group) {
      const peg = item.peg_id ? MT.Store.getPeg(item.peg_id) : null;
      body += '<div class="divider"></div><div class="kv"><span>地点桩</span><span class="v">' +
        esc(group.name) + (peg ? " · " + esc(peg.label) : "（未指定桩点）") + "</span></div>";
    }

    body += '<div class="divider"></div><div class="row">' +
      '<button class="btn danger" data-action="delete-item" data-id="' + item.id + '">删除条目</button>' +
      '<button class="btn primary grow" data-action="close-sheet">关闭</button></div></div>';
    return '<div class="sheet-mask">' + body + "</div>";
  }

  // ------------------------------------------------------------------ pegs
  function pegsView() {
    const kind = UI.pegKind;
    const groups = MT.Store.groups(kind);
    let html = topbar(
      "地点桩库",
      kind === "scene" ? "场景桩 · 绑定真实空间" : "序列桩 · 固定顺序",
      '<button class="icon-btn" data-action="open-peg-sheet" data-type="group" aria-label="新建桩组">+</button>',
      '<button class="icon-btn" data-action="back-home" aria-label="返回">' + icon("back") + "</button>"
    );
    html += '<div class="main">';
    html += '<div class="seg">' +
      '<button class="' + (kind === "scene" ? "active" : "") + '" data-action="peg-kind" data-kind="scene">场景桩</button>' +
      '<button class="' + (kind === "sequence" ? "active" : "") + '" data-action="peg-kind" data-kind="sequence">序列桩</button>' +
      "</div>";

    if (!groups.length) {
      html += '<div class="card empty mt12"><div class="mark" style="background:#F0EDFE;color:#8B7BEF">桩</div>' +
        "<h3>还没有" + (kind === "scene" ? "场景桩" : "序列桩") + "</h3>" +
        "<p>" + (kind === "scene"
          ? "用你反复经过的真实空间建立桩组，例如客户厂区、办公室动线。"
          : "用一串固定位置放流程步骤，例如设备排查的四个动作。") +
        "</p><div class=\"actions\"><button class=\"btn primary\" data-action=\"open-peg-sheet\" data-type=\"group\">新建桩组</button></div></div>";
    } else {
      groups.forEach(function (group) {
        const pegs = MT.Store.pegsFor(group.id);
        const binds = MT.Store.groupBindCount(group.id);
        html += '<div class="card mt12"><div class="row">' +
          '<div class="grow"><div style="font-weight:700;font-size:16px">' + esc(group.name) + "</div>" +
          '<div class="tiny">' + (group.description ? esc(group.description) + " · " : "") + binds + " 条绑定</div></div>" +
          '<button class="icon-btn" data-action="delete-group" data-id="' + group.id + '" aria-label="删除桩组">' + icon("close") + "</button></div>";
        if (pegs.length) {
          html += '<div class="divider"></div>';
          pegs.forEach(function (peg, index) {
            html += '<div class="row" style="padding:6px 0">' +
              '<span class="pill">' + (index + 1) + "</span>" +
              '<div class="grow"><div style="font-size:14px;font-weight:600">' + esc(peg.label) + "</div>" +
              (peg.description ? '<div class="tiny">' + esc(peg.description) + "</div>" : "") + "</div>" +
              '<button class="icon-btn" data-action="delete-peg" data-id="' + peg.id + '" aria-label="删除桩点">' + icon("close") + "</button></div>";
          });
        }
        html += '<button class="btn soft block mt12" data-action="open-peg-sheet" data-type="peg" data-group="' + group.id + '">+ 添加桩点</button></div>';
      });
    }

    html += '<div class="tiny mt16">场景桩用于人物、事件与空间路线；序列桩用于流程步骤。一个桩组建议不超过 12 条绑定。</div>';
    html += "</div>";

    if (UI.pegSheet) html += pegSheetView();
    return html;
  }

  function pegSheetView() {
    const sheet = UI.pegSheet;
    if (sheet.type === "group") {
      return '<div class="sheet-mask"><div class="sheet">' +
        '<div class="sheet-head"><div class="grow"><div style="font-weight:700;font-size:18px">新建桩组</div>' +
        '<div class="tiny">' + (UI.pegKind === "scene" ? "场景桩 · 真实空间" : "序列桩 · 固定顺序") + "</div></div>" +
        '<button class="icon-btn" data-action="close-peg-sheet" aria-label="关闭">' + icon("close") + "</button></div>" +
        '<div class="field"><label>桩组名称</label><input class="input" id="pg-name" placeholder="例如：城东工厂 · 客户接待动线" /></div>' +
        '<div class="field"><label>说明（可选）</label><input class="input" id="pg-desc" placeholder="这组桩对应哪段真实空间或顺序" /></div>' +
        '<button class="btn primary block mt16" data-action="save-peg-group">创建桩组</button></div></div>';
    }
    const group = MT.Store.getGroup(sheet.groupId);
    return '<div class="sheet-mask"><div class="sheet">' +
      '<div class="sheet-head"><div class="grow"><div style="font-weight:700;font-size:18px">添加桩点</div>' +
      '<div class="tiny">' + esc(group ? group.name : "桩组") + "</div></div>" +
      '<button class="icon-btn" data-action="close-peg-sheet" aria-label="关闭">' + icon("close") + "</button></div>" +
      '<div class="field"><label>桩点名称</label><input class="input" id="pp-label" placeholder="例如：三层质检室" /></div>' +
      '<div class="field"><label>说明（可选）</label><input class="input" id="pp-desc" placeholder="例如：右转第二间，门口有蓝色地垫" /></div>' +
      '<button class="btn primary block mt16" data-action="save-peg-point" data-group="' + sheet.groupId + '">添加桩点</button></div></div>';
  }

  function copyField(field) {
    return {
      key: field.key,
      label: field.label,
      placeholder: field.placeholder || "",
      hint: field.hint || "",
      multiline: !!field.multiline,
      custom: !!field.custom,
    };
  }

  function tplSheetView() {
    const sheet = UI.tplSheet;
    if (!sheet) return "";
    const editing = sheet.mode === "edit";
    const catalog = baseMaterials(sheet.type).concat(
      sheet.fields.filter(function (field) {
        return field.custom;
      })
    );

    let html =
      '<div class="sheet-mask"><div class="sheet"><div class="sheet-head"><div class="grow">' +
      '<div style="font-weight:700;font-size:18px">' + (editing ? "编辑模板" : "保存为模板") + "</div>" +
      '<div class="tiny">' + esc(T[sheet.type].label) + " · " + sheet.fields.length + " 项素材</div></div>" +
      '<button class="icon-btn" data-action="close-tpl-sheet" aria-label="关闭">' + icon("close") + "</button></div>" +
      '<div class="field"><label>模板名称</label><input class="input" id="tpl-name" value="' + esc(sheet.name || "") +
      '" placeholder="例如：客户速记 / 设备档案" /></div>';

    if (editing) {
      html += '<div class="tiny">勾选要保留的素材，可随时修改。</div><div class="chips mt12">' +
        catalog.map(function (field) {
          const on = sheet.fields.some(function (f) {
            return f.key === field.key;
          });
          return '<button class="chip' + (on ? " selected" : "") + '" data-action="tpl-toggle-field" data-key="' +
            esc(field.key) + '">' + (on ? "✓ " : "+ ") + esc(field.label) + "</button>";
        }).join("") + "</div>" +
        '<div class="row mt12"><input class="input" id="tpl-cf" placeholder="自定义素材名称，如：保养记录" />' +
        '<button class="btn soft" style="flex:none;white-space:nowrap" data-action="tpl-add-custom">添加</button></div>';
    } else {
      html += '<div class="tiny">将保存以下素材组合：</div><div class="chips mt12">' +
        sheet.fields.map(function (field) {
          return '<span class="chip selected">' + esc(field.label) + "</span>";
        }).join("") + "</div>";
    }

    html += '<button class="btn primary block mt16" data-action="save-tpl-sheet">保存模板</button></div></div>';
    return html;
  }

  function matSheetView() {
    return '<div class="sheet-mask"><div class="sheet">' +
      '<div class="sheet-head"><div class="grow"><div style="font-weight:700;font-size:18px">自定义素材</div>' +
      '<div class="tiny">给这次要记的内容加一个字段名</div></div>' +
      '<button class="icon-btn" data-action="close-mat-sheet" aria-label="关闭">' + icon("close") + "</button></div>" +
      '<div class="field"><label>素材名称</label><input class="input" id="cf-label" placeholder="例如：保养记录 / 投诉记录" /></div>' +
      '<div class="field"><label>填写提示（可选）</label><input class="input" id="cf-hint" placeholder="例如：上次保养时间与更换的耗材" /></div>' +
      '<button class="btn primary block mt16" data-action="save-custom-material">添加素材</button></div></div>';
  }

  function templatesView() {
    const list = MT.Store.templates();
    let html = topbar(
      "素材模板",
      list.length ? "共 " + list.length + " 个模板，可随时修改" : "把常用素材组合存成模板",
      '<button class="icon-btn" data-action="templates-new" aria-label="新建模板">+</button>',
      '<button class="icon-btn" data-action="templates-back" aria-label="返回">' + icon("back") + "</button>"
    );
    html += '<div class="main">';

    if (!list.length) {
      html += '<div class="card empty"><div class="mark" style="background:#F9F0E4;color:#B07A45">模</div>' +
        "<h3>还没有模板</h3><p>新建条目时选好素材，点「保存为模板」，之后就能一键套用。</p>" +
        '<div class="actions"><button class="btn primary" data-action="templates-back">去新建条目</button></div></div>';
    } else {
      list.forEach(function (tpl) {
        html += '<div class="card mt12"><div class="row">' + badge(tpl.type) +
          '<div class="grow"><div style="font-weight:700">' + esc(tpl.name) + "</div>" +
          '<div class="tiny">' + esc(T[tpl.type] ? T[tpl.type].label : tpl.type) + " · " + tpl.fields.length + " 项素材</div></div>" +
          '<button class="icon-btn" data-action="delete-template" data-id="' + tpl.id + '" aria-label="删除模板">' + icon("close") + "</button></div>" +
          '<div class="chips mt12">' + tpl.fields.map(function (field) {
            return '<span class="chip">' + esc(field.label) + "</span>";
          }).join("") + "</div>" +
          '<div class="row mt12"><button class="btn soft grow" data-action="edit-template" data-id="' + tpl.id + '">修改模板</button>' +
          '<button class="btn grow" data-action="new-from-template" data-id="' + tpl.id + '">用模板新建</button></div></div>';
      });
    }

    html += '<div class="tiny mt16">修改模板不会影响已经保存的记忆条目；它只决定以后新建时默认带哪些素材。</div>';
    html += "</div>";
    if (UI.tplSheet) html += tplSheetView();
    return html;
  }

  // ------------------------------------------------------------------ insights
  function dimensionSeries() {
    const dims = MT.DIMENSIONS;
    const typeById = {};
    MT.Store.items().forEach(function (item) {
      typeById[item.id] = item.type;
    });
    const acc = {};
    dims.forEach(function (dim) {
      acc[dim.key] = [];
      for (let i = 0; i < 6; i++) acc[dim.key].push({ pass: 0, total: 0 });
    });
    const now = Date.now();
    MT.Store.data.reviews.forEach(function (review) {
      const type = typeById[review.item_id];
      if (!type || !acc[type]) return;
      const weeksAgo = Math.floor((now - Date.parse(review.ts)) / (7 * 86400000));
      if (weeksAgo < 0 || weeksAgo > 5) return;
      const bucket = 5 - weeksAgo;
      acc[type][bucket].total += 1;
      if (review.rating === "pass") acc[type][bucket].pass += 1;
    });
    const series = {};
    dims.forEach(function (dim) {
      series[dim.key] = acc[dim.key].map(function (cell) {
        return cell.total ? Math.round((cell.pass / cell.total) * 100) : null;
      });
    });
    return series;
  }

  function insightsView() {
    const dims = MT.DIMENSIONS;
    const series = dimensionSeries();
    const reviews = MT.Store.data.reviews;
    const total = reviews.length;
    const passes = reviews.filter(function (r) { return r.rating === "pass"; }).length;

    let html = topbar(
      "能力诊断",
      total ? "共 " + total + " 次提取 · 顺利率 " + Math.round((passes / total) * 100) + "%" : "还没有训练记录",
      "",
      '<button class="icon-btn" data-action="back-home" aria-label="返回">' + icon("back") + "</button>"
    );
    html += '<div class="main">';

    if (!total) {
      html += '<div class="card empty"><div class="mark">' + emptyMark() + "</div><h3>暂无诊断数据</h3>" +
        "<p>完成几轮训练后，这里会显示四个维度的提取曲线与错误归因。</p>" +
        '<div class="actions"><button class="btn primary" data-action="back-home">去复习</button></div></div></div>';
      return html;
    }

    // 曲线
    const W = 320, H = 170, L = 26, R = 6, TOP = 10, B = 22;
    const plotW = W - L - R, plotH = H - TOP - B;
    const x = function (i) { return L + (plotW * i) / 5; };
    const y = function (v) { return TOP + ((100 - v) / 100) * plotH; };
    let svg = '<svg viewBox="0 0 ' + W + " " + H + '" style="width:100%;height:auto;display:block">';
    [0, 50, 100].forEach(function (v) {
      svg += '<line x1="' + L + '" y1="' + y(v) + '" x2="' + (W - R) + '" y2="' + y(v) + '" stroke="#E8E9EE" stroke-width="1" />' +
        '<text x="' + (L - 6) + '" y="' + (y(v) + 3) + '" text-anchor="end" font-size="8" fill="#9A9DAB">' + v + "</text>";
    });
    for (let i = 0; i < 6; i++) {
      svg += '<text x="' + x(i) + '" y="' + (H - 6) + '" text-anchor="middle" font-size="8" fill="#9A9DAB">' +
        (i === 5 ? "本周" : "W-" + (5 - i)) + "</text>";
    }
    dims.forEach(function (dim) {
      let d = "";
      let hasPoint = false;
      series[dim.key].forEach(function (value, index) {
        if (value == null) return;
        d += (d ? " L" : "M") + x(index) + " " + y(value);
        hasPoint = true;
      });
      if (hasPoint) {
        svg += '<path d="' + d + '" fill="none" stroke="' + dim.color + '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />';
        series[dim.key].forEach(function (value, index) {
          if (value == null) return;
          svg += '<circle cx="' + x(index) + '" cy="' + y(value) + '" r="2.6" fill="#fff" stroke="' + dim.color + '" stroke-width="1.6" />';
        });
      }
    });
    svg += "</svg>";

    html += '<div class="card"><div style="font-weight:700">近 6 周提取顺利率</div>' +
      '<div class="tiny" style="margin-top:2px">只统计有训练的周；空白表示该周没有记录。</div>' +
      '<div class="mt12">' + svg + "</div>" +
      '<div class="legend">' +
      dims.map(function (dim) {
        return '<span><i style="background:' + dim.color + '"></i>' + dim.label + "</span>";
      }).join("") +
      "</div></div>";

    // 错误归因
    const tagCounts = {};
    MT.ERROR_TAGS.forEach(function (tag) { tagCounts[tag.key] = 0; });
    reviews.forEach(function (r) {
      if (r.rating !== "pass" && r.error_tag && tagCounts[r.error_tag] != null) tagCounts[r.error_tag] += 1;
    });
    const tagTotal = Object.keys(tagCounts).reduce(function (sum, key) { return sum + tagCounts[key]; }, 0);
    html += '<div class="card mt12"><div style="font-weight:700">错误归因</div>';
    if (!tagTotal) {
      html += '<div class="tiny mt8">目前没有模糊或失败的记录，继续保持。</div>';
    } else {
      MT.ERROR_TAGS.forEach(function (tag) {
        const count = tagCounts[tag.key];
        const pct = Math.round((count / tagTotal) * 100);
        html += '<div class="bar-row"><span class="label">' + tag.label + '</span>' +
          '<span class="track"><i style="width:' + pct + '%"></i></span>' +
          '<span class="num">' + count + "</span></div>";
      });
    }
    html += "</div>";

    // 薄弱维度建议
    const dimStats = dims.map(function (dim) {
      const values = series[dim.key].filter(function (v) { return v != null; });
      const avg = values.length ? values.reduce(function (a, b) { return a + b; }, 0) / values.length : null;
      return { dim: dim, avg: avg };
    }).filter(function (d) { return d.avg != null; });
    if (dimStats.length) {
      dimStats.sort(function (a, b) { return a.avg - b.avg; });
      const weakest = dimStats[0];
      const tips = {
        person: "人物线索要更独特：少写“客户”“同事”，多写外貌独有特征和上次见面的场景。",
        event: "情景事件要放回场景：先回忆地点与在场的人，再回忆承诺和后续动作。",
        number: "数字事实要建立多路线索：拆解、对比已知数字，或给数字一个谐音故事。",
        process: "流程记忆要给每一步补上目的，并用序列桩固定顺序，训练时只给起始条件。",
      };
      html += '<div class="card mt12"><div style="font-weight:700">当前最薄弱：' + weakest.dim.label + ' · ' + weakest.avg + "%</div>" +
        '<div class="tiny mt8">' + esc(tips[weakest.dim.key]) + "</div>" +
        '<button class="btn soft block mt12" data-action="back-home">去复习补强</button></div>';
    }

    // 最近记录
    const recent = reviews.slice(-5).reverse();
    if (recent.length) {
      html += '<div class="section-title">最近训练</div><div class="list">';
      recent.forEach(function (r) {
        const item = MT.Store.getItem(r.item_id);
        if (!item) return;
        const tone = r.rating === "pass"
          ? { bg: "var(--good-soft)", fg: "var(--good)", text: "顺利" }
          : r.rating === "fuzzy"
          ? { bg: "var(--warn-soft)", fg: "var(--warn)", text: "模糊" }
          : { bg: "var(--bad-soft)", fg: "var(--bad)", text: "失败" };
        html += '<div class="list-row">' + badge(item.type) +
          '<div class="grow"><div class="title">' + esc(item.title) + "</div>" +
          '<div class="meta">' + new Date(r.ts).toLocaleDateString("zh-CN") + " · " + esc(T[item.type].label) + "</div></div>" +
          '<span class="pill" style="background:' + tone.bg + ";color:" + tone.fg + '">' + tone.text + "</span></div>";
      });
      html += "</div>";
    }

    html += "</div>";
    return html;
  }

  // ------------------------------------------------------------------ courses
  function coursesView() {
    if (UI.courseId) {
      const course = MT.COURSES.find(function (c) { return c.id === UI.courseId; });
      if (!course) {
        UI.courseId = null;
        return coursesView();
      }
      const done = MT.Store.data.courses.indexOf(course.id) !== -1;
      let html = topbar(
        "微课 " + course.no,
        course.title,
        "",
        '<button class="icon-btn" data-action="course-back" aria-label="返回">' + icon("back") + "</button>"
      );
      html += '<div class="main">';
      html += '<div class="row"><span class="pill">' + course.tag + "</span><span class=\"pill\">" + course.duration + "</span>" +
        (done ? '<span class="pill" style="background:var(--good-soft);color:var(--good)">已读</span>' : "") + "</div>";
      html += '<div class="card mt12"><div style="font-size:16px;font-weight:700;line-height:1.5">' + esc(course.title) + "</div>" +
        '<div class="tiny mt8">' + esc(course.summary) + "</div></div>";
      course.sections.forEach(function (section) {
        html += '<div class="card mt12"><div style="font-weight:700">' + esc(section.heading) + "</div>";
        section.paragraphs.forEach(function (p) {
          html += '<div class="course-p mt8">' + esc(p) + "</div>";
        });
        if (section.bullets.length) {
          html += '<div class="course-list mt8">' + section.bullets.map(function (b) {
            return "<div>· " + esc(b) + "</div>";
          }).join("") + "</div>";
        }
        html += "</div>";
      });
      html += '<div class="wizard-footer">' +
        (done ? "" : '<button class="btn" data-action="course-done">标记已读</button>') +
        '<button class="btn primary" data-action="course-practice">' + esc(course.practice || "去练习") + "</button></div>";
      html += "</div>";
      return html;
    }

    const doneCount = MT.Store.data.courses.length;
    let html = topbar(
      "学习微课",
      "已完成 " + doneCount + " / " + MT.COURSES.length + " 节",
      "",
      '<button class="icon-btn" data-action="back-home" aria-label="返回">' + icon("back") + "</button>"
    );
    html += '<div class="main">';
    html += '<div class="card"><div style="font-weight:700">先懂原理，再练方法</div>' +
      '<div class="tiny mt8">每节 4~7 分钟。理解线索、场景桩与测试效应，训练才不会变成机械刷题。</div></div>';
    MT.COURSES.forEach(function (course) {
      const done = MT.Store.data.courses.indexOf(course.id) !== -1;
      html += '<button class="card course-row mt12" data-action="open-course" data-id="' + course.id + '">' +
        '<span class="course-no">' + course.no + "</span>" +
        '<div class="grow" style="text-align:left"><div style="font-weight:700;font-size:15px">' + esc(course.title) + "</div>" +
        '<div class="tiny">' + course.tag + " · " + course.duration + "</div>" +
        '<div class="tiny" style="margin-top:3px;color:var(--muted)">' + esc(course.summary) + "</div></div>" +
        (done ? '<span class="pill" style="background:var(--good-soft);color:var(--good)">已读</span>' : '<span class="pill">未读</span>') +
        "</button>";
    });
    html += "</div>";
    return html;
  }

  // ------------------------------------------------------------------ me
  function meView() {
    const data = MT.Store.data;
    let html = topbar("我的", "本地存储 · 数据只在这台手机上", "");
    html += '<div class="main">';
    html +=
      '<div class="card"><div class="row">' +
      '<span class="badge lg" style="background:var(--accent-soft);color:var(--accent)">' +
      esc(UI.account && UI.account.username ? UI.account.username.slice(0, 1) : "我") +
      '</span>' +
      '<div class="grow"><div style="font-weight:700;font-size:17px">' +
      esc(UI.account ? UI.account.username : "我") +
      '</div>' +
      '<div class="tiny">本机账号 · 数据仅保存在本机</div></div></div>' +
      '<div class="divider"></div>' +
      '<div class="kv"><span>记忆条目</span><span class="v">' + data.items.length + " 条</span></div>" +
      '<div class="kv"><span>训练记录</span><span class="v">' + data.reviews.length + " 次</span></div>" +
      '<div class="kv"><span>重编码记录</span><span class="v">' + data.recodes.length + " 次</span></div>" +
      '<div class="kv"><span>账号创建时间</span><span class="v">' +
      (UI.account && UI.account.created_at ? new Date(UI.account.created_at).toLocaleDateString("zh-CN") : "—") +
      "</span></div>" +
      "</div>";

    html += '<div class="section-title">工具</div><div class="list">' +
      '<button class="list-row" data-action="open-templates"><div class="grow"><div class="title">素材模板</div>' +
      '<div class="meta">保存常用素材组合，新建时一键套用</div></div><span class="pill">' + (data.templates || []).length + " 个</span></button>" +
      '<button class="list-row" data-action="open-view" data-view="pegs"><div class="grow"><div class="title">地点桩库</div>' +
      '<div class="meta">场景桩与序列桩管理</div></div><span class="pill">' + data.pegGroups.length + " 组</span></button>" +
      '<button class="list-row" data-action="open-view" data-view="insights"><div class="grow"><div class="title">能力诊断</div>' +
      '<div class="meta">六周曲线与错误归因</div></div><span class="pill">查看</span></button>' +
      '<button class="list-row" data-action="open-view" data-view="courses"><div class="grow"><div class="title">学习微课</div>' +
      '<div class="meta">六节记忆方法课</div></div><span class="pill">' + data.courses.length + "/" + MT.COURSES.length + "</span></button>" +
      "</div>";

    html += '<div class="section-title">数据</div><div class="list">' +
      '<button class="list-row" data-action="export-data"><div class="grow"><div class="title">导出备份</div>' +
      '<div class="meta">JSON 格式，含照片与训练记录，可换机或导入桌面端</div></div><span class="pill">导出</span></button>' +
      '<button class="list-row" data-action="import-data"><div class="grow"><div class="title">导入备份</div>' +
      '<div class="meta">从 JSON 恢复（手机或桌面端备份均可），会覆盖当前数据</div></div><span class="pill">导入</span></button>' +
      '<button class="list-row" data-action="export-csv"><div class="grow"><div class="title">导出 CSV 表格</div>' +
      '<div class="meta">所有条目导出为表格，可用 Excel / WPS 查看、筛选、打印</div></div><span class="pill">CSV</span></button>' +
      '<button class="list-row" data-action="seed-demo"><div class="grow"><div class="title">载入示例数据</div>' +
      '<div class="meta">覆盖当前数据，用于体验完整流程</div></div><span class="pill">示例</span></button>' +
      '<button class="list-row" data-action="clear-data"><div class="grow"><div class="title" style="color:var(--bad)">清空所有数据</div>' +
      '<div class="meta">删除本账号全部条目与训练记录</div></div></button>' +
      '<button class="list-row" data-action="logout"><div class="grow"><div class="title">退出登录</div>' +
      '<div class="meta">数据保留在本机，下次登录该账号仍可查看</div></div><span class="pill">退出</span></button>' +
      "</div>";

    html += '<div class="section-title">关于</div><div class="card">' +
      '<div class="kv"><span>版本</span><span class="v">忆迹 MemTrace 移动版 V1.5</span></div>' +
      '<div class="kv"><span>训练原则</span><span class="v">先回忆，后看答案</span></div>' +
      "</div>" +
      '<div class="tiny mt12">本应用所有数据保存在手机浏览器的本地存储中。清除浏览器数据会导致记录丢失，建议定期导出备份。</div>';
    html += "</div>";
    return html + tabbar();
  }

  // ------------------------------------------------------------------ training
  function startTraining(ids) {
    if (!ids || !ids.length) {
      toast("当前没有到期条目");
      return;
    }
    UI.session = { ids: ids.slice(), i: 0, results: [] };
    prepareQuestion();
    UI.view = "training";
    render();
  }

  function prepareQuestion() {
    const s = UI.session;
    if (!s) return;
    const item = MT.Store.getItem(s.ids[s.i]);
    if (!item) {
      s.i += 1;
      if (s.i < s.ids.length) prepareQuestion();
      else UI.view = "summary";
      return;
    }
    const clues = item.clues.length ? item.clues : T[item.type].clues;
    const index = Math.floor(Math.random() * clues.length);
    s.current = {
      itemId: item.id,
      clue: clues[index],
      secondary: clues.length > 1 ? clues[(index + 1) % clues.length] : "",
      showHint: false,
      answered: false,
      answer: "",
      errorTag: "clue_missing",
    };
  }

  function trainingView() {
    const s = UI.session;
    if (!s || !s.current) return homeView();
    const cur = s.current;
    const item = MT.Store.getItem(cur.itemId);
    if (!item) return homeView();
    const meta = T[item.type];
    const total = s.ids.length;

    let html =
      topbar(
        "训练中",
        meta.label + " · 第 " + (s.i + 1) + " / " + total + " 题",
        "",
        '<button class="icon-btn" data-action="exit-training" aria-label="退出训练">' + icon("close") + "</button>"
      ) +
      '<div class="progress"><i style="width:' + Math.round((s.i / total) * 100) + '%"></i></div>' +
      '<div class="main">';

    if (!cur.answered) {
      html +=
        '<div class="card">' +
        '<div class="row">' +
        badge(item.type, "lg") +
        '<div class="grow"><div class="tiny">' + esc(meta.label) + "</div>" +
        '<div style="font-size:12px;color:var(--faint)">先回忆，后看答案</div></div></div>' +
        '<div class="mt16" style="font-size:19px;font-weight:800;letter-spacing:-.01em;line-height:1.45">' +
        esc(meta.question) +
        "</div>" +
        '<div class="clue-strip"><div class="k">提取线索</div><div class="v">' + esc(cur.clue) + "</div></div>" +
        (cur.showHint && cur.secondary
          ? '<div class="clue-strip" style="background:#f7f8fa;border-color:var(--line)"><div class="k" style="color:var(--muted)">补充线索</div><div class="v" style="color:var(--ink-2)">' + esc(cur.secondary) + "</div></div>"
          : "") +
        ((item.details && item.details.photos && item.details.photos[0])
          ? '<div class="photo-cue"><img src="' + item.details.photos[0] + '" alt="现实线索" /><div class="cap">现实线索</div></div>'
          : "") +
        '<textarea class="textarea mt16" id="answer-input" style="min-height:110px" placeholder="先写下你此刻能回忆出的内容，再提交核对">' +
        esc(cur.answer) +
        "</textarea>" +
        "</div>";

      html +=
        '<div class="stack mt12">' +
        '<div class="row">' +
        '<button class="btn ghost sm" data-action="show-hint">' + (cur.showHint ? "已显示提示" : "提示") + "</button>" +
        '<span class="grow"></span>' +
        '<button class="btn ghost sm" data-action="give-up">放弃回忆，核对答案</button>' +
        "</div>" +
        '<button class="btn primary block" data-action="submit-answer">提交作答</button>' +
        "</div>";
    } else {
      const blocks = MT.answerBlocks(item);
      html +=
        '<div class="card">' +
        '<div class="row">' + badge(item.type, "lg") +
        '<div class="grow"><div class="tiny">' + esc(meta.label) + "</div>" +
        '<div style="font-weight:700">' + esc(item.title) + "</div></div></div>" +
        '<div class="divider"></div>' +
        '<div style="font-size:12px;color:var(--faint);font-weight:600;margin-bottom:6px">你的作答</div>' +
        '<div class="your-answer">' + esc(cur.answer || "（未填写，直接核对）") + "</div>" +
        '<div style="font-size:12px;color:var(--faint);font-weight:600;margin:14px 0 6px">参考答案</div>' +
        '<div class="answer-card">' +
        blocks.map(function (b) {
          return '<div class="row"><span class="k">' + esc(b.label) + '</span><span class="v">' + esc(b.value) + "</span></div>";
        }).join("") +
        "</div></div>";

      html += '<div class="card"><div style="font-weight:700">对照参考答案，如实选择本次提取情况</div>';
      html += '<div class="tiny mt8">若提取不顺利，主要原因是：</div><div class="chips">';
      MT.ERROR_TAGS.forEach(function (tag) {
        html += '<button class="chip ' + (cur.errorTag === tag.key ? "active" : "") + '" data-action="pick-error-tag" data-tag="' + tag.key + '">' + tag.label + "</button>";
      });
      html += "</div>";
      html += '<div class="rating-grid mt12">' +
        '<button class="rating pass" data-action="rate" data-rating="pass"><span>顺利提取</span><small>记得清楚</small></button>' +
        '<button class="rating fuzzy" data-action="rate" data-rating="fuzzy"><span>模糊提取</span><small>需要重编码</small></button>' +
        '<button class="rating fail" data-action="rate" data-rating="fail"><span>提取失败</span><small>需要重编码</small></button>' +
        "</div></div>";
    }

    html += "</div>";
    return html;
  }

  function submitAnswer(giveUp) {
    const cur = UI.session.current;
    const input = document.getElementById("answer-input");
    const value = input ? input.value.trim() : cur.answer;
    if (!giveUp && !value) {
      toast("先写下你此刻能回忆出的内容");
      return;
    }
    cur.answer = giveUp ? "（放弃回忆，直接核对）" : value;
    cur.answered = true;
    render();
  }

  function rate(rating) {
    const s = UI.session;
    const cur = s.current;
    const item = MT.Store.getItem(cur.itemId);
    if (!item) {
      nextQuestion();
      return;
    }
    const result = MT.schedule(item, rating);
    MT.Store.updateItem(item.id, result);
    const review = MT.Store.addReview({
      item_id: item.id,
      mode: "daily",
      rating: rating,
      answer_text: cur.answer,
      clue_used: cur.clue,
      error_tag: rating === "pass" ? null : cur.errorTag,
    });
    s.results.push({ rating: rating, itemId: item.id });

    if (rating === "pass") {
      nextQuestion();
      return;
    }
    UI.recode = {
      itemId: item.id,
      reviewId: review.id,
      rating: rating,
      errorTag: cur.errorTag,
      answer: cur.answer,
      q1: "",
      q2: "",
      q3: "",
      clues: item.clues.slice(),
    };
    UI.view = "recode";
    render();
  }

  function nextQuestion() {
    const s = UI.session;
    s.i += 1;
    if (s.i >= s.ids.length) {
      UI.view = "summary";
      render();
      return;
    }
    prepareQuestion();
    UI.view = "training";
    render();
  }

  // ------------------------------------------------------------------ recode
  function recodeView() {
    const r = UI.recode;
    const item = MT.Store.getItem(r.itemId);
    if (!item) return homeView();
    const blocks = MT.answerBlocks(item);
    const ratingLabel = MT.RATING_LABELS[r.rating];

    let html = topbar(
      "复盘 · 重编码",
      "能力提升发生在这里：改写让你提取失败的线索",
      "",
      '<button class="icon-btn" data-action="exit-training" aria-label="退出">' + icon("close") + "</button>"
    );
    html += '<div class="main">';
    html += '<div class="row">' + badge(item.type, "lg") +
      '<div class="grow"><div style="font-weight:700;font-size:17px">' + esc(item.title) + "</div>" +
      '<div class="tiny">本次提取评级</div></div>' +
      '<span class="pill" style="background:' + (r.rating === "fail" ? "var(--bad-soft)" : "var(--warn-soft)") + ";color:" + (r.rating === "fail" ? "var(--bad)" : "var(--warn)") + '">' + ratingLabel + "</span></div>";

    html += '<div class="card mt12"><div style="font-size:12px;color:var(--faint);font-weight:600">你的作答</div>' +
      '<div class="your-answer mt8">' + esc(r.answer || "（未填写）") + "</div></div>";

    html += '<div class="card"><div style="font-size:12px;color:var(--faint);font-weight:600">参考答案</div>' +
      '<div class="answer-card mt8">' +
      blocks.map(function (b) {
        return '<div class="row"><span class="k">' + esc(b.label) + '</span><span class="v">' + esc(b.value) + "</span></div>";
      }).join("") +
      "</div></div>";

    html += '<div class="card"><div style="font-weight:700">引导复盘</div>';
    [
      { key: "q1", label: "Q1　刚才你尝试依靠什么线索回忆？", ph: "例如：我先想到上周在工厂会议室见过他" },
      { key: "q2", label: "Q2　这个线索为什么没有唤起记忆？", ph: "例如：场景太笼统，会议室里人太多" },
      { key: "q3", label: "Q3　你打算怎么优化？", ph: "例如：换成“右眉浅疤 + 先清嗓子”，并改绑到质检室" },
    ].forEach(function (q) {
      html += '<div class="field"><label>' + q.label + '</label>' +
        '<textarea class="textarea" data-recode="' + q.key + '" placeholder="' + esc(q.ph) + '">' + esc(r[q.key]) + "</textarea></div>";
    });
    html += "</div>";

    html += '<div class="card"><div class="row"><div class="grow"><div style="font-weight:700">修改提取线索</div>' +
      '<div class="tiny">线索是入口，不是答案。改完后复习间隔会重置为 1 天。</div></div></div>';
    r.clues.forEach(function (clue, index) {
      html += '<div class="clue-row"><input class="input" data-recode-clue="' + index + '" value="' + esc(clue) + '" placeholder="新的提取线索" />' +
        (r.clues.length > 1
          ? '<button class="icon-btn" data-action="remove-recode-clue" data-index="' + index + '" aria-label="删除线索">' + icon("close") + "</button>"
          : "") +
        "</div>";
    });
    html += '<button class="btn soft block mt12" data-action="add-recode-clue">+ 添加一条线索</button></div>';

    html += "</div>";
    html += '<div class="wizard-footer">' +
      '<button class="btn" data-action="recode-defer">暂不修改</button>' +
      '<button class="btn primary" data-action="recode-save">保存重编码</button></div>';
    return html;
  }

  function saveRecode(action) {
    const r = UI.recode;
    const item = MT.Store.getItem(r.itemId);
    if (!item) {
      UI.recode = null;
      nextQuestion();
      return;
    }

    if (action === "recode") {
      const clues = r.clues.map(function (c) { return c.trim(); }).filter(Boolean);
      if (!clues.length) {
        toast("至少保留一条提取线索");
        return;
      }
      MT.Store.updateItem(item.id, {
        clues: clues,
        due_at: new Date(Date.now() + 86400000).toISOString(),
        interval_days: 1,
        reps: 0,
        short_rounds: 0,
        ease: Math.max(1.3, Number(item.ease || 2.5)),
        status: "training",
      });
    } else {
      MT.Store.updateItem(item.id, {
        due_at: new Date(Date.now() + 4 * 3600000).toISOString(),
      });
    }

    MT.Store.addRecode({
      item_id: item.id,
      review_id: r.reviewId,
      q1: r.q1,
      q2: r.q2,
      q3: r.q3,
      action: action,
    });

    UI.recode = null;
    nextQuestion();
  }

  // ------------------------------------------------------------------ summary
  function summaryView() {
    const s = UI.session || { results: [] };
    const results = s.results;
    const pass = results.filter(function (r) { return r.rating === "pass"; }).length;
    const fuzzy = results.filter(function (r) { return r.rating === "fuzzy"; }).length;
    const fail = results.filter(function (r) { return r.rating === "fail"; }).length;
    const due = MT.dueItems();

    return (
      topbar("本轮完成", "记忆不是一次性录入，而是反复提取", "") +
      '<div class="main"><div class="card empty">' +
      '<div class="mark" style="background:var(--good-soft);color:var(--good)">' +
      '<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.2 4.2L19 6.8"/></svg></div>' +
      "<h3>完成 " + results.length + " 题</h3>" +
      '<p>顺利 ' + pass + " · 模糊 " + fuzzy + " · 失败 " + fail + "</p>" +
      '<div class="stats" style="margin-top:0">' +
      '<div class="stat"><div class="num">' + pass + '</div><div class="lbl">顺利提取</div></div>' +
      '<div class="stat"><div class="num">' + fuzzy + '</div><div class="lbl">模糊</div></div>' +
      '<div class="stat"><div class="num">' + fail + '</div><div class="lbl">失败</div></div>' +
      "</div>" +
      '<div class="actions mt20">' +
      (due.length
        ? '<button class="btn" data-action="summary-again">继续复习 ' + due.length + " 条</button>"
        : "") +
      '<button class="btn primary" data-action="summary-home">返回首页</button>' +
      "</div></div></div>"
    );
  }

  // ------------------------------------------------------------------ render
  // 任何会修改 DOM input/textarea 值但不触发 input 事件的场景（IME composition、
  // 浏览器 autofill、脚本直接 .value=）都会让闭包内状态与真实 DOM 不一致。
  // render 之前先把 DOM 当前值灌回状态，避免 innerHTML 重建时出现"回退"。
  function syncDomToDraft() {
    if (UI.draft) {
      document.querySelectorAll("input[data-field], textarea[data-field]").forEach(function (el) {
        UI.draft.form[el.dataset.field] = el.value;
      });
      const nameEl = document.getElementById("item-name");
      if (nameEl && nameEl.dataset.itemName != null) {
        UI.draft.name = nameEl.value;
      }
      document.querySelectorAll("[data-clue]").forEach(function (el) {
        UI.draft.clues[Number(el.dataset.clue)] = el.value;
      });
      document.querySelectorAll("[data-step-text]").forEach(function (el) {
        UI.draft.steps[Number(el.dataset.stepText)].text = el.value;
      });
      document.querySelectorAll("[data-step-purpose]").forEach(function (el) {
        UI.draft.steps[Number(el.dataset.stepPurpose)].purpose = el.value;
      });
    }
    if (UI.recode) {
      document.querySelectorAll("[data-recode]").forEach(function (el) {
        UI.recode[el.dataset.recode] = el.value;
      });
      document.querySelectorAll("[data-recode-clue]").forEach(function (el) {
        UI.recode.clues[Number(el.dataset.recodeClue)] = el.value;
      });
    }
    if (UI.session && UI.session.current) {
      const ans = document.getElementById("answer-input");
      if (ans) UI.session.current.answer = ans.value;
    }
    if (UI.tplSheet) {
      const tn = document.getElementById("tpl-name");
      if (tn) UI.tplSheet.name = tn.value;
    }
  }

  function render() {
    syncDomToDraft();
    let html = "";
    let withTabs = true;

    if (UI.view === "tabs") {
      if (UI.tab === "home") html = homeView();
      else if (UI.tab === "new") {
        if (!UI.draft) UI.draft = newDraft();
        html = wizardView();
        withTabs = false;
      } else if (UI.tab === "items") html = itemsView();
      else html = meView();
    } else if (UI.view === "done") {
      html = doneView();
      withTabs = false;
    } else if (UI.view === "training") {
      html = trainingView();
      withTabs = false;
    } else if (UI.view === "recode") {
      html = recodeView();
      withTabs = false;
    } else if (UI.view === "summary") {
      html = summaryView();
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
    } else if (UI.view === "templates") {
      html = templatesView();
      withTabs = false;
    }

    app.innerHTML = html;
    app.classList.toggle("no-tabs", !withTabs);
    window.scrollTo(0, 0);
  }

  function goHome() {
    UI.view = "tabs";
    UI.tab = "home";
    UI.session = null;
    UI.recode = null;
    UI.draft = null;
    UI.done = null;
    UI.detailId = null;
    UI.newError = "";
    UI.pegSheet = null;
    UI.courseId = null;
    render();
  }

  // ------------------------------------------------------------------ events
  app.addEventListener("input", function (event) {
    const el = event.target;
    if (!el || !el.dataset) return;

    if (el.dataset.field != null && UI.draft) {
      UI.draft.form[el.dataset.field] = el.value;
    } else if (el.dataset.itemName != null && UI.draft) {
      UI.draft.name = el.value;
    } else if (el.id === "tpl-name" && UI.tplSheet) {
      UI.tplSheet.name = el.value;
    } else if (el.dataset.clue != null && UI.draft) {
      UI.draft.clues[Number(el.dataset.clue)] = el.value;
    } else if (el.dataset.stepText != null && UI.draft) {
      UI.draft.steps[Number(el.dataset.stepText)].text = el.value;
    } else if (el.dataset.stepPurpose != null && UI.draft) {
      UI.draft.steps[Number(el.dataset.stepPurpose)].purpose = el.value;
    } else if (el.dataset.recode != null && UI.recode) {
      UI.recode[el.dataset.recode] = el.value;
    } else if (el.dataset.recodeClue != null && UI.recode) {
      UI.recode.clues[Number(el.dataset.recodeClue)] = el.value;
    } else if (el.id === "answer-input" && UI.session && UI.session.current) {
      UI.session.current.answer = el.value;
    }
  });

  function compressImage(file, maxSize, quality) {
    return new Promise(function (resolve) {
      const reader = new FileReader();
      reader.onerror = function () {
        resolve(null);
      };
      reader.onload = function () {
        const img = new Image();
        img.onerror = function () {
          resolve(null);
        };
        img.onload = function () {
          const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
          const canvas = document.createElement("canvas");
          canvas.width = Math.max(1, Math.round(img.width * scale));
          canvas.height = Math.max(1, Math.round(img.height * scale));
          canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL("image/jpeg", quality));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  app.addEventListener("change", function (event) {
    const el = event.target;
    if (!el) return;

    if (el.id === "photo-input" && UI.draft) {
      const files = Array.prototype.slice.call(el.files || []).slice(0, 3 - UI.draft.photos.length);
      if (!files.length) return;
      Promise.all(
        files.map(function (file) {
          return compressImage(file, 720, 0.62);
        })
      ).then(function (list) {
        list.forEach(function (src) {
          if (src) UI.draft.photos.push(src);
        });
        render();
      });
      return;
    }

    if (el.matches("[data-peg-group]") && UI.draft) {
      UI.draft.group = el.value ? Number(el.value) : null;
      UI.draft.peg = null;
      render();
      return;
    }

    if (el.matches("[data-peg-point]") && UI.draft) {
      UI.draft.peg = el.value ? Number(el.value) : null;
    }
  });

  app.addEventListener("click", function (event) {
    const target = event.target.closest("[data-action]");
    if (!target) return;
    const action = target.dataset.action;

    switch (action) {
      case "tab": {
        const tab = target.dataset.tab;
        if (tab === "new") {
          if (!UI.draft) UI.draft = newDraft();
          UI.tab = "new";
          UI.newError = "";
          UI.view = "tabs";
          render();
        } else {
          UI.tab = tab;
          UI.view = "tabs";
          UI.draft = null;
          UI.newError = "";
          UI.detailId = null;
          render();
        }
        break;
      }
      case "new-item": {
        UI.draft = newDraft();
        UI.tab = "new";
        UI.view = "tabs";
        UI.newError = "";
        render();
        break;
      }
      case "start-training": {
        startTraining(MT.dueItems().map(function (i) { return i.id; }));
        break;
      }
      case "new-cancel": {
        UI.draft = null;
        UI.newError = "";
        goHome();
        break;
      }
      case "new-type": {
        const type = target.dataset.type;
        if (UI.draft.type !== type) {
          UI.draft.form = {};
          UI.draft.steps = [{ text: "", purpose: "" }];
          UI.draft.clues = [""];
          UI.draft.photos = [];
          UI.draft.customFields = [];
          UI.draft.selected = defaultSelected(type);
          UI.draft.templateId = null;
          UI.draft.group = null;
          UI.draft.peg = null;
        }
        UI.draft.type = type;
        UI.newError = "";
        render();
        break;
      }
      case "pick-photo": {
        const input = document.getElementById("photo-input");
        if (input) input.click();
        break;
      }
      case "remove-photo": {
        UI.draft.photos.splice(Number(target.dataset.index), 1);
        render();
        break;
      }
      case "toggle-material": {
        const key = target.dataset.key;
        const index = UI.draft.selected.indexOf(key);
        if (index >= 0) UI.draft.selected.splice(index, 1);
        else UI.draft.selected.push(key);
        UI.draft.templateId = null;
        render();
        break;
      }
      case "remove-material": {
        const key = target.dataset.key;
        UI.draft.selected = UI.draft.selected.filter(function (k) {
          return k !== key;
        });
        UI.draft.templateId = null;
        render();
        break;
      }
      case "add-custom-material": {
        UI.matSheet = true;
        render();
        break;
      }
      case "close-mat-sheet": {
        UI.matSheet = false;
        render();
        break;
      }
      case "save-custom-material": {
        const labelEl = document.getElementById("cf-label");
        const hintEl = document.getElementById("cf-hint");
        const label = labelEl ? labelEl.value.trim() : "";
        if (!label) {
          toast("请填写素材名称");
          return;
        }
        const field = {
          key: "custom_" + Date.now(),
          label: label,
          placeholder: "",
          hint: hintEl ? hintEl.value.trim() : "",
          multiline: false,
          custom: true,
        };
        UI.draft.customFields.push(field);
        UI.draft.selected.push(field.key);
        UI.draft.templateId = null;
        UI.matSheet = false;
        render();
        toast("已添加自定义素材");
        break;
      }
      case "save-template": {
        if (!selectedMaterials(UI.draft).length) {
          toast("先选择至少一项素材");
          return;
        }
        UI.tplSheet = {
          mode: "save",
          type: UI.draft.type,
          name: "",
          fields: selectedMaterials(UI.draft).map(copyField),
        };
        render();
        break;
      }
      case "close-tpl-sheet": {
        UI.tplSheet = null;
        render();
        break;
      }
      case "tpl-toggle-field": {
        const sheet = UI.tplSheet;
        if (!sheet) break;
        const key = target.dataset.key;
        const existing = sheet.fields.findIndex(function (field) {
          return field.key === key;
        });
        if (existing >= 0) {
          sheet.fields.splice(existing, 1);
        } else {
          const catalog = baseMaterials(sheet.type).concat(
            sheet.fields.filter(function (field) {
              return field.custom;
            })
          );
          const field = catalog.find(function (item) {
            return item.key === key;
          });
          if (field) sheet.fields.push(copyField(field));
        }
        render();
        break;
      }
      case "tpl-add-custom": {
        const input = document.getElementById("tpl-cf");
        const label = input ? input.value.trim() : "";
        if (!label || !UI.tplSheet) {
          toast("请填写素材名称");
          return;
        }
        UI.tplSheet.fields.push({
          key: "custom_" + Date.now(),
          label: label,
          placeholder: "",
          hint: "",
          multiline: false,
          custom: true,
        });
        render();
        break;
      }
      case "save-tpl-sheet": {
        const sheet = UI.tplSheet;
        if (!sheet) break;
        const nameEl = document.getElementById("tpl-name");
        const name = (sheet.name || (nameEl ? nameEl.value : "") || "").trim();
        if (!name) {
          toast("请填写模板名称");
          return;
        }
        if (!sheet.fields.length) {
          toast("模板至少需要一项素材");
          return;
        }
        if (sheet.mode === "edit" && sheet.templateId) {
          MT.Store.updateTemplate(sheet.templateId, { name: name, fields: sheet.fields });
        } else {
          MT.Store.createTemplate({ type: sheet.type, name: name, fields: sheet.fields });
        }
        UI.tplSheet = null;
        render();
        toast("模板已保存");
        break;
      }
      case "apply-template": {
        const tpl = MT.Store.getTemplate(target.dataset.id);
        if (!tpl) break;
        UI.draft.type = tpl.type;
        UI.draft.selected = tpl.fields.map(function (field) {
          return field.key;
        });
        UI.draft.customFields = tpl.fields
          .filter(function (field) {
            return field.custom;
          })
          .map(copyField);
        UI.draft.templateId = tpl.id;
        if (UI.draft.type !== "person" && UI.draft.type !== "space" && UI.draft.type !== "object") {
          UI.draft.photos = [];
        }
        render();
        toast("已套用模板：" + tpl.name);
        break;
      }
      case "open-templates": {
        UI.tplSheet = null;
        UI.view = "templates";
        render();
        break;
      }
      case "templates-back": {
        if (UI.draft && UI.draft.type) {
          UI.view = "tabs";
          UI.tab = "new";
          render();
        } else {
          goHome();
        }
        break;
      }
      case "templates-new": {
        UI.tplSheet = null;
        UI.draft = newDraft();
        UI.view = "tabs";
        UI.tab = "new";
        render();
        break;
      }
      case "edit-template": {
        const tpl = MT.Store.getTemplate(target.dataset.id);
        if (!tpl) break;
        UI.tplSheet = {
          mode: "edit",
          templateId: tpl.id,
          type: tpl.type,
          name: tpl.name,
          fields: tpl.fields.map(copyField),
        };
        render();
        break;
      }
      case "new-from-template": {
        const tpl = MT.Store.getTemplate(target.dataset.id);
        if (!tpl) break;
        UI.draft = newDraft();
        UI.draft.type = tpl.type;
        UI.draft.selected = tpl.fields.map(function (field) {
          return field.key;
        });
        UI.draft.customFields = tpl.fields
          .filter(function (field) {
            return field.custom;
          })
          .map(copyField);
        UI.draft.templateId = tpl.id;
        UI.draft.step = 1;
        UI.view = "tabs";
        UI.tab = "new";
        render();
        break;
      }
      case "delete-template": {
        if (window.confirm("删除这个模板？已保存的记忆条目不受影响。")) {
          MT.Store.deleteTemplate(Number(target.dataset.id));
          render();
          toast("模板已删除");
        }
        break;
      }
      case "open-view": {
        UI.view = target.dataset.view;
        UI.detailId = null;
        UI.pegSheet = null;
        render();
        break;
      }
      case "back-home": {
        goHome();
        break;
      }
      case "auth-tab": {
        UI.authMode = target.dataset.mode;
        UI.authError = "";
        renderAuth();
        break;
      }
      case "logout": {
        if (window.confirm("退出当前账号？数据会保留在本机，重新登录后可见。")) {
          Auth.logout();
          UI.account = null;
          MT.Store.accountId = null;
          MT.Store.data = null;
          UI.session = null;
          UI.recode = null;
          UI.draft = null;
          UI.detailId = null;
          showAuth("login");
        }
        break;
      }
      case "peg-kind": {
        UI.pegKind = target.dataset.kind;
        UI.pegSheet = null;
        render();
        break;
      }
      case "open-peg-sheet": {
        UI.pegSheet = {
          type: target.dataset.type,
          groupId: target.dataset.group ? Number(target.dataset.group) : null,
        };
        render();
        break;
      }
      case "close-peg-sheet": {
        UI.pegSheet = null;
        render();
        break;
      }
      case "save-peg-group": {
        const nameEl = document.getElementById("pg-name");
        const descEl = document.getElementById("pg-desc");
        const groupName = nameEl ? nameEl.value.trim() : "";
        if (!groupName) {
          toast("请填写桩组名称");
          return;
        }
        MT.Store.createGroup(UI.pegKind, groupName, descEl ? descEl.value.trim() : "");
        UI.pegSheet = null;
        render();
        toast("桩组已创建");
        break;
      }
      case "save-peg-point": {
        const labelEl = document.getElementById("pp-label");
        const descEl = document.getElementById("pp-desc");
        const label = labelEl ? labelEl.value.trim() : "";
        if (!label) {
          toast("请填写桩点名称");
          return;
        }
        MT.Store.createPeg(Number(target.dataset.group), label, descEl ? descEl.value.trim() : "");
        UI.pegSheet = null;
        render();
        toast("桩点已添加");
        break;
      }
      case "delete-group": {
        if (window.confirm("删除这个桩组？组内桩点会一并删除，已绑定的条目会自动解绑。")) {
          MT.Store.deleteGroup(Number(target.dataset.id));
          render();
          toast("桩组已删除");
        }
        break;
      }
      case "delete-peg": {
        MT.Store.deletePeg(Number(target.dataset.id));
        render();
        toast("桩点已删除");
        break;
      }
      case "open-course": {
        UI.courseId = target.dataset.id;
        render();
        break;
      }
      case "course-back": {
        UI.courseId = null;
        render();
        break;
      }
      case "course-done": {
        MT.Store.markCourse(UI.courseId);
        render();
        toast("已标记为已读");
        break;
      }
      case "course-practice": {
        MT.Store.markCourse(UI.courseId);
        UI.courseId = null;
        goHome();
        toast("已记录，开始练习吧");
        break;
      }
      case "new-next": {
        const d = UI.draft;
        const message = validateStep(d.step);
        if (message) {
          UI.newError = message;
          render();
          return;
        }
        if (d.step === 2) {
          d.clues = d.clues.map(function (c) { return c; });
        }
        UI.newError = "";
        d.step = Math.min(3, d.step + 1);
        render();
        break;
      }
      case "new-back": {
        UI.newError = "";
        UI.draft.step = Math.max(0, UI.draft.step - 1);
        render();
        break;
      }
      case "add-clue": {
        UI.draft.clues.push("");
        render();
        break;
      }
      case "remove-clue": {
        UI.draft.clues.splice(Number(target.dataset.index), 1);
        if (!UI.draft.clues.length) UI.draft.clues.push("");
        render();
        break;
      }
      case "add-suggest-clue": {
        const text = target.dataset.text;
        const emptyIndex = UI.draft.clues.findIndex(function (c) { return !c.trim(); });
        if (emptyIndex >= 0) UI.draft.clues[emptyIndex] = text;
        else UI.draft.clues.push(text);
        render();
        break;
      }
      case "add-step": {
        UI.draft.steps.push({ text: "", purpose: "" });
        render();
        break;
      }
      case "remove-step": {
        UI.draft.steps.splice(Number(target.dataset.index), 1);
        if (!UI.draft.steps.length) UI.draft.steps.push({ text: "", purpose: "" });
        render();
        break;
      }
      case "pick-queue": {
        UI.draft.queue = target.dataset.queue;
        render();
        break;
      }
      case "save-item": {
        saveItem();
        break;
      }
      case "done-again": {
        UI.draft = newDraft();
        UI.tab = "new";
        UI.view = "tabs";
        UI.done = null;
        render();
        break;
      }
      case "done-home": {
        UI.done = null;
        goHome();
        break;
      }
      case "filter": {
        UI.itemFilter = target.dataset.filter;
        render();
        break;
      }
      case "open-item": {
        UI.detailId = Number(target.dataset.id);
        render();
        break;
      }
      case "close-sheet": {
        UI.detailId = null;
        render();
        break;
      }
      case "delete-item": {
        const id = Number(target.dataset.id);
        if (window.confirm("删除这条记忆条目？相关的训练记录会保留，但条目本身不可恢复。")) {
          MT.Store.deleteItem(id);
          UI.detailId = null;
          toast("已删除");
          render();
        }
        break;
      }
      case "seed-demo": {
        if (window.confirm("载入示例数据会覆盖当前所有条目，确定继续？")) {
          MT.seedDemo();
          UI.draft = null;
          UI.detailId = null;
          goHome();
          toast("已载入示例数据");
        }
        break;
      }
      case "clear-data": {
        if (window.confirm("清空本机所有记忆条目与训练记录？此操作不可恢复。")) {
          MT.Store.reset();
          UI.draft = null;
          UI.detailId = null;
          goHome();
          toast("已清空");
        }
        break;
      }
      case "export-data": {
        try {
          const blob = new Blob([MT.Store.exportJson()], { type: "application/json" });
          const url = URL.createObjectURL(blob);
          const a = document.createElement("a");
          const stamp = new Date().toISOString().slice(0, 10);
          a.href = url;
          a.download = "memtrace-backup-" + stamp + ".json";
          document.body.appendChild(a);
          a.click();
          a.remove();
          setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
          toast("备份已导出");
        } catch (err) {
          toast("导出失败");
        }
        break;
      }
      case "import-data": {
        const input = document.createElement("input");
        input.type = "file";
        input.accept = "application/json,.json";
        input.onchange = function () {
          const file = input.files && input.files[0];
          if (!file) return;
          const reader = new FileReader();
          reader.onload = function () {
            try {
              const summary = MT.Store.importJson(String(reader.result));
              UI.draft = null;
              UI.detailId = null;
              goHome();
              toast(
                "导入成功：" +
                  summary.items + " 条 / " +
                  summary.pegGroups + " 组桩 / " +
                  summary.reviews + " 条记录"
              );
            } catch (err) {
              toast("导入失败：文件格式不正确");
            }
          };
          reader.readAsText(file);
        };
        input.click();
        break;
      }
      case "export-csv": {
        try {
          const blob = new Blob([MT.Store.exportCsv()], { type: "text/csv;charset=utf-8" });
          const url = URL.createObjectURL(blob);
          const a = document.createElement("a");
          const stamp = new Date().toISOString().slice(0, 10);
          a.href = url;
          a.download = "memtrace-items-" + stamp + ".csv";
          document.body.appendChild(a);
          a.click();
          a.remove();
          setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
          toast("CSV 已导出");
        } catch (err) {
          toast("导出失败");
        }
        break;
      }
      case "exit-training": {
        if (window.confirm("退出当前训练？已完成的题目会保留记录。")) {
          goHome();
        }
        break;
      }
      case "show-hint": {
        if (UI.session.current.secondary) {
          UI.session.current.showHint = true;
          render();
        } else {
          toast("这条记忆没有更多提示，凭记忆回想");
        }
        break;
      }
      case "submit-answer": {
        submitAnswer(false);
        break;
      }
      case "give-up": {
        submitAnswer(true);
        break;
      }
      case "pick-error-tag": {
        UI.session.current.errorTag = target.dataset.tag;
        render();
        break;
      }
      case "rate": {
        rate(target.dataset.rating);
        break;
      }
      case "add-recode-clue": {
        UI.recode.clues.push("");
        render();
        break;
      }
      case "remove-recode-clue": {
        UI.recode.clues.splice(Number(target.dataset.index), 1);
        if (!UI.recode.clues.length) UI.recode.clues.push("");
        render();
        break;
      }
      case "recode-save": {
        saveRecode("recode");
        break;
      }
      case "recode-defer": {
        saveRecode("defer");
        break;
      }
      case "summary-home": {
        UI.session = null;
        goHome();
        break;
      }
      case "summary-again": {
        UI.session = null;
        startTraining(MT.dueItems().map(function (i) { return i.id; }));
        break;
      }
      default:
        break;
    }
  });

  // 遮罩点击关闭：仅当点在遮罩本身
  app.addEventListener("click", function (event) {
    if (event.target.classList && event.target.classList.contains("sheet-mask")) {
      UI.detailId = null;
      render();
    }
  });

  // ------------------------------------------------------------------ auth
  function renderAuth() {
    const isLogin = UI.authMode === "login";
    const hasAccounts = Auth.accounts().length > 0;

    let html =
      '<div class="auth-wrap"><div class="auth-brand">' +
      '<div class="auth-logo">忆</div>' +
      '<div class="auth-title">忆迹 MemTrace</div>' +
      '<div class="auth-sub">先回忆，后看答案</div></div>';

    html +=
      '<div class="card auth-card">' +
      '<div class="auth-tabs">' +
      '<button type="button" class="' + (isLogin ? "active" : "") + '" data-action="auth-tab" data-mode="login">登录</button>' +
      '<button type="button" class="' + (!isLogin ? "active" : "") + '" data-action="auth-tab" data-mode="register">注册</button>' +
      "</div>";

    if (UI.authError) {
      html += '<div class="banner">' + esc(UI.authError) + "</div>";
    }
    if (!Auth.supported) {
      html += '<div class="banner">当前浏览器不支持本地加密，请改用系统浏览器打开。</div>';
    }

    html +=
      '<form id="auth-form" autocomplete="off">' +
      '<div class="field"><label for="auth-username">账号</label>' +
      '<input class="input" id="auth-username" value="' + esc(UI.authName) + '" placeholder="2~20 个字符，不含空格" autocomplete="username" /></div>' +
      '<div class="field"><label for="auth-password">密码</label>' +
      '<input class="input" id="auth-password" type="password" placeholder="至少 6 位" autocomplete="' + (isLogin ? "current-password" : "new-password") + '" /></div>';

    if (!isLogin) {
      html +=
        '<div class="field"><label for="auth-confirm">确认密码</label>' +
        '<input class="input" id="auth-confirm" type="password" placeholder="再输入一次密码" autocomplete="new-password" /></div>';
    }

    html +=
      '<button class="btn primary block mt16" type="submit">' +
      (isLogin ? "登录" : "创建账号并进入") +
      "</button></form>";

    if (isLogin) {
      html +=
        '<div class="tiny mt12">还没有账号？<button type="button" class="link-btn" data-action="auth-tab" data-mode="register">立即注册</button></div>' +
        '<div class="tiny mt8">忘记密码：本机账号无法找回。可清除浏览器数据后重新注册，但本机数据会一并丢失。</div>';
    } else {
      html +=
        '<div class="tiny mt12">账号只保存在这台设备上，用于隔离你的记忆数据，不会上传。密码经加盐哈希后保存，任何人都无法从本机直接读出。</div>';
    }

    html += "</div>";

    if (hasAccounts && !isLogin) {
      html += '<div class="tiny" style="text-align:center">已有账号？<button type="button" class="link-btn" data-action="auth-tab" data-mode="login">去登录</button></div>';
    }

    html += '<div class="tiny" style="text-align:center;margin-top:18px">本机账号 · 数据不出这台设备</div></div>';

    app.innerHTML = html;
    app.classList.add("no-tabs");
  }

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
    UI.tab = "home";
    UI.session = null;
    UI.recode = null;
    UI.draft = null;
    UI.done = null;
    UI.detailId = null;
    UI.authError = "";
    render();
    if (migrated) {
      toast("已把本机原有数据迁入该账号");
    }
  }

  function showAuth(mode) {
    UI.authMode = mode || (Auth.accounts().length ? "login" : "register");
    UI.authError = "";
    renderAuth();
  }

  app.addEventListener("submit", function (event) {
    if (event.target && event.target.id === "auth-form") {
      event.preventDefault();
      if (UI.authMode === "login") doLogin();
      else doRegister();
    }
  });

  // ------------------------------------------------------------------ boot
  function boot() {
    const account = Auth.current();
    if (account) {
      enterAccount(account, false);
    } else {
      showAuth();
    }
  }

  if ("serviceWorker" in navigator) {
    const secure = location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1";
    if (secure) {
      window.addEventListener("load", function () {
        navigator.serviceWorker.register("./sw.js").catch(function () {});
      });
    }
  }

  boot();
})();
