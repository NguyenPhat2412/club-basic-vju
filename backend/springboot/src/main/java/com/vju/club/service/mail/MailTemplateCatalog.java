package com.vju.club.service.mail;

import com.vju.club.entity.EmailTemplate;

import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/**
 * Authoritative catalog of built-in email templates split into two scopes:
 * - SYSTEM (5): managed solely by System Admins.
 * - CLUB (9): defaults editable by System Admins, overridable per-club by Club Admins.
 */
public final class MailTemplateCatalog {
    public static final String AUTH_PASSWORD_RESET_OTP = "AUTH_PASSWORD_RESET_OTP";
    public static final String AUTH_TWO_FACTOR_OTP = "AUTH_TWO_FACTOR_OTP";
    public static final String SYSTEM_ANNOUNCEMENT = "SYSTEM_ANNOUNCEMENT";
    public static final String SUPPORT_TICKET_UPDATE = "SUPPORT_TICKET_UPDATE";
    public static final String CLUB_STATUS_UPDATE = "CLUB_STATUS_UPDATE";

    public static final String CLUB_APPLICATION_RECEIVED = "CLUB_APPLICATION_RECEIVED";
    public static final String CLUB_INTERVIEW_INVITE = "CLUB_INTERVIEW_INVITE";
    public static final String CLUB_APPLICATION_APPROVED = "CLUB_APPLICATION_APPROVED";
    public static final String CLUB_APPLICATION_REJECTED = "CLUB_APPLICATION_REJECTED";
    public static final String CLUB_MEMBER_INVITATION = "CLUB_MEMBER_INVITATION";
    public static final String CLUB_EVENT_REMINDER = "CLUB_EVENT_REMINDER";
    public static final String CLUB_CERTIFICATE_ISSUED = "CLUB_CERTIFICATE_ISSUED";
    public static final String CLUB_TASK_ASSIGNED = "CLUB_TASK_ASSIGNED";
    public static final String CLUB_DEPARTMENT_ASSIGNED = "CLUB_DEPARTMENT_ASSIGNED";
    public static final String CLUB_BROADCAST_CAMPAIGN = "CLUB_BROADCAST_CAMPAIGN";

    public record VariableSpec(String key, String label, String sampleValue) {
    }

    public enum LayoutVariant {
        OTP,
        INTERVIEW,
        EVENT,
        CERTIFICATE,
        TASK,
        STANDARD
    }

    public record TemplateDefinition(
            String key,
            String scope,
            String category,
            String displayName,
            String description,
            LayoutVariant layoutVariant,
            boolean sensitive,
            List<VariableSpec> variables,
            String defaultSubject,
            String defaultBadge,
            String defaultHeading,
            String defaultGreeting,
            String defaultBody,
            String defaultCtaLabel,
            String defaultCtaUrl,
            String defaultFooterNote) {

        public Map<String, String> sampleVariables() {
            Map<String, String> sample = new LinkedHashMap<>();
            for (VariableSpec v : variables) {
                sample.put(v.key(), v.sampleValue());
            }
            return sample;
        }
    }

