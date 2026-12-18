import { showErrorModal } from '../ui/dialogs.js';
import { openDeleteModal } from './delete.js';
import { iconSelection, lastSelectedFiles } from '../core/state.js';

const iconFileInput = document.getElementById('iconFile');
const iconBtnText = document.getElementById('iconBtnText');
const iconPreview = document.getElementById('iconPreview');

// 保存上一次成功上传的图标信息
// 保存上一次成功上传的图标文件信息
window.lastValidIconFile = null;
let lastValidIconName = '';

// 保存当前选择的文件（无论格式是否正确）

// 图标删除按钮
let iconDeleteBtn = null;



// 确保DOM元素存在
if (iconFileInput && iconBtnText && iconPreview) {
    const iconCustomUpload = iconFileInput.parentElement;
    
    if (iconCustomUpload) {
        // 创建按钮容器
        const iconBtnContainer = document.createElement('div');
        iconBtnContainer.className = 'btn-container';

        // 创建新的自定义上传区域，只包含文件输入和选择按钮
        const newIconCustomUpload = document.createElement('div');
        newIconCustomUpload.className = 'custom-file-upload';

        // 移动现有元素到新的上传区域中
        while (iconCustomUpload.firstChild) {
            newIconCustomUpload.appendChild(iconCustomUpload.firstChild);
        }

        // 创建删除按钮
        iconDeleteBtn = document.createElement('mdui-button');
        iconDeleteBtn.setAttribute('variant', 'outlined');
        iconDeleteBtn.setAttribute('icon', 'delete');
        iconDeleteBtn.className = 'delete-btn';
        iconDeleteBtn.textContent = i18n.t('upload.delete', '删除');
        iconDeleteBtn.onclick = function() {
            openDeleteModal(iconFileInput, 'icon');
        };
        iconDeleteBtn.style.display = 'none'; // 默认隐藏删除按钮

        // 将新的上传区域和删除按钮添加到按钮容器
        iconBtnContainer.appendChild(newIconCustomUpload);
        iconBtnContainer.appendChild(iconDeleteBtn);

        // 将按钮容器添加到原始上传区域
        iconCustomUpload.appendChild(iconBtnContainer);
    }
}

// 自动转换图标格式的函数
function convertToPng(file, callback) {
    const conversionProgress = document.getElementById('conversionProgress');
    const progressBar = conversionProgress.querySelector('.progress-bar');
    const progressText = conversionProgress.querySelector('.progress-text');
    
    // 显示进度条
    conversionProgress.style.display = 'block';
    
    // 模拟进度更新
    let progress = 0;
    const interval = setInterval(() => {
        progress += 10;
        progressBar.value = progress / 100;
        progressText.textContent = `${progress}%`;
        
        if (progress >= 100) {
            clearInterval(interval);
        }
    }, 100);
    
    // 创建图片对象
    const img = new Image();
    img.onload = function() {
        // 创建Canvas并设置尺寸
        const canvas = document.createElement('canvas');
        canvas.width = 128;
        canvas.height = 128;
        
        // 绘制图片到Canvas
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        
        // 计算缩放比例，保持图片比例
        const scale = Math.min(canvas.width / img.width, canvas.height / img.height);
        const x = (canvas.width - img.width * scale) / 2;
        const y = (canvas.height - img.height * scale) / 2;
        ctx.drawImage(img, x, y, img.width * scale, img.height * scale);
        
        // 将Canvas转换为Blob
        canvas.toBlob(function(blob) {
            // 创建新的文件对象
            const convertedFile = new File([blob], 'pack_icon.png', {
                type: 'image/png',
                lastModified: Date.now()
            });
            
            // 清除进度条
            setTimeout(() => {
                conversionProgress.style.display = 'none';
                progressBar.value = 0;
                progressText.textContent = '0%';
            }, 500);
            
            callback(convertedFile);
        }, 'image/png', 1.0);
    };
    
    img.onerror = function() {
        // 清除进度条
        conversionProgress.style.display = 'none';
        progressBar.value = 0;
        progressText.textContent = '0%';
        
        callback(null);
    };
    
    // 读取文件
    const reader = new FileReader();
    reader.onload = function(e) {
        img.src = e.target.result;
    };
    reader.readAsDataURL(file);
}

