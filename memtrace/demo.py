"""示例数据，用于本地体验与演示（python -m memtrace --demo）。"""

from __future__ import annotations

import random
from datetime import datetime, timedelta

from .services import Service


def seed_demo(svc: Service) -> None:
    if svc.db.scalar("SELECT COUNT(*) FROM items"):
        return

    svc.save_profile("Alex", {"person": 67, "event": 50, "number": 50, "process": 50, "space": 50})

    office = svc.create_group("办公室 · 工位区", "scene", "每天都会经过的真实空间")
    factory = svc.create_group("城东工厂 · 客户接待动线", "scene", "从南门到质检室的真实路线")
    seq = svc.create_group("设备进水排查 · 序列桩", "sequence", "按维修顺序排列的五根桩")

    office_pegs = ["前台", "茶水间", "我的工位", "小会议室", "窗边白板"]
    for label in office_pegs:
        svc.add_peg(office, label, "")

    factory_pegs = [
        ("南门", "刷访客码进入"),
        ("1 号仓门口", "左侧堆着蓝色托盘"),
        ("装卸区", "地面有黄色警戒线"),
        ("货梯", "需要门禁卡"),
        ("三层走廊", "尽头有安全出口指示牌"),
        ("质检室", "右转第二间"),
    ]
    factory_peg_ids = [svc.add_peg(factory, label, desc) for label, desc in factory_pegs]
    for label in ["断电并挂牌", "拆下外壳", "检查门封圈", "更换干燥剂", "通电复位测试"]:
        svc.add_peg(seq, label, "")

    svc.create_item(
        type="person",
        title="王海涛",
        summary="A 厂采购经理，在意交付周期",
        details={
            "name": "王海涛",
            "features": "右眉一道浅疤，说话前会先清嗓子",
            "job": "A 厂采购经理",
            "relation": "首批设备项目对接人",
            "last_scene": "城东工厂二层会议室，周二下午三点",
            "preference": "最在意交付周期，爱聊钓鱼",
            "number": "负责 3 条产线",
        },
        clues=["右眉浅疤、开口前清嗓子", "城东工厂二层会议室", "爱聊钓鱼", "负责 3 条产线"],
        peg_group_id=factory,
        peg_id=factory_peg_ids[4],
        queue="long",
    )

    svc.create_item(
        type="person",
        title="林嘉远",
        summary="客户方技术负责人，只喝美式",
        details={
            "name": "林嘉远",
            "features": "黑框眼镜，左手腕戴一只旧机械表",
            "job": "客户方技术负责人",
            "relation": "设备验收签字人",
            "last_scene": "质检室门口，验收当天上午",
            "preference": "只喝美式，不接受加糖",
            "number": "",
        },
        clues=["黑框眼镜、旧机械表", "质检室门口", "只喝美式"],
        peg_group_id=factory,
        peg_id=factory_peg_ids[5],
        queue="long",
    )

    svc.create_item(
        type="event",
        title="A 厂首批交付确认会",
        summary="首批 200 套下周一上午到货；包装改蓝色标签；周五前发报价单",
        details={
            "title": "A 厂首批交付确认会",
            "date": "2026-11-24 周二 15:00",
            "place": "城东工厂二层会议室",
            "people": "采购王经理、技术林嘉远、我",
            "points": "首批 200 套下周一上午到货；包装改蓝色标签",
            "promise": "本周五前发出报价单",
            "conflict": "对方希望提前两天，但产能不足",
            "followup": "周四内部对齐产能",
        },
        clues=["周二下午三点、二层会议室", "王经理说“下周一到货”", "蓝色标签", "周五前发报价单"],
        peg_group_id=factory,
        peg_id=factory_peg_ids[4],
        queue="long",
    )

    svc.create_item(
        type="event",
        title="周会上的报价单争议",
        summary="财务要求拆分包邮价，销售坚持整包报价",
        details={
            "title": "周会上的报价单争议",
            "date": "2026-11-20 周五 10:00",
            "place": "办公室小会议室",
            "people": "老陈、财务小周、我",
            "points": "财务要求拆分包邮价；销售坚持整包报价",
            "promise": "下周一前给出两版报价",
            "conflict": "两版报价口径不一致",
            "followup": "先对齐成本口径",
        },
        clues=["周五上午、小会议室", "老陈拍了下桌子", "两版报价"],
        peg_group_id=office,
        peg_id=svc.list_pegs(office)[3]["id"],
        queue="short",
    )

    svc.create_item(
        type="number",
        title="A 厂首批订单量",
        summary="200 套，下周一上午到货",
        details={"title": "A 厂首批订单量", "value": "200 套", "subject": "A 厂首批交付", "usage": "排产与物流预约"},
        clues=["首批订单", "下周一上午到货", "两条产线一个班次"],
        peg_group_id=factory,
        peg_id=factory_peg_ids[2],
        queue="long",
    )

    svc.create_item(
        type="process",
        title="设备进水故障排查",
        summary="断电挂牌 → 拆外壳 → 查门封圈 → 换干燥剂 → 复位测试",
        details={
            "title": "设备进水故障排查",
            "start": "设备进水报警，面板提示 E03",
            "steps": [
                {"text": "断电并挂牌", "purpose": "防止带电拆机", "pitfall": "忘记挂牌", "precondition": "确认设备编号"},
                {"text": "拆下外壳", "purpose": "暴露内部积水区", "pitfall": "螺丝滑丝", "precondition": "断电完成"},
                {"text": "检查门封圈", "purpose": "确认进水路径", "pitfall": "漏看内侧裂口", "precondition": "外壳已拆"},
                {"text": "更换干燥剂", "purpose": "吸收残余湿气", "pitfall": "未彻底清理积水", "precondition": "封圈检查完成"},
                {"text": "通电复位测试", "purpose": "验证报警是否消除", "pitfall": "未做绝缘检测", "precondition": "干燥剂更换完成"},
            ],
        },
        clues=["起始条件：E03 进水报警", "先断电再拆机", "门封圈是进水路径"],
        peg_group_id=seq,
        queue="long",
    )

    svc.create_item(
        type="space",
        title="城东工厂客户接待路线",
        summary="南门 → 1 号仓 → 装卸区 → 货梯 3 层 → 走廊尽头右转第二间",
        details={
            "title": "城东工厂客户接待路线",
            "landmarks": "南门 → 1 号仓 → 装卸区 → 货梯 → 三层走廊 → 质检室",
            "route_note": "货梯需要门禁卡，质检室在走廊尽头右转第二间",
        },
        clues=["南门刷访客码", "装卸区的黄色警戒线", "货梯需要门禁卡", "右转第二间"],
        peg_group_id=factory,
        queue="long",
    )

    svc.create_item(
        type="object",
        title="三号包装机",
        summary="机身右侧黄色划痕；二号车间东侧靠墙，灭火器旁边；FX-300",
        details={
            "title": "三号包装机",
            "appearance": "机身右侧一道黄色划痕，启动按钮标签磨掉一半",
            "place": "二号车间东侧靠墙，灭火器旁边",
            "usage": "封箱用，先按绿色启动，再踩脚踏",
            "model": "FX-300，编号 A-07",
            "owner": "二车间，操作员老周",
            "note": "每月 15 号保养，换耗材要登记",
        },
        clues=["黄色划痕", "灭火器旁边的机器", "先绿键再脚踏", "FX-300"],
        queue="long",
    )

    svc.create_item(
        type="person",
        title="供应商通讯录（备查）",
        summary="各供应商对接人与电话，仅存档",
        details={"name": "供应商通讯录", "features": "包含 12 家供应商联系人", "job": "", "relation": "", "last_scene": "", "preference": "", "number": ""},
        clues=[],
        queue="none",
    )

    # 历史训练记录，用于能力曲线与错误归因
    items = svc.list_items()
    training = [i for i in items if i["status"] == "training"]
    rng = random.Random(7)
    ratings = ["pass", "pass", "pass", "fuzzy", "fail"]
    errors = ["", "", "", "clue_missing", "scene_mismatch", "order_confusion", "weak_encoding"]
    for week in range(5, -1, -1):
        for _ in range(rng.randint(4, 9)):
            item = rng.choice(training)
            rating = rng.choice(ratings)
            ts = datetime.now() - timedelta(days=week * 7 + rng.randint(0, 5), hours=rng.randint(0, 8))
            tag = "" if rating == "pass" else rng.choice(errors[3:])
            svc.db.execute(
                "INSERT INTO reviews(item_id, ts, mode, rating, answer_text, clue_used, error_tag, seconds) "
                "VALUES (?,?,?,?,?,?,?,?)",
                (item["id"], ts.isoformat(timespec="seconds"), "mixed", rating, "", "", tag, rng.randint(12, 60)),
            )

    for course_id in ["testing-effect", "retrieval-cues"]:
        svc.mark_course_done(course_id)
