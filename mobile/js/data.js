(function (global) {
  "use strict";

  // ---------------------------------------------------------------------------
  // 静态内容（与桌面端 content.py 保持一致）
  // ---------------------------------------------------------------------------
  const TYPE_ORDER = ["person", "event", "number", "process", "space"];

  const TYPES = {
    person: {
      label: "人物",
      badge: "人",
      color: "#5B8DEF",
      soft: "#EAF1FE",
      sub: "客户 · 同事 · 联系人",
      question: "根据线索回忆：这个人是谁？",
      answerLabel: "姓名",
      clues: ["外貌独有特征", "上次见面的场景", "他关心的事", "名字的谐音或含义", "关联的数字"],
    },
    event: {
      label: "事件",
      badge: "事",
      color: "#E08A4B",
      soft: "#FDF1E7",
      sub: "会议 · 约定 · 情景",
      question: "根据线索回忆：这个场景里发生了什么？",
      answerLabel: "事件要点",
      clues: ["时间与地点", "当时的一句原话", "承诺或后续动作", "在场的人", "当时的情绪感受"],
    },
    number: {
      label: "数字事实",
      badge: "数",
      color: "#3FAE86",
      soft: "#E9F7F1",
      sub: "参数 · 编号 · 价格",
      question: "根据线索回忆：这个数字是多少？",
      answerLabel: "数字",
      clues: ["数字拆解或谐音", "它对应的业务主体", "使用它的场景", "与已知数字的对比"],
    },
    process: {
      label: "流程步骤",
      badge: "流",
      color: "#8B7BEF",
      soft: "#F0EDFE",
      sub: "操作步骤 · 排查流程",
      question: "只给起始条件，请按顺序写出完整步骤。",
      answerLabel: "步骤顺序",
      clues: ["起始条件", "每一步的目的", "最容易出错的一步", "步骤顺序口诀"],
    },
    space: {
      label: "空间路线",
      badge: "路",
      color: "#D46B8C",
      soft: "#FBEBF0",
      sub: "场地 · 路线 · 工位",
      question: "根据线索回忆：这条路线怎么走？",
      answerLabel: "路线",
      clues: ["入口方向", "沿途地标", "转折点", "终点参照物"],
    },
  };

  const FORM_FIELDS = {
    person: [
      { key: "name", label: "姓名", placeholder: "例如：王海涛", hint: "姓名是回忆的终点，后续所有线索都指向它。", multiline: false, required: true },
      { key: "features", label: "独有特征", placeholder: "例如：右眉有一道浅疤，说话总先清嗓子", hint: "拒绝“戴眼镜”“短发”这类通用描述。", multiline: true, required: false },
      { key: "job", label: "职业 / 角色", placeholder: "例如：华东区采购经理", hint: "", multiline: false, required: false },
      { key: "relation", label: "与你的关系", placeholder: "例如：A 厂项目对接人", hint: "", multiline: false, required: false },
      { key: "last_scene", label: "上次见面的场景", placeholder: "例如：城东工厂二层会议室，下午三点", hint: "真实场景是日后最有效的提取线索。", multiline: true, required: false },
      { key: "preference", label: "对方关心 / 偏好", placeholder: "例如：在意交付周期，爱聊钓鱼", hint: "", multiline: false, required: false },
      { key: "number", label: "关联数字", placeholder: "例如：负责 3 条产线", hint: "", multiline: false, required: false },
    ],
    event: [
      { key: "title", label: "事件标题", placeholder: "例如：与 A 厂确认首批交付", hint: "", multiline: false, required: true },
      { key: "date", label: "发生时间", placeholder: "例如：2026-11-24 周二 15:00", hint: "", multiline: false, required: false },
      { key: "place", label: "发生地点", placeholder: "例如：城东工厂二层会议室", hint: "", multiline: false, required: false },
      { key: "people", label: "参与人", placeholder: "例如：采购王经理、我、技术老陈", hint: "", multiline: false, required: false },
      { key: "points", label: "核心要点", placeholder: "例如：首批 200 套下周一上午到货；包装改蓝色标签", hint: "一句一个要点，便于分条回忆。", multiline: true, required: false },
      { key: "promise", label: "承诺事项", placeholder: "例如：周五前发出报价单", hint: "", multiline: false, required: false },
      { key: "conflict", label: "分歧 / 风险", placeholder: "例如：对方希望提前两天，但产能不足", hint: "", multiline: false, required: false },
      { key: "followup", label: "后续动作", placeholder: "例如：周四内部对齐产能", hint: "", multiline: false, required: false },
    ],
    number: [
      { key: "title", label: "数字标题", placeholder: "例如：A 厂首批订单量", hint: "", multiline: false, required: true },
      { key: "value", label: "数字内容", placeholder: "例如：200 套", hint: "数字本身是回忆的终点。", multiline: false, required: true },
      { key: "subject", label: "对应主体", placeholder: "例如：A 厂首批交付", hint: "", multiline: false, required: false },
      { key: "usage", label: "用途 / 使用场景", placeholder: "例如：排产与物流预约时使用", hint: "", multiline: false, required: false },
    ],
    process: [
      { key: "title", label: "流程名称", placeholder: "例如：设备进水故障排查", hint: "", multiline: false, required: true },
      { key: "start", label: "起始条件", placeholder: "例如：设备进水报警、面板提示 E03", hint: "训练时只给起始条件，要求你按序推演。", multiline: true, required: false },
    ],
    space: [
      { key: "title", label: "路线名称", placeholder: "例如：城东工厂客户接待路线", hint: "", multiline: false, required: true },
      { key: "landmarks", label: "沿途地标", placeholder: "例如：南门 → 1 号仓 → 装卸区 → 货梯 → 3 层质检室", hint: "按经过顺序描述，转折点越具体越好。", multiline: true, required: false },
      { key: "route_note", label: "补充说明", placeholder: "例如：货梯需要门禁卡，质检室在走廊尽头右转第二间", hint: "", multiline: false, required: false },
    ],
  };

  const QUEUE_OPTIONS = [
    {
      key: "long",
      title: "长期知识库",
      desc: "核心客户、常用参数、固定流程等需要长期记住的信息，进入长期复习队列。",
      tag: "长期队列",
    },
    {
      key: "short",
      title: "短期情景记忆",
      desc: "单次会议、临时约定等只需记住一段时间的信息，完成 3 轮复习后自动归档。",
      tag: "短期队列",
    },
    {
      key: "none",
      title: "仅存档备查",
      desc: "不投入脑力训练，只保留原始素材；之后可随时转为训练条目。",
      tag: "备查库",
    },
  ];

  const ERROR_TAGS = [
    { key: "clue_missing", label: "线索缺失" },
    { key: "order_confusion", label: "顺序混淆" },
    { key: "scene_mismatch", label: "场景不匹配" },
    { key: "weak_encoding", label: "关联薄弱" },
  ];

  const RATING_LABELS = { pass: "顺利提取", fuzzy: "模糊提取", fail: "提取失败" };

  // ---------------------------------------------------------------------------
  // 本地存储
  // ---------------------------------------------------------------------------
  const STORAGE_KEY = "memtrace.mobile.v1";

  function blankData() {
    return {
      version: 1,
      items: [],
      reviews: [],
      recodes: [],
      settings: { short_rounds: 3, multiplier: 1.0 },
      nextId: 1,
    };
  }

  const Store = {
    data: null,

    normalize(parsed) {
      const data = Object.assign(blankData(), parsed);
      data.items = Array.isArray(parsed.items) ? parsed.items : [];
      data.reviews = Array.isArray(parsed.reviews) ? parsed.reviews : [];
      data.recodes = Array.isArray(parsed.recodes) ? parsed.recodes : [];
      data.settings = Object.assign({ short_rounds: 3, multiplier: 1.0 }, parsed.settings || {});
      const maxId = data.items.reduce(function (max, item) {
        return Math.max(max, Number(item.id) || 0);
      }, 0);
      data.nextId = Math.max(Number(parsed.nextId) || 1, maxId + 1);
      return data;
    },

    load() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && Array.isArray(parsed.items)) {
            this.data = this.normalize(parsed);
            return this.data;
          }
        }
      } catch (err) {
        console.warn("读取本地数据失败", err);
      }
      this.data = blankData();
      return this.data;
    },

    save() {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
      } catch (err) {
        console.warn("保存本地数据失败", err);
      }
    },

    items() {
      return this.data.items.slice();
    },

    getItem(id) {
      return this.data.items.find((item) => item.id === Number(id)) || null;
    },

    createItem(payload) {
      const now = new Date().toISOString();
      const queue = payload.queue || "long";
      const status = queue === "none" ? "reference" : "training";
      const item = {
        id: this.data.nextId++,
        type: payload.type,
        title: (payload.title || "").trim(),
        details: payload.details || {},
        clues: (payload.clues || []).map((c) => String(c).trim()).filter(Boolean),
        question: payload.question || TYPES[payload.type].question,
        queue: queue,
        status: status,
        due_at: status === "training" ? now : null,
        interval_days: 0,
        ease: 2.5,
        reps: 0,
        lapses: 0,
        short_rounds: 0,
        created_at: now,
        updated_at: now,
      };
      this.data.items.push(item);
      this.save();
      return item;
    },

    updateItem(id, patch) {
      const item = this.getItem(id);
      if (!item) return null;
      Object.assign(item, patch, { updated_at: new Date().toISOString() });
      this.save();
      return item;
    },

    deleteItem(id) {
      this.data.items = this.data.items.filter((item) => item.id !== Number(id));
      this.save();
    },

    addReview(review) {
      const row = Object.assign({ id: this.data.reviews.length + 1, ts: new Date().toISOString() }, review);
      this.data.reviews.push(row);
      this.save();
      return row;
    },

    addRecode(recode) {
      const row = Object.assign({ id: this.data.recodes.length + 1, created_at: new Date().toISOString() }, recode);
      this.data.recodes.push(row);
      this.save();
      return row;
    },

    reset() {
      localStorage.removeItem(STORAGE_KEY);
      this.data = blankData();
      this.save();
    },

    exportJson() {
      return JSON.stringify(this.data, null, 2);
    },

    importJson(text) {
      const parsed = JSON.parse(text);
      if (!parsed || !Array.isArray(parsed.items)) {
        throw new Error("文件格式不正确");
      }
      this.data = this.normalize(parsed);
      this.save();
    },
  };

  // ---------------------------------------------------------------------------
  // 复习调度（与桌面端 scheduler.py 一致）
  // ---------------------------------------------------------------------------
  function addDays(base, days) {
    return new Date(base.getTime() + days * 86400000);
  }

  function addHours(base, hours) {
    return new Date(base.getTime() + hours * 3600000);
  }

  function scheduleLong(item, rating, multiplier) {
    const m = multiplier || 1.0;
    let ease = Number(item.ease || 2.5);
    let interval = Number(item.interval_days || 0);
    let reps = Number(item.reps || 0);
    let lapses = Number(item.lapses || 0);
    const now = new Date();
    let due;

    if (rating === "pass") {
      ease = Math.min(3.0, ease + 0.1);
      if (reps === 0) interval = 1.0;
      else if (reps === 1) interval = 3.0;
      else interval = Math.max(interval + 1, interval * ease * Math.max(0.5, m));
      reps += 1;
      due = addDays(now, interval);
    } else if (rating === "fuzzy") {
      ease = Math.max(1.3, ease - 0.15);
      interval = interval <= 0 ? 1.0 : Math.max(1.0, interval * 1.15);
      reps += 1;
      due = addDays(now, interval);
    } else {
      ease = Math.max(1.3, ease - 0.2);
      interval = Math.max(0.25, Math.min(interval, 1.0) * 0.5);
      reps = 0;
      lapses += 1;
      due = addHours(now, 6);
    }

    return {
      ease: Math.round(ease * 100) / 100,
      interval_days: Math.round(interval * 100) / 100,
      reps: reps,
      lapses: lapses,
      due_at: due.toISOString(),
      status: "training",
      short_rounds: Number(item.short_rounds || 0),
    };
  }

  function scheduleShort(item, rating, roundsNeeded) {
    const rounds = Number(item.short_rounds || 0) + 1;
    const now = new Date();
    let due;
    if (rating === "pass") due = addDays(now, 1);
    else if (rating === "fuzzy") due = addHours(now, 8);
    else due = addHours(now, 2);

    const archived = rounds >= Math.max(1, roundsNeeded);
    return {
      short_rounds: rounds,
      reps: Number(item.reps || 0) + 1,
      lapses: Number(item.lapses || 0) + (rating === "fail" ? 1 : 0),
      interval_days: Math.round(((due - now) / 86400000) * 100) / 100,
      ease: Number(item.ease || 2.5),
      due_at: due.toISOString(),
      status: archived ? "archived" : "training",
    };
  }

  function schedule(item, rating, settings) {
    const s = settings || Store.data.settings;
    if (item.queue === "short") return scheduleShort(item, rating, s.short_rounds);
    return scheduleLong(item, rating, s.multiplier);
  }

  function dueItems() {
    const now = Date.now();
    return Store.items()
      .filter((item) => item.status === "training" && item.due_at && Date.parse(item.due_at) <= now)
      .sort((a, b) => Date.parse(a.due_at) - Date.parse(b.due_at));
  }

  function formatDue(iso) {
    if (!iso) return "未排期";
    const diff = Date.parse(iso) - Date.now();
    if (diff <= 0) return "已到期";
    const hours = diff / 3600000;
    if (hours < 24) return Math.max(1, Math.round(hours)) + " 小时后";
    return Math.ceil(hours / 24) + " 天后";
  }

  function answerBlocks(item) {
    const d = item.details || {};
    const rows = [];
    const push = (label, value) => {
      if (value) rows.push({ label: label, value: String(value) });
    };

    if (item.type === "person") {
      push("姓名", item.title);
      push("独有特征", d.features);
      push("职业 / 角色", d.job);
      push("与你的关系", d.relation);
      push("上次见面", d.last_scene);
      push("关心 / 偏好", d.preference);
      push("关联数字", d.number);
    } else if (item.type === "event") {
      push("事件", item.title);
      push("发生时间", d.date);
      push("发生地点", d.place);
      push("参与人", d.people);
      push("核心要点", d.points);
      push("承诺事项", d.promise);
      push("分歧 / 风险", d.conflict);
      push("后续动作", d.followup);
    } else if (item.type === "number") {
      push("数字", d.value || item.title);
      push("对应主体", d.subject);
      push("用途", d.usage);
    } else if (item.type === "process") {
      push("流程", item.title);
      push("起始条件", d.start);
      const steps = d.steps || [];
      steps.forEach((step, index) => {
        const text = typeof step === "string" ? step : step.text;
        const purpose = typeof step === "string" ? "" : step.purpose;
        push(String(index + 1) + ".", text + (purpose ? "（" + purpose + "）" : ""));
      });
    } else if (item.type === "space") {
      push("路线", item.title);
      push("沿途地标", d.landmarks);
      push("补充说明", d.route_note);
    }
    return rows;
  }

  function summaryText(item) {
    const blocks = answerBlocks(item);
    return blocks
      .filter((b) => b.label !== "姓名" && b.label !== "事件" && b.label !== "流程")
      .map((b) => b.value)
      .join(" · ")
      .slice(0, 90);
  }

  function pad(n) {
    return String(n).padStart(2, "0");
  }

  function todayLabel() {
    const d = new Date();
    const week = ["日", "一", "二", "三", "四", "五", "六"];
    return d.getFullYear() + " 年 " + (d.getMonth() + 1) + " 月 " + d.getDate() + " 日 · 星期" + week[d.getDay()];
  }

  // ---------------------------------------------------------------------------
  // 示例数据
  // ---------------------------------------------------------------------------
  function demoPayload() {
    const now = new Date();
    const later = new Date(now.getTime() + 2 * 86400000);
    const items = [
      {
        type: "person",
        title: "王海涛",
        queue: "long",
        details: {
          name: "王海涛",
          features: "右眉有一道浅疤，说话前会先清嗓子",
          job: "A 厂采购经理",
          relation: "首批设备项目对接人",
          last_scene: "城东工厂二层会议室，周二下午三点",
          preference: "最在意交付周期，爱聊钓鱼",
          number: "负责 3 条产线",
        },
        clues: ["右眉浅疤 + 清嗓子", "城东工厂二层会议室", "钓鱼和交付周期"],
      },
      {
        type: "event",
        title: "与 A 厂确认首批交付",
        queue: "long",
        details: {
          title: "与 A 厂确认首批交付",
          date: "2026-11-24 周二 15:00",
          place: "城东工厂二层会议室",
          people: "采购王经理、我、技术老陈",
          points: "首批 200 套下周一上午到货；包装改蓝色标签",
          promise: "周五前发出正式报价单",
          conflict: "对方希望提前两天，但产能不足",
          followup: "周四内部对齐产能",
        },
        clues: ["周二下午的会议室", "蓝色标签", "周五前的报价单"],
      },
      {
        type: "number",
        title: "A 厂首批订单量",
        queue: "long",
        details: {
          title: "A 厂首批订单量",
          value: "200 套",
          subject: "A 厂首批交付",
          usage: "排产与物流预约时使用",
        },
        clues: ["两个 100", "比常规批次少 50 套"],
      },
      {
        type: "process",
        title: "设备进水故障排查",
        queue: "short",
        details: {
          title: "设备进水故障排查",
          start: "设备进水报警、面板提示 E03",
          steps: [
            { text: "断电并挂牌", purpose: "防止带电操作" },
            { text: "打开排水阀排空积水", purpose: "" },
            { text: "检查液位传感器接线", purpose: "最常见故障点" },
            { text: "复位 E03 并试运行", purpose: "" },
          ],
        },
        clues: ["面板 E03", "第一件事不是拆机，是断电"],
      },
      {
        type: "space",
        title: "城东工厂客户接待路线",
        queue: "long",
        details: {
          title: "城东工厂客户接待路线",
          landmarks: "南门 → 1 号仓 → 装卸区 → 货梯 → 3 层质检室",
          route_note: "货梯需要门禁卡，质检室在走廊尽头右转第二间",
        },
        clues: ["从南门进", "货梯要刷卡", "走廊尽头右转第二间"],
      },
      {
        type: "person",
        title: "李静",
        queue: "long",
        details: {
          name: "李静",
          features: "总是别一枚银色山形胸针，语速很快",
          job: "供应商质量工程师",
          relation: "来料异常处理",
          last_scene: "上月供应商大会签到处",
          preference: "关注来料不良率",
          number: "负责 12 家供应商",
        },
        clues: ["银色山形胸针", "语速很快"],
      },
    ];

    const data = blankData();
    items.forEach((payload, index) => {
      const isFuture = index === 5;
      const created = new Date(now.getTime() - (index + 1) * 86400000).toISOString();
      data.items.push({
        id: data.nextId++,
        type: payload.type,
        title: payload.title,
        details: payload.details,
        clues: payload.clues,
        question: TYPES[payload.type].question,
        queue: payload.queue,
        status: "training",
        due_at: isFuture ? later.toISOString() : created,
        interval_days: index === 3 ? 0.5 : 2,
        ease: 2.5,
        reps: index === 3 ? 1 : 2,
        lapses: 0,
        short_rounds: index === 3 ? 1 : 0,
        created_at: created,
        updated_at: created,
      });
    });
    return data;
  }

  function seedDemo() {
    Store.data = demoPayload();
    Store.save();
  }

  global.MT = {
    TYPE_ORDER: TYPE_ORDER,
    TYPES: TYPES,
    FORM_FIELDS: FORM_FIELDS,
    QUEUE_OPTIONS: QUEUE_OPTIONS,
    ERROR_TAGS: ERROR_TAGS,
    RATING_LABELS: RATING_LABELS,
    Store: Store,
    schedule: schedule,
    dueItems: dueItems,
    formatDue: formatDue,
    answerBlocks: answerBlocks,
    summaryText: summaryText,
    pad: pad,
    todayLabel: todayLabel,
    seedDemo: seedDemo,
  };
})(window);
