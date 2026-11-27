/* =========================================================================
   SPECIALTY QUICK TEMPLATES & CHECKLIST BUNDLES
   Bộ mẫu câu tắt & Gói checklist tùy biến theo chuyên khoa
   ========================================================================= */

export const SPECIALTY_PRESETS = {
  thoracic_vascular: {
    id: 'thoracic_vascular',
    name: 'Phẫu thuật Tim - Lồng Ngực - Mạch máu',
    quickTemplates: [
      'Bệnh tỉnh, không sốt, sinh hiệu ổn, vết mổ khô',
      'Vết mổ đường giữa xương ức khô sạch, xương ức vững, không tiếng cọ màng tim',
      'Nhịp xoang đều, huyết động ổn, siêu âm tim van nhân tạo hoạt động tốt',
      'INR đạt mục tiêu kháng đông, không dấu hiệu xuất huyết dưới da hay niêm mạc',
      'DLMP ra ít dịch hồng, không sủi bọt khí, phổi thông khí đều',
      'Chi ấm, mạch mu chân rõ, SpO2 ngón tốt',
      'Đau vết mổ ít, đã tập đi lại tại giường',
      'Tiếp tục kháng sinh hiện tại',
      'Dự kiến xuất viện ngày mai',
    ],
    checklistBundles: [
      {
        id: 'b-cardiac-postop',
        name: 'Hậu phẫu Tim hở (Van tim / CABG)',
        items: [
          'Kiểm tra vết mổ đường giữa xương ức, độ vững xương ức & mang đai ép ngực',
          'Đo ECG theo dõi rối loạn nhịp sau mổ (rung nhĩ / block AV) & điện giải K+, Mg2+',
          'Theo dõi dịch dẫn lưu trung thất – màng tim & dấu hiệu chèn ép tim',
          'Siêu âm tim qua thành ngực kiểm tra chức năng van / cầu nối & dịch màng tim',
          'Tập phục hồi chức năng tim mạch sớm tại hành lang',
        ],
      },
      {
        id: 'b-anticoag-valve',
        name: 'Chỉnh kháng đông Van cơ học (INR)',
        items: [
          'Xem kết quả INR sáng & chỉnh liều Sintrom / Warfarin đạt ngưỡng mục tiêu',
          'Đánh giá dấu hiệu xuất huyết (bầm da, chảy máu răng, tiểu máu, tiêu phân đen)',
          'Duy trì kháng đông cầu nối LMWH nếu INR chưa đạt mục tiêu điều trị',
          'Tư vấn chế độ ăn ổn định Vitamin K & lịch tái khám kiểm tra INR',
        ],
      },
      {
        id: 'b-vats',
        name: 'Hậu phẫu VATS / Phổi',
        items: [
          'Xem phim X-quang phổi đánh giá độ nở phổi',
          'Theo dõi số lượng dịch & rò khí ống dẫn lưu màng phổi',
          'Tập vật lý trị liệu hô hấp & ho khạc đàm',
          'Đánh giá đau VAS & tối ưu giảm đau đa mô thức',
        ],
      },
      {
        id: 'b-dlmp',
        name: 'Kẹp thử & Rút DLMP',
        items: [
          'Đánh giá dịch dẫn lưu < 50ml/24h và hết sủi bọt khí 24h',
          'Kẹp thử ống dẫn lưu màng phổi theo dõi 6 giờ',
          'Chụp X-quang phổi kiểm tra sau kẹp ống',
          'Rút ống DLMP, băng ép kín & theo dõi SpO2 sau rút',
        ],
      },
      {
        id: 'b-vascular',
        name: 'Theo dõi cầu nối / Mạch máu',
        items: [
          'Theo dõi nhiệt độ, màu sắc & SpO2 đầu chi mỗi 4 giờ',
          'Kiểm tra mạch mu chân / mạch quay và Doppler cầm tay',
          'Kiểm tra aPTT / INR để chỉnh liều thuốc chống đông',
          'Thay băng vết mổ theo dõi tụ máu hoặc thấm dịch',
        ],
      },
      {
        id: 'b-preop',
        name: 'Chuẩn bị tiền phẫu Tim - LNMM',
        items: [
          'Kiểm tra đầy đủ CTM, đông máu, nhóm máu, siêu âm tim & chụp mạch vành (nếu có CĐ)',
          'Khám Răng Hàm Mặt / Tai Mũi Họng loại trừ ổ nhiễm trùng (trước mổ tim)',
          'Hội chẩn chuyên khoa Gây mê hồi sức (GMHS) & dự trù máu',
          'Giải thích ký cam kết phẫu thuật, nhịn ăn & tắm sát khuẩn trước mổ',
        ],
      },
      {
        id: 'b-discharge',
        name: 'Chuẩn bị xuất viện',
        items: [
          'Hoàn tất giấy ra viện & tóm tắt hồ sơ bệnh án',
          'Kê đơn thuốc xuất viện (kháng đông / tim mạch) & hướng dẫn chăm sóc vết mổ',
          'Hướng dẫn bảo vệ xương ức / mang vớ áp lực & tập phục hồi chức năng',
          'Hẹn lịch tái khám, cắt chỉ và kiểm tra INR / siêu âm tim',
        ],
      },
    ],
  },

  internal_cardio: {
    id: 'internal_cardio',
    name: 'Nội Tổng quát / Tim mạch',
    quickTemplates: [
      'Bệnh tỉnh, tiếp xúc tốt, không đau ngực, không khó thở',
      'Tim đều rõ, không âm thổi bệnh lý, phổi không ran',
      'Huyết áp và nhịp tim kiểm soát đạt mục tiêu',
      'Bilan dịch âm nhẹ, giảm phù 2 chi dưới rõ',
      'Tiếp tục phác đồ nội khoa hiện tại, theo dõi điện giải',
      'Ổn định, dự kiến cho xuất viện và kê đơn ngoại trú',
    ],
    checklistBundles: [
      {
        id: 'b-hf',
        name: 'Suy tim / Quá tải dịch',
        items: [
          'Theo dõi cân nặng sáng & bilan xuất nhập dịch 24 giờ',
          'Kiểm tra điện giải đồ (K+, Na+) & chức năng thận (Creatinine)',
          'Chỉnh liều lợi tiểu & thuốc trụ cột suy tim (GDMT)',
          'Đánh giá khó thở khi nằm và ran ẩm đáy phổi',
        ],
      },
      {
        id: 'b-acs',
        name: 'Theo dõi Hội chứng vành / Rung nhĩ',
        items: [
          'Đo ECG 12 chuyển đạo kiểm tra động học ST-T / nhịp tim',
          'Theo dõi men tim Troponin & siêu âm tim qua thành ngực',
          'Đánh giá nguy cơ chảy máu & duy trì kháng kết tập tiểu cầu / kháng đông',
          'Kiểm soát lipid máu, đường huyết & huyết áp mục tiêu',
        ],
      },
      {
        id: 'b-discharge-int',
        name: 'Chuẩn bị xuất viện Nội khoa',
        items: [
          'Tổng hợp kết quả CLS & hoàn tất giấy xuất viện',
          'Kê đơn thuốc ngoại trú & tư vấn tuân thủ dùng thuốc',
          'Dặn dò dấu hiệu cảnh báo cần tái khám ngay',
        ],
      },
    ],
  },

  general_surgery: {
    id: 'general_surgery',
    name: 'Ngoại Tiêu hóa / Tổng quát',
    quickTemplates: [
      'Bệnh tỉnh, không sốt, bụng mềm, không chướng, đã trung tiện',
      'Vết mổ khô sạch, không đỏ nề, không rỉ dịch',
      'Ống dẫn lưu ổ bụng ra ít dịch hồng trong, rút bớt/cân nhắc rút',
      'Cho uống nước đường / ăn cháo loãng thử, theo dõi dung nạp',
      'Tiếp tục kháng sinh & giảm đau theo y lệnh',
      'Vận động đi lại tốt, dự kiến xuất viện ngày mai',
    ],
    checklistBundles: [
      {
        id: 'b-postop-gi',
        name: 'Hậu phẫu ổ bụng',
        items: [
          'Đánh giá nhu động ruột, trung tiện và mức độ chướng bụng',
          'Kiểm tra tính chất & số lượng dịch dẫn lưu ổ bụng / sonde dạ dày',
          'Thay băng vết mổ kiểm tra dấu hiệu nhiễm trùng',
          'Hướng dẫn ngồi dậy & tập đi lại sớm tránh dính ruột / huyết khối',
        ],
      },
      {
        id: 'b-preop-gi',
        name: 'Chuẩn bị mổ tiêu hóa',
        items: [
          'Hoàn tất bộ xét nghiệm tiền phẫu, ECG, X-quang phổi',
          'Thụt tháo / chuẩn bị đại tràng (nếu có chỉ định)',
          'Hội chẩn GMHS & dự trù máu nếu mổ lớn',
          'Ký cam kết phẫu thuật & dặn nhịn ăn từ 22h',
        ],
      },
      {
        id: 'b-discharge-gi',
        name: 'Chuẩn bị xuất viện Ngoại khoa',
        items: [
          'Thay băng vết mổ trước xuất viện & hẹn ngày cắt chỉ',
          'Hoàn tất giấy ra viện, đơn thuốc và chế độ ăn mềm dễ tiêu',
          'Hẹn nhận kết quả giải phẫu bệnh & tái khám',
        ],
      },
    ],
  },

  icu_emergency: {
    id: 'icu_emergency',
    name: 'Hồi sức Tích cực / Cấp cứu',
    quickTemplates: [
      'Huyết động ổn định, không/giảm dần liều vận mạch, MAP > 65 mmHg',
      'Thở máy/Oxy đáp ứng tốt, SpO2 > 95%, khí máu cải thiện',
      'Bilan dịch 24h cân bằng, nước tiểu > 0.5 ml/kg/giờ',
      'An thần đạt mục tiêu RASS, đồng tử 2 bên đều 2mm phản xạ ánh sáng (+)',
      'Sốt giảm, bilan nhiễm trùng (WBC, CRP, PCT) có xu hướng giảm',
      'Ổn định, đủ điều kiện chuyển trại lâm sàng',
    ],
    checklistBundles: [
      {
        id: 'b-icu-daily',
        name: 'Đánh giá FAST-HUG hằng ngày',
        items: [
          'Dinh dưỡng (Feeding) & dự phòng loét dạ dày do stress',
          'Giảm đau, an thần (Analgesia / Sedation) & đánh giá cai máy thở',
          'Dự phòng huyết khối tĩnh mạch sâu (Thromboprophylaxis)',
          'Nằm đầu cao 30–45° & đánh giá rút catheter/sonde không cần thiết',
        ],
      },
      {
        id: 'b-sepsis',
        name: 'Theo dõi Nhiễm khuẩn huyết',
        items: [
          'Kiểm tra Lactate máu, khí máu động mạch & nước tiểu theo giờ',
          'Theo dõi kết quả cấy máu / cấy đàm để xuống thang kháng sinh',
          'Đánh giá liều vận mạch Noradrenaline & mục tiêu MAP ≥ 65 mmHg',
        ],
      },
    ],
  },
};

