import { createMduiDialog, addDialogAction, openMduiDialog, closeMduiDialog } from './modal.js';

export function showErrorModal(message) {
    const errorModal = document.getElementById('errorModal');
    const errorMessage = document.getElementById('errorMessage');
    const closeErrorBtn = document.getElementById('closeErrorBtn');
    const modalTitle = errorModal?.querySelector('h3');

    if (!errorModal || !errorMessage || !closeErrorBtn) return;

    errorMessage.textContent = message;

    // 检查错误信息是否与FFmpeg下载源不可用有关，如果是，则关闭"启用音频格式转换"开关
    if (message.includes('FFmpeg下载源均不可用') || message.includes('FFmpeg download sources are currently unavailable')) {
        const audioProcessingToggle = document.getElementById('audioProcessingToggle');
        if (audioProcessingToggle) audioProcessingToggle.checked = false;
    }

    if (modalTitle) {
        modalTitle.textContent = i18n.t('errors.error', '错误');
    }

    closeErrorBtn.textContent = i18n.t('modal.confirm', '确定');
    closeErrorBtn.style.display = '';
    closeErrorBtn.onclick = function () {
        closeMduiDialog(errorModal, { remove: false });
    };

    errorModal.closeOnOverlayClick = true;
    openMduiDialog(errorModal);
}

// 显示音频时长检测模态框
export function showAudioDurationDetectionModal() {
    const errorModal = document.getElementById('errorModal');
    const errorMessage = document.getElementById('errorMessage');
    const closeErrorBtn = document.getElementById('closeErrorBtn');
    const modalTitle = errorModal?.querySelector('h3');

    if (!errorModal || !errorMessage || !closeErrorBtn) return;

    errorMessage.textContent = i18n.t('upload.detecting_duration', '正在识别音频时间中...');
    if (modalTitle) {
        modalTitle.textContent = i18n.t('upload.processing', '处理中');
    }

    // 隐藏关闭按钮，因为会自动关闭
    closeErrorBtn.style.display = 'none';
    errorModal.closeOnOverlayClick = false;
    openMduiDialog(errorModal);
}

// 关闭音频时长检测模态框
export function closeAudioDurationDetectionModal() {
    const errorModal = document.getElementById('errorModal');
    if (!errorModal) return;
    closeMduiDialog(errorModal, { remove: false });
    const closeErrorBtn = document.getElementById('closeErrorBtn');
    if (closeErrorBtn) closeErrorBtn.style.display = '';
    errorModal.closeOnOverlayClick = true;
}

// 显示音频时长检查警告模态框
export function showDurationCheckWarningModal() {
    const dialog = createMduiDialog({
        headline: i18n.t('modal.duration_check.warning_title', '警告'),
        content: `
            <p>${i18n.t('modal.duration_check.warning_message1', '直接使用唱片机播放超过时间的音乐时将会被强制停止播放')}</p>
            <p>${i18n.t('modal.duration_check.warning_message2', '只有用指令播放时才可播放更长的时长')}</p>
        `
    });

    addDialogAction(dialog, {
        id: 'cancelDurationCheckBtn',
        label: i18n.t('modal.cancel', '取消'),
        variant: 'text',
        onClick: () => {
            const durationCheckToggle = document.getElementById('durationCheckToggle');
            if (durationCheckToggle) durationCheckToggle.checked = true;
            closeMduiDialog(dialog);
        }
    });

    addDialogAction(dialog, {
        id: 'confirmDurationCheckBtn',
        label: i18n.t('modal.duration_check.still_disable', '仍要关闭'),
        variant: 'filled',
        onClick: () => {
            const durationCheckToggle = document.getElementById('durationCheckToggle');
            if (durationCheckToggle) durationCheckToggle.checked = false;
            closeMduiDialog(dialog);
        }
    });

    openMduiDialog(dialog);
}

// 显示通用确认对话框（覆盖确认、删除确认、成功提示等）
export function showConfirmModal(title, message, confirmCallback, cancelCallback) {
    const modal = document.getElementById('deleteModal');
    const confirmBtn = document.getElementById('confirmDeleteBtn');
    const cancelBtn = document.getElementById('cancelDeleteBtn');
    const modalTitle = document.getElementById('modalTitle');
    const modalContent = document.getElementById('deleteConfirmMessage');
    const deleteNote = document.getElementById('deleteNote');

    if (!modal || !confirmBtn || !cancelBtn || !modalTitle || !modalContent) return;

    modalTitle.textContent = title;
    modalContent.textContent = message;

    if (deleteNote) deleteNote.style.display = 'none';

    confirmBtn.textContent = i18n.t('modal.confirm', '确认');
    cancelBtn.textContent = i18n.t('modal.cancel', '取消');

    confirmBtn.onclick = function () {
        if (typeof confirmCallback === 'function') confirmCallback();
        closeMduiDialog(modal, { remove: false });
    };

    cancelBtn.onclick = function () {
        if (typeof cancelCallback === 'function') cancelCallback();
        closeMduiDialog(modal, { remove: false });
    };

    openMduiDialog(modal);
}
