import type { en } from './en';

export const vi: typeof en = {
  channels: { matches: 'Ghép đôi', messages: 'Tin nhắn', calls: 'Cuộc gọi' },
  prompt: {
    title: 'Đừng bỏ lỡ ghép đôi nào',
    body: 'Bật thông báo để biết khi bạn có ghép đôi mới, tin nhắn hoặc Super Like. Bạn có thể đổi bất cứ lúc nào trong Cài đặt.',
    allow: 'Bật thông báo',
  },
  settings: {
    title: 'Thông báo',
    section: 'Thông báo đẩy',
    types: {
      newMatch: { title: 'Ghép đôi mới', body: 'Khi bạn và ai đó cùng thích nhau.' },
      newMessage: { title: 'Tin nhắn', body: 'Khi người đã ghép đôi gửi tin nhắn cho bạn.' },
      superLike: { title: 'Super Like', body: 'Khi ai đó Super Like bạn.' },
      accountUpdates: { title: 'Cập nhật tài khoản', body: 'Khi yêu cầu xác minh ảnh của bạn có kết quả.' },
    },
    hint: 'Các lựa chọn này áp dụng trên mọi thiết bị của bạn. Huy hiệu và danh sách trong ứng dụng vẫn luôn được cập nhật.',
    offTitle: 'Thông báo đang tắt trên thiết bị này',
    deniedBody: 'Cho phép thông báo của Heart Flint trong cài đặt điện thoại để nhận thông báo.',
    askBody: 'Cho phép thông báo để biết về ghép đôi và tin nhắn mới.',
    turnOn: 'Bật',
    loadError: 'Không tải được cài đặt thông báo.',
    email: {
      section: 'Email',
      title: 'Mẹo, tin tức và ưu đãi',
      body: 'Thỉnh thoảng nhận email từ Heart Flint, tối đa một email mỗi tuần. Hủy đăng ký bất cứ lúc nào. Email về tài khoản và an toàn luôn được gửi.',
    },
  },
};
