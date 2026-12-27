export default {
  async fetch(request, env) {
    const cors = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET,POST,PATCH,DELETE,OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type,x-paper-log-key",
      "Content-Type": "application/json; charset=utf-8",
    };

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: cors });
    }

    try {
      const url = new URL(request.url);
      const clientKey = request.headers.get("x-paper-log-key") || url.searchParams.get("key");

      // 공유 앱 Worker가 '다른 사람이 공유 일정·하자AS를 바꿨다'고 알려 주는 창구. 공유 앱 전용 키(SHARE_NOTIFY_KEY)로만 받는다.
      if (url.pathname === "/api/push/shared-notify" && request.method === "POST") {
        const key = request.headers.get("x-share-notify-key") || "";
        if (!env.SHARE_NOTIFY_KEY || key !== env.SHARE_NOTIFY_KEY) return json({ ok: false, error: "Unauthorized" }, 401, cors);
        const b = await request.json().catch(() => ({}));
        const s = (v, n) => String(v || "").slice(0, n);
        const result = await sendPushToAll(env, {
          title: s(b.title, 80) || "공유 일정이 바뀌었어요",
          body: s(b.body, 300),
          tag: s(b.tag, 60) || "shared",
          url: b.kind === "as" ? "./?open=as" : "./?tab=calendar",
        });
        return json({ ok: true, sent: result.sent }, 200, cors);
      }

      if (clientKey !== env.SECRET_KEY) {
        return json({
          ok: false,
          error: "Unauthorized",
          hasSecretKey: Boolean(env.SECRET_KEY),
        }, 401, cors);
      }

      if (url.pathname === "/api/test") {
        return json({
          ok: true,
          message: "Paper Log Worker connected (Data Source API)",
          hasNotionToken: Boolean(env.NOTION_TOKEN),
          hasTodoDb: Boolean(env.NOTION_TODO_DB_ID),
          hasScheduleDb: Boolean(env.NOTION_SCHEDULE_DB_ID),
          hasProjectDb: Boolean(env.NOTION_PROJECT_DB_ID),
          hasIncomeDb: Boolean(env.NOTION_INCOME_DB_ID),
          hasExpenseDb: Boolean(env.NOTION_EXPENSE_DB_ID),
          hasDailyLogDb: Boolean(env.NOTION_DAILY_LOG_DB_ID),
          hasMemoDb: Boolean(env.NOTION_MEMO_DB_ID),
          hasBossRecordDb: Boolean(env.NOTION_BOSS_RECORD_DB_ID),
          hasBossThisWeekDb: Boolean(env.NOTION_BOSS_THIS_WEEK_DB_ID),
          hasBossCharacterDb: Boolean(env.NOTION_BOSS_CHARACTER_DB_ID),
          hasBossCrystalDb: Boolean(env.NOTION_BOSS_CRYSTAL_DB_ID),
          hasBossWeekDb: Boolean(env.NOTION_BOSS_WEEK_DB_ID),
          routes: [
            "/api/projects",
            "POST /api/projects",
            "/api/as",
            "POST /api/as",
            "PATCH /api/as",
            "/api/health",
            "POST /api/health",
            "/api/maple-log",
            "/api/calendar",
            "POST /api/content-check",
            "/api/todo",
            "/api/todo/check",
            "/api/schedule",
            "/api/daily",
            "/api/anniversary",
            "/api/memo",
            "/api/boss",
            "/api/widget",
            "POST /api/boss/setup",
            "/api/money",
            "/api/money/income",
            "/api/money/expense",
            "DELETE /api/money/income",
            "DELETE /api/money/expense",
            "POST /api/money/expense/installment",
            "DELETE /api/money/expense/installment",
            "/api/money/expense/search"
          ],
        }, 200, cors);
      }

      if (url.pathname === "/api/projects" && request.method === "POST") {
        const project = await createProject(request, env);
        return json({ ok: true, project }, 200, cors);
      }

      if (url.pathname === "/api/as" && request.method === "GET") {
        const records = await getAsRecords(env);
        return json({ ok: true, records }, 200, cors);
      }

      if (url.pathname === "/api/as" && request.method === "POST") {
        const record = await createAsRecord(request, env);
        return json({ ok: true, record }, 200, cors);
      }

      if (url.pathname === "/api/as" && request.method === "PATCH") {
        const record = await updateAsRecord(request, env);
        return json({ ok: true, record }, 200, cors);
      }

      if (url.pathname === "/api/maple-log" && request.method === "GET") {
        const days = await getMapleLog(env);
        return json({ ok: true, days }, 200, cors);
      }

      if (url.pathname === "/api/health" && request.method === "GET") {
        const records = await getHealthRecords(request, env);
        return json({ ok: true, records }, 200, cors);
      }

      if (url.pathname === "/api/health" && request.method === "POST") {
        const record = await saveHealthRecord(request, env);
        return json({ ok: true, record }, 200, cors);
      }

      if (url.pathname === "/api/projects" && request.method === "GET") {
        const projects = await getProjects(env);
        return json({ ok: true, projects }, 200, cors);
      }

      if (url.pathname === "/api/calendar" && request.method === "GET") {
        const schedules = await getSchedules(request, env);
        const todos = await getTodos(request, env);
        const dailyLogs = await getDailyLogs(request, env);
        return json({ ok: true, schedules, todos, dailyLogs }, 200, cors);
      }

      if (url.pathname === "/api/content-check" && request.method === "POST") {
        const body = await request.json();
        const ids = Array.isArray(body.ids) ? body.ids.filter(Boolean).slice(0, 50) : [];
        const content = await checkPagesHaveContent(env, ids);
        return json({ ok: true, content }, 200, cors);
      }

      if (url.pathname === "/api/todo" && request.method === "GET") {
        const todos = await getTodos(request, env);
        return json({ ok: true, todos }, 200, cors);
      }

      if (url.pathname === "/api/todo" && request.method === "POST") {
        const result = await createTodo(request, env);
        return json({ ok: true, page: result }, 200, cors);
      }

      if (url.pathname === "/api/todo" && request.method === "PATCH") {
        const result = await updateTodo(request, env);
        return json({ ok: true, page: result }, 200, cors);
      }

      if (url.pathname === "/api/todo" && request.method === "DELETE") {
        const result = await deleteCalendarPage(request, env);
        return json({ ok: true, page: result }, 200, cors);
      }

      if (url.pathname === "/api/todo/check" && request.method === "PATCH") {
        const result = await updateTodoCheck(request, env);
        return json({ ok: true, page: result }, 200, cors);
      }

      if (url.pathname === "/api/schedule" && request.method === "GET") {
        const schedules = await getSchedules(request, env);
        return json({ ok: true, schedules }, 200, cors);
      }

      if (url.pathname === "/api/schedule" && request.method === "POST") {
        const result = await createSchedule(request, env);
        return json({ ok: true, page: result }, 200, cors);
      }

      if (url.pathname === "/api/schedule" && request.method === "PATCH") {
        const result = await updateSchedule(request, env);
        return json({ ok: true, page: result }, 200, cors);
      }

      if (url.pathname === "/api/schedule" && request.method === "DELETE") {
        const result = await deleteCalendarPage(request, env);
        return json({ ok: true, page: result }, 200, cors);
      }


      if (url.pathname === "/api/anniversary" && request.method === "GET") {
        const anniversaries = await getHomeAnniversaries(request, env);
        return json({ ok: true, anniversaries }, 200, cors);
      }

      if (url.pathname === "/api/anniversary" && request.method === "POST") {
        const result = await createHomeAnniversary(request, env);
        return json({ ok: true, page: result }, 200, cors);
      }

      if (url.pathname === "/api/anniversary" && request.method === "PATCH") {
        const result = await updateHomeAnniversary(request, env);
        return json({ ok: true, page: result }, 200, cors);
      }

      if (url.pathname === "/api/anniversary" && request.method === "DELETE") {
        const result = await deleteCalendarPage(request, env);
        return json({ ok: true, page: result }, 200, cors);
      }


      if (url.pathname === "/api/daily" && request.method === "GET") {
        const dailyLogs = await getDailyLogs(request, env);
        return json({ ok: true, dailyLogs }, 200, cors);
      }

      if (url.pathname === "/api/daily" && request.method === "POST") {
        const result = await createDailyLog(request, env);
        return json({ ok: true, page: result }, 200, cors);
      }

      if (url.pathname === "/api/daily" && request.method === "PATCH") {
        const result = await updateDailyLog(request, env);
        return json({ ok: true, page: result }, 200, cors);
      }

      if (url.pathname === "/api/daily" && request.method === "DELETE") {
        const result = await deleteCalendarPage(request, env);
        return json({ ok: true, page: result }, 200, cors);
      }

      if (url.pathname === "/api/memo" && request.method === "GET") {
        const memos = await getMemos(request, env);
        return json({ ok: true, memos }, 200, cors);
      }

      if (url.pathname === "/api/memo" && request.method === "POST") {
        const result = await createMemo(request, env);
        return json({ ok: true, page: result }, 200, cors);
      }

      if (url.pathname === "/api/memo" && request.method === "PATCH") {
        const result = await updateMemo(request, env);
        return json({ ok: true, page: result }, 200, cors);
      }

      if (url.pathname === "/api/memo" && request.method === "DELETE") {
        const result = await deleteCalendarPage(request, env);
        return json({ ok: true, page: result }, 200, cors);
      }

      if (url.pathname === "/api/boss" && request.method === "GET") {
        const boss = await getBossData(request, env);
        return json({ ok: true, ...boss }, 200, cors);
      }

      if (url.pathname === "/api/widget/summary" && request.method === "GET") {
        const summary = await getWidgetSummary(request, env);
        return json({ ok: true, ...summary }, 200, cors);
      }

      // 안드로이드 홈 화면 위젯용: 오늘 일정·할 일, 이번 달 가계부, 이번 주 보스를 한 번에 (메이플 외부 조회 없이 빠르게)
      if (url.pathname === "/api/widget" && request.method === "GET") {
        const widget = await getAndroidWidgetData(request, env);
        return json({ ok: true, ...widget }, 200, cors);
      }

      if (url.pathname === "/api/widget/summary.txt" && request.method === "GET") {
        const summary = await getWidgetSummary(request, env);
        const text = formatWidgetSummaryText(summary);
        return new Response(text, { status: 200, headers: { ...cors, "Content-Type": "text/plain; charset=utf-8" } });
      }

      if (url.pathname === "/api/widget/today.txt" && request.method === "GET") {
        const summary = await getWidgetSummary(request, env);
        const text = formatTodayText(summary);
        return new Response(text, { status: 200, headers: { ...cors, "Content-Type": "text/plain; charset=utf-8" } });
      }

      if (url.pathname === "/api/widget/boss.txt" && request.method === "GET") {
        const summary = await getWidgetSummary(request, env);
        const text = formatBossText(summary);
        return new Response(text, { status: 200, headers: { ...cors, "Content-Type": "text/plain; charset=utf-8" } });
      }

      const widgetFieldRoutes = {
        "/api/widget/boss/count.txt": (s) => `${s.boss.bossDoneCount}/${s.boss.bossTotalCount}`,
        "/api/widget/boss/meso.txt": (s) => formatMesoShort(s.boss.expectedMeso),
        "/api/widget/boss/epic.txt": (s) => s.boss.epicSummary,
        "/api/widget/boss/park.txt": (s) => s.boss.parkSummary,
        "/api/widget/boss/week.txt": (s) => s.boss.weekLabel,
        "/api/widget/today/count.txt": (s) => `일정 ${s.today.scheduleCount}건 · 할일 ${s.today.todoCount}건(${s.today.todoDoneCount}완료)`,
        "/api/widget/today/schedule-count.txt": (s) => String(s.today.scheduleCount),
        "/api/widget/today/todo-count.txt": (s) => String(s.today.todoCount),
        "/api/widget/today/todo-done-count.txt": (s) => String(s.today.todoDoneCount),
        "/api/widget/today/list.txt": (s) => s.today.items.filter((it) => !it.canceled).map((it) => it.type === "schedule" ? `${it.time ? it.time + " " : ""}${it.title}` : `${it.done ? "✓ " : "· "}${it.title}`).join(" | ") || "오늘 일정/할 일이 없어요.",
      };
      if (widgetFieldRoutes[url.pathname] && request.method === "GET") {
        const summary = await getWidgetSummary(request, env);
        const text = widgetFieldRoutes[url.pathname](summary);
        return new Response(text, { status: 200, headers: { ...cors, "Content-Type": "text/plain; charset=utf-8" } });
      }

      if (url.pathname === "/api/boss/setup" && request.method === "POST") {
        const result = await saveBossSetup(request, env);
        return json({ ok: true, page: result }, 200, cors);
      }

      if (url.pathname === "/api/boss/weekly-record" && request.method === "POST") {
        const result = await saveBossWeeklyRecord(request, env);
        return json({ ok: true, ...result }, 200, cors);
      }

      if (url.pathname === "/api/boss/character" && request.method === "POST") {
        const result = await createBossCharacter(request, env);
        return json({ ok: true, page: result }, 200, cors);
      }

      if (url.pathname === "/api/maple-ledger" && request.method === "GET") {
        const ledger = await getMapleLedger(env);
        return json({ ok: true, ...ledger }, 200, cors);
      }

      if (url.pathname === "/api/maple-ledger" && request.method === "POST") {
        const item = await createMapleLedgerItem(request, env);
        return json({ ok: true, item }, 200, cors);
      }

      if (url.pathname === "/api/money" && request.method === "GET") {
        const money = await getMoney(request, env);
        return json({ ok: true, ...money }, 200, cors);
      }

      if (url.pathname === "/api/money/income" && request.method === "POST") {
        const result = await createIncome(request, env);
        return json({ ok: true, page: result }, 200, cors);
      }

      if (url.pathname === "/api/money/income" && request.method === "PATCH") {
        const result = await updateIncome(request, env);
        return json({ ok: true, page: result }, 200, cors);
      }

      if (url.pathname === "/api/money/income" && request.method === "DELETE") {
        const result = await deleteMoneyPage(request, env);
        return json({ ok: true, page: result }, 200, cors);
      }

      if (url.pathname === "/api/money/expense" && request.method === "POST") {
        const result = await createExpense(request, env);
        return json({ ok: true, page: result }, 200, cors);
      }

      if (url.pathname === "/api/money/expense" && request.method === "PATCH") {
        const result = await updateExpense(request, env);
        return json({ ok: true, page: result }, 200, cors);
      }

      if (url.pathname === "/api/money/expense" && request.method === "DELETE") {
        const result = await deleteMoneyPage(request, env);
        return json({ ok: true, page: result }, 200, cors);
      }

      if (url.pathname === "/api/money/expense/installment" && request.method === "GET") {
        const records = await getInstallmentGroup(request, env);
        return json({ ok: true, records }, 200, cors);
      }

      if (url.pathname === "/api/money/expense/search" && request.method === "GET") {
        const records = await searchExpenseRecords(request, env);
        return json({ ok: true, records }, 200, cors);
      }

      if (url.pathname === "/api/money/expense/installment" && request.method === "POST") {
        const result = await createInstallmentExpenseGroup(request, env);
        return json({ ok: true, ...result }, 200, cors);
      }

      if (url.pathname === "/api/money/expense/installment" && request.method === "DELETE") {
        const result = await deleteInstallmentGroup(request, env);
        return json({ ok: true, ...result }, 200, cors);
      }

      if (url.pathname === "/api/habits" && request.method === "POST") {
        return json({ ok: true, ...(await saveHabitData(request, env)) }, 200, cors);
      }

      if (url.pathname === "/api/habits/check" && request.method === "POST") {
        return json({ ok: true, ...(await saveHabitCheck(request, env)) }, 200, cors);
      }

      if (url.pathname === "/api/push/config" && request.method === "GET") {
        return json({ ok: true, publicKey: env.VAPID_PUBLIC_KEY || "", enabled: Boolean(env.PUSH_KV && env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY) }, 200, cors);
      }

      if (url.pathname === "/api/push/subscribe" && request.method === "POST") {
        const result = await savePushSubscription(request, env);
        return json({ ok: true, ...result }, 200, cors);
      }

      if (url.pathname === "/api/push/unsubscribe" && request.method === "POST") {
        const result = await removePushSubscription(request, env);
        return json({ ok: true, ...result }, 200, cors);
      }

      if (url.pathname === "/api/push/test" && request.method === "POST") {
        const result = await sendPushTest(request, env);
        return json({ ok: true, ...result }, 200, cors);
      }

      return json({
        ok: false,
        error: "Not found",
        path: url.pathname,
      }, 404, cors);

    } catch (err) {
      return json({
        ok: false,
        error: "Worker crashed",
        message: err.message,
        stack: err.stack,
      }, 500, cors);
    }
  },

  async scheduled(event, env, ctx) {
    ctx.waitUntil(runPushCron(env));
  }
};

function json(data, status, cors) {
  return new Response(JSON.stringify(data), {
    status,
    headers: cors,
  });
}

/* =========================
   속성명 설정
========================= */

