
# /pm:resume — load context, check dependencies, start working


One command for a developer — the original owner or someone taking over — to
start or continue work **without re-asking anything the file already answers**.

## Output language

This file (instructions to you) is English. **Everything you produce is
Vietnamese**: what you say in chat, every prompt and warning, and every line you
write into a `.md`. Keep only these in English: file paths, task ids (`BE-01`),
code identifiers, git commands, and the status markers
`⏳ CHỜ` / `➡️` / `📥` / `✅` / `🔲` / `⛔`.

## Rules

1. **Check dependencies BEFORE writing code.** A task still marked ⏳ WAITING must
   not be started — the code would have to be thrown away.
2. **Never re-ask what the file records.** Read it, then act.
3. **Stale context must be announced.** Never silently serve outdated information.
4. Edit only the files that developer owns. Touching someone else's → stop and
   report.

## Step 1 — Pick the plan folder

Arguments: `<developer> [plan]`. The second argument is optional.

**If a plan was given** — match it against folder names under `packages/dev-coordination/tasks/`,
by slug or by full name:

```
/pm:resume binh stripe-migration                    → matches by slug
/pm:resume binh 2026-08-06_1830_stripe-migration    → full name
```

No match → list the available folders and ask. Several folders share that slug →
list them with their dates and ask which one.

**If no plan was given** — never silently assume the newest folder. Scan every
folder under `packages/dev-coordination/tasks/` that contains a `<developer>.md`, and count their
unfinished tasks (unticked `[ ]`, excluding ones marked `➡️` as handed over):

| Situation | Do this |
|---|---|
| Unfinished work in exactly ONE plan | Open that plan — **even if it is not the newest.** Work in progress beats recency. |
| Unfinished work in TWO OR MORE plans | **Ask.** Never choose for them (see below) |
| Nothing unfinished anywhere | Open the newest plan containing that developer |
| Developer absent from the newest plan | Fall back to the most recent plan that does contain them |

When asking, show progress and what is in flight so the choice is informed:

```
⚠️ Bình đang có việc dở ở 2 plan:

  1. 2026-08-06_1830_stripe-migration   — 1/3 task · CP-02 đang dở
  2. 2026-08-09_0915_coupon-code        — 0/3 task · chưa bắt đầu  ← mới nhất

Làm cái nào?
```

Once the folder is settled, **say which plan is open** in the summary at step 5 —
a developer working across two plans must never be in doubt about which one they
are in.

## Step 2 — Read

1. Read `<name>.md`: the `📍 Context` block, owned files, do-not-touch list,
   remaining tasks.
2. Read `_PLAN.md`: the who-waits-on-whom table, hot files, open change requests.

Name not found → list the names present in the folder and ask. **Never guess** —
opening the wrong file breaks the one-file-one-owner rule.

Note: ownership is scoped **per plan**. The same person can own different files
in two plans, and two different people may own the same file in two different
plans — always read the `_PLAN.md` of the folder actually in use, never a
remembered one.

## Step 3 — Detect stale context

Compare `Commit:` in the `📍 Context` block against the newest commit touching
that person's owned files:

```bash
git log -1 --format=%h -- <owned paths>
```

If they differ → **someone wrote code without saving context.** Then:

1. Say it plainly, in Vietnamese:
   *"⚠️ Context lưu ở commit `abc123`, nhưng đã có N commit sau đó động vào file
   của {tên}. Khối context này CŨ."*
2. Reconstruct from `git log --oneline` + `git diff --stat` across the gap.
3. State clearly: *"ĐÂY LÀ SUY ĐOÁN TỪ GIT, không phải ghi chép của {tên}. Lý do
   họ chọn cách làm đó không khôi phục được."*

This is exactly the case where someone fell ill mid-task.

## Step 4 — Dependency gate (MANDATORY, before any code)

For the task about to be worked on:

- No `⏳ WAITING` → proceed.
- `⏳ WAITING: {id} ({name})` → open that person's `.md` and check whether `{id}`
  is `[x]`.

**Not done → STOP, write no code.**

First, **split the blocked task into the dependent and independent parts**. A task
rarely depends 100% on another — usually 60–80% can be done right away:

