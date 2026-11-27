/* =========================================================================
   CLINICAL SCORING TOOLS MODULE (THANG ĐIỂM LÂM SÀNG NHANH)
   Hỗ trợ: VAS/NRS, NEWS2, ABI, Wells DVT, Wells PE, Caprini VTE, GCS
   ========================================================================= */

export const CLINICAL_SCORE_CATALOG = [
  { id: 'vas', short: 'VAS Đau', name: 'Thang điểm đau VAS / NRS (0–10)', badge: 'Đau' },
  { id: 'news2', short: 'NEWS2', name: 'Cảnh báo sớm NEWS2', badge: 'Sinh hiệu' },
  { id: 'nyha', short: 'NYHA Tim', name: 'Phân độ suy tim NYHA (I–IV)', badge: 'Tim mạch' },
  { id: 'chadsvasc', short: 'CHA₂DS₂-VASc', name: 'Nguy cơ đột quỵ rung nhĩ CHA₂DS₂-VASc', badge: 'Tim mạch' },
  { id: 'abi', short: 'ABI Mạch', name: 'Chỉ số cổ chân – cánh tay (ABI)', badge: 'Mạch máu' },
  { id: 'wells_dvt', short: 'Wells DVT', name: 'Thang điểm Wells (Huyết khối TM sâu)', badge: 'Huyết khối' },
  { id: 'wells_pe', short: 'Wells PE', name: 'Thang điểm Wells (Thuyên tắc phổi)', badge: 'Hô hấp' },
  { id: 'caprini', short: 'Caprini', name: 'Nguy cơ huyết khối sau mổ Caprini', badge: 'Hậu phẫu' },
  { id: 'gcs', short: 'GCS', name: 'Thang điểm hôn mê Glasgow (GCS)', badge: 'Tri giác' },
];

export const SCORE_SEVERITY_STYLES = {
  red: {
    pill: 'bg-rose-50 text-rose-700 border-rose-200',
    box: 'bg-rose-50/80 border-rose-200 text-rose-900',
    dot: 'bg-rose-500',
    badge: 'bg-rose-600 text-white',
  },
  yellow: {
    pill: 'bg-amber-50 text-amber-800 border-amber-200',
    box: 'bg-amber-50/80 border-amber-200 text-amber-900',
    dot: 'bg-amber-400',
    badge: 'bg-amber-500 text-white',
  },
  green: {
    pill: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    box: 'bg-emerald-50/80 border-emerald-200 text-emerald-900',
    dot: 'bg-emerald-500',
    badge: 'bg-emerald-600 text-white',
  },
};

const WELLS_DVT_ITEMS = [
  { id: 'cancer', label: 'Ung thư đang hoạt động (điều trị trong 6 tháng hoặc chăm sóc giảm nhẹ)', pts: 1 },
  { id: 'paralysis', label: 'Liệt, yếu cơ hoặc bất động/bó bột chi dưới gần đây', pts: 1 },
  { id: 'bedridden', label: 'Nằm bất động > 3 ngày hoặc đại phẫu trong vòng 12 tuần', pts: 1 },
  { id: 'tenderness', label: 'Ấn đau khu trú dọc theo đường đi hệ tĩnh mạch sâu', pts: 1 },
  { id: 'whole_leg', label: 'Sưng to toàn bộ một bên chân', pts: 1 },
  { id: 'calf_swelling', label: 'Chu vi bắp chân sưng lớn hơn chân lành > 3 cm', pts: 1 },
  { id: 'pitting', label: 'Phù ấn lõm ưu thế rõ ở bên chân có triệu chứng', pts: 1 },
  { id: 'collateral', label: 'Tĩnh mạch nông bàng hệ (không phải giãn tĩnh mạch)', pts: 1 },
  { id: 'prev_dvt', label: 'Tiền sử đã từng mắc huyết khối tĩnh mạch sâu (DVT)', pts: 1 },
  { id: 'alt_diag', label: 'Có chẩn đoán khác có khả năng tương đương hoặc cao hơn DVT', pts: -2 },
];

const WELLS_PE_ITEMS = [
  { id: 'dvt_signs', label: 'Có triệu chứng/dấu hiệu lâm sàng của DVT (sưng đau chân)', pts: 3 },
  { id: 'pe_likely', label: 'PE là chẩn đoán có khả năng nhất (hoặc tương đương)', pts: 3 },
  { id: 'hr_100', label: 'Nhịp tim > 100 lần/phút', pts: 1.5 },
  { id: 'immob_surg', label: 'Bất động ≥ 3 ngày hoặc phẫu thuật trong vòng 4 tuần qua', pts: 1.5 },
  { id: 'prev_vte', label: 'Tiền sử DVT hoặc thuyên tắc phổi (PE) trước đó', pts: 1.5 },
  { id: 'hemoptysis', label: 'Ho ra máu', pts: 1 },
  { id: 'malignancy', label: 'Bệnh ác tính (đang điều trị trong 6 tháng hoặc giảm nhẹ)', pts: 1 },
];