function todoProps(env) {
  return {
    title: env.TODO_TITLE_PROP || "할 일 목록",
    date: env.TODO_DATE_PROP || "등록일",
    check: env.TODO_CHECK_PROP || "체크리스트",
    cancel: env.TODO_CANCEL_PROP || "취소",
    memo: env.TODO_MEMO_PROP || "메모",
    project: env.TODO_PROJECT_PROP || "관련 프로젝트",
  };
}

function scheduleProps(env) {
  return {
    title: env.SCHEDULE_TITLE_PROP || "제목",
    date: env.SCHEDULE_DATE_PROP || "날짜",
    category: env.SCHEDULE_CATEGORY_PROP || "카테고리",
    cancel: env.SCHEDULE_CANCEL_PROP || "취소",
    project: env.SCHEDULE_PROJECT_PROP || "프로젝트",
    memo: env.SCHEDULE_MEMO_PROP || "개인 메모",
    // 공유 앱과 같이 쓰는 칸
    shareHidden: env.SCHEDULE_SHARE_HIDDEN_PROP || "공유 안 함",
    shareMemo: env.SCHEDULE_SHARE_MEMO_PROP || "공유 메모",
    shareOwner: env.SCHEDULE_SHARE_OWNER_PROP || "공유 담당자",
  };
}

function projectProps(env) {
  return {
    title: env.PROJECT_TITLE_PROP || "프로젝트 이름",
    status: env.PROJECT_STATUS_PROP || "상태",
  };
}

// 프로젝트 상태 중 '완료' 그룹에 속하는 값. 이 상태의 프로젝트는 입력창 선택 목록에서 숨긴다.
const PROJECT_DONE_STATUSES = new Set(["작업 완료", "업로드 완료", "프로젝트 종료"]);

function incomeProps(env) {
  return {
    title: env.INCOME_TITLE_PROP || "Information",
    date: env.INCOME_DATE_PROP || "날짜",
    amount: env.INCOME_AMOUNT_PROP || "amount",
    subject: env.INCOME_SUBJECT_PROP || "Subject",
    card: env.INCOME_CARD_PROP || "Card",
    memo: env.INCOME_MEMO_PROP || "기타",
  };
}

function expenseProps(env) {
  return {
    title: env.EXPENSE_TITLE_PROP || "Information",
    date: env.EXPENSE_DATE_PROP || "날짜",
    amount: env.EXPENSE_AMOUNT_PROP || "amount",
    subject: env.EXPENSE_SUBJECT_PROP || "Subject",
    card: env.EXPENSE_CARD_PROP || "Card",
    done: env.EXPENSE_DONE_PROP || "입력완료",
    waste: env.EXPENSE_WASTE_PROP || "Waste",
    installmentGroup: env.EXPENSE_INSTALLMENT_PROP || "할부그룹",
    // 공유 지출 (Subject '공유'): 공유 앱·일과기록과 같은 칸
    place: env.EXPENSE_PLACE_PROP || "장소",
    shareKind: env.EXPENSE_SHARE_KIND_PROP || "공유 분류",
    shareOwner: env.EXPENSE_SHARE_OWNER_PROP || "누구 몫",
    sharePayer: env.EXPENSE_SHARE_PAYER_PROP || "공유 담당자",
    shareAuthor: env.EXPENSE_SHARE_AUTHOR_PROP || "공유 작성자",
  };
}

function dailyProps(env) {
  return {
    title: env.DAILY_TITLE_PROP || "제목",
    date: env.DAILY_DATE_PROP || "날짜",
    mood: env.DAILY_MOOD_PROP || "mood",
    text: env.DAILY_TEXT_PROP || "한줄 일기",
  };
}

function bossRecordProps(env) {
  return {
    title: env.BOSS_RECORD_TITLE_PROP || "이름",
    character: env.BOSS_RECORD_CHARACTER_PROP || "Maple",
    boss: env.BOSS_RECORD_BOSS_PROP || "보스",
    bossDuo: env.BOSS_RECORD_BOSS_DUO_PROP || "보스_2인",
    bossOther: env.BOSS_RECORD_BOSS_OTHER_PROP || "보스_기타인원",
    party: env.BOSS_RECORD_PARTY_PROP || "인격",
    total: env.BOSS_RECORD_TOTAL_PROP || "결정석+득템",
    memo: env.BOSS_RECORD_MEMO_PROP || "물욕템 or 메모",
    count: env.BOSS_RECORD_COUNT_PROP || "결정석 갯수",
    week: env.BOSS_RECORD_WEEK_PROP || "Maple Week",
    monthly: env.BOSS_RECORD_MONTHLY_PROP || "월간 달",
  };
}

function bossSetupProps(env) {
  return {
    title: env.BOSS_SETUP_TITLE_PROP || "설정명",
    character: env.BOSS_SETUP_CHARACTER_PROP || "캐릭터",
    crystal: env.BOSS_SETUP_CRYSTAL_PROP || "Boss결정석 251023 Ver2",
    active: env.BOSS_SETUP_ACTIVE_PROP || "활성",
    memo: env.BOSS_SETUP_MEMO_PROP || "메모",
  };
}

function bossCharacterProps(env) {
  return {
    title: env.BOSS_CHARACTER_TITLE_PROP || "제목",
    level: env.BOSS_CHARACTER_LEVEL_PROP || "레벨",
  };
}

async function createBossCharacter(request, env) {
  const body = await request.json();
  const p = bossCharacterProps(env);

  if (!body.name || !String(body.name).trim()) throw new Error("name is required");
  if (!env.NOTION_BOSS_CHARACTER_DB_ID) throw new Error("NOTION_BOSS_CHARACTER_DB_ID is not configured");

  const properties = {
    [p.title]: { title: [{ text: { content: String(body.name).trim() } }] },
  };

  return notionCreatePage(env, env.NOTION_BOSS_CHARACTER_DB_ID, properties);
}

function bossCrystalProps(env) {
  return {
    title: env.BOSS_CRYSTAL_TITLE_PROP || "이름",
    name: env.BOSS_CRYSTAL_NAME_PROP || "제목",
    price: env.BOSS_CRYSTAL_PRICE_PROP || "결정가격",
    clear: env.BOSS_CRYSTAL_CLEAR_PROP || "보스 클리어",
    active: env.BOSS_CRYSTAL_ACTIVE_PROP || "활성",
    applyDate: env.BOSS_CRYSTAL_APPLY_DATE_PROP || "적용일자",
  };
}

function bossWeekProps(env) {
  return {
    title: env.BOSS_WEEK_TITLE_PROP || "이름",
    date: env.BOSS_WEEK_DATE_PROP || "날짜",
    amount: env.BOSS_WEEK_AMOUNT_PROP || "금액",
  };
}

/* =========================
   Notion 공통
========================= */

const NOTION_VERSION = "2025-09-03";

async function notionQuery(env, dataSourceId, body = {}) {
  if (!dataSourceId) {
    throw new Error("Notion data source ID is missing");
  }

  const results = [];
  let hasMore = true;
  let startCursor = undefined;

  while (hasMore) {
    const queryBody = {
      page_size: 100,
      ...body,
    };

    if (startCursor) {
      queryBody.start_cursor = startCursor;
    }

    const res = await fetch(`https://api.notion.com/v1/data_sources/${dataSourceId}/query`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${env.NOTION_TOKEN}`,
        "Notion-Version": NOTION_VERSION,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(queryBody),
    });

    const text = await res.text();

    if (!res.ok) {
      throw new Error(`Notion data source query failed ${res.status}: ${text}`);
    }

    const data = JSON.parse(text);
    results.push(...(data.results || []));

    hasMore = Boolean(data.has_more);
    startCursor = data.next_cursor;
  }

  return { results };
}

async function notionCreatePage(env, dataSourceId, properties, template) {
  const payload = {
    parent: { type: "data_source_id", data_source_id: dataSourceId },
    properties,
  };

  if (template) {
    payload.template = template;
  }

  const res = await fetch("https://api.notion.com/v1/pages", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${env.NOTION_TOKEN}`,
      "Notion-Version": NOTION_VERSION,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  const text = await res.text();

  if (!res.ok) {
    throw new Error(`Notion page create failed ${res.status}: ${text}`);
  }

  return JSON.parse(text);
}

async function notionUpdatePage(env, pageId, properties) {
  const res = await fetch(`https://api.notion.com/v1/pages/${pageId}`, {
    method: "PATCH",
    headers: {
      "Authorization": `Bearer ${env.NOTION_TOKEN}`,
      "Notion-Version": NOTION_VERSION,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ properties }),
  });

  const text = await res.text();

  if (!res.ok) {
    throw new Error(`Notion page update failed ${res.status}: ${text}`);
  }

  return JSON.parse(text);
}

async function notionRetrieveBlock(env, blockId) {
  const res = await fetch(`https://api.notion.com/v1/blocks/${blockId}`, {
    headers: {
      "Authorization": `Bearer ${env.NOTION_TOKEN}`,
      "Notion-Version": NOTION_VERSION,
    },
  });

  if (!res.ok) {
    throw new Error(`Notion block retrieve failed ${res.status}`);
  }

  return res.json();
}

async function checkPagesHaveContent(env, ids) {
  const entries = await Promise.all(
    ids.map(async (id) => {
      try {
        const block = await notionRetrieveBlock(env, id);
        return [id, Boolean(block.has_children)];
      } catch (err) {
        return [id, false];
      }
    })
  );

  return Object.fromEntries(entries);
}

async function notionArchivePage(env, pageId) {
  const res = await fetch(`https://api.notion.com/v1/pages/${pageId}`, {
    method: "PATCH",
    headers: {
      "Authorization": `Bearer ${env.NOTION_TOKEN}`,
      "Notion-Version": NOTION_VERSION,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ archived: true }),
  });

  const text = await res.text();

  if (!res.ok) {
    throw new Error(`Notion page archive failed ${res.status}: ${text}`);
  }

  return JSON.parse(text);
}

/* =========================
   날짜 처리
========================= */

// Notion 날짜 범위 속성(시작~종료)은 on_or_after 필터가 시작일만 기준으로 판단하기 때문에,
// 이전 달에 시작해 이번 달로 넘어오는 일정/할 일이 조회에서 누락된다.
// 조회 하한을 넉넉히 앞당겨 가져온 뒤 expandDateRange에서 실제 from~to로 다시 잘라낸다.
const RANGE_QUERY_LOOKBACK_DAYS = 60;

function subtractDays(dateText, days) {
  const d = toDate(dateText);
  if (!d) return dateText;
  d.setDate(d.getDate() - days);
  return dateKey(d);
}

function makeDateRangeFilter(propertyName, from, to) {
  const filters = [];

  if (from) {
    filters.push({
      property: propertyName,
      date: { on_or_after: from },
    });
  }

  if (to) {
    filters.push({
      property: propertyName,
      date: { on_or_before: to },
    });
  }

  if (!filters.length) return null;
  if (filters.length === 1) return filters[0];
  return { and: filters };
}

function monthRange(monthText) {
  const fallback = new Date();
  const raw = monthText || `${fallback.getFullYear()}-${String(fallback.getMonth() + 1).padStart(2, "0")}`;
  const [y, m] = raw.split("-").map(Number);
  const start = new Date(y, m - 1, 1);
  const end = new Date(y, m, 0);

  return {
    month: `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, "0")}`,
    from: dateKey(start),
    to: dateKey(end),
  };
}

function readDateRange(props, propName) {
  const prop = props?.[propName];
  const start = prop?.date?.start || "";
  const end = prop?.date?.end || "";

  const startInfo = splitNotionDate(start);
  const endInfo = splitNotionDate(end || start);

  return {
    rawStart: start,
    rawEnd: end,
    date: startInfo.date,
    time: startInfo.time,
    endDate: endInfo.date,
    endTime: endInfo.time,
  };
}

function splitNotionDate(value) {
  if (!value) return { date: "", time: "" };
  if (!value.includes("T")) return { date: value, time: "" };
  return { date: value.slice(0, 10), time: value.slice(11, 16) };
}

function toDate(dateText) {
  if (!dateText) return null;
  const d = new Date(`${dateText}T00:00:00`);
  if (Number.isNaN(d.getTime())) return null;
  return d;
}

function dateKey(date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

function expandDateRange(item, from, to) {
  if (!item.date) return [];

  const start = toDate(item.date);
  const end = toDate(item.endDate || item.date);

  if (!start || !end) return [];

  const fromDate = from ? toDate(from) : null;
  const toDateObj = to ? toDate(to) : null;

  const result = [];
  const maxDays = 370;

  let count = 0;
  for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    count += 1;
    if (count > maxDays) break;

    if (fromDate && d < fromDate) continue;
    if (toDateObj && d > toDateObj) continue;

    const currentKey = dateKey(d);

    result.push({
      ...item,
      originalDate: item.date,
      originalEndDate: item.endDate || item.date,
      date: currentKey,
      occurrenceKey: `${item.id}_${currentKey}`,
      isRange: item.date !== (item.endDate || item.date),
    });
  }

  return result;
}

function notionDatePayload(body) {
  const start = body.time ? `${body.date}T${body.time}:00+09:00` : body.date;
  const end = body.endDate
    ? (body.time ? `${body.endDate}T23:59:00+09:00` : body.endDate)
    : undefined;

  return end ? { start, end } : { start };
}

/* =========================
   속성 읽기
========================= */

function readTitle(props, propName) {
  const prop = props?.[propName];

  if (prop?.title) {
    return prop.title.map(t => t.plain_text).join("").trim();
  }

  for (const value of Object.values(props || {})) {
    if (value?.type === "title") {
      return value.title.map(t => t.plain_text).join("").trim();
    }
  }

  return "";
}

function readCheckbox(props, propName) {
  const prop = props?.[propName];
  if (!prop || prop.type !== "checkbox") return false;
  return Boolean(prop.checkbox);
}

function readRichText(props, propName) {
  const arr = props?.[propName]?.rich_text || [];
  return arr.map(t => t.plain_text).join("").trim();
}

function readNumber(props, propName) {
  const prop = props?.[propName];
  if (!prop) return 0;
  if (prop.type === "number") return Number(prop.number || 0);
  if (prop.type === "formula" && prop.formula?.type === "number") return Number(prop.formula.number || 0);
  return 0;
}

function readSelect(props, propName) {
  const prop = props?.[propName];
  if (!prop) return "";

  if (prop.type === "select") return prop.select?.name || "";
  if (prop.type === "multi_select") return (prop.multi_select || []).map(x => x.name).join(", ");
  if (prop.type === "rich_text") return readRichText(props, propName);
  if (prop.type === "formula") {
    const f = prop.formula;
    if (f.type === "string") return f.string || "";
  }

  return "";
}

function readTextLike(props, propName) {
  const prop = props?.[propName];
  if (!prop) return "";

  if (prop.type === "rich_text") return readRichText(props, propName);
  if (prop.type === "select") return prop.select?.name || "";
  if (prop.type === "multi_select") return (prop.multi_select || []).map(x => x.name).join(", ");
  if (prop.type === "formula") {
    const f = prop.formula;
    if (f.type === "string") return f.string || "";
    if (f.type === "number") return String(f.number ?? "");
    if (f.type === "date") return f.date?.start || "";
  }

  return "";
}

function readMultiSelect(props, propName) {
  return (props?.[propName]?.multi_select || []).map(x => x.name);
}

function readRelationIds(props, propName) {
  return (props?.[propName]?.relation || []).map(x => x.id);
}

function relationValue(value) {
  if (!value) return [];
  if (Array.isArray(value)) return value.filter(Boolean).map(id => ({ id }));
  return [{ id: value }];
}

