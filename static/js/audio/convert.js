import { showErrorModal } from '../ui/dialogs.js';
import { showFfmpegErrorModal, ffmpegService } from '../ffmpeg/service.js';
import { openMduiDialog, closeMduiDialog } from '../ui/modal.js';

let isConversionModalVisible = false;
// 转换队列
let conversionQueue = [];
// 当前正在转换的文件
let currentConversionFile = null;

// 显示音频转换进度模态框
export function showConversionModal(sourceFileName, targetFileName) {
    const conversionModal = document.getElementById('conversionModal');
    const conversionMessage = document.getElementById('conversionMessage');
    
    if (conversionModal && conversionMessage) {
        // 如果已经有转换窗口在显示，将当前文件添加到队列
        if (isConversionModalVisible) {
            conversionQueue.push({ sourceFileName, targetFileName });
            return;
        }
        
        // 设置转换窗口可见标志
        isConversionModalVisible = true;
        currentConversionFile = { sourceFileName, targetFileName };
        
        conversionMessage.textContent = `${i18n.t('modal.conversion.processing', '正在将')} ${sourceFileName} ${i18n.t('modal.conversion.to', '转换为')} ogg`;
        
        // 设置模态框标题
        const modalTitle = conversionModal.querySelector('h3');
        if (modalTitle) {
            modalTitle.textContent = i18n.t('modal.conversion.title', '音频转换');
        }
        
        // 添加或更新进度百分比显示
        let progressText = conversionModal.querySelector('.progress-text');
        if (!progressText) {
            progressText = document.createElement('div');
            progressText.className = 'progress-text';
            progressText.style.textAlign = 'center';
            progressText.style.marginTop = '10px';
            progressText.style.fontSize = '14px';
            progressText.style.color = '#666';
            const progressContainer = conversionModal.querySelector('.conversion-progress');
            if (progressContainer) {
                progressContainer.appendChild(progressText);
            }
        }
        
        // 显示 MDUI 转换对话框
        openMduiDialog(conversionModal);
        
        // 初始化进度条
        const progressBar = conversionModal.querySelector('.progress-bar');
        if (progressBar && progressText) {
            progressBar.value = 0;
            // 初始化进度文本
            progressText.textContent = i18n.t('modal.conversion.converting', '转换中...');
        } else {
            console.error('Progress bar or text element not found');
        }
    }
}

// 隐藏音频转换进度模态框
export function hideConversionModal() {
    const conversionModal = document.getElementById('conversionModal');
    if (conversionModal) {
        // 检查队列中是否还有待转换的文件
        if (conversionQueue.length > 0) {
            // 处理下一个文件
            const nextFile = conversionQueue.shift();
            currentConversionFile = nextFile;
            const conversionMessage = document.getElementById('conversionMessage');
            if (conversionMessage) {
                conversionMessage.textContent = `${i18n.t('modal.conversion.processing', '正在将')} ${nextFile.sourceFileName} ${i18n.t('modal.conversion.to', '转换为')} ogg`;
            }
        } else {
            // 队列为空，关闭对话框
            closeMduiDialog(conversionModal, { remove: false });
            // 重置转换窗口可见标志
            isConversionModalVisible = false;
            currentConversionFile = null;
        }
    }
}

// 更新音频转换进度
export function updateConversionProgress(progress) {
    const conversionModal = document.getElementById('conversionModal');
    if (conversionModal) {
        const progressBar = conversionModal.querySelector('.progress-bar');
        const progressText = conversionModal.querySelector('.progress-text');
        
        if (progressBar && progressText) {
            // 处理所有进度值
            const roundedProgress = Math.round(progress);
            // 显示进度百分比
            progressText.textContent = `${roundedProgress}%`;
            console.log('Progress update:', roundedProgress);
            
            // 更新进度条
            progressBar.value = roundedProgress / 100;
        }
    }
}

// FFmpeg 相关常量和服务类 - 直接使用 ffmpeg-core.wasm
let currentConversionInfo = null;

// 取消转换函数
export function cancelConversion() {
    if (currentConversionInfo) {
        // 取消进度监听
        if (currentConversionInfo.unsubscribeProgress) {
            currentConversionInfo.unsubscribeProgress();
        }
        
        // 停止音频播放
        if (currentConversionInfo.audio) {
            currentConversionInfo.audio.pause();
            currentConversionInfo.audio.currentTime = 0;
        }
        
        // 清除定时器
        if (currentConversionInfo.progressInterval) {
            clearInterval(currentConversionInfo.progressInterval);
        }
        if (currentConversionInfo.timeoutId) {
            clearTimeout(currentConversionInfo.timeoutId);
        }
        
        // 关闭AudioContext
        if (currentConversionInfo.audioContext) {
            currentConversionInfo.audioContext.close();
        }
        
        // 释放URL对象
        if (currentConversionInfo.audioUrl) {
            URL.revokeObjectURL(currentConversionInfo.audioUrl);
        }
        
        // 隐藏转换模态框
        hideConversionModal();
        
        // 重置当前转换信息
        currentConversionInfo = null;
        
        console.log('音频转换已取消');
    }
}

