globalThis.PROPOSALS = {
  "future": {
    "zh": {
      "title": "HackRadar 参赛雷达",
      "pitch": "帮助独立开发者核对互相矛盾的参赛资格和截止日期，避免误判。",
      "build": "智能体读取两份赛事公告，统一时区，逐条引用原文并标记冲突。",
      "prove": "测试10组公告，至少识别9组冲突，缺少依据时必须暂停判断。",
      "demo": "展示两份矛盾公告、智能体自查纠错、完整轨迹和改进前后得分。"
    },
    "en": {
      "title": "HackRadar",
      "pitch": "Solo developers need help resolving conflicting competition eligibility rules and deadlines across announcements.",
      "build": "An agent compares two announcements, normalizes time zones, cites passages and flags contradictions.",
      "prove": "Detect at least nine of ten seeded conflicts and abstain whenever supporting evidence is missing.",
      "demo": "Show conflicting announcements, agent self-correction, the complete trace and test scores before and after refinement."
    }
  },
  "sentry": {
    "zh": {
      "title": "CI 日志剪刀",
      "pitch": "帮助开发者排查持续集成失败，减少无关日志对智能体诊断的干扰。",
      "build": "对比全量日志与失败步骤日志，向 Sentry 上报真实模型和工具调用跨度及令牌用量。",
      "prove": "测试10次模拟故障，输入令牌减少50%，诊断准确率不降，缺失错误行时拒绝猜测。",
      "demo": "并排展示同一故障的两条 Sentry 调用轨迹、令牌用量和根因判断。"
    },
    "en": {
      "title": "CI Log Shears",
      "pitch": "Developers investigating failed CI runs need agents that can isolate root causes amid irrelevant build output.",
      "build": "Compare full and failure-filtered logs using real Sentry model and tool spans with token counts.",
      "prove": "Across ten synthetic failures, halve input tokens without losing accuracy and abstain when error lines disappear.",
      "demo": "Compare Sentry traces, token counts and diagnoses for the same failure before and after log filtering."
    }
  },
  "web": {
    "zh": {
      "title": "纸箱挑选器",
      "pitch": "帮助小店店主通过浏览器智能体找到能装下商品的最小标准纸箱。",
      "build": "公开网站提供规范化 JSON 描述、浏览器运行时和可旋转尺寸的选箱工具。",
      "prove": "验证12组尺寸，全部选中最小可用纸箱，超大商品必须返回无匹配。",
      "demo": "展示浏览器智能体发现工具、输入商品尺寸、旋转匹配并处理超大商品。"
    },
    "en": {
      "title": "BoxFit",
      "pitch": "Small shop owners need browser agents to find the smallest standard carton that fits their product.",
      "build": "Expose a rotation-aware carton selector through a conforming JSON descriptor, browser runtime and public interface.",
      "prove": "Select the smallest fitting carton across twelve fixtures and return no match for an oversized item.",
      "demo": "Show browser discovery, dimension entry, a successful rotated fit and an oversized item rejection."
    }
  },
  "sglang": {
    "zh": {
      "title": "离线故障手册",
      "pitch": "帮助断网现场的维修人员从设备手册中查找故障代码对应的排查步骤。",
      "build": "用 SGLang 部署开放权重模型，让智能体离线检索一本手册并引用页码。",
      "prove": "断网测试10个已知代码，至少9个页码正确，未知代码必须返回未收录。",
      "demo": "断网启动应用，查询故障代码，核对引用页面，再输入虚构代码。"
    },
    "en": {
      "title": "Faultbook Offline",
      "pitch": "Field technicians without connectivity need troubleshooting instructions for unfamiliar equipment fault codes.",
      "build": "Serve open weights with SGLang and let an offline agent retrieve cited pages from one manual.",
      "prove": "Offline, cite correct pages for nine of ten known codes and reject an invented code.",
      "demo": "Launch offline, query a fault code, inspect the cited page and try an invented code."
    }
  },
  "virtax": {
    "zh": {
      "title": "启动哨兵",
      "pitch": "帮助基础设施开发者定位虚拟机启动卡在哪个阶段，减少手动翻查串口输出。",
      "build": "用 virtax 启动测试虚拟机，让诊断智能体根据串口标记识别最后完成的启动阶段。",
      "prove": "重复启动6次，正确识别全部启动阶段，删除就绪标记后必须报告启动未确认。",
      "demo": "展示正常启动，再移除就绪标记，查看智能体定位的最后阶段和串口证据。"
    },
    "en": {
      "title": "Boot Sentinel",
      "pitch": "Infrastructure developers need to locate stalled VM boot stages without manually scanning serial output.",
      "build": "Boot a test VM with virtax and have an agent identify completed stages from serial markers.",
      "prove": "Classify all six boot fixtures correctly and report unconfirmed readiness when the final marker is missing.",
      "demo": "Show a healthy boot, remove the readiness marker and inspect the last completed stage with serial evidence."
    }
  }
};