const CAPRINI_ITEMS = [
  { id: 'minor_surg', label: 'Tiểu phẫu (< 45 phút)', pts: 1 },
  { id: 'bmi25', label: 'BMI > 25 kg/m²', pts: 1 },
  { id: 'swollen_legs', label: 'Phù chân hiện tại / Giãn tĩnh mạch chi dưới', pts: 1 },
  { id: 'copd_inf', label: 'COPD / Viêm phổi / Nhiễm trùng nặng (< 1 tháng)', pts: 1 },
  { id: 'bed_rest', label: 'Bệnh nhân nội khoa đang nằm nghỉ tại giường', pts: 1 },
  { id: 'major_surg', label: 'Đại phẫu (> 45 phút) hoặc Phẫu thuật nội soi (> 45 phút)', pts: 2 },
  { id: 'malignancy', label: 'Bệnh ác tính (Ung thư)', pts: 2 },
  { id: 'confined_72h', label: 'Nằm bất động tại giường > 72 giờ', pts: 2 },
  { id: 'cvc', label: 'Đặt catheter tĩnh mạch trung tâm (CVC)', pts: 2 },
  { id: 'hx_vte', label: 'Tiền sử cá nhân hoặc gia đình có DVT/PE', pts: 3 },
  { id: 'thrombophilia', label: 'Rối loạn tăng đông máu đã biết', pts: 3 },
  { id: 'stroke_trauma', label: 'Đột quỵ / Gãy xương lớn / Đa chấn thương (< 1 tháng)', pts: 5 },
];

export function createInitialScoreDraft(toolId, patient) {
  const age = patient?.age || 50;
  if (toolId === 'vas') {
    return { toolId: 'vas', value: 4 };
  }
  if (toolId === 'news2') {
    return {
      toolId: 'news2',
      rr: 18,
      spo2Scale: 'scale1',
      spo2: 96,
      oxygen: false,
      sbp: 125,
      hr: 82,
      avpu: 'A',
      temp: 37.0,
    };
  }
  if (toolId === 'abi') {
    return {
      toolId: 'abi',
      armR: 130,
      armL: 128,
      dpR: 115,
      ptR: 110,
      dpL: 120,
      ptL: 118,
    };
  }
  if (toolId === 'wells_dvt') {
    return { toolId: 'wells_dvt', checked: {} };
  }
  if (toolId === 'wells_pe') {
    return { toolId: 'wells_pe', checked: {} };
  }
  if (toolId === 'caprini') {
    const agePts = age >= 75 ? 3 : age >= 61 ? 2 : age >= 41 ? 1 : 0;
    const isPostOp = patient?.dayTag && /^HP/i.test(patient.dayTag);
    return {
      toolId: 'caprini',
      agePts,
      checked: isPostOp ? { major_surg: true } : {},
    };
  }
  if (toolId === 'nyha') {
    return { toolId: 'nyha', grade: 2 };
  }
  if (toolId === 'chadsvasc') {
    const isFemale = patient?.gender === 'Nữ';
    return {
      toolId: 'chadsvasc',
      isFemale,
      checked: {
        age75: age >= 75,
        age65: age >= 65 && age < 75,
        female: isFemale,
      },
    };
  }
  if (toolId === 'gcs') {
    return { toolId: 'gcs', eye: 4, verbal: 5, motor: 6 };
  }
  return { toolId: 'vas', value: 0 };
}

const CHADSVASC_ITEMS = [
  { id: 'chf', label: 'Suy tim sung huyết / Giảm chức năng thất trái (EF ≤ 40%)', pts: 1 },
  { id: 'htn', label: 'Tăng huyết áp (đang điều trị hoặc HA > 140/90)', pts: 1 },
  { id: 'age75', label: 'Tuổi ≥ 75', pts: 2 },
  { id: 'dm', label: 'Đái tháo đường', pts: 1 },
  { id: 'stroke', label: 'Tiền sử Đột quỵ / TIA / Thuyên tắc mạch hệ thống', pts: 2 },
  { id: 'vascular', label: 'Bệnh mạch máu (NMCT cũ, bệnh ĐM ngoại biên, mảng xơ vữa ĐMC)', pts: 1 },
  { id: 'age65', label: 'Tuổi từ 65 – 74', pts: 1 },
  { id: 'female', label: 'Giới tính Nữ', pts: 1 },
];