// 初始化取消转换按钮
export function initCancelConversionBtn() {
    const cancelBtn = document.getElementById('cancelConversionBtn');
    if (cancelBtn) {
        cancelBtn.addEventListener('click', function() {
            // 显示确认弹窗
            const deleteModal = document.getElementById('deleteModal');
            const modalTitle = document.getElementById('modalTitle');
            const modalMessage = document.getElementById('deleteConfirmMessage');
            const deleteNote = document.getElementById('deleteNote');
            const confirmBtn = document.getElementById('confirmDeleteBtn');
            
            if (deleteModal && modalTitle && modalMessage && confirmBtn && deleteNote) {
                // 修改模态框内容
                modalTitle.textContent = i18n.t('modal.confirm_cancel', '确认取消');
                modalMessage.textContent = i18n.t('modal.confirm_cancel_message', '确定要取消当前的音频转换吗？');
                
                // 隐藏"此操作不会删除本地任何文件"提示
                deleteNote.style.display = 'none';
                
                // 保存原始的确认按钮点击事件
                const originalConfirmClick = confirmBtn.onclick;
                
                // 设置新的确认按钮点击事件
                confirmBtn.onclick = function() {
                    // 取消转换
                    cancelConversion();
                    
                    // 关闭确认对话框
                    closeMduiDialog(deleteModal, { remove: false });
                    
                    // 恢复原始的确认按钮点击事件
                    confirmBtn.onclick = originalConfirmClick;
                };
                
                // 显示确认对话框
                openMduiDialog(deleteModal);
            }
        });
    }
}

// 音频文件映射到record名称
export async function convertAudioToOgg(file, targetName, progressCallback) {
    return new Promise((resolve, reject) => {
        try {
            console.log('开始音频转换:', file.name, '->', targetName);
            
            // 检查文件类型
            if (!file.type.startsWith('audio/')) {
                console.error('不是音频文件:', file.type);
                hideConversionModal();
                reject(new Error('不是音频文件'));
                return;
            }
            
            // 检查FFmpeg是否已加载
            if (ffmpegService.loaded && ffmpegService.core) {
                console.log('使用FFmpeg进行音频转换');
                // 尝试使用FFmpeg转换
                ffmpegService.toOGG(file, {
                    sampleRate: 44100,
                    channels: 2
                }, progressCallback).then((result) => {
                    console.log('音频转换成功:', targetName, result.blob.size, 'bytes');
                    
                    // 创建转换后的文件
                    const convertedFile = new File([result.blob], targetName, {
                        type: 'audio/ogg',
                        lastModified: Date.now()
                    });
                    
                    // 释放URL对象
                    URL.revokeObjectURL(result.url);
                    
                    // 重置当前转换信息
                    currentConversionInfo = null;
                    
                    resolve(convertedFile);
                }).catch((error) => {
                    console.error('FFmpeg转换失败:', error);
                    
                    // 隐藏转换模态框
                    hideConversionModal();
                    
                    // 尝试使用备用方案
                    console.log('尝试使用备用方案进行音频转换');
                    fallbackConvertAudioToOgg(file, targetName, progressCallback).then(resolve).catch(reject);
                });
            } else {
                console.error('FFmpeg未加载，尝试使用备用方案');
                
                // 隐藏FFmpeg错误弹窗
                // showFfmpegErrorModal();
                
                // 使用备用方案
                fallbackConvertAudioToOgg(file, targetName, progressCallback).then(resolve).catch(reject);
            }
            
        } catch (error) {
            console.error('音频转换失败:', error);
            
            // 隐藏转换模态框
            hideConversionModal();
            
            // 尝试使用备用方案
            console.log('尝试使用备用方案进行音频转换');
            fallbackConvertAudioToOgg(file, targetName, progressCallback).then(resolve).catch(reject);
        }
    });
}

