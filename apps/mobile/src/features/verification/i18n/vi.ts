import type { en } from './en';

export const vi: typeof en = {
  title: 'Xác minh tài khoản',
  badge: 'Đã xác minh',
  capture: 'Chụp ảnh',
  retake: 'Chụp lại',
  use: 'Gửi ảnh selfie',
  start: 'Bắt đầu',
  refresh: 'Làm mới',
  sending: 'Đang tải lên… {{percent}}%',
  loadError: 'Không tải được trạng thái xác minh.',
  rejected: 'Ảnh selfie lần trước chưa được chấp nhận: {{reason}}',
  intro: {
    title: 'Cho mọi người thấy bạn là người thật',
    body: 'Chụp một ảnh selfie theo tư thế chúng tôi đưa ra. Thành viên đã xác minh có huy hiệu xanh trên hồ sơ. Ảnh selfie chỉ đội ngũ kiểm duyệt nhìn thấy và sẽ bị xóa sau khi duyệt.',
    dropped: 'Huy hiệu của bạn đã bị gỡ vì ảnh chính đã thay đổi. Hãy xác minh lại để nhận lại huy hiệu.',
  },
  pending: {
    title: 'Đang chờ duyệt',
    body: 'Chúng tôi đang kiểm tra ảnh selfie của bạn. Thường sẽ không mất nhiều thời gian.',
  },
  verified: {
    title: 'Bạn đã được xác minh',
    body: 'Huy hiệu xanh hiển thị trên hồ sơ của bạn. Nếu đổi ảnh chính, bạn có thể cần xác minh lại.',
  },
  poses: {
    PEACE_SIGN: 'Giơ dấu chữ V ✌️',
    THUMBS_UP: 'Giơ ngón cái 👍',
    HAND_ON_CHIN: 'Chống tay lên cằm',
    WAVE: 'Vẫy tay chào camera 👋',
    TOUCH_NOSE: 'Chạm một ngón tay vào mũi',
    COVER_ONE_EYE: 'Che một mắt bằng tay',
  },
  reasons: {
    pose_mismatch: 'tư thế không khớp',
    face_mismatch: 'khuôn mặt không khớp với ảnh hồ sơ',
    not_live: 'ảnh không giống ảnh chụp trực tiếp',
    low_quality: 'ảnh quá tối hoặc bị mờ',
    multiple_people: 'có nhiều hơn một người trong ảnh',
    other: 'không thể xác minh',
  },
  errors: {
    NETWORK: 'Tải lên thất bại. Kiểm tra kết nối và thử lại.',
    CAMERA_DENIED: 'Cần quyền truy cập camera để chụp ảnh selfie.',
    NOT_ELIGIBLE: 'Hãy hoàn thiện hồ sơ trước.',
    ALREADY_VERIFIED: 'Bạn đã được xác minh.',
    ALREADY_PENDING: 'Ảnh selfie của bạn đang chờ duyệt.',
    NO_APPROVED_PHOTO: 'Bạn cần có ảnh hồ sơ đã được duyệt trước.',
    TOO_MANY_ATTEMPTS: 'Quá nhiều lần thử. Hãy thử lại vào ngày mai.',
    UPLOAD_MISSING: 'Tải lên chưa hoàn tất. Vui lòng thử lại.',
  },
};
