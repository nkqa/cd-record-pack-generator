import { showErrorModal, showConfirmModal } from '../ui/dialogs.js';
import { showDurationExceededModal } from '../audio/duration.js';
import { showConversionModal, hideConversionModal, updateConversionProgress, convertAudioToOgg } from '../audio/convert.js';
import { fileInputs, imageFileInputs, audioDurationLimits } from '../core/config.js';
import { lastSelectedFiles } from '../core/state.js';
import { getAudioDuration, formatDuration } from '../core/utils.js';
import { createMduiDialog, addDialogAction, openMduiDialog, closeMduiDialog } from '../ui/modal.js';

// 批量列表中的 MDUI 选择框
function createBatchSelect() {
    const select = document.createElement('mdui-select');
    select.setAttribute('variant', 'outlined');
    select.setAttribute('end-icon', 'arrow_drop_down');
    select.className = 'batch-select';
    return select;
}

function createBatchMenuItem(value, text, disabled = false) {
    const item = document.createElement('mdui-menu-item');
    item.setAttribute('value', value);
    item.textContent = text;
    if (disabled) item.setAttribute('disabled', '');
    return item;
}

export function selectAllImages() {
    const batchImageList = document.getElementById('batchImageList');
    if (!batchImageList) return;
    
    // 创建文件项的副本，避免DOM变化影响循环
    const fileItems = Array.from(batchImageList.querySelectorAll('div'));
    if (fileItems.length === 0) {
        showErrorModal(i18n.t('batch_upload.no_files_uploaded', '您需要先上传音乐或图片'));
        return;
    }
    
    // 统计各种状态的文件数量
    const selectedItems = [];
    let noneSelectedCount = 0;
    
    fileItems.forEach(item => {
        const select = item.querySelector('mdui-select');
        if (select) {
            if (select.value !== 'none') {
                selectedItems.push(item);
            } else {
                noneSelectedCount++;
            }
        }
    });
    
    // 如果所有文件都选择了"暂时不选"，显示提示弹窗
    if (selectedItems.length === 0) {
        showErrorModal(i18n.t('batch_upload.no_selection_error', '您还没有选择目标音乐或物品展示图'));
        return;
    }
    
    // 检查是否会覆盖已有文件
    checkOverwrite(selectedItems, noneSelectedCount, 'image');
}

// 一键选择所有音乐
export function selectAllAudios() {
    const batchAudioList = document.getElementById('batchAudioList');
    if (!batchAudioList) return;
    
    // 创建文件项的副本，避免DOM变化影响循环
    const fileItems = Array.from(batchAudioList.querySelectorAll('div'));
    if (fileItems.length === 0) {
        showErrorModal(i18n.t('batch_upload.no_files_uploaded', '您需要先上传音乐或图片'));
        return;
    }
    
    // 统计各种状态的文件数量
    const selectedItems = [];
    let noneSelectedCount = 0;
    
    fileItems.forEach(item => {
        const select = item.querySelector('mdui-select');
        if (select) {
            if (select.value !== 'none') {
                selectedItems.push(item);
            } else {
                noneSelectedCount++;
            }
        }
    });
    
    // 如果所有文件都选择了"暂时不选"，显示提示弹窗
    if (selectedItems.length === 0) {
        showErrorModal(i18n.t('batch_upload.no_selection_error', '您还没有选择目标音乐或物品展示图'));
        return;
    }
    
    // 检查是否会覆盖已有文件
    checkOverwrite(selectedItems, noneSelectedCount, 'audio');
}

// 检查是否会覆盖已有文件
function checkOverwrite(selectedItems, noneSelectedCount, type) {
    let audioOverwriteCount = 0;
    let imageOverwriteCount = 0;
    
    // 检查每个选中的文件是否会覆盖已有文件
    selectedItems.forEach(item => {
        const select = item.querySelector('mdui-select');
        if (select && select.value !== 'none') {
            const targetName = select.value;
            
            // 检查是否是音频文件
            if (targetName.endsWith('.ogg')) {
                // 检查是否是唱片音乐
                let audioInputId = null;
                for (const info of fileInputs) {
                    if (info.targetName === targetName) {
                        audioInputId = info.id;
                        break;
                    }
                }
                
                // 检查目标位置是否已有文件
                if (audioInputId) {
                    const input = document.getElementById(audioInputId);
                    const btnText = input ? input.parentElement.querySelector('.custom-btn') : null;
                    const hasExistingFile = btnText && btnText.textContent !== i18n.t('upload.select_audio', '选择音频（不上传即为保持原版音乐）');
                    if (hasExistingFile) {
                        audioOverwriteCount++;
                    }
                }
            } else if (targetName.endsWith('.png')) {
                // 检查是否是图片文件
                let imageInputId = null;
                for (const info of imageFileInputs) {
                    if (info.targetName === targetName) {
                        imageInputId = info.id;
                        break;
                    }
                }
                
                // 检查目标位置是否已有文件
                if (imageInputId) {
                    // 找到对应的图片输入信息
                    let imageInputInfo = null;
                    for (const info of imageFileInputs) {
                        if (info.id === imageInputId) {
                            imageInputInfo = info;
                            break;
                        }
                    }
                    
                    if (imageInputInfo) {
                        const btnText = document.getElementById(imageInputInfo.btnId);
                        const hasExistingFile = btnText && btnText.textContent !== i18n.t('upload.item_image', '选择物品展示图（不上传即为保持原版材质）');
                        if (hasExistingFile) {
                            imageOverwriteCount++;
                        }
                    }
                }
            }
        }
    });
    
    // 如果有需要覆盖的文件，显示确认弹窗
    if (audioOverwriteCount > 0 || imageOverwriteCount > 0) {
        showOverwriteConfirmModal(audioOverwriteCount, imageOverwriteCount, selectedItems, noneSelectedCount, type);
    } else {
        // 没有需要覆盖的文件，直接进行时长检查
        if (type === 'audio') {
            checkDurationAndProcess(selectedItems, noneSelectedCount);
        } else if (type === 'image') {
            processAllFiles(selectedItems, noneSelectedCount);
        }
    }
}