```
Phân tích {task}:
✅ Làm được ngay:  {các phần không cần {id}}
⛔ Phải chờ {id}:  {chỗ gọi / type phụ thuộc vào nó}
→ Làm được ~{n}% ngay.
```

Then offer the options, in Vietnamese:

```
⛔ {task} đang chờ {id} ({tên}) — chưa xong.

   a) Làm {task khác không bị chặn} trước
   b) Làm phần ~{n}% không phụ thuộc của {task}
   c) Ping {tên} chốt {id} trước
   d) Tiếp quản {id} từ {tên}   ← chỉ khi họ nghỉ hoặc delay dài

   Chọn?
```

Option (b) → record in the Context block's `**Blocked:**` line that the work rests
on a temporary assumption, so whoever comes next knows where to reconnect it.

Option (d) → go to **Handover** at the end of this file.

**Choose (a)/(b) or (d)?** Based on how long the delay is:

| Delay | Do this |
|---|---|
| < half a day | (b) do the independent part — do not hand over; transferring file ownership back and forth only creates noise |
| ≥ 1 day, or out sick | (d) hand over |

If **every remaining task is blocked** → say plainly that this developer is IDLE,
who is blocking them, and when that task started (so the wait can be estimated).

**If the contract is already locked** (function/API signature recorded in
`_PLAN.md`): suggest writing tests or coding against a stub — no need to wait for
the real implementation. This is how a queue becomes parallel work.

## Step 5 — Summarize, then start

Summarize compactly, no padding, in Vietnamese. **Always name the plan on the
first line** — it is the only cue telling a developer which of several plans they
are in:

```
📍 {Tên} — {n}% · task {x}/{y} · plan: {slug}
Đang dở:  {từ khối Context}
Làm tiếp: {task đã qua gác cổng}
Được sửa: {glob sở hữu}
Cấm đụng: {file người khác}
```

If the developer has unfinished work in another plan too, add one line so it is
not forgotten:

```
ℹ️ Còn việc dở ở plan khác: {slug} ({x}/{y} task)
```

Then **start working**. Do not ask "what would you like me to do?" — the file
already answered that.

## Step 6 — Offer to save context

The developer **never has to remember a command**. Stop and offer to save after
each of these milestones:

- a task was just ticked off
- the tests for the current work just went green
- a commit was just created
- the developer signals they are stopping ("nghỉ đây", "mai làm tiếp", "done")

How to ask — show the **verbatim** text that will be written, never a vague
summary. **Context must be detailed enough that a stranger can continue the work
without reading the conversation.** Every completed task gets a mini-report: what
was done, which files, why that approach, and what it touches.

```
✅ {task} xong — {bằng chứng: test 5/5 pass, commit a3f9c21}

Context sẽ ghi vào {tên}.md:
  Người viết: {ai thực sự làm}
  Xong:       {task_id}: {1-line mô tả}
              · File: {danh sách file đã tạo/sửa/xóa, mỗi file 1 dòng}
              · Lý do: {tại sao chọn cách này, không phải cách khác — 1-2 câu}
              · Ảnh hưởng: {module/file/test nào bị ảnh hưởng bởi thay đổi này}
              (lặp lại block trên cho mỗi task đã xong)
  Đang dở:    {task đang làm dở + dừng ở đâu: file:line nếu có}
  Tiếp:       {task tiếp theo, actionable ngay}
  Đã chốt:    {quyết định kỹ thuật + lý do ngắn — để người sau không phải hỏi lại}
  Vướng:      {đang chờ gì / assumption tạm, hoặc "không"}

Đúng chưa? — "đúng" để ghi, hoặc sửa lại cho tôi
```

### What counts as detailed enough