// 处理图标文件的函数
function handleIconFile(iconFile) {
    // 确保DOM元素存在
    if (!iconFileInput || !iconBtnText || !iconPreview) {
        return;
    }
    
    const status = document.getElementById('status');
    const autoConvertToggle = document.getElementById('autoConvertToggle');
    
    // 确保所有必要的元素都存在
    if (!status || !autoConvertToggle) {
        return;
    }
    
    // 获取删除按钮
    let iconDeleteBtn = null;
    try {
        iconDeleteBtn = iconFileInput.parentElement.parentElement.querySelector('.delete-btn');
    } catch (e) {
        // 忽略错误
    }
    
    // 隐藏全局错误提示
    status.textContent = '';
    status.className = 'status';
    
    if (iconFile) {
        if (!iconFile.name.endsWith('.png')) {
            if (autoConvertToggle.checked) {
                // 检查是否为图片文件
                if (iconFile.type.startsWith('image/')) {
                    // 尝试转换为PNG
                    convertToPng(iconFile, function(convertedFile) {
                        if (convertedFile) {
                            // 保存转换后的图标
                            window.lastValidIconFile = convertedFile;
                            window.lastValidIconFile.isConverted = true;
                            window.lastValidIconFile.originalName = iconFile.name; // 保存原始文件名
                            window.lastValidIconName = 'pack_icon.png';
                            
                            iconBtnText.textContent = `${i18n.t('upload.selected_icon', '已选择图标：')}${window.lastValidIconName}${i18n.t('upload.converted', '（已转换）')}`;
                            if (iconDeleteBtn) {
                                iconDeleteBtn.style.display = 'block';
                            }
                            
                            // 预览转换后的图标
                            const reader = new FileReader();
                            reader.onload = function(e) {
                                const previewHTML = `<img src="${e.target.result}" alt="图标预览">`;
                                iconPreview.innerHTML = previewHTML;
                                iconSelection.preview = previewHTML;
                            };
                            reader.readAsDataURL(convertedFile);
                        } else {
                            // 转换失败
                            showErrorModal(`${i18n.t('errors.error', '错误')}：${i18n.t('errors.image_format_not_supported', '图片格式不支持')}`);
                            
                            // 重置文件输入元素的值，确保不保留错误文件的信息
                            iconFileInput.value = '';
                            
                            // 删除lastSelectedFiles中的错误文件信息，确保下次选择文件时重新处理
                            if (lastSelectedFiles['iconFile']) {
                                delete lastSelectedFiles['iconFile'];
                            }
                            
                            // 保持上一次成功上传的图标
                            if (window.lastValidIconFile) {
                                iconBtnText.textContent = `${i18n.t('upload.selected_icon', '已选择图标：')}${window.lastValidIconName}`;
                                iconPreview.innerHTML = iconSelection.preview;
                                if (iconDeleteBtn) {
                                    iconDeleteBtn.style.display = 'block';
                                }
                            } else {
                                iconBtnText.textContent = '选择图标';
                                iconPreview.innerHTML = '';
                                if (iconDeleteBtn) {
                                    iconDeleteBtn.style.display = 'none';
                                }
                            }
                        }
                    });
                } else {
                        // 不是图片文件
                        showErrorModal(`${i18n.t('errors.error', '错误')}：${i18n.t('errors.please_upload_image', '请上传图片文件')}`);
                    
                    // 重置文件输入元素的值，确保不保留错误文件的信息
                    iconFileInput.value = '';
                    
                    // 删除lastSelectedFiles中的错误文件信息，确保下次选择文件时重新处理
                    if (lastSelectedFiles['iconFile']) {
                        delete lastSelectedFiles['iconFile'];
                    }
                    
                    // 保持上一次成功上传的图标
                    if (window.lastValidIconFile) {
                        iconBtnText.textContent = `${i18n.t('upload.selected_icon', '已选择图标：')}${window.lastValidIconName}`;
                        iconPreview.innerHTML = iconSelection.preview;
                        if (iconDeleteBtn) {
                            iconDeleteBtn.style.display = 'block';
                        }
                    } else {
                        iconBtnText.textContent = '选择图标';
                        iconPreview.innerHTML = '';
                        if (iconDeleteBtn) {
                            iconDeleteBtn.style.display = 'none';
                        }
                    }
                }
            } else {
                // 未开启自动转换
                showErrorModal(i18n.t('errors.png_format', '错误：格式必须为 .png'));
                
                // 重置文件输入元素的值，确保不保留错误文件的信息
                iconFileInput.value = '';
                
                // 删除lastSelectedFiles中的错误文件信息，确保下次选择文件时重新处理
                if (lastSelectedFiles['iconFile']) {
                    delete lastSelectedFiles['iconFile'];
                }
                
                // 保持上一次成功上传的图标
                if (window.lastValidIconFile) {
                    iconBtnText.textContent = `${i18n.t('upload.selected_icon', '已选择图标：')}${window.lastValidIconName}`;
                    iconPreview.innerHTML = iconSelection.preview;
                    if (iconDeleteBtn) {
                        iconDeleteBtn.style.display = 'block';
                    }
                } else {
                    iconBtnText.textContent = '选择图标';
                    iconPreview.innerHTML = '';
                    if (iconDeleteBtn) {
                        iconDeleteBtn.style.display = 'none';
                    }
                }
            }
        } else {
            // 保存当前有效的图标信息
            window.lastValidIconFile = iconFile;
            window.lastValidIconFile.isConverted = false;
            window.lastValidIconFile.originalName = iconFile.name; // 保存原始文件名
            window.lastValidIconName = iconFile.name;
            
            iconBtnText.textContent = `${i18n.t('upload.selected_icon', '已选择图标：')}${iconFile.name}`;
            if (iconDeleteBtn) {
                iconDeleteBtn.style.display = 'block';
            }
            
            // 预览图标
            const reader = new FileReader();
            reader.onload = function(e) {
                const previewHTML = `<img src="${e.target.result}" alt="图标预览">`;
                iconPreview.innerHTML = previewHTML;
                iconSelection.preview = previewHTML;
            };
            reader.readAsDataURL(iconFile);
        }
    }
}