// 显示覆盖确认模态框
function showOverwriteConfirmModal(audioOverwriteCount, imageOverwriteCount, selectedItems, noneSelectedCount, type) {
    // 构建提示信息
    let message = '';
    if (audioOverwriteCount > 0 && imageOverwriteCount > 0) {
        message = `有 ${audioOverwriteCount} ${i18n.t('batch_upload.music', '个音乐')} 和 ${imageOverwriteCount} ${i18n.t('batch_upload.image', '个图片')} 目标已有选择，确定覆盖吗？`;
    } else if (audioOverwriteCount > 0) {
        message = `有 ${audioOverwriteCount} ${i18n.t('batch_upload.music', '个音乐')} 目标已有选择，确定覆盖吗？`;
    } else if (imageOverwriteCount > 0) {
        message = `有 ${imageOverwriteCount} ${i18n.t('batch_upload.image', '个图片')} 目标已有选择，确定覆盖吗？`;
    }
    
    // 使用 MDUI Dialog
    const modal = createMduiDialog({
        id: 'overwriteConfirmModal_' + Date.now(),
        headline: i18n.t('modal.confirm', '确认'),
        content: `<p>${message}</p>`,
        closeOnOverlayClick: true
    });
    
    // 取消按钮
    addDialogAction(modal, {
        id: 'cancelOverwriteBtn',
        label: i18n.t('modal.cancel', '取消'),
        variant: 'text',
        onClick: () => closeMduiDialog(modal)
    });
    
    // 确定按钮
    addDialogAction(modal, {
        id: 'confirmOverwriteBtn',
        label: i18n.t('modal.confirm', '确定'),
        variant: 'filled',
        onClick: () => {
            closeMduiDialog(modal);
            
            // 设置批量覆盖确认标志
            userConfirmedBatchOverwrite = true;
            
            // 继续处理
            if (type === 'audio') {
                checkDurationAndProcess(selectedItems, noneSelectedCount);
            } else if (type === 'image') {
                processAllFiles(selectedItems, noneSelectedCount);
            }
        }
    });
    
    openMduiDialog(modal);
}

// 检查音频文件时长并处理
async function checkDurationAndProcess(selectedItems, noneSelectedCount) {
    // 先检查所有选中文件的时长
    const durationCheckToggle = document.getElementById('durationCheckToggle');
    const isDurationCheckEnabled = durationCheckToggle ? durationCheckToggle.checked : true; // 默认开启
    
    if (isDurationCheckEnabled) {
        // 统计超过时长的文件数量
        let exceededCount = 0;
        const validItems = [];
        const exceededItems = [];
        
        // 检查每个文件的时长
        for (const item of selectedItems) {
            const file = item.file;
            if (file && file.duration !== undefined) {
                // 找到对应的音频输入
                const select = item.querySelector('mdui-select');
                if (select && select.value !== 'none') {
                    const targetName = select.value;
                    let audioInputId = null;
                    
                    // 先在唱片音乐中查找
                    for (const info of fileInputs) {
                        if (info.targetName === targetName) {
                            audioInputId = info.id;
                            break;
                        }
                    }
                    
                    // 如果找到对应的音频输入，检查时长
                    if (audioInputId) {
                        const limit = audioDurationLimits[audioInputId];
                        if (limit && file.duration > limit) {
                            exceededCount++;
                            exceededItems.push(item);
                        } else {
                            validItems.push(item);
                        }
                    } else {
                        // 找不到对应的音频输入，视为有效
                        validItems.push(item);
                    }
                }
            } else {
                // 无法检测时长，视为有效
                validItems.push(item);
            }
        }
        
        // 如果有超过时长的文件，显示汇总警告
        if (exceededCount > 0) {
            showDurationExceededSummaryModal(exceededCount, selectedItems, validItems, exceededItems, noneSelectedCount);
        } else {
            // 没有超过时长的文件，直接处理所有文件
            processAllFiles(selectedItems, noneSelectedCount);
        }
    } else {
        // 时长检查开关关闭，直接处理所有文件
        processAllFiles(selectedItems, noneSelectedCount);
    }
}

// 显示音频时长超过限制的汇总警告模态框
function showDurationExceededSummaryModal(exceededCount, allItems, validItems, exceededItems, noneSelectedCount) {
    // 使用 MDUI Dialog
    const modal = createMduiDialog({
        id: 'durationExceededSummaryModal_' + Date.now(),
        headline: i18n.t('modal.duration_check.warning_title', '警告'),
        content: `
            <p>有 ${exceededCount} ${i18n.t('batch_upload.music_exceeded_duration', '首音乐超过了时间限制，确定要选择吗？')}</p>
            <p>${i18n.t('modal.duration_check.warning_message1', '直接使用唱片机播放超过时间的音乐时将会被强制停止播放')}</p>
            <p>${i18n.t('modal.duration_check.warning_message3', '只有用指令播放时才可以播放更长的时长，确定要添加吗？')}</p>
        `,
        closeOnOverlayClick: true
    });
    
    // 取消按钮
    addDialogAction(modal, {
        id: 'cancelSummaryBtn',
        label: i18n.t('modal.cancel', '取消'),
        variant: 'text',
        onClick: () => closeMduiDialog(modal)
    });
    
    // 仅处理合理时长按钮
    addDialogAction(modal, {
        id: 'onlyValidSummaryBtn',
        label: i18n.t('batch_upload.only_valid_duration', '仅处理合理时长'),
        variant: 'tonal',
        onClick: () => {
            closeMduiDialog(modal);
            
            // 只处理时长合理的文件
            if (validItems.length > 0) {
                processAllFiles(validItems, noneSelectedCount);
            } else {
                showErrorModal(i18n.t('batch_upload.no_valid_files', '没有符合时长要求的音乐文件'));
            }
        }
    });
    
    // 仍要选择按钮
    addDialogAction(modal, {
        id: 'confirmSummaryBtn',
        label: i18n.t('modal.duration_check.still_select', '仍要选择'),
        variant: 'filled',
        onClick: () => {
            closeMduiDialog(modal);
            
            // 设置用户已确认超过时长的标志
            userConfirmedExceededDuration = true;
            
            // 处理所有文件
            processAllFiles(allItems, noneSelectedCount);
        }
    });
    
    openMduiDialog(modal);
}

// 全局标志，标识用户是否已经确认了超过时长的音乐
let userConfirmedExceededDuration = false;

// 全局标志，标识是否正在进行批量处理
let isBatchProcessing = false;

