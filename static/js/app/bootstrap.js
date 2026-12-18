import { loadResources, toggleInfo, toggleBatchUpload, toggleFileInputs } from '../ui/chrome.js';
import { smoothScroll, formatDuration } from '../core/utils.js';
import { imageFileInputs } from '../core/config.js';
import { lastSelectedFiles } from '../core/state.js';
import { showErrorModal, showDurationCheckWarningModal, showConfirmModal } from '../ui/dialogs.js';
import { hasAvailableFfmpegSource, updateAudioProcessingToggleState, changeFfmpegSource } from '../ffmpeg/cdn.js';
import { updateFfmpegStatus, loadFfmpegIfNeeded, ffmpegService } from '../ffmpeg/service.js';
import { selectAllImages, selectAllAudios, initBatchUploadFeature, updateBatchUploadOptions } from '../upload/batch.js';
import { generateCommands, copyCommands, handleResourcePackUpload } from '../pack/pack.js';
import { initCropModal } from '../crop/crop.js';
import { openDeleteModal } from '../upload/delete.js';

// 初始化加载动画
async function initApp() {
    await loadResources();
}

initApp();

// 页面加载完成后的初始化（原 2490-2643 的 DOMContentLoaded）
function initMainUI() {
    // 为资源包上传添加事件监听器
    const resourcePackFile = document.getElementById('resourcePackFile');
    if (resourcePackFile) {
        // 为资源包上传按钮添加点击事件
        const resourcePackBtn = document.getElementById('resourcePackBtnText');
        if (resourcePackBtn) {
            // 阻止默认行为和事件冒泡
            resourcePackBtn.addEventListener('click', function(e) {
                e.preventDefault();
                e.stopPropagation();
                // 显示确认弹窗
                showConfirmModal(
                    i18n.t('upload.confirm_upload', '确认上传'),
                    i18n.t('upload.confirm_upload_message', '上传资源包后将会把目前选择的音乐和物品展示图取消选择，确定要上传资源包吗？'),
                    function() {
                        // 确定上传，触发文件选择
                        resourcePackFile.click();
                    },
                    function() {
                        // 取消上传，什么都不做
                    }
                );
            });
        }
        
        resourcePackFile.addEventListener('change', function() {
            const file = this.files[0];
            if (file) {
                // 检查文件类型
                const fileName = file.name.toLowerCase();
                if (fileName.endsWith('.mcpack') || fileName.endsWith('.zip')) {
                    handleResourcePackUpload(file);
                } else {
                    showErrorModal(i18n.t('upload.select_mcpack_zip_format', '请选择 .mcpack 或 .zip 格式的文件'));
                    // 重置文件输入
                    this.value = '';
                }
            }
        });
    }
    
    // 为音频格式转换开关添加事件监听器，根据FFmpeg下载源可用性处理开关状态
    const audioProcessingToggle = document.getElementById('audioProcessingToggle');
    if (audioProcessingToggle) {
        audioProcessingToggle.addEventListener('change', async function(event) {
            if (this.checked) {
                // 用户尝试打开开关，检查是否有可用的FFmpeg下载源
                console.log('用户尝试打开音频格式转换开关');
                // 先暂时关闭开关，等待检查结果
                this.checked = false;
                // 检查是否有可用的FFmpeg下载源
                const hasAvailableSource = await hasAvailableFfmpegSource();
                console.log('FFmpeg下载源可用性检查结果:', hasAvailableSource);
                if (!hasAvailableSource) {
                    // 无可用的下载源，保持关闭状态并显示错误提示
                    console.log('无可用的FFmpeg下载源，阻止打开操作');
                    showErrorModal(i18n.t('ffmpeg.cdn.all_unavailable_no_conversion', '因FFmpeg所有下载源均不可用，无法启用此功能'));
                } else {
                    // 有可用的下载源，允许打开操作
                    console.log('有可用的FFmpeg下载源，允许打开操作');
                    this.checked = true;
                }
            } else {
                // 用户尝试关闭开关，阻止关闭操作
                console.log('用户尝试关闭音频格式转换开关，阻止关闭操作');
                this.checked = true;
                // 显示错误提示
                showErrorModal(i18n.t('errors.audio_conversion_cannot_disable', '音频格式转换功能不能关闭'));
            }
        });
    }
    
    // 页面加载完成后，更新音频格式转换开关状态
    updateAudioProcessingToggleState();
    
    // 为音频时长检查开关添加事件监听器，阻止关闭并显示提示
    const durationCheckToggle = document.getElementById('durationCheckToggle');
    if (durationCheckToggle) {
        durationCheckToggle.addEventListener('change', function(event) {
            if (!this.checked) {
                // 阻止关闭操作
                this.checked = true;
                // 显示提示弹窗
                showDurationCheckWarningModal();
            }
        });
    }
    
    // 为复制指令按钮添加事件监听器
    const copyCommandsBtn = document.getElementById('copyCommandsBtn');
    if (copyCommandsBtn) {
        copyCommandsBtn.addEventListener('click', copyCommands);
    }
    
    // 为生成指令按钮添加事件监听器
    const generateCommandsBtn = document.getElementById('generateCommandsBtn');
    if (generateCommandsBtn) {
        generateCommandsBtn.addEventListener('click', function() {
            // 检查是否有上传音频
            const hasUploadedAudio = Object.keys(lastSelectedFiles).length > 0;
            if (!hasUploadedAudio) {
                // 显示错误弹窗，与生成mcpack文件按钮使用同一个错误弹窗
                showErrorModal(i18n.t('command.error.no_audio', '请先上传音频文件'));
                return;
            }
            
            // 生成指令
            generateCommands();
        });
    }
    
    // 初始化批量上传功能
    initBatchUploadFeature();
    
    // 设置本地图片预览
    imageFileInputs.forEach(inputInfo => {
        const previewId = inputInfo.previewId;
        const targetName = inputInfo.targetName;
        const previewElement = document.getElementById(previewId);
        
        if (previewElement) {
            // 检查本地是否存在对应的图片文件
            // 优先使用仓库内自带的物品展示图，避免外链图片失效
            const imagePath = `./static/img/items/${targetName}`;
            
            // 创建图片元素
            const img = document.createElement('img');
            img.src = imagePath;
            img.style.width = '100%';
            img.style.height = '100%';
            img.style.objectFit = 'contain';
            
            // 清空预览区域并添加图片
            previewElement.innerHTML = '';
            previewElement.appendChild(img);
        }
    });
    
    // 为一键选择按钮添加事件监听器
    const selectAllImagesBtn = document.getElementById('selectAllImagesBtn');
    const selectAllAudiosBtn = document.getElementById('selectAllAudiosBtn');
    const selectAllBtn = document.getElementById('selectAllBtn');
    
    if (selectAllImagesBtn) {
        selectAllImagesBtn.addEventListener('click', selectAllImages);
    }
    
    if (selectAllAudiosBtn) {
        selectAllAudiosBtn.addEventListener('click', selectAllAudios);
    }
    

}

