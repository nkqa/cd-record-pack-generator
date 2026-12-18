import { showErrorModal } from '../ui/dialogs.js';
import { fileInputs } from '../core/config.js';
import { lastSelectedFiles } from '../core/state.js';
import { showConversionModal, hideConversionModal, updateConversionProgress, convertAudioToOgg } from './convert.js';
import { createMduiDialog, openMduiDialog, closeMduiDialog } from '../ui/modal.js';

export function showDurationExceededModal(limitMinutes, limitSeconds, input, inputId, inputInfo, file, btnText, deleteBtn, descInput, audioPreview, callback) {
    // 创建 MDUI Dialog
    const modalId = 'durationExceededModal_' + Date.now();
    const modal = createMduiDialog({
        id: modalId,
        headline: i18n.t('modal.duration_check.warning_title', '警告'),
        content: `
            <p>${i18n.t('errors.duration_exceeded', '音频时长不能超过')} ${limitMinutes}:${limitSeconds.toString().padStart(2, '0')}</p>
            <p>${i18n.t('modal.duration_check.warning_message1', '直接使用唱片机播放超过时间的音乐时将会被强制停止播放')}</p>
            <p>${i18n.t('modal.duration_check.warning_message3', '只有用指令播放时才可播放更长的时长，确定要添加吗？')}</p>
            <div class="dialog-buttons">
                <mdui-button id="cancelDurationBtn" variant="text">${i18n.t('modal.cancel', '取消')}</mdui-button>
                <mdui-button id="confirmDurationBtn" variant="filled">${i18n.t('modal.duration_check.still_select', '仍要选择')}</mdui-button>
            </div>
        `
    });
    openMduiDialog(modal);
    
    // 取消按钮
    const cancelBtn = document.getElementById('cancelDurationBtn');
    if (cancelBtn) {
        cancelBtn.addEventListener('click', function() {
            // 重置文件输入元素的值，确保不保留错误文件的信息
            input.value = '';
            
            // 清空预览区域
            if (audioPreview) {
                audioPreview.innerHTML = '';
            }
            
            // 删除lastSelectedFiles中的错误文件信息，确保下次选择文件时重新处理
            if (lastSelectedFiles[inputId]) {
                delete lastSelectedFiles[inputId];
            }
            
            // 保持上一次成功上传的文件
                if (window.lastValidAudioFiles[inputInfo.id]) {
                    const lastValidFile = window.lastValidAudioFiles[inputInfo.id];
                    // 使用原始文件名而不是转换后的文件名
                    const displayName = lastValidFile.originalName || lastValidFile.name;
                    btnText.textContent = `${i18n.t('upload.selected_audio', '已选择音频：')}${displayName}`;
                    if (deleteBtn) {
                        deleteBtn.style.display = 'block';
                    }
                    
                    // 保持上一次的描述
                    if (descInput) {
                        descInput.value = lastValidFile.description;
                    }
                } else {
                    btnText.textContent = i18n.t('upload.select_audio', '选择音频（不上传即为保持原版音乐）');
                    if (deleteBtn) {
                        deleteBtn.style.display = 'none';
                    }
                    
                    // 清空描述输入框
                    if (descInput) {
                        descInput.value = '';
                    }
                }
            
            // 移除模态框
            const currentModal = document.getElementById(modalId);
            if (currentModal) {
                closeMduiDialog(currentModal);
            }
        });
    }
    
    // 仍要选择按钮
    const confirmBtn = document.getElementById('confirmDurationBtn');
    if (confirmBtn) {
        confirmBtn.addEventListener('click', async function() {
            // 先移除时长超过的模态框
            const currentModal = document.getElementById(modalId);
            if (currentModal) {
                closeMduiDialog(currentModal);
            }
            
            // 延迟一点时间，确保模态框完全关闭
            setTimeout(async function() {
                // 允许使用超过时长的文件
                try {
                    let finalFile = file;
                    let isConverted = false;
                    
                    // 检查音频转换开关状态
                    const audioProcessingToggle = document.getElementById('audioProcessingToggle');
                    const isAudioConversionEnabled = audioProcessingToggle ? audioProcessingToggle.checked : false;
                    
                    // 检查音频格式并转换（如果格式转换开关开启）
                    if (isAudioConversionEnabled) {
                        // 如果不是ogg格式，尝试转换
                        if (!file.name.endsWith('.ogg')) {
                            try {
                                console.log('开始处理非ogg音频文件:', file.name);
                                
                                // 检查浏览器是否支持MediaRecorder API
                                if (typeof MediaRecorder === 'undefined') {
                                    console.log('浏览器不支持MediaRecorder API');
                                    throw new Error(i18n.t('errors.browser_not_support_media_recorder', '浏览器不支持音频转换'));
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
                                setTimeout(() => {
                                    hideConversionModal();
                                }, 500);
                            } catch (error) {
                                console.error('音频转换失败:', error);
                                
                                // 隐藏转换进度模态框
                                hideConversionModal();
                                
                                // 检查是否是浏览器不支持的问题
                                if (error.message.includes('浏览器不支持') || error.message.includes('Failed to construct \'MediaRecorder\'')) {
                                    // 降级方案：直接使用原始文件
                                    console.log('降级到使用原始文件');
                                    showErrorModal(`${i18n.t('errors.error', '警告')}：${i18n.t('errors.browser_not_support_conversion', '浏览器不支持音频转换，将直接使用原始文件')}`);
                                    finalFile = file;
                                    isConverted = false;
                                } else {
                                    // 其他错误
                                    showErrorModal(`${i18n.t('errors.error', '错误')}：${i18n.t('errors.audio_conversion_failed', '音频转换失败，请确保上传的是有效的音频文件')}`);
                                    
                                    // 重置文件输入元素的值，确保不保留错误文件的信息
                                    input.value = '';
                                    
                                    // 删除lastSelectedFiles中的错误文件信息，确保下次选择文件时重新处理
                                    if (lastSelectedFiles[inputId]) {
                                        delete lastSelectedFiles[inputId];
                                    }
                                    
                                    // 保持上一次成功上传的文件
                                    if (window.lastValidAudioFiles[inputInfo.id]) {
                                        const lastValidFile = window.lastValidAudioFiles[inputInfo.id];
                                        btnText.textContent = `${i18n.t('upload.selected_audio', '已选择音频：')}${lastValidFile.name}`;
                                        if (deleteBtn) {
                                            deleteBtn.style.display = 'block';
                                        }
                                        
                                        // 保持上一次的描述
                                        if (descInput) {
                                            descInput.value = lastValidFile.description;
                                        }
                                    } else {
                                        btnText.textContent = i18n.t('upload.select_audio', '选择音频（不上传即为保持原版音乐）');
                                        if (deleteBtn) {
                                            deleteBtn.style.display = 'none';
                                        }
                                        
                                        // 清空描述输入框
                                        if (descInput) {
                                            descInput.value = '';
                                        }
                                    }
                                    
                                    return;
                                }
                            }
                        } else {
                            console.log('使用原始ogg文件:', file.name);
                        }
                    } else {
                        // 音频转换开关关闭，直接使用原始文件
                        if (!file.name.endsWith('.ogg')) {
                            showErrorModal(i18n.t('ffmpeg.non_ogg_format', '错误：非 .ogg 格式（未启用音频转换开关）'));
                            
                            // 重置文件输入元素的值，确保不保留错误文件的信息
                            input.value = '';
                            
                            // 清空预览区域
                            if (audioPreview) {
                                audioPreview.innerHTML = '';
                            }
                            
                            // 删除lastSelectedFiles中的错误文件信息，确保下次选择文件时重新处理
                            if (lastSelectedFiles[inputId]) {
                                delete lastSelectedFiles[inputId];
                            }
                            
                            // 保持上一次成功上传的文件
                            if (window.lastValidAudioFiles[inputInfo.id]) {
                                const lastValidFile = window.lastValidAudioFiles[inputInfo.id];
                                btnText.textContent = `${i18n.t('upload.selected_audio', '已选择音频：')}${lastValidFile.name}`;
                                if (deleteBtn) {
                                    deleteBtn.style.display = 'block';
                                }
                                
                                // 保持上一次的描述
                                if (descInput) {
                                    descInput.value = lastValidFile.description;
                                }
                            } else {
                                btnText.textContent = i18n.t('upload.select_audio', '选择音频（不上传即为保持原版音乐）');
                                if (deleteBtn) {
                                    deleteBtn.style.display = 'none';
                                }
                                
                                // 清空描述输入框
                                if (descInput) {
                                    descInput.value = '';
                                }
                            }
                            
                            return;
                        }
                    }
                    
                    // 更新按钮文本
                    if (isConverted) {
                        btnText.textContent = `${i18n.t('upload.selected_audio', '已选择音频：')}${file.name}${i18n.t('upload.converted', '（已转换）')}`;
                    } else {
                        btnText.textContent = `${i18n.t('upload.selected_audio', '已选择音频：')}${file.name}`;
                    }
                    if (deleteBtn) {
                        deleteBtn.style.display = 'block';
                    }
                    
                    // 保存到lastSelectedFiles
                    lastSelectedFiles[inputId] = finalFile;
                    
                    // 保存到window.lastValidAudioFiles
                    window.lastValidAudioFiles[inputInfo.id] = {
                        file: finalFile,
                        name: finalFile.name,
                        originalName: file.name, // 保存原始文件名
                        description: descInput ? descInput.value : '',
                        targetName: inputInfo.targetName,
                        isConverted: isConverted,
                        durationExceeded: true // 标记为超过时长限制
                    };
                    
                    // 自动填充描述为新文件的文件名（不含扩展名），但从资源包上传的文件除外
                    if (descInput && !file.fromResourcePack) {
                        const fileNameWithoutExt = file.name.replace(/\.[^/.]+$/, "");
                        console.log('更新描述输入框的值为:', fileNameWithoutExt);
                        descInput.value = fileNameWithoutExt;
                        // 更新保存的描述
                        window.lastValidAudioFiles[inputInfo.id].description = fileNameWithoutExt;
                    }
                    
                    // 显示超过时长警告
                    showDurationExceededWarning(inputInfo.id);
                    
                    // 操作成功，通知调用者
                    if (typeof callback === 'function') {
                        callback(true);
                    }
                    
                    // 在批量上传中，延迟隐藏超过时长警告，因为用户已经确认了这个警告
                    setTimeout(() => {
                        hideDurationExceededWarning(inputInfo.id);
                    }, 1000);
                } catch (error) {
                    console.error('处理超过时长的音频文件失败:', error);
                    showErrorModal(`${i18n.t('errors.error', '错误')}：${i18n.t('errors.file_processing_failed', '文件处理失败，请重试')}`);
                    
                    // 重置文件输入元素的值，确保不保留错误文件的信息
                    input.value = '';
                    
                    // 删除lastSelectedFiles中的错误文件信息，确保下次选择文件时重新处理
                    if (lastSelectedFiles[inputId]) {
                        delete lastSelectedFiles[inputId];
                    }
                    
                    // 保持上一次成功上传的文件
                    if (window.lastValidAudioFiles[inputInfo.id]) {
                        const lastValidFile = window.lastValidAudioFiles[inputInfo.id];
                        // 使用原始文件名而不是转换后的文件名
                        const displayName = lastValidFile.originalName || lastValidFile.name;
                        btnText.textContent = `${i18n.t('upload.selected_audio', '已选择音频：')}${displayName}`;
                        if (deleteBtn) {
                            deleteBtn.style.display = 'block';
                        }
                        
                        // 保持上一次的描述
                        if (descInput) {
                            descInput.value = lastValidFile.description;
                        }
                    } else {
                        btnText.textContent = i18n.t('upload.select_audio', '选择音频（不上传即为保持原版音乐）');
                        if (deleteBtn) {
                            deleteBtn.style.display = 'none';
                        }
                        
                        // 清空描述输入框
                        if (descInput) {
                            descInput.value = '';
                        }
                    }
                    
                    // 操作失败，通知调用者
                    if (typeof callback === 'function') {
                        callback(false);
                    }
                }
            }, 100);
        });
    }
    
    // 点击模态框外部关闭
    modal.addEventListener('click', function(event) {
        if (event.target === modal) {
            // 重置文件输入元素的值，确保不保留错误文件的信息
            input.value = '';
            
            // 删除lastSelectedFiles中的错误文件信息，确保下次选择文件时重新处理
            if (lastSelectedFiles[inputId]) {
                delete lastSelectedFiles[inputId];
            }
            
            // 保持上一次成功上传的文件
                if (window.lastValidAudioFiles[inputInfo.id]) {
                    const lastValidFile = window.lastValidAudioFiles[inputInfo.id];
                    // 使用原始文件名而不是转换后的文件名
                    const displayName = lastValidFile.originalName || lastValidFile.name;
                    btnText.textContent = `${i18n.t('upload.selected_audio', '已选择音频：')}${displayName}`;
                    if (deleteBtn) {
                        deleteBtn.style.display = 'block';
                    }
                    
                    // 保持上一次的描述
                    if (descInput) {
                        descInput.value = lastValidFile.description;
                    }
                } else {
                    btnText.textContent = i18n.t('upload.select_audio', '选择音频（不上传即为保持原版音乐）');
                    if (deleteBtn) {
                        deleteBtn.style.display = 'none';
                    }
                    
                    // 清空描述输入框
                    if (descInput) {
                        descInput.value = '';
                    }
                }
            
            // 移除模态框
            const currentModal = document.getElementById(modalId);
            if (currentModal) {
                closeMduiDialog(currentModal);
            }
        }
    });
}

// 显示超过时长警告
export function showDurationExceededWarning(inputId) {
    // 找到对应的fileInputs项
    const inputInfo = fileInputs.find(item => item.id === inputId);
    if (!inputInfo) return;
    
    // 找到对应的file-input元素
    const fileInputElement = document.querySelector(`.file-input:has(input[id="${inputId}"])`);
    if (!fileInputElement) return;
    
    // 找到label元素
    const labelElement = fileInputElement.querySelector('label');
    if (!labelElement) return;
    
    // 检查是否已经有警告元素
    let warningElement = fileInputElement.querySelector('.duration-exceeded-warning');
    if (!warningElement) {
        // 创建警告元素
        warningElement = document.createElement('span');
        warningElement.className = 'duration-exceeded-warning';
        warningElement.style.color = 'red';
        warningElement.style.marginLeft = '10px';
        warningElement.style.fontSize = '14px';
        labelElement.appendChild(warningElement);
    }
    
    // 设置警告文本
    warningElement.textContent = i18n.t('errors.duration_exceeded_label', '（超过限制时长）');
}

// 隐藏超过时长警告
export function hideDurationExceededWarning(inputId) {
    // 找到对应的fileInputs项
    const inputInfo = fileInputs.find(item => item.id === inputId);
    if (!inputInfo) return;
    
    // 找到对应的file-input元素
    const fileInputElement = document.querySelector(`.file-input:has(input[id="${inputId}"])`);
    if (!fileInputElement) return;
    
    // 找到警告元素并移除
    const warningElement = fileInputElement.querySelector('.duration-exceeded-warning');
    if (warningElement) {
        warningElement.remove();
    }
}

// 全局变量，用于跟踪是否有转换窗口在显示