    private static final List<TemplateDefinition> ALL_DEFINITIONS = List.of(
            // ==================== SYSTEM SCOPE (5) ====================
            new TemplateDefinition(
                    AUTH_PASSWORD_RESET_OTP,
                    EmailTemplate.SCOPE_SYSTEM,
                    "Bảo mật",
                    "Mã OTP đặt lại mật khẩu",
                    "Gửi mã xác thực 6 chữ số khi người dùng yêu cầu đặt lại mật khẩu.",
                    LayoutVariant.OTP,
                    true,
                    List.of(
                            new VariableSpec("fullName", "Họ tên người nhận", "Nguyễn Minh Anh"),
                            new VariableSpec("recipientEmail", "Email tài khoản", "22110001@st.vju.ac.vn"),
                            new VariableSpec("otpCode", "Mã OTP 6 số", "842 916"),
                            new VariableSpec("expiryMinutes", "Thời hạn (phút)", "5"),
                            new VariableSpec("maxAttempts", "Số lần nhập tối đa", "5")
                    ),
                    "[VJU ClubHub] Mã OTP đặt lại mật khẩu: {{otpCode}}",
                    "Bảo mật tài khoản",
                    "Mã OTP đặt lại mật khẩu",
                    "Xin chào {{fullName}},",
                    "Bạn vừa yêu cầu đặt lại mật khẩu cho tài khoản {{recipientEmail}} trên VJU ClubHub. Nhập mã xác thực bên dưới để hoàn tất.",
                    "",
                    "",
                    "Hiệu lực {{expiryMinutes}} phút · Tối đa {{maxAttempts}} lần nhập · Tuyệt đối không chia sẻ mã này."
            ),
            new TemplateDefinition(
                    AUTH_TWO_FACTOR_OTP,
                    EmailTemplate.SCOPE_SYSTEM,
                    "Bảo mật",
                    "Mã xác thực 2FA & thao tác nhạy cảm",
                    "Gửi mã OTP bảo vệ đăng nhập 2 lớp hoặc hành động quản trị quan trọng.",
                    LayoutVariant.OTP,
                    true,
                    List.of(
                            new VariableSpec("fullName", "Họ tên người nhận", "Trần Quốc Bảo"),
                            new VariableSpec("otpCode", "Mã OTP 6 số", "319 405"),
                            new VariableSpec("actionContext", "Ngữ cảnh thao tác", "Đăng nhập thiết bị mới"),
                            new VariableSpec("expiryMinutes", "Thời hạn (phút)", "5"),
                            new VariableSpec("maxAttempts", "Số lần nhập tối đa", "5")
                    ),
                    "[VJU ClubHub] Mã xác thực 2FA: {{otpCode}}",
                    "Xác thực 2 lớp",
                    "Mã xác thực bảo mật (2FA)",
                    "Xin chào {{fullName}},",
                    "Hệ thống yêu cầu xác thực bảo mật cho thao tác: {{actionContext}}. Nếu không phải bạn thực hiện, vui lòng đổi mật khẩu ngay.",
                    "",
                    "",
                    "Hiệu lực {{expiryMinutes}} phút · Tối đa {{maxAttempts}} lần nhập · Không cung cấp mã cho bất kỳ ai."
            ),
            new TemplateDefinition(
                    SYSTEM_ANNOUNCEMENT,
                    EmailTemplate.SCOPE_SYSTEM,
                    "Hệ thống",
                    "Thông báo toàn hệ thống",
                    "Gửi thông báo chính thức từ Ban quản trị VJU ClubHub / BĐP-ĐTN.",
                    LayoutVariant.STANDARD,
                    false,
                    List.of(
                            new VariableSpec("fullName", "Họ tên người nhận", "Lê Thu Hà"),
                            new VariableSpec("title", "Tiêu đề thông báo", "Thông báo bảo trì định kỳ hệ thống"),
                            new VariableSpec("message", "Nội dung chi tiết", "Hệ thống VJU ClubHub sẽ bảo trì nâng cấp từ 22:00 đến 23:00 hôm nay. Mọi dữ liệu được đảm bảo an toàn."),
                            new VariableSpec("actionUrl", "Đường dẫn nút CTA", "https://clubhub.vju.ac.vn/notifications")
                    ),
                    "[VJU ClubHub] {{title}}",
                    "Thông báo hệ thống",
                    "{{title}}",
                    "Xin chào {{fullName}},",
                    "{{message}}",
                    "Mở VJU ClubHub",
                    "{{actionUrl}}",
                    "Email từ Ban quản trị VJU ClubHub · Trường Đại học Việt Nhật, ĐHQGHN."
            ),
            new TemplateDefinition(
                    SUPPORT_TICKET_UPDATE,
                    EmailTemplate.SCOPE_SYSTEM,
                    "Hỗ trợ",
                    "Phản hồi phiếu hỗ trợ",
                    "Thông báo khi Admin tiếp nhận, phản hồi hoặc đóng phiếu hỗ trợ kỹ thuật.",
                    LayoutVariant.STANDARD,
                    false,
                    List.of(
                            new VariableSpec("fullName", "Họ tên người gửi phiếu", "Phạm Gia Huy"),
                            new VariableSpec("ticketTitle", "Tiêu đề phiếu hỗ trợ", "Không tải được minh chứng sự kiện"),
                            new VariableSpec("ticketStatus", "Trạng thái phiếu", "Đã xử lý"),
                            new VariableSpec("message", "Nội dung phản hồi", "Đội ngũ kỹ thuật đã khắc phục giới hạn tệp đính kèm. Bạn có thể tải lại minh chứng ngay bây giờ."),
                            new VariableSpec("actionUrl", "Đường dẫn xem phiếu", "https://clubhub.vju.ac.vn/support")
                    ),
                    "[VJU ClubHub] Cập nhật phiếu hỗ trợ: {{ticketTitle}}",
                    "Hỗ trợ kỹ thuật",
                    "Phiếu hỗ trợ: {{ticketStatus}}",
                    "Xin chào {{fullName}},",
                    "{{message}}",
                    "Xem phiếu hỗ trợ",
                    "{{actionUrl}}",
                    "Bạn có thể phản hồi thêm trực tiếp trong mục Hỗ trợ trên VJU ClubHub."
            ),
            new TemplateDefinition(
                    CLUB_STATUS_UPDATE,
                    EmailTemplate.SCOPE_SYSTEM,
                    "Quản trị CLB",
                    "Cập nhật trạng thái câu lạc bộ",
                    "Thông báo cho Ban Chủ nhiệm khi CLB được phê duyệt, kích hoạt hoặc tạm ngưng.",
                    LayoutVariant.STANDARD,
                    false,
                    List.of(
                            new VariableSpec("fullName", "Họ tên BCN CLB", "Nguyễn Hoàng Nam"),
                            new VariableSpec("clubName", "Tên câu lạc bộ", "CLB Nhật ngữ VJU"),
                            new VariableSpec("statusLabel", "Trạng thái mới", "Đang hoạt động"),
                            new VariableSpec("message", "Ghi chú từ Admin", "Câu lạc bộ đã được kích hoạt trên hệ thống và sẵn sàng mở tuyển thành viên mới."),
                            new VariableSpec("actionUrl", "Đường dẫn quản lý CLB", "https://clubhub.vju.ac.vn/management")
                    ),
                    "[VJU ClubHub] {{clubName}} — {{statusLabel}}",
                    "Quản trị CLB",
                    "Trạng thái CLB: {{statusLabel}}",
                    "Xin chào {{fullName}},",
                    "{{message}}",
                    "Mở trang quản lý CLB",
                    "{{actionUrl}}",
                    "Trường Đại học Việt Nhật · ĐHQGHN."
            ),

            // ==================== CLUB SCOPE (9) ====================
            new TemplateDefinition(
                    CLUB_APPLICATION_RECEIVED,
                    EmailTemplate.SCOPE_CLUB,
                    "Tuyển thành viên",
                    "Xác nhận tiếp nhận đơn gia nhập",
                    "Gửi tự động cho sinh viên ngay sau khi nộp đơn ứng tuyển vào CLB.",
                    LayoutVariant.STANDARD,
                    false,
                    List.of(
                            new VariableSpec("fullName", "Họ tên ứng viên", "Nguyễn Thảo Vy"),
                            new VariableSpec("clubName", "Tên câu lạc bộ", "VJU Academic Club (VAC)"),
                            new VariableSpec("departmentName", "Ban ứng tuyển", "Ban Học thuật"),
                            new VariableSpec("message", "Nội dung bổ sung", "Hồ sơ đăng ký gia nhập của bạn đã được ghi nhận. Ban Chủ nhiệm sẽ xem xét và phản hồi trong thời gian sớm nhất."),
                            new VariableSpec("actionUrl", "Link theo dõi đơn", "https://clubhub.vju.ac.vn/applications")
                    ),
                    "[{{clubName}}] Đã tiếp nhận đơn đăng ký gia nhập của bạn",
                    "Tuyển thành viên",
                    "Đã tiếp nhận đơn ứng tuyển",
                    "Xin chào {{fullName}},",
                    "Cảm ơn bạn đã quan tâm và đăng ký gia nhập {{clubName}} ({{departmentName}}).\n{{message}}",
                    "Theo dõi trạng thái đơn",
                    "{{actionUrl}}",
                    "Vui lòng giữ liên lạc qua email để nhận thông báo lịch phỏng vấn tiếp theo."
            ),
            new TemplateDefinition(
                    CLUB_INTERVIEW_INVITE,
                    EmailTemplate.SCOPE_CLUB,
                    "Tuyển thành viên",
                    "Thư mời & nhắc lịch phỏng vấn",
                    "Gửi lịch phỏng vấn chi tiết (ngày giờ, địa điểm/link, ghi chú) cho ứng viên.",
                    LayoutVariant.INTERVIEW,
                    false,
                    List.of(
                            new VariableSpec("fullName", "Họ tên ứng viên", "Nguyễn Thảo Vy"),
                            new VariableSpec("clubName", "Tên câu lạc bộ", "VJU Academic Club (VAC)"),
                            new VariableSpec("interviewTime", "Thời gian phỏng vấn", "18:30 · Thứ Sáu, 04/12/2026"),
                            new VariableSpec("interviewLocation", "Địa điểm / Link họp", "Phòng 305 · Cơ sở Mỹ Đình"),
                            new VariableSpec("interviewNote", "Lưu ý chuẩn bị", "Có mặt trước 10 phút và mang theo thẻ sinh viên."),
                            new VariableSpec("calendarUrl", "Link lưu Google Calendar", "https://calendar.google.com/calendar/render?action=TEMPLATE"),
                            new VariableSpec("message", "Lời nhắn từ CLB", "Chúc mừng hồ sơ của bạn đã vượt qua vòng đơn! CLB trân trọng mời bạn tham gia buổi phỏng vấn trực tiếp."),
                            new VariableSpec("actionUrl", "Link xem & xác nhận lịch trên web", "https://vju-club.all1.vn/applications")
                    ),
                    "[{{clubName}}] Thư mời phỏng vấn tuyển thành viên",
                    "Lịch phỏng vấn",
                    "Thư mời tham gia phỏng vấn",
                    "Xin chào {{fullName}},",
                    "{{message}}",
                    "Xác nhận / Xem lịch phỏng vấn",
                    "{{actionUrl}}",
                    "Bạn có thể bấm Xác nhận tham gia hoặc Xin đổi lịch trực tiếp trên hệ thống VJU ClubHub."
            ),
            new TemplateDefinition(
                    CLUB_APPLICATION_APPROVED,
                    EmailTemplate.SCOPE_CLUB,
                    "Tuyển thành viên",
                    "Chúc mừng trúng tuyển thành viên",
                    "Gửi thư chào mừng khi Ban Chủ nhiệm phê duyệt đơn gia nhập CLB.",
                    LayoutVariant.STANDARD,
                    false,
                    List.of(
                            new VariableSpec("fullName", "Họ tên thành viên mới", "Nguyễn Thảo Vy"),
                            new VariableSpec("clubName", "Tên câu lạc bộ", "VJU Academic Club (VAC)"),
                            new VariableSpec("departmentName", "Ban phân công", "Ban Học thuật"),
                            new VariableSpec("message", "Lời chào mừng", "Chúc mừng bạn chính thức trở thành thành viên của câu lạc bộ! Hãy truy cập không gian CLB để kết nối với mọi người và xem lịch sinh hoạt."),
                            new VariableSpec("actionUrl", "Link mở không gian CLB", "https://clubhub.vju.ac.vn/management")
                    ),
                    "[{{clubName}}] Chúc mừng bạn đã trúng tuyển thành viên!",
                    "Trúng tuyển",
                    "Chào mừng bạn đến với {{clubName}}",
                    "Xin chào {{fullName}},",
                    "{{message}}",
                    "Vào không gian CLB",
                    "{{actionUrl}}",
                    "Hẹn gặp bạn trong buổi sinh hoạt đầu tiên cùng đại gia đình CLB!"
            ),
            new TemplateDefinition(
                    CLUB_APPLICATION_REJECTED,
                    EmailTemplate.SCOPE_CLUB,
                    "Tuyển thành viên",
                    "Thư cảm ơn & kết quả xét tuyển",
                    "Gửi phản hồi lịch sự khi đơn gia nhập chưa phù hợp ở đợt tuyển hiện tại.",
                    LayoutVariant.STANDARD,
                    false,
                    List.of(
                            new VariableSpec("fullName", "Họ tên ứng viên", "Đỗ Minh Khôi"),
                            new VariableSpec("clubName", "Tên câu lạc bộ", "VJU Academic Club (VAC)"),
                            new VariableSpec("reason", "Ghi chú / Lý do", "Số lượng chỉ tiêu đợt này đã đủ, CLB rất mong được gặp lại bạn ở đợt tuyển kỳ tới."),
                            new VariableSpec("actionUrl", "Link khám phá CLB", "https://clubhub.vju.ac.vn/clubs")
                    ),
                    "[{{clubName}}] Thông báo kết quả đăng ký gia nhập",
                    "Kết quả tuyển chọn",
                    "Cảm ơn bạn đã ứng tuyển {{clubName}}",
                    "Xin chào {{fullName}},",
                    "Cảm ơn bạn đã dành thời gian đăng ký và đồng hành cùng đợt tuyển của {{clubName}}.\n{{reason}}",
                    "Khám phá hoạt động CLB",
                    "{{actionUrl}}",
                    "Chúc bạn nhiều niềm vui và thành công trong học tập tại VJU."
            ),
            new TemplateDefinition(
                    CLUB_MEMBER_INVITATION,
                    EmailTemplate.SCOPE_CLUB,
                    "Tuyển thành viên",
                    "Thư mời gia nhập / ứng tuyển CLB",
                    "Gửi link mời định danh cho sinh viên gia nhập thẳng hoặc điền đơn ứng tuyển vào CLB.",
                    LayoutVariant.STANDARD,
                    false,
                    List.of(
                            new VariableSpec("fullName", "Tên người được mời", "Nguyễn Minh Anh"),
                            new VariableSpec("clubName", "Tên câu lạc bộ", "CLB Học thuật & NCKH (ARC)"),
                            new VariableSpec("departmentName", "Phân ban dự kiến", "Ban A (Academic)"),
                            new VariableSpec("inviteTypeLabel", "Hình thức mời", "gia nhập thành viên chính thức"),
                            new VariableSpec("message", "Lời nhắn từ Ban Chủ nhiệm", "Ban Chủ nhiệm trân trọng mời bạn tham gia hệ thống VJU ClubHub cùng CLB."),
                            new VariableSpec("expiresAt", "Hạn hiệu lực lời mời", "23:59 · 16/12/2026"),
                            new VariableSpec("actionUrl", "Link chấp nhận lời mời", "https://vju-club.all1.vn/invite/sample")
                    ),
                    "[{{clubName}}] Lời mời {{inviteTypeLabel}}",
                    "Lời mời tham gia CLB",
                    "Bạn có lời mời từ {{clubName}}",
                    "Xin chào {{fullName}},",
                    "{{clubName}} trân trọng mời bạn {{inviteTypeLabel}} ({{departmentName}}).\n{{message}}",
                    "Chấp nhận lời mời ngay",
                    "{{actionUrl}}",
                    "Liên kết lời mời có hiệu lực đến {{expiresAt}}. Nếu chưa có tài khoản, bạn có thể tạo nhanh trong 30 giây từ liên kết này."
            ),
            new TemplateDefinition(
                    CLUB_EVENT_REMINDER,
                    EmailTemplate.SCOPE_CLUB,
                    "Sự kiện",
                    "Thông báo & nhắc lịch sự kiện",
                    "Gửi xác nhận đăng ký, thông báo mở sự kiện hoặc nhắc lịch tham gia.",
                    LayoutVariant.EVENT,
                    false,
                    List.of(
                            new VariableSpec("fullName", "Họ tên người tham gia", "Vũ Lan Phương"),
                            new VariableSpec("clubName", "Tên câu lạc bộ", "VJU Academic Club (VAC)"),
                            new VariableSpec("eventTitle", "Tên sự kiện", "Workshop: Kỹ năng nghiên cứu khoa học 2026"),
                            new VariableSpec("eventTime", "Thời gian diễn ra", "14:00 - 17:00 · Chủ Nhật, 06/12/2026"),
                            new VariableSpec("eventLocation", "Địa điểm", "Hội trường 401 · VJU Mỹ Đình"),
                            new VariableSpec("message", "Nội dung thông báo", "Sự kiện sắp bắt đầu! Vui lòng chuẩn bị mã QR điểm danh trên hệ thống để check-in nhanh chóng."),
                            new VariableSpec("actionUrl", "Link chi tiết sự kiện", "https://clubhub.vju.ac.vn/events")
                    ),
                    "[{{clubName}}] Sự kiện: {{eventTitle}}",
                    "Sự kiện CLB",
                    "{{eventTitle}}",
                    "Xin chào {{fullName}},",
                    "{{message}}",
                    "Xem chi tiết sự kiện",
                    "{{actionUrl}}",
                    "Bạn có thể tắt email thông báo tại mục Hồ sơ cá nhân (/profile)."
            ),
            new TemplateDefinition(
                    CLUB_CERTIFICATE_ISSUED,
                    EmailTemplate.SCOPE_CLUB,
                    "Sự kiện & Chứng nhận",
                    "Cấp & nhắc xác nhận chứng nhận",
                    "Thông báo khi CLB phát hành hoặc nhắc xác nhận giấy chứng nhận điện tử.",
                    LayoutVariant.CERTIFICATE,
                    false,
                    List.of(
                            new VariableSpec("fullName", "Họ tên người nhận", "Vũ Lan Phương"),
                            new VariableSpec("clubName", "Tên câu lạc bộ", "VJU Academic Club (VAC)"),
                            new VariableSpec("eventTitle", "Tên sự kiện", "Workshop: Kỹ năng nghiên cứu khoa học 2026"),
                            new VariableSpec("certificateCode", "Mã chứng nhận điện tử", "VJU-VAC-2026-0042"),
                            new VariableSpec("message", "Lời nhắn từ BTC", "Giấy chứng nhận điện tử của bạn đã sẵn sàng. Vui lòng mở Hồ sơ cá nhân để kiểm tra thông tin và bấm xác nhận."),
                            new VariableSpec("actionUrl", "Link xác nhận (/profile)", "https://clubhub.vju.ac.vn/profile")
                    ),
                    "[{{clubName}}] Chứng nhận điện tử: {{eventTitle}}",
                    "Chứng nhận điện tử",
                    "Bạn có giấy chứng nhận mới",
                    "Xin chào {{fullName}},",
                    "{{message}}",
                    "Mở hồ sơ & xác nhận ngay",
                    "{{actionUrl}}",
                    "Chứng nhận đã xác nhận sẽ tự động đồng bộ vào hồ sơ điểm rèn luyện (ĐRL) của bạn."
            ),
            new TemplateDefinition(
                    CLUB_TASK_ASSIGNED,
                    EmailTemplate.SCOPE_CLUB,
                    "Vận hành nội bộ",
                    "Giao việc & nhắc hạn công việc",
                    "Thông báo khi thành viên được phân công nhiệm vụ mới hoặc có cập nhật tiến độ.",
                    LayoutVariant.TASK,
                    false,
                    List.of(
                            new VariableSpec("fullName", "Họ tên người thực hiện", "Ngô Đức Mạnh"),
                            new VariableSpec("clubName", "Tên câu lạc bộ", "VJU Academic Club (VAC)"),
                            new VariableSpec("taskTitle", "Tên công việc", "Thiết kế ấn phẩm truyền thông Workshop"),
                            new VariableSpec("taskDeadline", "Hạn hoàn thành", "20:00 · Thứ Năm, 03/12/2026"),
                            new VariableSpec("taskStatus", "Trạng thái / Ưu tiên", "Ưu tiên cao"),
                            new VariableSpec("message", "Mô tả / Ghi chú", "Vui lòng cập nhật tiến độ và đính kèm bản nháp vào thẻ công việc trước hạn chót."),
                            new VariableSpec("actionUrl", "Link bảng công việc", "https://clubhub.vju.ac.vn/management")
                    ),
                    "[{{clubName}}] Công việc: {{taskTitle}}",
                    "Công việc CLB",
                    "{{taskTitle}}",
                    "Xin chào {{fullName}},",
                    "{{message}}",
                    "Mở bảng công việc",
                    "{{actionUrl}}",
                    "Cập nhật tiến độ sớm giúp Ban điều phối theo dõi kế hoạch chung hiệu quả hơn."
            ),
            new TemplateDefinition(
                    CLUB_DEPARTMENT_ASSIGNED,
                    EmailTemplate.SCOPE_CLUB,
                    "Vận hành nội bộ",
                    "Phân ban & thay đổi vai trò",
                    "Thông báo khi thành viên được xếp vào ban chuyên môn hoặc nhận vai trò mới.",
                    LayoutVariant.STANDARD,
                    false,
                    List.of(
                            new VariableSpec("fullName", "Họ tên thành viên", "Hoàng Mỹ Linh"),
                            new VariableSpec("clubName", "Tên câu lạc bộ", "VJU Academic Club (VAC)"),
                            new VariableSpec("departmentName", "Tên ban chuyên môn", "Ban Truyền thông"),
                            new VariableSpec("message", "Nội dung thông báo", "Bạn vừa được phân công vào Ban Truyền thông. Hãy mở kênh trao đổi của ban để nhận định hướng công việc."),
                            new VariableSpec("actionUrl", "Link không gian CLB", "https://clubhub.vju.ac.vn/management")
                    ),
                    "[{{clubName}}] Cập nhật phân ban: {{departmentName}}",
                    "Phân ban CLB",
                    "Thông báo phân ban chuyên môn",
                    "Xin chào {{fullName}},",
                    "{{message}}",
                    "Xem thông tin ban",
                    "{{actionUrl}}",
                    "Liên hệ Ban Chủ nhiệm nếu bạn có câu hỏi về phân công nhiệm vụ."
            ),
            new TemplateDefinition(
                    CLUB_BROADCAST_CAMPAIGN,
                    EmailTemplate.SCOPE_CLUB,
                    "Truyền thông",
                    "Chiến dịch thông báo CLB",
                    "Gửi bản tin, thông báo họp định kỳ hoặc chiến dịch truyền thông tới thành viên CLB.",
                    LayoutVariant.STANDARD,
                    false,
                    List.of(
                            new VariableSpec("fullName", "Họ tên người nhận", "Bùi Khánh Chi"),
                            new VariableSpec("clubName", "Tên câu lạc bộ", "VJU Academic Club (VAC)"),
                            new VariableSpec("title", "Tiêu đề bản tin", "Lịch sinh hoạt định kỳ tháng 12"),
                            new VariableSpec("message", "Nội dung bản tin", "CLB sẽ tổ chức buổi họp tổng kết cuối kỳ vào 18:00 Thứ Bảy tuần này. Rất mong các thành viên sắp xếp tham dự đầy đủ."),
                            new VariableSpec("actionUrl", "Link xem chi tiết", "https://clubhub.vju.ac.vn/notifications")
                    ),
                    "[{{clubName}}] {{title}}",
                    "Thông báo CLB",
                    "{{title}}",
                    "Xin chào {{fullName}},",
                    "{{message}}",
                    "Xem trên VJU ClubHub",
                    "{{actionUrl}}",
                    "Bạn có thể quản lý tùy chọn nhận email thông báo tại Hồ sơ cá nhân (/profile)."
            )
    );

    private static final Map<String, TemplateDefinition> BY_KEY;

    static {
        Map<String, TemplateDefinition> map = new LinkedHashMap<>();
        for (TemplateDefinition def : ALL_DEFINITIONS) {
            map.put(def.key(), def);
        }
        BY_KEY = Collections.unmodifiableMap(map);
    }

    private MailTemplateCatalog() {
    }

    public static List<TemplateDefinition> all() {
        return ALL_DEFINITIONS;
    }

    public static List<TemplateDefinition> byScope(String scope) {
        return ALL_DEFINITIONS.stream().filter(d -> d.scope().equals(scope)).toList();
    }

    public static Optional<TemplateDefinition> find(String key) {
        if (key == null || key.isBlank()) {
            return Optional.empty();
        }
        return Optional.ofNullable(BY_KEY.get(key.trim().toUpperCase(java.util.Locale.ROOT)));
    }
}