// 全局标志，标识用户是否已经确认了批量覆盖
let userConfirmedBatchOverwrite = false;

// 处理所有文件
function processAllFiles(selectedItems, noneSelectedCount) {
    // 跟踪成功和失败的文件数量
    let successCount = 0;
    let failureCount = 0;
    const totalSelectedCount = selectedItems.length;
    let currentIndex = 0;
    
    // 设置批量处理标志
    isBatchProcessing = true;
    
    // 显示批量处理进度模态框
    showBatchProcessingModal(totalSelectedCount);
    
    // 处理用户已选择的音乐
    function processNextItem() {
        // 更新进度
        updateBatchProcessingProgress(successCount + failureCount, totalSelectedCount);
        
        if (currentIndex >= selectedItems.length) {
            // 所有文件处理完成，重置全局标志
            userConfirmedExceededDuration = false;
            isBatchProcessing = false;
            userConfirmedBatchOverwrite = false;
            
            // 隐藏进度模态框
            hideBatchProcessingModal();
            
            // 从批量上传列表中移除所有处理过的文件项
            selectedItems.forEach(item => {
                if (document.contains(item)) {
                    item.remove();
                }
            });
            
            // 更新批量上传选项
            updateBatchUploadOptions();
            
            // 显示成功提示
            showConfirmModal(
                i18n.t('modal.success', '成功'),
                i18n.t('batch_upload.select_all_success', '选择操作已完成'),
                function() {
                    // 确认按钮点击，不做任何事情
                },
                function() {
                    // 取消按钮点击，不做任何事情
                }
            );
            return;
        }
        
        const item = selectedItems[currentIndex];
        currentIndex++;
        
        // 检查元素是否仍然存在于DOM中
        if (document.contains(item)) {
            const select = item.querySelector('mdui-select');
            const confirmBtn = item.querySelector('.btn:not(.delete-btn)');
            if (select && confirmBtn && select.value !== 'none' && item.file) {
                // 获取当前文件名
                const currentFile = item.file.name;
                
                // 更新进度，显示当前文件名
                updateBatchProcessingProgress(successCount + failureCount, totalSelectedCount, currentFile);
                
                // 直接调用handleBatchAudioFile处理文件
                const targetName = select.value;
                handleBatchAudioFile(item.file, targetName, function(success) {
                    if (success) {
                        successCount++;
                    } else {
                        failureCount++;
                    }
                    // 处理下一个文件
                    setTimeout(processNextItem, 100);
                });
            } else {
                // 如果没有选择或确认按钮，视为失败
                failureCount++;
                // 处理下一个文件
                setTimeout(processNextItem, 100);
            }
        } else {
            // 如果元素不存在，视为失败
            failureCount++;
            // 处理下一个文件
            setTimeout(processNextItem, 100);
        }
    }
    
    // 开始处理第一个文件
    processNextItem();
}

// 显示批量处理进度模态框
function showBatchProcessingModal(totalCount) {
    // 使用 MDUI Dialog
    const modalId = 'batchProcessingModal_' + Date.now();
    const modal = createMduiDialog({
        id: modalId,
        headline: i18n.t('modal.processing', '处理中'),
        content: `
            <p id="batchProcessingMessage">${i18n.t('batch_upload.processing_files', '正在处理文件...')}</p>
            <p id="batchCurrentFile" class="dialog-hint"></p>
            <mdui-linear-progress id="batchProgressBar" value="0"></mdui-linear-progress>
            <p id="batchProgressText" class="dialog-hint">0%</p>
        `
    });
    openMduiDialog(modal);
    
    // 保存模态框ID，以便后续更新和隐藏
    window.batchProcessingModalId = modalId;
}

// 更新批量处理进度
function updateBatchProcessingProgress(processedCount, totalCount, currentFile) {
    const modalId = window.batchProcessingModalId;
    if (!modalId) return;
    
    const modal = document.getElementById(modalId);
    if (!modal) return;
    
    const progressBar = document.getElementById('batchProgressBar');
    const progressText = document.getElementById('batchProgressText');
    const processingMessage = document.getElementById('batchProcessingMessage');
    const currentFileElement = document.getElementById('batchCurrentFile');
    
    if (progressBar && progressText && processingMessage) {
        const percentage = totalCount > 0 ? Math.round((processedCount / totalCount) * 100) : 0;
        progressBar.value = totalCount > 0 ? processedCount / totalCount : 0;
        progressText.textContent = `${percentage}%`;
        processingMessage.textContent = `${i18n.t('batch_upload.processing_files', '正在处理文件...')} ${processedCount}/${totalCount}`;
        
        if (currentFileElement && currentFile) {
            currentFileElement.textContent = `${i18n.t('batch_upload.current_file', '当前文件：')} ${currentFile}`;
        } else if (currentFileElement) {
            currentFileElement.textContent = '';
        }
    }
}

// 隐藏批量处理进度模态框
function hideBatchProcessingModal() {
    const modalId = window.batchProcessingModalId;
    if (!modalId) return;
    
    const modal = document.getElementById(modalId);
    if (modal) {
        closeMduiDialog(modal);
        window.batchProcessingModalId = null;
    }
}







