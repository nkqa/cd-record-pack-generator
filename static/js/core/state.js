// 共享状态：window 上的对象供 i18n.js 等普通脚本访问
window.lastValidAudioFiles = {};
window.lastValidImageFiles = {};
window.lastValidIconFile = null;

// 各模块共享的可变状态
export const lastSelectedFiles = {};
export const lastSelectedImageFiles = {};

// 图标选择状态（原 lastValidIconPreview / currentSelectedIconFile）
export const iconSelection = { preview: '', file: null };

// 图片裁剪状态（按 inputId 保存）
export const lastCropStates = {};
