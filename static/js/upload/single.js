import { showErrorModal, showAudioDurationDetectionModal, closeAudioDurationDetectionModal } from '../ui/dialogs.js';
import { showDurationExceededModal, hideDurationExceededWarning } from '../audio/duration.js';
import { showConversionModal, hideConversionModal, updateConversionProgress, convertAudioToOgg } from '../audio/convert.js';
import { fileInputs, imageFileInputs, audioDurationLimits } from '../core/config.js';
import { lastSelectedFiles, lastSelectedImageFiles } from '../core/state.js';
import { getAudioDuration } from '../core/utils.js';
import { showCropModal } from '../crop/crop.js';

fileInputs.forEach(inputInfo => {
    const input = document.getElementById(inputInfo.id);
    const btnText = document.getElementById(inputInfo.btnId);
    const audioPreviewId = `audioPreview_${inputInfo.id.replace('oggFile_', '')}`;
    
    if (input && btnText) {
        input.addEventListener('change', async function() {
            const file = this.files[0];
            const status = document.getElementById('status');
            const deleteBtn = this.parentElement.querySelector('.delete-btn');
            const descInput = document.getElementById(`desc_${inputInfo.id.replace('oggFile_', '')}`);
            const audioPreview = document.getElementById(audioPreviewId);
            const inputId = inputInfo.id;
            
            // 隐藏全局错误提示
            status.textContent = '';
            status.className = 'status';
            
            // 隐藏之前的超过时长警告
            hideDurationExceededWarning(inputId);
            
            if (file) {
                // 检查是否是新文件
                const inputId = inputInfo.id;
                const isNewFile = !lastSelectedFiles[inputId] || 
                                lastSelectedFiles[inputId].name !== file.name ||
                                lastSelectedFiles[inputId].size !== file.size ||
                                lastSelectedFiles[inputId].lastModified !== file.lastModified;
                
                if (!isNewFile) {
                    console.log('文件未变化，跳过处理:', file.name);
                    return;
                }
                
                // 保存当前文件信息
                lastSelectedFiles[inputId] = {
                    name: file.name,
                    size: file.size,
                    lastModified: file.lastModified
                };
                
                // 显示音频预览
                if (audioPreview) {
                    // 清空预览区域
                    audioPreview.innerHTML = '';
                    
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
                }
                
                try {
                    let finalFile = file;
                    let isConverted = false;
                    
                    // 检查两个独立的开关状态
                    const audioProcessingToggle = document.getElementById('audioProcessingToggle');
                    const durationCheckToggle = document.getElementById('durationCheckToggle');
                    const isAudioConversionEnabled = audioProcessingToggle ? audioProcessingToggle.checked : false; // 默认关闭
                    const isDurationCheckEnabled = durationCheckToggle ? durationCheckToggle.checked : true; // 默认开启，互不干扰
                    
                    // 检查音频时长（如果时长检查开关开启或音频转换开关开启，且不是从资源包上传的文件）
                    if ((isDurationCheckEnabled || isAudioConversionEnabled) && !file.fromResourcePack) {
                        // 显示音频时长检测弹窗
                        showAudioDurationDetectionModal();
                        
                        try {
                            // 检查音频时长
                            const duration = await getAudioDuration(file);
                            
                            // 关闭音频时长检测弹窗
                            closeAudioDurationDetectionModal();
                            
                            const limit = audioDurationLimits[inputInfo.id];
                            
                            if (duration > limit) {
                                const minutes = Math.floor(limit / 60);
                                const seconds = limit % 60;
                                // 显示带有"仍要选择"按钮的弹窗
                                showDurationExceededModal(minutes, seconds, input, inputId, inputInfo, file, btnText, deleteBtn, descInput, audioPreview);
                                return;
                            }
                        } catch (error) {
                            // 关闭音频时长检测弹窗
                            closeAudioDurationDetectionModal();
                            
                            // 显示错误信息
                            console.error('音频时长检测失败:', error);
                            showErrorModal(`${i18n.t('errors.error', '错误')}：${i18n.t('upload.duration_detection_failed', '音频时长检测失败，请确保上传的是有效的音频文件')}`);
                            
                            // 重置文件输入元素的值
                            input.value = '';
                            
                            // 清空预览区域
                            if (audioPreview) {
                                audioPreview.innerHTML = '';
                            }
                            
                            // 删除lastSelectedFiles中的错误文件信息
                            if (lastSelectedFiles[inputId]) {
                                delete lastSelectedFiles[inputId];
                            }
                            
                            return;
                        }
                    }
                    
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
                                
                                // 无论什么错误，都不使用原始文件作为降级方案
                                console.error('音频转换失败:', error);
                                showErrorModal(`${i18n.t('errors.error', '错误')}：${i18n.t('errors.audio_conversion_failed', '音频转换失败，请确保上传的是有效的音频文件')}`);
                                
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
                        } else {
                            console.log('使用原始ogg文件:', file.name);
                        }
                    } else {
                        // 音频转换开关关闭，直接使用原始文件
                        if (!file.name.endsWith('.ogg')) {
                            showErrorModal(i18n.t('ffmpeg.non_ogg_format', '错误：非 .ogg 格式（未启用音频转换开关）'));
                            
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
                    
                    // 保存当前有效的文件信息
                    // 提取文件名（不含任何扩展名）
                    const originalFileName = file.name;
                    const fileNameWithoutExt = originalFileName.substring(0, originalFileName.lastIndexOf('.')) || originalFileName;
                    window.lastValidAudioFiles[inputInfo.id] = {
                        file: finalFile,
                        name: finalFile.name,
                        originalName: originalFileName, // 保存原始文件名
                        description: fileNameWithoutExt,
                        targetName: inputInfo.targetName, // 保存目标文件名
                        isConverted: isConverted
                    };
                    
                    if (isConverted) {
                        btnText.textContent = `${i18n.t('upload.selected_audio', '已选择音频：')}${file.name}${i18n.t('upload.converted', '（已转换）')}`;
                    } else {
                        btnText.textContent = `${i18n.t('upload.selected_audio', '已选择音频：')}${file.name}`;
                    }
                    if (deleteBtn) {
                        deleteBtn.style.display = 'block';
                    }
                    
                    // 自动填入文件名（不含扩展名）到描述输入框，但从资源包上传的文件除外
                    if (descInput && !file.fromResourcePack) {
                        console.log('更新描述输入框的值为:', fileNameWithoutExt);
                        descInput.value = fileNameWithoutExt;
                        // 同时更新window.lastValidAudioFiles中的description值
                        window.lastValidAudioFiles[inputInfo.id].description = fileNameWithoutExt;
                    }
                } catch (error) {
                    console.error('文件处理失败:', error);
                    showErrorModal(`${i18n.t('errors.error', '错误')}：${i18n.t('errors.file_processing_failed', '文件处理失败，请重试')}`);
                    
                    // 清空预览区域
                    if (audioPreview) {
                        audioPreview.innerHTML = '';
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
                }
            } else {
                // 如果用户取消选择文件，保持上一次成功上传的音频
                if (window.lastValidAudioFiles[inputInfo.id]) {
                    const lastValidFile = window.lastValidAudioFiles[inputInfo.id];
                    // 使用原始文件名而不是转换后的文件名
                    const displayName = lastValidFile.originalName || lastValidFile.name;
                    btnText.textContent = `${i18n.t('upload.selected_audio', '已选择音频：')}${displayName}`;
                    if (deleteBtn) {
                        deleteBtn.style.display = 'block';
                    }
                    
                    // 取消选择文件时，不更新描述输入框，保留用户手动修改的内容
                    // if (descInput) {
                    //     descInput.value = lastValidFile.description;
                    // }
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
                
                // 当用户取消选择文件时，保持上一次成功上传的音频预览
                if (window.lastValidAudioFiles[inputInfo.id] && audioPreview) {
                    // 保持预览区域不变
                } else if (audioPreview) {
                    // 只有当没有上一次成功上传的音频时，才清空预览区域
                    audioPreview.innerHTML = '';
                }
            }
        });
    }
});



// 图片文件输入信息
function toggleImageButtons(inputInfo, show) {
    try {
        const input = document.getElementById(inputInfo.id);
        if (!input) return;
        
        const deleteBtn = input.parentElement.parentElement.querySelector('.delete-btn');
        const editBtn = document.getElementById('editBtn_' + inputInfo.id);
        
        if (show) {
            if (deleteBtn) deleteBtn.style.display = 'block';
            if (editBtn) editBtn.style.display = 'inline-block';
        } else {
            if (deleteBtn) deleteBtn.style.display = 'none';
            if (editBtn) editBtn.style.display = 'none';
        }
    } catch (e) {
        // 忽略错误
    }
}

// 为每个图片文件输入添加事件监听器
imageFileInputs.forEach(inputInfo => {
    const input = document.getElementById(inputInfo.id);
    const btnText = document.getElementById(inputInfo.btnId);
    const preview = document.getElementById(inputInfo.previewId);
    
    if (input && btnText && preview) {
        input.addEventListener('change', function() {
            const file = this.files[0];
            const deleteBtn = this.parentElement.parentElement.querySelector('.delete-btn');
            const editBtn = document.getElementById('editBtn_' + inputInfo.id);
            
            if (file) {
                // 检查是否是新文件
                const inputId = inputInfo.id;
                const isNewFile = !lastSelectedImageFiles[inputId] || 
                                lastSelectedImageFiles[inputId].name !== file.name ||
                                lastSelectedImageFiles[inputId].size !== file.size ||
                                lastSelectedImageFiles[inputId].lastModified !== file.lastModified;
                
                if (!isNewFile) {
                    console.log('文件未变化，跳过处理:', file.name);
                    return;
                }
                
                // 保存当前文件信息
                lastSelectedImageFiles[inputId] = {
                    name: file.name,
                    size: file.size,
                    lastModified: file.lastModified
                };
                

                
                try {
                    // 检查自动转换图片格式开关
                    const autoConvertToggle = document.getElementById('autoConvertToggle');
                    const isAutoConvertEnabled = autoConvertToggle ? autoConvertToggle.checked : true;
                    
                    // 检查文件类型
                    if (!file.type.startsWith('image/')) {
                        showErrorModal(i18n.t('errors.must_be_image', '选择的必须是图片'));
                        
                        // 重置文件输入元素的值，确保不保留错误文件的信息
                        input.value = '';
                        
                        // 删除lastSelectedFiles中的错误文件信息，确保下次选择文件时重新处理
                        const inputId = inputInfo.id;
                        if (lastSelectedFiles[inputId]) {
                            delete lastSelectedFiles[inputId];
                        }
                        
                        // 保持上一次成功上传的图片
                        if (window.lastValidImageFiles[inputInfo.id]) {
                            const lastValidFile = window.lastValidImageFiles[inputInfo.id];
                            btnText.textContent = `${i18n.t('upload.selected_image', '已选择图片：')}${lastValidFile.name}`;
                            toggleImageButtons(inputInfo, true);
                            
                            // 显示上一次的预览
                            if (lastValidFile.preview) {
                                preview.innerHTML = `<img src="${lastValidFile.preview}" style="width: 100%; height: 100%; object-fit: contain;">`;
                            }
                        } else {
                            btnText.textContent = i18n.t('upload.item_image', '物品展示图');
                            toggleImageButtons(inputInfo, false);
                            
                            // 清空预览
                            preview.innerHTML = '';
                        }
                        return;
                    }
                    
                    // 如果自动转换开关关闭，检查是否是png格式
                    if (!isAutoConvertEnabled && !file.name.endsWith('.png')) {
                        showErrorModal(i18n.t('errors.must_be_png', '格式必须是png'));
                        
                        // 重置文件输入元素的值，确保不保留错误文件的信息
                        input.value = '';
                        
                        // 删除lastSelectedFiles中的错误文件信息，确保下次选择文件时重新处理
                        const inputId = inputInfo.id;
                        if (lastSelectedFiles[inputId]) {
                            delete lastSelectedFiles[inputId];
                        }
                        
                        // 保持上一次成功上传的图片
                        if (window.lastValidImageFiles[inputInfo.id]) {
                            const lastValidFile = window.lastValidImageFiles[inputInfo.id];
                            btnText.textContent = `${i18n.t('upload.selected_image', '已选择图片：')}${lastValidFile.name}`;
                            toggleImageButtons(inputInfo, true);
                            
                            // 显示上一次的预览
                            if (lastValidFile.preview) {
                                preview.innerHTML = `<img src="${lastValidFile.preview}" style="width: 100%; height: 100%; object-fit: contain;">`;
                            }
                        } else {
                            btnText.textContent = i18n.t('upload.item_image', '物品展示图');
                            toggleImageButtons(inputInfo, false);
                            
                            // 清空预览
                            preview.innerHTML = '';
                        }
                        return;
                    }
                    
                    // 生成预览
                    const reader = new FileReader();
                    reader.onload = function(e) {
                        const previewUrl = e.target.result;
                        preview.innerHTML = `<img src="${previewUrl}" style="width: 100%; height: 100%; object-fit: contain;">`;
                        
                        // 检查是否需要转换格式
                        if (isAutoConvertEnabled && !file.name.endsWith('.png')) {
                            // 显示转换进度条
                            const progressContainer = document.createElement('div');
                            progressContainer.id = 'conversionProgress';
                            progressContainer.style.cssText = `
                                position: fixed;
                                top: 0;
                                left: 0;
                                width: 100%;
                                height: 100%;
                                background-color: rgba(0, 0, 0, 0.5);
                                display: flex;
                                flex-direction: column;
                                justify-content: center;
                                align-items: center;
                                z-index: 9999;
                                color: white;
                            `;
                            progressContainer.innerHTML = `
                                <h3>正在转换图片格式...</h3>
                                <mdui-linear-progress id="progressBar" value="0" style="width: 50%; margin: 20px 0;"></mdui-linear-progress>
                                <div id="progressText">0%</div>
                            `;
                            document.body.appendChild(progressContainer);
                            
                            // 模拟进度更新
                            let progress = 0;
                            const interval = setInterval(() => {
                                progress += 10;
                                const progressBar = document.getElementById('progressBar');
                                const progressText = document.getElementById('progressText');
                                if (progressBar && progressText) {
                                    progressBar.value = progress / 100;
                                    progressText.textContent = `${progress}%`;
                                }
                                
                                if (progress >= 100) {
                                    clearInterval(interval);
                                }
                            }, 100);
                            
                            // 使用Canvas转换为png，像素调整将在打包时进行
                            const img = new Image();
                            img.onload = function() {
                                // 创建Canvas，保持原始尺寸
                                const canvas = document.createElement('canvas');
                                canvas.width = img.width;
                                canvas.height = img.height;
                                
                                // 绘制图片
                                const ctx = canvas.getContext('2d');
                                ctx.drawImage(img, 0, 0, img.width, img.height);
                                
                                canvas.toBlob(function(blob) {
                                    const convertedFile = new File([blob], inputInfo.targetName, {
                                        type: 'image/png',
                                        lastModified: Date.now()
                                    });
                                    
                                    // 保存当前有效的图片信息
                                    window.lastValidImageFiles[inputInfo.id] = {
                                        file: convertedFile,
                                        name: convertedFile.name,
                                        originalName: file.name,
                                        preview: previewUrl,
                                        targetName: inputInfo.targetName,
                                        isConverted: true,
                                        isResized: false
                                    };
                                    
                                    let statusText = '';
                                    statusText = i18n.t('upload.converted', '（已转换）');
                                    btnText.textContent = `${i18n.t('upload.selected_image', '已选择图片：')}${file.name}${statusText}`;
                                    toggleImageButtons(inputInfo, true);
                                    
                                    // 移除进度条
                                    setTimeout(() => {
                                        document.body.removeChild(progressContainer);
                                    }, 500);
                                }, 'image/png');
                            };
                            img.src = previewUrl;
                        } else {
                            // 直接使用原始文件，像素调整将在打包时进行
                            window.lastValidImageFiles[inputInfo.id] = {
                                file: file,
                                name: file.name,
                                originalName: file.name,
                                preview: previewUrl,
                                targetName: inputInfo.targetName,
                                isConverted: false,
                                isResized: false
                            };
                            
                            btnText.textContent = `${i18n.t('upload.selected_image', '已选择图片：')}${file.name}`;
                            toggleImageButtons(inputInfo, true);
                        }
                    };
                    reader.onerror = function() {
                        showErrorModal(`${i18n.t('errors.error', '错误')}：${i18n.t('errors.image_loading_failed', '图片加载失败')}`);
                        
                        // 重置文件输入元素的值，确保不保留错误文件的信息
                        input.value = '';
                        
                        // 保持上一次成功上传的图片
                    if (window.lastValidImageFiles[inputInfo.id]) {
                        const lastValidFile = window.lastValidImageFiles[inputInfo.id];
                        btnText.textContent = `${i18n.t('upload.selected_image', '已选择图片：')}${lastValidFile.name}`;
                        toggleImageButtons(inputInfo, true);
                        
                        // 显示上一次的预览
                        if (lastValidFile.preview) {
                            preview.innerHTML = `<img src="${lastValidFile.preview}" style="width: 100%; height: 100%; object-fit: contain;">`;
                        }
                    } else {
                        btnText.textContent = i18n.t('upload.item_image', '物品展示图');
                        toggleImageButtons(inputInfo, false);
                        
                        // 清空预览
                        preview.innerHTML = '';
                    }
                    };
                    reader.readAsDataURL(file);
                } catch (error) {
                    console.error('图片处理失败:', error);
                    showErrorModal(`${i18n.t('errors.error', '错误')}：${i18n.t('errors.image_processing_failed', '图片处理失败，请重试')}`);
                    
                    // 重置文件输入元素的值，确保不保留错误文件的信息
                    input.value = '';
                    
                    // 保持上一次成功上传的图片
                    if (window.lastValidImageFiles[inputInfo.id]) {
                        const lastValidFile = window.lastValidImageFiles[inputInfo.id];
                        btnText.textContent = `${i18n.t('upload.selected_image', '已选择图片：')}${lastValidFile.name}`;
                        toggleImageButtons(inputInfo, true);
                        
                        // 显示上一次的预览
                        if (lastValidFile.preview) {
                            preview.innerHTML = `<img src="${lastValidFile.preview}" style="width: 100%; height: 100%; object-fit: contain;">`;
                        }
                    } else {
                        btnText.textContent = i18n.t('upload.item_image', '物品展示图');
                        toggleImageButtons(inputInfo, false);
                        
                        // 清空预览
                        preview.innerHTML = '';
                    }
                }
            } else {
                // 如果用户取消选择文件，保持上一次成功上传的图片
            if (window.lastValidImageFiles[inputInfo.id]) {
                const lastValidFile = window.lastValidImageFiles[inputInfo.id];
                // 使用原始文件名而不是转换后的文件名
                const displayName = lastValidFile.originalName || lastValidFile.name;
                btnText.textContent = `${i18n.t('upload.selected_image', '已选择图片：')}${displayName}`;
                toggleImageButtons(inputInfo, true);
                
                // 显示上一次的预览
                if (lastValidFile.preview) {
                    preview.innerHTML = `<img src="${lastValidFile.preview}" style="width: 100%; height: 100%; object-fit: contain;">`;
                }
            } else {
                btnText.textContent = i18n.t('upload.item_image', '物品展示图');
                toggleImageButtons(inputInfo, false);
                
                // 清空预览
                preview.innerHTML = '';
            }
            }
        });
    }
});

// 图标上传事件监听器
imageFileInputs.forEach(inputInfo => {
    const input = document.getElementById(inputInfo.id);
    if (input) {
        const parentElement = input.parentElement.parentElement;
        if (parentElement) {
            const deleteBtn = parentElement.querySelector('.delete-btn');
            if (deleteBtn) {
                const editBtn = document.createElement('mdui-button');
                editBtn.setAttribute('variant', 'outlined');
                editBtn.setAttribute('icon', 'edit');
                editBtn.className = 'edit-btn';
                editBtn.id = 'editBtn_' + inputInfo.id;
                editBtn.textContent = i18n.t('upload.edit', '编辑');
                editBtn.style.display = 'none';
                editBtn.onclick = function() {
                    if (window.lastValidImageFiles[inputInfo.id] && window.lastValidImageFiles[inputInfo.id].file) {
                        showCropModal(window.lastValidImageFiles[inputInfo.id].file, inputInfo.previewId, inputInfo.id);
                    }
                };
                deleteBtn.parentNode.insertBefore(editBtn, deleteBtn);
            }
        }
    }
});