// 备用方案：使用Web Audio API和MediaRecorder API将音频转换为浏览器支持的格式
export async function fallbackConvertAudioToOgg(file, targetName, progressCallback) {
    return new Promise((resolve, reject) => {
        try {
            console.log('使用备用方案开始音频转换:', file.name, '->', targetName);
            
            // 检查浏览器是否支持MediaRecorder API
            if (typeof MediaRecorder === 'undefined') {
                console.error('浏览器不支持MediaRecorder API');
                reject(new Error('浏览器不支持音频转换'));
                return;
            }
            
            // 优化：使用URL.createObjectURL替代FileReader，更快
            const audioUrl = URL.createObjectURL(file);
            const audio = new Audio();
            audio.src = audioUrl;
            
            audio.oncanplaythrough = function() {
                console.log('音频加载完成，开始处理');
                
                try {
                    const audioContext = new (window.AudioContext || window.webkitAudioContext)();
                    const source = audioContext.createMediaElementSource(audio);
                    const destination = audioContext.createMediaStreamDestination();
                    
                    // 直接连接，减少中间处理
                    source.connect(destination);
                    
                    // 检测浏览器支持的音频格式
                    let mimeType = 'audio/ogg; codecs=vorbis';
                    if (!MediaRecorder.isTypeSupported(mimeType)) {
                        mimeType = 'audio/webm; codecs=opus';
                        if (!MediaRecorder.isTypeSupported(mimeType)) {
                            mimeType = 'audio/mp4; codecs=aac';
                            if (!MediaRecorder.isTypeSupported(mimeType)) {
                                console.error('浏览器不支持任何音频录制格式');
                                reject(new Error('浏览器不支持音频录制'));
                                audioContext.close();
                                URL.revokeObjectURL(audioUrl);
                                return;
                            }
                        }
                    }
                    console.log('使用音频格式:', mimeType);
                    
                    // 优化：配置MediaRecorder，使用合适的比特率
                    const recorder = new MediaRecorder(destination.stream, {
                        mimeType: mimeType,
                        audioBitsPerSecond: 64000 // 降低比特率，提高转换速度
                    });
                    
                    const chunks = [];
                    
                    // 优化：减少日志输出
                    recorder.ondataavailable = function(event) {
                        if (event.data.size > 0) {
                            chunks.push(event.data);
                        }
                    };
                    
                    recorder.onstop = function() {
                        console.log('录制完成，收集到', chunks.length, '个数据块');
                        
                        try {
                            // 创建Blob
                            const blob = new Blob(chunks, { type: mimeType });
                            console.log('创建Blob成功:', blob.size, 'bytes');
                            
                            // 无论录制格式如何，都使用目标文件名（.ogg）
                            const convertedFile = new File([blob], targetName, {
                                type: 'audio/ogg',
                                lastModified: Date.now()
                            });
                            
                            console.log('音频转换成功:', convertedFile.name, convertedFile.size, 'bytes');
                            resolve(convertedFile);
                        } catch (error) {
                            console.error('创建文件失败:', error);
                            reject(new Error('创建文件失败'));
                        } finally {
                            audioContext.close();
                            URL.revokeObjectURL(audioUrl);
                            // 重置当前转换信息
                            currentConversionInfo = null;
                        }
                    };
                    
                    recorder.onerror = function(error) {
                        console.error('音频录制失败:', error);
                        reject(new Error('音频录制失败'));
                        audioContext.close();
                        URL.revokeObjectURL(audioUrl);
                        // 重置当前转换信息
                        currentConversionInfo = null;
                    };
                    
                    // 优化：减少超时时间
                    const timeoutId = setTimeout(() => {
                        console.error('音频录制超时');
                        recorder.stop();
                        reject(new Error('音频录制超时'));
                        audioContext.close();
                        URL.revokeObjectURL(audioUrl);
                        // 重置当前转换信息
                        currentConversionInfo = null;
                    }, audio.duration * 1000 + 3000); // 音频时长 + 3秒缓冲
                    
                    // 优化：设置时间片，可能提高性能
                    recorder.start(500); // 每500ms获取一次数据
                    
                    // 真实进度更新：基于音频播放时间
                    const totalDuration = audio.duration;
                    let lastProgress = 0;
                    
                    // 每100ms更新一次进度
                    const progressInterval = setInterval(() => {
                        if (audio.currentTime > 0 && totalDuration > 0) {
                            const progress = (audio.currentTime / totalDuration) * 90; // 只到90%，留10%给后续处理
                            if (progress > lastProgress && progress <= 90) {
                                lastProgress = progress;
                                if (progressCallback) {
                                    progressCallback(progress);
                                }
                            }
                        }
                    }, 100);
                    
                    // 更新当前转换信息
                    currentConversionInfo = {
                        audio: audio,
                        audioContext: audioContext,
                        audioUrl: audioUrl,
                        progressInterval: progressInterval,
                        timeoutId: timeoutId,
                        recorder: recorder
                    };
                    
                    // 开始播放音频
                    audio.play().catch(error => {
                        console.error('音频播放失败:', error);
                        clearInterval(progressInterval);
                        reject(new Error('音频播放失败'));
                        audioContext.close();
                        URL.revokeObjectURL(audioUrl);
                        // 重置当前转换信息
                        currentConversionInfo = null;
                    });
                    
                    // 当音频播放结束时停止录制
                    audio.onended = function() {
                        console.log('音频播放结束，停止录制');
                        clearInterval(progressInterval);
                        clearTimeout(timeoutId);
                        // 更新进度到95%
                        if (progressCallback) {
                            progressCallback(95);
                        }
                        recorder.stop();
                    };
                    
                } catch (error) {
                    console.error('处理音频失败:', error);
                    reject(new Error('处理音频失败'));
                    URL.revokeObjectURL(audioUrl);
                    // 重置当前转换信息
                    currentConversionInfo = null;
                }
            };
            
            audio.onerror = function(error) {
                console.error('音频加载失败:', error);
                reject(new Error('音频加载失败'));
                URL.revokeObjectURL(audioUrl);
                // 重置当前转换信息
                currentConversionInfo = null;
            };
            
        } catch (error) {
            console.error('音频转换失败:', error);
            reject(new Error('音频转换失败'));
            // 重置当前转换信息
            currentConversionInfo = null;
        }
    });
}
