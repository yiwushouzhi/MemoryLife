(function (global) {
  "use strict";

  // ---------------------------------------------------------------------------
  // 静态内容（与桌面端 content.py 保持一致）
  // ---------------------------------------------------------------------------
  const TYPE_ORDER = ["person", "event", "number", "process", "space", "object"];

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
    object: {
      label: "物体",
      badge: "物",
      color: "#B07A45",
      soft: "#F9F0E4",
      sub: "物品 · 设备 · 外观",
      question: "根据线索回忆：这个物体是什么样、放在哪？",
      answerLabel: "物体特征",
      clues: ["外观独有特征（颜色 / 磨损 / 贴标）", "平时放在哪", "用途或操作方式", "型号 / 编号", "与它相关的人或事件"],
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
    object: [
      { key: "title", label: "物体名称", placeholder: "例如：三号包装机", hint: "名称是回忆的终点，线索应指向它。", multiline: false, required: true },
      { key: "appearance", label: "外观特征", placeholder: "例如：机身右侧有一道黄色划痕，按钮标签被磨掉一半", hint: "写独有特征，拒绝“白色机器”“铁柜子”这类通用描述。", multiline: true, required: false },
      { key: "place", label: "常见位置", placeholder: "例如：二号车间东侧靠墙，灭火器旁边", hint: "真实位置会成为日后最有效的提取线索。", multiline: false, required: false },
      { key: "usage", label: "用途 / 操作方式", placeholder: "例如：封箱用，先按绿色启动再踩脚踏", hint: "", multiline: true, required: false },
      { key: "model", label: "型号 / 编号", placeholder: "例如：FX-300，编号 A-07", hint: "", multiline: false, required: false },
      { key: "owner", label: "归属 / 负责人", placeholder: "例如：二车间，操作员老周", hint: "", multiline: false, required: false },
      { key: "note", label: "补充说明", placeholder: "例如：每月 15 号保养，换耗材要登记", hint: "", multiline: false, required: false },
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

  const COURSES = [
    {
      id: "testing-effect",
      no: "01",
      title: "测试效应：为什么重读没用",
      duration: "5 分钟",
      tag: "记忆原理",
      summary: "反复阅读带来的是“熟悉感”，不是“可提取”。真正让记忆变牢的是主动回忆。",
      sections: [
        {
          heading: "熟悉感是一个陷阱",
          paragraphs: [
            "重读笔记时，你会觉得内容很眼熟，于是大脑误判为“我已经记住了”。但熟悉感只说明信息曾经出现过，不代表你能在需要时把它取出来。",
            "这就是很多人“软件里记得、现场想不起来”的原因：输入很顺，输出从未被练习。",
          ],
          bullets: [],
        },
        {
          heading: "测试效应",
          paragraphs: [
            "当你合上资料、强迫自己回忆一次，即使回忆得磕磕绊绊，记忆痕迹也会被显著加强。这个现象叫测试效应，也叫主动回忆效应。",
          ],
          bullets: [
            "先回忆，再看答案，顺序不能反",
            "回忆失败并不可怕，失败后的重编码才是提升发生的地方",
            "每次只练一点点，比一次性刷完更有效",
          ],
        },
      ],
      practice: "去练一组线索闪卡",
    },
    {
      id: "retrieval-cues",
      no: "02",
      title: "提取线索怎么搭建",
      duration: "6 分钟",
      tag: "核心方法",
      summary: "线索不是提示语，而是现实里真实会先出现的那一个东西。",
      sections: [
        {
          heading: "线索要来自现实",
          paragraphs: [
            "好线索的标准只有一个：在真实场景中，它确实会先于答案出现。看到人脸想起名字，闻到茶味想起某人，走进会议室想起上次的承诺。",
            "“客户 A 的采购负责人”不是线索，它只是标签；对方右眉的浅疤、说话前清嗓子的习惯，才是线索。",
          ],
          bullets: [],
        },
        {
          heading: "三条搭建原则",
          paragraphs: [],
          bullets: [
            "独有：越独特越不容易和别的条目混淆",
            "多路：至少准备 2~3 条不同角度的线索",
            "绑定场景：把线索放进真实发生过的空间里",
          ],
        },
        {
          heading: "线索失效怎么办",
          paragraphs: [
            "线索失效不是记忆力差，而是线索本身不够可靠。回到复盘页，问自己：刚才靠什么回忆、为什么失败、要换哪一条线索或哪一根桩。",
          ],
          bullets: [],
        },
      ],
      practice: "为一条人物信息搭建线索",
    },
    {
      id: "episodic-time",
      no: "03",
      title: "情景记忆与时间线索",
      duration: "5 分钟",
      tag: "情景事件",
      summary: "事件不是一串要点，而是一个有地点、有人物、有情绪的场景。",
      sections: [
        {
          heading: "用场景打包事件",
          paragraphs: [
            "回忆会议内容时，不要试图按顺序背要点。先回到那个房间：谁坐在哪、窗外什么天气、当时谁皱了眉。场景一旦被激活，细节会跟着回来。",
          ],
          bullets: [],
        },
        {
          heading: "时间不是钟点，而是锚点",
          paragraphs: [
            "“周二下午三点”很难记，“周会前我还在改报价单的那个下午”更容易提取。把时间挂在另一件确定会发生的事情上，它才成为线索。",
          ],
          bullets: [
            "先记地点和在场的人，再记承诺",
            "把承诺与后续动作绑在一起",
            "一次会议只保留 2~3 个真正重要的要点",
          ],
        },
      ],
      practice: "练一组时间线回忆",
    },
    {
      id: "loci-usage",
      no: "04",
      title: "地点桩的正确用法（生活版）",
      duration: "7 分钟",
      tag: "空间线索",
      summary: "地点桩不是竞技记忆的道具，而是把信息放回它真实发生的地方。",
      sections: [
        {
          heading: "先有真实空间，再有桩",
          paragraphs: [
            "生活版地点桩的原则：优先使用你反复经过的真实空间——办公室、客户厂区、通勤路线。桩点顺序固定，心理漫游时才会稳定。",
            "不要把无关信息硬塞进同一根桩。一根桩上堆十几条无关内容，线索会互相污染，提取时全线卡壳。",
          ],
          bullets: [],
        },
        {
          heading: "两类桩，分开用",
          paragraphs: [],
          bullets: [
            "场景桩：绑定真实空间，用来放人物、事件、场地路线",
            "序列桩：固定顺序，专门放流程步骤",
            "一个桩组建议不超过 12 条绑定，超出就拆分",
          ],
        },
        {
          heading: "漫游时只做一件事",
          paragraphs: [
            "闭上眼睛，从入口开始走。每到一根桩，先回忆绑在这里的信息，再核对。不要一口气看完全部答案。",
          ],
          bullets: [],
        },
      ],
      practice: "去漫游一组场景桩",
    },
    {
      id: "procedure",
      no: "05",
      title: "流程记忆：理解优先于死记",
      duration: "6 分钟",
      tag: "程序性记忆",
      summary: "记住“为什么这一步在这里”，比背下顺序更抗遗忘。",
      sections: [
        {
          heading: "给每一步一个理由",
          paragraphs: [
            "流程遗忘通常发生在顺序上。如果你知道每一步的目的和前置条件，顺序就有了逻辑，而不是一串孤立的动作。",
            "例如“先断电再拆外壳”，理由不是规定，而是安全。理解理由，顺序自然不容易颠倒。",
          ],
          bullets: [],
        },
        {
          heading: "用序列桩固化顺序",
          paragraphs: [
            "把每一步放到你熟悉的一串位置上：门口、鞋柜、餐桌、窗台。心理走一遍，动作顺序就跟着走一遍。",
          ],
          bullets: [
            "训练时只给起始条件，强迫自己推演",
            "顺序错误要立刻标记，不要自我安慰“差不多”",
            "把最易错的一步单独做成一条记忆",
          ],
        },
      ],
      practice: "推演一条流程",
    },
    {
      id: "filtering",
      no: "06",
      title: "遗忘是正常的，学会筛选值得记忆的信息",
      duration: "4 分钟",
      tag: "记忆策略",
      summary: "不是所有信息都值得进入训练队列。会筛选，才能长期坚持。",
      sections: [
        {
          heading: "训练队列要克制",
          paragraphs: [
            "大脑不是硬盘。把所有琐事都塞进训练队列，只会让复习任务无限膨胀，最后放弃使用。",
            "录入时先做一次判断：这条信息是长期需要、短期需要，还是只需要存档备查？只有前两类才值得投入训练。",
          ],
          bullets: [],
        },
        {
          heading: "给信息分级",
          paragraphs: [],
          bullets: [
            "长期知识库：核心客户、常用参数、固定流程",
            "短期情景：单次会议、临时约定，几轮后自动淘汰",
            "仅存档备查：查得到就行，不占用训练时间",
          ],
        },
      ],
      practice: "新建一条记忆，练习价值判断",
    },
  ];

  // ---------------------------------------------------------------------------
  // 本地存储
  // ---------------------------------------------------------------------------
  const STORAGE_KEY = "memtrace.mobile.v1";

  // 记忆方法
  const METHODS = [
    { key: "none", label: "未设置", desc: "还没有指定记忆方法" },
    { key: "scene", label: "场景桩", desc: "把内容挂到真实空间里的固定位置" },
    { key: "sequence", label: "序列桩", desc: "按顺序挂到一条路线或一串桩点" },
    { key: "story", label: "故事串联", desc: "把多个条目编成一个连贯的小故事" },
    { key: "rhyme", label: "谐音口诀", desc: "用谐音、押韵或口诀压缩记忆" },
    { key: "image", label: "图像联想", desc: "把抽象内容转成夸张具体的画面" },
    { key: "chunk", label: "分块记忆", desc: "切成 3~5 个小组，逐块攻破" },
    { key: "custom", label: "自定义方法", desc: "自己命名并写清做法" },
  ];

  function defaultMethod() {
    return { type: "none", custom: "", peg_group_id: null, peg_id: null, note: "" };
  }

  function blankData() {
    return {
      version: 2,
      topics: [],
      entries: [],
      templateCategories: [],
      items: [],
      reviews: [],
      recodes: [],
      pegGroups: [],
      pegs: [],
      courses: [],
      templates: [],
      settings: { short_rounds: 3, multiplier: 1.0 },
      nextId: 1,
    };
  }

  function normalizeMethod(raw) {
    const m = Object.assign(defaultMethod(), raw || {});
    if (!METHODS.some(function (x) { return x.key === m.type; })) m.type = "none";
    m.custom = String(m.custom || "");
    m.note = String(m.note || "");
    m.peg_group_id = m.peg_group_id == null ? null : Number(m.peg_group_id);
    m.peg_id = m.peg_id == null ? null : Number(m.peg_id);
    return m;
  }

  function normalizeEntry(raw, now) {
    const entry = {
      id: Number(raw.id) || 0,
      topic_id: Number(raw.topic_id) || 0,
      key: String(raw.key || "custom_" + Math.random().toString(36).slice(2, 7)),
      label: String(raw.label || raw.key || "条目"),
      content: String(raw.content == null ? "" : raw.content),
      custom: !!raw.custom,
      marked: raw.marked === true,
      method: normalizeMethod(raw.method),
      status: raw.status === "reference" || raw.status === "archived" ? raw.status : raw.status === "training" ? "training" : "new",
      due_at: raw.due_at || null,
      interval_days: Number(raw.interval_days) || 0,
      ease: Number(raw.ease) || 2.5,
      reps: Number(raw.reps) || 0,
      lapses: Number(raw.lapses) || 0,
      created_at: raw.created_at || now,
      updated_at: raw.updated_at || raw.created_at || now,
    };
    return entry;
  }

  // 旧版 items（一个条目 = 一张记忆卡）迁移为「主题 + 条目」
  function migrateItems(data, parsed) {
    const items = Array.isArray(parsed.items) ? parsed.items : [];
    if (!items.length) return;
    const now = new Date().toISOString();
    items.forEach(function (it) {
      const type = TYPES[it.type] ? it.type : "event";
      const topic = {
        id: data.nextId++,
        type: type,
        name: String(it.title || "未命名主题"),
        clues: Array.isArray(it.clues) ? it.clues.slice() : [],
        created_at: it.created_at || now,
        updated_at: it.updated_at || it.created_at || now,
      };
      data.topics.push(topic);
      const fields = FORM_FIELDS[type] || [];
      const details = it.details || {};
      const used = fields.filter(function (f) {
        return String(details[f.key] == null ? "" : details[f.key]).trim() !== "";
      });
      const list = used.length ? used : fields.slice(0, 1);
      list.forEach(function (f) {
        data.entries.push(
          normalizeEntry(
            {
              id: data.nextId++,
              topic_id: topic.id,
              key: f.key,
              label: f.label,
              content: details[f.key] == null ? "" : details[f.key],
              custom: !fields.some(function (x) { return x.key === f.key; }),
              marked: it.status !== "reference",
              method: { type: it.peg_group_id ? "scene" : "none", peg_group_id: it.peg_group_id, peg_id: it.peg_id },
              status: it.status,
              due_at: it.due_at,
              interval_days: it.interval_days,
              ease: it.ease,
              reps: it.reps,
              lapses: it.lapses,
              created_at: topic.created_at,
              updated_at: topic.updated_at,
            },
            now
          )
        );
      });
      if (type === "process" && Array.isArray(details.steps)) {
        details.steps.forEach(function (step, index) {
          const text = typeof step === "string" ? step : (step && step.text) || "";
          if (!String(text).trim()) return;
          data.entries.push(
            normalizeEntry(
              {
                id: data.nextId++,
                topic_id: topic.id,
                key: "step_" + index,
                label: "第 " + (index + 1) + " 步",
                content: text,
                custom: true,
                marked: it.status !== "reference",
                method: { type: "sequence", peg_group_id: it.peg_group_id, peg_id: it.peg_id },
                status: it.status,
                due_at: it.due_at,
                interval_days: it.interval_days,
                ease: it.ease,
                reps: it.reps,
                lapses: it.lapses,
                created_at: topic.created_at,
                updated_at: topic.updated_at,
              },
              now
            )
          );
        });
      }
    });
    data.items = [];
  }

  const Store = {
    data: null,
    accountId: null,

    storageKey() {
      return this.accountId ? STORAGE_KEY + "." + this.accountId : STORAGE_KEY;
    },

    setAccount(accountId) {
      this.accountId = accountId || null;
      return this.load();
    },

    // 老版本（无账号）数据迁入首个账号
    migrateLegacy(accountId) {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return false;
        const parsed = JSON.parse(raw);
        if (!parsed || !Array.isArray(parsed.items)) return false;
        localStorage.setItem(STORAGE_KEY + "." + accountId, raw);
        localStorage.removeItem(STORAGE_KEY);
        return true;
      } catch (err) {
        return false;
      }
    },

    normalize(parsed) {
      const now = new Date().toISOString();
      const data = Object.assign(blankData(), parsed);
      data.topics = (Array.isArray(parsed.topics) ? parsed.topics : [])
        .filter(function (t) { return t && t.name != null; })
        .map(function (t) {
          return {
            id: Number(t.id) || 0,
            type: TYPES[t.type] ? t.type : "event",
            name: String(t.name || "未命名主题"),
            clues: Array.isArray(t.clues) ? t.clues.map(String) : [],
            created_at: t.created_at || now,
            updated_at: t.updated_at || t.created_at || now,
          };
        });
      data.entries = (Array.isArray(parsed.entries) ? parsed.entries : [])
        .filter(function (e) { return e && e.topic_id; })
        .map(function (e) { return normalizeEntry(e, now); });
      data.templateCategories = (Array.isArray(parsed.templateCategories) ? parsed.templateCategories : [])
        .filter(function (c) { return c && c.name; })
        .map(function (c) {
          return {
            id: Number(c.id) || 0,
            parent_id: c.parent_id == null ? null : Number(c.parent_id),
            name: String(c.name),
            created_at: c.created_at || now,
          };
        });
      data.items = Array.isArray(parsed.items) ? parsed.items : [];
      data.reviews = Array.isArray(parsed.reviews) ? parsed.reviews : [];
      data.recodes = Array.isArray(parsed.recodes) ? parsed.recodes : [];
      data.pegGroups = Array.isArray(parsed.pegGroups) ? parsed.pegGroups : [];
      data.pegs = Array.isArray(parsed.pegs) ? parsed.pegs : [];
      data.courses = Array.isArray(parsed.courses) ? parsed.courses : [];
      data.templates = (Array.isArray(parsed.templates) ? parsed.templates : [])
        .filter(function (tpl) {
          return tpl && tpl.type && Array.isArray(tpl.fields);
        })
        .map(function (tpl) {
          return {
            id: Number(tpl.id) || 0,
            type: tpl.type,
            category_id: tpl.category_id == null ? null : Number(tpl.category_id),
            name: String(tpl.name || "未命名模板"),
            fields: tpl.fields
              .filter(function (f) {
                return f && f.key;
              })
              .map(function (f) {
                return {
                  key: String(f.key),
                  label: String(f.label || f.key),
                  placeholder: String(f.placeholder || ""),
                  hint: String(f.hint || ""),
                  multiline: !!f.multiline,
                  custom: !!f.custom,
                };
              }),
            created_at: tpl.created_at || now,
            updated_at: tpl.updated_at || tpl.created_at || now,
          };
        });
      data.settings = Object.assign({ short_rounds: 3, multiplier: 1.0 }, parsed.settings || {});
      let maxId = 0;
      [
        data.topics,
        data.entries,
        data.templates,
        data.templateCategories,
        data.pegGroups,
        data.pegs,
      ].forEach(function (list) {
        list.forEach(function (row) {
          maxId = Math.max(maxId, Number(row.id) || 0);
        });
      });
      data.nextId = Math.max(Number(parsed.nextId) || 1, maxId + 1);
      migrateItems(data, parsed);
      data.nextId = Math.max(
        data.nextId,
        data.topics.reduce(function (m, t) { return Math.max(m, t.id); }, 0) + 1,
        data.entries.reduce(function (m, e) { return Math.max(m, e.id); }, 0) + 1
      );
      return data;
    },

    load() {
      try {
        const raw = localStorage.getItem(this.storageKey());
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && (Array.isArray(parsed.items) || Array.isArray(parsed.topics))) {
            this.data = this.normalize(parsed);
            this.save();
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
        localStorage.setItem(this.storageKey(), JSON.stringify(this.data));
        this.saveFailed = false;
        return true;
      } catch (err) {
        this.saveFailed = true;
        console.warn("保存本地数据失败", err);
        return false;
      }
    },

    items() {
      return this.data.items.slice();
    },

    // ---------------------------------------------------------- 主题 / 条目
    topics(type) {
      const list = this.data.topics || [];
      return (type ? list.filter(function (t) { return t.type === type; }) : list).slice();
    },

    getTopic(id) {
      return (this.data.topics || []).find(function (t) { return t.id === Number(id); }) || null;
    },

    createTopic(payload) {
      const now = new Date().toISOString();
      const topic = {
        id: this.data.nextId++,
        type: TYPES[payload.type] ? payload.type : "event",
        name: String(payload.name || "").trim() || "未命名主题",
        clues: (payload.clues || []).map(function (c) { return String(c).trim(); }).filter(Boolean),
        created_at: now,
        updated_at: now,
      };
      this.data.topics.push(topic);
      this.save();
      return topic;
    },

    updateTopic(id, patch) {
      const topic = this.getTopic(id);
      if (!topic) return null;
      if (patch.name != null) topic.name = String(patch.name).trim() || topic.name;
      if (patch.type && TYPES[patch.type]) topic.type = patch.type;
      topic.updated_at = new Date().toISOString();
      this.save();
      return topic;
    },

    deleteTopic(id) {
      const tid = Number(id);
      this.data.topics = this.data.topics.filter(function (t) { return t.id !== tid; });
      this.data.entries = this.data.entries.filter(function (e) { return e.topic_id !== tid; });
      this.save();
    },

    entries(topicId) {
      const list = this.data.entries || [];
      return (topicId == null ? list : list.filter(function (e) { return e.topic_id === Number(topicId); })).slice();
    },

    getEntry(id) {
      return (this.data.entries || []).find(function (e) { return e.id === Number(id); }) || null;
    },

    topicOf(entry) {
      return entry ? this.getTopic(entry.topic_id) : null;
    },

    createEntry(payload) {
      const now = new Date().toISOString();
      const entry = normalizeEntry(
        Object.assign({}, payload, {
          id: this.data.nextId++,
          topic_id: Number(payload.topic_id),
          created_at: now,
          updated_at: now,
        }),
        now
      );
      this.data.entries.push(entry);
      this.save();
      return entry;
    },

    updateEntry(id, patch) {
      const entry = this.getEntry(id);
      if (!entry) return null;
      if (patch.content != null) entry.content = String(patch.content);
      if (patch.label != null) entry.label = String(patch.label);
      if (patch.method != null) entry.method = normalizeMethod(patch.method);
      if (patch.marked != null) {
        entry.marked = !!patch.marked;
        if (!entry.marked) {
          entry.status = "reference";
        } else {
          if (entry.status === "reference" || entry.status === "new") entry.status = "training";
          if (!entry.due_at) entry.due_at = new Date().toISOString();
        }
      }
      Object.keys(patch).forEach(function (k) {
        if (["content", "label", "method", "marked"].indexOf(k) === -1) entry[k] = patch[k];
      });
      entry.updated_at = new Date().toISOString();
      this.save();
      return entry;
    },

    deleteEntry(id) {
      const eid = Number(id);
      this.data.entries = this.data.entries.filter(function (e) { return e.id !== eid; });
      this.save();
    },

    markedEntries() {
      return (this.data.entries || []).filter(function (e) {
        return e.marked && e.status !== "reference";
      });
    },

    // ---------------------------------------------------------- 模板分类
    templateCategories() {
      return (this.data.templateCategories || []).slice();
    },

    categoryChildren(parentId) {
      return (this.data.templateCategories || []).filter(function (c) {
        const pid = c.parent_id == null ? null : Number(c.parent_id);
        return pid === (parentId == null ? null : Number(parentId));
      });
    },

    getCategory(id) {
      return (this.data.templateCategories || []).find(function (c) { return c.id === Number(id); }) || null;
    },

    createCategory(name, parentId) {
      const category = {
        id: this.data.nextId++,
        parent_id: parentId == null || parentId === "" ? null : Number(parentId),
        name: String(name || "").trim() || "未命名分类",
        created_at: new Date().toISOString(),
      };
      this.data.templateCategories.push(category);
      this.save();
      return category;
    },

    updateCategory(id, patch) {
      const category = this.getCategory(id);
      if (!category) return null;
      if (patch.name != null) category.name = String(patch.name).trim() || category.name;
      if (patch.parent_id !== undefined) {
        const pid = patch.parent_id == null || patch.parent_id === "" ? null : Number(patch.parent_id);
        if (pid !== category.id) category.parent_id = pid;
      }
      this.save();
      return category;
    },

    deleteCategory(id) {
      const cid = Number(id);
      const data = this.data;
      const collect = [cid];
      let changed = true;
      while (changed) {
        changed = false;
        data.templateCategories.forEach(function (c) {
          if (collect.indexOf(Number(c.parent_id)) >= 0 && collect.indexOf(c.id) < 0) {
            collect.push(c.id);
            changed = true;
          }
        });
      }
      data.templateCategories = data.templateCategories.filter(function (c) { return collect.indexOf(c.id) < 0; });
      data.templates.forEach(function (tpl) {
        if (collect.indexOf(Number(tpl.category_id)) >= 0) tpl.category_id = null;
      });
      this.save();
    },

    itemCount(topicId) {
      return this.entries(topicId).length;
    },

    markedCount(topicId) {
      return this.entries(topicId).filter(function (e) {
        return e.marked && e.status !== "reference";
      }).length;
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
        peg_group_id: payload.peg_group_id || null,
        peg_id: payload.peg_id || null,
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

    // ---------------------------------------------------------- 地点桩
    groups(kind) {
      return this.data.pegGroups.filter((group) => !kind || group.kind === kind);
    },

    getGroup(id) {
      return this.data.pegGroups.find((group) => group.id === Number(id)) || null;
    },

    pegsFor(groupId) {
      return this.data.pegs.filter((peg) => peg.group_id === Number(groupId));
    },

    getPeg(id) {
      return this.data.pegs.find((peg) => peg.id === Number(id)) || null;
    },

    createGroup(kind, name, description) {
      const group = {
        id: this.data.nextId++,
        kind: kind,
        name: name,
        description: description || "",
        created_at: new Date().toISOString(),
      };
      this.data.pegGroups.push(group);
      this.save();
      return group;
    },

    deleteGroup(id) {
      const gid = Number(id);
      this.data.pegs = this.data.pegs.filter((peg) => peg.group_id !== gid);
      this.data.pegGroups = this.data.pegGroups.filter((group) => group.id !== gid);
      (this.data.entries || []).forEach((entry) => {
        if (entry.method && entry.method.peg_group_id === gid) {
          entry.method.peg_group_id = null;
          entry.method.peg_id = null;
        }
      });
      this.save();
    },

    createPeg(groupId, label, description) {
      const peg = {
        id: this.data.nextId++,
        group_id: Number(groupId),
        label: label,
        description: description || "",
        created_at: new Date().toISOString(),
      };
      this.data.pegs.push(peg);
      this.save();
      return peg;
    },

    deletePeg(id) {
      const pid = Number(id);
      this.data.pegs = this.data.pegs.filter((peg) => peg.id !== pid);
      (this.data.entries || []).forEach((entry) => {
        if (entry.method && entry.method.peg_id === pid) entry.method.peg_id = null;
      });
      this.save();
    },

    groupBindCount(groupId) {
      return (this.data.entries || []).filter(function (entry) {
        return entry.method && entry.method.peg_group_id === Number(groupId);
      }).length;
    },

    // ---------------------------------------------------------- 微课
    markCourse(courseId) {
      if (this.data.courses.indexOf(courseId) === -1) {
        this.data.courses.push(courseId);
        this.save();
      }
    },

    // ---------------------------------------------------------- 素材模板
    templates(type) {
      const list = this.data.templates || [];
      return (type ? list.filter(function (tpl) { return tpl.type === type; }) : list).slice();
    },

    getTemplate(id) {
      return (this.data.templates || []).find(function (tpl) {
        return tpl.id === Number(id);
      }) || null;
    },

    createTemplate(payload) {
      const now = new Date().toISOString();
      const tpl = {
        id: this.data.nextId++,
        type: TYPES[payload.type] ? payload.type : "event",
        category_id: payload.category_id == null ? null : Number(payload.category_id),
        name: String(payload.name || "").trim() || "未命名模板",
        fields: payload.fields || [],
        created_at: now,
        updated_at: now,
      };
      this.data.templates.push(tpl);
      this.save();
      return tpl;
    },

    updateTemplate(id, payload) {
      const tpl = this.getTemplate(id);
      if (!tpl) return null;
      if (payload.name != null) tpl.name = String(payload.name).trim() || tpl.name;
      if (payload.type && TYPES[payload.type]) tpl.type = payload.type;
      if (payload.category_id !== undefined) {
        tpl.category_id = payload.category_id == null ? null : Number(payload.category_id);
      }
      if (Array.isArray(payload.fields)) tpl.fields = payload.fields;
      tpl.updated_at = new Date().toISOString();
      this.save();
      return tpl;
    },

    deleteTemplate(id) {
      this.data.templates = (this.data.templates || []).filter(function (tpl) {
        return tpl.id !== Number(id);
      });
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
      localStorage.removeItem(this.storageKey());
      this.data = blankData();
      this.save();
    },

    // 统一备份格式（桌面端/手机端可互导；照片以 base64 data URL 内嵌）
    exportJson() {
      const data = this.data;
      return JSON.stringify(
        {
          app: "MemTrace",
          format: "memtrace-json",
          format_version: 3,
          exported_from: "mobile",
          exported_at: new Date().toISOString(),
          version: 2,
          topics: data.topics || [],
          entries: data.entries || [],
          templateCategories: data.templateCategories || [],
          items: data.items.map(function (it) {
            return Object.assign({ summary: "" }, it);
          }),
          pegGroups: data.pegGroups,
          pegs: data.pegs,
          reviews: data.reviews,
          recodes: data.recodes.map(function (r) {
            return Object.assign({}, r);
          }),
          courses: data.courses,
          templates: data.templates || [],
          settings: data.settings,
        },
        null,
        2
      );
    },

    importJson(text) {
      const parsed = JSON.parse(text);
      if (!parsed || typeof parsed !== "object") {
        throw new Error("文件格式不正确");
      }
      // 兼容旧版手机备份（直接是 data 对象）和桌面端导出（统一格式）
      const src = parsed.data && (Array.isArray(parsed.data.items) || Array.isArray(parsed.data.topics))
        ? parsed.data
        : parsed;
      const hasTopics = Array.isArray(src.topics);
      const items = Array.isArray(src.items) ? src.items : [];
      if (!hasTopics && !items.length) {
        throw new Error("文件格式不正确：缺少主题或条目");
      }

      const pegGroups = Array.isArray(src.pegGroups) ? src.pegGroups : Array.isArray(src.peg_groups) ? src.peg_groups : [];
      const pegs = Array.isArray(src.pegs) ? src.pegs : [];
      const reviews = Array.isArray(src.reviews) ? src.reviews : [];
      const recodes = (Array.isArray(src.recodes) ? src.recodes : []).map(function (r) {
        const out = Object.assign({}, r);
        if (!out.created_at && out.ts) out.created_at = out.ts;
        if (!out.ts && out.created_at) out.ts = out.created_at;
        return out;
      });

      let courses = src.courses;
      if (!Array.isArray(courses)) {
        const cp = src.course_progress;
        courses = Array.isArray(cp)
          ? cp.map(function (c) {
              return c && c.course_id != null ? c.course_id : null;
            }).filter(Boolean)
          : [];
      } else {
        courses = courses.filter(function (c) {
          return typeof c === "string";
        });
      }

      let settings = src.settings;
      if (Array.isArray(settings)) {
        const obj = {};
        settings.forEach(function (s) {
          if (s && s.key != null) obj[String(s.key)] = s.value;
        });
        settings = obj;
      } else if (!settings || typeof settings !== "object") {
        settings = {};
      }

      // 规范化条目：photos 必须是字符串数组（data URL 可直接显示；本地路径在浏览器里不显示但不报错）
      const normItems = items.map(function (it) {
        const out = Object.assign({}, it);
        if (out.details && typeof out.details === "object") {
          if (!Array.isArray(out.details.photos)) {
            if (typeof out.details.photos === "string" && out.details.photos) {
              out.details.photos = [out.details.photos];
            } else {
              out.details.photos = [];
            }
          }
        }
        return out;
      });

      const maxId = normItems.reduce(function (max, it) {
        return Math.max(max, Number(it.id) || 0);
      }, 0);

      this.data = this.normalize({
        topics: hasTopics ? src.topics : [],
        entries: Array.isArray(src.entries) ? src.entries : [],
        templateCategories: Array.isArray(src.templateCategories) ? src.templateCategories : [],
        items: normItems,
        reviews: reviews,
        recodes: recodes,
        pegGroups: pegGroups,
        pegs: pegs,
        courses: courses,
        templates: Array.isArray(src.templates) ? src.templates : [],
        settings: settings,
        nextId: maxId + 1,
      });
      this.save();
      return {
        topics: this.data.topics.length,
        entries: this.data.entries.length,
        items: this.data.items.length,
        reviews: this.data.reviews.length,
        pegGroups: this.data.pegGroups.length,
        courses: this.data.courses.length,
        templates: this.data.templates.length,
      };
    },

    exportCsv() {
      function csvCell(value) {
        const s = String(value == null ? "" : value).replace(/"/g, '""');
        return /[",\n\r]/.test(s) ? '"' + s + '"' : s;
      }
      const rows = [["主题类型", "主题", "条目", "内容", "记忆方法", "状态", "到期时间", "创建时间"]];
      (this.data.topics || []).forEach(function (topic) {
        const meta = TYPES[topic.type];
        const entries = (Store.data.entries || []).filter(function (e) {
          return e.topic_id === topic.id;
        });
        entries.forEach(function (e) {
          const method = METHODS.find(function (m) { return m.key === e.method.type; });
          rows.push([
            (meta && meta.label) || topic.type,
            topic.name,
            e.label,
            e.content,
            method ? method.label : "",
            e.status || "",
            e.due_at || "",
            e.created_at || "",
          ]);
        });
      });
      return "\uFEFF" + rows.map(function (r) { return r.map(csvCell).join(","); }).join("\r\n");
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

  function scheduleEntry(entry, rating) {
    const s = Store.data.settings || {};
    return scheduleLong(entry, rating, s.multiplier);
  }

  function dueItems() {
    const now = Date.now();
    return Store.items()
      .filter((item) => item.status === "training" && item.due_at && Date.parse(item.due_at) <= now)
      .sort((a, b) => Date.parse(a.due_at) - Date.parse(b.due_at));
  }

  // 到期条目：已标记、已进入训练且到期的条目
  function dueEntries() {
    const now = Date.now();
    return (Store.data.entries || [])
      .filter(function (e) {
        return e.marked && e.status === "training" && e.due_at && Date.parse(e.due_at) <= now;
      })
      .sort(function (a, b) {
        return Date.parse(a.due_at) - Date.parse(b.due_at);
      });
  }

  function methodLabel(entry) {
    const m = entry && entry.method ? entry.method : defaultMethod();
    if (m.type === "custom") return m.custom || "自定义方法";
    const found = METHODS.find(function (x) { return x.key === m.type; });
    return found ? found.label : "未设置";
  }

  function methodHint(entry) {
    if (!entry) return "";
    const m = entry.method || defaultMethod();
    const topic = Store.getTopic(entry.topic_id);
    const pieces = [];
    if (m.type === "scene" || m.type === "sequence") {
      const group = m.peg_group_id != null ? Store.getGroup(m.peg_group_id) : null;
      const peg = m.peg_id != null ? Store.getPeg(m.peg_id) : null;
      if (group) pieces.push((m.type === "scene" ? "场景桩" : "序列桩") + "：" + group.name);
      if (peg) pieces.push("桩点：" + peg.label + (peg.description ? "（" + peg.description + "）" : ""));
    } else if (m.type !== "none" && m.type !== "custom") {
      pieces.push(methodLabel(entry));
    } else if (m.type === "custom" && m.custom) {
      pieces.push(m.custom);
    }
    if (m.note) pieces.push(m.note);
    if (!pieces.length && topic && topic.clues.length) pieces.push("线索：" + topic.clues[0]);
    if (!pieces.length) pieces.push("先回忆，再核对答案");
    return pieces.join(" · ");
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
      {
        type: "object",
        title: "三号包装机",
        queue: "long",
        details: {
          title: "三号包装机",
          appearance: "机身右侧一道黄色划痕，启动按钮标签磨掉一半",
          place: "二号车间东侧靠墙，灭火器旁边",
          usage: "封箱用，先按绿色启动，再踩脚踏",
          model: "FX-300，编号 A-07",
          owner: "二车间，操作员老周",
          note: "每月 15 号保养，换耗材要登记",
        },
        clues: ["黄色划痕", "灭火器旁边的机器", "先绿键再脚踏"],
      },
    ];

    const data = blankData();

    // 地点桩示例
    const groupDefs = [
      { kind: "scene", name: "城东工厂 · 客户接待动线", description: "从南门到三层质检室的真实接待路线" },
      { kind: "sequence", name: "设备排查顺序", description: "进水故障排查的固定动作顺序" },
      { kind: "scene", name: "办公区动线", description: "前台 → 工位 → 茶水间" },
    ];
    const groups = groupDefs.map(function (def) {
      const group = {
        id: data.nextId++,
        kind: def.kind,
        name: def.name,
        description: def.description,
        created_at: now.toISOString(),
      };
      data.pegGroups.push(group);
      return group;
    });

    const pegDefs = [
      [groups[0].id, "南门门岗", "进门右手的访客登记处"],
      [groups[0].id, "一层大厅", "蓝色导视牌前"],
      [groups[0].id, "二层会议室", "走廊尽头左转第二间"],
      [groups[0].id, "三层质检室", "右转第二间，门口蓝色地垫"],
      [groups[1].id, "断电挂牌", "第一步，先断电再操作"],
      [groups[1].id, "打开排水阀", "排空积水"],
      [groups[1].id, "检查液位传感器", "最常见故障点"],
      [groups[1].id, "复位试运行", "E03 复位后空载试运行"],
      [groups[2].id, "前台", "快递和访客都在这里"],
      [groups[2].id, "工位区", "靠窗第二排"],
      [groups[2].id, "茶水间", "打印机旁边"],
    ];
    const pegs = pegDefs.map(function (def) {
      const peg = {
        id: data.nextId++,
        group_id: def[0],
        label: def[1],
        description: def[2],
        created_at: now.toISOString(),
      };
      data.pegs.push(peg);
      return peg;
    });

    const bindings = [
      [groups[0].id, pegs[2].id],
      [groups[0].id, pegs[2].id],
      [null, null],
      [groups[1].id, pegs[7].id],
      [groups[0].id, null],
      [groups[2].id, pegs[8].id],
      [groups[0].id, null],
    ];

    items.forEach((payload, index) => {
      const isFuture = index === 5;
      const created = new Date(now.getTime() - (index + 1) * 86400000).toISOString();
      const bind = bindings[index] || [null, null];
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
        peg_group_id: bind[0],
        peg_id: bind[1],
        created_at: created,
        updated_at: created,
      });
    });

    // 过去五周的复习历史，用于能力诊断曲线
    const ratingPool = ["pass", "pass", "pass", "fuzzy", "pass", "fuzzy", "fail", "pass"];
    const tagPool = ["clue_missing", "order_confusion", "scene_mismatch", "weak_encoding"];
    data.items.forEach(function (item, itemIndex) {
      if (itemIndex === 5) return; // 未来条目暂无历史
      for (let k = 0; k < 6; k++) {
        const daysAgo = 2 + k * 6 + (itemIndex % 3);
        if (daysAgo > 35) break;
        const ts = new Date(now.getTime() - daysAgo * 86400000 - (k + 1) * 3600000);
        const rating = ratingPool[(itemIndex + k) % ratingPool.length];
        data.reviews.push({
          id: data.reviews.length + 1,
          item_id: item.id,
          ts: ts.toISOString(),
          mode: "daily",
          rating: rating,
          answer_text: "",
          clue_used: item.clues[0] || "",
          error_tag: rating === "pass" ? null : tagPool[(itemIndex + k) % tagPool.length],
        });
      }
    });

    // 素材模板示例
    data.templates.push(
      {
        id: data.nextId++,
        type: "person",
        name: "客户速记",
        fields: [
          { key: "features", label: "独有特征", placeholder: "例如：右眉有一道浅疤，说话总先清嗓子", hint: "拒绝通用描述。", multiline: true, custom: false },
          { key: "job", label: "职业 / 角色", placeholder: "例如：华东区采购经理", hint: "", multiline: false, custom: false },
          { key: "last_scene", label: "上次见面的场景", placeholder: "例如：城东工厂二层会议室，下午三点", hint: "", multiline: true, custom: false },
          { key: "preference", label: "对方关心 / 偏好", placeholder: "例如：在意交付周期，爱聊钓鱼", hint: "", multiline: false, custom: false },
        ],
        created_at: now.toISOString(),
        updated_at: now.toISOString(),
      },
      {
        id: data.nextId++,
        type: "object",
        name: "设备档案",
        fields: [
          { key: "appearance", label: "外观特征", placeholder: "例如：机身右侧有一道黄色划痕", hint: "写独有特征。", multiline: true, custom: false },
          { key: "place", label: "常见位置", placeholder: "例如：二号车间东侧靠墙", hint: "", multiline: false, custom: false },
          { key: "usage", label: "用途 / 操作方式", placeholder: "例如：封箱用，先按绿色启动再踩脚踏", hint: "", multiline: true, custom: false },
          { key: "model", label: "型号 / 编号", placeholder: "例如：FX-300，编号 A-07", hint: "", multiline: false, custom: false },
          { key: "owner", label: "归属 / 负责人", placeholder: "例如：二车间，操作员老周", hint: "", multiline: false, custom: false },
        ],
        created_at: now.toISOString(),
        updated_at: now.toISOString(),
      }
    );

    return data;
  }

  function seedDemo() {
    Store.data = Store.normalize(demoPayload());
    Store.save();
  }

  global.MT = {
    TYPE_ORDER: TYPE_ORDER,
    TYPES: TYPES,
    FORM_FIELDS: FORM_FIELDS,
    QUEUE_OPTIONS: QUEUE_OPTIONS,
    ERROR_TAGS: ERROR_TAGS,
    RATING_LABELS: RATING_LABELS,
    METHODS: METHODS,
    COURSES: COURSES,
    DIMENSIONS: [
      { key: "person", label: "人物记忆", color: "#5B8DEF" },
      { key: "event", label: "情景事件", color: "#E08A4B" },
      { key: "number", label: "数字事实", color: "#3FAE86" },
      { key: "process", label: "流程记忆", color: "#8B7BEF" },
    ],
    Store: Store,
    schedule: schedule,
    scheduleEntry: scheduleEntry,
    dueItems: dueItems,
    dueEntries: dueEntries,
    methodLabel: methodLabel,
    methodHint: methodHint,
    defaultMethod: defaultMethod,
    formatDue: formatDue,
    answerBlocks: answerBlocks,
    summaryText: summaryText,
    pad: pad,
    todayLabel: todayLabel,
    seedDemo: seedDemo,
  };
})(window);