// 确保iconFileInput存在才添加事件监听器
if (iconFileInput && iconBtnText && iconPreview) {
    iconFileInput.addEventListener('change', function() {
        const iconFile = this.files[0];
        
        // 保存当前选择的文件
        iconSelection.file = iconFile;
        
        if (iconFile) {
            // 处理当前选择的文件
            handleIconFile(iconFile);
        } else {
            // 如果用户取消选择文件，清空当前选择
            iconSelection.file = null;
            
            // 保持上一次成功上传的图标
                if (window.lastValidIconFile) {
                    iconBtnText.textContent = `${i18n.t('upload.selected_icon', '已选择图标：')}${lastValidIconName}`;
                    iconPreview.innerHTML = iconSelection.preview;
                    try {
                        const iconDeleteBtn = this.parentElement.parentElement.querySelector('.delete-btn');
                        if (iconDeleteBtn) {
                            iconDeleteBtn.style.display = 'block';
                        }
                    } catch (e) {
                        // 忽略错误
                    }
                } else {
                    iconBtnText.textContent = i18n.t('upload.select_icon', '选择图标');
                    iconPreview.innerHTML = '';
                    try {
                        const iconDeleteBtn = this.parentElement.parentElement.querySelector('.delete-btn');
                        if (iconDeleteBtn) {
                            iconDeleteBtn.style.display = 'none';
                        }
                    } catch (e) {
                        // 忽略错误
                    }
                }
        }
    });
}

// 自动转换开关的change事件监听器
const autoConvertToggle = document.getElementById('autoConvertToggle');
if (autoConvertToggle) {
    autoConvertToggle.addEventListener('change', function() {
        // 当开关状态变化时，不重新处理已上传的文件
        // 只有在上传新文件时才根据开关状态进行处理
    });
}
