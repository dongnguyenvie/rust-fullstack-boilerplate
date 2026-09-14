
# /pm:split — split work, no conflicts


Split one requirement across N developers on a **single shared branch**. The only
hard priority: **no file is ever edited by two people**. Everything else stays
light.

## Output language

This file (instructions to you) is English. **Everything you produce is
Vietnamese**: what you say in chat, the brainstorm options, the preview, and every
generated `.md` — headings, labels, task titles and all. Keep only these in
English: file paths, task ids (`BE-01`), code identifiers, git commands, and the
status markers `⏳ CHỜ` / `➡️` / `📥` / `✅` / `🔲`.

## Rules

1. **Write nothing before the user approves the preview.** Everything up to that
   point lives in chat only.
2. **One file, one owner.** Two tasks needing the same file → resolve before
   showing the preview.
3. **Do not over-interrogate.** You need only: the requirement, the head count,
   and the names. Never ask for allocation %, hours per day, or capacity.
4. **Always brainstorm before splitting** (step 2). Never split silently.
5. Workload is expressed as a **percentage of the total**, never in hours.
6. A task depending on someone else **must be marked**, so `/pm:resume` can block
   on it.

## Step 0 — Warn about unfinished plans

Before anything else, scan `packages/dev-coordination/tasks/` for existing plans with unticked
tasks. Found any → warn, because a second plan means people juggling two at once:

```
⚠️ Có plan chưa xong: {slug} ({x}/{y} task)
   Còn dở: {tên} ({n} task) · {tên} ({n} task)

   Chia plan mới bây giờ = 2 plan chạy song song.

   a) Vẫn chia (mọi người làm 2 plan cùng lúc)
   b) Xem plan cũ trước
```

Only proceed on an explicit choice. This is a warning, not a block — running two
plans in parallel is legitimate (an urgent request landing mid-sprint), it just
must be deliberate.

## Step 1 — Intake

Exactly three things:

- the requirement (pasting the client's text verbatim is fine)
- how many people
- each person's name

Missing names → ask one question: *"What are the 3 names?"* Nothing else. If no
branch is given, use the current one (`git branch --show-current`).

## Step 2 — Scan the code, then brainstorm (MANDATORY)

Scan for real; never split from the wording of the requirement alone.

1. **Impact area** — which files/directories this requirement touches.
2. **Hot files** — files many changes must pass through: schema/migrations,
   shared enums/constants, resolver/router registries, DI/module registration,
   generated files, barrel `index` files, config. This is where conflicts are
   born.
3. **Dependencies** — which part must wait on which (contract, type, schema).

Then **present 2–3 splitting strategies** and let the user choose. State the
trade-off for each. Speak Vietnamese:

```
Quét xong. File nóng: <liệt kê + vì sao nóng>

A. Theo tầng (BE / FE / Admin)
   → conflict thấp nhất; nhược: FE phải chờ contract từ BE

B. Theo feature (mỗi người một luồng xuyên tầng)
   → song song ngay; nhược: cả N cùng đụng <file nóng> ⚠️

C. Lai (một người chốt schema + contract trước, rồi fan-out)
   → an toàn nhất; nhược: mất nửa ngày đầu

Đề xuất: <chọn 1 + lý do 1 câu>. Chọn cách nào?
```

If a generated directory is in the impact area (e.g. GraphQL codegen), **say so
plainly**: two people running the generator produce conflicting diffs, so exactly
one person must own it, or the edits must be sequenced.

## Step 3 — Assign and eliminate conflicts

Once the user picks a strategy:

1. Break the work into tasks, each roughly 0.5–2 days. Use short ids
   (`BE-01`, `FE-02`).
2. Assign tasks to people; **cluster one person's tasks in the same area of the
   codebase** — locality reduces accidental overlap.
3. Build the **file → owner** table. Any file with two owners must be resolved,
   in this order of preference:
   - move a task to a different person (best)
   - single owner; others **request the change via `_PLAN.md`**
   - sequenced: define who edits first, merges, then who pulls and follows
4. Mark every dependent task: `⏳ WAITING: <task-id> (<name>)`.
5. Assign each person a **workload percentage** — a rough estimate from the
   number and size of their tasks, totalling 100%. Precision is not the point.

Do not proceed to step 4 until **every file has exactly one owner**.

## Step 4 — Preview (wait for approval)

Print to chat, **writing nothing yet**:

- the chosen strategy and each person's %
- who does what, and which tasks are ⏳ waiting on whom
- the hot-file → owner table
- one question: approve, or change something?

Only `"ok"` / `"chốt"` / `"đồng ý"` / `"accept"` proceeds to step 5.
If the user requests a change → apply it, **rebuild the file → owner table**
(moving a task easily creates a new overlap), and preview again.

If a clean split is **impossible** (hot files that cannot be separated, or a
dependency chain that is too long): say so plainly instead of forcing it. Offer
two options: cut scope, or have one person lay the foundation first and then fan
out.

## Step 5 — Generate (only after approval)

Create `packages/dev-coordination/tasks/<YYYY-MM-DD_HHmm>_<slug>/` (local time; short kebab-case
slug):

- `_PLAN.md`
- one `<name>.md` per person (kebab-case, **diacritics stripped**:
  `Bình` → `binh.md`)

Content must **match the approved preview exactly** — do not re-plan while
writing.

Afterwards print the folder tree and tell each developer to run
`/pm:resume <name>` to start.

Both templates below are written in Vietnamese on purpose — developers read these
files every day. Reproduce the labels exactly as shown.

### Template — `_PLAN.md`

```markdown
# {Tiêu đề} · branch `{branch}`

> Tạo: {YYYY-MM-DD HH:mm} · Cách chia: {A/B/C + lý do 1 câu}

## Yêu cầu
{tóm tắt 2–4 dòng}

## Phân công
| Người | % | File | Xong |
|---|---|---|---|
| {tên} | {n}% | [{slug}.md](./{slug}.md) | 0/{n} |

## Ai chờ ai
| Task | Chờ | Của | Xong chưa |
|---|---|---|---|
| {id} | {id chờ} | {tên} | 🔲 |

## File nóng — một chủ duy nhất
| File | Chủ | Cần đổi thì |
|---|---|---|
| {path} | {tên} | ghi vào bảng dưới |

## Yêu cầu đổi file của người khác
| Ngày | Ai xin | Chủ file | File | Cần gì | Xong chưa |
|---|---|---|---|---|---|

## Luật
1. Chỉ làm trên branch `{branch}`, pull trước mỗi phiên.
2. Chỉ sửa file mình sở hữu. Cần file người khác → ghi vào bảng trên để chủ file
   sửa, đừng tự sửa.
3. Vào việc bằng `/pm:resume <tên>` — nó check phụ thuộc trước khi cho code.
4. Commit code kèm file `.md` của mình trong cùng một commit.

## Thay đổi kế hoạch
| Ngày | Ai | Đổi gì |
|---|---|---|
```

### Template — `<tên>.md`

```markdown
# {Tên} — {n}% khối lượng

## 📍 Context
> Cập nhật: {chưa bắt đầu} · Commit: — · Người viết: —
> **Xong:** —
> **Đang dở:** —
> **Tiếp:** {task đầu tiên không bị chặn}
> **Đã chốt:** —
> **Vướng:** —

<!-- "Người viết" = ai thực sự làm. Khác chủ file (làm hộ / tiếp quản) thì ghi rõ,
     ví dụ: **Người viết: An (tiếp quản hộ Bình)** -->

<!-- Khi task xong, Xong phải ghi chi tiết:
     {task_id}: {mô tả}
     · File: {file tạo/sửa/xóa — full path}
     · Lý do: {tại sao chọn cách này}
     · Ảnh hưởng: {module/file/test nào bị ảnh hưởng}
-->

## Lịch sử bàn giao
<!-- Chỉ nối thêm, KHÔNG ghi đè. Trống nếu chưa từng bàn giao. -->
| Ngày | Task | Từ | Sang | Lý do | Trạng thái |
|---|---|---|---|---|---|

## Sở hữu (chỉ {tên} sửa)
{path hoặc glob, mỗi dòng một cái}

## Cấm đụng
| File | Chủ |
|---|---|
| {path} | {tên} |

Cần đổi → ghi vào `_PLAN.md` → Yêu cầu đổi file, đừng tự sửa.

## Việc
- [ ] `{id}` {tiêu đề}   ✅ làm được ngay
- [ ] `{id}` {tiêu đề}   ⏳ CHỜ: {id} ({tên})
      Xong khi: {1 dòng, kiểm chứng được}

## Cách làm việc
- Vào việc / làm tiếp: `/pm:resume {slug}`
- Agent sẽ tự đề nghị lưu context khi xong việc — chỉ cần trả lời "đúng".
```