// FFmpeg 初始化（原 5421-5442 的 DOMContentLoaded）
async function initFfmpegOnLoad() {
    // 初始状态：检查中
    updateFfmpegStatus('checking');
    
    // 检查是否有首选CDN
    const hasPreferredCdn = !!ffmpegService.preferredCdn;
    console.log('Has preferred CDN:', hasPreferredCdn);
    
    // 检查FFmpeg是否已加载且核心实例存在
    if (ffmpegService.loaded && ffmpegService.core) {
        updateFfmpegStatus('ready');
        console.log('FFmpeg is already loaded');
    } else if (hasPreferredCdn) {
        // 有首选CDN，尝试加载
        updateFfmpegStatus('loading');
        await loadFfmpegIfNeeded();
    } else {
        // 首次打开，显示CDN选择弹窗
        updateFfmpegStatus('error');
        await loadFfmpegIfNeeded();
    }
}

// 裁剪初始化（原 6753-6755 的 DOMContentLoaded）
function initCropOnLoad() {
    initCropModal();
}

window.addEventListener('DOMContentLoaded', function() {
    initMainUI();
    initFfmpegOnLoad();
    initCropOnLoad();
});

// 供内联 onclick 与 i18n.js 使用的全局桥接
Object.assign(window, {
    changeFfmpegSource,
    toggleInfo,
    smoothScroll,
    toggleBatchUpload,
    toggleFileInputs,
    openDeleteModal,
    formatDuration,
    updateBatchUploadOptions
});
