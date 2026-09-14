
# /pm:save — save context manually


Checkpoint the current state into `<name>.md`. Usually **not needed** —
`/pm:resume` already offers to save at every milestone. This is the escape hatch
for saving mid-stream: switching machines, leaving unexpectedly, or right before
a large refactor.

## Output language

This file (instructions to you) is English. **Everything you produce is
Vietnamese**: what you say in chat and every line written into a `.md`. Keep only
these in English: file paths, task ids, code identifiers, git commands, and the
status markers.

## Rules

1. **Overwrite, never append.** The `📍 Context` block is always one current,
   clean snapshot. History already lives in `git log`.
2. **Show first, write second.** Never touch the file before the developer
   confirms.
3. **Clean data, not a diary.** Record only what the next person needs in order
   to continue.

## Step 0 — Pick the plan folder

Arguments: `<developer> [plan]`. Same resolution rules as `/pm:resume` step 1 —
match the optional plan argument by slug or full folder name; with no argument,
prefer the plan where that developer has unfinished work, and **ask** if there is
unfinished work in two or more plans.

Saving into the wrong plan is worse than not saving: it strands the real context
and pollutes an unrelated one. When in doubt, ask.

## Step 1 — Build the content

From the running session (and `git log` / `git diff` where needed), fill six
fields. **Context must be detailed enough that a stranger can continue the work
without reading the conversation.**

| Field | Record | Do not record |
|---|---|---|
| **Người viết** | Who actually did this work; flag it if they are covering for the file owner | — |
| **Xong** | Per task: task id + description, files created/modified/deleted, why this approach, what's affected (see format below) | A narrative of the process |
| **Đang dở** | What is half-finished and where it stopped (`file:line` if useful) | "still coding" |
| **Tiếp** | The concrete next step, actionable immediately | "carry on with the rest" |
| **Đã chốt** | Technical decisions + a short why, so the next person need not re-litigate | Anything obvious from reading the code |
| **Vướng** | What is being waited on, or the temporary assumption in play | "không" if there is none |

### Detail level for completed tasks

Each completed task in `Xong` MUST include:
- **File**: every file created, modified, or deleted — full relative path
- **Lý do**: why this approach was chosen (not what was done). Skip only when
  completely standard (e.g. "tạo DTO theo pattern có sẵn").
- **Ảnh hưởng**: which other modules, files, tests, or generated outputs are
  affected. "Không ảnh hưởng" is valid — tells the next person they don't need
  to check.

Do NOT pad with filler. One file = three short lines. Module rewire = more.

Name not found in the newest folder → list the available names and ask.
**Never guess.**

## Step 2 — Show it, wait for confirmation

```
Context sẽ ghi vào {tên}.md (ghi đè khối cũ):

  Cập nhật:   {now} · Commit: {hash hoặc "chưa commit"}
  Người viết: {ai thực sự làm}
  Xong:       {task_id}: {1-line mô tả}
              · File: {danh sách file đã tạo/sửa/xóa}
              · Lý do: {tại sao chọn cách này}
              · Ảnh hưởng: {module/file/test bị ảnh hưởng}
  Đang dở:    {…}
  Tiếp:       {…}
  Đã chốt:    {…}
  Vướng:      {…}

Task tick thêm: {id} → [x]     (nếu có)

Đúng chưa? — "đúng" để ghi, hoặc sửa lại cho tôi
```

Only "đúng" / "ok" / "chốt" / "yes" writes. A vague reply → ask again. If they
correct it → apply, show again, ask again.

## Step 3 — Write

`<name>.md`:
- overwrite the `📍 Context` block
- **always fill `Người viết`** — if the author is not the file owner (covering
  for someone / taking over), make it explicit and bold, e.g.
  `**Người viết: An (tiếp quản hộ Bình)**`, so the owner does not return and
  assume they did it themselves
- tick `[x]` on any completed task

`_PLAN.md`:
- update that person's "Xong" cell
- if the finished task was blocking someone, mark ✅ in the "Ai chờ ai" table and
  **announce in chat who is now unblocked**

Then remind them to commit the code together with `<name>.md` in one commit.

## If nothing is committed yet

Still save — write `Commit: chưa commit` and say plainly that this context is not
anchored to any git ref, so whoever takes over will not find the code on the
branch.