// 批量上传功能
export function initBatchUploadFeature() {
    // 批量图片上传
    const batchImageFile = document.getElementById('batchImageFile');
    const batchImageList = document.getElementById('batchImageList');
    
    if (batchImageFile && batchImageList) {
        batchImageFile.addEventListener('change', function() {
            const files = this.files;
            
            for (let i = 0; i < files.length; i++) {
                const file = files[i];
                const fileItem = document.createElement('div');
                fileItem.file = file; // 存储file对象，以便后续保存
                fileItem.style.display = 'flex';
                fileItem.style.alignItems = 'center';
                fileItem.style.flexWrap = 'wrap';
                fileItem.style.marginBottom = '10px';
                fileItem.style.padding = '10px';
                fileItem.style.backgroundColor = '#f0f0f0';
                fileItem.style.borderRadius = '4px';
                
                // 创建内容容器（包含图标和文件名）
                const contentContainer = document.createElement('div');
                contentContainer.style.display = 'flex';
                contentContainer.style.alignItems = 'center';
                contentContainer.style.flex = '1';
                contentContainer.style.minWidth = '200px';
                contentContainer.style.marginRight = '10px';
                contentContainer.style.marginBottom = '5px';
                fileItem.appendChild(contentContainer);
                
                // 图片预览
                if (file.type.startsWith('image/')) {
                    const reader = new FileReader();
                    reader.onload = function(e) {
                        const img = document.createElement('img');
                        img.src = e.target.result;
                        img.style.width = '50px';
                        img.style.height = '50px';
                        img.style.objectFit = 'cover';
                        img.style.marginRight = '10px';
                        contentContainer.appendChild(img);
                    };
                    reader.readAsDataURL(file);
                }
                
                // 文件名
                const fileName = document.createElement('span');
                fileName.textContent = file.name;
                fileName.style.flex = '1';
                fileName.style.whiteSpace = 'nowrap';
                fileName.style.overflow = 'hidden';
                fileName.style.textOverflow = 'ellipsis';
                fileName.style.maxWidth = '200px';
                contentContainer.appendChild(fileName);
                
                // 下拉选择栏（MDUI Select）
                const select = createBatchSelect();
                
                // 添加选项
                select.appendChild(createBatchMenuItem('none', i18n.t('batch_upload.no_selection', '暂时不选')));
                
                // 显式设置默认值为"暂时不选"
                select.value = 'none';
                
                // 添加图片目标文件名选项
                const imageTargets = [
                    { value: 'record_11.png', baseName: '11.ogg' },
                    { value: 'record_13.png', baseName: '13.ogg' },
                    { value: 'record_5.png', baseName: '5.ogg' },
                    { value: 'record_blocks.png', baseName: 'blocks.ogg' },
                    { value: 'record_cat.png', baseName: 'cat.ogg' },
                    { value: 'music_disc_creator.png', baseName: 'creator.ogg' },
                    { value: 'music_disc_creator_music_box.png', baseName: 'creator_music_box.ogg' },
                    { value: 'record_mall.png', baseName: 'mall.ogg' },
                    { value: 'record_mellohi.png', baseName: 'mellohi.ogg' },
                    { value: 'record_otherside.png', baseName: 'otherside.ogg' },
                    { value: 'record_pigstep.png', baseName: 'pigstep_master.ogg' },
                    { value: 'music_disc_precipice.png', baseName: 'precipice.ogg' },
                    { value: 'music_disc_relic.png', baseName: 'relic.ogg' },
                    { value: 'record_stal.png', baseName: 'stal.ogg' },
                    { value: 'record_strad.png', baseName: 'strad.ogg' },
                    { value: 'record_wait.png', baseName: 'wait.ogg' },
                    { value: 'record_ward.png', baseName: 'ward.ogg' },
                    { value: 'record_chirp.png', baseName: 'chirp.ogg' },
                    { value: 'record_far.png', baseName: 'far.ogg' },
                    { value: 'record_tears.png', baseName: 'tears.ogg' },
                    { value: 'record_lava_chicken.png', baseName: 'lava_chicken.ogg' }
                ];
                
                imageTargets.forEach(target => {
                    select.appendChild(createBatchMenuItem(
                        target.value,
                        `${target.baseName} ${i18n.t('batch_upload.item_image', '物品展示图')}`
                    ));
                });
                
                fileItem.appendChild(select);
                
                // 监听下拉选择栏变化
                select.addEventListener('change', function() {
                    updateBatchUploadOptions();
                });
                
                // 确定按钮
                const confirmBtn = document.createElement('mdui-button');
                confirmBtn.setAttribute('variant', 'filled');
                confirmBtn.textContent = i18n.t('modal.confirm', '确定');
                confirmBtn.className = 'btn';
                confirmBtn.style.margin = '5px';
                
                confirmBtn.addEventListener('click', (function(select, file, fileItem) {
                    return function() {
                        const targetName = select.value;
                        if (targetName !== 'none') {
                            // 处理图片文件
                            handleBatchImageFile(file, targetName, function(success) {
                                // 只有操作成功时才从列表中移除文件项
                                if (success) {
                                    fileItem.remove();
                                    updateBatchUploadOptions();
                                }
                            });
                        }
                    };
                })(select, file, fileItem));
                
                // 删除按钮
                const deleteBtn = document.createElement('mdui-button');
                deleteBtn.setAttribute('variant', 'outlined');
                deleteBtn.setAttribute('icon', 'delete');
                deleteBtn.textContent = i18n.t('upload.delete', '删除');
                deleteBtn.className = 'btn delete-btn';
                deleteBtn.style.margin = '5px';
                
                deleteBtn.addEventListener('click', function() {
                    // 显示确认弹窗
                    showConfirmModal(
                        i18n.t('modal.confirm', '确认'),
                        i18n.t('modal.delete_confirm', '确定要删除这个文件吗？'),
                        function() {
                            // 确认删除
                                    fileItem.remove();
                        },
                        function() {
                            // 取消删除
                        }
                    );
                });
                
                fileItem.appendChild(confirmBtn);
                fileItem.appendChild(deleteBtn);
                batchImageList.appendChild(fileItem);
            }
        });
    }
    
    // 批量音频上传
    const batchAudioFile = document.getElementById('batchAudioFile');
    const batchAudioList = document.getElementById('batchAudioList');
    
    if (batchAudioFile && batchAudioList) {
        batchAudioFile.addEventListener('change', function() {
            const files = this.files;
            
            for (let i = 0; i < files.length; i++) {
                const file = files[i];
                const fileItem = document.createElement('div');
                fileItem.file = file; // 存储file对象，以便后续保存
                fileItem.style.display = 'flex';
                fileItem.style.alignItems = 'center';
                fileItem.style.flexWrap = 'wrap';
                fileItem.style.marginBottom = '10px';
                fileItem.style.padding = '10px';
                fileItem.style.backgroundColor = '#f0f0f0';
                fileItem.style.borderRadius = '4px';
                
                // 创建内容容器（包含图标和文件名）
                const contentContainer = document.createElement('div');
                contentContainer.style.display = 'flex';
                contentContainer.style.alignItems = 'center';
                contentContainer.style.flex = '1';
                contentContainer.style.minWidth = '200px';
                contentContainer.style.marginRight = '10px';
                contentContainer.style.marginBottom = '5px';
                fileItem.appendChild(contentContainer);
                
                // 音频图标
                const audioIcon = document.createElement('span');
                audioIcon.className = 'material-symbols-outlined';
                audioIcon.textContent = 'music_note';
                audioIcon.style.fontSize = '24px';
                audioIcon.style.marginRight = '10px';
                audioIcon.style.color = 'rgb(var(--mdui-color-primary))';
                contentContainer.appendChild(audioIcon);
                
                // 文件名容器
                const fileNameContainer = document.createElement('div');
                fileNameContainer.style.display = 'flex';
                fileNameContainer.style.alignItems = 'center';
                fileNameContainer.style.flex = '1';
                
                // 文件名
                const fileName = document.createElement('span');
                fileName.textContent = file.name;
                fileName.style.whiteSpace = 'nowrap';
                fileName.style.overflow = 'hidden';
                fileName.style.textOverflow = 'ellipsis';
                fileName.style.maxWidth = '150px';
                fileNameContainer.appendChild(fileName);
                
                // 显示音频时长检测中
                const durationInfo = document.createElement('span');
                durationInfo.textContent = ` (${i18n.t('batch_upload.detecting_duration', '检测时长中...')})`;
                durationInfo.style.fontSize = '12px';
                durationInfo.style.color = '#666';
                durationInfo.style.marginLeft = '5px';
                fileNameContainer.appendChild(durationInfo);
                
                contentContainer.appendChild(fileNameContainer);
                
                // 音频预览区域
                const audioPreview = document.createElement('div');
                audioPreview.className = 'batch-audio-preview';
                audioPreview.style.width = '100%';
                audioPreview.style.margin = '5px 0';
                fileItem.appendChild(audioPreview);
                
                // 创建音频元素
                const audio = document.createElement('audio');
                audio.controls = true;
                audio.style.width = '100%';
                audio.style.marginTop = '5px';
                
                // 创建音频URL
                const audioUrl = URL.createObjectURL(file);
                audio.src = audioUrl;
                
                // 添加到预览区域
                audioPreview.appendChild(audio);
                
                // 检测音频时长
                getAudioDuration(file).then(duration => {
                    // 存储时长到file对象
                    file.duration = duration;
                    // 移除检测中提示
                    durationInfo.remove();
                    // 添加时长信息
                    const formattedDuration = formatDuration(Math.floor(duration));
                    const durationSpan = document.createElement('span');
                    durationSpan.textContent = ` (${formattedDuration})`;
                    durationSpan.style.fontSize = '12px';
                    durationSpan.style.color = '#666';
                    durationSpan.style.marginLeft = '5px';
                    fileNameContainer.appendChild(durationSpan);
                }).catch(error => {
                    // 移除检测中提示
                    durationInfo.remove();
                    // 添加错误信息
                    const errorSpan = document.createElement('span');
                    errorSpan.textContent = ' (无法检测时长)';
                    errorSpan.style.fontSize = '12px';
                    errorSpan.style.color = '#f44336';
                    errorSpan.style.marginLeft = '5px';
                    fileNameContainer.appendChild(errorSpan);
                });
                
                // 下拉选择栏（MDUI Select）
                const select = createBatchSelect();
                
                // 添加选项
                select.appendChild(createBatchMenuItem('none', i18n.t('batch_upload.no_selection', '暂时不选')));
                
                // 显式设置默认值为"暂时不选"
                select.value = 'none';
                
                // 添加禁用的"唱片音乐"选项
                select.appendChild(createBatchMenuItem('disc_music', i18n.t('upload.disc_upload', '唱片音乐'), true));
                
                // 添加音频目标文件名选项
                const audioTargets = [
                    { value: '11.ogg', inputId: 'oggFile_11' },
                    { value: '13.ogg', inputId: 'oggFile_13' },
                    { value: '5.ogg', inputId: 'oggFile_5' },
                    { value: 'blocks.ogg', inputId: 'oggFile_blocks' },
                    { value: 'cat.ogg', inputId: 'oggFile_cat' },
                    { value: 'creator.ogg', inputId: 'oggFile_creator' },
                    { value: 'creator_music_box.ogg', inputId: 'oggFile_creator_music_box' },
                    { value: 'mall.ogg', inputId: 'oggFile_mall' },
                    { value: 'mellohi.ogg', inputId: 'oggFile_mellohi' },
                    { value: 'otherside.ogg', inputId: 'oggFile_otherside' },
                    { value: 'pigstep_master.ogg', inputId: 'oggFile_pigstep_master' },
                    { value: 'precipice.ogg', inputId: 'oggFile_precipice' },
                    { value: 'relic.ogg', inputId: 'oggFile_relic' },
                    { value: 'stal.ogg', inputId: 'oggFile_stal' },
                    { value: 'strad.ogg', inputId: 'oggFile_strad' },
                    { value: 'wait.ogg', inputId: 'oggFile_wait' },
                    { value: 'ward.ogg', inputId: 'oggFile_ward' },
                    { value: 'chirp.ogg', inputId: 'oggFile_chirp' },
                    { value: 'far.ogg', inputId: 'oggFile_far' },
                    { value: 'tears.ogg', inputId: 'oggFile_tears' },
                    { value: 'lava_chicken.ogg', inputId: 'oggFile_lava_chicken' }
                ];
                
                audioTargets.forEach(target => {
                    // 获取时长限制
                    const limit = audioDurationLimits[target.inputId];
                    let text = target.value;
                    if (limit) {
                        const formattedDuration = formatDuration(limit);
                        text = `${target.value} (${i18n.t('batch_upload.max_duration', '最多')}${formattedDuration})`;
                    }
                    const item = createBatchMenuItem(target.value, text);
                    item.setAttribute('data-input-id', target.inputId);
                    select.appendChild(item);
                });
                

                
                fileItem.appendChild(select);
                
                // 监听下拉选择栏变化
                select.addEventListener('change', function() {
                    updateBatchUploadOptions();
                });
                
                // 确定按钮
                const confirmBtn = document.createElement('mdui-button');
                confirmBtn.setAttribute('variant', 'filled');
                confirmBtn.textContent = i18n.t('modal.confirm', '确定');
                confirmBtn.className = 'btn';
                confirmBtn.style.margin = '5px';
                
                confirmBtn.addEventListener('click', (function(select, file, fileItem) {
                    return function() {
                        const targetName = select.value;
                        if (targetName !== 'none') {
                            // 处理音频文件
                            handleBatchAudioFile(file, targetName, function(success) {
                                // 只有操作成功时才从列表中移除文件项
                                if (success) {
                                    fileItem.remove();
                                    updateBatchUploadOptions();
                                }
                            });
                        }
                    };
                })(select, file, fileItem));
                
                // 删除按钮
                const deleteBtn = document.createElement('mdui-button');
                deleteBtn.setAttribute('variant', 'outlined');
                deleteBtn.setAttribute('icon', 'delete');
                deleteBtn.textContent = i18n.t('upload.delete', '删除');
                deleteBtn.className = 'btn delete-btn';
                deleteBtn.style.margin = '5px';
                
                deleteBtn.addEventListener('click', function() {
                    // 显示确认弹窗
                    showConfirmModal(
                        i18n.t('modal.confirm', '确认'),
                        i18n.t('modal.delete_confirm', '确定要删除这个文件吗？'),
                        function() {
                            // 确认删除
                                    fileItem.remove();
                        },
                        function() {
                            // 取消删除
                        }
                    );
                });
                
                fileItem.appendChild(confirmBtn);
                fileItem.appendChild(deleteBtn);
                batchAudioList.appendChild(fileItem);
            }
        });
    }
}

