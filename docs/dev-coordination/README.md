# @repo/dev-coordination

Agent-agnostic task splitting and coordination protocol for multi-developer work on a shared branch.

## Mục đích

Khi nhiều developer cùng làm trên **một branch**, cần:

- Phân chia file ownership — **không ai sửa file của người khác**
- Track context — ai đang làm gì, đến đâu, bị chặn bởi ai
- Handover — khi ai đó nghỉ, người khác tiếp quản không mất context

Package này chứa **protocol** (luật chơi) và **task data** (plan + context files). Bất kỳ AI agent nào đọc được markdown đều dùng được — không phụ thuộc framework cụ thể.

## Cấu trúc

```
packages/dev-coordination/
├── protocol/                    # Luật chơi (source of truth)
│   ├── task-splitting.md        # Cách chia task cho N người
│   ├── task-resume.md           # Cách vào việc / tiếp quản
│   └── task-save.md             # Cách lưu context
├── templates/
│   └── RULES.md                 # Tóm tắt luật, copy vào mỗi plan folder
├── tasks/                       # Plan folders (task data)
│   └── <YYYY-MM-DD_HHmm_slug>/
│       ├── _PLAN.md             # Phân công, file ownership, dependencies
│       ├── RULES.md             # Tóm tắt luật (copy từ templates/)
│       ├── <tên>.md             # Context file cho mỗi developer
│       └── ...
├── scripts/
│   └── sync-docs.mjs           # Sync protocol → docs/dev-coordination/
└── README.md
```

## Cách dùng

### Với Claude Code

```
/pm:split "thêm tính năng X" chia 3        # Chia task
/pm:resume cuong                             # Vào việc
/pm:save cuong                               # Lưu context
```

### Với Codex CLI / IDE

Sau khi chạy `pnpm sync:skills` từ repo root, Codex tự phát hiện các native skill
trong `.agents/skills/`. Trong prompt của Codex CLI hoặc IDE, chọn skill qua
`/skills` hoặc nhập trực tiếp:

```text
$pm-split "thêm tính năng X" chia 3
$pm-resume cuong
$pm-save cuong
```

Mỗi skill chỉ là wrapper mỏng: khi được kích hoạt, Codex sẽ đọc đầy đủ protocol
tương ứng trong `packages/dev-coordination/protocol/` rồi làm theo tài liệu nguồn.
Codex thường tự nhận thay đổi; nếu skill chưa xuất hiện trong CLI hoặc IDE, hãy
khởi động lại Codex.

### Với Cursor / Windsurf / bất kỳ LLM

1. Đọc `protocol/task-resume.md` (hoặc `docs/dev-coordination/task-resume.md` sau khi sync)
2. Mở plan folder trong `tasks/`, đọc `_PLAN.md` và `<tên>.md`
3. Follow protocol: check dependencies → code → update context
4. Khi xong hoặc nghỉ: update `📍 Context` block trong `<tên>.md`

### Đồng bộ protocol và skills

```bash
pnpm sync:skills
```

Lệnh này đồng bộ `protocol/*.md` vào `docs/dev-coordination/` và `AGENTS.md`,
đồng thời sinh skill cho Claude Code tại `.claude/skills/` và Codex CLI/IDE tại
`.agents/skills/`. Các thư mục sinh tự động được gitignore; mỗi developer chạy
lại lệnh sau khi pull thay đổi protocol.

## Nguyên tắc cốt lõi

1. **Một file, một chủ.** Cần file người khác → ghi yêu cầu vào `_PLAN.md`, đừng tự sửa.
2. **Check dependency trước khi code.** Task đang chờ người khác → không được bắt đầu.
3. **Context = snapshot, không phải log.** Overwrite khối `📍 Context`, history để git lo.
4. **Xác nhận trước khi ghi.** Show nội dung sẽ ghi, chờ "đúng" rồi mới write.
5. **Commit code kèm .md.** Một commit = code changes + context update.