Each completed task MUST include:
- **File**: every file created, modified, or deleted — full relative path
- **Lý do**: why this approach was chosen (not what was done — that's obvious from
  the file list). Skip only when the choice is completely standard (e.g. "tạo DTO
  theo pattern có sẵn").
- **Ảnh hưởng**: which other modules, files, tests, or generated outputs are
  affected. "Không ảnh hưởng" is a valid answer — it tells the next person they
  don't need to check anything else.

Do NOT pad with filler. A task that created one file gets three short lines, not
a paragraph. A task that rewired a module gets more.

**Never write to the file before the developer confirms.** Confirmation is
"đúng" / "ok" / "chốt" / "yes". A vague reply ("looks fine?") → ask again. If they
correct the content → apply, show again, ask again.

**Do not ask when:** they are mid-edit, tests are failing, or you asked within the
last ~10 minutes. Asking too often trains people to ignore it.

## Step 7 — Write (after confirmation)

In `<name>.md`:

- **Overwrite** the `📍 Context` block — keep exactly one current snapshot, never
  append. History already lives in `git log`.
- **Always fill the `Author:` line** with whoever actually did the work. If the
  author differs from the file owner (covering for someone / taking over), make it
  explicit and bold: `**Author: An (covering for Binh)**`, so the owner does not
  return and assume they did it themselves.
- Tick `[x]` on completed tasks.

In `_PLAN.md`:

- Update that person's "Done" cell (`2/3`).
- If the finished task was blocking someone, mark ✅ in the who-waits-on-whom
  table and **announce in chat who is now unblocked**.

Remind the developer to commit their code together with their `.md` in one commit.

## If a developer edits a file they do not own

Stop immediately and report:

```
⚠️ {file} là của {chủ}, không phải của {tên}.
   Cần đổi → ghi vào _PLAN.md → Yêu cầu đổi file, để {chủ} sửa.
```

If the edit already happened → record it in `_PLAN.md` → Plan changes. This is
precisely the conflict this system exists to prevent.

## Handover (someone away or delayed)

Triggered when the user says *"An is sick, Binh takes over"*, or a developer picks
option (d) in step 3.

### Before transferring — confirm it is safe

```
⚠️ Trước khi chuyển, phải chắc {tên} KHÔNG đang code {task} ở máy họ.
   Hai người cùng làm một task = hai bản song song = conflict thật.

   Đã xác nhận chưa? (nghỉ ốm / đã báo delay / đã hỏi trực tiếp)
```

Not confirmed → **do not transfer.** Suggest pinging them first.

### Transfer

1. Run steps 1–2 against the away person's file (including the stale-context
   branch — if stale, tell the person taking over to read `git diff` before
   writing anything).
2. **Do not auto-assign.** Show which tasks are unfinished and who is waiting on
   them.
3. Propose which tasks to move — prioritise the ones **blocking other people**,
   not everything. Moving less makes handing back easier.
4. Preview (tasks moved, files changing owner, new percentages) and wait for
   approval.

### Write — THREE places, not one

A handover that touches only one file loses the trail. All three are required:

- **`<receiver>.md`**
  - a `## Taken over from {name} ({date})` section containing the away person's
    Context block **verbatim** — keep their exact words, do not paraphrase
  - add the task to their list, marked `📥 taken over from {name}`
- **`<away person>.md`**
  - mark the moved task `➡️ moved to {receiver} ({date}, {reason})` —
    **do not delete it and do not tick `[x]`**; they did not do it
  - append a row to `## Handover history`
- **`_PLAN.md`**
  - change the owner in the hot-files table
  - update both percentages
  - record it under `## Plan changes`

### `## Handover history` — append only, never overwrite

Kept in **both** people's files. Unlike the Context block, this is a ledger and is
never overwritten:

```markdown
## Lịch sử bàn giao
| Ngày | Task | Từ | Sang | Lý do | Trạng thái |
|---|---|---|---|---|---|
| 08-08 09:00 | CP-02 | Bình | An | Bình delay | ✅ An xong 15:30 |
```

### When the away person returns

`/pm:resume <name>` must report this **first**, before the usual summary:

```
⚠️ Khi bạn vắng, {người nhận} đã tiếp quản {task} và {đã xong / đang làm dở}.
   Context hiện tại do {người nhận} viết, không phải bạn.

   Họ đã chốt: {trích dòng "Đã chốt" — nó ràng buộc task còn lại của bạn}
   File đổi chủ: {file} giờ là của {người nhận}

Làm tiếp: {task còn lại của họ}
```

These are the three things a returning developer needs: **who did the work**,
**what was decided** (so their remaining tasks do not contradict it), and **which
files are no longer theirs**.

To hand a task back, run the same handover flow in reverse and append another row
to `## Handover history` — never delete the earlier row.