export function computeClinicalScore(draft) {
  if (!draft) return null;

  if (draft.toolId === 'vas') {
    const v = Math.max(0, Math.min(10, Number(draft.value) || 0));
    let severity = 'green';
    let level = 'Không đau';
    let advice = 'Duy trì theo dõi thường quy.';
    if (v >= 7) {
      severity = 'red';
      level = 'Đau nặng';
      advice = 'Cần xử trí giảm đau đa mô thức tích cực (cân nhắc opioid / phong bế thần kinh) và đánh giá nguyên nhân biến chứng.';
    } else if (v >= 4) {
      severity = 'yellow';
      level = 'Đau vừa';
      advice = 'Phối hợp giảm đau bậc 2 (Paracetamol + giảm đau hỗ trợ, lưu ý dị ứng NSAIDs), đánh giá lại sau 1 giờ.';
    } else if (v >= 1) {
      severity = 'green';
      level = 'Đau nhẹ';
      advice = 'Giảm đau bậc 1 (Paracetamol) và biện pháp không dùng thuốc.';
    }
    return {
      toolId: 'vas',
      label: 'VAS Đau',
      valueText: `${v}/10`,
      severity,
      level,
      advice,
      noteLine: `Thang điểm đau VAS: ${v}/10 (${level}).`,
      suggestPriority: v >= 7 ? 'red' : null,
    };
  }

  if (draft.toolId === 'news2') {
    const rr = Number(draft.rr) || 18;
    const spo2 = Number(draft.spo2) || 96;
    const oxy = Boolean(draft.oxygen);
    const sbp = Number(draft.sbp) || 120;
    const hr = Number(draft.hr) || 80;
    const avpu = draft.avpu || 'A';
    const temp = Number(draft.temp) || 37.0;
    const isScale2 = draft.spo2Scale === 'scale2';

    const pRR = rr <= 8 ? 3 : rr <= 11 ? 1 : rr <= 20 ? 0 : rr <= 24 ? 2 : 3;
    let pSpO2 = 0;
    if (!isScale2) {
      pSpO2 = spo2 <= 91 ? 3 : spo2 <= 93 ? 2 : spo2 <= 95 ? 1 : 0;
    } else {
      if (spo2 <= 83) pSpO2 = 3;
      else if (spo2 <= 85) pSpO2 = 2;
      else if (spo2 <= 87) pSpO2 = 1;
      else if (spo2 <= 92) pSpO2 = 0;
      else if (!oxy) pSpO2 = 0;
      else if (spo2 <= 94) pSpO2 = 1;
      else if (spo2 <= 96) pSpO2 = 2;
      else pSpO2 = 3;
    }
    const pOxy = oxy ? 2 : 0;
    const pSBP = sbp <= 90 ? 3 : sbp <= 100 ? 2 : sbp <= 110 ? 1 : sbp <= 219 ? 0 : 3;
    const pHR = hr <= 40 ? 3 : hr <= 50 ? 1 : hr <= 90 ? 0 : hr <= 110 ? 1 : hr <= 130 ? 2 : 3;
    const pAVPU = avpu === 'A' ? 0 : 3;
    const pTemp = temp <= 35.0 ? 3 : temp <= 36.0 ? 1 : temp <= 38.0 ? 0 : temp <= 39.0 ? 1 : 2;

    const parts = [pRR, pSpO2, pOxy, pSBP, pHR, pAVPU, pTemp];
    const total = parts.reduce((a, b) => a + b, 0);
    const hasRedSingle = parts.some((x) => x === 3);

    let severity = 'green';
    let level = 'Nguy cơ thấp';
    let advice = 'Theo dõi sinh hiệu định kỳ mỗi 4–12 giờ.';
    let suggestPriority = null;

    if (total >= 7) {
      severity = 'red';
      level = 'Nguy cơ CAO';
      advice = 'Đánh giá cấp cứu ngay bởi bác sĩ trực / Hồi sức, theo dõi monitor liên tục.';
      suggestPriority = 'red';
    } else if (total >= 5) {
      severity = 'red';
      level = 'Nguy cơ TRUNG BÌNH';
      advice = 'Khám đánh giá khẩn tại giường, theo dõi sinh hiệu tối thiểu mỗi 1 giờ.';
      suggestPriority = 'red';
    } else if (hasRedSingle) {
      severity = 'yellow';
      level = 'Nguy cơ Thấp–TB (có chỉ số 3đ)';
      advice = 'Cần bác sĩ đánh giá sớm tại giường, tăng tần suất theo dõi mỗi 1 giờ.';
      suggestPriority = 'yellow';
    } else if (total >= 1) {
      severity = 'green';
      level = 'Nguy cơ thấp';
      advice = 'Theo dõi sinh hiệu mỗi 4–6 giờ, đánh giá điều chỉnh y lệnh nếu cần.';
    } else {
      severity = 'green';
      level = 'Ổn định';
      advice = 'Theo dõi thường quy mỗi 12 giờ.';
    }

    return {
      toolId: 'news2',
      label: 'NEWS2',
      valueText: `${total} điểm`,
      severity,
      level,
      advice,
      noteLine: `NEWS2: ${total} điểm (${level} — NT ${rr}, SpO2 ${spo2}%${oxy ? ' có Oxy' : ''}, HA ${sbp}, M ${hr}, T ${temp.toFixed(1)}°C, ${avpu}).`,
      suggestPriority,
    };
  }

  if (draft.toolId === 'abi') {
    const armMax = Math.max(Number(draft.armR) || 0, Number(draft.armL) || 0);
    const ankleR = Math.max(Number(draft.dpR) || 0, Number(draft.ptR) || 0);
    const ankleL = Math.max(Number(draft.dpL) || 0, Number(draft.ptL) || 0);

    if (armMax <= 0) {
      return {
        toolId: 'abi',
        label: 'ABI',
        valueText: '—',
        severity: 'yellow',
        level: 'Nhập HA cánh tay > 0',
        advice: 'Vui lòng nhập huyết áp tâm thu cánh tay để tính chỉ số ABI.',
        noteLine: '',
        suggestPriority: null,
      };
    }

    const abiR = ankleR > 0 ? +(ankleR / armMax).toFixed(2) : null;
    const abiL = ankleL > 0 ? +(ankleL / armMax).toFixed(2) : null;
    const valid = [abiR, abiL].filter((x) => x !== null);
    const minAbi = valid.length ? Math.min(...valid) : null;
    const maxAbi = valid.length ? Math.max(...valid) : null;

    let severity = 'green';
    let level = 'Bình thường';
    let advice = 'Tưới máu chi dưới trong giới hạn bình thường (0.91–1.40).';
    let suggestPriority = null;

    if (minAbi !== null && minAbi < 0.4) {
      severity = 'red';
      level = 'Thiếu máu chi nặng (< 0.40)';
      advice = 'Nguy cơ cao thiếu máu chi trầm trọng / hoại tử; hội chẩn can thiệp tái thông mạch máu sớm.';
      suggestPriority = 'red';
    } else if (minAbi !== null && minAbi < 0.7) {
      severity = 'yellow';
      level = 'Bệnh ĐM ngoại biên mức độ TB (0.40–0.69)';
      advice = 'Theo dõi sát nhiệt độ, màu sắc đầu ngón; cân nhắc CTA mạch máu chi dưới.';
      suggestPriority = 'yellow';
    } else if (minAbi !== null && minAbi <= 0.9) {
      severity = 'yellow';
      level = 'Bệnh ĐM ngoại biên nhẹ (0.70–0.90)';
      advice = 'Kiểm soát yếu tố nguy cơ tim mạch, kháng kết tập tiểu cầu & tập đi bộ.';
    } else if (maxAbi !== null && maxAbi > 1.4) {
      severity = 'yellow';
      level = 'Mạch cứng / vôi hóa (> 1.40)';
      advice = 'Thường gặp ở bệnh nhân ĐTĐ hoặc suy thận mạn; cần đo chỉ số ngón chân (TBI) hoặc Doppler mạch.';
    }

    const valStr = [abiR !== null ? `P:${abiR.toFixed(2)}` : null, abiL !== null ? `T:${abiL.toFixed(2)}` : null]
      .filter(Boolean)
      .join(' | ');

    return {
      toolId: 'abi',
      label: 'ABI',
      valueText: valStr || '—',
      severity,
      level,
      advice,
      noteLine: `Chỉ số ABI (${valStr}) — ${level}.`,
      suggestPriority,
    };
  }

  if (draft.toolId === 'wells_dvt') {
    const score = WELLS_DVT_ITEMS.reduce((sum, item) => sum + (draft.checked[item.id] ? item.pts : 0), 0);
    let severity = 'green';
    let level = 'Nguy cơ thấp (≤ 0)';
    let advice = 'Khả năng DVT thấp; làm D-Dimer để loại trừ.';
    let suggestPriority = null;
    if (score >= 3) {
      severity = 'red';
      level = 'Nguy cơ CAO (≥ 3)';
      advice = 'Khả năng DVT cao; chỉ định siêu âm Doppler tĩnh mạch chi dưới ngay và cân nhắc kháng đông.';
      suggestPriority = 'yellow';
    } else if (score >= 1) {
      severity = 'yellow';
      level = score >= 2 ? 'Khả năng cao DVT (≥ 2)' : 'Nguy cơ trung bình (1–2)';
      advice = 'Cân nhắc siêu âm Doppler tĩnh mạch chi dưới hoặc D-Dimer định lượng.';
    }
    return {
      toolId: 'wells_dvt',
      label: 'Wells DVT',
      valueText: `${score} điểm`,
      severity,
      level,
      advice,
      noteLine: `Wells DVT: ${score} điểm (${level}).`,
      suggestPriority,
    };
  }

  if (draft.toolId === 'wells_pe') {
    const score = WELLS_PE_ITEMS.reduce((sum, item) => sum + (draft.checked[item.id] ? item.pts : 0), 0);
    let severity = 'green';
    let level = 'Nguy cơ thấp (< 2)';
    let advice = 'Nguy cơ thuyên tắc phổi thấp; xem xét tiêu chuẩn PERC hoặc D-Dimer.';
    let suggestPriority = null;
    if (score > 6) {
      severity = 'red';
      level = 'Nguy cơ CAO (> 6)';
      advice = 'Nghi ngờ cao thuyên tắc phổi; chụp CTPA động mạch phổi khẩn & cân nhắc kháng đông sớm.';
      suggestPriority = 'red';
    } else if (score > 4) {
      severity = 'red';
      level = 'PE có khả năng (> 4)';
      advice = 'Khả năng PE cao (phân tầng 2 bậc); ưu tiên chụp CTPA động mạch phổi.';
      suggestPriority = 'yellow';
    } else if (score >= 2) {
      severity = 'yellow';
      level = 'Nguy cơ trung bình (2–4)';
      advice = 'Xét nghiệm D-Dimer nhạy cao; nếu dương tính chỉ định chụp CTPA.';
    }
    return {
      toolId: 'wells_pe',
      label: 'Wells PE',
      valueText: `${score} điểm`,
      severity,
      level,
      advice,
      noteLine: `Wells PE: ${score} điểm (${level}).`,
      suggestPriority,
    };
  }

  if (draft.toolId === 'caprini') {
    const itemsPts = CAPRINI_ITEMS.reduce((sum, item) => sum + (draft.checked[item.id] ? item.pts : 0), 0);
    const score = (Number(draft.agePts) || 0) + itemsPts;
    let severity = 'green';
    let level = 'Nguy cơ rất thấp (0)';
    let advice = 'Vận động sớm tại giường sau mổ, chưa cần dự phòng thuốc.';
    if (score >= 5) {
      severity = 'red';
      level = 'Nguy cơ CAO (≥ 5)';
      advice = 'Khuyến cáo dự phòng huyết khối phối hợp thuốc (LMWH/UFH) + cơ học (vớ áp lực / bơm hơi ngắt quãng).';
    } else if (score >= 3) {
      severity = 'yellow';
      level = 'Nguy cơ trung bình (3–4)';
      advice = 'Khuyến cáo dự phòng bằng thuốc (LMWH/UFH) hoặc dự phòng cơ học nếu nguy cơ chảy máu cao.';
    } else if (score >= 1) {
      severity = 'green';
      level = 'Nguy cơ thấp (1–2)';
      advice = 'Dự phòng cơ học (vớ áp lực / vận động sớm).';
    }
    return {
      toolId: 'caprini',
      label: 'Caprini VTE',
      valueText: `${score} điểm`,
      severity,
      level,
      advice,
      noteLine: `Caprini VTE hậu phẫu: ${score} điểm (${level}).`,
      suggestPriority: null,
    };
  }

  if (draft.toolId === 'gcs') {
    const e = Number(draft.eye) || 4;
    const v = Number(draft.verbal) || 5;
    const m = Number(draft.motor) || 6;
    const total = e + v + m;
    let severity = 'green';
    let level = 'Tỉnh táo hoàn toàn';
    let advice = 'Tri giác bình thường (15 điểm).';
    let suggestPriority = null;
    if (total <= 8) {
      severity = 'red';
      level = 'Hôn mê nặng (≤ 8)';
      advice = 'Nguy cơ mất bảo vệ đường thở; đánh giá chỉ định đặt nội khí quản & hồi sức cấp cứu ngay.';
      suggestPriority = 'red';
    } else if (total <= 12) {
      severity = 'yellow';
      level = 'Rối loạn tri giác trung bình (9–12)';
      advice = 'Theo dõi tri giác và đồng tử sát mỗi 1–2 giờ, tìm nguyên nhân chuyển hóa/thần kinh.';
      suggestPriority = 'yellow';
    } else if (total <= 14) {
      severity = 'yellow';
      level = 'Rối loạn nhẹ / Lơ mơ (13–14)';
      advice = 'Theo dõi sát diễn tiến tri giác, kiểm tra SpO2 và đường huyết mao mạch.';
    }
    return {
      toolId: 'gcs',
      label: 'GCS',
      valueText: `${total}/15 (E${e}V${v}M${m})`,
      severity,
      level,
      advice,
      noteLine: `Glasgow (GCS): ${total}/15 (E${e}V${v}M${m}) — ${level}.`,
      suggestPriority,
    };
  }

  if (draft.toolId === 'nyha') {
    const g = Number(draft.grade) || 1;
    const map = {
      1: {
        roman: 'NYHA I',
        severity: 'green',
        level: 'Không hạn chế vận động thể lực',
        advice: 'Hoạt động thể lực bình thường không gây mệt, khó thở hay hồi hộp. Tối ưu điều trị nền.',
        suggestPriority: null,
      },
      2: {
        roman: 'NYHA II',
        severity: 'green',
        level: 'Hạn chế nhẹ vận động thể lực',
        advice: 'Khỏe lúc nghỉ, vận động thể lực thông thường gây mệt/khó thở nhẹ. Theo dõi đáp ứng thuốc suy tim & tập PHCN.',
        suggestPriority: null,
      },
      3: {
        roman: 'NYHA III',
        severity: 'yellow',
        level: 'Hạn chế rõ vận động thể lực',
        advice: 'Khỏe lúc nghỉ, vận động nhẹ đã khó thở. Đánh giá sát bilan dịch, siêu âm tim & cân nhắc tối ưu trước mổ.',
        suggestPriority: 'yellow',
      },
      4: {
        roman: 'NYHA IV',
        severity: 'red',
        level: 'Triệu chứng suy tim ngay cả lúc nghỉ ngơi',
        advice: 'Nguy cơ chu phẫu rất cao; theo dõi huyết động sát, tối ưu lợi tiểu/vận mạch & hội chẩn Phẫu thuật Tim – Hồi sức.',
        suggestPriority: 'red',
      },
    };
    const info = map[g] || map[2];
    return {
      toolId: 'nyha',
      label: 'NYHA',
      valueText: info.roman,
      severity: info.severity,
      level: info.level,
      advice: info.advice,
      noteLine: `Phân độ suy tim: ${info.roman} (${info.level}).`,
      suggestPriority: info.suggestPriority,
    };
  }

  if (draft.toolId === 'chadsvasc') {
    const score = CHADSVASC_ITEMS.reduce((sum, item) => sum + (draft.checked[item.id] ? item.pts : 0), 0);
    const isFemale = Boolean(draft.checked.female);
    const nonSexScore = score - (isFemale ? 1 : 0);
    let severity = 'green';
    let level = 'Nguy cơ đột quỵ thấp';
    let advice = 'Chưa cần kháng đông đường uống thường quy (nếu không có van tim cơ học / hẹp van 2 lá vừa-nặng).';

    if (nonSexScore >= 2) {
      severity = 'red';
      level = 'Nguy cơ đột quỵ CAO (chỉ định kháng đông)';
      advice = 'Khuyến cáo mạnh dùng kháng đông đường uống (kháng Vitamin K nếu có van cơ học/hẹp van 2 lá, hoặc DOAC).';
    } else if (nonSexScore === 1) {
      severity = 'yellow';
      level = 'Nguy cơ đột quỵ trung bình (cân nhắc kháng đông)';
      advice = 'Cân nhắc khởi trị kháng đông đường uống sau khi đối chiếu nguy cơ chảy máu (HAS-BLED).';
    }
    return {
      toolId: 'chadsvasc',
      label: 'CHA₂DS₂-VASc',
      valueText: `${score} điểm`,
      severity,
      level,
      advice,
      noteLine: `CHA₂DS₂-VASc: ${score} điểm (${level}).`,
      suggestPriority: null,
    };
  }

  return null;
}

