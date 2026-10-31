import type { en } from './en';

export const vi: typeof en = {
  progress: 'Bước {{step}}/{{total}}',
  name: {
    title: 'Tên của bạn là gì?',
    subtitle: 'Đây là tên hiển thị của bạn trên Boilerplate.',
    placeholder: 'Tên',
    hint: 'Chỉ dùng chữ cái, khoảng trắng, dấu gạch ngang và dấu nháy. Bạn có thể đổi sau.',
  },
  birthday: {
    title: 'Sinh nhật của bạn là ngày nào?',
    subtitle: 'Tuổi của bạn hiển thị trên hồ sơ. Bạn phải từ 18 tuổi trở lên.',
    locked: 'Ngày sinh của bạn đã được xác nhận và không thể thay đổi.',
    pick: 'Chọn ngày sinh',
    age_one: 'Bạn {{count}} tuổi',
    age_other: 'Bạn {{count}} tuổi',
    confirmTitle_one: 'Bạn {{count}} tuổi',
    confirmTitle_other: 'Bạn {{count}} tuổi',
    confirmBody: 'Bạn sinh {{date}}. Bạn sẽ không thể thay đổi ngày sinh sau này.',
    edit: 'Sửa',
  },
  underage: {
    title: 'Boilerplate chỉ dành cho người lớn',
    body: 'Bạn phải từ 18 tuổi trở lên để dùng Boilerplate. Tài khoản của bạn đã bị xoá.',
  },
  gender: { title: 'Giới tính của bạn là gì?', subtitle: 'Chọn lựa chọn mô tả bạn đúng nhất.' },
  genders: { WOMAN: 'Nữ', MAN: 'Nam', NONBINARY: 'Phi nhị nguyên' },
  interestedIn: {
    title: 'Bạn muốn gặp ai?',
    subtitle: 'Chọn một hoặc nhiều. Bạn có thể đổi sau trong cài đặt khám phá.',
    WOMAN: 'Nữ',
    MAN: 'Nam',
    NONBINARY: 'Người phi nhị nguyên',
    everyone: 'Tất cả mọi người',
  },
  photos: {
    title: 'Thêm ảnh của bạn',
    subtitle: 'Thêm ít nhất 2 ảnh, tối đa 9 ảnh. Ảnh đầu tiên là ảnh chính.',
    hint: 'Ảnh mới sẽ được duyệt trước khi người khác nhìn thấy.',
    needMore_one: 'Thêm {{count}} ảnh nữa',
    needMore_other: 'Thêm {{count}} ảnh nữa',
  },
  location: {
    marketingEmail:
      'Gửi cho tôi mẹo, tin tức và ưu đãi từ Boilerplate qua email (tối đa một email mỗi tuần, hủy bất cứ lúc nào).',
    title: 'Bật vị trí',
    subtitle: 'Boilerplate cần vị trí của bạn để hiển thị những người ở gần.',
    privacy: 'Người khác chỉ thấy khoảng cách, không bao giờ thấy vị trí chính xác của bạn.',
    allow: 'Cho phép truy cập vị trí',
    finish: 'Hoàn tất',
    denied: 'Quyền truy cập vị trí đang tắt. Hãy bật trong Cài đặt để hoàn tất hồ sơ.',
    unavailable: 'Không xác định được vị trí của bạn. Hãy kiểm tra dịch vụ định vị đã bật và thử lại.',
  },
  errors: {
    INVALID_FIRST_NAME: 'Dùng 1 đến 30 chữ cái; cho phép khoảng trắng, dấu gạch ngang và dấu nháy.',
    TEXT_CONTACT_INFO: 'Tên không được chứa thông tin liên hệ hoặc đường dẫn.',
    INVALID_BIRTHDAY: 'Hãy nhập ngày sinh hợp lệ.',
    BIRTHDAY_LOCKED: 'Ngày sinh đã được xác nhận và không thể thay đổi.',
    PHOTOS_MIN: 'Hãy thêm ít nhất 2 ảnh.',
    INVALID_LOCATION: 'Không dùng được vị trí này. Vui lòng thử lại.',
    ONBOARDING_INCOMPLETE: 'Vẫn còn bước chưa hoàn tất.',
  },
};