// 处理批量上传的图片文件
function handleBatchImageFile(file, targetName, callback) {
    // 找到对应的图片输入
    let imageInputId = null;
    let inputInfo = null;
    for (const info of imageFileInputs) {
        if (info.targetName === targetName) {
            imageInputId = info.id;
            inputInfo = info;
            break;
        }
    }
    
    if (imageInputId && inputInfo) {
        const input = document.getElementById(imageInputId);
        if (input) {
            // 检查目标位置是否已有文件
            const btnText = document.getElementById(inputInfo.btnId);
            const hasExistingFile = btnText && btnText.textContent !== i18n.t('upload.item_image', '选择物品展示图（不上传即为保持原版材质）');
            
            if (hasExistingFile && !userConfirmedBatchOverwrite) {
                // 显示确认弹窗
                showConfirmModal(
                    i18n.t('modal.confirm', '确认'),
                    i18n.t('batch_upload.confirm_replace_image', '该位置目前已有物品展示图，确定要选择吗？'),
                    function() {
                        // 模拟文件输入
                        const dataTransfer = new DataTransfer();
                        dataTransfer.items.add(file);
                        input.files = dataTransfer.files;
                        
                        // 触发 change 事件
                        const event = new Event('change');
                        input.dispatchEvent(event);
                        
                        // 延迟一点时间，确保文件处理完成
                        setTimeout(function() {
                            if (typeof callback === 'function') {
                                callback(true); // 操作成功
                            }
                        }, 100);
                    },
                    function() {
                        if (typeof callback === 'function') {
                            callback(false); // 用户取消操作
                        }
                    }
                );
            } else {
                // 模拟文件输入
                const dataTransfer = new DataTransfer();
                dataTransfer.items.add(file);
                input.files = dataTransfer.files;
                
                // 触发 change 事件
                const event = new Event('change');
                input.dispatchEvent(event);
                
                // 延迟一点时间，确保文件处理完成
                setTimeout(function() {
                    if (typeof callback === 'function') {
                        callback(true); // 操作成功
                    }
                }, 100);
            }
        } else {
            if (typeof callback === 'function') {
                callback(false); // 操作失败
            }
        }
    } else {
        if (typeof callback === 'function') {
            callback(false); // 操作失败
        }
    }
}