export function cloneSpecialtyPreset(presetId = 'thoracic_vascular') {
  const src = SPECIALTY_PRESETS[presetId] || SPECIALTY_PRESETS.thoracic_vascular;
  return {
    specialtyId: src.id,
    quickTemplates: [...src.quickTemplates],
    checklistBundles: src.checklistBundles.map((b) => ({
      id: b.id,
      name: b.name,
      items: [...b.items],
    })),
  };
}

export function normalizeTemplatesConfig(raw) {
  const fallback = cloneSpecialtyPreset('thoracic_vascular');
  if (!raw || typeof raw !== 'object') return fallback;
  return {
    specialtyId: raw.specialtyId && SPECIALTY_PRESETS[raw.specialtyId] ? raw.specialtyId : fallback.specialtyId,
    quickTemplates: Array.isArray(raw.quickTemplates) && raw.quickTemplates.length > 0
      ? raw.quickTemplates.map((s) => String(s).trim()).filter(Boolean)
      : fallback.quickTemplates,
    checklistBundles: Array.isArray(raw.checklistBundles)
      ? raw.checklistBundles
          .filter((b) => b && b.name && Array.isArray(b.items))
          .map((b, idx) => ({
            id: b.id || `bundle-${idx}-${Date.now()}`,
            name: String(b.name).trim(),
            items: b.items.map((x) => String(x).trim()).filter(Boolean),
          }))
          .filter((b) => b.name && b.items.length > 0)
      : fallback.checklistBundles,
  };
}
