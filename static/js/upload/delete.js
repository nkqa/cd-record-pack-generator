import { lastSelectedFiles, lastSelectedImageFiles, lastCropStates, iconSelection } from '../core/state.js';
import { hideDurationExceededWarning } from '../audio/duration.js';
import { openMduiDialog, closeMduiDialog } from '../ui/modal.js';

let currentDeleteTarget = null;
let currentDeleteType = null;

// 显示删除确认弹窗
export function openDeleteModal(target, type) {
    currentDeleteTarget = target;
    currentDeleteType = type;
    
    const modal = document.getElementById('deleteModal');
    const confirmBtn = document.getElementById('confirmDeleteBtn');
    const cancelBtn = document.getElementById('cancelDeleteBtn');
    const modalTitle = document.getElementById('modalTitle');
    
    // 确保所有必要的元素都存在
    if (!modal || !confirmBtn || !cancelBtn || !modalTitle) {
        return;
    }
    
    if (type === 'icon') {
        modalTitle.textContent = i18n.t('modal.confirm_delete_icon', '确认删除图标');
    } else {
        modalTitle.textContent = i18n.t('modal.confirm_delete', '确认删除');
    }
    
    // 设置弹窗内容
    const modalContent = document.getElementById('deleteConfirmMessage');
    const deleteNote = document.getElementById('deleteNote');
    if (modalContent) {
        modalContent.textContent = i18n.t('modal.confirm_delete_message', '确定要删除此文件吗？');
    }
    if (deleteNote) {
        deleteNote.style.display = 'block';
    }
    
    // 设置按钮文本
    if (confirmBtn) {
        confirmBtn.textContent = i18n.t('modal.confirm', '确认');
    }
    if (cancelBtn) {
        cancelBtn.textContent = i18n.t('modal.cancel', '取消');
    }
    
    openMduiDialog(modal);
    
    // 确认删除
    confirmBtn.onclick = function() {
        try {
            if (currentDeleteType === 'icon') {
                // 删除图标
                window.lastValidIconFile = null;
                iconSelection.preview = '';
                window.lastValidIconName = '';
                iconSelection.file = null;
                
                const iconBtnText = document.getElementById('iconBtnText');
                const iconPreview = document.getElementById('iconPreview');
                
                if (iconBtnText) iconBtnText.textContent = '选择图标';
                if (iconPreview) iconPreview.innerHTML = '';
                
                // 获取删除按钮
                let iconDeleteBtn = null;
                try {
                    iconDeleteBtn = target.parentElement.parentElement.querySelector('.delete-btn');
                    if (iconDeleteBtn) iconDeleteBtn.style.display = 'none';
                } catch (e) {
                    // 忽略错误
                }
                
                // 清空文件输入
                try {
                    target.value = '';
                } catch (e) {
                    // 忽略错误
                }
            } else if (currentDeleteType === 'image') {
                // 删除图片
                try {
                    const inputId = target.id;
                    delete window.lastValidImageFiles[inputId];
                    delete lastSelectedImageFiles[inputId];
                    delete lastSelectedFiles[inputId];
                    delete lastCropStates[inputId];
                    
                    const btnText = document.getElementById(`imageBtnText_${inputId.replace('imageFile_', '')}`);
                    const preview = document.getElementById(`imagePreview_${inputId.replace('imageFile_', '')}`);
                    
                    if (btnText) btnText.textContent = i18n.t('upload.item_image', '物品展示图');
                    if (preview) preview.innerHTML = '';
                    
                    // 获取删除和编辑按钮
                    let deleteBtn = null;
                    let editBtn = null;
                    try {
                        deleteBtn = target.parentElement.parentElement.querySelector('.delete-btn');
                        editBtn = document.getElementById('editBtn_' + inputId);
                        if (deleteBtn) deleteBtn.style.display = 'none';
                        if (editBtn) editBtn.style.display = 'none';
                    } catch (e) {
                        // 忽略错误
                    }
                    
                    // 清空文件输入
                    target.value = '';
                } catch (e) {
                    // 忽略错误
                }

            } else {
                // 删除音频文件
                try {
                    const inputId = target.id;
                    delete window.lastValidAudioFiles[inputId];
                    delete lastSelectedFiles[inputId];
                    
                    const btnText = document.getElementById(`fileBtnText_${inputId.replace('oggFile_', '')}`);
                    const descInput = document.getElementById(`desc_${inputId.replace('oggFile_', '')}`);
                    const audioPreview = document.getElementById(`audioPreview_${inputId.replace('oggFile_', '')}`);
                    
                    if (btnText) btnText.textContent = i18n.t('upload.select_audio', '选择音频（不上传即为保持原版音乐）');
                    if (descInput) descInput.value = '';
                    if (audioPreview) audioPreview.innerHTML = '';
                    
                    // 隐藏超过时长警告
                    hideDurationExceededWarning(inputId);
                    
                    // 获取删除按钮
                    let deleteBtn = null;
                    try {
                        deleteBtn = target.parentElement.querySelector('.delete-btn');
                        if (deleteBtn) deleteBtn.style.display = 'none';
                    } catch (e) {
                        // 忽略错误
                    }
                    
                    // 清空文件输入
                    target.value = '';
                } catch (e) {
                    // 忽略错误
                }
            }
            
            // 设置未保存更改状态
            setUnsavedChanges(true);
        } finally {
            // 无论如何都要关闭对话框
            closeMduiDialog(modal, { remove: false });
        }
    };
    
    // 取消删除
    cancelBtn.onclick = function() {
        closeMduiDialog(modal, { remove: false });
    };
}