// 处理批量上传的音频文件
function handleBatchAudioFile(file, targetName, callback) {
    // 找到对应的音频输入
    let audioInputId = null;
    let inputInfo = null;
    
    // 在唱片音乐中查找
    for (const info of fileInputs) {
        if (info.targetName === targetName) {
            audioInputId = info.id;
            inputInfo = info;
            break;
        }
    }
    
    if (audioInputId && inputInfo) {
        const input = document.getElementById(audioInputId);
        const btnText = input ? input.parentElement.querySelector('.custom-btn') : null;
        const deleteBtn = input ? input.parentElement.querySelector('.delete-btn') : null;
        const descInput = document.getElementById(`desc_${inputInfo.id.replace('oggFile_', '')}`);
        const audioPreview = document.getElementById(`audioPreview_${inputInfo.id.replace('oggFile_', '')}`);
        
        // 保存当前文件信息，以便在用户取消时恢复
        const originalBtnText = btnText.textContent;
        const originalDescValue = descInput ? descInput.value : '';
        const originalPreviewContent = audioPreview ? audioPreview.innerHTML : '';
        
        // 先检查目标位置是否已有文件
        const hasExistingFile = btnText && btnText.textContent !== i18n.t('upload.select_audio', '选择音频（不上传即为保持原版音乐）');
        
        if (hasExistingFile && !userConfirmedBatchOverwrite) {
            // 显示确认替换弹窗
            showConfirmModal(
                i18n.t('modal.confirm', '确认'),
                i18n.t('batch_upload.confirm_replace_audio', '该位置目前已有音乐，确定要选择吗？'),
                function() {
                    // 用户确认替换，继续检查时长
                    checkDurationAndProcess();
                },
                function() {
                    // 用户取消替换，保留原音乐，不提示时长问题
                    if (typeof callback === 'function') {
                        callback(false); // 用户取消操作
                    }
                }
            );
        } else {
            // 目标位置没有文件，或用户已确认批量覆盖，直接检查时长
            checkDurationAndProcess();
        }
        
        function checkDurationAndProcess() {
            // 检查音频时长（如果时长检查开关开启且不是从资源包上传的文件，且用户未确认超过时长）
            const durationCheckToggle = document.getElementById('durationCheckToggle');
            const isDurationCheckEnabled = durationCheckToggle ? durationCheckToggle.checked : true; // 默认开启
            
            if (isDurationCheckEnabled && !file.fromResourcePack && !userConfirmedExceededDuration) {
                // 检查file对象上是否已经有存储的时长数据
                if (file.duration !== undefined) {
                    // 使用已存储的时长数据
                    const duration = file.duration;
                    const limit = audioDurationLimits[audioInputId];
                    if (limit && duration > limit) {
                        const minutes = Math.floor(limit / 60);
                        const seconds = limit % 60;
                        
                        // 显示音频时长超过限制的弹窗
                        showDurationExceededModal(
                            minutes, 
                            seconds, 
                            input, 
                            audioInputId, 
                            inputInfo, 
                            file, 
                            btnText, 
                            deleteBtn, 
                            descInput, 
                            audioPreview,
                            callback
                        );
                        // 不立即调用callback，因为用户可能会选择继续
                        // 而是在showDurationExceededModal中处理完成后再决定
                        return;
                    }
                    
                    processAudioFile();
                } else {
                    // 如果没有存储的时长数据，重新检测
                    getAudioDuration(file).then(duration => {
                        const limit = audioDurationLimits[audioInputId];
                        if (limit && duration > limit) {
                            const minutes = Math.floor(limit / 60);
                            const seconds = limit % 60;
                            
                            // 显示音频时长超过限制的弹窗
                            showDurationExceededModal(
                                minutes, 
                                seconds, 
                                input, 
                                audioInputId, 
                                inputInfo, 
                                file, 
                                btnText, 
                                deleteBtn, 
                                descInput, 
                                audioPreview,
                                callback
                            );
                            // 不立即调用callback，因为用户可能会选择继续
                            // 而是在showDurationExceededModal中处理完成后再决定
                            return;
                        }
                        
                        processAudioFile();
                    }).catch(error => {
                        // 无法检测时长，继续处理
                        processAudioFile();
                    });
                }
            } else {
                // 从资源包上传的文件、时长检查开关关闭或用户已确认超过时长，直接处理
                processAudioFile();
            }
        }
        
        function processAudioFile() {
            if (input) {
                // 直接处理音频文件，而不是通过触发input的change事件
                processAudioFileDirectly(file, callback);
            } else {
                if (typeof callback === 'function') {
                    callback(false); // 操作失败
                }
            }
        }
        
        async function processAudioFileDirectly(file, callback) {
            try {
                let finalFile = file;
                let isConverted = false;
                
                // 检查音频处理开关状态
                const audioProcessingToggle = document.getElementById('audioProcessingToggle');
                const isAudioProcessingEnabled = audioProcessingToggle ? audioProcessingToggle.checked : true; // 默认开启
                
                // 检查是否为音频文件
                if (!file.type.startsWith('audio/')) {
                    showErrorModal(`${i18n.t('errors.error', '错误')}：${i18n.t('errors.ogg_format', '错误：格式必须为 .ogg')}`);
                    
                    // 保持上一次成功上传的音频
                    if (window.lastValidAudioFiles[inputInfo.id]) {
                        const lastValidFile = window.lastValidAudioFiles[inputInfo.id];
                        // 显示上一次的预览
                        if (audioPreview && lastValidFile.preview) {
                            audioPreview.innerHTML = lastValidFile.preview;
                        }
                        // 更新按钮文本
                        if (btnText) {
                            const displayName = lastValidFile.originalName || lastValidFile.name;
                            if (lastValidFile.isConverted) {
                                btnText.textContent = `${i18n.t('upload.selected_audio', '已选择音频：')}${displayName}${i18n.t('upload.converted', '（已转换）')}`;
                            } else {
                                btnText.textContent = `${i18n.t('upload.selected_audio', '已选择音频：')}${displayName}`;
                            }
                        }
                        // 显示删除按钮
                        if (deleteBtn) {
                            deleteBtn.style.display = 'block';
                        }
                    } else {
                        // 清空预览
                        if (audioPreview) {
                            audioPreview.innerHTML = '';
                        }
                        // 重置按钮文本
                        if (btnText) {
                            btnText.textContent = i18n.t('upload.select_audio', '选择音频（不上传即为保持原版音乐）');
                        }
                        // 隐藏删除按钮
                        if (deleteBtn) {
                            deleteBtn.style.display = 'none';
                        }
                    }
                    if (typeof callback === 'function') {
                        callback(false); // 操作失败
                    }
                    return;
                }
                
                // 检查音频格式并转换（如果格式转换开关开启）
                if (isAudioProcessingEnabled) {
                    // 如果不是ogg格式，尝试转换
                    if (!file.name.endsWith('.ogg')) {
                        try {
                            console.log('开始处理非ogg音频文件:', file.name);
                            
                            // 检查浏览器是否支持MediaRecorder API
                            if (typeof MediaRecorder === 'undefined') {
                                console.log('浏览器不支持MediaRecorder API');
                                throw new Error(i18n.t('errors.browser_not_support_conversion', '浏览器不支持音频转换，将直接使用原始文件'));
                            }
                            
                            // 显示转换进度模态框
                            showConversionModal(file.name, inputInfo.targetName);
                            
                            // 更新进度为0%
                            updateConversionProgress(0);
                            
                            // 执行转换，传入进度更新回调
                            console.log('执行音频转换');
                            finalFile = await convertAudioToOgg(file, inputInfo.targetName, updateConversionProgress);
                            isConverted = true;
                            console.log('音频转换成功');
                            
                            // 更新进度为100%
                            updateConversionProgress(100);
                            
                            // 延迟一点时间再隐藏模态框，让用户看到转换完成的状态
                            await new Promise(resolve => setTimeout(resolve, 500));
                            hideConversionModal();
                        } catch (error) {
                            console.error('音频转换失败:', error);
                            
                            // 隐藏转换进度模态框
                            hideConversionModal();
                            
                            // 显示错误提示
                            showErrorModal(`${i18n.t('errors.error', '错误')}：${i18n.t('errors.audio_conversion_failed', '音频转换失败，请确保上传的是有效的音频文件')}`);
                            
                            // 操作失败，通知调用者
                            if (typeof callback === 'function') {
                                callback(false); // 操作失败
                            }
                            return;
                        }
                    } else {
                        console.log('使用原始ogg文件:', file.name);
                    }
                }
                
                // 更新按钮文本
                if (btnText) {
                    if (isConverted) {
                        btnText.textContent = `${i18n.t('upload.selected_audio', '已选择音频：')}${file.name}${i18n.t('upload.converted', '（已转换）')}`;
                    } else {
                        btnText.textContent = `${i18n.t('upload.selected_audio', '已选择音频：')}${file.name}`;
                    }
                }
                
                // 显示删除按钮
                if (deleteBtn) {
                    deleteBtn.style.display = 'block';
                }
                
                // 保存当前有效的音频信息
                window.lastValidAudioFiles[inputInfo.id] = {
                    file: finalFile,
                    name: finalFile.name,
                    originalName: file.name, // 保存原始文件名
                    description: descInput ? descInput.value : '',
                    targetName: inputInfo.targetName,
                    isConverted: isConverted
                };
                
                // 自动填充描述为新文件的文件名（不含扩展名），但从资源包上传的文件除外
                if (!file.fromResourcePack && descInput) {
                    const fileNameWithoutExt = file.name.replace(/\.[^/.]+$/, "");
                    console.log('更新描述输入框的值为:', fileNameWithoutExt);
                    descInput.value = fileNameWithoutExt;
                    // 更新保存的描述
                    if (window.lastValidAudioFiles[inputInfo.id]) {
                        window.lastValidAudioFiles[inputInfo.id].description = fileNameWithoutExt;
                    }
                }
                
                // 创建音频预览
                if (audioPreview) {
                    const audio = document.createElement('audio');
                    audio.controls = true;
                    audio.src = URL.createObjectURL(finalFile);
                    audio.style.width = '100%';
                    audio.style.marginTop = '5px';
                    audioPreview.innerHTML = '';
                    audioPreview.appendChild(audio);
                }
                
                // 操作成功，通知调用者
                if (typeof callback === 'function') {
                    callback(true); // 操作成功
                }
            } catch (error) {
                console.error('音频处理失败:', error);
                showErrorModal(`${i18n.t('errors.error', '错误')}：${i18n.t('errors.file_processing_failed', '文件处理失败，请重试')}`);
                
                // 保持上一次成功上传的音频
                if (window.lastValidAudioFiles[inputInfo.id]) {
                    const lastValidFile = window.lastValidAudioFiles[inputInfo.id];
                    // 更新按钮文本
                    if (btnText) {
                        const displayName = lastValidFile.originalName || lastValidFile.name;
                        if (lastValidFile.isConverted) {
                            btnText.textContent = `${i18n.t('upload.selected_audio', '已选择音频：')}${displayName}${i18n.t('upload.converted', '（已转换）')}`;
                        } else {
                            btnText.textContent = `${i18n.t('upload.selected_audio', '已选择音频：')}${displayName}`;
                        }
                    }
                    // 显示上一次的预览
                    if (audioPreview && lastValidFile.preview) {
                        audioPreview.innerHTML = lastValidFile.preview;
                    }
                    // 显示删除按钮
                    if (deleteBtn) {
                        deleteBtn.style.display = 'block';
                    }
                } else {
                    // 重置按钮文本
                    if (btnText) {
                        btnText.textContent = i18n.t('upload.select_audio', '选择音频（不上传即为保持原版音乐）');
                    }
                    // 隐藏删除按钮
                    if (deleteBtn) {
                        deleteBtn.style.display = 'none';
                    }
                }
                
                // 操作失败，通知调用者
                if (typeof callback === 'function') {
                    callback(false); // 操作失败
                }
            }
        }
    } else {
        if (typeof callback === 'function') {
            callback(false); // 操作失败
        }
    }
}

