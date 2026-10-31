import type { en } from './en';

export const vi: typeof en = {
  incoming: 'Cuộc gọi video đến',
  ringing: 'Đang đổ chuông…',
  connecting: 'Đang kết nối…',
  accept: 'Nghe',
  decline: 'Từ chối',
  end: 'Kết thúc',
  report: 'Báo cáo',
  micOff: 'Tắt micro',
  micOn: 'Bật micro',
  cameraOff: 'Tắt camera',
  cameraOn: 'Bật camera',
  flip: 'Đổi camera',
  declined: 'Hiện không thể nghe máy',
  missed: 'Không có người nghe',
  ended: 'Cuộc gọi đã kết thúc',
  failed: 'Không kết nối được cuộc gọi.',
  start: 'Gọi video cho {{name}}',
  permission: {
    title: 'Cần quyền camera và micro',
    body: 'Hãy cho phép Boilerplate dùng camera và micro trong Cài đặt để gọi video.',
  },
  settings: {
    title: 'Gọi video',
    hint: 'Hai bạn có thể gọi cho nhau khi cả hai cùng bật.',
  },
  banner: {
    body: '{{name}} muốn trò chuyện qua video',
    turnOn: 'Bật',
    dismiss: 'Bỏ qua',
  },
  errors: {
    CALLS_LOCKED: 'Gọi video đang tắt. Cả hai cần bật trong menu trò chuyện.',
    CALL_BUSY: 'Hiện không thể bắt đầu cuộc gọi. Hãy thử lại sau.',
    RATE_LIMITED: 'Bạn đang gọi quá nhiều lần. Hãy thử lại sau.',
  },
};