function uniqueByOccurrence(items) {
  const seen = new Set();

  return items.filter(item => {
    const k = item.occurrenceKey || `${item.id}_${item.date}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

/* =========================
   프로젝트 DB
========================= */

// 앱에서 새 프로젝트 만들기: 이름만 넣고 만들며, 상태는 Notion DB 기본값을 따름
async function createProject(request, env) {
  if (!env.NOTION_PROJECT_DB_ID) throw new Error("NOTION_PROJECT_DB_ID가 설정되지 않았습니다.");
  const body = await request.json();
  const title = String(body.title || "").trim();
  if (!title) throw new Error("프로젝트 이름을 입력해 주세요.");
  const p = projectProps(env);
  const page = await notionCreatePage(env, env.NOTION_PROJECT_DB_ID, {
    [p.title]: { title: [{ text: { content: title.slice(0, 200) } }] },
  });
  const props = page?.properties || {};
  const status = props[p.status]?.status?.name || readSelect(props, p.status) || "";
  return { id: page.id, url: page.url, title, status, done: PROJECT_DONE_STATUSES.has(status) };
}

async function getProjects(env) {
  if (!env.NOTION_PROJECT_DB_ID) return [];

  const p = projectProps(env);
  const body = {
    sorts: [{ property: p.title, direction: "ascending" }],
  };

  const notionData = await notionQuery(env, env.NOTION_PROJECT_DB_ID, body);

  return notionData.results.map(page => {
    const props = page.properties || {};
    const status = props[p.status]?.status?.name || readSelect(props, p.status);
    return {
      id: page.id,
      url: page.url,
      title: readTitle(props, p.title) || "이름 없음",
      status,
      done: PROJECT_DONE_STATUSES.has(status),
    };
  });
}

/* =========================
   할 일 DB
========================= */

async function getTodos(request, env) {
  const url = new URL(request.url);
  const from = url.searchParams.get("from");
  const to = url.searchParams.get("to");
  const includeCanceled = url.searchParams.get("includeCanceled") === "true";
  const p = todoProps(env);

  const filter = makeDateRangeFilter(p.date, from ? subtractDays(from, RANGE_QUERY_LOOKBACK_DAYS) : from, to);
  const body = { sorts: [{ property: p.date, direction: "ascending" }] };
  if (filter) body.filter = filter;

  const notionData = await notionQuery(env, env.NOTION_TODO_DB_ID, body);

  const items = notionData.results
    .map(page => {
      const props = page.properties || {};
      const dateInfo = readDateRange(props, p.date);
      const canceled = readCheckbox(props, p.cancel);

      return {
        id: page.id,
        url: page.url,
        type: "todo",
        title: readTitle(props, p.title) || "제목 없음",
        date: dateInfo.date,
        time: dateInfo.time,
        endDate: dateInfo.endDate,
        endTime: dateInfo.endTime,
        done: readCheckbox(props, p.check),
        canceled,
        memo: readRichText(props, p.memo),
        projectIds: readRelationIds(props, p.project),
        color: canceled ? "canceled" : "task",
      };
    })
    .filter(item => includeCanceled || !item.canceled);

  return uniqueByOccurrence(items.flatMap(item => expandDateRange(item, from, to)));
}

async function createTodo(request, env) {
  const body = await request.json();
  const p = todoProps(env);

  if (!body.title) throw new Error("title is required");

  const properties = {
    [p.title]: { title: [{ text: { content: body.title } }] },
    [p.check]: { checkbox: Boolean(body.done) },
  };

  if (body.date) properties[p.date] = { date: notionDatePayload(body) };

  if (body.memo) {
    properties[p.memo] = { rich_text: [{ text: { content: body.memo } }] };
  }

  const projectIds = relationValue(body.projectPageIds || body.projectPageId);
  if (projectIds.length) properties[p.project] = { relation: projectIds };

  const template = getTodoTemplate(env, body);
  return notionCreatePage(env, env.NOTION_TODO_DB_ID, properties, template);
}


async function updateTodo(request, env) {
  const body = await request.json();
  const p = todoProps(env);

  if (!body.id) throw new Error("todo page id is required");

  const properties = {};

  if (body.title !== undefined) properties[p.title] = { title: [{ text: { content: body.title || "제목 없음" } }] };
  if (body.date) properties[p.date] = { date: notionDatePayload(body) };
  if (body.done !== undefined) properties[p.check] = { checkbox: Boolean(body.done) };
  if (body.canceled !== undefined) properties[p.cancel] = { checkbox: Boolean(body.canceled) };
  if (body.memo !== undefined) properties[p.memo] = { rich_text: [{ text: { content: body.memo || "" } }] };

  if (body.projectPageIds !== undefined || body.projectPageId !== undefined) {
    properties[p.project] = { relation: relationValue(body.projectPageIds || body.projectPageId) };
  }

  return notionUpdatePage(env, body.id, properties);
}

function getTodoTemplate(env, body) {
  const category = String(body.category || body.memo || body.subject || "");
  const templateId = category.includes("업무")
    ? env.TODO_WORK_TEMPLATE_ID
    : env.TODO_PERSONAL_TEMPLATE_ID;

  if (!templateId) return null;

  return {
    type: "template_id",
    template_id: templateId,
    timezone: "Asia/Seoul",
  };
}

async function updateTodoCheck(request, env) {
  const body = await request.json();
  const p = todoProps(env);

  if (!body.id) throw new Error("todo page id is required");

  return notionUpdatePage(env, body.id, {
    [p.check]: { checkbox: Boolean(body.done) },
  });
}

/* =========================
   일정 DB
========================= */

async function getSchedules(request, env) {
  const url = new URL(request.url);
  const from = url.searchParams.get("from");
  const to = url.searchParams.get("to");
  const includeCanceled = url.searchParams.get("includeCanceled") === "true";
  const p = scheduleProps(env);

  const filter = makeDateRangeFilter(p.date, from ? subtractDays(from, RANGE_QUERY_LOOKBACK_DAYS) : from, to);
  const body = { sorts: [{ property: p.date, direction: "ascending" }] };
  if (filter) body.filter = filter;

  const notionData = await notionQuery(env, env.NOTION_SCHEDULE_DB_ID, body);

  const items = notionData.results
    .map(page => {
      const props = page.properties || {};
      const dateInfo = readDateRange(props, p.date);
      const category = readSelect(props, p.category);
      const canceled = readCheckbox(props, p.cancel);

      return {
        id: page.id,
        url: page.url,
        type: "schedule",
        title: readTitle(props, p.title) || "제목 없음",
        date: dateInfo.date,
        time: dateInfo.time,
        endDate: dateInfo.endDate,
        endTime: dateInfo.endTime,
        category,
        subject: category || "일정",
        canceled,
        memoTags: readMultiSelect(props, p.memo),
        projectIds: readRelationIds(props, p.project),
        shareHidden: readCheckbox(props, p.shareHidden),
        shareMemo: readRichText(props, p.shareMemo),
        shareOwner: readSelect(props, p.shareOwner),
        shareKind: readSelect(props, asProps(env).kind),
        color: canceled ? "canceled" : scheduleColor(category),
      };
    })
    .filter(item => item.shareKind !== AS_KIND || asIsVisit(item.title))
    .filter(item => includeCanceled || !item.canceled)
    .filter(item => item.category !== HOME_ANNIV_CATEGORY);

  return uniqueByOccurrence(items.flatMap(item => expandDateRange(item, from, to)));
}

/* =========================
   하자·AS 기록 (공유 앱과 같은 일정 DB, '공유 분류' = 하자·AS)
========================= */

const AS_KIND = "하자·AS";
// 제목 앞 [상태]에 '방문'이나 '예정'이 있으면 방문 일정: 하자·AS 목록 말고 일정에도 보여 준다
function asIsVisit(title) {
  const m = String(title || "").match(/^\s*\[([^\]]*)\]/);
  return !!m && /방문|예정/.test(m[1]);
}
function asProps(env) {
  return {
    kind: env.SHARE_KIND_PROP || "공유 분류",
    memo: env.SHARE_MEMO_PROP || "공유 메모",
  };
}

function mapAsPage(page, env) {
  const p = scheduleProps(env);
  const a = asProps(env);
  const props = page.properties || {};
  const d = readDateRange(props, p.date);
  return {
    id: page.id,
    url: page.url,
    title: readTitle(props, p.title) || "제목 없음",
    date: d.date,
    time: d.time,
    endDate: d.endDate && d.endDate !== d.date ? d.endDate : "",
    memo: readRichText(props, a.memo),
    canceled: readCheckbox(props, p.cancel),
  };
}

async function getAsRecords(env) {
  const p = scheduleProps(env);
  const a = asProps(env);
  try {
    const data = await notionQuery(env, env.NOTION_SCHEDULE_DB_ID, {
      filter: { property: a.kind, select: { equals: AS_KIND } },
      sorts: [{ property: p.date, direction: "descending" }],
    });
    return (data.results || []).map(page => mapAsPage(page, env)).filter(x => !x.canceled);
  } catch (err) {
    // 아직 '공유 분류' 속성이 없으면 기록도 없다
    console.warn("AS query failed:", err.message);
    return [];
  }
}

function asFields(body, env, create) {
  const p = scheduleProps(env);
  const a = asProps(env);
  const out = {};
  if (create || body.title !== undefined) {
    const title = String(body.title || "").trim().slice(0, 200);
    if (!title) throw new Error("제목을 입력해 주세요.");
    out[p.title] = { title: [{ text: { content: title } }] };
  }
  if (create || body.date !== undefined) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(body.date || "")) throw new Error("날짜를 확인해 주세요.");
    out[p.date] = { date: notionDatePayload({ date: body.date, time: /^\d{2}:\d{2}$/.test(body.time || "") ? body.time : "" }) };
  }
  if (create || body.memo !== undefined) {
    const memo = String(body.memo || "").replace(/\r\n/g, "\n").trim().slice(0, 2000);
    out[a.memo] = { rich_text: memo ? [{ text: { content: memo } }] : [] };
  }
  if (create) out[a.kind] = { select: { name: AS_KIND } };
  return out;
}

async function createAsRecord(request, env) {
  const body = await request.json();
  const page = await notionCreatePage(env, env.NOTION_SCHEDULE_DB_ID, asFields(body, env, true));
  return mapAsPage(page, env);
}

async function updateAsRecord(request, env) {
  const body = await request.json();
  if (!body.id) throw new Error("id is required");
  const page = await notionUpdatePage(env, body.id, asFields(body, env, false));
  return mapAsPage(page, env);
}

/* =========================
   건강 기록 (몸무게·운동, 하루 한 장)
========================= */

function healthProps(env) {
  return {
    title: env.HEALTH_TITLE_PROP || "제목",
    date: env.HEALTH_DATE_PROP || "날짜",
    weight: env.HEALTH_WEIGHT_PROP || "몸무게",
    exercise: env.HEALTH_EXERCISE_PROP || "운동",
    types: env.HEALTH_TYPES_PROP || "운동 종류",
    memo: env.HEALTH_MEMO_PROP || "메모",
  };
}

function mapHealthPage(page, env) {
  const h = healthProps(env);
  const props = page.properties || {};
  const w = readNumber(props, h.weight);
  return {
    id: page.id,
    date: readDateRange(props, h.date).date,
    weight: typeof w === "number" && w > 0 ? w : null,
    exercise: readCheckbox(props, h.exercise),
    types: readMultiSelect(props, h.types),
    memo: readRichText(props, h.memo),
  };
}

/* =========================
   메이플 기록장 지난 기록·사냥 기록 (읽기 전용)
   - 메이플 기록장(PC 프로그램)이 'Maple 지난 기록' 표에 하루 한 장씩 그날 기록 JSON을 덮어쓴다.
   - 여기서는 날짜 내림차순으로 그대로 돌려준다.
========================= */
async function getMapleLog(env) {
  if (!env.NOTION_MAPLE_HW_DB_ID) throw new Error("NOTION_MAPLE_HW_DB_ID is not configured");
  const data = await notionQuery(env, env.NOTION_MAPLE_HW_DB_ID, {});
  const out = [];
  for (const page of data.results || []) {
    const props = page.properties || {};
    const raw = (props["데이터"]?.rich_text || []).map(t => t.plain_text || "").join("");
    let rec = null;
    try { rec = JSON.parse(raw); } catch { rec = null; }
    if (!rec || typeof rec !== "object" || !/^\d{4}-\d{2}-\d{2}$/.test(rec.date || "")) continue;
    out.push({ date: rec.date, rows: Array.isArray(rec.rows) ? rec.rows : [], hunts: Array.isArray(rec.hunts) ? rec.hunts : [], updatedAt: props["갱신"]?.date?.start || page.last_edited_time || "" });
  }
  out.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  return out;
}

async function getHealthRecords(request, env) {
  if (!env.NOTION_HEALTH_DB_ID) throw new Error("NOTION_HEALTH_DB_ID is not configured");
  const h = healthProps(env);
  const url = new URL(request.url);
  const isDate = v => /^\d{4}-\d{2}-\d{2}$/.test(v || "");
  const now = new Date(Date.now() + 9 * 3600 * 1000);
  const to = isDate(url.searchParams.get("to")) ? url.searchParams.get("to") : now.toISOString().slice(0, 10);
  const fromDefault = new Date(now.getTime() - 120 * 86400000).toISOString().slice(0, 10);
  const from = isDate(url.searchParams.get("from")) ? url.searchParams.get("from") : fromDefault;
  const data = await notionQuery(env, env.NOTION_HEALTH_DB_ID, {
    filter: { and: [
      { property: h.date, date: { on_or_after: from } },
      { property: h.date, date: { on_or_before: to } },
    ] },
    sorts: [{ property: h.date, direction: "ascending" }],
  });
  return (data.results || []).map(page => mapHealthPage(page, env)).filter(r => r.date);
}

async function saveHealthRecord(request, env) {
  if (!env.NOTION_HEALTH_DB_ID) throw new Error("NOTION_HEALTH_DB_ID is not configured");
  const h = healthProps(env);
  const body = await request.json();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(body.date || "")) throw new Error("날짜를 확인해 주세요.");
  const weight = body.weight === null || body.weight === "" || body.weight === undefined ? null : Number(body.weight);
  if (weight !== null && !(weight > 0 && weight < 500)) throw new Error("몸무게를 확인해 주세요.");
  const types = Array.isArray(body.types)
    ? [...new Set(body.types.map(t => String(t || "").replace(/,/g, " ").trim().slice(0, 40)).filter(Boolean))].slice(0, 12)
    : [];
  const memo = String(body.memo || "").replace(/\r\n/g, "\n").trim().slice(0, 2000);
  const properties = {
    [h.title]: { title: [{ text: { content: body.date } }] },
    [h.date]: { date: { start: body.date } },
    [h.weight]: { number: weight },
    [h.exercise]: { checkbox: Boolean(body.exercise) || types.length > 0 },
    [h.types]: { multi_select: types.map(name => ({ name })) },
    [h.memo]: { rich_text: memo ? [{ text: { content: memo } }] : [] },
  };
  // 같은 날짜 기록이 있으면 그 장을 고치고, 없으면 새로 만든다
  const found = await notionQuery(env, env.NOTION_HEALTH_DB_ID, {
    filter: { property: h.date, date: { equals: body.date } },
    page_size: 10,
  });
  const existing = (found.results || [])[0];
  const empty = weight === null && !properties[h.exercise].checkbox && !memo;
  if (existing && empty) {
    await notionArchivePage(env, existing.id);
    return { id: null, date: body.date, weight: null, exercise: false, types: [], memo: "", deleted: true };
  }
  if (!existing && empty) return { id: null, date: body.date, weight: null, exercise: false, types: [], memo: "" };
  const page = existing
    ? await notionUpdatePage(env, existing.id, properties)
    : await notionCreatePage(env, env.NOTION_HEALTH_DB_ID, properties);
  return mapHealthPage(page, env);
}

async function createSchedule(request, env) {
  const body = await request.json();
  const p = scheduleProps(env);

  if (!body.title) throw new Error("title is required");
  if (!body.date) throw new Error("date is required");

  const properties = {
    [p.title]: { title: [{ text: { content: body.title } }] },
    [p.date]: { date: notionDatePayload(body) },
  };

  if (body.category) properties[p.category] = { select: { name: body.category } };

  const projectIds = relationValue(body.projectPageIds || body.projectPageId);
  if (projectIds.length) properties[p.project] = { relation: projectIds };

  if (Array.isArray(body.memoTags) && body.memoTags.length) {
    properties[p.memo] = { multi_select: body.memoTags.map(name => ({ name })) };
  }
  if (body.shareHidden) properties[p.shareHidden] = { checkbox: true };

  return notionCreatePage(env, env.NOTION_SCHEDULE_DB_ID, properties);
}


async function updateSchedule(request, env) {
  const body = await request.json();
  const p = scheduleProps(env);

  if (!body.id) throw new Error("schedule page id is required");

  const properties = {};

  if (body.title !== undefined) properties[p.title] = { title: [{ text: { content: body.title || "제목 없음" } }] };
  if (body.date) properties[p.date] = { date: notionDatePayload(body) };
  if (body.category !== undefined) properties[p.category] = body.category ? { select: { name: body.category } } : { select: null };
  if (body.canceled !== undefined) properties[p.cancel] = { checkbox: Boolean(body.canceled) };
  if (body.shareHidden !== undefined) properties[p.shareHidden] = { checkbox: Boolean(body.shareHidden) };

  if (body.memoTags !== undefined) {
    properties[p.memo] = { multi_select: Array.isArray(body.memoTags) ? body.memoTags.filter(Boolean).map(name => ({ name })) : [] };
  }

  if (body.projectPageIds !== undefined || body.projectPageId !== undefined) {
    properties[p.project] = { relation: relationValue(body.projectPageIds || body.projectPageId) };
  }

  return notionUpdatePage(env, body.id, properties);
}

async function deleteCalendarPage(request, env) {
  const body = await request.json();

  if (!body.id) throw new Error("calendar page id is required");

  return notionArchivePage(env, body.id);
}

function scheduleColor(category) {
  if (category === "약속") return "meeting";
  if (category === "개인일정") return "personal";
  if (category === "개인") return "personal";
  if (category === "업무일정") return "work";
  if (category === "업무") return "work";
  return "work";
}


/* =========================
   기념일 (Home, Schedule DB 재사용)
   - 일정 DB의 카테고리를 "Home"으로 지정해 저장하고, 일반 일정 조회(getSchedules)에서는 제외한다.
   - D-day 여부/마일스톤/매년반복 여부는 별도 속성 없이 "개인 메모"(multi_select) 태그로 인코딩한다.
     예: dday 타입 -> ["dday","ms100","ms300"], 반복 안 함 -> ["norepeat"]
========================= */

const HOME_ANNIV_CATEGORY = "Home";

function homeAnnivTagsFromBody(body) {
  if (body.type === "dday") {
    const milestones = Array.isArray(body.milestones) && body.milestones.length
      ? body.milestones
      : [100, 200, 300, 500, 1000, 2000];
    return ["dday", ...milestones.map(n => `ms${n}`)];
  }
  const tags = [];
  if (body.repeat === false) tags.push("norepeat");
  return tags;
}

function parseHomeAnnivTags(tags) {
  if (tags.includes("dday")) {
    const milestones = tags
      .filter(t => /^ms\d+$/.test(t))
      .map(t => Number(t.slice(2)))
      .sort((a, b) => a - b);
    return { type: "dday", milestones: milestones.length ? milestones : [100, 200, 300, 500, 1000, 2000] };
  }
  return { type: "date", repeat: !tags.includes("norepeat") };
}

async function getHomeAnniversaries(request, env) {
  const p = scheduleProps(env);
  const body = {
    sorts: [{ property: p.date, direction: "ascending" }],
  };

  const notionData = await notionQuery(env, env.NOTION_SCHEDULE_DB_ID, body);

  return notionData.results
    .filter(page => readSelect(page.properties || {}, p.category) === HOME_ANNIV_CATEGORY)
    .map(page => {
      const props = page.properties || {};
      const dateInfo = readDateRange(props, p.date);
      const tags = readMultiSelect(props, p.memo);
      const parsed = parseHomeAnnivTags(tags);
      const name = readTitle(props, p.title) || "기념일";

      if (parsed.type === "dday") {
        return { id: page.id, url: page.url, name, type: "dday", startDate: dateInfo.date, milestones: parsed.milestones };
      }
      return { id: page.id, url: page.url, name, type: "date", date: dateInfo.date, repeat: parsed.repeat };
    })
    .filter(item => (item.type === "dday" ? item.startDate : item.date));
}

async function createHomeAnniversary(request, env) {
  const body = await request.json();
  const p = scheduleProps(env);

  if (!body.name) throw new Error("name is required");
  const dateValue = body.type === "dday" ? body.startDate : body.date;
  if (!dateValue) throw new Error("date is required");

  const properties = {
    [p.title]: { title: [{ text: { content: body.name } }] },
    [p.date]: { date: { start: dateValue } },
    [p.category]: { select: { name: HOME_ANNIV_CATEGORY } },
    [p.memo]: { multi_select: homeAnnivTagsFromBody(body).map(name => ({ name })) },
  };

  return notionCreatePage(env, env.NOTION_SCHEDULE_DB_ID, properties);
}

async function updateHomeAnniversary(request, env) {
  const body = await request.json();
  const p = scheduleProps(env);

  if (!body.id) throw new Error("anniversary page id is required");

  const properties = {
    [p.category]: { select: { name: HOME_ANNIV_CATEGORY } },
  };

  if (body.name !== undefined) properties[p.title] = { title: [{ text: { content: body.name || "기념일" } }] };

  const dateValue = body.type === "dday" ? body.startDate : body.date;
  if (dateValue) properties[p.date] = { date: { start: dateValue } };

  if (body.type !== undefined) {
    properties[p.memo] = { multi_select: homeAnnivTagsFromBody(body).map(name => ({ name })) };
  }

  return notionUpdatePage(env, body.id, properties);
}


/* =========================
   Daily Mood DB
========================= */

async function getDailyLogs(request, env) {
  if (!env.NOTION_DAILY_LOG_DB_ID) return [];

  const url = new URL(request.url);
  const from = url.searchParams.get("from");
  const to = url.searchParams.get("to");
  const p = dailyProps(env);

  const filter = makeDateRangeFilter(p.date, from, to);
  const body = { sorts: [{ property: p.date, direction: "ascending" }] };
  if (filter) body.filter = filter;

  const notionData = await notionQuery(env, env.NOTION_DAILY_LOG_DB_ID, body);

  return notionData.results.map(page => {
    const props = page.properties || {};
    const dateInfo = readDateRange(props, p.date);

    return {
      id: page.id,
      url: page.url,
      type: "daily",
      title: readTitle(props, p.title) || "하루 기록",
      date: dateInfo.date,
      mood: readSelect(props, p.mood),
      text: readRichText(props, p.text),
    };
  }).filter(item => item.date);
}

async function createDailyLog(request, env) {
  const body = await request.json();
  const p = dailyProps(env);

  if (!body.date) throw new Error("date is required");

  const properties = {
    [p.title]: { title: [{ text: { content: body.title || `${body.date} 하루 기록` } }] },
    [p.date]: { date: { start: body.date } },
  };

  if (body.mood) properties[p.mood] = { select: { name: body.mood } };
  if (body.text !== undefined) properties[p.text] = { rich_text: [{ text: { content: body.text || "" } }] };

  return notionCreatePage(env, env.NOTION_DAILY_LOG_DB_ID, properties);
}

async function updateDailyLog(request, env) {
  const body = await request.json();
  const p = dailyProps(env);

  if (!body.id) throw new Error("daily page id is required");

  const properties = {};

  if (body.title !== undefined) properties[p.title] = { title: [{ text: { content: body.title || "하루 기록" } }] };
  if (body.date) properties[p.date] = { date: { start: body.date } };
  if (body.mood !== undefined) properties[p.mood] = body.mood ? { select: { name: body.mood } } : { select: null };
  if (body.text !== undefined) properties[p.text] = { rich_text: [{ text: { content: body.text || "" } }] };

  return notionUpdatePage(env, body.id, properties);
}


/* =========================
   메모 DB (전용, 날짜별 메모)
========================= */

const MEMO_CATEGORIES = ["일반", "업무", "개인", "아이디어", "중요"];

function memoProps(env) {
  return {
    title: env.MEMO_TITLE_PROP || "제목",
    date: env.MEMO_DATE_PROP || "날짜",
    text: env.MEMO_TEXT_PROP || "내용",
    category: env.MEMO_CATEGORY_PROP || "분류",
  };
}

async function getMemos(request, env) {
  if (!env.NOTION_MEMO_DB_ID) return [];

  const url = new URL(request.url);
  const from = url.searchParams.get("from");
  const to = url.searchParams.get("to");
  const p = memoProps(env);

  const filter = makeDateRangeFilter(p.date, from, to);
  const body = { sorts: [{ property: p.date, direction: "descending" }] };
  if (filter) body.filter = filter;

  const notionData = await notionQuery(env, env.NOTION_MEMO_DB_ID, body);

  return notionData.results
    .map(page => {
      const props = page.properties || {};
      const dateInfo = readDateRange(props, p.date);

      return {
        id: page.id,
        url: page.url,
        date: dateInfo.date,
        text: readRichText(props, p.text),
        category: readSelect(props, p.category) || "일반",
      };
    })
    .filter(item => item.date);
}

async function createMemo(request, env) {
  const body = await request.json();
  const p = memoProps(env);

  if (!body.date) throw new Error("date is required");

  const text = typeof body.text === "string" ? body.text : "";
  const category = String(body.category || "일반").trim() || "일반";

  const properties = {
    [p.title]: { title: [{ text: { content: text.slice(0, 80) || "메모" } }] },
    [p.date]: { date: { start: body.date } },
    [p.text]: { rich_text: [{ text: { content: text } }] },
    [p.category]: { select: { name: category } },
  };

  return notionCreatePage(env, env.NOTION_MEMO_DB_ID, properties);
}

async function updateMemo(request, env) {
  const body = await request.json();
  const p = memoProps(env);

  if (!body.id) throw new Error("memo page id is required");

  const properties = {};

  if (body.date) properties[p.date] = { date: { start: body.date } };
  if (body.text !== undefined) {
    const text = body.text || "";
    properties[p.text] = { rich_text: [{ text: { content: text } }] };
    properties[p.title] = { title: [{ text: { content: text.slice(0, 80) || "메모" } }] };
  }
  if (body.category !== undefined) {
    const category = String(body.category || "일반").trim() || "일반";
    properties[p.category] = { select: { name: category } };
  }

  return notionUpdatePage(env, body.id, properties);
}


/* =========================
   Maple Boss DB
========================= */

async function safeBossQuery(env, databaseId, body = {}) {
  if (!databaseId) return { results: [] };

  try {
    return await notionQuery(env, databaseId, body);
  } catch (err) {
    console.warn("Boss query failed:", err.message);
    return { results: [] };
  }
}

/* =========================
   메소 가계부 (Maple Ledger)
========================= */

const MAPLE_LEDGER_KINDS = ["스펙업", "치장", "쌀먹"];

function mapleLedgerProps(env) {
  return {
    title: env.MAPLE_LEDGER_TITLE_PROP || "제목",
    date: env.MAPLE_LEDGER_DATE_PROP || "날짜",
    meso: env.MAPLE_LEDGER_MESO_PROP || "메소",
    eok: env.MAPLE_LEDGER_EOK_PROP || "메소(간소화)",
    kind: env.MAPLE_LEDGER_KIND_PROP || "구분",
    character: env.MAPLE_LEDGER_CHARACTER_PROP || "캐릭터",
    total: env.MAPLE_LEDGER_TOTAL_PROP || "Maple",
  };
}

function mapleLedgerPageToItem(page, p) {
  const props = page.properties || {};
  const meso = readNumber(props, p.meso);
  const eok = readNumber(props, p.eok);
  return {
    id: page.id,
    url: page.url,
    title: readTitle(props, p.title) || "(제목 없음)",
    date: readNumber(props, p.date), // YYMMDD 숫자
    meso: meso || Math.round(eok * 100000000),
    kind: readSelect(props, p.kind),
    characterIds: readRelationIds(props, p.character),
  };
}

async function getMapleLedger(env) {
  if (!env.NOTION_MAPLE_LEDGER_DB_ID) throw new Error("NOTION_MAPLE_LEDGER_DB_ID is not configured");
  const p = mapleLedgerProps(env);
  const characterProps = bossCharacterProps(env);

  const [ledgerData, characterData] = await Promise.all([
    notionQuery(env, env.NOTION_MAPLE_LEDGER_DB_ID, {
      sorts: [{ property: p.date, direction: "descending" }],
    }),
    safeBossQuery(env, env.NOTION_BOSS_CHARACTER_DB_ID),
  ]);

  const items = (ledgerData.results || []).map(page => mapleLedgerPageToItem(page, p));
  const characters = (characterData.results || []).map(page => ({
    id: page.id,
    name: readTitle(page.properties || {}, characterProps.title) || "캐릭터",
  }));

  return { items, characters, kinds: MAPLE_LEDGER_KINDS };
}

async function createMapleLedgerItem(request, env) {
  if (!env.NOTION_MAPLE_LEDGER_DB_ID) throw new Error("NOTION_MAPLE_LEDGER_DB_ID is not configured");
  const body = await request.json();
  const p = mapleLedgerProps(env);

  const title = String(body.title || "").trim();
  if (!title) throw new Error("title is required");

  const meso = Math.round(Number(body.meso));
  if (!Number.isFinite(meso) || meso <= 0) throw new Error("meso must be a positive number");

  // 날짜: "YYYY-MM-DD" 또는 YYMMDD → 노션에는 YYMMDD 숫자로 저장
  const dateDigits = String(body.date || "").replace(/\D/g, "");
  const yymmdd = Number(dateDigits.length === 8 ? dateDigits.slice(2) : dateDigits);
  if (!(dateDigits.length === 8 || dateDigits.length === 6) || !Number.isFinite(yymmdd)) {
    throw new Error("date must be YYYY-MM-DD");
  }

  const properties = {
    [p.title]: { title: [{ text: { content: title } }] },
    [p.date]: { number: yymmdd },
    [p.meso]: { number: meso },
    [p.eok]: { number: Math.round(meso / 1000000) / 100 },
  };

  if (MAPLE_LEDGER_KINDS.includes(body.kind)) {
    properties[p.kind] = { select: { name: body.kind } };
  }
  if (body.characterId && isValidNotionPageId(body.characterId)) {
    properties[p.character] = { relation: relationValue(body.characterId) };
  }
  if (env.MAPLE_LEDGER_TOTAL_PAGE_ID) {
    properties[p.total] = { relation: relationValue(env.MAPLE_LEDGER_TOTAL_PAGE_ID) };
  }

  const page = await notionCreatePage(env, env.NOTION_MAPLE_LEDGER_DB_ID, properties);
  return mapleLedgerPageToItem(page, p);
}

function bossTitleFallback(props, primary, secondary) {
  return readTitle(props, primary) || readSelect(props, secondary) || readRichText(props, secondary) || readTitle(props, secondary) || "";
}

function isValidNotionPageId(id) {
  return /^[0-9a-f]{32}$/i.test(String(id || "").replace(/-/g, ""));
}

function isHiddenBossCharacterName(name) {
  const n = String(name || "").replace(/\s/g, "");
  return n.includes("총하빙") || n.includes("쌀먹");
}

async function saveBossSetup(request, env) {
  const body = await request.json();
  const p = bossSetupProps(env);
  const characterProps = bossCharacterProps(env);

  if (!body.characterId) throw new Error("characterId is required");
  if (!isValidNotionPageId(body.characterId)) {
    throw new Error("characterId must be a Notion page id. Reload boss characters from Notion first.");
  }

  const bossIds = Array.isArray(body.bossIds) ? body.bossIds.filter(isValidNotionPageId) : [];

  let characterName = body.characterName || "";
  if (!characterName && env.NOTION_BOSS_CHARACTER_DB_ID) {
    const characterData = await safeBossQuery(env, env.NOTION_BOSS_CHARACTER_DB_ID);
    const characterPage = (characterData.results || []).find(page => page.id === body.characterId);
    if (characterPage) characterName = readTitle(characterPage.properties || {}, characterProps.title);
  }

  const title = body.title || `${characterName || "캐릭터"} 기본 보스`;
  const properties = {
    [p.title]: { title: [{ text: { content: title } }] },
    [p.character]: { relation: relationValue(body.characterId) },
    [p.crystal]: { relation: relationValue(bossIds) },
  };

  if (p.active) properties[p.active] = { checkbox: body.active !== false };
  if (p.memo && body.memo !== undefined) {
    properties[p.memo] = { rich_text: [{ text: { content: body.memo || "" } }] };
  }

  const setupData = await safeBossQuery(env, env.NOTION_BOSS_THIS_WEEK_DB_ID);
  const existing = (setupData.results || []).find(page => {
    const ids = readRelationIds(page.properties || {}, p.character);
    return ids.includes(body.characterId);
  });

  if (existing) {
    return notionUpdatePage(env, existing.id, properties);
  }

  return notionCreatePage(env, env.NOTION_BOSS_THIS_WEEK_DB_ID, properties);
}

function bossCycleByName(name) {
  return String(name || "").includes("검은 마법사") ? "monthly" : "weekly";
}

function makeBossFamilyName(name) {
  const raw = String(name || "").trim();
  if (raw.includes("유피테르")) return "유피테르";
  if (raw.includes("찬란한 흉성") || raw.includes("찬란한흉성")) return "찬란한 흉성";
  if (raw.includes("카링")) return "카링";
  const known = [
    "검은 마법사",
    "최초의 대적자",
    "감시자 칼로스",
    "가디언 엔젤 슬라임",
    "선택받은 세렌",
    "진 힐라",
    "파풀라투스",
    "블러디 퀸",
    "시그너스",
    "핑크빈",
    "발드릭스",
    "카링",
    "림보",
    "스우",
    "데미안",
    "루시드",
    "윌",
    "더스크",
    "듄켈",
    "벨룸",
    "매그너스",
    "피에르",
    "반반",
    "자쿰",
    "힐라",
    "카이"
  ];

  for (const item of known) {
    if (raw.includes(item)) return item;
  }

  return raw.replace(/^(익스트림|카오스|하드|노멀|이지)\s+/, "").trim() || raw;
}


function bossRelationTargetForParty(p, partyType) {
  if (partyType === "duo") return p.bossDuo;
  if (partyType === "other") return p.bossOther;
  return p.boss;
}

function normalizeBossMemoKey(value) {
  return String(value || "")
    .replace(/^(익스트림|카오스|하드|노멀|이지)\s+/g, "")
    .replace(/\s+/g, "")
    .trim();
}

function pickBossMemo(fullMemo, bossName, bossFamily = "") {
  const text = String(fullMemo || "").trim();
  if (!text) return "";

  const lines = text.split(/\n+/).map(x => x.trim()).filter(Boolean);
  const keys = [
    String(bossName || "").trim(),
    String(bossFamily || "").trim(),
    normalizeBossMemoKey(bossName),
    normalizeBossMemoKey(bossFamily),
  ].filter(Boolean);

  for (const key of keys) {
    const exact = lines.find(line => line.startsWith(`${key}:`) || line.startsWith(`${key}：`));
    if (exact) return exact.replace(`${key}:`, "").replace(`${key}：`, "").trim();
  }

  for (const line of lines) {
    const parts = line.split(/[:：]/);
    if (parts.length < 2) continue;
    const left = parts.shift().trim();
    const right = parts.join(":").trim();
    const leftNorm = normalizeBossMemoKey(left);
    if (keys.some(key => normalizeBossMemoKey(key) === leftNorm || leftNorm.includes(normalizeBossMemoKey(key)) || normalizeBossMemoKey(key).includes(leftNorm))) {
      return right;
    }
  }

  for (const line of lines) {
    const lineNorm = normalizeBossMemoKey(line);
    const matchedKey = keys.find(key => {
      const keyNorm = normalizeBossMemoKey(key);
      return keyNorm && lineNorm.includes(keyNorm);
    });
    if (matchedKey) {
      return line.replace(new RegExp(String(matchedKey).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "g"), "").trim() || line;
    }
  }

  if (lines.length === 1 && !lines[0].includes(":") && !lines[0].includes("：")) {
    const lineNorm = normalizeBossMemoKey(lines[0]);
    if (keys.some(key => {
      const keyNorm = normalizeBossMemoKey(key);
      return keyNorm && (lineNorm.includes(keyNorm) || keyNorm.includes(lineNorm));
    })) return lines[0];
    return "";
  }

  // 매칭 실패 시 전체 메모를 모든 보스에 뿌리지 않는다.
  // 물욕템 or 메모는 득템 전용 속성이므로, 보스명/가족명으로 맞는 줄만 붙인다.
  return "";
}



function normalizeBossWeekInfo(info = {}) {
  const rawStart = compareDateText(info.weekStart || "2026-06-18");
  const start = rawStart < "2026-01-01" ? "2026-06-18" : rawStart;
  const d = new Date(start + "T00:00:00");
  const weekNo = Math.ceil(d.getDate() / 7);
  const month = d.getMonth() + 1;
  const fullYear = d.getFullYear();
  return {
    weekStart: start,
    weekKey: info.weekKey && String(info.weekKey).startsWith(String(fullYear)) ? info.weekKey : `${fullYear}-${String(month).padStart(2, "0")}-W${weekNo}`,
    weekLabel: info.weekLabel && String(info.weekLabel).startsWith(String(fullYear).slice(2)) ? info.weekLabel : `${String(fullYear).slice(2)}년 ${month}월 ${weekNo}주`,
    weekShortLabel: `${month}월 ${weekNo}주`,
  };
}

function bossWeekPageMatches(page, env, info = {}) {
  const p = bossWeekProps(env);
  const props = page.properties || {};
  const title = readTitle(props, p.title);
  const dateInfo = readDateRange(props, p.date);
  const normalized = normalizeBossWeekInfo(info);

  if (dateInfo.date && dateInfo.date === normalized.weekStart) return true;
  if (title === normalized.weekLabel) return true;
  if (title === normalized.weekKey) return true;

  return false;
}

async function getOrCreateBossWeekPage(env, info = {}) {
  if (!env.NOTION_BOSS_WEEK_DB_ID) return null;

  const p = bossWeekProps(env);
  const normalized = normalizeBossWeekInfo(info);
  const title = normalized.weekLabel;
  const startDate = normalized.weekStart;

  const all = await safeBossQuery(env, env.NOTION_BOSS_WEEK_DB_ID, { page_size: 100 });
  const existing = (all.results || []).find(page => bossWeekPageMatches(page, env, normalized));

  if (existing) return existing;

  const properties = {
    [p.title]: { title: [{ text: { content: title } }] },
  };

  if (startDate) {
    properties[p.date] = { date: { start: startDate } };
  }

  try {
    return await notionCreatePage(env, env.NOTION_BOSS_WEEK_DB_ID, properties);
  } catch (err) {
    console.warn("Boss week create failed:", err.message);
    return null;
  }
}

async function getBossRecordDataForWeek(env, weekPage, info = {}) {
  const p = bossRecordProps(env);

  if (weekPage?.id) {
    try {
      return await notionQuery(env, env.NOTION_BOSS_RECORD_DB_ID, {
        page_size: 100,
        filter: {
          property: p.week,
          relation: { contains: weekPage.id },
        },
      });
    } catch (err) {
      console.warn("Boss record week relation query failed:", err.message);
    }
  }

  const data = await safeBossQuery(env, env.NOTION_BOSS_RECORD_DB_ID, { page_size: 100 });
  const normalized = normalizeBossWeekInfo(info);

  return {
    results: (data.results || []).filter(page => {
      const title = readTitle(page.properties || {}, p.title);
      return title === normalized.weekKey || title === normalized.weekLabel;
    }),
  };
}

// 월간보스(검은 마법사)는 한 달에 한 번이라, 같은 달의 다른 주차에 저장된 기록도 함께 가져온다.
function kstMonthNow() {
  return new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 7);
}

async function getBossRecordDataForSameMonth(env, weekPage, info = {}, currentMonth = "") {
  if (!env.NOTION_BOSS_WEEK_DB_ID || !env.NOTION_BOSS_RECORD_DB_ID) return { results: [] };
  const wp = bossWeekProps(env);
  const p = bossRecordProps(env);
  const monthPrefix = /^\d{4}-\d{2}$/.test(currentMonth) ? currentMonth : kstMonthNow();
  // 이 달에 걸치는 주: 시작일이 (이 달 1일 - 6일) ~ 이 달 말
  const first = new Date(monthPrefix + "-01T00:00:00Z");
  const lowest = new Date(first.getTime() - 6 * 86400000).toISOString().slice(0, 10);
  const prevPrefix = lowest.slice(0, 7);
  const titlePrefixOf = ym => `${ym.slice(2, 4)}년 ${Number(ym.slice(5, 7))}월 `;

  const weeks = await safeBossQuery(env, env.NOTION_BOSS_WEEK_DB_ID, { page_size: 100 });
  const weekStartById = new Map();
  for (const page of weeks.results || []) {
    if (weekPage?.id && page.id === weekPage.id) continue;
    const props = page.properties || {};
    const date = readDateRange(props, wp.date).date || "";
    if (date) {
      if ((date >= lowest && date.startsWith(prevPrefix)) || date.startsWith(monthPrefix)) weekStartById.set(page.id, date);
      continue;
    }
    const title = readTitle(props, wp.title);
    if (title.startsWith(titlePrefixOf(monthPrefix))) weekStartById.set(page.id, monthPrefix + "-01");
  }

  const weekIds = [...weekStartById.keys()];
  if (!weekIds.length) return { results: [] };
  try {
    const data = await notionQuery(env, env.NOTION_BOSS_RECORD_DB_ID, {
      page_size: 100,
      filter: { or: weekIds.map(id => ({ property: p.week, relation: { contains: id } })) },
    });
    return {
      results: (data.results || []).filter(page => {
        const props = page.properties || {};
        const saved = readRichText(props, p.monthly);
        if (/^\d{4}-\d{2}$/.test(saved)) return saved === monthPrefix;
        const start = readRelationIds(props, p.week).map(id => weekStartById.get(id)).find(Boolean) || "";
        return start.startsWith(monthPrefix);
      }),
    };
  } catch (err) {
    console.warn("Boss record same-month query failed:", err.message);
    return { results: [] };
  }
}

function bossRecordPageToStates(page, env) {
  const p = bossRecordProps(env);
  const props = page.properties || {};
  const charId = readRelationIds(props, p.character)[0] || "";
  const soloIds = readRelationIds(props, p.boss);
  const duoIds = readRelationIds(props, p.bossDuo);
  const otherIds = readRelationIds(props, p.bossOther);
  const otherParty = readNumber(props, p.party) || 3;
  const memo = readRichText(props, p.memo);
  const title = readTitle(props, p.title);
  const weekIds = readRelationIds(props, p.week);
  const monthlyMonth = readRichText(props, p.monthly);

  const states = [];

  for (const bossId of soloIds) {
    states.push({ recordId: page.id, recordTitle: title, charId, bossId, partyType: "solo", otherParty: 1, memo, weekIds, monthlyMonth });
  }

  for (const bossId of duoIds) {
    states.push({ recordId: page.id, recordTitle: title, charId, bossId, partyType: "duo", otherParty: 2, memo, weekIds, monthlyMonth });
  }

  for (const bossId of otherIds) {
    states.push({ recordId: page.id, recordTitle: title, charId, bossId, partyType: "other", otherParty, memo, weekIds, monthlyMonth });
  }

  return states;
}

function buildBossWeeklyMemo(records) {
  return (records || [])
    .filter(r => String(r.memo || "").trim())
    .map(r => `${r.bossName || "보스"}: ${String(r.memo || "").trim()}`)
    .join("\n");
}

async function saveBossWeeklyRecord(request, env) {
  const body = await request.json();
  const p = bossRecordProps(env);

  if (!isValidNotionPageId(body.characterId)) throw new Error("characterId must be a Notion page id");

  const soloIds = (body.soloBossIds || []).filter(isValidNotionPageId);
  const duoIds = (body.duoBossIds || []).filter(isValidNotionPageId);
  const otherIds = (body.otherBossIds || []).filter(isValidNotionPageId);
  const allBossIds = [...soloIds, ...duoIds, ...otherIds];
  const weekInfo = normalizeBossWeekInfo({
    weekKey: body.weekKey || "",
    weekLabel: body.weekLabel || "",
    weekShortLabel: body.weekShortLabel || "",
    weekStart: body.weekStart || "",
  });
  const weekKey = weekInfo.weekKey;
  const weekPage = await getOrCreateBossWeekPage(env, weekInfo);
  const title = body.title && !String(body.title).includes("25년")
    ? body.title
    : `${body.characterName || "캐릭터"}(${weekInfo.weekShortLabel || weekKey || "보스 기록"})`;
  const memo = body.memo !== undefined ? body.memo : buildBossWeeklyMemo(body.records || []);
  const otherParty = otherIds.length ? Number(body.otherParty || 3) : null;

  const properties = {
    [p.title]: { title: [{ text: { content: title } }] },
    [p.character]: { relation: relationValue(body.characterId) },
    [p.boss]: { relation: relationValue(soloIds) },
    [p.bossDuo]: { relation: relationValue(duoIds) },
    [p.bossOther]: { relation: relationValue(otherIds) },
    [p.party]: { number: otherParty },
    [p.memo]: { rich_text: [{ text: { content: memo || "" } }] },
  };

  if (weekPage?.id) {
    properties[p.week] = { relation: relationValue(weekPage.id) };
  }
  // 월간 보스를 잡은 달 (없으면 빈칸)
  if (body.monthlyMonth !== undefined) {
    const mm = /^\d{4}-\d{2}$/.test(body.monthlyMonth || "") ? body.monthlyMonth : "";
    properties[p.monthly] = { rich_text: mm ? [{ text: { content: mm } }] : [] };
  }

  const recordData = await safeBossQuery(env, env.NOTION_BOSS_RECORD_DB_ID, { page_size: 100 });
  const existing = (recordData.results || []).find(page => {
    const props = page.properties || {};
    const titleValue = readTitle(props, p.title);
    const charIds = readRelationIds(props, p.character);
    const weekIds = readRelationIds(props, p.week);
    const sameWeek = weekPage?.id ? weekIds.includes(weekPage.id) : (weekKey && titleValue.includes(weekKey)) || (weekInfo.weekLabel && titleValue.includes(weekInfo.weekLabel)) || (weekInfo.weekShortLabel && titleValue.includes(weekInfo.weekShortLabel));
    return charIds.includes(body.characterId) && sameWeek;
  });

  if (!allBossIds.length) {
    if (existing) {
      await notionArchivePage(env, existing.id);
      return { archived: true, recordId: existing.id };
    }
    return { archived: false };
  }

  if (existing) {
    const page = await notionUpdatePage(env, existing.id, properties);
    return { page, recordId: page.id };
  }

  const page = await notionCreatePage(env, env.NOTION_BOSS_RECORD_DB_ID, properties);
  return { page, recordId: page.id };
}


function normalizeBossPriceName(name){return String(name||"").replace(/\s+/g," ").trim();}
function compareDateText(value){const text=String(value||"").slice(0,10);return /^\d{4}-\d{2}-\d{2}$/.test(text)?text:"0000-00-00";}
function bossApplyBaseDate(weekInfo,env){const base=compareDateText(weekInfo?.weekStart||env.BOSS_CRYSTAL_BASE_DATE||"2026-06-18");return base<"2026-01-01"?"2026-06-18":base;}
function isBossCrystalActive(props,propName){const prop=props?.[propName];if(!prop)return true;if(prop.type==="checkbox")return Boolean(prop.checkbox);if(prop.type==="formula"&&prop.formula?.type==="boolean")return Boolean(prop.formula.boolean);return true;}
function chooseCrystalForDate(allCrystals,originalCrystal,baseDate){
  if(!originalCrystal)return null;
  const name=normalizeBossPriceName(originalCrystal.name),family=normalizeBossPriceName(originalCrystal.family),clearType=normalizeBossPriceName(originalCrystal.clearType);
  const valid=allCrystals.filter(c=>c.active!==false&&compareDateText(c.applyDate)<=baseDate);
  const exact=valid.filter(c=>normalizeBossPriceName(c.name)===name);
  const familySameType=valid.filter(c=>normalizeBossPriceName(c.family)===family&&(!clearType||normalizeBossPriceName(c.clearType)===clearType));
  const familyAny=valid.filter(c=>normalizeBossPriceName(c.family)===family);
  const candidates=exact.length?exact:(familySameType.length?familySameType:familyAny);
  candidates.sort((a,b)=>compareDateText(b.applyDate).localeCompare(compareDateText(a.applyDate)));
  return candidates[0]||originalCrystal;
}
function visibleCrystalsForDate(allCrystals,baseDate){const map=new Map();for(const c of allCrystals){const e=chooseCrystalForDate(allCrystals,c,baseDate);if(!e)continue;const k=normalizeBossPriceName(e.name);if(!map.has(k))map.set(k,e)}return [...map.values()];}

async function getBossData(request, env) {
  const url = new URL(request.url);
  const weekInfo = {
    weekKey: url.searchParams.get("weekKey") || "",
    weekLabel: url.searchParams.get("weekLabel") || "",
    weekStart: url.searchParams.get("weekStart") || "",
  };
  weekInfo.weekShortLabel = weekInfo.weekLabel ? weekInfo.weekLabel.replace(/^\d{2}년\s*/, "") : "";
  const weekPage = await getOrCreateBossWeekPage(env, weekInfo);
  const characterProps = bossCharacterProps(env);
  const crystalProps = bossCrystalProps(env);
  const setupProps = bossSetupProps(env);

  const [characterData, crystalData, setupData, recordData, monthRecordData] = await Promise.all([
    safeBossQuery(env, env.NOTION_BOSS_CHARACTER_DB_ID),
    safeBossQuery(env, env.NOTION_BOSS_CRYSTAL_DB_ID),
    safeBossQuery(env, env.NOTION_BOSS_THIS_WEEK_DB_ID, {
      page_size: 100,
    }),
    getBossRecordDataForWeek(env, weekPage, weekInfo),
    getBossRecordDataForSameMonth(env, weekPage, weekInfo, url.searchParams.get("monthKey") || ""),
  ]);

  const characters = (characterData.results || []).map(page => {
    const props = page.properties || {};
    return {
      id: page.id,
      url: page.url,
      name: readTitle(props, characterProps.title) || "캐릭터",
      level: readNumber(props, characterProps.level),
    };
  }).filter(x => x.name && !isHiddenBossCharacterName(x.name));

  const crystalApplyDate = bossApplyBaseDate(weekInfo, env);

  const allCrystals = (crystalData.results || []).map(page => {
    const props = page.properties || {};
    const displayName = readRichText(props, crystalProps.name) || readSelect(props, crystalProps.name) || readTitle(props, crystalProps.name);
    const title = displayName || readTitle(props, crystalProps.title) || "보스";
    const price = readNumber(props, crystalProps.price);
    const family = makeBossFamilyName(title);
    const applyDateInfo = readDateRange(props, crystalProps.applyDate);
    return {
      id: page.id,
      url: page.url,
      name: title,
      family,
      cycle: bossCycleByName(title),
      price,
      clearType: readSelect(props, crystalProps.clear),
      active: isBossCrystalActive(props, crystalProps.active),
      applyDate: applyDateInfo.date || "",
    };
  }).filter(x => x.name);

  const crystals = visibleCrystalsForDate(allCrystals, crystalApplyDate);
  const crystalMap = new Map(allCrystals.map(x => [x.id, x]));
  const characterMap = new Map(characters.map(x => [x.id, x]));

  const existingBossRecordStates = (recordData.results || []).flatMap(page => bossRecordPageToStates(page, env)).filter(x => x.charId && x.bossId);
  const isMonthlyState = state => crystalMap.get(state.bossId)?.cycle === "monthly";
  // 같은 달 다른 주차에 잡은 월간보스: 이번 주에 저장하지 않고 표시만 한다(sharedMonthly).
  const sharedMonthlyStates = (monthRecordData.results || [])
    .flatMap(page => bossRecordPageToStates(page, env))
    .filter(x => x.charId && x.bossId && isMonthlyState(x))
    .map(x => ({ ...x, sharedMonthly: true }));
  const bossRecordMap = new Map();
  const bossRecordNameMap = new Map();
  const bossRecordFamilyMap = new Map();

  for (const state of [...existingBossRecordStates, ...sharedMonthlyStates]) {
    const crystalForState = crystalMap.get(state.bossId);
    const key = `${state.charId}_${state.bossId}`;
    if (!bossRecordMap.has(key)) bossRecordMap.set(key, state);

    if (crystalForState?.name) {
      const nameKey = `${state.charId}_${normalizeBossPriceName(crystalForState.name)}`;
      if (!bossRecordNameMap.has(nameKey)) bossRecordNameMap.set(nameKey, state);
    }

    if (crystalForState?.family) {
      const familyKey = `${state.charId}_${normalizeBossPriceName(crystalForState.family)}`;
      if (!bossRecordFamilyMap.has(familyKey)) bossRecordFamilyMap.set(familyKey, state);
    }
  }

  const setups = (setupData.results || []).map(page => {
    const props = page.properties || {};
    const activeProp = props?.[setupProps.active];
    const active = activeProp ? readCheckbox(props, setupProps.active) : true;
    return {
      id: page.id,
      url: page.url,
      title: readTitle(props, setupProps.title) || "보스 설정",
      active,
      characterIds: readRelationIds(props, setupProps.character),
      crystalIds: readRelationIds(props, setupProps.crystal),
      memo: readRichText(props, setupProps.memo),
    };
  }).filter(x => x.active);

  const records = [];
  for (const setup of setups) {
    const charIds = setup.characterIds.length ? setup.characterIds : [""];
    const crystalIds = setup.crystalIds.length ? setup.crystalIds : [""];

    for (const charId of charIds) {
      const character = characterMap.get(charId);
      for (const crystalId of crystalIds) {
        const originalCrystal = crystalMap.get(crystalId);
        const effectiveCrystal = chooseCrystalForDate(allCrystals, originalCrystal, crystalApplyDate) || originalCrystal;
        const existingState =
          bossRecordMap.get(`${charId}_${crystalId}`) ||
          (effectiveCrystal?.id ? bossRecordMap.get(`${charId}_${effectiveCrystal.id}`) : null) ||
          (originalCrystal?.name ? bossRecordNameMap.get(`${charId}_${normalizeBossPriceName(originalCrystal.name)}`) : null) ||
          (effectiveCrystal?.name ? bossRecordNameMap.get(`${charId}_${normalizeBossPriceName(effectiveCrystal.name)}`) : null) ||
          (originalCrystal?.family ? bossRecordFamilyMap.get(`${charId}_${normalizeBossPriceName(originalCrystal.family)}`) : null) ||
          (effectiveCrystal?.family ? bossRecordFamilyMap.get(`${charId}_${normalizeBossPriceName(effectiveCrystal.family)}`) : null);

        const displayCrystal = existingState ? (crystalMap.get(existingState.bossId) || effectiveCrystal || originalCrystal) : (effectiveCrystal || originalCrystal);
        const bossIdForRecord = existingState?.bossId || displayCrystal?.id || crystalId;
        const memo = "";
        records.push({
          key: `${setup.id}_${charId || "character"}_${bossIdForRecord || "boss"}`,
          setupId: setup.id,
          recordId: existingState?.recordId || "",
          charId: charId || setup.id,
          charName: character?.name || setup.title || "캐릭터",
          bossId: bossIdForRecord || setup.id,
          name: displayCrystal?.name || setup.title || "보스",
          family: displayCrystal?.family || displayCrystal?.name || setup.title || "보스",
          cycle: displayCrystal?.cycle || bossCycleByName(displayCrystal?.name || setup.title),
          price: Number(displayCrystal?.price || 0),
          applyDate: displayCrystal?.applyDate || "",
          memo: memo || existingState?.memo || "",
          partyType: existingState?.partyType || "solo",
          otherParty: existingState?.otherParty || 3,
          clear: Boolean(existingState?.recordId),
          sharedMonthly: Boolean(existingState?.sharedMonthly),
          monthlyMonth: existingState?.monthlyMonth || "",
          source: "notion",
        });
      }
    }
  }

  const dedupedRecords = [];
  const seenRecordKeys = new Set();

  for (const record of records) {
    const key = `${record.charId}_${record.bossId}`;
    if (seenRecordKeys.has(key)) continue;
    seenRecordKeys.add(key);
    dedupedRecords.push(record);
  }

  // 보스 설정에 없는 월간보스(캐릭터 카드에서 바로 체크한 것)도 기록이 있으면 보여 준다.
  const monthlyFamilySeen = new Set(dedupedRecords
    .filter(r => r.cycle === "monthly" && r.clear)
    .map(r => `${r.charId}_${normalizeBossPriceName(r.family)}`));
  for (const state of [...existingBossRecordStates.filter(isMonthlyState), ...sharedMonthlyStates]) {
    const character = characterMap.get(state.charId);
    if (!character) continue;
    const crystal = crystalMap.get(state.bossId);
    const key = `${state.charId}_${state.bossId}`;
    const familyKey = `${state.charId}_${normalizeBossPriceName(crystal?.family || crystal?.name)}`;
    if (seenRecordKeys.has(key) || monthlyFamilySeen.has(familyKey)) continue;
    seenRecordKeys.add(key);
    monthlyFamilySeen.add(familyKey);
    dedupedRecords.push({
      key: `monthly_${state.charId}_${state.bossId}`,
      setupId: "",
      recordId: state.recordId || "",
      charId: state.charId,
      charName: character.name,
      bossId: state.bossId,
      name: crystal?.name || "검은 마법사",
      family: crystal?.family || crystal?.name || "검은 마법사",
      cycle: "monthly",
      price: Number(crystal?.price || 0),
      applyDate: crystal?.applyDate || "",
      memo: "",
      partyType: state.partyType || "solo",
      otherParty: state.otherParty || 3,
      clear: true,
      sharedMonthly: Boolean(state.sharedMonthly),
      monthlyMonth: state.monthlyMonth || "",
      source: "notion",
    });
  }

  const bossMemos = [];
  const seenMemoKeys = new Set();
  for (const state of existingBossRecordStates) {
    const memoText = String(state.memo || "").trim();
    if (!state.charId || !memoText) continue;
    const key = `${state.charId}_${state.recordId || state.recordTitle || memoText}`;
    if (seenMemoKeys.has(key)) continue;
    seenMemoKeys.add(key);
    bossMemos.push({
      charId: state.charId,
      recordId: state.recordId || "",
      recordTitle: state.recordTitle || "",
      memo: memoText,
    });
  }

  return { characters, crystals, setups, records: dedupedRecords, bossMemos };
}

/* =========================
   위젯 요약 API (KWGT 등 홈 화면 위젯용)
========================= */

function kstNowParts() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(new Date());
  const get = (type) => parts.find((p) => p.type === type)?.value;
  return {
    year: Number(get("year")),
    month: Number(get("month")),
    day: Number(get("day")),
    hour: Number(get("hour")),
    minute: Number(get("minute")),
  };
}
function kstTodayKey() {
  const p = kstNowParts();
  return `${p.year}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`;
}
function bossWeekStartFromDateWorker(dateValue) {
  let base = new Date(dateValue);
  const minimum = new Date("2026-06-18T00:00:00");
  if (Number.isNaN(base.getTime()) || base.getFullYear() < 2026) base = new Date(minimum);
  const diff = (base.getDay() + 3) % 7; // Thu=0 ... Wed=6
  base.setDate(base.getDate() - diff);
  base.setHours(0, 0, 0, 0);
  if (base.getFullYear() < 2026) return new Date(minimum);
  return base;
}
function currentBossWeekInfo() {
  const p = kstNowParts();
  const nowLocal = new Date(p.year, p.month - 1, p.day);
  const base = bossWeekStartFromDateWorker(nowLocal);
  const weekNo = Math.ceil(base.getDate() / 7);
  const month = base.getMonth() + 1;
  const start = `${base.getFullYear()}-${String(month).padStart(2, "0")}-${String(base.getDate()).padStart(2, "0")}`;
  return {
    weekKey: `${base.getFullYear()}-${String(month).padStart(2, "0")}-W${weekNo}`,
    weekLabel: `${String(base.getFullYear()).slice(2)}년 ${month}월 ${weekNo}주`,
    weekStart: start,
  };
}

const MAPLE_KNOWN_EPIC_DUNGEONS = new Set(["하이마운틴", "앵글러 컴퍼니", "악몽선경"]);
const MAPLE_MONSTER_PARK_FREE_RUNS = 2;
function mapleNormalizeKey(s) { return (s || "").replace(/\s+/g, ""); }
function mapleIsEpicContent(w) {
  return w.content_name && (MAPLE_KNOWN_EPIC_DUNGEONS.has(w.content_name) || mapleNormalizeKey(w.content_name).includes("에픽던전"));
}
function mapleCleanEpicName(name) {
  return String(name || "").replace(/^\s*에픽\s*던전\s*[:：]\s*/, "").trim();
}
function mapleTruthy(v) { return v === true || v === "true"; }
function mapleContentDoneText(item) {
  const isMonsterPark = item.content_name && mapleNormalizeKey(item.content_name).includes("몬스터파크");
  if (isMonsterPark) return item.now_count >= MAPLE_MONSTER_PARK_FREE_RUNS ? "완료" : (item.now_count > 0 ? "진행중" : "미시작");
  const isScoreBased = item.max_count > 1;
  if (!isScoreBased && item.quest_state != null) return item.quest_state === "2" ? "완료" : (item.quest_state === "1" ? "진행중" : "미시작");
  return (item.max_count > 0 && item.now_count >= item.max_count) ? "완료" : (item.now_count > 0 ? "진행중" : "미시작");
}
async function fetchMapleSchedulerState(charName) {
  const base = "https://mapleboss.hyunra94.workers.dev";
  const charRes = await fetch(`${base}/api/character?name=${encodeURIComponent(charName)}`);
  if (!charRes.ok) return null;
  const charData = await charRes.json();
  if (!charData?.ocid) return null;
  const schedRes = await fetch(`${base}/api/scheduler?ocid=${encodeURIComponent(charData.ocid)}`);
  if (!schedRes.ok) return null;
  const raw = await schedRes.json();
  const weeklyRawRegistered = (raw.weeklyContents || []).filter((w) => mapleTruthy(w.registration_flag));
  const epicRegistered = weeklyRawRegistered.filter(mapleIsEpicContent);
  const dailyRegisteredAll = (raw.dailyContents || []).filter((d) => mapleTruthy(d.registration_flag));
  const isMonsterParkContent = (d) => d.content_name && mapleNormalizeKey(d.content_name).includes("몬스터파크");
  const monsterParkRaw = dailyRegisteredAll.find(isMonsterParkContent) || null;
  return {
    world: raw.world || charData.world,
    epicItems: epicRegistered.map((w) => ({ name: mapleCleanEpicName(w.content_name), done: mapleContentDoneText(w) === "완료" })),
    monsterPark: monsterParkRaw ? { nowCount: monsterParkRaw.now_count || 0, maxCount: monsterParkRaw.max_count || 0 } : null,
  };
}

// 합계에 넣을 내 몫: 공유 지출은 반반이면 절반(남는 1원은 낸 사람), 시은 몫이면 0, 라현 몫이면 전부
function myShareAmount(r) {
  const a = Number((r && r.amount) || 0);
  if (!r || r.type === "income" || r.category !== "공유") return a;
  if (r.shareOwner === "시은") return 0;
  if (r.shareOwner === "라현") return a;
  const n = Math.round(a), half = Math.floor(n / 2);
  return r.sharePayer === "시은" ? half : n - half;
}

async function getWidgetSummary(request, env) {
  const todayKey = kstTodayKey();
  const weekInfo = currentBossWeekInfo();

  const scheduleReq = new Request(`${request.url.split("?")[0]}?from=${todayKey}&to=${todayKey}`);
  const todoReq = new Request(`${request.url.split("?")[0]}?from=${todayKey}&to=${todayKey}`);
  const bossReq = new Request(
    `${request.url.split("?")[0]}?weekKey=${encodeURIComponent(weekInfo.weekKey)}&weekLabel=${encodeURIComponent(weekInfo.weekLabel)}&weekStart=${encodeURIComponent(weekInfo.weekStart)}`
  );

  const [todaySchedules, todayTodos, bossData] = await Promise.all([
    getSchedules(scheduleReq, env),
    getTodos(todoReq, env),
    getBossData(bossReq, env),
  ]);

  const noCrystal = (r) => String(r.name || "").includes("메이린") || String(r.family || "").includes("메이린");
  const isLootChar = (r) => String(r.charName || "").includes("득템");
  const bossDivisor = (r) => (r.partyType === "duo" ? 2 : r.partyType === "other" ? Number(r.otherParty || 3) : 1);
  const bossRows = (bossData.records || []).filter((r) => !isLootChar(r));
  const crystalRows = bossRows.filter((r) => !noCrystal(r));
  const checkedRows = crystalRows.filter((r) => r.clear);
  const expectedMeso = bossRows.reduce((a, r) => a + Math.floor(Number(r.price || 0) / bossDivisor(r)), 0);
  const crystalMeso = checkedRows.reduce((a, r) => a + Math.floor(Number(r.price || 0) / bossDivisor(r)), 0);

  const charNames = (bossData.characters || [])
    .map((c) => c.name)
    .filter((name) => name && !String(name).includes("득템"));

  const epicMap = {};
  const worldMap = {};
  await Promise.all(charNames.map(async (name) => {
    try {
      const state = await fetchMapleSchedulerState(name);
      if (!state) return;
      (state.epicItems || []).forEach((it) => { epicMap[it.name] = epicMap[it.name] || it.done; });
      if (state.monsterPark && state.world) {
        const cur = worldMap[state.world] || { nowCount: 0, maxCount: 0 };
        worldMap[state.world] = {
          nowCount: Math.max(cur.nowCount, state.monsterPark.nowCount || 0),
          maxCount: Math.max(cur.maxCount, state.monsterPark.maxCount || 0),
        };
      }
    } catch (e) {
      // 개별 캐릭터 조회 실패는 무시 (다른 계정/미등록 등)
    }
  }));

  const epicList = Object.entries(epicMap);
  const epicIncomplete = epicList.filter(([, done]) => !done);
  const epicSummary = !epicList.length ? "정보 없음" : (epicIncomplete.length ? epicIncomplete.map(([n]) => `${n} 미시작`).join(", ") : "모두 완료");

  const worldEntries = Object.entries(worldMap);
  const parkSummary = !worldEntries.length ? "정보 없음" : worldEntries.map(([world, v]) => `${world} ${Math.min(v.nowCount, 2)}/2`).join(", ");

  return {
    updatedAt: new Date().toISOString(),
    today: {
      date: todayKey,
      scheduleCount: todaySchedules.length,
      todoCount: todayTodos.length,
      todoDoneCount: todayTodos.filter((t) => t.done).length,
      items: [
        ...todaySchedules.map((s) => ({ type: "schedule", time: s.time || "", title: s.title, canceled: !!s.canceled })),
        ...todayTodos.map((t) => ({ type: "todo", title: t.title, done: !!t.done, canceled: !!t.canceled })),
      ],
    },
    boss: {
      weekLabel: weekInfo.weekLabel,
      bossDoneCount: checkedRows.length,
      bossTotalCount: crystalRows.length,
      expectedMeso,
      crystalMeso,
      epicSummary,
      parkSummary,
    },
  };
}

async function getAndroidWidgetData(request, env) {
  const todayKey = kstTodayKey();
  const monthKey = todayKey.slice(0, 7);
  const weekInfo = currentBossWeekInfo();
  const base = request.url.split("?")[0];
  const month = monthRange(monthKey);

  const safe = (p) => p.catch((e) => ({ __error: String(e && e.message || e) }));
  const [schedules, todos, bossData, incomeRecords, expenseRecords] = await Promise.all([
    safe(getSchedules(new Request(`${base}?from=${todayKey}&to=${todayKey}`), env)),
    safe(getTodos(new Request(`${base}?from=${todayKey}&to=${todayKey}`), env)),
    safe(getBossData(new Request(`${base}?weekKey=${encodeURIComponent(weekInfo.weekKey)}&weekLabel=${encodeURIComponent(weekInfo.weekLabel)}&weekStart=${encodeURIComponent(weekInfo.weekStart)}`), env)),
    safe(env.NOTION_INCOME_DB_ID ? getIncomeRecords(env, month.from, month.to) : Promise.resolve([])),
    safe(env.NOTION_EXPENSE_DB_ID ? getExpenseRecords(env, month.from, month.to) : Promise.resolve([])),
  ]);
  const ok = (v) => v && !v.__error;
  const errors = [schedules, todos, bossData, incomeRecords, expenseRecords].filter((v) => !ok(v)).map((v) => v.__error);

  // 오늘: 취소된 건 빼고, 일정은 시간순(종일 먼저), 할 일은 안 한 것 먼저
  const scheduleItems = (ok(schedules) ? schedules : [])
    .filter((s) => !s.canceled)
    .map((s) => ({ title: s.title || "일정", time: s.time || "", category: s.category || "" }))
    .sort((a, b) => (a.time || "").localeCompare(b.time || ""));
  const todoItems = (ok(todos) ? todos : [])
    .filter((t) => !t.canceled)
    .map((t) => ({ title: t.title || "할 일", done: !!t.done }))
    .sort((a, b) => Number(a.done) - Number(b.done));

  // 가계부: 이번 달 합계, 오늘 쓴 돈, 많이 쓴 분류 3개
  const exp = (ok(expenseRecords) ? expenseRecords : []).filter((r) => r.date && r.date >= month.from && r.date <= month.to);
  const inc = (ok(incomeRecords) ? incomeRecords : []).filter((r) => r.date && r.date >= month.from && r.date <= month.to);
  const sum = (list) => list.reduce((a, r) => a + myShareAmount(r), 0);
  const byCat = {};
  exp.forEach((r) => { const k = r.category || "기타"; byCat[k] = (byCat[k] || 0) + myShareAmount(r); });
  const topCategories = Object.entries(byCat).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([name, amount]) => ({ name, amount }));

  // 보스: 앱 보스 탭과 같은 규칙(득템 캐릭터 제외, 메이린은 결정석 아님, 파티 인원으로 나눔)
  const noCrystal = (r) => String(r.name || "").includes("메이린") || String(r.family || "").includes("메이린");
  const isLootChar = (r) => String(r.charName || "").includes("득템");
  const bossDivisor = (r) => (r.partyType === "duo" ? 2 : r.partyType === "other" ? Number(r.otherParty || 3) : 1);
  const bossRows = (ok(bossData) ? bossData.records || [] : []).filter((r) => !isLootChar(r) && !noCrystal(r));
  const cleared = bossRows.filter((r) => r.clear);
  const mesoOf = (list) => list.reduce((a, r) => a + Math.floor(Number(r.price || 0) / bossDivisor(r)), 0);
  const charMap = {};
  bossRows.forEach((r) => {
    const k = r.charName || "캐릭터";
    charMap[k] = charMap[k] || { name: k, done: 0, total: 0 };
    charMap[k].total += 1;
    if (r.clear) charMap[k].done += 1;
  });

  return {
    updatedAt: new Date().toISOString(),
    errors,
    today: {
      date: todayKey,
      schedules: scheduleItems.slice(0, 8),
      todos: todoItems.slice(0, 8),
      scheduleCount: scheduleItems.length,
      todoCount: todoItems.length,
      todoDoneCount: todoItems.filter((t) => t.done).length,
    },
    money: {
      month: monthKey,
      expense: sum(exp),
      income: sum(inc),
      todayExpense: sum(exp.filter((r) => r.date === todayKey)),
      topCategories,
    },
    boss: {
      weekLabel: weekInfo.weekLabel,
      done: cleared.length,
      total: bossRows.length,
      meso: mesoOf(cleared),
      expectedMeso: mesoOf(bossRows),
      characters: Object.values(charMap),
    },
  };
}

function formatMesoShort(n) {
  const v = Number(n || 0) / 100000000;
  const rounded = Math.round(v * 10) / 10;
  return `${rounded}억`;
}
function formatTodayText(summary) {
  const t = summary.today;
  const lines = [`오늘(${t.date}) 일정 ${t.scheduleCount}건 · 할 일 ${t.todoCount}건(${t.todoDoneCount}완료)`];
  t.items.slice(0, 6).forEach((it) => {
    if (it.canceled) return;
    if (it.type === "schedule") lines.push(`· ${it.time ? it.time + " " : ""}${it.title}`);
    else lines.push(`· ${it.done ? "✓ " : ""}${it.title}`);
  });
  if (!t.items.length) lines.push("오늘 일정/할 일이 없어요.");
  return lines.join("\n");
}
function formatBossText(summary) {
  const b = summary.boss;
  return [
    `이번 주(${b.weekLabel}) 보스 ${b.bossDoneCount}/${b.bossTotalCount} · 예정메소 ${formatMesoShort(b.expectedMeso)}`,
    `에픽던전: ${b.epicSummary}`,
    `몬스터파크: ${b.parkSummary}`,
  ].join("\n");
}
function formatWidgetSummaryText(summary) {
  return `${formatTodayText(summary)}\n\n${formatBossText(summary)}`;
}

/* =========================
   Money DB
========================= */

async function getMoney(request, env) {
  const url = new URL(request.url);
  const target = monthRange(url.searchParams.get("month"));
  const from = target.from;
  const to = target.to;

  const [incomeRecords, expenseRecords] = await Promise.all([
    getIncomeRecords(env, from, to),
    getExpenseRecords(env, from, to),
  ]);

  const records = [...incomeRecords, ...expenseRecords]
    .filter(x => x.date && x.date >= from && x.date <= to)
    .sort((a, b) => {
      if (a.date !== b.date) return b.date.localeCompare(a.date);
      return (b.createdTime || "").localeCompare(a.createdTime || "");
    });

  const income = incomeRecords.reduce((sum, r) => sum + Number(r.amount || 0), 0);
  const myAmount = myShareAmount;
  const expense = expenseRecords.reduce((sum, r) => sum + myAmount(r), 0);
  const waste = expenseRecords.filter(r => r.waste).reduce((sum, r) => sum + myAmount(r), 0);

  const days = {};
  for (const r of records) {
    if (!days[r.date]) days[r.date] = { income: false, expense: false, waste: false, count: 0 };
    if (r.type === "income") days[r.date].income = true;
    if (r.type === "expense") days[r.date].expense = true;
    if (r.waste) days[r.date].waste = true;
    days[r.date].count += 1;
  }

  return {
    month: target.month,
    summary: {
      income,
      expense,
      balance: income - expense,
      waste,
      count: records.length,
    },
    records,
    days,
  };
}

async function getIncomeRecords(env, from, to) {
  const p = incomeProps(env);
  const filter = makeDateRangeFilter(p.date, from, to);
  const body = { sorts: [{ property: p.date, direction: "descending" }] };
  if (filter) body.filter = filter;

  const notionData = await notionQuery(env, env.NOTION_INCOME_DB_ID, body);

  return notionData.results.map(page => {
    const props = page.properties || {};
    const dateInfo = readDateRange(props, p.date);

    return {
      id: page.id,
      url: page.url,
      createdTime: page.created_time || "",
      type: "income",
      title: readTitle(props, p.title) || "수입",
      date: dateInfo.date,
      amount: readNumber(props, p.amount),
      category: readSelect(props, p.subject),
      card: readTextLike(props, p.card),
      account: readTextLike(props, p.card),
      memo: readRichText(props, p.memo),
    };
  });
}

async function getExpenseRecords(env, from, to) {
  const p = expenseProps(env);
  const filter = makeDateRangeFilter(p.date, from, to);
  const body = { sorts: [{ property: p.date, direction: "descending" }] };
  if (filter) body.filter = filter;

  const notionData = await notionQuery(env, env.NOTION_EXPENSE_DB_ID, body);

  return notionData.results.map(page => {
    const props = page.properties || {};
    const dateInfo = readDateRange(props, p.date);

    return {
      id: page.id,
      url: page.url,
      createdTime: page.created_time || "",
      type: "expense",
      title: readTitle(props, p.title) || "지출",
      date: dateInfo.date,
      amount: readNumber(props, p.amount),
      category: readSelect(props, p.subject),
      card: readTextLike(props, p.card),
      payment: readTextLike(props, p.card),
      done: readCheckbox(props, p.done),
      waste: readCheckbox(props, p.waste),
      installmentGroup: readRichText(props, p.installmentGroup),
      place: readRichText(props, p.place),
      shareKind: readSelect(props, p.shareKind),
      shareOwner: readSelect(props, p.shareOwner) || "반반",
      sharePayer: readSelect(props, p.sharePayer) || "라현",
    };
  });
}

async function searchExpenseRecords(request, env) {
  const url = new URL(request.url);
  const q = (url.searchParams.get("title") || "").trim();
  if (!q) return [];

  const p = expenseProps(env);
  const body = {
    filter: { property: p.title, title: { contains: q } },
    sorts: [{ property: p.date, direction: "descending" }],
    page_size: 100,
  };

  const notionData = await notionQuery(env, env.NOTION_EXPENSE_DB_ID, body);

  return notionData.results.map(page => {
    const props = page.properties || {};
    const dateInfo = readDateRange(props, p.date);

    return {
      id: page.id,
      url: page.url,
      type: "expense",
      title: readTitle(props, p.title) || "지출",
      date: dateInfo.date,
      amount: readNumber(props, p.amount),
      category: readSelect(props, p.subject),
      card: readTextLike(props, p.card),
      waste: readCheckbox(props, p.waste),
      installmentGroup: readRichText(props, p.installmentGroup),
    };
  });
}

async function createIncome(request, env) {
  const body = await request.json();
  const p = incomeProps(env);

  if (!body.title) throw new Error("title is required");
  if (!body.date) throw new Error("date is required");

  const properties = buildIncomeProperties(body, p);
  return notionCreatePage(env, env.NOTION_INCOME_DB_ID, properties);
}

async function updateIncome(request, env) {
  const body = await request.json();
  const p = incomeProps(env);

  if (!body.id) throw new Error("income page id is required");

  const properties = buildIncomeProperties(body, p);
  return notionUpdatePage(env, body.id, properties);
}

function buildIncomeProperties(body, p) {
  const properties = {};

  if (body.title) properties[p.title] = { title: [{ text: { content: body.title } }] };
  if (body.date) properties[p.date] = { date: { start: body.date } };
  if (body.amount !== undefined) properties[p.amount] = { number: Number(body.amount || 0) };
  if (body.category) properties[p.subject] = { select: { name: body.category } };
  if (body.card) properties[p.card] = { select: { name: body.card } };
  if (body.memo !== undefined && p.memo) properties[p.memo] = { rich_text: [{ text: { content: body.memo || "" } }] };

  return properties;
}

async function createExpense(request, env) {
  const body = await request.json();
  const p = expenseProps(env);

  if (!body.title) throw new Error("title is required");
  if (!body.date) throw new Error("date is required");

  const properties = buildExpenseProperties(body, p, true);
  return notionCreatePage(env, env.NOTION_EXPENSE_DB_ID, properties);
}

async function updateExpense(request, env) {
  const body = await request.json();
  const p = expenseProps(env);

  if (!body.id) throw new Error("expense page id is required");

  const properties = buildExpenseProperties(body, p, false);
  return notionUpdatePage(env, body.id, properties);
}


async function deleteMoneyPage(request, env) {
  const body = await request.json();

  if (!body.id) {
    throw new Error("money page id is required");
  }

  return notionArchivePage(env, body.id);
}

/* =========================
   할부 (Installment) 지출
   - 새 Notion 속성 없이는 "이 지출이 할부인지"와 "전체 삭제"를 구현할 수 없어서,
     Expense DB에 사용자가 직접 추가한 "할부그룹" 텍스트 속성에 그룹 ID를 심어 둔다.
   - 회차 표시("2/6")는 별도 속성 없이 제목에 그대로 적어서 사람이 바로 읽을 수 있게 한다.
========================= */

function addMonthsClampedDate(dateStr, n) {
  const [y, m, d] = dateStr.split("-").map(Number);
  const targetIndex = m - 1 + n;
  const targetYear = y + Math.floor(targetIndex / 12);
  const targetMonth = ((targetIndex % 12) + 12) % 12;
  const daysInTargetMonth = new Date(targetYear, targetMonth + 1, 0).getDate();
  const day = Math.min(d, daysInTargetMonth);
  return `${targetYear}-${String(targetMonth + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

async function createInstallmentExpenseGroup(request, env) {
  const body = await request.json();
  const p = expenseProps(env);

  if (!body.title) throw new Error("title is required");
  if (!body.date) throw new Error("date is required");

  const months = Math.max(2, Math.min(60, Math.round(Number(body.months || 0))));
  const totalAmount = Math.round(Number(body.totalAmount || 0));
  if (!totalAmount) throw new Error("totalAmount is required");

  const base = Math.floor(totalAmount / months);
  const remainder = totalAmount - base * months;
  const groupId = crypto.randomUUID();

  const pages = [];
  for (let i = 0; i < months; i++) {
    const dateStr = addMonthsClampedDate(body.date, i);
    const amount = base + (i === months - 1 ? remainder : 0);

    const properties = {
      [p.title]: { title: [{ text: { content: `${body.title} (할부 ${i + 1}/${months})` } }] },
      [p.date]: { date: { start: dateStr } },
      [p.amount]: { number: amount },
      [p.installmentGroup]: { rich_text: [{ text: { content: groupId } }] },
    };
    if (body.category) properties[p.subject] = { select: { name: body.category } };
    if (body.card) properties[p.card] = { select: { name: body.card } };
    if (p.done) properties[p.done] = { checkbox: true };
    if (p.waste) properties[p.waste] = { checkbox: Boolean(body.waste) };

    pages.push(await notionCreatePage(env, env.NOTION_EXPENSE_DB_ID, properties));
  }

  return { groupId, count: months, pages };
}

async function getInstallmentGroup(request, env) {
  const url = new URL(request.url);
  const groupId = url.searchParams.get("groupId");
  if (!groupId) throw new Error("groupId is required");

  const p = expenseProps(env);
  const notionData = await notionQuery(env, env.NOTION_EXPENSE_DB_ID, {
    filter: { property: p.installmentGroup, rich_text: { equals: groupId } },
    sorts: [{ property: p.date, direction: "ascending" }],
  });

  return notionData.results.map(page => {
    const props = page.properties || {};
    return {
      id: page.id,
      url: page.url,
      title: readTitle(props, p.title) || "지출",
      date: readDateRange(props, p.date).date,
      amount: readNumber(props, p.amount),
    };
  });
}

async function deleteInstallmentGroup(request, env) {
  const body = await request.json();
  if (!body.groupId) throw new Error("groupId is required");

  const p = expenseProps(env);
  const notionData = await notionQuery(env, env.NOTION_EXPENSE_DB_ID, {
    filter: { property: p.installmentGroup, rich_text: { equals: body.groupId } },
  });

  const archived = [];
  for (const page of notionData.results) {
    archived.push(await notionArchivePage(env, page.id));
  }

  return { archived: archived.length };
}

function buildExpenseProperties(body, p, isCreate) {
  const properties = {};

  if (body.title) properties[p.title] = { title: [{ text: { content: body.title } }] };
  if (body.date) properties[p.date] = { date: { start: body.date } };
  if (body.amount !== undefined) properties[p.amount] = { number: Number(body.amount || 0) };
  if (body.category) properties[p.subject] = { select: { name: body.category } };
  if (body.card) properties[p.card] = { select: { name: body.card } };
  if (p.done) properties[p.done] = { checkbox: isCreate ? true : body.done !== false };
  if (p.waste) properties[p.waste] = { checkbox: Boolean(body.waste) };

  // 공유 지출 칸: 분류가 '공유'일 때만 쓴다. 낸 사람이 라현이면 비워 둔다(비어 있으면 라현).
  if (body.category === "공유") {
    const sel = v => (v ? { select: { name: v } } : { select: null });
    if (body.place !== undefined) properties[p.place] = { rich_text: body.place ? [{ text: { content: String(body.place).slice(0, 200) } }] : [] };
    if (body.shareKind !== undefined) properties[p.shareKind] = sel(["식비", "생활", "주거", "교통", "의료", "기타"].includes(body.shareKind) ? body.shareKind : "");
    if (body.shareOwner !== undefined) properties[p.shareOwner] = sel(["라현", "시은", "반반"].includes(body.shareOwner) ? body.shareOwner : "반반");
    if (body.sharePayer !== undefined) properties[p.sharePayer] = sel(body.sharePayer === "시은" ? "시은" : "");
    if (isCreate) properties[p.shareAuthor] = { rich_text: [{ text: { content: "라현" } }] };
  }

  return properties;
}



/* =========================
   푸시 알림 (Web Push + Cron)
   - 구독 정보와 발송 기록은 PUSH_KV에 저장한다.
   - Cron(5분마다)이 아래 알림을 한국 시간 기준으로 보낸다.
     시간 있는 일정 1시간 전 / 전날 21시 다음 날 일정 / 당일 08시 할 일 묶음 / 목요일 0시 보스 초기화 / 썬데이 메이플 공개
========================= */

const PUSH_SUBS_KEY = "push:subs";
const PUSH_SENT_TTL = 60 * 60 * 24 * 3;
const APPOINTMENT_CATEGORY = "약속";
const APPOINTMENT_LEAD_MINUTES = 60;

async function loadPushSubs(env) {
  if (!env.PUSH_KV) return [];
  const raw = await env.PUSH_KV.get(PUSH_SUBS_KEY);
  if (!raw) return [];
  try { return JSON.parse(raw) || []; } catch { return []; }
}

async function savePushSubs(env, subs) {
  await env.PUSH_KV.put(PUSH_SUBS_KEY, JSON.stringify(subs));
}

async function savePushSubscription(request, env) {
  if (!env.PUSH_KV) throw new Error("PUSH_KV binding is missing");
  const body = await request.json();
  const sub = body.subscription || {};
  if (!sub.endpoint || !sub.keys?.p256dh || !sub.keys?.auth) throw new Error("invalid subscription");

  const subs = (await loadPushSubs(env)).filter(s => s.endpoint !== sub.endpoint);
  subs.push({
    endpoint: sub.endpoint,
    keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth },
    label: String(body.label || "").slice(0, 40),
    createdAt: new Date().toISOString(),
  });
  await savePushSubs(env, subs);
  return { count: subs.length };
}

async function removePushSubscription(request, env) {
  if (!env.PUSH_KV) throw new Error("PUSH_KV binding is missing");
  const body = await request.json();
  const subs = await loadPushSubs(env);
  const next = subs.filter(s => s.endpoint !== body.endpoint);
  if (next.length !== subs.length) await savePushSubs(env, next);
  return { count: next.length };
}

async function sendPushTest(request, env) {
  const body = await request.json().catch(() => ({}));
  const subs = (await loadPushSubs(env)).filter(s => !body.endpoint || s.endpoint === body.endpoint);
  if (!subs.length) throw new Error("등록된 알림 기기가 없습니다");
  return sendPushToSubs(env, subs, {
    title: "Paper Log 알림 테스트",
    body: "알림이 잘 도착했어요 🔔",
    tag: "paperlog-test",
    url: "./",
  });
}

async function sendPushToAll(env, payload) {
  const subs = await loadPushSubs(env);
  if (!subs.length) return { sent: 0, failed: 0 };
  return sendPushToSubs(env, subs, payload);
}

async function sendPushToSubs(env, subs, payload) {
  const results = await Promise.all(subs.map(async sub => {
    try {
      const res = await sendWebPush(env, sub, JSON.stringify(payload));
      return { endpoint: sub.endpoint, status: res.status };
    } catch (err) {
      return { endpoint: sub.endpoint, status: 0, error: err.message };
    }
  }));

  // 만료된 구독(404/410)은 정리한다.
  const gone = new Set(results.filter(r => r.status === 404 || r.status === 410).map(r => r.endpoint));
  if (gone.size) {
    const all = await loadPushSubs(env);
    await savePushSubs(env, all.filter(s => !gone.has(s.endpoint)));
  }

  const sent = results.filter(r => r.status >= 200 && r.status < 300).length;
  return { sent, failed: results.length - sent, results };
}

/* ---- 예약 알림 ---- */

function kstWeekday() {
  const p = kstNowParts();
  return new Date(Date.UTC(p.year, p.month - 1, p.day)).getUTCDay();
}

function addDaysKey(dateText, days) {
  const [y, m, d] = dateText.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

// 한국 시간 dateText+time을 "오늘 0시 기준 분"으로 바꾼다 (내일이면 +1440).
function kstMinutesFrom(todayKey, dateText, time) {
  const [h, mi] = time.split(":").map(Number);
  const dayDiff = Math.round((Date.parse(`${dateText}T00:00:00Z`) - Date.parse(`${todayKey}T00:00:00Z`)) / 86400000);
  return dayDiff * 1440 + h * 60 + mi;
}

/* 해빗 알림: 앱이 해빗 목록(알림 설정)과 최근 체크를 PUSH_KV에 저장해 두면,
   Cron이 정한 요일·날짜·시간(한국 시간)에 알림을 보낸다. 그날 이미 체크했으면 보내지 않는다. */
const HABIT_KV_KEY = "habits:v1";
const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

function cleanHabitAlarm(a) {
  if (!a || typeof a !== "object" || !HHMM.test(a.time || "")) return null;
  const nums = (v, lo, hi) => [...new Set((Array.isArray(v) ? v : []).map(Number).filter(n => Number.isInteger(n) && n >= lo && n <= hi))];
  if (a.rep === "day") return { rep: "day", time: a.time };
  if (a.rep === "week") { const days = nums(a.days, 0, 6); return days.length ? { rep: "week", days, time: a.time } : null; }
  if (a.rep === "month") { const dates = nums(a.dates, 1, 32); return dates.length ? { rep: "month", dates, time: a.time } : null; }
  return null;
}

async function loadHabitData(env) {
  try { return JSON.parse((await env.PUSH_KV.get(HABIT_KV_KEY)) || "null") || { habits: [], checks: {} }; } catch { return { habits: [], checks: {} }; }
}

function trimHabitChecks(checks) {
  const since = addDaysKey(kstTodayKey(), -3), out = {};
  for (const [k, v] of Object.entries(checks || {})) if (v && /__\d{4}-\d{2}-\d{2}$/.test(k) && k.slice(-10) >= since && k.length <= 120) out[k] = 1;
  return out;
}

async function saveHabitData(request, env) {
  if (!env.PUSH_KV) throw new Error("PUSH_KV binding is missing");
  const b = await request.json().catch(() => ({}));
  const habits = (Array.isArray(b.habits) ? b.habits : []).slice(0, 50)
    .map(h => ({ id: String(h?.id || "").slice(0, 40), name: String(h?.name || "").slice(0, 60), alarm: cleanHabitAlarm(h?.alarm) }))
    .filter(h => h.id && h.name);
  const checks = trimHabitChecks(b.checks);
  await env.PUSH_KV.put(HABIT_KV_KEY, JSON.stringify({ habits, checks, updatedAt: new Date().toISOString() }));
  return { habits: habits.length, alarms: habits.filter(h => h.alarm).length };
}

async function saveHabitCheck(request, env) {
  if (!env.PUSH_KV) throw new Error("PUSH_KV binding is missing");
  const b = await request.json().catch(() => ({}));
  const id = String(b.id || "").slice(0, 40), date = String(b.date || "");
  if (!id || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return { saved: false };
  const data = await loadHabitData(env);
  const checks = data.checks || {};
  if (b.done) checks[`${id}__${date}`] = 1; else delete checks[`${id}__${date}`];
  data.checks = trimHabitChecks(checks);
  await env.PUSH_KV.put(HABIT_KV_KEY, JSON.stringify(data));
  return { saved: true };
}

async function pushHabitReminders(env, today, nowMin) {
  const data = await loadHabitData(env);
  const list = (data.habits || []).filter(h => h.alarm);
  if (!list.length) return;
  const [y, m, d] = today.split("-").map(Number);
  const wd = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  for (const h of list) {
    const a = h.alarm;
    const hit = a.rep === "day"
      || (a.rep === "week" && (a.days || []).includes(wd))
      || (a.rep === "month" && ((a.dates || []).includes(d) || ((a.dates || []).includes(32) && d === lastDay)));
    if (!hit) continue;
    const [hh, mm] = a.time.split(":").map(Number);
    const late = nowMin - (hh * 60 + mm);
    if (late < 0 || late >= 15) continue; // Cron이 5분마다 돌므로 정한 시각부터 15분 안에 한 번
    if (data.checks?.[`${h.id}__${today}`]) continue;
    if (!(await markPushSent(env, `sent:habit:${h.id}:${today}`))) continue;
    await sendPushToAll(env, { title: `🌱 ${h.name}`, body: "해빗 체크할 시간이에요.", tag: `habit-${h.id}`, url: "./?open=habit" });
  }
}

async function markPushSent(env, key, ttl = PUSH_SENT_TTL) {
  if (await env.PUSH_KV.get(key)) return false;
  await env.PUSH_KV.put(key, "1", { expirationTtl: ttl });
  return true;
}

function internalRequest(path) {
  return new Request(`https://paperlog.internal${path}`);
}

function scheduleDetailText(item) {
  const parts = [];
  if (item.category) parts.push(`[${item.category}]`);
  parts.push(item.title);
  const tags = (item.memoTags || []).filter(Boolean);
  if (tags.length) parts.push(`· ${tags.join(", ")}`);
  return parts.join(" ");
}

async function runPushCron(env) {
  if (!env.PUSH_KV || !env.VAPID_PRIVATE_KEY || !env.VAPID_PUBLIC_KEY) return;
  const subs = await loadPushSubs(env);
  if (!subs.length) return;

  const now = kstNowParts();
  const today = kstTodayKey();
  const tomorrow = addDaysKey(today, 1);
  const nowMin = now.hour * 60 + now.minute;
  const jobs = [pushAppointmentReminders(env, today, tomorrow, nowMin)];

  if (now.hour === 21) jobs.push(pushTomorrowSchedules(env, tomorrow));
  if (now.hour === 8) jobs.push(pushTodayTodos(env, today));
  if (now.hour === 0 && kstWeekday() === 4) jobs.push(pushBossReset(env, today));
  if (SUNDAY_MAPLE_CHECK_DAYS.has(kstWeekday()) && now.minute % 15 < 5) jobs.push(pushSundayMaple(env));
  jobs.push(pushHabitReminders(env, today, nowMin));

  const results = await Promise.allSettled(jobs);
  results.filter(r => r.status === "rejected").forEach(r => console.error("push cron failed:", r.reason));
}

async function pushAppointmentReminders(env, today, tomorrow, nowMin) {
  const items = await getSchedules(internalRequest(`/api/schedule?from=${today}&to=${tomorrow}`), env);
  // 분류와 상관없이 시간이 정해진 일정이면 1시간 전에 알린다 (취소된 일정 제외).
  const targets = items.filter(item =>
    item.time &&
    !item.canceled &&
    item.date === item.originalDate
  );

  for (const item of targets) {
    const diff = kstMinutesFrom(today, item.date, item.time) - nowMin;
    if (diff <= 0 || diff > APPOINTMENT_LEAD_MINUTES) continue;
    if (!(await markPushSent(env, `sent:appt:${item.id}:${item.date}T${item.time}`))) continue;

    const when = diff >= 55 ? "1시간 후" : `${diff}분 후`;
    const kind = item.category === APPOINTMENT_CATEGORY ? "약속" : "일정";
    await sendPushToAll(env, {
      title: `⏰ ${when} ${kind} · ${item.time}`,
      body: scheduleDetailText(item),
      tag: `appt-${item.id}`,
      url: "./?tab=calendar",
    });
  }
}

async function pushTomorrowSchedules(env, tomorrow) {
  if (!(await markPushSent(env, `sent:eve:${tomorrow}`))) return;
  const items = await getSchedules(internalRequest(`/api/schedule?from=${tomorrow}&to=${tomorrow}`), env);
  const targets = items
    .filter(item => item.date === item.originalDate)
    .sort((a, b) => (a.time || "99:99").localeCompare(b.time || "99:99"));

  for (const item of targets) {
    await sendPushToAll(env, {
      title: `📅 내일 ${item.time || "하루 종일"} 일정`,
      body: scheduleDetailText(item),
      tag: `eve-${item.id}-${tomorrow}`,
      url: "./?tab=calendar",
    });
  }
}

async function pushTodayTodos(env, today) {
  if (!(await markPushSent(env, `sent:todo:${today}`))) return;
  const items = await getTodos(internalRequest(`/api/todo?from=${today}&to=${today}`), env);
  const targets = items.filter(item => !item.done && item.originalEndDate === today);
  if (!targets.length) return;

  const lines = targets.slice(0, 8).map(item => `• ${item.title}`);
  if (targets.length > 8) lines.push(`외 ${targets.length - 8}개`);
  await sendPushToAll(env, {
    title: `✅ 오늘 마감 할 일 ${targets.length}개`,
    body: lines.join("\n"),
    tag: `todo-${today}`,
    url: "./?tab=calendar",
  });
}

async function pushBossReset(env, today) {
  if (!(await markPushSent(env, `sent:boss:${today}`))) return;
  await sendPushToAll(env, {
    title: "🔄 보스 주간 초기화",
    body: "이번 주 보스가 초기화됐어요. 새 주차 보스를 시작해 보세요!",
    tag: `boss-${today}`,
    url: "./",
  });
}

// 썬데이 메이플은 보통 금요일에 공지되므로 목~일에만 15분마다 이벤트 목록을 확인한다.
const SUNDAY_MAPLE_CHECK_DAYS = new Set([4, 5, 6, 0]);
const SUNDAY_MAPLE_KEYWORDS = ["썬데이", "SUNDAY", "SUN DAY"];
const MAPLE_EVENTS_URL = "https://mapleboss.hyunra94.workers.dev/api/events";

async function pushSundayMaple(env) {
  // 같은 계정의 workers.dev끼리는 공개 fetch가 막힐 수 있어 서비스 바인딩(MAPLE_WORKER)을 우선 쓴다.
  const res = env.MAPLE_WORKER ? await env.MAPLE_WORKER.fetch(MAPLE_EVENTS_URL) : await fetch(MAPLE_EVENTS_URL);
  if (!res.ok) throw new Error(`maple events fetch failed ${res.status}`);
  const data = await res.json();
  const events = (data.events || []).filter(e => {
    const title = String(e.title || "").toUpperCase();
    return SUNDAY_MAPLE_KEYWORDS.some(k => title.includes(k));
  });

  for (const event of events) {
    const id = event.url || event.title;
    if (!(await markPushSent(env, `sent:sunday:${id}`, 60 * 60 * 24 * 14))) continue;
    await sendPushToAll(env, {
      title: "🍁 썬데이 메이플 공개!",
      body: event.title,
      tag: `sunday-${id}`,
      url: event.url || "https://maplestory.nexon.com/News/Event",
    });
  }
}

/* ---- Web Push 암호화 (RFC 8291 aes128gcm) + VAPID (RFC 8292) ---- */

const textEnc = new TextEncoder();

function b64uEncode(buf) {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function b64uDecode(str) {
  const b64 = str.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(str.length / 4) * 4, "=");
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function concatBytes(...arrays) {
  const out = new Uint8Array(arrays.reduce((n, a) => n + a.length, 0));
  let offset = 0;
  for (const a of arrays) { out.set(a, offset); offset += a.length; }
  return out;
}

async function hmacSha256(key, data) {
  const k = await crypto.subtle.importKey("raw", key, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", k, data));
}

async function vapidAuthorization(env, endpoint) {
  const header = b64uEncode(textEnc.encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const claims = b64uEncode(textEnc.encode(JSON.stringify({
    aud: new URL(endpoint).origin,
    exp: Math.floor(Date.now() / 1000) + 12 * 60 * 60,
    sub: env.VAPID_SUBJECT || "mailto:paperlog@example.com",
  })));
  const unsigned = `${header}.${claims}`;

  const pub = b64uDecode(env.VAPID_PUBLIC_KEY);
  const key = await crypto.subtle.importKey("jwk", {
    kty: "EC",
    crv: "P-256",
    x: b64uEncode(pub.slice(1, 33)),
    y: b64uEncode(pub.slice(33, 65)),
    d: env.VAPID_PRIVATE_KEY,
    ext: true,
  }, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, textEnc.encode(unsigned));

  return `vapid t=${unsigned}.${b64uEncode(sig)}, k=${env.VAPID_PUBLIC_KEY}`;
}

async function encryptPushPayload(sub, plaintext) {
  const uaPublic = b64uDecode(sub.keys.p256dh);
  const authSecret = b64uDecode(sub.keys.auth);

  const asKeys = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const asPublic = new Uint8Array(await crypto.subtle.exportKey("raw", asKeys.publicKey));
  const uaKey = await crypto.subtle.importKey("raw", uaPublic, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const ecdhSecret = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: uaKey }, asKeys.privateKey, 256));

  const prkKey = await hmacSha256(authSecret, ecdhSecret);
  const ikm = await hmacSha256(prkKey, concatBytes(textEnc.encode("WebPush: info\0"), uaPublic, asPublic, new Uint8Array([1])));

  const salt = crypto.getRandomValues(new Uint8Array(16));
  const prk = await hmacSha256(salt, ikm);
  const cek = (await hmacSha256(prk, concatBytes(textEnc.encode("Content-Encoding: aes128gcm\0"), new Uint8Array([1])))).slice(0, 16);
  const nonce = (await hmacSha256(prk, concatBytes(textEnc.encode("Content-Encoding: nonce\0"), new Uint8Array([1])))).slice(0, 12);

  const aesKey = await crypto.subtle.importKey("raw", cek, { name: "AES-GCM" }, false, ["encrypt"]);
  const record = concatBytes(textEnc.encode(plaintext), new Uint8Array([2]));
  const ciphertext = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, aesKey, record));

  const recordSize = new Uint8Array([0, 0, 16, 0]); // 4096
  return concatBytes(salt, recordSize, new Uint8Array([asPublic.length]), asPublic, ciphertext);
}

async function sendWebPush(env, sub, payloadText) {
  const body = await encryptPushPayload(sub, payloadText);
  return fetch(sub.endpoint, {
    method: "POST",
    headers: {
      "Authorization": await vapidAuthorization(env, sub.endpoint),
      "Content-Encoding": "aes128gcm",
      "Content-Type": "application/octet-stream",
      "TTL": "86400",
      "Urgency": "high",
    },
    body,
  });
}