// 音频文件时长限制（秒）
export function updateBatchUploadOptions() {
    // 收集所有已选择的目标文件名
    const selectedTargets = new Set();
    
    // 检查所有批量上传的下拉选择栏
    const batchImageList = document.getElementById('batchImageList');
    const batchAudioList = document.getElementById('batchAudioList');
    
    // 检查图片上传列表
    if (batchImageList) {
        const imageItems = batchImageList.querySelectorAll('div');
        imageItems.forEach(item => {
            const select = item.querySelector('mdui-select');
            if (select && select.value !== 'none') {
                selectedTargets.add(select.value);
            }
        });
    }
    
    // 检查音频上传列表
    if (batchAudioList) {
        const audioItems = batchAudioList.querySelectorAll('div');
        audioItems.forEach(item => {
            const select = item.querySelector('mdui-select');
            if (select && select.value !== 'none' && select.value !== 'disc_music') {
                selectedTargets.add(select.value);
            }
        });
    }
    
    // 更新图片上传列表的下拉选项
    if (batchImageList) {
        const imageItems = batchImageList.querySelectorAll('div');
        imageItems.forEach(item => {
            const select = item.querySelector('mdui-select');
            if (select) {
                const options = select.querySelectorAll('mdui-menu-item');
                options.forEach(option => {
                    if (option.value !== 'none') {
                        if (selectedTargets.has(option.value)) {
                            // 检查是否已经添加了[已选择]标签
                            if (!option.textContent.includes(i18n.t('batch_upload.selected', '[已选择]'))) {
                                option.textContent = `${option.textContent.split(' ')[0]} ${i18n.t('batch_upload.item_image', '物品展示图')} ${i18n.t('batch_upload.selected', '[已选择]')}`;
                            }
                            option.disabled = true;
                        } else {
                            // 移除[已选择]标签
                            option.textContent = option.textContent.replace(` ${i18n.t('batch_upload.selected', '[已选择]')}`, '');
                            option.disabled = false;
                        }
                    }
                });
            }
        });
    }
    
    // 更新音频上传列表的下拉选项
    if (batchAudioList) {
        const audioItems = batchAudioList.querySelectorAll('div');
        audioItems.forEach(item => {
            const select = item.querySelector('mdui-select');
            if (select) {
                const options = select.querySelectorAll('mdui-menu-item');
                options.forEach(option => {
                    if (option.value !== 'none' && option.value !== 'disc_music') {
                        if (selectedTargets.has(option.value)) {
                            // 检查是否已经添加了[已选择]标签
                            if (!option.textContent.includes(i18n.t('batch_upload.selected', '[已选择]'))) {
                                // 保留原始文本，只添加[已选择]标签
                                option.textContent = `${option.textContent} ${i18n.t('batch_upload.selected', '[已选择]')}`;
                            }
                            option.disabled = true;
                        } else {
                            // 移除[已选择]标签
                            option.textContent = option.textContent.replace(` ${i18n.t('batch_upload.selected', '[已选择]')}`, '');
                            option.disabled = false;
                        }
                    }
                });
            }
        });
    }
}