export function renderScoreResultCard(draft, escapeHtml) {
  const res = computeClinicalScore(draft);
  const sev = SCORE_SEVERITY_STYLES[res.severity] || SCORE_SEVERITY_STYLES.green;
  return `
    <div class="p-3.5 rounded-2xl border ${sev.box} space-y-1.5">
      <div class="flex items-center justify-between gap-2">
        <span class="text-xs font-bold uppercase tracking-wide opacity-80">${escapeHtml(res.label)}</span>
        <span class="px-2.5 py-0.5 rounded-lg text-xs font-extrabold ${sev.badge}">${escapeHtml(res.valueText)}</span>
      </div>
      <p class="text-sm font-extrabold">${escapeHtml(res.level)}</p>
      <p class="text-xs opacity-90 leading-relaxed">${escapeHtml(res.advice)}</p>
    </div>
  `;
}

export function renderScoreCalculatorBody(draft, escapeHtml) {
  let fieldsHtml = '';

  if (draft.toolId === 'vas') {
    fieldsHtml = `
      <div class="space-y-3">
        <div class="flex items-center justify-between text-xs font-bold text-slate-600">
          <span>0 — Không đau</span>
          <span>5 — Đau vừa</span>
          <span>10 — Đau dữ dội</span>
        </div>
        <input
          type="range"
          min="0"
          max="10"
          step="1"
          value="${draft.value}"
          oninput="updateScoreDraftField('value', parseInt(this.value, 10), true)"
          class="w-full accent-teal-600 cursor-pointer"
        />
        <div class="grid grid-cols-6 sm:grid-cols-11 gap-1.5 sm:gap-1">
          ${Array.from({ length: 11 }, (_, i) => {
            const active = draft.value === i;
            const color =
              i >= 7
                ? active
                  ? 'bg-rose-600 text-white border-rose-600'
                  : 'bg-rose-50 text-rose-700 border-rose-200'
                : i >= 4
                ? active
                  ? 'bg-amber-500 text-white border-amber-500'
                  : 'bg-amber-50 text-amber-800 border-amber-200'
                : active
                ? 'bg-emerald-600 text-white border-emerald-600'
                : 'bg-emerald-50 text-emerald-700 border-emerald-200';
            return `<button type="button" onclick="updateScoreDraftField('value', ${i}, true)" class="min-h-[42px] sm:min-h-[36px] rounded-xl sm:rounded-lg text-sm sm:text-xs font-bold border transition cursor-pointer ${color}">${i}</button>`;
          }).join('')}
        </div>
      </div>
    `;
  } else if (draft.toolId === 'news2') {
    fieldsHtml = `
      <div class="grid grid-cols-2 gap-3 text-xs">
        <div>
          <label class="block font-bold text-slate-600 mb-1">Nhịp thở (lần/phút)</label>
          <input type="number" min="4" max="60" value="${draft.rr}" oninput="updateScoreDraftField('rr', this.value)" class="w-full px-3 py-2 rounded-xl border border-slate-200 font-semibold" />
        </div>
        <div>
          <label class="block font-bold text-slate-600 mb-1">SpO2 (%)</label>
          <input type="number" min="50" max="100" value="${draft.spo2}" oninput="updateScoreDraftField('spo2', this.value)" class="w-full px-3 py-2 rounded-xl border border-slate-200 font-semibold" />
        </div>
        <div>
          <label class="block font-bold text-slate-600 mb-1">Thang SpO2</label>
          <select onchange="updateScoreDraftField('spo2Scale', this.value)" class="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-semibold">
            <option value="scale1" ${draft.spo2Scale === 'scale1' ? 'selected' : ''}>Thang 1 (Thông thường)</option>
            <option value="scale2" ${draft.spo2Scale === 'scale2' ? 'selected' : ''}>Thang 2 (COPD tăng CO2)</option>
          </select>
        </div>
        <div class="flex items-end">
          <label class="w-full flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 cursor-pointer font-bold text-slate-700">
            <input type="checkbox" ${draft.oxygen ? 'checked' : ''} onchange="updateScoreDraftField('oxygen', this.checked)" class="w-4 h-4 rounded accent-teal-600" />
            <span>Đang thở Oxy (+2đ)</span>
          </label>
        </div>
        <div>
          <label class="block font-bold text-slate-600 mb-1">HA tâm thu (mmHg)</label>
          <input type="number" min="40" max="280" value="${draft.sbp}" oninput="updateScoreDraftField('sbp', this.value)" class="w-full px-3 py-2 rounded-xl border border-slate-200 font-semibold" />
        </div>
        <div>
          <label class="block font-bold text-slate-600 mb-1">Mạch (lần/phút)</label>
          <input type="number" min="20" max="220" value="${draft.hr}" oninput="updateScoreDraftField('hr', this.value)" class="w-full px-3 py-2 rounded-xl border border-slate-200 font-semibold" />
        </div>
        <div>
          <label class="block font-bold text-slate-600 mb-1">Nhiệt độ (°C)</label>
          <input type="number" step="0.1" min="32" max="43" value="${draft.temp}" oninput="updateScoreDraftField('temp', this.value)" class="w-full px-3 py-2 rounded-xl border border-slate-200 font-semibold" />
        </div>
        <div>
          <label class="block font-bold text-slate-600 mb-1">Tri giác (ACVPU)</label>
          <select onchange="updateScoreDraftField('avpu', this.value)" class="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-semibold">
            <option value="A" ${draft.avpu === 'A' ? 'selected' : ''}>A — Tỉnh táo (0đ)</option>
            <option value="C" ${draft.avpu === 'C' ? 'selected' : ''}>C — Lú lẫn mới (+3đ)</option>
            <option value="V" ${draft.avpu === 'V' ? 'selected' : ''}>V — Đáp ứng lời nói (+3đ)</option>
            <option value="P" ${draft.avpu === 'P' ? 'selected' : ''}>P — Đáp ứng đau (+3đ)</option>
            <option value="U" ${draft.avpu === 'U' ? 'selected' : ''}>U — Không đáp ứng (+3đ)</option>
          </select>
        </div>
      </div>
    `;
  } else if (draft.toolId === 'abi') {
    fieldsHtml = `
      <div class="space-y-3 text-xs">
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="block font-bold text-slate-600 mb-1">HA tâm thu tay Phải (mmHg)</label>
            <input type="number" min="0" max="280" value="${draft.armR}" oninput="updateScoreDraftField('armR', this.value)" class="w-full px-3 py-2 rounded-xl border border-slate-200 font-semibold" />
          </div>
          <div>
            <label class="block font-bold text-slate-600 mb-1">HA tâm thu tay Trái (mmHg)</label>
            <input type="number" min="0" max="280" value="${draft.armL}" oninput="updateScoreDraftField('armL', this.value)" class="w-full px-3 py-2 rounded-xl border border-slate-200 font-semibold" />
          </div>
        </div>
        <div class="grid grid-cols-2 gap-3 pt-2 border-t border-slate-100">
          <div class="space-y-2">
            <p class="font-bold text-teal-700">Cổ chân PHẢI (P)</p>
            <div>
              <label class="block text-[11px] text-slate-500 mb-0.5">ĐM mu chân (P)</label>
              <input type="number" min="0" max="280" value="${draft.dpR}" oninput="updateScoreDraftField('dpR', this.value)" class="w-full px-3 py-2 rounded-xl border border-slate-200 font-semibold" />
            </div>
            <div>
              <label class="block text-[11px] text-slate-500 mb-0.5">ĐM chày sau (P)</label>
              <input type="number" min="0" max="280" value="${draft.ptR}" oninput="updateScoreDraftField('ptR', this.value)" class="w-full px-3 py-2 rounded-xl border border-slate-200 font-semibold" />
            </div>
          </div>
          <div class="space-y-2">
            <p class="font-bold text-sky-700">Cổ chân TRÁI (T)</p>
            <div>
              <label class="block text-[11px] text-slate-500 mb-0.5">ĐM mu chân (T)</label>
              <input type="number" min="0" max="280" value="${draft.dpL}" oninput="updateScoreDraftField('dpL', this.value)" class="w-full px-3 py-2 rounded-xl border border-slate-200 font-semibold" />
            </div>
            <div>
              <label class="block text-[11px] text-slate-500 mb-0.5">ĐM chày sau (T)</label>
              <input type="number" min="0" max="280" value="${draft.ptL}" oninput="updateScoreDraftField('ptL', this.value)" class="w-full px-3 py-2 rounded-xl border border-slate-200 font-semibold" />
            </div>
          </div>
        </div>
      </div>
    `;
  } else if (draft.toolId === 'wells_dvt' || draft.toolId === 'wells_pe') {
    const items = draft.toolId === 'wells_dvt' ? WELLS_DVT_ITEMS : WELLS_PE_ITEMS;
    fieldsHtml = `
      <div class="space-y-1.5">
        ${items
          .map(
            (item) => `
          <label class="flex items-start justify-between gap-2.5 p-2.5 rounded-xl border cursor-pointer transition ${
            draft.checked[item.id] ? 'bg-teal-50/70 border-teal-300' : 'bg-slate-50/60 border-slate-200 hover:bg-slate-100/70'
          }">
            <div class="flex items-start gap-2.5">
              <input type="checkbox" ${draft.checked[item.id] ? 'checked' : ''} onchange="toggleScoreChecklistItem('${item.id}')" class="mt-0.5 w-4 h-4 rounded accent-teal-600 shrink-0" />
              <span class="text-xs text-slate-800 font-medium leading-snug">${escapeHtml(item.label)}</span>
            </div>
            <span class="px-1.5 py-0.5 rounded-md text-[11px] font-bold shrink-0 ${
              item.pts < 0 ? 'bg-sky-100 text-sky-800' : 'bg-slate-200/80 text-slate-700'
            }">${item.pts > 0 ? '+' + item.pts : item.pts}</span>
          </label>
        `
          )
          .join('')}
      </div>
    `;
  } else if (draft.toolId === 'caprini') {
    fieldsHtml = `
      <div class="space-y-3">
        <div>
          <label class="block text-xs font-bold text-slate-600 mb-1.5">Nhóm tuổi (tự điền từ hồ sơ)</label>
          <div class="grid grid-cols-4 gap-1.5">
            ${[
              { pts: 0, label: '< 41t (0đ)' },
              { pts: 1, label: '41–60 (+1)' },
              { pts: 2, label: '61–74 (+2)' },
              { pts: 3, label: '≥ 75t (+3)' },
            ]
              .map(
                (a) => `
              <button type="button" onclick="updateScoreDraftField('agePts', ${a.pts}, true)" class="py-1.5 px-2 rounded-xl text-[11px] font-bold border transition cursor-pointer ${
                draft.agePts === a.pts ? 'bg-teal-600 text-white border-teal-600' : 'bg-slate-50 text-slate-700 border-slate-200'
              }">${a.label}</button>
            `
              )
              .join('')}
          </div>
        </div>
        <div class="space-y-1.5">
          ${CAPRINI_ITEMS.map(
            (item) => `
            <label class="flex items-start justify-between gap-2.5 p-2.5 rounded-xl border cursor-pointer transition ${
              draft.checked[item.id] ? 'bg-teal-50/70 border-teal-300' : 'bg-slate-50/60 border-slate-200 hover:bg-slate-100/70'
            }">
              <div class="flex items-start gap-2.5">
                <input type="checkbox" ${draft.checked[item.id] ? 'checked' : ''} onchange="toggleScoreChecklistItem('${item.id}')" class="mt-0.5 w-4 h-4 rounded accent-teal-600 shrink-0" />
                <span class="text-xs text-slate-800 font-medium leading-snug">${escapeHtml(item.label)}</span>
              </div>
              <span class="px-1.5 py-0.5 rounded-md text-[11px] font-bold shrink-0 bg-slate-200/80 text-slate-700">+${item.pts}</span>
            </label>
          `
          ).join('')}
        </div>
      </div>
    `;
  } else if (draft.toolId === 'gcs') {
    fieldsHtml = `
      <div class="space-y-3 text-xs">
        <div>
          <label class="block font-bold text-slate-600 mb-1">Mở mắt (E — Eye)</label>
          <select onchange="updateScoreDraftField('eye', parseInt(this.value, 10))" class="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-semibold">
            <option value="4" ${draft.eye === 4 ? 'selected' : ''}>4 — Mở mắt tự nhiên</option>
            <option value="3" ${draft.eye === 3 ? 'selected' : ''}>3 — Mở mắt khi gọi</option>
            <option value="2" ${draft.eye === 2 ? 'selected' : ''}>2 — Mở mắt khi kích thích đau</option>
            <option value="1" ${draft.eye === 1 ? 'selected' : ''}>1 — Không mở mắt</option>
          </select>
        </div>
        <div>
          <label class="block font-bold text-slate-600 mb-1">Lời nói (V — Verbal)</label>
          <select onchange="updateScoreDraftField('verbal', parseInt(this.value, 10))" class="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-semibold">
            <option value="5" ${draft.verbal === 5 ? 'selected' : ''}>5 — Trả lời chính xác, định hướng tốt</option>
            <option value="4" ${draft.verbal === 4 ? 'selected' : ''}>4 — Nói lẫn lộn, mất định hướng</option>
            <option value="3" ${draft.verbal === 3 ? 'selected' : ''}>3 — Dùng từ không phù hợp</option>
            <option value="2" ${draft.verbal === 2 ? 'selected' : ''}>2 — Âm thanh vô nghĩa / rên rỉ</option>
            <option value="1" ${draft.verbal === 1 ? 'selected' : ''}>1 — Không đáp ứng lời nói (hoặc đặt NKQ)</option>
          </select>
        </div>
        <div>
          <label class="block font-bold text-slate-600 mb-1">Vận động (M — Motor)</label>
          <select onchange="updateScoreDraftField('motor', parseInt(this.value, 10))" class="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-semibold">
            <option value="6" ${draft.motor === 6 ? 'selected' : ''}>6 — Làm theo y lệnh chính xác</option>
            <option value="5" ${draft.motor === 5 ? 'selected' : ''}>5 — Đáp ứng đau chính xác (gạt tay)</option>
            <option value="4" ${draft.motor === 4 ? 'selected' : ''}>4 — Co rút chi khi kích thích đau</option>
            <option value="3" ${draft.motor === 3 ? 'selected' : ''}>3 — Gấp cứng mất vỏ (decorticate)</option>
            <option value="2" ${draft.motor === 2 ? 'selected' : ''}>2 — Duỗi cứng mất não (decerebrate)</option>
            <option value="1" ${draft.motor === 1 ? 'selected' : ''}>1 — Không đáp ứng vận động</option>
          </select>
        </div>
      </div>
    `;
  } else if (draft.toolId === 'nyha') {
    const grades = [
      { g: 1, title: 'Độ I — Không hạn chế vận động', desc: 'Hoạt động thể lực bình thường không gây mệt, khó thở hay đánh trống ngực.' },
      { g: 2, title: 'Độ II — Hạn chế nhẹ', desc: 'Thoải mái khi nghỉ ngơi; vận động thể lực thông thường gây mệt, khó thở nhẹ.' },
      { g: 3, title: 'Độ III — Hạn chế rõ rệt', desc: 'Thoải mái khi nghỉ ngơi; vận động nhẹ hơn bình thường đã gây khó thở, mệt.' },
      { g: 4, title: 'Độ IV — Triệu chứng lúc nghỉ', desc: 'Không thể vận động thể lực không khó chịu; khó thở ngay cả khi nghỉ ngơi.' },
    ];
    fieldsHtml = `
      <div class="space-y-2">
        ${grades
          .map(
            (item) => `
          <button
            type="button"
            onclick="updateScoreDraftField('grade', ${item.g}, true)"
            class="w-full text-left p-3 rounded-xl border transition cursor-pointer ${
              draft.grade === item.g
                ? 'bg-teal-50/80 border-teal-500 ring-1 ring-teal-500/30'
                : 'bg-slate-50/60 border-slate-200 hover:bg-slate-100'
            }"
          >
            <p class="text-xs font-bold text-slate-900">${escapeHtml(item.title)}</p>
            <p class="text-[11px] text-slate-600 mt-0.5 leading-snug">${escapeHtml(item.desc)}</p>
          </button>
        `
          )
          .join('')}
      </div>
    `;
  } else if (draft.toolId === 'chadsvasc') {
    fieldsHtml = `
      <div class="space-y-1.5">
        ${CHADSVASC_ITEMS.map(
          (item) => `
          <label class="flex items-start justify-between gap-2.5 p-2.5 rounded-xl border cursor-pointer transition ${
            draft.checked[item.id] ? 'bg-teal-50/70 border-teal-300' : 'bg-slate-50/60 border-slate-200 hover:bg-slate-100/70'
          }">
            <div class="flex items-start gap-2.5">
              <input type="checkbox" ${draft.checked[item.id] ? 'checked' : ''} onchange="toggleScoreChecklistItem('${item.id}')" class="mt-0.5 w-4 h-4 rounded accent-teal-600 shrink-0" />
              <span class="text-xs text-slate-800 font-medium leading-snug">${escapeHtml(item.label)}</span>
            </div>
            <span class="px-1.5 py-0.5 rounded-md text-[11px] font-bold shrink-0 bg-slate-200/80 text-slate-700">+${item.pts}</span>
          </label>
        `
        ).join('')}
      </div>
    `;
  }

  return `
    <!-- Live Result Card -->
    <div id="clinical-score-result">
      ${renderScoreResultCard(draft, escapeHtml)}
    </div>

    ${fieldsHtml}
  `;
}
